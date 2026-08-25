"use client";

import { useEffect, useState, useMemo, Suspense } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ActivityIcon,
  BookOpenIcon,
  BotIcon,
  CalendarIcon,
  CandlestickChartIcon,
  ClockIcon,
  FlaskConicalIcon,
  GraduationCapIcon,
  GitCompareArrowsIcon,
  ListIcon,
  NetworkIcon,
  NewspaperIcon,
  PanelLeftIcon,
  SparklesIcon,
  TrendingUpIcon,
  WalletIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

import { DualClock } from "@/components/desk/dual-clock";
import { ProductLogo } from "@/components/brand/product-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useI18n } from "@/lib/i18n";
import type { LabSettings } from "@/lib/lab-settings";
import { cn } from "@/lib/utils";

import { AppNav, DESK_NAV } from "./app-nav";
import { SettingsSheet } from "./settings-sheet";
import { ThemeToggle } from "./theme-toggle";
import { ZenTopbarPopover } from "@/components/wellness/zen-topbar-popover";

const MODEL_ID =
  process.env.NEXT_PUBLIC_DEEPSEEK_MODEL ?? "deepseek-v4-flash";

export type SubNavItem = {
  id: string;
  href: string;
  tabKey: string;
  icon: LucideIcon;
  labelVi: string;
  labelEn: string;
  badge?: string;
  badgeType?: "live" | "ai" | "new";
  matchPaths: string[];
};

export type HubSection = {
  key: string;
  titleKey: string;
  titleVi: string;
  titleEn: string;
  rootHref: string;
  matchPrefixes: string[];
  subTabs: SubNavItem[];
};

export const HUB_SECTIONS: HubSection[] = [
  {
    key: "terminal",
    titleKey: "terminal",
    titleVi: "Bàn Giao Dịch",
    titleEn: "Terminal",
    rootHref: "/",
    matchPrefixes: ["/terminal", "/analyze", "/forecast", "/overview", "/watchlist"],
    subTabs: [
      {
        id: "analyze",
        href: "/analyze",
        tabKey: "analyze",
        icon: CandlestickChartIcon,
        labelVi: "Biểu Đồ & SMC",
        labelEn: "Chart & SMC",
        matchPaths: ["/analyze", "/terminal", "/"],
      },
      {
        id: "forecast",
        href: "/forecast",
        tabKey: "forecast",
        icon: TrendingUpIcon,
        labelVi: "Dự Báo",
        labelEn: "Forecast",
        matchPaths: ["/forecast"],
      },
      {
        id: "overview",
        href: "/overview",
        tabKey: "overview",
        icon: ActivityIcon,
        labelVi: "Tổng Quan",
        labelEn: "Overview",
        matchPaths: ["/overview"],
      },
      {
        id: "watchlist",
        href: "/watchlist",
        tabKey: "watchlist",
        icon: ListIcon,
        labelVi: "Danh Mục",
        labelEn: "Watchlist",
        matchPaths: ["/watchlist"],
      },
    ],
  },
  {
    key: "macro",
    titleKey: "macro",
    titleVi: "Vĩ Mô & Phiên",
    titleEn: "Macro",
    rootHref: "/macro",
    matchPrefixes: ["/macro", "/sessions", "/calendar", "/correlation"],
    subTabs: [
      {
        id: "sessions",
        href: "/sessions",
        tabKey: "sessions",
        icon: ClockIcon,
        labelVi: "Phiên ICT",
        labelEn: "Sessions",
        matchPaths: ["/sessions", "/macro"],
      },
      {
        id: "calendar",
        href: "/calendar",
        tabKey: "calendar",
        icon: CalendarIcon,
        labelVi: "Lịch Kinh Tế",
        labelEn: "Calendar",
        matchPaths: ["/calendar"],
      },
      {
        id: "correlation",
        href: "/correlation",
        tabKey: "correlation",
        icon: GitCompareArrowsIcon,
        labelVi: "Ma Trận Tương Quan",
        labelEn: "Correlation",
        matchPaths: ["/correlation"],
      },
    ],
  },
  {
    key: "portfolio",
    titleKey: "portfolio",
    titleVi: "Tài Khoản & Lab",
    titleEn: "Portfolio",
    rootHref: "/portfolio",
    matchPrefixes: ["/portfolio", "/mt5", "/backtest"],
    subTabs: [
      {
        id: "mt5",
        href: "/mt5",
        tabKey: "mt5",
        icon: WalletIcon,
        labelVi: "MT5 Live",
        labelEn: "MT5 Live",
        badge: "LIVE",
        badgeType: "live",
        matchPaths: ["/mt5", "/portfolio"],
      },
      {
        id: "backtest",
        href: "/backtest",
        tabKey: "backtest",
        icon: FlaskConicalIcon,
        labelVi: "Quant & Backtest",
        labelEn: "Backtester",
        matchPaths: ["/backtest"],
      },
    ],
  },
  {
    key: "knowledge",
    titleKey: "knowledge",
    titleVi: "Thư Viện Tri Thức",
    titleEn: "Knowledge",
    rootHref: "/knowledge",
    matchPrefixes: ["/knowledge", "/blog", "/academy"],
    subTabs: [
      {
        id: "blog",
        href: "/blog",
        tabKey: "blog",
        icon: NewspaperIcon,
        labelVi: "Khảo Cứu & Blog",
        labelEn: "Research Blog",
        matchPaths: ["/blog", "/knowledge"],
      },
      {
        id: "academy",
        href: "/academy",
        tabKey: "academy",
        icon: GraduationCapIcon,
        labelVi: "Trading Academy",
        labelEn: "Academy",
        matchPaths: ["/academy"],
      },
    ],
  },
];

