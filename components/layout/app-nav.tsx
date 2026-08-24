"use client";

import type { LucideIcon } from "lucide-react";
import {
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
export type NavSectionKey = "secSpaces" | "secMarket" | "secTrading";

export type NavItem = {
  href: string;
  key: Exclude<NavKey, "desk" | "secAnalytics" | "secWorkspace" | NavSectionKey>;
  icon: LucideIcon;
  section: NavSectionKey;
  match?: "exact" | "prefix";
  /** Hide from desktop side rail if needed */
  desktopOnly?: boolean;
};

export const DESK_NAV: NavItem[] = [
  // 0. Không gian & Tri thức (Dedicated Spaces) — VỊ TRÍ ĐẦU TIÊN
  { href: "/blog", key: "blogSpace", icon: NewspaperIcon, section: "secSpaces" },
  { href: "/zen", key: "zen", icon: Flower2Icon, section: "secSpaces" },
  { href: "/academy", key: "academy", icon: GraduationCapIcon, section: "secSpaces" },
  { href: "/chat", key: "chat", icon: BotIcon, section: "secSpaces" },

  // 1. Thị trường & Tổng quan (Market Hub)
  { href: "/", key: "overview", icon: LayoutDashboardIcon, section: "secMarket", match: "exact" },
  { href: "/watchlist", key: "watchlist", icon: ListIcon, section: "secMarket" },
  { href: "/sessions", key: "sessions", icon: ClockIcon, section: "secMarket" },
  { href: "/calendar", key: "calendar", icon: CalendarIcon, section: "secMarket" },

  // 2. Phân tích & Thực thi (Analytics & Execution)
  { href: "/analyze", key: "analyze", icon: CandlestickChartIcon, section: "secTrading" },
  { href: "/forecast", key: "forecast", icon: TrendingUpIcon, section: "secTrading" },
  { href: "/correlation", key: "corr", icon: GitCompareArrowsIcon, section: "secTrading" },
  { href: "/backtest", key: "backtest", icon: FlaskConicalIcon, section: "secTrading" },
  { href: "/mt5", key: "mt5", icon: WalletIcon, section: "secTrading" },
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
        const isAcademy = item.key === "academy";
        const isChat = item.key === "chat";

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
                isAcademy && (
                  active
                    ? "bg-gradient-to-r from-emerald-500/25 via-teal-500/15 to-emerald-500/20 text-emerald-950 dark:text-emerald-100 font-bold border border-emerald-500/40 shadow-xs shadow-emerald-500/10"
                    : "bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-900 dark:text-emerald-200 border border-emerald-500/20 hover:border-emerald-500/40 shadow-xs"
                ),
                isChat && (
                  active
                    ? "bg-gradient-to-r from-sky-500/25 via-blue-500/15 to-sky-500/20 text-sky-950 dark:text-sky-100 font-bold border border-sky-500/40 shadow-xs shadow-sky-500/10"
                    : "bg-sky-500/10 hover:bg-sky-500/20 text-sky-900 dark:text-sky-200 border border-sky-500/20 hover:border-sky-500/40 shadow-xs"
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
                        : isAcademy
                          ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]"
                          : isChat
                            ? "bg-sky-500 shadow-[0_0_8px_rgba(14,165,233,0.8)]"
                            : "bg-primary"
                  )}
                />
              )}
              <Icon
                className={cn(
                  "size-4 shrink-0 relative z-10 transition-transform duration-300 group-hover:scale-110",
                  isBlog && "text-rose-600 dark:text-rose-400",
                  isZen && "text-purple-600 dark:text-purple-400",
                  isAcademy && "text-emerald-600 dark:text-emerald-400",
                  isChat && "text-sky-600 dark:text-sky-400",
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
                  {isAcademy && (
                    <span className="ml-auto text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 uppercase tracking-widest relative z-10">
                      ACADEMY
                    </span>
                  )}
                  {isChat && (
                    <span className="ml-auto text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-sky-500/20 text-sky-700 dark:text-sky-300 border border-sky-500/30 uppercase tracking-widest relative z-10">
                      AI CHAT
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
