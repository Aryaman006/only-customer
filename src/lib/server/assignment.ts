/**
 * Server-side rider assignment + pickup OTP logic.
 * Called from razorpay.functions.ts after payment verified and delivery row created.
 *
 * FIXES vs original:
 *   - Uses pickup_latitude/pickup_longitude for distance (not delivery_latitude/longitude)
 *   - Status set to "Pickup Assigned" (matching DB enum exactly)
 *   - pickup_otp_encrypted column is now populated (was missing from migration)
 *   - Logging improved for production debugging
 */
import crypto from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase-admin.server";
import { encryptOtp } from "@/lib/otp-crypto.server";

const STATUS_PICKUP_ASSIGNED = "Pickup Assigned" as const;

// ─── Haversine distance (km) ──────────────────────────────────────────────────
function haversineKm(
  lat1: number, lng1: number,
  lat2: number, lng2: number,
): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.asin(Math.sqrt(a));
}

// ─── 8-digit cryptographically random OTP ────────────────────────────────────
function generateOtp(): {
  plaintext: string;
  hash: string;
  encrypted: string;
  expires: string;
} {
  const buf = crypto.randomBytes(4);
  const num = buf.readUInt32BE(0) % 90_000_000; // 0..89999999
  const plaintext = String(10_000_000 + num);   // 10000000..99999999
  const hash = crypto.createHash("sha256").update(plaintext).digest("hex");
  const encrypted = encryptOtp(plaintext);
  const expires = new Date(Date.now() + 30 * 60 * 1000).toISOString(); // 30 min
  return { plaintext, hash, encrypted, expires };
}

// ─── Public result type ───────────────────────────────────────────────────────
export type AssignmentResult =
  | { assigned: true; riderId: string; assignmentId: string; otpPlaintext: string }
  | { assigned: false; reason: string };

// ─── Main orchestrator ────────────────────────────────────────────────────────
export async function triggerRiderAssignment(
  deliveryId: string,
  // FIX: use PICKUP coordinates (where rider goes to collect), not delivery coords
  pickupLat: number | null | undefined,
  pickupLng: number | null | undefined,
): Promise<AssignmentResult> {
  console.log("[assignment] triggerRiderAssignment", { deliveryId, pickupLat, pickupLng });

  // Step 1: coordinates must exist for distance-based assignment
  if (pickupLat == null || pickupLng == null) {
    console.log("[assignment] No pickup coordinates — marking assignment_pending=true");
    await supabaseAdmin
      .from("deliveries")
      .update({ assignment_pending: true })
      .eq("id", deliveryId);
    return { assigned: false, reason: "No pickup coordinates — assignment pending" };
  }

  // Step 2: query eligible riders
  const { data: allRiders, error: ridersErr } = await supabaseAdmin
    .from("riders")
    .select("id, full_name, latitude, longitude")
    .eq("approved", true)
    .eq("online", true)
    .eq("available", true)
    .eq("is_active", true)
    .not("latitude", "is", null)
    .not("longitude", "is", null);

  if (ridersErr) {
    console.error("[assignment] Rider query error:", ridersErr.message);
    await supabaseAdmin
      .from("deliveries")
      .update({ assignment_pending: true })
      .eq("id", deliveryId);
    return { assigned: false, reason: `Rider query failed: ${ridersErr.message}` };
  }

  console.log("[assignment] Eligible riders found:", allRiders?.length ?? 0);

  if (!allRiders?.length) {
    await supabaseAdmin
      .from("deliveries")
      .update({ assignment_pending: true })
      .eq("id", deliveryId);
    return { assigned: false, reason: "No eligible riders online" };
  }

  // Step 3: Haversine sort, pick nearest
  let nearest: { id: string; fullName: string | null; distKm: number } | null = null;

  for (const r of allRiders) {
    const rLat = r.latitude as number;
    const rLng = r.longitude as number;
    const distKm = haversineKm(pickupLat, pickupLng, rLat, rLng);
    console.log(`[assignment] Rider ${r.id} (${r.full_name ?? "?"}) dist=${distKm.toFixed(3)}km`);
    if (!nearest || distKm < nearest.distKm) {
      nearest = { id: r.id as string, fullName: r.full_name as string | null, distKm };
    }
  }

  if (!nearest) {
    await supabaseAdmin
      .from("deliveries")
      .update({ assignment_pending: true })
      .eq("id", deliveryId);
    return { assigned: false, reason: "Distance sort failed" };
  }

  console.log(`[assignment] Nearest: ${nearest.id} (${nearest.fullName ?? "?"}) ${nearest.distKm.toFixed(3)}km`);

  // Step 4: insert rider_assignments row (triggers Realtime → Rider PWA)
  const { data: assignment, error: aErr } = await supabaseAdmin
    .from("rider_assignments")
    .insert({
      delivery_id: deliveryId,
      rider_id: nearest.id,
      status: "active",
    })
    .select("id")
    .single();

  if (aErr || !assignment) {
    console.error("[assignment] rider_assignments insert failed:", aErr?.message);
    await supabaseAdmin
      .from("deliveries")
      .update({ assignment_pending: true })
      .eq("id", deliveryId);
    return { assigned: false, reason: aErr?.message ?? "rider_assignments insert failed" };
  }

  // Step 5: generate pickup OTP
  const otp = generateOtp();
  console.log("[assignment] OTP generated, expires:", otp.expires);

  // Step 6: update deliveries — status, assigned_rider_id, OTP
  const { error: updateErr } = await supabaseAdmin
    .from("deliveries")
    .update({
      assigned_rider_id: nearest.id,
      assignment_pending: false,
      status: STATUS_PICKUP_ASSIGNED,
      pickup_otp_hash: otp.hash,
      pickup_otp_encrypted: otp.encrypted,  // FIX: was missing from original
      pickup_otp_expires: otp.expires,
    })
    .eq("id", deliveryId);

  if (updateErr) {
    console.error("[assignment] deliveries update failed:", updateErr.message);
    // If enum issue, log action required
    if (updateErr.code === "22P02") {
      console.error("[assignment] ENUM MISSING — run: ALTER TYPE delivery_status_enum ADD VALUE IF NOT EXISTS 'Pickup Assigned';");
    }
    return { assigned: false, reason: `deliveries update failed: ${updateErr.message}` };
  }

  // Step 7: delivery_status history row
  const { error: statusErr } = await supabaseAdmin
    .from("delivery_status")
    .insert({
      delivery_id: deliveryId,
      status: STATUS_PICKUP_ASSIGNED,
      updated_by: nearest.id,
    });

  if (statusErr) {
    // Non-fatal — delivery update succeeded, history is best-effort
    console.error("[assignment] delivery_status insert failed (non-fatal):", statusErr.message);
  }

  console.log("[assignment] Complete — riderId:", nearest.id, "assignmentId:", assignment.id);

  return {
    assigned: true,
    riderId: nearest.id,
    assignmentId: assignment.id as string,
    otpPlaintext: otp.plaintext,
  };
}

