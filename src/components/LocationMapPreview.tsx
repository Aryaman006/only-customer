"use client";

import { useRef, useEffect } from "react";
import { MapPin } from "lucide-react";

const MAPBOX_TOKEN = (process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "") as string;

interface Props {
  pickupLat: number;
  pickupLng: number;
  deliveryLat: number;
  deliveryLng: number;
  pickupAddress: string;
  deliveryAddress: string;
}

export function LocationMapPreview({
  pickupLat, pickupLng,
  deliveryLat, deliveryLng,
  pickupAddress, deliveryAddress,
}: Props) {
  const mapContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!MAPBOX_TOKEN || !mapContainerRef.current || typeof window === "undefined") return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let map: any;
    import("mapbox-gl").then(({ default: mapboxgl }) => {
      if (!mapContainerRef.current) return;
      mapboxgl.accessToken = MAPBOX_TOKEN;
      map = new mapboxgl.Map({
        container: mapContainerRef.current,
        style: "mapbox://styles/mapbox/streets-v12",
        center: [(pickupLng + deliveryLng) / 2, (pickupLat + deliveryLat) / 2],
        zoom: 11,
        interactive: false,
        attributionControl: false,
      });
      map.on("load", () => {
        new mapboxgl.Marker({ color: "#0ea5a5" })
          .setLngLat([pickupLng, pickupLat])
          .addTo(map);
        new mapboxgl.Marker({ color: "#f97316" })
          .setLngLat([deliveryLng, deliveryLat])
          .addTo(map);

        const sw: [number, number] = [
          Math.min(pickupLng, deliveryLng) - 0.01,
          Math.min(pickupLat, deliveryLat) - 0.01,
        ];
        const ne: [number, number] = [
          Math.max(pickupLng, deliveryLng) + 0.01,
          Math.max(pickupLat, deliveryLat) + 0.01,
        ];
        map.fitBounds([sw, ne], { padding: 48, maxZoom: 15, animate: false });
      });
    });
    return () => { map?.remove(); };
  }, [pickupLat, pickupLng, deliveryLat, deliveryLng]);

  const addressRows = (
    <div className="grid grid-cols-2 gap-2">
      <div className="flex items-start gap-1.5 rounded-lg bg-primary/5 px-3 py-2">
        <div className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-primary" />
        <p className="text-xs leading-snug text-foreground line-clamp-3">{pickupAddress}</p>
      </div>
      <div className="flex items-start gap-1.5 rounded-lg bg-orange-50 dark:bg-orange-950/20 px-3 py-2">
        <div className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-orange-500" />
        <p className="text-xs leading-snug text-foreground line-clamp-3">{deliveryAddress}</p>
      </div>
    </div>
  );

  if (!MAPBOX_TOKEN) {
    return (
      <div className="space-y-2 rounded-xl border bg-muted/20 p-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Route summary</p>
        <div className="flex items-start gap-2">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <p className="text-sm">{pickupAddress}</p>
        </div>
        <div className="flex items-start gap-2">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-orange-500" />
          <p className="text-sm">{deliveryAddress}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Confirm route
      </p>
      <div className="relative overflow-hidden rounded-xl border" style={{ height: 180 }}>
        <div ref={mapContainerRef} className="h-full w-full" />
      </div>
      {addressRows}
    </div>
  );
}
