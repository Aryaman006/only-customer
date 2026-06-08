"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Package } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { createClient } from "@/lib/supabase/client";
import { statusColor, type DeliveryStatus } from "@/lib/delivery";
import { format } from "date-fns";

export default function HistoryPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["history"],
    queryFn: async () => {
      const supabase = createClient();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any)
        .from("deliveries")
        .select("id, tracking_id, status, delivery_address, receiver_name, receiver_email, created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Array<{
        id: string;
        tracking_id: string;
        status: string;
        delivery_address: string;
        receiver_name: string;
        receiver_email: string | null;
        created_at: string;
      }>;
    },
  });

  return (
    <>
      <PageHeader title="Order history" />
      <div className="px-4 py-4">
        {isLoading ? (
          <div className="space-y-2">
            {[0, 1, 2, 3].map((i) => <div key={i} className="h-20 animate-pulse rounded-xl bg-muted" />)}
          </div>
        ) : data && data.length > 0 ? (
          <ul className="space-y-2">
            {data.map((d) => (
              <li key={d.id}>
                <Link
                  href={`/track/${encodeURIComponent(d.tracking_id)}`}
                  className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 hover:bg-muted/40"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted">
                    <Package className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="truncate text-sm font-medium text-foreground">{d.tracking_id}</div>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusColor(d.status as DeliveryStatus)}`}>
                        {d.status}
                      </span>
                    </div>
                    <div className="truncate text-xs text-muted-foreground">To {d.receiver_name} • {d.delivery_address}</div>
                    {d.receiver_email && (
                      <div className="truncate text-[11px] text-muted-foreground">{d.receiver_email}</div>
                    )}
                    <div className="text-[10px] text-muted-foreground">{format(new Date(d.created_at), "PP p")}</div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-2xl border border-dashed border-border p-10 text-center">
            <Package className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
            <p className="text-sm font-medium text-foreground">No deliveries yet</p>
            <p className="mt-1 text-xs text-muted-foreground">Create your first parcel from the Send tab.</p>
          </div>
        )}
      </div>
    </>
  );
}
