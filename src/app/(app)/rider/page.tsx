"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Package, MapPin, Phone, User, Clock, Loader2, Bell, CheckCircle2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { PageHeader } from "@/components/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import type { RealtimeChannel } from "@supabase/supabase-js";

interface Assignment {
  id: string;
  assigned_at: string;
  status: string;
  deliveries: {
    id: string;
    tracking_id: string;
    pickup_address: string;
    delivery_address: string;
    sender_name: string;
    receiver_name: string;
    receiver_phone: string;
    parcel_type: string;
    weight: number | null;
    status: string;
    instructions: string | null;
  } | null;
}

export default function RiderPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [realtimeStatus, setRealtimeStatus] = useState<"connecting" | "connected" | "error">("connecting");
  const channelRef = useRef<RealtimeChannel | null>(null);

  const { data: rider, isLoading: riderLoading } = useQuery({
    queryKey: ["rider-profile", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const supabase = createClient();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any)
        .from("riders")
        .select("id, full_name, approved, online, available, is_active")
        .eq("user_id", user!.id)
        .single();
      if (error) throw error;
      return data as {
        id: string;
        full_name: string | null;
        approved: boolean;
        online: boolean;
        available: boolean;
        is_active: boolean;
      };
    },
  });

  const { data: assignments = [], isLoading: assignLoading } = useQuery({
    queryKey: ["rider-assignments", rider?.id],
    enabled: !!rider?.id,
    queryFn: async () => {
      const supabase = createClient();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any)
        .from("rider_assignments")
        .select(`
          id, assigned_at, status,
          deliveries (
            id, tracking_id, pickup_address, delivery_address,
            sender_name, receiver_name, receiver_phone,
            parcel_type, weight, status, instructions
          )
        `)
        .eq("rider_id", rider!.id)
        .eq("status", "active")
        .order("assigned_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Assignment[];
    },
  });

  useEffect(() => {
    if (!rider?.id) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`rider-assignments:${rider.id}`)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "rider_assignments",
        filter: `rider_id=eq.${rider.id}`,
      }, () => {
        qc.invalidateQueries({ queryKey: ["rider-assignments", rider.id] });
        toast.success("New delivery assigned!", {
          description: "A parcel has been assigned to you.",
          icon: <Bell className="h-4 w-4" />,
        });
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") setRealtimeStatus("connected");
        else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") setRealtimeStatus("error");
      });

    channelRef.current = channel;
    return () => { supabase.removeChannel(channel); };
  }, [rider?.id, qc]);

  const loading = riderLoading || assignLoading;

  if (riderLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!rider) {
    return (
      <>
        <PageHeader title="Rider Dashboard" back="/dashboard" />
        <div className="px-4 py-10 text-center">
          <Package className="mx-auto mb-4 h-12 w-12 text-muted-foreground/40" />
          <p className="font-medium text-foreground">No rider profile found</p>
          <p className="mt-1 text-sm text-muted-foreground">
            You need an approved rider profile to access this dashboard.
          </p>
          <Button asChild className="mt-6">
            <Link href="/dashboard">Back to dashboard</Link>
          </Button>
        </div>
      </>
    );
  }

  if (!rider.approved) {
    return (
      <>
        <PageHeader title="Rider Dashboard" back="/dashboard" />
        <div className="px-4 py-10 text-center">
          <Clock className="mx-auto mb-4 h-12 w-12 text-amber-400" />
          <p className="font-medium text-foreground">Account pending approval</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Your rider account is not yet approved. An admin will review it shortly.
          </p>
        </div>
      </>
    );
  }

  const pending = assignments.filter((a) => {
    const s = a.deliveries?.status;
    return s === "Order Created" || s === "Pickup Assigned";
  });
  const active = assignments.filter((a) => {
    const s = a.deliveries?.status;
    return s === "Picked Up" || s === "In Transit" || s === "Out for Delivery";
  });

  return (
    <>
      <PageHeader title="Rider Dashboard" back="/dashboard" />
      <div className="px-4 py-4 space-y-5">
        <div className="flex items-center justify-between rounded-xl border bg-muted/30 px-4 py-3">
          <div className="flex items-center gap-2">
            <div className={`h-2.5 w-2.5 rounded-full ${
              realtimeStatus === "connected" ? "bg-emerald-500"
                : realtimeStatus === "error" ? "bg-red-500"
                : "bg-amber-400 animate-pulse"
            }`} />
            <span className="text-sm font-medium text-foreground">{rider.full_name ?? user?.email}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Badge variant={rider.online ? "default" : "secondary"} className="text-xs">
              {rider.online ? "Online" : "Offline"}
            </Badge>
            <Badge variant={rider.available ? "default" : "secondary"} className="text-xs">
              {rider.available ? "Available" : "Busy"}
            </Badge>
          </div>
        </div>

        {realtimeStatus === "connected" && (
          <p className="flex items-center gap-1.5 text-xs text-emerald-600">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Live — new assignments appear automatically
          </p>
        )}
        {realtimeStatus === "error" && (
          <p className="text-xs text-red-600">Realtime disconnected — assignments may not update automatically</p>
        )}

        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Pending Pickup ({pending.length})
          </h2>
          {loading && (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          )}
          {!loading && pending.length === 0 && (
            <div className="rounded-xl border border-dashed px-4 py-8 text-center">
              <Package className="mx-auto mb-2 h-8 w-8 text-muted-foreground/30" />
              <p className="text-sm text-muted-foreground">No pending pickups right now</p>
            </div>
          )}
          {pending.map((a) => <AssignmentCard key={a.id} assignment={a} />)}
        </section>

        {active.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Active Deliveries ({active.length})
            </h2>
            {active.map((a) => <AssignmentCard key={a.id} assignment={a} />)}
          </section>
        )}
      </div>
    </>
  );
}

