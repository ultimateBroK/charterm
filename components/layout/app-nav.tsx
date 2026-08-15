"use client";

import type { LucideIcon } from "lucide-react";
import {
  BookOpenIcon,
  CalendarIcon,
  CandlestickChartIcon,
  ClockIcon,
  FlaskConicalIcon,
  Flower2Icon,
  GitBranchPlusIcon,
  GitCompareArrowsIcon,
  GraduationCapIcon,
  LayoutDashboardIcon,
  ListIcon,
  MessageSquareIcon,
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
export type NavSectionKey = "secSpaces" | "secMarket" | "secAnalytics" | "secTrading" | "secWorkspace";

export type NavItem = {
  href: string;
  key: Exclude<NavKey, "desk" | NavSectionKey>;
  icon: LucideIcon;
  section: NavSectionKey;
  match?: "exact" | "prefix";
  /** Hide from desktop side rail if needed */
  desktopOnly?: boolean;
};

export const DESK_NAV: NavItem[] = [
  // 0. Không gian & Bài viết (Spaces & Blogs) — VỊ TRÍ ĐẦU TIÊN SIDEBAR
  { href: "/blog", key: "blogSpace", icon: NewspaperIcon, section: "secSpaces" },
  { href: "/zen", key: "zen", icon: Flower2Icon, section: "secSpaces" },

  // 1. Thị trường & Tổng quan (Market Hub)
  { href: "/", key: "overview", icon: LayoutDashboardIcon, section: "secMarket", match: "exact" },
  { href: "/watchlist", key: "watchlist", icon: ListIcon, section: "secMarket" },
  { href: "/sessions", key: "sessions", icon: ClockIcon, section: "secMarket" },
  { href: "/calendar", key: "calendar", icon: CalendarIcon, section: "secMarket" },

  // 2. Phân tích & Dự báo (Analytics & Forecast)
  { href: "/analyze", key: "analyze", icon: CandlestickChartIcon, section: "secAnalytics" },
  { href: "/forecast", key: "forecast", icon: TrendingUpIcon, section: "secAnalytics" },
  { href: "/correlation", key: "corr", icon: GitCompareArrowsIcon, section: "secAnalytics" },

  // 3. Hệ thống Giao dịch (Trading System)
  { href: "/backtest", key: "backtest", icon: FlaskConicalIcon, section: "secTrading" },
  { href: "/academy", key: "academy", icon: GraduationCapIcon, section: "secTrading" },
  { href: "/mt5", key: "mt5", icon: WalletIcon, section: "secTrading" },

  // 4. Trợ lý AI & Ghi chép (Workspace & AI)
  { href: "/chat", key: "chat", icon: MessageSquareIcon, section: "secWorkspace" },
  { href: "/canvas", key: "canvas", icon: GitBranchPlusIcon, section: "secWorkspace" },
  { href: "/notebook", key: "notebook", icon: BookOpenIcon, section: "secWorkspace" },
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

  let currentSection: NavSectionKey | null = null;

  return (
    <nav className={cn("flex flex-col gap-0.5", className)} aria-label="Desk">
      {DESK_NAV.map((item) => {
        const active = isActive(pathname, item);
        const Icon = item.icon;
        const label = t.nav[item.key];

        const isNewSection = item.section !== currentSection;
        if (isNewSection) {
          currentSection = item.section;
        }

        const sectionTitle = isNewSection ? t.nav[item.section] : null;
        const isSpaceItem = item.section === "secSpaces";
        const isBlog = item.key === "blogSpace";
        const isZen = item.key === "zen";

        return (
          <div key={item.href} className="flex flex-col">
            {isNewSection && (
              <>
                {!collapsed ? (
                  <div
                    className={cn(
                      "px-3 pb-1 text-[10px] font-bold uppercase tracking-wider select-none flex items-center justify-between",
                      isSpaceItem
                        ? "pt-1 text-emerald-500/90 dark:text-emerald-400/90 font-extrabold"
                        : "pt-3 text-muted-foreground/60"
                    )}
                  >
                    <span>{sectionTitle}</span>
                    {isSpaceItem && (
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    )}
                  </div>
                ) : (
                  item.section !== "secSpaces" && (
                    <div className="my-1.5 mx-2 h-px bg-border/40" />
                  )
                )}
              </>
            )}
            <Link
              href={item.href}
              onClick={(e) => {
                if (item.key !== "blogSpace") {
                  try {
                    sessionStorage.removeItem("blog_intro_seen");
                  } catch {}
                }
                onNavigate?.();
              }}
              title={label}
              className={cn(
                "group relative flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition-all duration-300 transform-gpu",
                "min-h-10 touch-manipulation font-medium my-0.5",
                collapsed && "justify-center px-2",
                isBlog && (
                  active
                    ? "bg-gradient-to-r from-rose-500/25 via-red-500/15 to-rose-500/20 text-rose-950 dark:text-rose-100 font-bold border border-rose-500/40 shadow-xs shadow-rose-500/10"
                    : "bg-rose-500/10 hover:bg-rose-500/20 text-rose-900 dark:text-rose-200 border border-rose-500/20 hover:border-rose-500/40 shadow-xs"
                ),
                isZen && (
                  active
                    ? "bg-gradient-to-r from-purple-500/25 via-indigo-500/15 to-purple-500/20 text-purple-950 dark:text-purple-100 font-bold border border-purple-500/40 shadow-xs shadow-purple-500/10"
                    : "bg-purple-500/10 hover:bg-purple-500/20 text-purple-900 dark:text-purple-200 border border-purple-500/20 hover:border-purple-500/40 shadow-xs"
                ),
                !isSpaceItem && (
                  active
                    ? "text-primary font-bold shadow-xs"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                )
              )}
            >
              {!isSpaceItem && active && (
                <div className="absolute inset-0 rounded-xl bg-primary/10 border border-primary/25 shadow-xs" />
              )}
              {active && (
                <span
                  className={cn(
                    "absolute left-0 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full z-10",
                    isBlog
                      ? "bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.8)]"
                      : isZen
                        ? "bg-purple-500 shadow-[0_0_8px_rgba(168,85,247,0.8)]"
                        : "bg-primary"
                  )}
                />
              )}
              <Icon
                className={cn(
                  "size-4 shrink-0 relative z-10 transition-transform duration-300 group-hover:scale-110",
                  isBlog && "text-rose-600 dark:text-rose-400",
                  isZen && "text-purple-600 dark:text-purple-400",
                  !isSpaceItem && active && "text-primary"
                )}
              />
              {!collapsed ? (
                <>
                  <span className="truncate font-semibold relative z-10">{label}</span>
                  {isBlog && (
                    <span className="ml-auto text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/30 uppercase tracking-widest relative z-10">
                      BLOG
                    </span>
                  )}
                  {isZen && (
                    <span className="ml-auto text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-500/30 uppercase tracking-widest relative z-10">
                      ZEN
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
