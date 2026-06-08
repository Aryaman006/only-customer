"use client";

import { useRef, useEffect, useState } from "react";
import { Search, MapPin, Loader2, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const MAPBOX_TOKEN = (process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "") as string;

interface NominatimResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
}

interface Props {
  value: string;
  lat: number | null;
  lng: number | null;
  onChange: (address: string, lat?: number, lng?: number) => void;
}

async function nominatimSearch(q: string): Promise<NominatimResult[]> {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=5&addressdetails=1`,
    { headers: { "Accept-Language": "en" } },
  );
  if (!res.ok) return [];
  return res.json();
}

async function reverseGeocode(lat: number, lng: number): Promise<string> {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`,
    { headers: { "Accept-Language": "en" } },
  );
  if (!res.ok) return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  const data = await res.json();
  return data.display_name ?? `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

export function DeliveryLocationPicker({ value, lat, lng, onChange }: Props) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const markerRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapboxglRef = useRef<any>(null);

  const [query, setQuery] = useState(value);
  const [suggestions, setSuggestions] = useState<NominatimResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { setQuery(value); }, [value]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function placeMarker(mapboxgl: any, map: any, pLat: number, pLng: number) {
    if (markerRef.current) markerRef.current.remove();
    markerRef.current = new mapboxgl.Marker({ color: "#f97316" })
      .setLngLat([pLng, pLat])
      .addTo(map);
    map.flyTo({ center: [pLng, pLat], zoom: 14 });
  }

  useEffect(() => {
    if (!MAPBOX_TOKEN || !mapContainerRef.current || typeof window === "undefined") return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let map: any;
    import("mapbox-gl").then(({ default: mapboxgl }) => {
      if (!mapContainerRef.current) return;
      mapboxglRef.current = mapboxgl;
      mapboxgl.accessToken = MAPBOX_TOKEN;
      map = new mapboxgl.Map({
        container: mapContainerRef.current,
        style: "mapbox://styles/mapbox/streets-v12",
        center: lng && lat ? [lng, lat] : [78.9629, 20.5937],
        zoom: lng && lat ? 14 : 4,
      });
      map.addControl(new mapboxgl.NavigationControl(), "top-right");
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      map.on("click", async (e: any) => {
        const { lng: cLng, lat: cLat } = e.lngLat;
        placeMarker(mapboxgl, map, cLat, cLng);
        const address = await reverseGeocode(cLat, cLng);
        onChange(address, cLat, cLng);
        setQuery(address);
      });
      mapRef.current = map;
      if (lat && lng) {
        map.once("load", () => placeMarker(mapboxgl, map, lat, lng));
      }
    });
    return () => { map?.remove(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!mapRef.current || !lat || !lng || !mapboxglRef.current) return;
    placeMarker(mapboxglRef.current, mapRef.current, lat, lng);
  }, [lat, lng]);

  function handleQueryChange(e: React.ChangeEvent<HTMLInputElement>) {
    const q = e.target.value;
    setQuery(q);
    onChange(q);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (q.length < 3) { setSuggestions([]); setOpen(false); return; }
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      const results = await nominatimSearch(q);
      setSuggestions(results);
      setOpen(results.length > 0);
      setSearching(false);
    }, 400);
  }

  function selectSuggestion(r: NominatimResult) {
    const rLat = parseFloat(r.lat);
    const rLng = parseFloat(r.lon);
    onChange(r.display_name, rLat, rLng);
    setQuery(r.display_name);
    setSuggestions([]);
    setOpen(false);
  }

  function clearSelection() {
    onChange("");
    setQuery("");
    setSuggestions([]);
    setOpen(false);
  }

  return (
    <div className="space-y-1.5">
      <Label>Delivery address</Label>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={handleQueryChange}
          onFocus={() => suggestions.length > 0 && setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder="Search delivery address…"
          className="pl-9 pr-8"
        />
        {(searching) && (
          <Loader2 className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
        )}
        {!searching && query && (
          <button
            type="button"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            onClick={clearSelection}
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {open && suggestions.length > 0 && (
        <div className="relative z-50">
          <div className="absolute w-full rounded-lg border bg-background shadow-lg overflow-hidden">
            {suggestions.map((r) => (
              <button
                key={r.place_id}
                type="button"
                className="flex w-full items-start gap-2 border-b px-3 py-2.5 text-left text-sm last:border-0 hover:bg-muted/60"
                onMouseDown={() => selectSuggestion(r)}
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-orange-500" />
                <span className="line-clamp-2">{r.display_name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {MAPBOX_TOKEN ? (
        <div className="relative overflow-hidden rounded-xl border" style={{ height: 200 }}>
          <div ref={mapContainerRef} className="h-full w-full" />
          <div className="pointer-events-none absolute bottom-2 left-2 rounded bg-background/80 px-2 py-1 text-xs text-muted-foreground backdrop-blur-sm">
            Tap map to place pin
          </div>
        </div>
      ) : (
        <Textarea
          rows={2}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Or paste full address manually"
          className="resize-none"
        />
      )}

      {lat && lng && (
        <p className="flex items-center gap-1 text-xs text-emerald-600">
          <MapPin className="h-3 w-3" />
          Location set · {lat.toFixed(5)}, {lng.toFixed(5)}
        </p>
      )}
    </div>
  );
}
