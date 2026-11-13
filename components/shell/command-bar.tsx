"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useLocation, useLinkProps } from "@tanstack/react-router";
import { motion } from "motion/react";
import { useMotionSafe } from "@/lib/motion";
import {
  AlertTriangleIcon,
  Settings2Icon,
  ShieldCheckIcon,
} from "lucide-react";
import { SHELL_HUBS } from "@/lib/shell/nav";
import { useI18n } from "@/lib/i18n";
import { getBrand } from "@/lib/brand";
import { ProductLogo } from "@/components/brand/product-logo";
import { ChatDrawer } from "@/components/layout/chat-drawer";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { SettingsSheet } from "@/components/layout/settings-sheet";
import { Button } from "@/components/ui/button";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskCalendarResponse } from "@/lib/desk";
import { DEFAULT_LAB_SETTINGS, type LabSettings } from "@/lib/lab-settings";
import { cn } from "@/lib/utils";
export type SubtabItem = {
  id: string;
  href: string;
  labelVi: string;
  labelEn: string;
  shortLabelVi?: string;
  shortLabelEn?: string;
};

export const HUB_SUBTABS: Record<string, SubtabItem[]> = {
  "/": [
    { id: "terminal", href: "/", labelVi: "Terminal", labelEn: "Terminal" },
  ],
  "/model-lab": [
    { id: "funnel", href: "/model-lab", labelVi: "8 Bước Thực Chiến", labelEn: "8-Step PA Funnel", shortLabelVi: "8 Bước", shortLabelEn: "Funnel" },
    { id: "scorecard", href: "/model-lab?tab=scorecard", labelVi: "Chấm Điểm A+ (9đ)", labelEn: "9-Point A+ Grader", shortLabelVi: "Chấm A+", shortLabelEn: "A+ Grade" },
    { id: "sizing", href: "/model-lab?tab=sizing", labelVi: "Tính Lot & Bẫy DCA", labelEn: "Sizing & Anti-DCA", shortLabelVi: "Tính Lot", shortLabelEn: "Sizing" },
    { id: "audit", href: "/model-lab?tab=audit", labelVi: "Kiểm Chứng 100 Lệnh", labelEn: "100-Trade Audit", shortLabelVi: "100 Lệnh", shortLabelEn: "Audit" },
  ],
  "/macro": [
    { id: "sessions", href: "/macro", labelVi: "Phiên ICT", labelEn: "ICT Sessions", shortLabelVi: "Phiên", shortLabelEn: "Sessions" },
    { id: "calendar", href: "/macro?tab=calendar", labelVi: "Lịch Tin Đỏ", labelEn: "Economic Calendar", shortLabelVi: "Tin Đỏ", shortLabelEn: "Calendar" },
    { id: "correlation", href: "/macro?tab=correlation", labelVi: "Tương Quan", labelEn: "Correlation", shortLabelVi: "Tương Quan", shortLabelEn: "Corr" },
  ],
  "/portfolio": [
    { id: "mt5", href: "/portfolio", labelVi: "MT5 Live", labelEn: "MT5 Live", shortLabelVi: "MT5", shortLabelEn: "MT5" },
    { id: "backtest", href: "/portfolio?tab=backtest", labelVi: "Nhật Ký Giao Dịch", labelEn: "Trade Journal", shortLabelVi: "Nhật Ký", shortLabelEn: "Journal" },
    { id: "shadow", href: "/portfolio?tab=shadow", labelVi: "Shadow & Tâm Lý", labelEn: "Shadow & Biases", shortLabelVi: "Shadow", shortLabelEn: "Shadow" },
  ],
  "/chat": [
    { id: "chat", href: "/chat", labelVi: "AI Copilot", labelEn: "AI Copilot" },
  ],
};

type CommandBarProps = {
  onOpenCommandPalette?: () => void;
  onOpenMobileCockpit?: () => void;
  showMobileCockpitTrigger?: boolean;
  settings?: LabSettings;
  onSettingsChange?: (next: LabSettings) => void;
  settingsOpen?: boolean;
  onSettingsOpenChange?: (open: boolean) => void;
  className?: string;
};

