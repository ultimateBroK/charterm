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
import { LiquidGlass } from "@/components/ui/liquid-glass";
import { cn } from "@/lib/utils";
export type SubtabItem = {
  id: string;
  href: string;
  labelVi: string;
  labelEn: string;
};

export const HUB_SUBTABS: Record<string, SubtabItem[]> = {
  "/": [
    { id: "terminal", href: "/", labelVi: "Terminal", labelEn: "Terminal" },
  ],
  "/model-lab": [
    { id: "pipeline", href: "/model-lab", labelVi: "8 Tầng Math", labelEn: "8-Stage Pipeline" },
    { id: "workbench", href: "/model-lab?tab=workbench", labelVi: "48 Công Thức", labelEn: "48 Formulas" },
    { id: "gate", href: "/model-lab?tab=gate", labelVi: "AI Gate", labelEn: "AI Gate" },
    { id: "validation", href: "/model-lab?tab=validation", labelVi: "Kiểm Định Quant", labelEn: "Quant Validation" },
  ],
  "/macro": [
    { id: "sessions", href: "/macro", labelVi: "Phiên ICT", labelEn: "ICT Sessions" },
    { id: "calendar", href: "/macro?tab=calendar", labelVi: "Lịch Tin Đỏ", labelEn: "Economic Calendar" },
    { id: "correlation", href: "/macro?tab=correlation", labelVi: "Tương Quan", labelEn: "Correlation" },
  ],
  "/portfolio": [
    { id: "mt5", href: "/portfolio", labelVi: "MT5 Live", labelEn: "MT5 Live" },
    { id: "backtest", href: "/portfolio?tab=backtest", labelVi: "Nhật Ký Giao Dịch", labelEn: "Trade Journal" },
    { id: "shadow", href: "/portfolio?tab=shadow", labelVi: "Shadow & Tâm Lý", labelEn: "Shadow & Biases" },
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
    const activeEl = nav.querySelector<HTMLElement>('[aria-current="page"]');
    if (!activeEl) return;
    const navLeft = nav.scrollLeft;
    const navRight = navLeft + nav.clientWidth;
    const elLeft = activeEl.offsetLeft;
    const elRight = elLeft + activeEl.offsetWidth;
    if (elLeft < navLeft) {
      nav.scrollLeft = Math.max(0, elLeft - 8);
    } else if (elRight > navRight) {
      nav.scrollLeft = elRight - nav.clientWidth + 8;
    }
  }, [currentHubInfo.rootHref, currentTab, locale]);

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
      if (tabItem.id === "pipeline") return !currentTab || currentTab === "pipeline";
      return currentTab === tabItem.id;
    }
    return pathname.startsWith(tabItem.href);
  };

  return (
    <LiquidGlass
      component="header"
      variant="hud"
      className={cn(
        "flex items-center gap-2 h-10 px-2.5 sm:px-3 rounded-xl shrink-0 select-none z-20 transition-colors duration-200",
        className
      )}
    >
      {/* Left Navigation Cluster: Breadcrumb + Inline Underline Section Tabs */}
      <div className="flex items-center gap-1.5 min-w-0 flex-1 h-full">
        <nav
          aria-label={isVi ? "Đường dẫn phân hệ" : "Breadcrumb"}
          className="flex items-center gap-1.5 min-w-0 shrink-0"
        >
          <NavAnchor
            to="/"
            className="shrink-0 inline-flex items-center gap-2 min-h-7 px-1 -ml-1 rounded-md text-foreground/90 hover:text-foreground transition-colors focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ring"
            title={`${brand.name} · Terminal`}
          >
            <ProductLogo markClassName="size-5" showName={false} />
            <span className="font-semibold text-[13px] tracking-tight hidden sm:inline">
              {brand.name}
            </span>
          </NavAnchor>

          <span
            aria-hidden="true"
            className={cn(
              "text-muted-foreground/45 font-mono text-xs shrink-0",
              isChatHub && "hidden sm:inline"
            )}
          >
            /
          </span>

          {hasSubtabs ? (
            <NavAnchor
              to={currentHubInfo.rootHref}
              className="hidden md:inline-flex items-center min-h-7 px-1 rounded-md text-[12.5px] font-medium tracking-tight text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ring"
            >
              {currentHubInfo.label}
            </NavAnchor>
          ) : isChatHub ? (
            <NavAnchor
              to="/chat"
              className="hidden sm:inline-flex items-center min-h-7 px-1 rounded-md text-[12.5px] font-medium tracking-tight text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ring"
            >
              {currentHubInfo.label}
            </NavAnchor>
          ) : (
            <NavAnchor
              to={currentHubInfo.rootHref}
              current
              className="inline-flex items-center min-h-7 px-1 rounded-md text-[12.5px] font-semibold tracking-tight text-foreground whitespace-nowrap focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ring"
            >
              {currentHubInfo.label}
            </NavAnchor>
          )}
        </nav>

        {/* Subtabs rendered only for multi-view hubs (/macro, /portfolio, /model-lab) */}
        {hasSubtabs && (
          <>
            <span
              aria-hidden="true"
              className="hidden md:block w-px h-4 bg-border/80 mx-1 shrink-0"
            />
            <nav
              ref={subnavRef}
              aria-label={isVi ? "Mục con trong phân hệ" : "Section views"}
              className="flex items-stretch h-full gap-0.5 sm:gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden min-w-0 snap-x"
            >
              {activeSubtabs.map((tab) => {
                const active = isSubtabActive(tab);
                return (
                  <NavAnchor
                    key={tab.id}
                    to={tab.href}
                    current={active}
                    className={cn(
                      "group relative inline-flex items-center h-full px-0.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 snap-start",
                      "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring rounded-sm",
                      active
                        ? "text-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <span
                      className={cn(
                        "relative z-10 px-2 py-1 rounded-md transition-colors",
                        !active && "group-hover:bg-muted/50"
                      )}
                    >
                      {isVi ? tab.labelVi : tab.labelEn}
                    </span>
                    {active && (
                      <motion.span
                        layoutId={`command-bar-subtab-${currentHubInfo.key}`}
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-1.5 bottom-0 h-0 border-b-2 border-primary"
                        transition={shouldReduceMotion ? { duration: 0 } : arcSnappy}
                      />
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
      <div className="ml-auto flex items-center gap-1 sm:gap-1.5 shrink-0">
        {/* Mobile/Tablet Cockpit Drawer Trigger (< lg on Terminal) */}
        {showMobileCockpitTrigger && onOpenMobileCockpit && (
          <button
            type="button"
            onClick={onOpenMobileCockpit}
            className="lg:hidden inline-flex items-center gap-1 py-0.5 px-2 rounded-md border border-primary/35 bg-primary/10 text-[10.5px] h-7 font-mono font-semibold text-primary hover:bg-primary/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring transition-colors cursor-pointer shrink-0"
            title={isVi ? "Mở Thanh Ngữ Cảnh & Khiên Quỹ" : "Open Trading Cockpit"}
            aria-label={isVi ? "Mở Thanh Ngữ Cảnh & Khiên Quỹ" : "Open Trading Cockpit"}
          >
            <ShieldCheckIcon className="size-3.5 shrink-0" />
            <span className="hidden min-[400px]:inline">Cockpit</span>
          </button>
        )}
        {/* 1. Cảnh báo tin tức mạnh khẩn cấp (Hazard Banner) */}
        {upcomingHighImpact && (
          <div
            className="hidden md:inline-flex items-center gap-1.5 py-0.5 px-2 rounded-md border border-amber-500/25 bg-amber-500/10 text-[10px] font-mono font-medium text-amber-950 dark:text-amber-300"
            title={
              isVi
                ? `Cảnh báo tin tức mạnh: ${upcomingHighImpact.event.title}. Quy tắc Playbook 8.7 & 9.2: Chặn vào lệnh trước/sau 15 phút.`
                : `High-impact news warning: ${upcomingHighImpact.event.title}. Playbook 8.7 & 9.2 rules: Lockout 15m before/after.`
            }
          >
            <AlertTriangleIcon className="size-3 text-amber-700 dark:text-amber-400 shrink-0" />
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
          className="hidden sm:inline-flex items-center gap-1.5 px-2 rounded-md border border-border/60 bg-muted/30 text-[10.5px] h-7 font-mono text-muted-foreground hover:text-foreground hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring transition-colors cursor-pointer"
          title={isVi ? "Mở bảng lệnh (⌘K)" : "Open Command Palette (⌘K)"}
        >
          <span>⌘K</span>
        </button>

        {/* 3. AI Copilot Drawer */}
        {!isChatHub && (
          <ChatDrawer className="size-7 rounded-md" iconClassName="size-3.5" />
        )}


        {/* 5. Theme Toggle */}
        <ThemeToggle className="size-7 rounded-md" iconClassName="size-3.5" />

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
              className="size-7 rounded-md text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              title={isVi ? "Cài đặt hệ thống" : "System Settings"}
              aria-label={isVi ? "Cài đặt hệ thống" : "System Settings"}
            >
              <Settings2Icon className="size-3.5" />
            </Button>
          }
        />
      </div>
    </LiquidGlass>
  );
}