function matchCurrentSection(pathname: string): HubSection | null {
  if (pathname === "/") return HUB_SECTIONS[0];
  return (
    HUB_SECTIONS.find((sec) =>
      sec.matchPrefixes.some(
        (p) => pathname === p || pathname.startsWith(`${p}/`)
      )
    ) || null
  );
}

function getActiveSubTabId(
  pathname: string,
  searchTab: string | null,
  section: HubSection
): string {
  if (searchTab) {
    const found = section.subTabs.find(
      (st) => st.tabKey === searchTab || st.id === searchTab
    );
    if (found) return found.id;
  }
  for (const st of section.subTabs) {
    if (
      st.matchPaths.some(
        (p) =>
          p !== "/" &&
          p !== section.rootHref &&
          (pathname === p || pathname.startsWith(`${p}/`))
      )
    ) {
      return st.id;
    }
  }
  return section.subTabs[0].id;
}

function usePageTitle(pathname: string) {
  const { t } = useI18n();
  const section = matchCurrentSection(pathname);
  if (section) {
    return t.nav[section.titleKey as keyof typeof t.nav] || section.titleVi;
  }
  if (pathname.startsWith("/chat")) return t.nav.chat;
  if (pathname.startsWith("/zen")) return t.nav.zen;
  const hit = DESK_NAV.find(
    (n) => n.href === pathname || (n.href !== "/" && pathname.startsWith(n.href))
  );
  return hit ? t.nav[hit.key] || t.nav.desk : t.nav.desk;
}

type DeskTopbarProps = {
  navCollapsed: boolean;
  onToggleNav: () => void;
  settings: LabSettings;
  onSettingsChange: (next: LabSettings) => void;
  /** Extra trailing content (e.g. chat thread title) */
  trailing?: React.ReactNode;
  className?: string;
};

