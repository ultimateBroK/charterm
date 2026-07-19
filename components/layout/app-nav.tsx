"use client";

import type { LucideIcon } from "lucide-react";
import {
  CalendarIcon,
  CandlestickChartIcon,
  ClockIcon,
  GitCompareArrowsIcon,
  LayoutDashboardIcon,
  ListIcon,
  MessageSquareIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  match?: "exact" | "prefix";
  /** Hide from desktop side rail if needed */
  desktopOnly?: boolean;
};

export const DESK_NAV: NavItem[] = [
  { href: "/", label: "Overview", icon: LayoutDashboardIcon, match: "exact" },
  { href: "/watchlist", label: "Watchlist", icon: ListIcon },
  { href: "/analyze", label: "Analyze", icon: CandlestickChartIcon },
  { href: "/correlation", label: "Corr", icon: GitCompareArrowsIcon },
  { href: "/calendar", label: "Calendar", icon: CalendarIcon },
  { href: "/sessions", label: "Sessions", icon: ClockIcon },
  { href: "/chat", label: "Chat", icon: MessageSquareIcon },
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

  return (
    <nav className={cn("flex flex-col gap-0.5", className)} aria-label="Desk">
      {DESK_NAV.map((item) => {
        const active = isActive(pathname, item);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            title={item.label}
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-sm transition-colors",
              "min-h-11 touch-manipulation",
              collapsed && "justify-center px-2",
              active
                ? "bg-emerald-500/15 text-emerald-300 shadow-[inset_0_0_0_1px_rgba(16,185,129,0.15)]"
                : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
            )}
          >
            <Icon className="size-4 shrink-0" />
            {!collapsed ? (
              <span className="truncate font-medium">{item.label}</span>
            ) : (
              <span className="sr-only">{item.label}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
