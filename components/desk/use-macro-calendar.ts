"use client";

import { useEffect, useMemo, useState } from "react";

import {
  enrichEvents,
  filterCurrencyOptions,
  filterEvents,
  loadCalendarFilterState,
  saveCalendarFilterState,
  type ImpactFilter,
  type ImpactLevel,
} from "@/components/desk/calendar-timeline";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskCalendarResponse } from "@/lib/desk";
import type { DeskCalendarScope } from "@/lib/desk/calendar";
import type { CalendarPreferredSource } from "@/lib/forex/calendar";
import {
  classifyCalendarEventSession,
  computeNewsSurprise,
} from "@/lib/desk/macro-timeline";
import {
  MAX_CALENDAR_WEEK_OFFSET,
  MIN_CALENDAR_WEEK_OFFSET,
  resolveCalendarWeekWindow,
} from "@/lib/forex/calendar/week-window";
import { useI18n } from "@/lib/i18n";
import { formatInZone, TZ_UTC7 } from "@/lib/time/display";

export type SimpleSessionFilter = "all" | "asia" | "london" | "ny";

export function eventDayKeyUtc7(iso: string): string {
  return formatInZone(iso, TZ_UTC7, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

export function useMacroCalendar({
  refreshKey,
  nowMs,
  initialScope = "week",
}: {
  refreshKey?: number;
  nowMs?: number | null;
  initialScope?: DeskCalendarScope;
} = {}) {
  const { locale } = useI18n();
  const [scope, setScope] = useState<DeskCalendarScope>(initialScope);
  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [source, setSource] = useState<CalendarPreferredSource>(() => {
    return loadCalendarFilterState().source ?? "biquote";
  });
  const [impacts, setImpacts] = useState<ImpactFilter>(() => {
    return new Set(loadCalendarFilterState().impacts);
  });
  const [ccySelected, setCcySelected] = useState<Set<string>>(() => {
    return new Set(loadCalendarFilterState().currencies);
  });
  const [sessionFilter, setSessionFilter] = useState<SimpleSessionFilter>("all");
  const [selectedDay, setSelectedDay] = useState<string>("all");
  const [localNow, setLocalNow] = useState<number | null>(null);

  useEffect(() => {
    if (nowMs !== undefined) return;
    setLocalNow(Date.now());
    const id = setInterval(() => setLocalNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, [nowMs]);

  const clock = nowMs !== undefined ? nowMs : localNow;
  const effectiveScope: DeskCalendarScope = weekOffset !== 0 ? "week" : scope;
  const { data, error, loading, refetch } = useDeskFetch<DeskCalendarResponse>(
    `/api/desk/calendar?scope=${effectiveScope}&source=${source}&weekOffset=${weekOffset}&limit=160`,
  );

  useEffect(() => {
    if (refreshKey !== undefined && refreshKey > 0) {
      void refetch();
    }
  }, [refreshKey, refetch]);

  const enriched = useMemo(
    () => (data && clock != null ? enrichEvents(data.events, clock) : []),
    [data, clock],
  );
  const currencies = useMemo(
    () => filterCurrencyOptions(data?.events ?? []),
    [data],
  );
  const filtered = useMemo(() => {
    const base = filterEvents(enriched, impacts, ccySelected);
    if (sessionFilter === "all") return base;
    return base.filter((ev) => {
      const info = classifyCalendarEventSession(ev.at);
      if (!info) return false;
      switch (sessionFilter) {
        case "asia":
          return (
            info.sessions.includes("Tokyo") ||
            info.sessions.includes("Sydney") ||
            info.killzone === "Asia"
          );
        case "london":
          return (
            info.sessions.includes("London") ||
            info.killzone === "London Open" ||
            info.killzone === "London Close"
          );
        case "ny":
          return (
            info.killzone === "NY AM" ||
            info.killzone === "NY PM" ||
            info.sessions.includes("New York")
          );
      }
    });
  }, [enriched, impacts, ccySelected, sessionFilter]);

  const displayEvents = useMemo(() => {
    if (clock == null || filtered.length === 0) return filtered;
    return enrichEvents(
      filtered.map(
        ({ title, currency, at, impact: imp, forecast, previous, actual }) => ({
          title,
          currency,
          at,
          impact: imp,
          forecast,
          previous,
          actual,
        }),
      ),
      clock,
    );
  }, [filtered, clock]);

  const briefing = useMemo(() => {
    const liveEvent = displayEvents.find((e) => e.status === "live") ?? null;
    const nextEvent = displayEvents.find((e) => e.isNext) ?? null;
    const latestPast =
      displayEvents.length > 0
        ? displayEvents[displayEvents.length - 1]!
        : null;
    const spotlight = liveEvent ?? nextEvent ?? latestPast;
    const isSpotlightPast =
      spotlight != null &&
      !liveEvent &&
      !nextEvent &&
      spotlight.status === "past";

    const nextHigh = displayEvents.find((e) => e.isNextHigh) ?? null;
    const showNextHighCallout =
      nextHigh != null && spotlight != null && nextHigh !== spotlight;

    let highCount = 0;
    let medCount = 0;
    let lowCount = 0;
    let pastCount = 0;
    let upcomingCount = 0;
    const ccyMap = new Map<string, number>();

    for (const ev of displayEvents) {
      if (ev.impact === "high") highCount += 1;
      else if (ev.impact === "medium") medCount += 1;
      else lowCount += 1;

      if (ev.status === "past") pastCount += 1;
      else upcomingCount += 1;

      const ccy = ev.currency.toUpperCase();
      ccyMap.set(ccy, (ccyMap.get(ccy) ?? 0) + 1);
    }

    const topCurrencies = [...ccyMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);

    const surprises: Array<{
      title: string;
      currency: string;
      actual: string;
      forecast: string;
      formattedDelta: string;
      direction: "beat" | "miss" | "inline";
      absDelta: number;
    }> = [];

    for (const ev of displayEvents) {
      const res = computeNewsSurprise(ev.actual, ev.forecast);
      if (!res || res.delta === 0) continue;
      surprises.push({
        title: ev.title,
        currency: ev.currency,
        actual: ev.actual?.trim() || "--",
        forecast: ev.forecast?.trim() || "--",
        formattedDelta: res.formattedDelta,
        direction: res.direction,
        absDelta: Math.abs(res.delta),
      });
    }
    surprises.sort((a, b) => b.absDelta - a.absDelta);

    return {
      spotlight,
      isSpotlightPast,
      nextHigh: showNextHighCallout ? nextHigh : null,
      highCount,
      medCount,
      lowCount,
      pastCount,
      upcomingCount,
      total: displayEvents.length,
      topCurrencies,
      topSurprises: surprises.slice(0, 3),
    };
  }, [displayEvents]);

  const weekWindow = useMemo(
    () =>
      clock != null ? resolveCalendarWeekWindow(weekOffset, new Date(clock)) : null,
    [clock, weekOffset],
  );

  const weekStrip = useMemo(() => {
    if (clock == null || !weekWindow) return [];
    const nowDate = new Date(clock);
    const start = new Date(`${weekWindow.mondayDate}T05:00:00.000Z`);

    const dayNames =
      locale === "vi"
        ? ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]
        : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

    const counts = new Map<string, { total: number; high: number }>();
    for (const ev of displayEvents) {
      const k = eventDayKeyUtc7(ev.at);
      const curr = counts.get(k) ?? { total: 0, high: 0 };
      curr.total += 1;
      if (ev.impact === "high") curr.high += 1;
      counts.set(k, curr);
    }

    const todayKey = eventDayKeyUtc7(nowDate.toISOString());

    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setUTCDate(start.getUTCDate() + i);
      const iso = d.toISOString();
      const key = eventDayKeyUtc7(iso);
      const dayNum = formatInZone(iso, TZ_UTC7, { day: "numeric" });
      const stat = counts.get(key) ?? { total: 0, high: 0 };
      return {
        key,
        iso,
        short: dayNames[i] ?? "",
        dayNum,
        total: stat.total,
        high: stat.high,
        isToday: key === todayKey,
      };
    });
  }, [clock, weekWindow, displayEvents, locale]);

  const maxDayTotal = useMemo(
    () => Math.max(1, ...weekStrip.map((d) => d.total)),
    [weekStrip],
  );

  const weekRangeLabel = useMemo(() => {
    if (weekStrip.length < 7) return "";
    const first = weekStrip[0]!;
    const last = weekStrip[6]!;
    const formatDay = (iso: string) =>
      formatInZone(iso, TZ_UTC7, { day: "2-digit", month: "2-digit" }, locale === "vi" ? "vi-VN" : "en-GB");
    const sameMonth = first.iso.slice(0, 7) === last.iso.slice(0, 7);
    return `${sameMonth ? first.dayNum : formatDay(first.iso)}–${formatDay(last.iso)}`;
  }, [weekStrip, locale]);

  // Use the same UTC+7 day boundaries as the agenda, even outside Vietnam.
  const impactHeatmap = useMemo(() => {
    const counts = new Map<string, number>();
    for (const event of filtered) {
      const key = eventDayKeyUtc7(event.at);
      const weight = event.impact === "high" ? 3 :
        event.impact === "medium" || event.impact === "holiday" ? 2 : 1;
      counts.set(key, (counts.get(key) ?? 0) + weight);
    }
    if (counts.size < 2 && effectiveScope !== "week") return [];
    return weekStrip.map(({ key, iso }, bin) => ({
      bin,
      bins: [{ bin: 0, count: counts.get(key) ?? 0, date: new Date(iso) }],
    }));
  }, [filtered, weekStrip, effectiveScope]);

  const goWeekOffset = (next: number) => {
    const clamped = Math.max(
      MIN_CALENDAR_WEEK_OFFSET,
      Math.min(MAX_CALENDAR_WEEK_OFFSET, next),
    );
    setWeekOffset(clamped);
    setSelectedDay("all");
    if (clamped !== 0) {
      setScope("week");
    }
  };

  const toggleImpact = (level: ImpactLevel) => {
    setImpacts((prev) => {
      const next = new Set(prev);
      if (next.has(level)) next.delete(level);
      else next.add(level);
      saveCalendarFilterState({
        impacts: Array.from(next),
        currencies: Array.from(ccySelected),
        source,
      });
      return next;
    });
  };

  const toggleCcy = (c: string) => {
    setCcySelected((prev) => {
      const next = new Set(prev);
      const key = c.toUpperCase();
      if (next.has(key)) next.delete(key);
      else next.add(key);
      saveCalendarFilterState({
        impacts: Array.from(impacts),
        currencies: Array.from(next),
        source,
      });
      return next;
    });
  };

  const handleSelectSource = (nextSource: CalendarPreferredSource) => {
    setSource(nextSource);
    saveCalendarFilterState({
      impacts: Array.from(impacts),
      currencies: Array.from(ccySelected),
      source: nextSource,
    });
  };

  return {
    scope,
    setScope,
    effectiveScope,
    weekOffset,
    goWeekOffset,
    source,
    handleSelectSource,
    impacts,
    toggleImpact,
    ccySelected,
    toggleCcy,
    sessionFilter,
    setSessionFilter,
    selectedDay,
    setSelectedDay,
    clock,
    data,
    error,
    loading,
    refetch,
    enriched,
    currencies,
    filtered,
    displayEvents,
    briefing,
    weekStrip,
    maxDayTotal,
    weekRangeLabel,
    impactHeatmap,
  };
}
