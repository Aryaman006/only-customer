"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { PageHeader } from "@/components/PageHeader";
import { PickupLocationField } from "@/components/PickupLocationField";
import { DeliveryLocationPicker } from "@/components/DeliveryLocationPicker";
import { LocationMapPreview } from "@/components/LocationMapPreview";
import { PARCEL_TYPES } from "@/lib/delivery";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { calculateDeliveryFareINR, rupeesToPaise } from "@/lib/pricing";
import { openRazorpayCheckout } from "@/lib/razorpay-client";

// Response shapes mirror the Phase-3 route handlers under app/api/.
interface RazorpayOrderResponse {
  key_id: string;
  order_id: string;
  amount: number;
  currency: string;
}

interface CreatedDelivery {
  id: string;
  tracking_id: string;
  status: string;
  receiver_name: string;
  rider_assigned?: boolean;
  assignment_pending?: boolean;
  pickup_otp?: string | null;
}

export default function CreatePage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    pickup_address: "",
    delivery_address: "",
    sender_name: "",
    receiver_name: "",
    receiver_phone: "",
    receiver_email: "",
    parcel_type: "Small Package",
    weight: "",
    instructions: "",
  });

  const [pickupCoords, setPickupCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [deliveryCoords, setDeliveryCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const fareInr = useMemo(
    () => calculateDeliveryFareINR(form.parcel_type, form.weight ? Number(form.weight) : null),
    [form.parcel_type, form.weight],
  );

  function update<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function handlePickupChange(address: string, lat?: number, lng?: number) {
    update("pickup_address", address);
    if (lat != null && lng != null) setPickupCoords({ lat, lng });
    else setPickupCoords(null);
  }

  function handleDeliveryChange(address: string, lat?: number, lng?: number) {
    update("delivery_address", address);
    if (lat != null && lng != null) setDeliveryCoords({ lat, lng });
    else setDeliveryCoords(null);
  }

  const showMapPreview =
    pickupCoords != null &&
    deliveryCoords != null &&
    form.pickup_address.trim().length > 0 &&
    form.delivery_address.trim().length > 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const email = form.receiver_email.trim().toLowerCase();
    if (!email || !EMAIL_RE.test(email)) {
      setEmailError("Enter a valid receiver email");
      toast.error("Receiver email is invalid");
      return;
    }
    setEmailError(null);
    setBusy(true);

    const deliveryPayload = {
      pickup_address: form.pickup_address.trim(),
      delivery_address: form.delivery_address.trim(),
      sender_name: form.sender_name.trim(),
      receiver_name: form.receiver_name.trim(),
      receiver_phone: form.receiver_phone.trim(),
      receiver_email: email,
      parcel_type: form.parcel_type,
      weight: form.weight ? Number(form.weight) : null,
      instructions: form.instructions.trim() || null,
      pickup_latitude: pickupCoords?.lat ?? null,
      pickup_longitude: pickupCoords?.lng ?? null,
      delivery_latitude: deliveryCoords?.lat ?? null,
      delivery_longitude: deliveryCoords?.lng ?? null,
    };

    const amountPaise = rupeesToPaise(fareInr);

    try {
      const order = await api<RazorpayOrderResponse>("/api/razorpay/order", {
        amount: amountPaise,
        currency: "INR",
        receipt: `dlv_${Date.now().toString(36)}`,
      });

      if (!order?.key_id || !order?.order_id) {
        throw new Error(
          "Payment setup failed — Razorpay keys may not be configured. " +
            "Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to your environment.",
        );
      }

      const rzpResponse = await new Promise<{
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }>((resolve, reject) => {
        openRazorpayCheckout({
          key: order.key_id,
          amount: order.amount,
          currency: order.currency,
          name: "Only",
          description: `Delivery to ${deliveryPayload.receiver_name}`,
          order_id: order.order_id,
          prefill: {
            name: deliveryPayload.sender_name,
            email: user.email ?? undefined,
            contact: deliveryPayload.receiver_phone,
          },
          theme: { color: "#0f172a" },
          handler: (resp) => resolve(resp),
          modal: { ondismiss: () => reject(new Error("Payment cancelled")) },
        }).catch(reject);
      });

      const delivery = await api<CreatedDelivery>("/api/razorpay/verify", {
        ...rzpResponse,
        amount: amountPaise,
        currency: "INR",
        delivery: deliveryPayload,
      });

      // Fire and forget receipt email (Phase 3 endpoint).
      api("/api/notify/delivery", {
        to: user.email!,
        tracking_id: delivery.tracking_id,
        status: delivery.status,
        receiver_name: delivery.receiver_name,
      }).catch((err) => console.warn("notify:", err));

      await qc.invalidateQueries({ queryKey: ["dashboard"] });
      await qc.invalidateQueries({ queryKey: ["history"] });

      if (delivery.rider_assigned && delivery.pickup_otp) {
        localStorage.setItem(`otp_${delivery.tracking_id}`, delivery.pickup_otp);
        toast.success(`Delivery booked · Rider assigned!`, {
          description: `Your pickup OTP is ${delivery.pickup_otp} — also shown on the tracking page for 30 min.`,
          duration: 15_000,
        });
      } else if (delivery.assignment_pending) {
        toast.success(`Delivery created: ${delivery.tracking_id}`, {
          description: "No riders are online right now — you'll be notified when one is assigned.",
          duration: 8_000,
        });
      } else {
        toast.success(`Delivery created: ${delivery.tracking_id}`);
      }

      router.push(`/track/${encodeURIComponent(delivery.tracking_id)}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not create delivery";
      if (msg === "Payment cancelled") {
        toast.message("Payment cancelled — no delivery was created");
      } else {
        toast.error(msg);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Send a parcel" back="/dashboard" />
      <form onSubmit={handleSubmit} className="px-4 py-5 md:px-8 md:py-8">
        <div className="mx-auto w-full max-w-md md:max-w-6xl">
          <div className="grid gap-5 md:gap-8 lg:grid-cols-3">
            <div className="space-y-5 lg:col-span-2 lg:space-y-6">
              <section className="space-y-4 lg:rounded-2xl lg:border lg:border-border lg:bg-card lg:p-6 lg:shadow-soft">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Pickup &amp; delivery
                </h2>
                <PickupLocationField value={form.pickup_address} onChange={handlePickupChange} />
                <DeliveryLocationPicker
                  value={form.delivery_address}
                  lat={deliveryCoords?.lat ?? null}
                  lng={deliveryCoords?.lng ?? null}
                  onChange={handleDeliveryChange}
                />
              </section>

              {showMapPreview && (
                <LocationMapPreview
                  pickupLat={pickupCoords!.lat}
                  pickupLng={pickupCoords!.lng}
                  deliveryLat={deliveryCoords!.lat}
                  deliveryLng={deliveryCoords!.lng}
                  pickupAddress={form.pickup_address}
                  deliveryAddress={form.delivery_address}
                />
              )}

              <section className="space-y-3 lg:rounded-2xl lg:border lg:border-border lg:bg-card lg:p-6 lg:shadow-soft">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Parcel</h2>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Parcel type</Label>
                    <Select value={form.parcel_type} onValueChange={(v) => update("parcel_type", v)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {PARCEL_TYPES.map((t) => (
                          <SelectItem key={t} value={t}>{t}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="weight">Weight (kg)</Label>
                    <Input
                      id="weight"
                      type="number"
                      step="0.1"
                      min="0"
                      inputMode="decimal"
                      value={form.weight}
                      onChange={(e) => update("weight", e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="notes">Special instructions (optional)</Label>
                  <Textarea
                    id="notes"
                    rows={3}
                    value={form.instructions}
                    onChange={(e) => update("instructions", e.target.value)}
                    placeholder="Fragile, leave at door, etc."
                  />
                </div>
              </section>
            </div>

            <div className="space-y-5 lg:space-y-6">
              <section className="space-y-3 lg:rounded-2xl lg:border lg:border-border lg:bg-card lg:p-6 lg:shadow-soft">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Contact</h2>
                <div className="space-y-1.5">
                  <Label htmlFor="sender">Sender name</Label>
                  <Input id="sender" required value={form.sender_name}
                    onChange={(e) => update("sender_name", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="receiver">Receiver name</Label>
                  <Input id="receiver" required value={form.receiver_name}
                    onChange={(e) => update("receiver_name", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="phone">Receiver phone</Label>
                  <Input
                    id="phone" type="tel" inputMode="tel" required
                    value={form.receiver_phone}
                    onChange={(e) => update("receiver_phone", e.target.value)}
                    placeholder="+91 98765 43210"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="receiver_email">Receiver email</Label>
                  <Input
                    id="receiver_email" type="email" inputMode="email" autoComplete="email" required
                    value={form.receiver_email}
                    onChange={(e) => {
                      update("receiver_email", e.target.value);
                      if (emailError) setEmailError(null);
                    }}
                    onBlur={() => {
                      const v = form.receiver_email.trim().toLowerCase();
                      if (v && !EMAIL_RE.test(v)) setEmailError("Enter a valid email address");
                    }}
                    aria-invalid={!!emailError}
                    placeholder="receiver@example.com"
                  />
                  {emailError && <p className="text-xs font-medium text-destructive">{emailError}</p>}
                </div>
              </section>

              <div className="space-y-3 lg:sticky lg:top-24">
                <section className="rounded-xl border bg-muted/40 p-4 lg:rounded-2xl lg:border-border lg:bg-card lg:p-6 lg:shadow-soft">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Delivery charge</span>
                    <span className="text-xl font-semibold tabular-nums lg:text-2xl">₹{fareInr.toFixed(2)}</span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Includes base fare, weight, and parcel-type surcharge.
                  </p>
                </section>

                <Button type="submit" disabled={busy} className="h-12 w-full text-base">
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : `Continue · Pay ₹${fareInr.toFixed(2)}`}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </form>
    </>
  );
}