function NavAnchor({
  to,
  current = false,
  className,
  title,
  children,
}: {
  to: string;
  current?: boolean;
  className?: string;
  title?: string;
  children: ReactNode;
}) {
  const linkProps = useLinkProps({
    to: to as any,
    className,
    title,
    activeProps: () => ({}),
    inactiveProps: () => ({}),
  });
  const { "data-status": _status, "aria-current": _autoCurrent, ...rest } = linkProps as Record<
    string,
    any
  >;
  return (
    <a {...rest} aria-current={current ? "page" : undefined}>
      {children}
    </a>
  );
}

export function CommandBar({
  onOpenCommandPalette,
  onOpenMobileCockpit,
  showMobileCockpitTrigger = false,
  settings = DEFAULT_LAB_SETTINGS,
  onSettingsChange = () => {},
  settingsOpen,
  onSettingsOpenChange,
  className,
}: CommandBarProps) {
  const brand = getBrand();
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const { arcSnappy, shouldReduceMotion } = useMotionSafe();
  const location = useLocation();
  const pathname = location.pathname || "/";
  const searchParams = useMemo(() => new URLSearchParams(location.searchStr), [location.searchStr]);
  // Fetch calendar events to detect high-impact news window (30m before/after)
  const { data: calendarData } = useDeskFetch<DeskCalendarResponse>(
    "/api/desk/calendar?scope=next_24h&limit=4"
  );

  const upcomingHighImpact = useMemo(() => {
    if (!calendarData?.events) return null;
    const now = Date.now();
    for (const ev of calendarData.events) {
      if (ev.impact === "high") {
        const t = new Date(ev.at).getTime();
        const diffMin = (t - now) / 60000;
        if (diffMin >= -15 && diffMin <= 30) {
          return { event: ev, diffMin: Math.round(diffMin) };
        }
      }
    }
    return null;
  }, [calendarData]);
  const highImpactCount = useMemo(
    () => (calendarData?.events ? calendarData.events.filter((ev) => ev.impact === "high").length : 0),
    [calendarData]
  );
  const currentTab = searchParams?.get("tab");

  const currentHubInfo = useMemo(() => {
    if (pathname === "/") {
      return { key: "terminal", label: "Terminal", rootHref: "/" };
    }
    const found = SHELL_HUBS.find((h) => h.href !== "/" && pathname.startsWith(h.href));
    if (!found) {
      return { key: "terminal", label: "Terminal", rootHref: "/" };
    }
    const label =
      found.key === "ai"
        ? "AI Copilot"
        : isVi
          ? found.labelVi
          : found.labelEn;
    return { key: found.key, label, rootHref: found.href };
  }, [pathname, isVi]);

  const activeSubtabs = HUB_SUBTABS[currentHubInfo.rootHref] || [];
  const hasSubtabs = activeSubtabs.length > 1;
  const isChatHub = currentHubInfo.key === "ai";
  const subnavRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const nav = subnavRef.current;
    if (!nav) return;

    const updateOverflow = () => {
      const start = nav.scrollLeft > 1;
      const end = nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 1;
      nav.setAttribute("data-overflow-start", start ? "true" : "false");
      nav.setAttribute("data-overflow-end", end ? "true" : "false");
    };

    const centerActiveTab = (behavior: ScrollBehavior) => {
      const activeEl = nav.querySelector<HTMLElement>('[aria-current="page"]');
      if (!activeEl) return;
      const maxScroll = Math.max(0, nav.scrollWidth - nav.clientWidth);
      const rawTarget = activeEl.offsetLeft - (nav.clientWidth - activeEl.offsetWidth) / 2;
      const target = Math.max(0, Math.min(maxScroll, rawTarget));
      if (Math.abs(nav.scrollLeft - target) > 1) {
        if (typeof nav.scrollTo === "function") {
          nav.scrollTo({ left: target, behavior });
        } else {
          nav.scrollLeft = target;
        }
      }
      updateOverflow();
    };

    const preferredBehavior: ScrollBehavior = shouldReduceMotion ? "auto" : "smooth";
    centerActiveTab(preferredBehavior);
    const rafId =
      typeof requestAnimationFrame === "function"
        ? requestAnimationFrame(() => centerActiveTab("auto"))
        : null;

    nav.addEventListener("scroll", updateOverflow, { passive: true });
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => centerActiveTab("auto"))
        : null;
    observer?.observe(nav);

    return () => {
      if (rafId !== null && typeof cancelAnimationFrame === "function") {
        cancelAnimationFrame(rafId);
      }
      nav.removeEventListener("scroll", updateOverflow);
      observer?.disconnect();
    };
  }, [currentHubInfo.rootHref, currentTab, locale, hasSubtabs, shouldReduceMotion]);

  const isSubtabActive = (tabItem: { id: string; href: string }) => {
    if (pathname === "/") return true;
    if (pathname === "/macro") {
      if (tabItem.id === "sessions") return !currentTab || currentTab === "sessions";
      if (tabItem.id === "calendar") return currentTab === "calendar" || currentTab === "events";
      if (tabItem.id === "correlation") return currentTab === "correlation" || currentTab === "matrix";
      return currentTab === tabItem.id;
    }
    if (pathname === "/portfolio") {
      if (tabItem.id === "mt5") return !currentTab || currentTab === "mt5";
      if (tabItem.id === "backtest") {
        return currentTab === "backtest" || currentTab === "quant" || currentTab === "journal";
      }
      return currentTab === tabItem.id;
    }
    if (pathname === "/model-lab") {
      if (tabItem.id === "funnel") return !currentTab || currentTab === "funnel";
      return currentTab === tabItem.id;
    }
    return pathname.startsWith(tabItem.href);
  };

  return (
    <header
      className={cn(
        "flex items-center gap-1.5 sm:gap-2 min-h-11 pointer-fine:min-h-9 h-11 pointer-fine:h-9 px-2 sm:px-2.5 border-b border-border/60 bg-background shrink-0 select-none z-20",
        className
      )}
    >
      {/* Left Navigation Cluster: Breadcrumb + Segmented Section Tabs */}
      <div className="flex items-center gap-1.5 min-w-0 flex-1 h-full">
        <nav
          aria-label={isVi ? "Đường dẫn phân hệ" : "Breadcrumb"}
          className={cn("flex items-center gap-1.5 min-w-0", hasSubtabs ? "shrink-0" : "shrink")}
        >
          <NavAnchor
            to="/"
            className="shrink-0 inline-flex items-center justify-center gap-2 min-h-11 pointer-fine:min-h-7 min-w-11 pointer-fine:min-w-0 px-1.5 pointer-fine:px-1 -ml-1 rounded-md text-foreground/90 hover:text-foreground transition-colors touch-manipulation focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ring"
            title={`${brand.name} · Terminal`}
          >
            <ProductLogo markClassName="size-[18px]" showName={false} />
            <span className="font-semibold text-xs tracking-tight hidden sm:inline">
              {brand.name}
            </span>
          </NavAnchor>

          <span
            aria-hidden="true"
            className={cn(
              "text-muted-foreground/45 font-mono text-xs shrink-0",
              hasSubtabs ? "hidden lg:inline" : isChatHub && "hidden sm:inline"
            )}
          >
            /
          </span>

          {hasSubtabs ? (
            <NavAnchor
              to={currentHubInfo.rootHref}
              className="hidden lg:inline-flex items-center min-h-7 px-1 rounded-md text-xs font-medium tracking-tight text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ring"
            >
              {currentHubInfo.label}
            </NavAnchor>
          ) : isChatHub ? (
            <NavAnchor
              to="/chat"
              className="hidden sm:inline-flex items-center min-h-7 px-1 rounded-md text-xs font-medium tracking-tight text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ring"
            >
              {currentHubInfo.label}
            </NavAnchor>
          ) : (
            <NavAnchor
              to={currentHubInfo.rootHref}
              current
              className="inline-flex items-center min-h-7 min-w-0 max-w-full truncate px-1 rounded-md text-xs font-semibold tracking-tight text-foreground whitespace-nowrap focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ring"
            >
              {currentHubInfo.label}
            </NavAnchor>
          )}
        </nav>

        {/* Subtabs rendered only for multi-view hubs (/macro, /portfolio, /model-lab) — PanelUI Segmented Track */}
        {hasSubtabs && (
          <>
            <span
              aria-hidden="true"
              className="hidden lg:block w-px h-4 bg-border/80 mx-1 shrink-0"
            />
            <nav
              ref={subnavRef}
              aria-label={isVi ? "Mục con trong phân hệ" : "Section views"}
              className={cn(
                "segmented-subnav-scroll relative z-0 flex items-center gap-0.5 min-w-0 max-w-full w-fit",
                "h-10 pointer-fine:h-7 p-0.5 rounded-[10px] pointer-fine:rounded-lg",
                "bg-muted/65 dark:bg-white/[0.045] border border-border/50",
                "overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden snap-x snap-proximity scroll-px-4"
              )}
            >
              {activeSubtabs.map((tab) => {
                const active = isSubtabActive(tab);
                const fullLabel = isVi ? tab.labelVi : tab.labelEn;
                const shortLabel = isVi ? tab.shortLabelVi : tab.shortLabelEn;
                const badgeCount = tab.id === "calendar" && highImpactCount > 0 ? highImpactCount : null;
                return (
                  <NavAnchor
                    key={tab.id}
                    to={tab.href}
                    current={active}
                    className={cn(
                      "group relative z-10 inline-flex items-center justify-center gap-1.5 h-full px-2 sm:px-3",
                      "rounded-[7px] pointer-fine:rounded-[6px] text-xs font-medium whitespace-nowrap shrink-0 snap-center select-none touch-manipulation",
                      "transition-colors duration-200 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                      active
                        ? "text-foreground"
                        : "text-muted-foreground hover:text-foreground hover:bg-foreground/[0.04]"
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId={`command-bar-subtab-pill-${currentHubInfo.key}`}
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 -z-10 rounded-[7px] pointer-fine:rounded-[6px] bg-background dark:bg-zinc-900/95 border border-border/80 dark:border-white/[0.12] shadow-xs dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] forced-colors:border-2 forced-colors:border-[Highlight]"
                        transition={shouldReduceMotion ? { duration: 0 } : arcSnappy}
                      />
                    )}
                    {shortLabel && shortLabel !== fullLabel ? (
                      <>
                        <span className="sm:hidden">{shortLabel}</span>
                        <span className="hidden sm:inline">{fullLabel}</span>
                      </>
                    ) : (
                      <span>{fullLabel}</span>
                    )}
                    {badgeCount !== null && (
                      <span
                        className={cn(
                          "inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-mono font-semibold tabular-nums transition-colors",
                          active
                            ? "bg-amber-500/20 text-amber-300"
                            : "bg-foreground/[0.08] text-muted-foreground group-hover:text-foreground"
                        )}
                      >
                        {badgeCount}
                      </span>
                    )}
                  </NavAnchor>
                );
              })}
            </nav>
          </>
        )}

        {/* Portal target for Chat Workspace header controls */}
        <div id="chat-topbar-target" className="contents" />
      </div>

      {/* Right Side: Hazard Banner + ⌘K + Mobile Cockpit + Copilot + Theme + Settings */}
      <div className="ml-auto flex items-center gap-0.5 sm:gap-1.5 shrink-0">
        {/* Mobile/Tablet Cockpit Drawer Trigger (< xl on Terminal) */}
        {showMobileCockpitTrigger && onOpenMobileCockpit && (
          <button
            type="button"
            onClick={onOpenMobileCockpit}
            className="xl:hidden inline-flex items-center justify-center gap-1 px-2.5 rounded-md border border-primary/35 bg-primary/10 text-[10.5px] h-11 pointer-fine:h-7 min-w-11 font-mono font-semibold text-primary hover:bg-primary/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring transition-colors cursor-pointer shrink-0 touch-manipulation"
            title={isVi ? "Mở Thanh Ngữ Cảnh & Khiên Quỹ" : "Open Trading Cockpit"}
            aria-label={isVi ? "Mở Thanh Ngữ Cảnh & Khiên Quỹ" : "Open Trading Cockpit"}
          >
            <ShieldCheckIcon className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden min-[400px]:inline">Cockpit</span>
          </button>
        )}
        {/* 1. Cảnh báo tin tức mạnh khẩn cấp (Hazard Banner) */}
        {upcomingHighImpact && (
          <div
            className="hidden lg:inline-flex items-center gap-1.5 py-0.5 px-2 rounded-md border border-amber-500/25 bg-amber-500/10 text-[10px] font-mono font-medium text-amber-950 dark:text-amber-300"
            title={
              isVi
                ? `Cảnh báo tin tức mạnh: ${upcomingHighImpact.event.title}. Quy tắc Playbook 8.7 & 9.2: Chặn vào lệnh trước/sau 15 phút.`
                : `High-impact news warning: ${upcomingHighImpact.event.title}. Playbook 8.7 & 9.2 rules: Lockout 15m before/after.`
            }
          >
            <AlertTriangleIcon className="size-3 text-amber-700 dark:text-amber-400 shrink-0" aria-hidden="true" />
            <span className="truncate max-w-[110px] sm:max-w-[160px]">
              {upcomingHighImpact.event.title}
            </span>
            <span className="tabular-nums font-bold text-amber-900 dark:text-amber-200">
              {upcomingHighImpact.diffMin > 0 ? `-${upcomingHighImpact.diffMin}m` : "LIVE"}
            </span>
          </div>
        )}

        {/* 2. Nút kích hoạt Command Palette ⌘K */}
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="hidden sm:inline-flex items-center justify-center gap-1.5 px-2.5 pointer-fine:px-2 rounded-md border border-border/60 bg-muted/30 text-[10.5px] h-11 min-w-11 pointer-fine:h-7 pointer-fine:min-w-0 font-mono text-muted-foreground hover:text-foreground hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring transition-colors cursor-pointer touch-manipulation"
          title={isVi ? "Mở bảng lệnh (⌘K)" : "Open Command Palette (⌘K)"}
        >
          <span>⌘K</span>
        </button>

        {/* 3. AI Copilot Drawer */}
        {!isChatHub && (
          <ChatDrawer className="size-11 pointer-fine:size-7 rounded-md touch-manipulation" iconClassName="size-4 pointer-fine:size-3.5" />
        )}


        {/* 5. Theme Toggle */}
        <ThemeToggle className="size-11 pointer-fine:size-7 rounded-md touch-manipulation" iconClassName="size-4 pointer-fine:size-3.5" />

        {/* 6. Settings Sheet */}
        <SettingsSheet
          settings={settings}
          onChange={onSettingsChange}
          open={settingsOpen}
          onOpenChange={onSettingsOpenChange}
          modelId={process.env.NEXT_PUBLIC_DEEPSEEK_MODEL || "deepseek-flash"}
          trigger={
            <Button
              variant="ghost"
              size="icon"
              className="size-11 pointer-fine:size-7 rounded-md text-muted-foreground hover:text-foreground transition-colors cursor-pointer touch-manipulation"
              title={isVi ? "Cài đặt hệ thống" : "System Settings"}
              aria-label={isVi ? "Cài đặt hệ thống" : "System Settings"}
            >
              <Settings2Icon className="size-4 pointer-fine:size-3.5" aria-hidden="true" />
            </Button>
          }
        />
      </div>
    </header>
  );
}
