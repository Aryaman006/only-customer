import { NextResponse } from "next/server";
import { z } from "zod";
import { createHmac, timingSafeEqual } from "node:crypto";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { triggerRiderAssignment } from "@/lib/server/assignment";

export const runtime = "nodejs";

const RZP_API = "https://api.razorpay.com/v1";
const basicAuth = (id: string, secret: string) =>
  "Basic " + Buffer.from(`${id}:${secret}`).toString("base64");

const Schema = z.object({
  razorpay_order_id: z.string().min(1).max(64),
  razorpay_payment_id: z.string().min(1).max(64),
  razorpay_signature: z.string().min(1).max(256),
  amount: z.number().int().min(100),
  currency: z.string().length(3).default("INR"),
  customer_id: z.string().uuid(),
  delivery: z.object({
    pickup_address: z.string().min(1).max(500),
    delivery_address: z.string().min(1).max(500),
    sender_name: z.string().min(1).max(120),
    receiver_name: z.string().min(1).max(120),
    receiver_phone: z.string().min(1).max(40),
    receiver_email: z.string().email().max(254),
    parcel_type: z.string().min(1).max(40),
    weight: z.number().nullable(),
    instructions: z.string().max(1000).nullable(),
    pickup_latitude: z.number().nullable(),
    pickup_longitude: z.number().nullable(),
    delivery_latitude: z.number().nullable(),
    delivery_longitude: z.number().nullable(),
  }),
});

export async function POST(req: Request) {
  try {
    const data = Schema.parse(await req.json());
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      return NextResponse.json({ error: "Razorpay not configured" }, { status: 500 });
    }

    const expected = createHmac("sha256", keySecret)
      .update(`${data.razorpay_order_id}|${data.razorpay_payment_id}`)
      .digest("hex");
    const sig = Buffer.from(data.razorpay_signature, "utf8");
    const exp = Buffer.from(expected, "utf8");
    if (sig.length !== exp.length || !timingSafeEqual(sig, exp)) {
      return NextResponse.json({ error: "Invalid payment signature" }, { status: 400 });
    }

    const payRes = await fetch(`${RZP_API}/payments/${data.razorpay_payment_id}`, {
      headers: { Authorization: basicAuth(keyId, keySecret) },
    });
    const payBody = await payRes.json();
    if (!payRes.ok) return NextResponse.json({ error: "Could not verify payment" }, { status: 502 });
    if (payBody.status !== "captured")
      return NextResponse.json({ error: `Payment not captured (${payBody.status})` }, { status: 400 });
    if (Number(payBody.amount) !== data.amount)
      return NextResponse.json({ error: "Payment amount mismatch" }, { status: 400 });
    if (payBody.order_id !== data.razorpay_order_id)
      return NextResponse.json({ error: "Payment order mismatch" }, { status: 400 });

    const { data: row, error } = await supabaseAdmin
      .from("deliveries")
      .insert({
        customer_id: data.customer_id,
        tracking_id: "",
        pickup_address: data.delivery.pickup_address,
        delivery_address: data.delivery.delivery_address,
        sender_name: data.delivery.sender_name,
        receiver_name: data.delivery.receiver_name,
        receiver_phone: data.delivery.receiver_phone,
        receiver_email: data.delivery.receiver_email,
        parcel_type: data.delivery.parcel_type,
        weight: data.delivery.weight,
        instructions: data.delivery.instructions,
        payment_id: data.razorpay_payment_id,
        razorpay_order_id: data.razorpay_order_id,
        payment_status: "paid",
        amount: data.amount / 100,
        currency: data.currency,
        paid_at: new Date().toISOString(),
        pickup_latitude: data.delivery.pickup_latitude,
        pickup_longitude: data.delivery.pickup_longitude,
        delivery_latitude: data.delivery.delivery_latitude,
        delivery_longitude: data.delivery.delivery_longitude,
      } as never)
      .select("id, tracking_id, receiver_name, status")
      .single();

    if (error || !row) {
      console.error("Delivery insert failed:", error);
      return NextResponse.json(
        { error: error?.message || "Failed to create delivery" },
        { status: 500 },
      );
    }

    const r = row as { id: string; tracking_id: string; receiver_name: string; status: string };
    const assignment = await triggerRiderAssignment(
      r.id,
      data.delivery.pickup_latitude,
      data.delivery.pickup_longitude,
    );

    return NextResponse.json({
      id: r.id,
      tracking_id: r.tracking_id,
      receiver_name: r.receiver_name,
      status: r.status,
      rider_assigned: assignment.assigned,
      pickup_otp: assignment.assigned ? assignment.otpPlaintext : null,
      assignment_pending: !assignment.assigned,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Bad request";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
