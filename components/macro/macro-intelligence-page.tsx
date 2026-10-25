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

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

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
    <div className="flex flex-col space-y-3 pb-6">
      {/* Macro Hub Master Header */}
      <header className="glass-surface relative overflow-hidden rounded-2xl border border-border/40 bg-card/65 p-3.5 shadow-sm backdrop-blur-md sm:p-4">
        <div className="flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
          {/* Left: Branding & Subtitle */}
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary shadow-xs">
              <SparklesIcon className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-black tracking-tight text-foreground sm:text-lg">
                  {isVi ? "Vĩ Mô & Phiên Thị Trường" : "Macro & Market Intelligence"}
                </h1>
                <Badge
                  variant="outline"
                  className="hidden border-primary/30 bg-primary/5 font-mono text-[9px] font-bold text-primary sm:inline-flex"
                >
                  MACRO HUB
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground">
                {isVi
                  ? "Phiên liên ngân hàng · ICT Killzones · Lịch kinh tế · Tương quan Pearson"
                  : "Interbank Sessions · ICT Killzones · Economic Calendar · Pearson Correlation"}
              </p>
            </div>
          </div>

          {/* Center: Segmented Navigation Switcher */}
          {/* Mobile-only Segmented Navigation Switcher (Desktop uses persistent CommandBar subtabs above) */}
          <nav
            role="tablist"
            aria-label={isVi ? "Điều hướng Vĩ Mô" : "Macro Navigation"}
            className="flex md:hidden w-full items-center justify-start gap-1 overflow-x-auto rounded-xl border border-border/40 bg-muted/20 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "sessions"}
              onClick={() => handleSelectTab("sessions")}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold touch-manipulation transition-all sm:text-xs",
                activeTab === "sessions"
                  ? "border border-primary/30 bg-primary-soft text-primary shadow-xs"
                  : "text-muted-foreground hover:bg-muted/40 hover:text-foreground",
              )}
            >
              <ClockIcon className="size-3.5" />
              <span>{isVi ? "Phiên & Killzones" : "Sessions & Killzones"}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "calendar"}
              onClick={() => handleSelectTab("calendar")}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold touch-manipulation transition-all sm:text-xs",
                activeTab === "calendar"
                  ? "border border-primary/30 bg-primary-soft text-primary shadow-xs"
                  : "text-muted-foreground hover:bg-muted/40 hover:text-foreground",
              )}
            >
              <CalendarIcon className="size-3.5" />
              <span>{isVi ? "Lịch Kinh Tế" : "Economic Calendar"}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "correlation"}
              onClick={() => handleSelectTab("correlation")}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold touch-manipulation transition-all sm:text-xs",
                activeTab === "correlation"
                  ? "border border-primary/30 bg-primary-soft text-primary shadow-xs"
                  : "text-muted-foreground hover:bg-muted/40 hover:text-foreground",
              )}
            >
              <GitCompareArrowsIcon className="size-3.5" />
              <span>{isVi ? "Ma Trận Tương Quan" : "Correlation Matrix"}</span>
            </button>
          </nav>

          {/* Right: Macro Pulse HUD & Quick Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/30 pt-2 sm:justify-end sm:border-0 sm:pt-0">
            {/* Live Session / KZ indicator */}
            <div
              className={cn(
                "flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-medium",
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
                  "size-1.5 rounded-full",
                  pulseStatus.variant === "bull"
                    ? "bg-bull animate-pulse"
                    : pulseStatus.variant === "warn"
                      ? "bg-warn"
                      : "bg-muted-foreground/60",
                )}
              />
              <span className="font-semibold">{pulseStatus.label}</span>
            </div>

            {/* Next Red News pill */}
            <div
              className={cn(
                "hidden items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[11px] md:flex",
                nextRedNews
                  ? nextRedNews.diffMin <= 15
                    ? "border-bear/40 bg-bear/15 text-bear animate-pulse"
                    : "border-warn/30 bg-warn/10 text-warn"
                  : "border-border/40 bg-muted/15 text-muted-foreground",
              )}
            >
              <ZapIcon className="size-3 shrink-0" />
              <span>
                {nextRedNews
                  ? nextRedNews.diffMin <= 0
                    ? `${nextRedNews.currency} ${nextRedNews.title.slice(0, 16)} (${isVi ? "đang ra" : "live"})`
                    : `${nextRedNews.currency} ${nextRedNews.title.slice(0, 16)} (${nextRedNews.diffMin}m)`
                  : isVi
                    ? "Lịch tin 24h ổn định"
                    : "Tier-1 Calm 24h"}
              </span>
            </div>

            {/* Actions: Refresh & AI Copilot */}
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                onClick={handleRefresh}
                disabled={isRefreshing}
                className="h-8 gap-1.5 border-border/50 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                title={t.common.refresh}
              >
                <RefreshCwIcon
                  className={cn("size-3.5", isRefreshing && "animate-spin")}
                />
                <span className="hidden sm:inline">{t.common.refresh}</span>
              </Button>

              <Button
                asChild
                size="sm"
                variant="secondary"
                className="h-8 gap-1.5 border border-primary/20 bg-primary/10 px-2.5 text-xs text-primary hover:bg-primary/20"
              >
                <Link to="/chat" search={{ q: chatQuery }}>
                  <MessageSquareIcon className="size-3.5" />
                  <span>{isVi ? "Hỏi AI" : "AI Copilot"}</span>
                </Link>
              </Button>
            </div>
          </div>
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
