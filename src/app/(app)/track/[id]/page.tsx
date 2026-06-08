"use client";

import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  Check, Circle, Clock, KeyRound, Mail, MapPin, Package, Phone, User, XCircle, RefreshCw, CheckCircle2,
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { createClient } from "@/lib/supabase/client";
import { api } from "@/lib/api";
import {
  DELIVERY_STATUSES, isCancelled, isDelivered, statusColor, statusIndex, statusLabel, type DeliveryStatus,
} from "@/lib/delivery";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";

function useOtpCountdown(expiresAt: string | null | undefined) {
  const [secondsLeft, setSecondsLeft] = useState(0);
  useEffect(() => {
    if (!expiresAt) return;
    const expiry = new Date(expiresAt).getTime();
    const calc = () => Math.max(0, Math.floor((expiry - Date.now()) / 1000));
    setSecondsLeft(calc());
    const iv = setInterval(() => {
      const s = calc();
      setSecondsLeft(s);
      if (s === 0) clearInterval(iv);
    }, 1000);
    return () => clearInterval(iv);
  }, [expiresAt]);
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  return { secondsLeft, countdown: `${mins}:${String(secs).padStart(2, "0")}` };
}

function OtpCard({
  otp, expiresAt, label, subtitle, colorScheme = "amber",
}: {
  otp: string;
  expiresAt: string | null | undefined;
  label: string;
  subtitle: string;
  colorScheme?: "amber" | "green";
}) {
  const { secondsLeft, countdown } = useOtpCountdown(expiresAt);
  if (!otp || secondsLeft === 0) return null;
  const colors = colorScheme === "amber"
    ? { border: "border-amber-400 dark:border-amber-500", bg: "bg-amber-50 dark:bg-amber-950/30", icon: "text-amber-600 dark:text-amber-400", title: "text-amber-700 dark:text-amber-400", otp: "text-amber-800 dark:text-amber-200", sub: "text-amber-700 dark:text-amber-400" }
    : { border: "border-green-400 dark:border-green-500", bg: "bg-green-50 dark:bg-green-950/30", icon: "text-green-600 dark:text-green-400", title: "text-green-700 dark:text-green-400", otp: "text-green-800 dark:text-green-200", sub: "text-green-700 dark:text-green-400" };

  return (
    <section className={`rounded-2xl border-2 ${colors.border} ${colors.bg} p-4`}>
      <div className="mb-3 flex items-center gap-2">
        <KeyRound className={`h-4 w-4 ${colors.icon}`} />
        <h2 className={`text-xs font-semibold uppercase tracking-wider ${colors.title}`}>{label}</h2>
        <span className={`ml-auto flex items-center gap-1 text-xs tabular-nums ${colors.icon}`}>
          <Clock className="h-3.5 w-3.5" />
          {countdown}
        </span>
      </div>
      <p className={`py-1 text-center font-mono text-4xl font-bold tracking-[0.18em] select-all ${colors.otp}`}>{otp}</p>
      <p className={`mt-3 text-center text-xs ${colors.sub}`}>{subtitle}</p>
    </section>
  );
}

