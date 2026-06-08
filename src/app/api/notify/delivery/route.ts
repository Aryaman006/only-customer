import { NextResponse } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";

const Schema = z.object({
  to: z.string().email().max(254),
  tracking_id: z.string().min(1).max(64),
  status: z.string().min(1).max(32),
  receiver_name: z.string().max(120).nullish(),
});

const STATUS_COPY: Record<string, { subject: (id: string) => string; line: string }> = {
  "Order Created": {
    subject: (id) => `Delivery created · ${id}`,
    line: "Your delivery has been booked and is waiting to be picked up.",
  },
  "Picked Up": {
    subject: (id) => `Parcel picked up · ${id}`,
    line: "Your parcel has been picked up and is on its way.",
  },
  "In Transit": {
    subject: (id) => `In transit · ${id}`,
    line: "Your parcel is on the move toward its destination.",
  },
  "Out for Delivery": {
    subject: (id) => `Out for delivery · ${id}`,
    line: "Your parcel is out for delivery and will arrive soon.",
  },
  Delivered: {
    subject: (id) => `Delivered · ${id}`,
    line: "Your parcel has been delivered. Thank you for using Only!",
  },
  Cancelled: {
    subject: (id) => `Delivery cancelled · ${id}`,
    line: "Your delivery has been cancelled. Contact support if this is unexpected.",
  },
};

function html(trackingId: string, status: string, line: string, receiverName?: string | null) {
  return `<!doctype html>
<html><body style="font-family:Inter,system-ui,sans-serif;background:#f6f7f9;padding:32px;">
  <div style="max-width:520px;margin:auto;background:#fff;border-radius:16px;padding:32px;border:1px solid #eaecef;">
    <h1 style="margin:0 0 8px;font-size:22px;color:#0f172a;">Parcel ${trackingId}</h1>
    <p style="margin:0 0 16px;color:#475569;font-size:14px;">${line}</p>
    <div style="background:#f1f5f9;border-radius:12px;padding:14px 16px;color:#0f172a;font-size:14px;">
      <div><strong>Tracking ID:</strong> ${trackingId}</div>
      <div><strong>Status:</strong> ${status}</div>
      ${receiverName ? `<div><strong>Receiver:</strong> ${receiverName}</div>` : ""}
    </div>
    <p style="margin:24px 0 0;color:#94a3b8;font-size:12px;">This is an automated notification from Only.</p>
  </div>
</body></html>`;
}

export async function POST(req: Request) {
  try {
    const data = Schema.parse(await req.json());
    const RESEND_API_KEY = process.env.RESEND_API_KEY;
    const FROM = process.env.RESEND_FROM_EMAIL;
    if (!RESEND_API_KEY || !FROM) {
      return NextResponse.json({ error: "Email not configured" }, { status: 500 });
    }
    const copy = STATUS_COPY[data.status] ?? {
      subject: (id: string) => `Update · ${id}`,
      line: `Your delivery status is now: ${data.status}.`,
    };
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${RESEND_API_KEY}` },
      body: JSON.stringify({
        from: FROM,
        to: [data.to],
        subject: copy.subject(data.tracking_id),
        html: html(data.tracking_id, data.status, copy.line, data.receiver_name),
        text: `${copy.line}\n\nTracking ID: ${data.tracking_id}\nStatus: ${data.status}`,
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      console.error("Resend error:", res.status, body);
      return NextResponse.json({ error: "Could not send email" }, { status: 502 });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Bad request";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
