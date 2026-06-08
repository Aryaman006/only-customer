"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, PackagePlus, MapPin, History, User } from "lucide-react";

const ITEMS = [
  { to: "/dashboard", label: "Home", Icon: Home },
  { to: "/create", label: "Send", Icon: PackagePlus },
  { to: "/track", label: "Track", Icon: MapPin },
  { to: "/history", label: "Orders", Icon: History },
  { to: "/profile", label: "Profile", Icon: User },
] as const;

export function BottomNav() {
  const path = usePathname() ?? "";

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/98 backdrop-blur-xl supports-[backdrop-filter]:bg-background/90 md:hidden"
      style={{ paddingBottom: "calc(var(--safe-area-inset-bottom, 0px) + 4px)" }}
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-between px-1 pb-1">
        {ITEMS.map(({ to, label, Icon }) => {
          const active = path === to || path.startsWith(to + "/");
          return (
            <li key={to} className="flex-1">
              <Link
                href={to}
                className={`flex flex-col items-center justify-center gap-0.5 py-3 px-2 text-[11px] font-medium transition-colors min-h-[60px] ${
                  active ? "text-primary" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="h-6 w-6" strokeWidth={active ? 2.5 : 2} />
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
