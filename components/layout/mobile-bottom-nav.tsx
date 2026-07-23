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
    ["/", "/watchlist", "/analyze", "/backtest", "/chat"].includes(n.href),
  );

  return (
    <nav
      aria-label={t.nav.primary}
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t glass-nav glass-hairline md:hidden",
        "pb-[max(0.25rem,env(safe-area-inset-bottom,0px))]",
      )}
    >
      <ul className="mx-auto grid max-w-md grid-cols-5 px-1">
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
                  "relative flex flex-col items-center justify-center gap-1 py-1.5 text-[10px] font-medium transition-colors",
                  "desk-touch-target w-full rounded-lg",
                  active
                    ? "text-primary font-semibold"
                    : "text-muted-foreground active:text-foreground",
                )}
              >
                {active && (
                  <span className="absolute top-1 h-1 w-6 rounded-full bg-primary/80 shadow-xs" />
                )}
                <Icon className="size-4.5 shrink-0 mt-0.5" strokeWidth={active ? 2.25 : 1.75} />
                <span className="truncate max-w-full px-0.5 leading-none">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
