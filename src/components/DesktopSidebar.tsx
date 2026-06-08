"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, PackagePlus, MapPin, History, User } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

const ITEMS = [
  { to: "/dashboard", label: "Home", Icon: Home },
  { to: "/create", label: "Send a parcel", Icon: PackagePlus },
  { to: "/track", label: "Track", Icon: MapPin },
  { to: "/history", label: "Orders", Icon: History },
  { to: "/profile", label: "Profile", Icon: User },
] as const;

export function DesktopSidebar() {
  const path = usePathname() ?? "";
  const { user } = useAuth();

  const initial = (user?.email?.[0] ?? "U").toUpperCase();

  return (
    <aside className="hidden md:flex md:fixed md:inset-y-0 md:left-0 md:z-30 md:w-60 lg:w-64 md:flex-col md:border-r md:border-border md:bg-card/60 md:backdrop-blur">
      <div className="flex h-16 items-center gap-2.5 border-b border-border px-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="Only" className="h-9 w-9 rounded-xl object-cover shadow-soft" />
        <div className="leading-tight">
          <div className="text-sm font-bold tracking-tight text-foreground">Only</div>
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Send · Track · Deliver</div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <div className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Menu
        </div>
        <ul className="space-y-1">
          {ITEMS.map(({ to, label, Icon }) => {
            const active = path === to || path.startsWith(to + "/");
            return (
              <li key={to}>
                <Link
                  href={to}
                  className={`group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.5 : 2} />
                  <span>{label}</span>
                  {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-primary" />}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-border p-3">
        <Link
          href="/profile"
          className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-muted"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-cta text-sm font-semibold text-white">
            {initial}
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <div className="truncate text-sm font-medium text-foreground">
              {user?.email?.split("@")[0] ?? "Account"}
            </div>
            <div className="truncate text-[11px] text-muted-foreground">{user?.email}</div>
          </div>
        </Link>
      </div>
    </aside>
  );
}