function DeskTopbarInner({
  navCollapsed,
  onToggleNav,
  settings,
  onSettingsChange,
  trailing,
  className,
}: DeskTopbarProps) {
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const searchTab = searchParams ? searchParams.get("tab") : null;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const { t, locale } = useI18n();
  const isVi = locale === "vi";

  const currentSection = useMemo(() => matchCurrentSection(pathname), [pathname]);
  const activeSubTabId = useMemo(
    () => (currentSection ? getActiveSubTabId(pathname, searchTab, currentSection) : null),
    [currentSection, pathname, searchTab]
  );
  const title = usePageTitle(pathname);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <header
      className={cn(
        "glass-surface flex h-11 shrink-0 items-center justify-between gap-2 rounded-xl px-2 shadow-xs md:px-3 min-w-0 overflow-hidden",
        "pt-[env(safe-area-inset-top,0px)]",
        className
      )}
    >
      {/* Left / Middle: Sidebar Toggle, Brand Mark, Section Label & Contextual Sub-Nav */}
      <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
        {/* Mobile Navigation Sidebar Trigger */}
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 shrink-0 md:hidden text-muted-foreground hover:text-foreground transition-colors"
              aria-label={t.common.openMenu}
            >
              <PanelLeftIcon className="size-4" />
            </Button>
          </SheetTrigger>
          <SheetContent
            side="left"
            className="glass-elevated flex w-72 flex-col p-0 max-md:border-none max-md:rounded-3xl"
          >
            <SheetHeader className="border-b glass-hairline px-4 py-3">
              <SheetTitle className="sr-only">{t.common.navigation}</SheetTitle>
              <ProductLogo />
            </SheetHeader>
            <div className="flex-1 overflow-y-auto p-3">
              <AppNav onNavigate={() => setMobileOpen(false)} />
            </div>
          </SheetContent>
        </Sheet>

        {/* Mobile brand mark — desktop shows it in the sidebar */}
        <ProductLogo
          markClassName="size-7"
          className="shrink-0 md:hidden"
          showName={false}
        />

        {/* Desktop Sidebar Toggle */}
        <Button
          variant="ghost"
          size="icon"
          className="hidden size-8 shrink-0 md:flex text-muted-foreground hover:text-foreground transition-colors"
          onClick={onToggleNav}
          aria-label={navCollapsed ? t.common.expandNav : t.common.collapseNav}
          title={navCollapsed ? t.common.expandNav : t.common.collapseNav}
        >
          <PanelLeftIcon
            className={cn(
              "size-4",
              mounted && "transition-transform duration-300 ease-in-out",
              navCollapsed && "rotate-180 text-primary"
            )}
          />
        </Button>

        {/* Section Title & Contextual Sub-Navigation */}
        {currentSection ? (
          <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
            {/* Section Hub Link */}
            <Link
              href={currentSection.rootHref}
              className="hidden sm:inline-flex items-center gap-1 text-xs font-bold tracking-tight text-foreground hover:text-primary transition-colors shrink-0"
              title={isVi ? currentSection.titleVi : currentSection.titleEn}
            >
              <span>{isVi ? currentSection.titleVi : currentSection.titleEn}</span>
            </Link>

            <span className="hidden sm:inline text-muted-foreground/30 font-mono text-xs shrink-0 select-none">
              /
            </span>

            {/* Contextual Subpage Segmented Pills */}
            <nav
              aria-label="Subpage Navigation"
              className="flex items-center gap-0.5 rounded-lg p-0.5 glass-chip border border-border/30 overflow-x-auto no-scrollbar max-w-full"
            >
              {currentSection.subTabs.map((st) => {
                const active = st.id === activeSubTabId;
                const Icon = st.icon;
                const label = isVi ? st.labelVi : st.labelEn;

                return (
                  <Link
                    key={st.id}
                    href={st.href}
                    title={label}
                    className={cn(
                      "group relative flex items-center gap-1.5 rounded-md px-2 py-1 text-xs transition-all duration-150 shrink-0 select-none",
                      "touch-manipulation font-medium",
                      active
                        ? "bg-primary/15 text-primary font-semibold shadow-2xs border border-primary/30 dark:bg-primary/20 dark:border-primary/40"
                        : "text-muted-foreground/80 hover:text-foreground hover:bg-accent/50 border border-transparent"
                    )}
                  >
                    <Icon
                      className={cn(
                        "size-3.5 shrink-0 transition-transform duration-150 group-hover:scale-105",
                        active ? "text-primary" : "text-muted-foreground/70 group-hover:text-foreground"
                      )}
                    />
                    <span className="truncate max-sm:text-[11px]">{label}</span>
                    {st.badge && (
                      <span
                        className={cn(
                          "ml-0.5 text-[8.5px] font-mono font-bold px-1 py-0.2 rounded border uppercase tracking-wider",
                          st.badgeType === "live"
                            ? "bg-emerald-500/15 text-emerald-500 border-emerald-500/30 animate-pulse"
                            : "bg-cyan-500/15 text-cyan-500 border-cyan-500/30"
                        )}
                      >
                        {st.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>
        ) : (
          /* Standalone Breadcrumb for Chat/Zen/etc. */
          <div className="flex items-center gap-1.5 min-w-0 truncate">
            <span className="truncate text-xs font-bold tracking-tight text-foreground sm:text-sm shrink-0">
              {title}
            </span>
          </div>
        )}

        {trailing ? (
          <>
            <span className="text-muted-foreground/30 font-mono text-xs shrink-0 select-none hidden sm:inline">
              /
            </span>
            <div className="flex items-center gap-1.5 min-w-0 truncate">
              {trailing}
            </div>
          </>
        ) : (
          <div id="chat-topbar-target" className="contents" />
        )}
      </div>

      {/* Right side: Live Market Clock, Status Badges & Controls */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* ReUI Glass Market Clock Container */}
        <div className="hidden xl:inline-flex items-center rounded-lg glass-chip px-2 py-0.5 shadow-2xs">
          <DualClock variant="topbar" live />
        </div>

        {/* System Status Badge - Model Only */}
        <div className="hidden items-center gap-1 lg:flex">
          <Badge
            variant="outline"
            className="font-mono text-[9.5px] glass-chip border-transparent text-muted-foreground/80 px-1.5 py-0.5"
          >
            <SparklesIcon className="size-2.5 text-amber-400 mr-0.5" />
            {settings.modelId || MODEL_ID}
          </Badge>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-0.5 sm:gap-1">
          {/* Zen Soundscape Quick Popover */}
          <ZenTopbarPopover />

          <ThemeToggle />

          <SettingsSheet
            settings={settings}
            onChange={onSettingsChange}
            modelId={MODEL_ID}
          />
        </div>
      </div>
    </header>
  );
}

export function DeskTopbar(props: DeskTopbarProps) {
  return (
    <Suspense
      fallback={
        <header className="glass-surface flex h-11 shrink-0 items-center justify-between gap-2 rounded-xl px-2 shadow-xs md:px-3 min-w-0 overflow-hidden" />
      }
    >
      <DeskTopbarInner {...props} />
    </Suspense>
  );
}

export { MODEL_ID };
