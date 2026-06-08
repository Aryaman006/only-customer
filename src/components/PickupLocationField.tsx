"use client";

import { useState } from "react";
import { Navigation, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface Props {
  value: string;
  onChange: (address: string, lat?: number, lng?: number) => void;
}

async function reverseGeocode(lat: number, lng: number): Promise<string> {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&addressdetails=1`,
    { headers: { "Accept-Language": "en" } },
  );
  if (!res.ok) throw new Error("Geocoding failed");
  const data = await res.json();
  return data.display_name ?? `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
}

export function PickupLocationField({ value, onChange }: Props) {
  const [loading, setLoading] = useState(false);
  const [denied, setDenied] = useState(false);

  function useCurrentLocation() {
    if (!("geolocation" in navigator)) { setDenied(true); return; }
    setLoading(true);
    setDenied(false);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        try {
          const address = await reverseGeocode(latitude, longitude);
          onChange(address, latitude, longitude);
        } catch {
          onChange(`${latitude.toFixed(6)}, ${longitude.toFixed(6)}`, latitude, longitude);
        }
        setLoading(false);
      },
      () => { setDenied(true); setLoading(false); },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  return (
    <div className="space-y-1.5">
      <Label htmlFor="pickup">Pickup address</Label>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-full gap-2 border-primary/40 text-primary hover:bg-primary/5"
        disabled={loading}
        onClick={useCurrentLocation}
      >
        {loading
          ? <Loader2 className="h-4 w-4 animate-spin" />
          : <Navigation className="h-4 w-4" />}
        {loading ? "Detecting location…" : "Use My Current Location"}
      </Button>
      {denied && (
        <p className="text-xs text-amber-600">
          Location access denied — type your address below.
        </p>
      )}
      <Textarea
        id="pickup"
        required
        rows={2}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Street, city, postal code"
        className="resize-none"
      />
    </div>
  );
}
