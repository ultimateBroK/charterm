"use client";

import { useMemo } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { motion } from "motion/react";
import { SPRING_SNAPPY } from "@/lib/motion";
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
    if (pathname === "/") return { key: "terminal", label: isVi ? "Terminal" : "Terminal", rootHref: "/" };
    const found = SHELL_HUBS.find((h) => h.href !== "/" && pathname.startsWith(h.href));
    return found
      ? { key: found.key, label: isVi ? found.labelVi : found.labelEn, rootHref: found.href }
      : { key: "terminal", label: isVi ? "Terminal" : "Terminal", rootHref: "/" };
  }, [pathname, isVi]);

  const activeSubtabs = HUB_SUBTABS[currentHubInfo.rootHref] || [];

  const isSubtabActive = (tabItem: { id: string; href: string }) => {
    if (pathname === "/") return true;
    if (pathname === "/macro") {
      if (tabItem.id === "sessions") return !currentTab || currentTab === "sessions";
      return currentTab === tabItem.id;
    }
    if (pathname === "/portfolio") {
      if (tabItem.id === "mt5") return !currentTab || currentTab === "mt5";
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
        "flex items-center gap-1.5 sm:gap-2 h-9 px-2 sm:px-2.5 rounded-xl shrink-0 select-none z-20 transition-all duration-300",
        className
      )}
    >
      {/* Brand Logo with Link to Home */}
      <Link
        to="/"
        className="shrink-0 flex items-center gap-2 transition-opacity hover:opacity-85 group mr-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary rounded"
        title={`${brand.name} · Terminal`}
      >
        <ProductLogo markClassName="size-5" showName={false} />
        <span className="font-bold text-xs tracking-tight text-foreground hidden sm:inline group-hover:text-primary transition-colors">
          {brand.name}
        </span>
      </Link>

      <span className="w-px h-4 bg-border/60" />

      {/* Hub Name + Subtabs */}
      <div className="flex items-center gap-1 min-w-0 flex-1">
        <span
          className={cn(
            "font-semibold text-xs tracking-tight text-foreground pr-1 shrink-0",
            activeSubtabs.length > 1 && "hidden md:inline"
          )}
        >
          {currentHubInfo.label}
        </span>

        {/* Dynamic Sub-tabs for the active hub (visible on mobile & desktop, horizontally scrollable) */}
        {activeSubtabs.length > 0 && (
          <div
            className={cn(
              "flex items-center gap-0.5 bg-muted/40 p-0.5 rounded-md border border-border/40 overflow-x-auto scrollbar-none min-w-0",
              activeSubtabs.length === 1 && "hidden md:flex"
            )}
          >
            {activeSubtabs.map((tab) => {
              const active = isSubtabActive(tab);
              return (
                <Link
                  key={tab.id}
                  to={tab.href as any}
                  className={cn(
                    "relative px-2 sm:px-2.5 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0",
                    active
                      ? "text-primary font-semibold"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="command-bar-subtab-active"
                      className="absolute inset-0 bg-primary/12 border border-primary/30 rounded-md -z-0"
                      transition={SPRING_SNAPPY}
                    />
                  )}
                  <span className="relative z-10">{isVi ? tab.labelVi : tab.labelEn}</span>
                </Link>
              );
            })}
          </div>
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
            className="lg:hidden inline-flex items-center gap-1 py-0.5 px-2 rounded-md border border-primary/35 bg-primary/10 text-[10.5px] h-7 font-mono font-semibold text-primary hover:bg-primary/20 transition-colors cursor-pointer shrink-0"
            title={isVi ? "Mở Thanh Ngữ Cảnh & Khiên Quỹ" : "Open Trading Cockpit"}
            aria-label={isVi ? "Mở Thanh Ngữ Cảnh & Khiên Quỹ" : "Open Trading Cockpit"}
          >
            <ShieldCheckIcon className="size-3.5 shrink-0" />
            <span className="hidden xs:inline">{isVi ? "Cockpit" : "Cockpit"}</span>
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
          className="hidden sm:inline-flex items-center gap-1.5 py-0.5 px-2 rounded-md border border-border/60 bg-muted/30 text-[10.5px] h-6.5 font-mono text-muted-foreground hover:text-foreground hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary transition-colors cursor-pointer"
          title={isVi ? "Mở bảng lệnh (⌘K)" : "Open Command Palette (⌘K)"}
        >
          <span>⌘K</span>
        </button>

        {/* 3. AI Copilot Drawer */}
        <ChatDrawer className="size-7 rounded-md" iconClassName="size-3.5" />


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
