"use client";

import type { LucideIcon } from "lucide-react";
import {
  BookOpenIcon,
  BotIcon,
  CalendarIcon,
  CandlestickChartIcon,
  ClockIcon,
  FlaskConicalIcon,
  Flower2Icon,
  GitCompareArrowsIcon,
  GraduationCapIcon,
  LayoutDashboardIcon,
  ListIcon,
  NetworkIcon,
  NewspaperIcon,
  TrendingUpIcon,
  WalletIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "@/lib/i18n";
import type { Messages } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type NavKey = keyof Messages["nav"];
export type NavSectionKey =
  | "secExecution"
  | "secQuant"
  | "secIntelligence"
  | "secAiHub"
  | "secSpaces"
  | "secMarket"
  | "secTrading";

export type NavItem = {
  href: string;
  key: Exclude<NavKey, "desk" | "secAnalytics" | "secWorkspace" | NavSectionKey>;
  icon: LucideIcon;
  section: NavSectionKey;
  match?: "exact" | "prefix";
  badge?: string;
  /** Hide from desktop side rail if needed */
  desktopOnly?: boolean;
};

export const DESK_NAV: NavItem[] = [
  // 1. Bàn Giao Dịch (Execution & Market)
  { href: "/", key: "terminal", icon: CandlestickChartIcon, section: "secExecution", match: "exact" },

  // 2. Vĩ Mô & Phiên (Macro & Intelligence)
  { href: "/macro", key: "macro", icon: ClockIcon, section: "secIntelligence" },

  // 3. Tài Khoản & Định Lượng (Portfolio & Quant)
  { href: "/portfolio", key: "portfolio", icon: WalletIcon, section: "secQuant", badge: "LIVE" },

  // 4. Tri Thức & AI (Knowledge & AI Copilot)
  { href: "/knowledge", key: "knowledge", icon: GraduationCapIcon, section: "secAiHub" },
  { href: "/chat", key: "chat", icon: BotIcon, section: "secAiHub", badge: "AI" },
];

function isActive(pathname: string, item: NavItem) {
  if (item.href === "/" || item.href === "/terminal") {
    return (
      pathname === "/" ||
      pathname.startsWith("/terminal") ||
      pathname.startsWith("/analyze") ||
      pathname.startsWith("/watchlist") ||
      pathname.startsWith("/forecast") ||
      pathname.startsWith("/overview")
    );
  }
  if (item.href === "/macro") {
    return (
      pathname.startsWith("/macro") ||
      pathname.startsWith("/calendar") ||
      pathname.startsWith("/sessions") ||
      pathname.startsWith("/correlation")
    );
  }
  if (item.href === "/portfolio") {
    return (
      pathname.startsWith("/portfolio") ||
      pathname.startsWith("/mt5") ||
      pathname.startsWith("/backtest")
    );
  }
  if (item.href === "/knowledge") {
    return (
      pathname.startsWith("/knowledge") ||
      pathname.startsWith("/academy") ||
      pathname.startsWith("/blog")
    );
  }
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

  let currentSection: NavSectionKey | null = null;

  return (
    <nav className={cn("flex flex-col gap-0.5 select-none", className)} aria-label="Desk Navigation">
      {DESK_NAV.map((item) => {
        const active = isActive(pathname, item);
        const Icon = item.icon;
        const label = t.nav[item.key] || item.key;

        const isNewSection = item.section !== currentSection;
        if (isNewSection) {
          currentSection = item.section;
        }

        const sectionTitle = isNewSection ? (t.nav[item.section as keyof Messages["nav"]] || item.section) : null;

        return (
          <div key={item.href} className="flex flex-col">
            {isNewSection && (
              <>
                {!collapsed ? (
                  <div
                    className={cn(
                      "px-2 pb-0.5 text-[9px] font-semibold uppercase tracking-wider select-none flex items-center justify-between text-muted-foreground/50",
                      item.section === "secExecution" ? "pt-0.5" : "pt-2",
                    )}
                  >
                    <span className="font-mono">{sectionTitle}</span>
                  </div>
                ) : (
                  <div className="my-1 mx-1.5 h-px bg-border/25" />
                )}
              </>
            )}
            <Link
              href={item.href}
              onClick={() => {
                onNavigate?.();
              }}
              title={label}
              className={cn(
                "group relative flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs transition-all duration-150 transform-gpu",
                "min-h-7.5 touch-manipulation font-medium my-0.5",
                collapsed && "justify-center px-1 py-1.5",
                active
                  ? "bg-primary/10 text-primary font-semibold shadow-2xs border border-primary/25 dark:bg-primary/15 dark:border-primary/30"
                  : "text-muted-foreground/80 hover:bg-accent/60 hover:text-foreground border border-transparent"
              )}
            >
              {active && (
                <span
                  className={cn(
                    "absolute left-0 top-1/2 -translate-y-1/2 h-3 w-0.5 rounded-r-full bg-primary"
                  )}
                />
              )}
              <Icon
                className={cn(
                  "size-3.5 shrink-0 transition-transform duration-150 group-hover:scale-105",
                  active ? "text-primary" : "text-muted-foreground/70 group-hover:text-foreground"
                )}
              />
              {!collapsed ? (
                <>
                  <span className="truncate font-sans font-medium text-[12px]">{label}</span>
                  {item.badge && (
                    <span
                      className={cn(
                        "ml-auto text-[8.5px] font-mono font-bold px-1 py-0.2 rounded border uppercase tracking-wider",
                        item.badge === "LIVE"
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25 animate-pulse"
                          : "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/25"
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </>
              ) : (
                <span className="sr-only">{label}</span>
              )}
            </Link>
          </div>
        );
      })}
    </nav>
  );
}
