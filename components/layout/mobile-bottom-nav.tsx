"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { DESK_NAV } from "./app-nav";

/**
 * iOS/Android-style bottom tab bar for < md.
 * Primary 5 items + overflow (Sessions/Calendar collapse into Analyze/Watchlist on narrow).
 */
export function MobileBottomNav() {
  const pathname = usePathname() || "/";
  const { t } = useI18n();
  // Keep 5 items for thumb reach: Overview, Watchlist, Analyze, Corr via watchlist, Chat last
  const items = DESK_NAV.filter((n) =>
    ["/", "/watchlist", "/analyze", "/calendar", "/chat"].includes(n.href),
  );

  return (
    <nav
      aria-label={t.nav.primary}
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t border-border/50 bg-background/90 backdrop-blur-xl md:hidden",
        "pb-[env(safe-area-inset-bottom,0px)]",
      )}
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {items.map((item) => {
          const active =
            item.match === "exact"
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          const label = t.nav[item.key];
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-medium",
                  "desk-touch-target w-full",
                  active
                    ? "text-emerald-400"
                    : "text-muted-foreground active:text-foreground",
                )}
              >
                <Icon className="size-5" strokeWidth={active ? 2.25 : 1.75} />
                <span className="truncate px-0.5">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
