"use client";

import { CloudOff } from "lucide-react";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";

export function OfflineBanner() {
  const online = useOnlineStatus();
  if (online) return null;
  return (
    <div
      className="fixed inset-x-0 top-0 z-[60] flex items-center justify-center gap-2 bg-destructive px-3 py-1.5 text-xs font-medium text-destructive-foreground shadow-sm"
      role="status"
      aria-live="polite"
    >
      <CloudOff className="h-3.5 w-3.5" />
      <span>You're offline. Some actions may be unavailable.</span>
    </div>
  );
}