export default function TrackDetailPage() {
  const params = useParams<{ id: string }>();
  const trackingId = (params?.id ?? "").trim().toUpperCase();

  const delivery = useQuery({
    queryKey: ["delivery", trackingId],
    enabled: !!trackingId,
    queryFn: async () => {
      const supabase = createClient();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any)
        .from("deliveries")
        .select("*")
        .eq("tracking_id", trackingId)
        .maybeSingle();
      if (error) throw error;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return data as any;
    },
  });

  const history = useQuery({
    queryKey: ["delivery-status", delivery.data?.id],
    enabled: !!delivery.data?.id,
    queryFn: async () => {
      const supabase = createClient();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any)
        .from("delivery_status")
        .select("*")
        .eq("delivery_id", delivery.data!.id)
        .order("updated_at", { ascending: false });
      if (error) throw error;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return (data ?? []) as any[];
    },
  });

  useEffect(() => {
    if (!delivery.data?.id) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`delivery:${delivery.data.id}`)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "deliveries",
        filter: `id=eq.${delivery.data.id}`,
      }, () => { delivery.refetch(); })
      .on("postgres_changes", {
        event: "INSERT", schema: "public", table: "delivery_status",
        filter: `delivery_id=eq.${delivery.data.id}`,
      }, () => { history.refetch(); delivery.refetch(); })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [delivery.data?.id]);

  const d = delivery.data;

  const pickupOtpGatesPass =
    d?.status === "Pickup Assigned" &&
    !!d?.pickup_otp_expires &&
    new Date(d.pickup_otp_expires) > new Date() &&
    !d?.pickup_verified_at;

  const otpQuery = useQuery({
    queryKey: ["pickup-otp", trackingId, d?.status, d?.pickup_otp_expires],
    enabled: pickupOtpGatesPass,
    queryFn: () => api<{ otp: string | null; reason: string | null }>("/api/otp/pickup", { trackingId }),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const [localOtp, setLocalOtp] = useState<string | null>(null);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const v = localStorage.getItem(`otp_${trackingId}`);
    setLocalOtp(v);
    if (v && otpQuery.data?.otp) {
      localStorage.removeItem(`otp_${trackingId}`);
    }
  }, [trackingId, otpQuery.data?.otp]);

  const displayPickupOtp = otpQuery.data?.otp ?? localOtp ?? null;

  if (delivery.isLoading) {
    return (
      <>
        <PageHeader title="Tracking" back="/track" />
        <div className="space-y-3 p-4">
          <div className="h-32 animate-pulse rounded-2xl bg-muted" />
          <div className="h-64 animate-pulse rounded-2xl bg-muted" />
        </div>
      </>
    );
  }

  if (delivery.isError) {
    return (
      <>
        <PageHeader title="Tracking" back="/track" />
        <div className="px-4 py-10 text-center">
          <Package className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
          <p className="text-sm font-medium text-foreground">Could not load tracking</p>
          <p className="mt-1 text-xs text-muted-foreground">Check your connection and try again.</p>
          <Button variant="outline" size="sm" className="mt-4" onClick={() => delivery.refetch()}>
            <RefreshCw className="mr-1 h-3.5 w-3.5" /> Retry
          </Button>
        </div>
      </>
    );
  }

  if (!d) {
    return (
      <>
        <PageHeader title="Tracking" back="/track" />
        <div className="px-4 py-10 text-center">
          <Package className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
          <p className="text-sm font-medium text-foreground">No delivery found</p>
          <p className="mt-1 text-xs text-muted-foreground">Check the tracking ID and try again.</p>
        </div>
      </>
    );
  }

  const cancelled = isCancelled(d.status);
  const delivered = isDelivered(d.status);
  const currentIdx = statusIndex(d.status as DeliveryStatus);

  return (
    <>
      <PageHeader title={d.tracking_id} subtitle="Tracking details" back="/track" />
      <div className="space-y-4 px-4 py-4">
        {displayPickupOtp && pickupOtpGatesPass && (
          <OtpCard
            otp={displayPickupOtp}
            expiresAt={d.pickup_otp_expires}
            label="Pickup OTP"
            subtitle="Share this code with the rider when they arrive for pickup."
            colorScheme="amber"
          />
        )}

        {delivered && (
          <section className="rounded-2xl border-2 border-emerald-400 bg-emerald-50 p-4 dark:border-emerald-500 dark:bg-emerald-950/30">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">Delivered!</h2>
            </div>
            <p className="text-xs text-emerald-700 dark:text-emerald-400">
              Your parcel has been successfully delivered. Thank you for using Only.
            </p>
          </section>
        )}

        <section className="rounded-2xl border border-border bg-card p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Current status</span>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusColor(d.status)}`}>
              {statusLabel(d.status)}
            </span>
          </div>
          {cancelled ? (
            <div className="flex items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3">
              <XCircle className="h-5 w-5 shrink-0 text-destructive" />
              <div>
                <div className="text-sm font-semibold text-destructive">Delivery cancelled</div>
                <div className="text-xs text-muted-foreground">Contact support if you need assistance.</div>
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              {DELIVERY_STATUSES.map((s, i) => {
                const done = i <= currentIdx;
                const active = i === currentIdx;
                return (
                  <div key={s} className="flex items-center gap-3">
                    <div className={`flex h-6 w-6 items-center justify-center rounded-full border ${
                      done ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-muted-foreground"
                    }`}>
                      {done ? <Check className="h-3.5 w-3.5" /> : <Circle className="h-2 w-2 fill-current" />}
                    </div>
                    <span className={`text-sm ${active ? "font-semibold text-foreground" : done ? "text-foreground" : "text-muted-foreground"}`}>
                      {statusLabel(s)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-card p-4">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Parcel</h2>
          <dl className="space-y-3 text-sm">
            <div className="flex gap-3">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="flex-1">
                <dt className="text-xs text-muted-foreground">Pickup</dt>
                <dd className="text-foreground">{d.pickup_address}</dd>
              </div>
            </div>
            <div className="flex gap-3">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div className="flex-1">
                <dt className="text-xs text-muted-foreground">Delivery</dt>
                <dd className="text-foreground">{d.delivery_address}</dd>
              </div>
            </div>
            <div className="flex gap-3">
              <User className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="flex-1">
                <dt className="text-xs text-muted-foreground">Receiver</dt>
                <dd className="text-foreground">{d.receiver_name}</dd>
              </div>
            </div>
            <div className="flex gap-3">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="flex-1">
                <dt className="text-xs text-muted-foreground">Phone</dt>
                <dd className="text-foreground">{d.receiver_phone}</dd>
              </div>
            </div>
            {d.receiver_email && (
              <div className="flex gap-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="flex-1">
                  <dt className="text-xs text-muted-foreground">Receiver email</dt>
                  <dd className="break-all text-foreground">{d.receiver_email}</dd>
                </div>
              </div>
            )}
            <div className="flex gap-3">
              <Package className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="flex-1">
                <dt className="text-xs text-muted-foreground">Parcel</dt>
                <dd className="text-foreground">
                  {d.parcel_type}
                  {d.weight ? ` · ${d.weight} kg` : ""}
                </dd>
                {d.instructions && (
                  <dd className="mt-1 text-xs text-muted-foreground italic">&ldquo;{d.instructions}&rdquo;</dd>
                )}
              </div>
            </div>
          </dl>
        </section>

        {d.amount && (
          <section className="rounded-2xl border border-border bg-card p-4">
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Payment</h2>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Amount paid</span>
              <span className="font-semibold text-foreground">₹{d.amount}</span>
            </div>
            {d.payment_status && (
              <div className="flex items-center justify-between text-sm mt-1">
                <span className="text-muted-foreground">Status</span>
                <span className="font-medium text-emerald-600 capitalize">{d.payment_status}</span>
              </div>
            )}
          </section>
        )}

        <section className="rounded-2xl border border-border bg-card p-4">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Status history</h2>
          {history.isLoading ? (
            <div className="h-16 animate-pulse rounded-lg bg-muted" />
          ) : (
            <ol className="space-y-3">
              {(history.data ?? []).map((h) => (
                <li key={h.id} className="flex gap-3">
                  <div className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
                  <div className="flex-1">
                    <div className="text-sm font-medium text-foreground">{statusLabel(h.status)}</div>
                    <div className="text-xs text-muted-foreground">{format(new Date(h.updated_at), "PP p")}</div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </>
  );
}
