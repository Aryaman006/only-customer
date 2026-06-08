import type { ReactNode } from "react";
import { BottomNav } from "@/components/BottomNav";
import { DesktopSidebar } from "@/components/DesktopSidebar";
import { OfflineBanner } from "@/components/OfflineBanner";
import { PwaInstallPrompt } from "@/components/PwaInstallPrompt";

/**
 * Authenticated app shell. Middleware (src/lib/supabase/middleware.ts) gates
 * all routes that match this group — unauthenticated users are redirected
 * to /login before this layout renders.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-svh bg-background pb-20 md:pb-0">
      <OfflineBanner />
      <DesktopSidebar />
      <div className="mx-auto max-w-md md:ml-60 md:mr-0 md:max-w-none lg:ml-64">
        {children}
      </div>
      <BottomNav />
      <PwaInstallPrompt />
    </div>
  );
}