function AssignmentCard({ assignment: a }: { assignment: Assignment }) {
  const d = a.deliveries;
  if (!d) return null;
  const statusColors: Record<string, string> = {
    "Order Created": "bg-slate-100 text-slate-700",
    "Pickup Assigned": "bg-amber-50 text-amber-700 border border-amber-200",
    "Picked Up": "bg-blue-50 text-blue-700",
    "In Transit": "bg-indigo-50 text-indigo-700",
    "Out for Delivery": "bg-purple-50 text-purple-700",
    "Delivered": "bg-emerald-50 text-emerald-700",
  };
  return (
    <div className="space-y-3 rounded-xl border bg-card p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-foreground">{d.tracking_id}</p>
          <p className="text-xs text-muted-foreground">Assigned {new Date(a.assigned_at).toLocaleString()}</p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColors[d.status] ?? "bg-muted text-muted-foreground"}`}>
          {d.status}
        </span>
      </div>
      <div className="space-y-1.5 text-sm">
        <div className="flex items-start gap-2">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div>
            <p className="text-xs font-medium text-muted-foreground">Pickup</p>
            <p className="text-foreground">{d.pickup_address}</p>
          </div>
        </div>
        <div className="flex items-start gap-2">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-orange-500" />
          <div>
            <p className="text-xs font-medium text-muted-foreground">Delivery</p>
            <p className="text-foreground">{d.delivery_address}</p>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/40 p-3 text-sm">
        <div className="flex items-center gap-1.5">
          <User className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="truncate text-xs">{d.sender_name}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <User className="h-3.5 w-3.5 text-orange-500" />
          <span className="truncate text-xs">{d.receiver_name}</span>
        </div>
        <div className="flex items-center gap-1.5 col-span-2">
          <Phone className="h-3.5 w-3.5 text-muted-foreground" />
          <a href={`tel:${d.receiver_phone}`} className="text-xs text-primary underline-offset-2 hover:underline">
            {d.receiver_phone}
          </a>
        </div>
      </div>
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{d.parcel_type}{d.weight ? ` · ${d.weight} kg` : ""}</span>
        {d.instructions && <span className="italic">&ldquo;{d.instructions.slice(0, 40)}…&rdquo;</span>}
      </div>
    </div>
  );
}
