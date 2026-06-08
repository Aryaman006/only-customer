import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { decryptOtp } from "@/lib/otp-crypto.server";

export const runtime = "nodejs";

const Schema = z.object({
  trackingId: z.string().min(1).max(20).transform((s) => s.toUpperCase()),
});

type OtpReason =
  | "not_found"
  | "unauthorized"
  | "not_assigned"
  | "expired"
  | "already_verified"
  | "no_otp"
  | null;

export async function POST(req: Request) {
  try {
    const { trackingId } = Schema.parse(await req.json());

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ otp: null, reason: "unauthorized" as OtpReason }, { status: 401 });
    }

    const { data: delivery, error } = await supabaseAdmin
      .from("deliveries")
      .select("customer_id, status, pickup_otp_encrypted, pickup_otp_expires, pickup_verified_at")
      .eq("tracking_id", trackingId)
      .maybeSingle();

    if (error || !delivery) return NextResponse.json({ otp: null, reason: "not_found" as OtpReason });
    const d = delivery as {
      customer_id: string;
      status: string;
      pickup_otp_encrypted: string | null;
      pickup_otp_expires: string | null;
      pickup_verified_at: string | null;
    };
    if (d.customer_id !== user.id) return NextResponse.json({ otp: null, reason: "unauthorized" as OtpReason });
    if (d.status !== "Pickup Assigned") return NextResponse.json({ otp: null, reason: "not_assigned" as OtpReason });
    if (!d.pickup_otp_expires || new Date(d.pickup_otp_expires) <= new Date())
      return NextResponse.json({ otp: null, reason: "expired" as OtpReason });
    if (d.pickup_verified_at) return NextResponse.json({ otp: null, reason: "already_verified" as OtpReason });
    if (!d.pickup_otp_encrypted) return NextResponse.json({ otp: null, reason: "no_otp" as OtpReason });

    const plaintext = decryptOtp(d.pickup_otp_encrypted);
    return NextResponse.json({ otp: plaintext, reason: null as OtpReason });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Bad request";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
