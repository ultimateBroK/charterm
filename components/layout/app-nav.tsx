"use client";

import type { LucideIcon } from "lucide-react";
import {
  BookOpenIcon,
  CalendarIcon,
  CandlestickChartIcon,
  ClockIcon,
  FlaskConicalIcon,
  FootprintsIcon,
  GitBranchPlusIcon,
  GitCompareArrowsIcon,
  LayoutDashboardIcon,
  ListIcon,
  MessageSquareIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";

import { useI18n } from "@/lib/i18n";
import type { Messages } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type NavKey = keyof Messages["nav"];

export type NavItem = {
  href: string;
  key: Exclude<NavKey, "desk">;
  icon: LucideIcon;
  match?: "exact" | "prefix";
  /** Hide from desktop side rail if needed */
  desktopOnly?: boolean;
};

export const DESK_NAV: NavItem[] = [
  { href: "/", key: "overview", icon: LayoutDashboardIcon, match: "exact" },
  { href: "/watchlist", key: "watchlist", icon: ListIcon },
  { href: "/analyze", key: "analyze", icon: CandlestickChartIcon },
  { href: "/backtest", key: "backtest", icon: FlaskConicalIcon },
  { href: "/correlation", key: "corr", icon: GitCompareArrowsIcon },
  { href: "/calendar", key: "calendar", icon: CalendarIcon },
  { href: "/sessions", key: "sessions", icon: ClockIcon },
  { href: "/chat", key: "chat", icon: MessageSquareIcon },
  { href: "/canvas", key: "canvas", icon: GitBranchPlusIcon },
  { href: "/notebook", key: "notebook", icon: BookOpenIcon },
  { href: "/mirrors-edge", key: "mirrorsEdge", icon: FootprintsIcon },
];

function isActive(pathname: string, item: NavItem) {
  if (item.match === "exact") return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

type AppNavProps = {
  collapsed?: boolean;
  onNavigate?: () => void;
  className?: string;
};

export function AppNav({ collapsed, onNavigate, className }: AppNavProps) {
  const pathname = usePathname() || "/";
  const { t } = useI18n();

  return (
    <nav className={cn("flex flex-col gap-1", className)} aria-label="Desk">
      {DESK_NAV.map((item) => {
        const active = isActive(pathname, item);
        const Icon = item.icon;
        const label = t.nav[item.key];
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            title={label}
            className={cn(
              "group relative flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm transition-all duration-300 transform-gpu",
              "min-h-11 touch-manipulation font-medium",
              collapsed && "justify-center px-2",
              active
                ? "text-primary font-bold shadow-xs"
                : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
            )}
          >
            {active && (
              <motion.div
                layoutId="chartLabActiveNavPill"
                className="absolute inset-0 rounded-xl bg-primary/10 border border-primary/25 shadow-xs"
                transition={{ type: "spring", stiffness: 400, damping: 32 }}
              />
            )}
            {active && (
              <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-primary animate-in fade-in-0 slide-in-from-left-1 duration-200 z-10" />
            )}
            <Icon className={cn("size-4 shrink-0 relative z-10 transition-transform duration-300 group-hover:scale-110", active && "text-primary")} />
            {!collapsed ? (
              <span className="truncate font-semibold relative z-10">{label}</span>
            ) : (
              <span className="sr-only">{label}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