// ─── Generate and store delivery OTP ─────────────────────────────────────────
// Called when delivery status reaches "Out for Delivery".
// Stores SHA-256 hash in delivery_verification_otps and emails the receiver.
export async function generateDeliveryOtp(
  deliveryId: string,
  receiverEmail: string,
  resendApiKey?: string,
  resendFrom?: string,
): Promise<{ otpPlaintext: string; expiresAt: string }> {
  const buf = crypto.randomBytes(4);
  const num = buf.readUInt32BE(0) % 90_000_000;
  const plaintext = String(10_000_000 + num);
  const hash = crypto.createHash("sha256").update(plaintext).digest("hex");
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hour

  // Delete any existing unverified delivery OTPs for this delivery
  await supabaseAdmin
    .from("delivery_verification_otps")
    .delete()
    .eq("delivery_id", deliveryId)
    .eq("kind", "delivery")
    .is("verified_at", null);

  // Insert new OTP record
  const { error } = await supabaseAdmin
    .from("delivery_verification_otps")
    .insert({
      delivery_id: deliveryId,
      otp_hash: hash,
      expires_at: expiresAt,
      kind: "delivery",
    });

  if (error) {
    console.error("[deliveryOtp] insert failed:", error.message);
    throw new Error("Failed to generate delivery OTP: " + error.message);
  }

  // Send OTP to receiver via email if Resend is configured
  if (resendApiKey && resendFrom && receiverEmail) {
    try {
      const { data: delivery } = await supabaseAdmin
        .from("deliveries")
        .select("tracking_id, receiver_name")
        .eq("id", deliveryId)
        .single();

      const emailHtml = `<!doctype html>
<html><body style="font-family:Inter,system-ui,sans-serif;background:#f6f7f9;padding:32px;">
  <div style="max-width:520px;margin:auto;background:#fff;border-radius:16px;padding:32px;border:1px solid #eaecef;">
    <h1 style="margin:0 0 8px;font-size:22px;color:#0f172a;">Your parcel is arriving!</h1>
    <p style="margin:0 0 20px;color:#475569;font-size:14px;">
      Hi ${delivery?.receiver_name ?? "there"}, your delivery is out for delivery.
      Please provide this OTP to the rider to collect your parcel.
    </p>
    <div style="background:#fef3c7;border:2px solid #f59e0b;border-radius:12px;padding:20px;text-align:center;margin-bottom:20px;">
      <div style="font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.1em;color:#92400e;margin-bottom:8px;">Delivery OTP</div>
      <div style="font-size:40px;font-weight:900;letter-spacing:.2em;font-family:monospace;color:#78350f;">${plaintext}</div>
      <div style="font-size:12px;color:#92400e;margin-top:8px;">Valid for 1 hour</div>
    </div>
    <div style="background:#f1f5f9;border-radius:12px;padding:14px 16px;color:#0f172a;font-size:14px;">
      <div><strong>Tracking ID:</strong> ${delivery?.tracking_id ?? deliveryId}</div>
    </div>
    <p style="margin:24px 0 0;color:#94a3b8;font-size:12px;">Share this code ONLY with the rider who arrives for delivery.</p>
  </div>
</body></html>`;

      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${resendApiKey}`,
        },
        body: JSON.stringify({
          from: resendFrom,
          to: [receiverEmail],
          subject: `Your delivery OTP — ${delivery?.tracking_id ?? ""}`,
          html: emailHtml,
          text: `Your delivery OTP: ${plaintext}\n\nProvide this code to the rider. Valid for 1 hour.`,
        }),
      });
      console.log("[deliveryOtp] Email sent to:", receiverEmail);
    } catch (emailErr) {
      console.error("[deliveryOtp] Email send failed (non-fatal):", emailErr);
    }
  }

  return { otpPlaintext: plaintext, expiresAt };
}
