"use client";

import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useLocation } from "@tanstack/react-router";

import {
  CALENDAR_FILTER_CHANGED_EVENT,
  loadCalendarFilterState,
  type CalendarFilterState,
} from "@/components/desk/calendar-timeline";
import { useDeskFetch, useDeskSessionQuery } from "@/hooks/use-desk-fetch";
import type { DeskCalendarResponse } from "@/lib/desk/types";
import type { CalendarPreferredSource } from "@/lib/forex/calendar";
import { useI18n } from "@/lib/i18n";

import { MacroPulseBar } from "./macro-pulse-bar";
import { SubtabTransitionStage } from "@/components/shell/page-transition-stage";

const SessionsPage = lazy(() =>
  import("@/components/desk/sessions-page").then((m) => ({
    default: m.SessionsPage,
  })),
);
const CalendarPage = lazy(() =>
  import("@/components/desk/calendar-page").then((m) => ({
    default: m.CalendarPage,
  })),
);
const CorrelationPage = lazy(() =>
  import("@/components/desk/correlation-page").then((m) => ({
    default: m.CorrelationPage,
  })),
);

const MACRO_TAB_ORDER = ["sessions", "calendar", "correlation"] as const;
type MacroTab = (typeof MACRO_TAB_ORDER)[number];

export function MacroIntelligencePage() {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const location = useLocation();

  const searchParams = useMemo(
    () => new URLSearchParams(location.searchStr),
    [location.searchStr],
  );

  const tabParam = searchParams.get("tab");
  const activeTab: MacroTab = useMemo(() => {
    if (tabParam === "calendar" || tabParam === "events") return "calendar";
    if (tabParam === "correlation" || tabParam === "matrix") return "correlation";
    return "sessions";
  }, [tabParam]);

  const [refreshKey, setRefreshKey] = useState(0);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [calendarSource, setCalendarSource] =
    useState<CalendarPreferredSource>("biquote");

  useEffect(() => {
    setNowMs(Date.now());
    const id = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    setCalendarSource(loadCalendarFilterState().source ?? "biquote");
    const onFilterChanged = (ev: Event) => {
      const detail = (ev as CustomEvent<CalendarFilterState>).detail;
      const nextSource =
        detail?.source ?? loadCalendarFilterState().source ?? "biquote";
      setCalendarSource(nextSource);
    };
    window.addEventListener(CALENDAR_FILTER_CHANGED_EVENT, onFilterChanged);
    return () => {
      window.removeEventListener(
        CALENDAR_FILTER_CHANGED_EVENT,
        onFilterChanged,
      );
    };
  }, []);

  const minuteNowMs = useMemo(
    () => (nowMs != null ? Math.floor(nowMs / 60_000) * 60_000 : null),
    [nowMs],
  );

  const sessionQuery = useDeskSessionQuery();
  const todayCalendarQuery = useDeskFetch<DeskCalendarResponse>(
    `/api/desk/calendar?scope=today&source=${calendarSource}&limit=120`,
  );

  const todayEvents = todayCalendarQuery.data?.events ?? [];

  const upcomingEvents = useMemo(() => {
    if (activeTab !== "correlation" || nowMs == null) return [];
    return todayEvents
      .filter((event) => event.impact === "high" && Date.parse(event.at) >= nowMs)
      .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  }, [activeTab, todayEvents, nowMs]);

  const handleRefresh = useCallback(() => {
    sessionQuery.refetch();
    todayCalendarQuery.refetch();
    setRefreshKey((k) => k + 1);
  }, [sessionQuery, todayCalendarQuery]);

  const chatQuery = useMemo(() => {
    if (activeTab === "calendar") return "market_calendar scope=today";
    if (activeTab === "correlation") return "market_compare mode=correlation";
    return "XAUUSD m15: market_session includeSilverBullet";
  }, [activeTab]);

  return (
    <div className="desk-page-width flex flex-col flex-1 min-h-0 h-full overflow-hidden gap-1.5 px-0!">
      <MacroPulseBar
        activeTab={activeTab}
        nowMs={nowMs}
        sessionData={sessionQuery.data}
        todayEvents={todayEvents}
        calendarStatus={todayCalendarQuery.data ? "ready" : todayCalendarQuery.error ? "error" : "loading"}
        isRefreshing={sessionQuery.loading || todayCalendarQuery.loading}
        onRefresh={handleRefresh}
        chatQuery={chatQuery}
      />

      <Suspense
        fallback={
          <div className="flex flex-1 items-center justify-center p-8 text-xs text-muted-foreground">
            {isVi ? "Đang tải dữ liệu..." : "Loading data..."}
          </div>
        }
      >
        <SubtabTransitionStage
          tabKey={activeTab}
          order={MACRO_TAB_ORDER}
          className="flex flex-col flex-1 min-h-0 overflow-hidden"
        >
          {activeTab === "sessions" && (
            <SessionsPage
              showHeader={false}
              refreshKey={refreshKey}
              todayEvents={todayEvents}
              nowMs={minuteNowMs}
            />
          )}
          {activeTab === "calendar" && (
            <CalendarPage
              showHeader={false}
              refreshKey={refreshKey}
              nowMs={nowMs}
            />
          )}
          {activeTab === "correlation" && (
            <CorrelationPage
              showHeader={false}
              refreshKey={refreshKey}
              upcomingHighEvents={upcomingEvents}
            />
          )}
        </SubtabTransitionStage>
      </Suspense>
    </div>
  );
}
