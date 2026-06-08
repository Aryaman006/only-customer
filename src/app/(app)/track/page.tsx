"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, MapPin } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function TrackPage() {
  const router = useRouter();
  const [tracking, setTracking] = useState("");

  function go(e: React.FormEvent) {
    e.preventDefault();
    const id = tracking.trim().toUpperCase();
    if (!id) return;
    router.push(`/track/${encodeURIComponent(id)}`);
  }

  return (
    <>
      <PageHeader title="Track parcel" />
      <div className="px-4 py-6 md:px-8 md:py-12">
        <div className="mx-auto w-full max-w-md md:max-w-xl">
          <div className="mb-6 hidden text-center md:block">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-cta text-white shadow-soft">
              <MapPin className="h-7 w-7" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground">Where is your parcel?</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Enter a tracking ID to see live status and history.
            </p>
          </div>

          <form
            onSubmit={go}
            className="space-y-3 md:rounded-2xl md:border md:border-border md:bg-card md:p-6 md:shadow-soft md:space-y-4"
          >
            <label className="text-sm font-medium text-foreground" htmlFor="trk">Tracking ID</label>
            <div className="flex gap-2">
              <Input
                id="trk"
                autoFocus
                placeholder="TRK..."
                value={tracking}
                onChange={(e) => setTracking(e.target.value)}
                className="h-12 text-base uppercase"
              />
              <Button type="submit" className="h-12 px-4 md:px-6">
                <Search className="h-4 w-4 md:mr-1" />
                <span className="hidden md:inline">Track</span>
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Enter the tracking ID from your delivery confirmation to view current status and history.
            </p>
          </form>
        </div>
      </div>
    </>
  );
}
