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

  // 4. Tri Thức & Sáng Tạo (Knowledge & Workspace)
  { href: "/knowledge", key: "knowledge", icon: GraduationCapIcon, section: "secAiHub" },
  { href: "/workspace", key: "workspace", icon: BookOpenIcon, section: "secAiHub" },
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
  if (item.href === "/workspace") {
    return (
      pathname.startsWith("/workspace") ||
      pathname.startsWith("/notebook") ||
      pathname.startsWith("/canvas")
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

const SECTION_STYLES: Record<string, { dot: string; title: string }> = {
  secExecution: {
    dot: "bg-emerald-500 shadow-[0_0_6px_#10b981]",
    title: "text-emerald-500/90 dark:text-emerald-400/90",
  },
  secQuant: {
    dot: "bg-purple-500 shadow-[0_0_6px_#a855f7]",
    title: "text-purple-500/90 dark:text-purple-400/90",
  },
  secIntelligence: {
    dot: "bg-amber-500 shadow-[0_0_6px_#f59e0b]",
    title: "text-amber-500/90 dark:text-amber-400/90",
  },
  secAiHub: {
    dot: "bg-cyan-500 shadow-[0_0_6px_#06b6d4]",
    title: "text-cyan-500/90 dark:text-cyan-400/90",
  },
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
        const sectionStyle = SECTION_STYLES[item.section] || {
          dot: "bg-muted-foreground/60",
          title: "text-muted-foreground/70",
        };

        return (
          <div key={item.href} className="flex flex-col">
            {isNewSection && (
              <>
                {!collapsed ? (
                  <div
                    className={cn(
                      "px-3 pb-1 text-[10px] font-bold uppercase tracking-wider select-none flex items-center justify-between",
                      item.section === "secExecution" ? "pt-1.5" : "pt-3.5",
                      sectionStyle.title
                    )}
                  >
                    <span className="font-mono">{sectionTitle}</span>
                    <span className={cn("h-1.5 w-1.5 rounded-full animate-pulse", sectionStyle.dot)} />
                  </div>
                ) : (
                  <div className="my-1.5 mx-2 h-px bg-border/40" />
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
                "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs transition-all duration-150 transform-gpu",
                "min-h-8.5 touch-manipulation font-medium my-0.5",
                collapsed && "justify-center px-1.5",
                active
                  ? "bg-primary/15 text-primary font-bold shadow-xs border border-primary/30 dark:bg-primary/20 dark:border-primary/40"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground border border-transparent"
              )}
            >
              {active && (
                <span
                  className={cn(
                    "absolute left-0 top-1/2 -translate-y-1/2 h-4 w-1 rounded-r-full bg-primary shadow-[0_0_8px_var(--color-primary,#06b6d4)]"
                  )}
                />
              )}
              <Icon
                className={cn(
                  "size-4 shrink-0 transition-transform duration-200 group-hover:scale-110",
                  active ? "text-primary" : "text-muted-foreground/80 group-hover:text-foreground"
                )}
              />
              {!collapsed ? (
                <>
                  <span className="truncate font-sans font-medium">{label}</span>
                  {item.badge && (
                    <span
                      className={cn(
                        "ml-auto text-[9px] font-mono font-bold px-1.5 py-0.2 rounded border uppercase tracking-wider",
                        item.badge === "LIVE"
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 animate-pulse"
                          : "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border-cyan-500/30"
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
