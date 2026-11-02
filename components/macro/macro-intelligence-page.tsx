"use client";

import { useCallback, useEffect, useMemo, useState, lazy, Suspense } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  CalendarIcon,
  ClockIcon,
  GitCompareArrowsIcon,
  MessageSquareIcon,
  RefreshCwIcon,
  SparklesIcon,
  ZapIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { openCopilotDrawer } from "@/components/layout/chat-drawer";
const SessionsPage = lazy(() =>
  import("@/components/desk/sessions-page").then((m) => ({
    default: m.SessionsPage,
  }))
);
const CalendarPage = lazy(() =>
  import("@/components/desk/calendar-page").then((m) => ({
    default: m.CalendarPage,
  }))
);
const CorrelationPage = lazy(() =>
  import("@/components/desk/correlation-page").then((m) => ({
    default: m.CorrelationPage,
  }))
);
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskCalendarResponse } from "@/lib/desk";
import { marketClosedReason } from "@/lib/forex/holiday-utils";
import {
  FOREX_SESSIONS,
  ICT_KILLZONES,
  isInWindow,
  utcMinuteOfDay,
  windowMinuteOfDay,
} from "@/lib/forex/sessions/definitions";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type MacroTab = "sessions" | "calendar" | "correlation";

export function MacroIntelligencePage() {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const location = useLocation();
  const navigate = useNavigate();

  const searchParams = useMemo(
    () => new URLSearchParams(location.searchStr),
    [location.searchStr],
  );

  const activeTab: MacroTab = useMemo(() => {
    const tabParam = searchParams.get("tab");
    if (tabParam === "calendar" || tabParam === "events") return "calendar";
    if (tabParam === "correlation" || tabParam === "matrix") return "correlation";
    return "sessions";
  }, [searchParams]);

  const [refreshKey, setRefreshKey] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = useCallback(() => {
    setIsRefreshing(true);
    setRefreshKey((k) => k + 1);
    setTimeout(() => setIsRefreshing(false), 600);
  }, []);

  const handleSelectTab = useCallback(
    (tab: MacroTab) => {
      if (tab === activeTab) return;
      navigate({
        to: location.pathname as any,
        search: ((prev: any) => ({
          ...prev,
          tab,
        })) as any,
        replace: true,
      });
    },
    [activeTab, navigate, location.pathname],
  );

  // Live minute ticker for Macro Pulse HUD
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(id);
  }, []);

  // Live session and killzone resolution
  const pulseStatus = useMemo(() => {
    if (now == null) {
      return {
        label: isVi ? "Đang kết nối..." : "Connecting...",
        variant: "muted" as const,
        detail: "",
      };
    }
    const closed = marketClosedReason(new Date(now), locale);
    if (closed) {
      return {
        label: isVi ? "Nghỉ cuối tuần" : "Weekend Closed",
        variant: "warn" as const,
        detail: isVi ? "Mở lại 04:00 Th2" : "Reopens Mon",
      };
    }
    const minute = utcMinuteOfDay(now);
    const activeKillzones = ICT_KILLZONES.filter((w) =>
      isInWindow(windowMinuteOfDay(new Date(now), w), w),
    );
    if (activeKillzones.length > 0) {
      const kz = activeKillzones[0];
      return {
        label: kz.label.replace(" Killzone", " KZ"),
        variant: "bull" as const,
        detail: isVi ? "Cửa sổ ICT" : "ICT Active",
      };
    }
    const activeSessions = FOREX_SESSIONS.filter((w) => isInWindow(minute, w));
    if (activeSessions.length > 0) {
      return {
        label: activeSessions.map((s) => s.label).join(" · "),
        variant: "bull" as const,
        detail: isVi ? "Phiên hoạt động" : "Session Open",
      };
    }
    return {
      label: isVi ? "Khung lắng đọng" : "Quiet Window",
      variant: "neutral" as const,
      detail: isVi ? "Chờ phiên mới" : "Next session",
    };
  }, [now, locale, isVi]);

  // Fetch upcoming Tier-1 news for HUD
  const { data: calendarData } = useDeskFetch<DeskCalendarResponse>(
    "/api/desk/calendar?scope=next24h&source=forexfactory&limit=25",
  );

  const nextRedNews = useMemo(() => {
    if (!calendarData?.events || calendarData.events.length === 0) return null;
    const nowTime = now ?? Date.now();
    const upcomingHigh = calendarData.events.find(
      (e) =>
        (e.impact === "high" || (e.impact as string) === "red") &&
        new Date(e.at).getTime() >= nowTime - 5 * 60_000,
    );
    if (!upcomingHigh) return null;
    const diffMin = Math.round(
      (new Date(upcomingHigh.at).getTime() - nowTime) / 60_000,
    );
    return {
      currency: upcomingHigh.currency,
      title: upcomingHigh.title,
      diffMin,
    };
  }, [calendarData, now]);

  // Contextual Chat Link Query
  const chatQuery = useMemo(() => {
    switch (activeTab) {
      case "sessions":
        return "forex_session includeSilverBullet";
      case "calendar":
        return "/plan-news";
      case "correlation":
        return "forex_correlation symbols EURUSD,GBPUSD,USDJPY,XAUUSD timeframe h1 lookbackDays 30";
    }
  }, [activeTab]);

  return (
    <div className="flex flex-col space-y-2 pb-2">
      {/* Macro HUD Strip (36px ultra-compact) */}
      <header className="glass-surface flex h-9 shrink-0 items-center justify-between gap-2 rounded-xl border border-border/40 px-2.5 shadow-[var(--glass-hairline-specular)] backdrop-blur-md">
        {/* Left: Branding & Active View / Mobile Navigation */}
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="flex size-5 items-center justify-center rounded-md border border-primary/30 bg-primary/10 text-primary">
              <SparklesIcon className="size-3" />
            </span>
            <span className="hidden font-mono text-[11px] font-bold uppercase tracking-wider text-primary sm:inline-block">
              MACRO
            </span>
            <span className="hidden text-muted-foreground/40 font-mono text-xs sm:inline-block">/</span>
            <span className="hidden font-medium text-xs text-foreground sm:inline-block">
              {activeTab === "sessions"
                ? isVi ? "Phiên & Killzones" : "ICT Sessions"
                : activeTab === "calendar"
                  ? isVi ? "Lịch Kinh Tế" : "Economic Calendar"
                  : isVi ? "Tương Quan Pearson" : "Correlation Matrix"}
            </span>
          </div>

          {/* Segmented pill switcher */}
          <nav
            role="tablist"
            aria-label={isVi ? "Điều hướng Vĩ Mô" : "Macro Navigation"}
            className="flex items-center gap-1 overflow-x-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "sessions"}
              onClick={() => handleSelectTab("sessions")}
              className={cn(
                "flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-all cursor-pointer",
                activeTab === "sessions"
                  ? "border border-primary/50 bg-primary/15 text-primary shadow-[0_0_12px_-2px_color-mix(in_oklab,var(--primary)_35%,transparent)] font-bold"
                  : "border border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/40",
              )}
            >
              <ClockIcon className="size-3.5" />
              <span>{isVi ? "Phiên ICT" : "Sessions"}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "calendar"}
              onClick={() => handleSelectTab("calendar")}
              className={cn(
                "flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-all cursor-pointer",
                activeTab === "calendar"
                  ? "border border-primary/50 bg-primary/15 text-primary shadow-[0_0_12px_-2px_color-mix(in_oklab,var(--primary)_35%,transparent)] font-bold"
                  : "border border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/40",
              )}
            >
              <CalendarIcon className="size-3.5" />
              <span>{isVi ? "Lịch Kinh Tế" : "Calendar"}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "correlation"}
              onClick={() => handleSelectTab("correlation")}
              className={cn(
                "flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-all cursor-pointer",
                activeTab === "correlation"
                  ? "border border-primary/50 bg-primary/15 text-primary shadow-[0_0_12px_-2px_color-mix(in_oklab,var(--primary)_35%,transparent)] font-bold"
                  : "border border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/40",
              )}
            >
              <GitCompareArrowsIcon className="size-3.5" />
              <span>{isVi ? "Tương Quan" : "Correlation"}</span>
            </button>
          </nav>
        </div>

        {/* Right: Live Session KZ Pill + Next Red News Pill + Refresh + AI Copilot Trigger */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Live Session / KZ Indicator */}
          <div
            className={cn(
              "flex h-7 items-center gap-1.5 rounded-lg border px-2.5 font-mono text-[10.5px] font-medium transition-colors shadow-[var(--glass-hairline-specular)]",
              pulseStatus.variant === "bull"
                ? "border-bull/30 bg-bull/10 text-bull"
                : pulseStatus.variant === "warn"
                  ? "border-warn/30 bg-warn/10 text-warn"
                  : "border-border/40 bg-muted/20 text-muted-foreground",
            )}
            title={pulseStatus.detail}
          >
            <span
              className={cn(
                "size-1.5 rounded-full shrink-0",
                pulseStatus.variant === "bull"
                  ? "bg-bull animate-pulse"
                  : pulseStatus.variant === "warn"
                    ? "bg-warn"
                    : "bg-muted-foreground/60",
              )}
            />
            <span className="font-semibold truncate max-w-[120px] sm:max-w-none">
              {pulseStatus.label}
            </span>
          </div>

          {/* Next Red News Pill */}
          <div
            className={cn(
              "hidden items-center gap-1 rounded-lg border px-2.5 h-7 font-mono text-[10.5px] md:flex transition-colors shadow-[var(--glass-hairline-specular)]",
              nextRedNews
                ? nextRedNews.diffMin <= 15
                  ? "border-bear/40 bg-bear/15 text-bear animate-pulse"
                  : "border-warn/30 bg-warn/10 text-warn"
                : "border-border/40 bg-muted/15 text-muted-foreground",
            )}
            title={nextRedNews ? `${nextRedNews.currency} - ${nextRedNews.title}` : undefined}
          >
            <ZapIcon className="size-2.5 shrink-0" />
            <span>
              {nextRedNews
                ? nextRedNews.diffMin <= 0
                  ? `${nextRedNews.currency} ${nextRedNews.title.slice(0, 14)} (${isVi ? "đang ra" : "live"})`
                  : `${nextRedNews.currency} ${nextRedNews.title.slice(0, 14)} (${nextRedNews.diffMin}m)`
                : isVi
                  ? "Tier-1 Calm 24h"
                  : "Tier-1 Calm 24h"}
            </span>
          </div>

          {/* Quick Actions: Refresh + AI Copilot Drawer */}
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="size-6 rounded-md text-muted-foreground hover:text-foreground"
            title={t.common.refresh}
          >
            <RefreshCwIcon
              className={cn("size-3", isRefreshing && "animate-spin")}
            />
            <span className="sr-only">{t.common.refresh}</span>
          </Button>

          <Button
            size="xs"
            variant="secondary"
            onClick={() => openCopilotDrawer(chatQuery)}
            className="h-6 gap-1 border border-primary/25 bg-primary/10 px-2 text-[11px] font-medium text-primary hover:bg-primary/20 hover:text-primary transition-colors cursor-pointer"
            title={isVi ? "Mở Trợ lý AI phân tích" : "Open AI Copilot analysis"}
          >
            <MessageSquareIcon className="size-3 shrink-0" />
            <span>{isVi ? "Hỏi AI" : "AI Copilot"}</span>
          </Button>
        </div>
      </header>

      {/* Tab Panes */}
      <main className="w-full">
        <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
          {activeTab === "sessions" && (
            <SessionsPage showHeader={false} refreshKey={refreshKey} />
          )}
          {activeTab === "calendar" && (
            <CalendarPage showHeader={false} refreshKey={refreshKey} />
          )}
          {activeTab === "correlation" && (
            <CorrelationPage showHeader={false} refreshKey={refreshKey} />
          )}
        </Suspense>
      </main>
    </div>
  );
}
