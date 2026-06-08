import { NextResponse } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";

const Schema = z.object({
  amount: z.number().int().min(100).max(10_000_000),
  currency: z.string().length(3).default("INR"),
  receipt: z.string().min(1).max(40),
});

const RZP_API = "https://api.razorpay.com/v1";
const basicAuth = (id: string, secret: string) =>
  "Basic " + Buffer.from(`${id}:${secret}`).toString("base64");

export async function POST(req: Request) {
  try {
    const data = Schema.parse(await req.json());
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      return NextResponse.json({ error: "Razorpay not configured" }, { status: 500 });
    }
    const res = await fetch(`${RZP_API}/orders`, {
      method: "POST",
      headers: { Authorization: basicAuth(keyId, keySecret), "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: data.amount,
        currency: data.currency,
        receipt: data.receipt,
        payment_capture: 1,
      }),
    });
    const body = await res.json();
    if (!res.ok) {
      console.error("Razorpay order create failed:", body);
      return NextResponse.json(
        { error: body?.error?.description || "Failed to create order" },
        { status: 502 },
      );
    }
    return NextResponse.json({
      order_id: body.id,
      amount: body.amount,
      currency: body.currency,
      key_id: keyId,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Bad request";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
