"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { PackagePlus, MapPin, History, Package, TrendingUp, Clock, CheckCircle2, Download } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { statusColor, type DeliveryStatus } from "@/lib/delivery";
import { formatDistanceToNow } from "date-fns";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { usePwaInstall, isAppInstalled } from "@/components/PwaInstallPrompt";

export default function DashboardPage() {
  const { user } = useAuth();
  const { canInstall, isInstalling, install } = usePwaInstall();
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard", "recent"],
    queryFn: async () => {
      const supabase = createClient();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any)
        .from("deliveries")
        .select("id, tracking_id, status, delivery_address, created_at")
        .order("created_at", { ascending: false })
        .limit(8);
      if (error) throw error;
      return (data ?? []) as Array<{
        id: string;
        tracking_id: string;
        status: string;
        delivery_address: string;
        created_at: string;
      }>;
    },
  });

  const name = user?.email?.split("@")[0] ?? "there";
  
  const showTopInstall = canInstall && !isAppInstalled() && typeof window !== "undefined" && window.innerWidth < 768;

  const stats = (() => {
    const list = data ?? [];
    const inTransit = list.filter((d) =>
      ["Pickup Assigned", "Picked Up", "In Transit", "Out for Delivery"].includes(d.status),
    ).length;
    const delivered = list.filter((d) => d.status === "Delivered").length;
    return { total: list.length, inTransit, delivered };
  })();

  return (
    <>
      <PageHeader 
        title={`Welcome ${name}`}
        right={showTopInstall && (
          <Button
            onClick={install}
            disabled={isInstalling}
            className="h-9 px-3 text-xs bg-gradient-cta hover:opacity-95"
          >
            <Download className="h-4 w-4 mr-1" />
            {isInstalling ? "..." : "Install"}
          </Button>
        )}
      />
      <div className="w-full px-4 pb-6 pt-5 md:px-8 md:pt-10 md:pb-12 overflow-x-hidden">
      <div className="mx-auto w-full max-w-6xl">
        <div className="mb-5 md:mb-8 md:flex md:items-end md:justify-between">
          <div className="min-w-0">
            {/* We moved the welcome text to the PageHeader for consistency, but keep this for desktop if needed */}
            <p className="text-sm text-muted-foreground hidden md:block">Welcome back</p>
            <h1 className="text-xl md:text-2xl font-bold capitalize text-foreground truncate hidden md:block">{name}</h1>
          </div>
          <Link
            href="/create"
            className="mt-3 hidden h-11 min-h-[44px] items-center gap-2 self-end rounded-xl bg-gradient-cta px-5 text-sm font-semibold text-white shadow-soft hover:opacity-95 md:inline-flex flex-shrink-0"
          >
            <PackagePlus className="h-4 w-4" />
            New delivery
          </Link>
        </div>

        <div className="mb-5 grid grid-cols-2 sm:grid-cols-3 gap-3 md:gap-4">
          <StatCard label="Recent deliveries" value={stats.total} Icon={Package} accent="text-foreground" />
          <StatCard label="In transit" value={stats.inTransit} Icon={Clock} accent="text-primary" />
          <StatCard label="Delivered" value={stats.delivered} Icon={CheckCircle2} accent="text-emerald-600" />
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          <div className="md:col-span-1 md:order-2 md:space-y-4">
            <Link
              href="/create"
              className="flex items-center gap-4 rounded-2xl bg-gradient-to-br from-primary to-primary-deep p-4 text-primary-foreground shadow-lg transition-transform active:scale-[0.99] min-h-[44px] md:hidden"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/20 flex-shrink-0">
                <PackagePlus className="h-6 w-6" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-base font-semibold">Send a parcel</div>
                <div className="text-xs opacity-90">Create a new delivery in seconds</div>
              </div>
            </Link>

            <div className="hidden rounded-2xl bg-gradient-to-br from-primary to-primary-deep p-6 text-primary-foreground shadow-card md:block">
              <TrendingUp className="h-6 w-6 opacity-80" />
              <div className="mt-3 text-lg font-semibold leading-snug">Ship anywhere in minutes</div>
              <p className="mt-1 text-sm opacity-90">
                Book a rider, pay securely, and track every step in real time.
              </p>
              <Link
                href="/create"
                className="mt-4 inline-flex h-10 min-h-[44px] items-center gap-2 rounded-lg bg-white/15 px-4 text-sm font-semibold backdrop-blur hover:bg-white/25"
              >
                <PackagePlus className="h-4 w-4" />
                Send a parcel
              </Link>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 md:mt-0 md:grid-cols-1">
              <Link
                href="/track"
                className="flex flex-col items-start gap-2 rounded-2xl border border-border bg-card p-4 hover:bg-muted/40 min-h-[44px] md:flex-row md:items-center md:gap-3"
              >
                <MapPin className="h-5 w-5 text-primary flex-shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-foreground">Track parcel</div>
                  <div className="text-xs text-muted-foreground">Enter a tracking ID</div>
                </div>
              </Link>
              <Link
                href="/history"
                className="flex flex-col items-start gap-2 rounded-2xl border border-border bg-card p-4 hover:bg-muted/40 min-h-[44px] md:flex-row md:items-center md:gap-3"
              >
                <History className="h-5 w-5 text-primary flex-shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-foreground">Order history</div>
                  <div className="text-xs text-muted-foreground">All your parcels</div>
                </div>
              </Link>
            </div>
          </div>

          <div className="md:col-span-2 md:order-1 min-w-0">
            <div className="mb-3 flex items-center justify-between md:mb-4">
              <h2 className="text-sm font-semibold text-foreground md:text-base">Recent deliveries</h2>
              <Link href="/history" className="text-xs font-medium text-primary md:text-sm min-h-[44px] inline-flex items-center flex-shrink-0">See all</Link>
            </div>

            {isLoading ? (
              <div className="space-y-2">
                {[0, 1, 2, 3].map((i) => <div key={i} className="h-20 animate-pulse rounded-xl bg-muted" />)}
              </div>
            ) : data && data.length > 0 ? (
              <ul className="space-y-2 md:overflow-hidden md:rounded-2xl md:border md:border-border md:bg-card md:space-y-0">
                {data.map((d, idx) => (
                  <li key={d.id} className={idx > 0 ? "md:border-t md:border-border" : undefined}>
                    <Link
                      href={`/track/${encodeURIComponent(d.tracking_id)}`}
                      className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 hover:bg-muted/40 min-h-[44px] md:rounded-none md:border-0 md:px-5 md:py-4"
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted md:h-11 md:w-11 flex-shrink-0">
                        <Package className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-foreground">{d.tracking_id}</div>
                        <div className="truncate text-xs text-muted-foreground">{d.delivery_address}</div>
                      </div>
                      <div className="flex flex-col items-end gap-1 flex-shrink-0">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusColor(d.status as DeliveryStatus)}`}>
                          {d.status}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          {formatDistanceToNow(new Date(d.created_at), { addSuffix: true })}
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rounded-2xl border border-dashed border-border p-6 text-center md:p-12">
                <Package className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
                <p className="text-sm font-medium text-foreground">No deliveries yet</p>
                <p className="mt-1 text-xs text-muted-foreground">Your parcels will appear here.</p>
                <Link
                  href="/create"
                  className="mt-4 inline-flex h-10 min-h-[44px] items-center gap-2 rounded-lg bg-gradient-cta px-4 text-sm font-semibold text-white hover:opacity-95"
                >
                  <PackagePlus className="h-4 w-4" />
                  Send your first parcel
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
    </>
  );
}

function StatCard({
  label, value, Icon, accent,
}: {
  label: string;
  value: number;
  Icon: typeof Package;
  accent: string;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-3 shadow-soft md:p-4">
      <div className="flex items-center justify-between">
        <span className="text-[10px] md:text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</span>
        <Icon className={`h-4 w-4 ${accent}`} />
      </div>
      <div className={`mt-2 text-xl md:text-2xl font-bold tabular-nums ${accent}`}>{value}</div>
    </div>
  );
}
