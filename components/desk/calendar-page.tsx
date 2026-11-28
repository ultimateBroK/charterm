"use client";

import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  CalendarDaysIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  MessageSquareIcon,
  PlusIcon,
  RefreshCwIcon,
} from "lucide-react";

import { HeatmapChart } from "@/components/panelui/heatmap-chart";
import { DeskLoadingState } from "@/components/ui/dot-matrix-loader";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { DurationFlow } from "@/components/desk/rolling-time";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Dialog } from "@/components/panelui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskCalendarResponse } from "@/lib/desk";
import type { DeskCalendarScope } from "@/lib/desk/calendar";
import {
  MAX_CALENDAR_WEEK_OFFSET,
  MIN_CALENDAR_WEEK_OFFSET,
  resolveCalendarWeekWindow,
} from "@/lib/forex/calendar/week-window";
import {
  classifyCalendarEventSession,
  computeNewsSurprise,
} from "@/lib/desk/macro-timeline";
import { localizeError, useI18n } from "@/lib/i18n";
import {
  formatDualZoneDateTime,
  formatInZone,
  LABEL_UTC,
  LABEL_UTC7,
  TZ_UTC7,
} from "@/lib/time/display";
import { cn } from "@/lib/utils";

import {
  CalendarTimeline,
  enrichEvents,
  filterCurrencyOptions,
  filterEvents,
  loadCalendarFilterState,
  saveCalendarFilterState,
  type ImpactFilter,
  type ImpactLevel,
} from "./calendar-timeline";
import { EmptyState } from "./empty-state";
import { PageHeader } from "./page-header";

type SimpleSessionFilter = "all" | "asia" | "london" | "ny";

const CORE_CURRENCIES = ["USD", "EUR", "GBP", "JPY"] as const;

function eventDayKeyUtc7(iso: string): string {
  return formatInZone(iso, TZ_UTC7, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function cellVal(v?: string): string {
  const s = v?.trim();
  return s && s.length > 0 ? s : "--";
}

export function CalendarPage({
  showHeader = false,
  refreshKey,
}: {
  showHeader?: boolean;
  refreshKey?: number;
} = {}) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const [scope, setScope] = useState<DeskCalendarScope>("week");
  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [source, setSource] = useState<"forexfactory" | "fxempire">(() => {
    return loadCalendarFilterState().source ?? "forexfactory";
  });
  const [impacts, setImpacts] = useState<ImpactFilter>(() => {
    return new Set(loadCalendarFilterState().impacts);
  });
  const [ccySelected, setCcySelected] = useState<Set<string>>(() => {
    return new Set(loadCalendarFilterState().currencies);
  });
  const [sessionFilter, setSessionFilter] = useState<SimpleSessionFilter>("all");
  const [selectedDay, setSelectedDay] = useState<string>("all");
  const [weekDialogOpen, setWeekDialogOpen] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const effectiveScope: DeskCalendarScope = weekOffset !== 0 ? "week" : scope;
  const { data, error, loading, refetch } = useDeskFetch<DeskCalendarResponse>(
    `/api/desk/calendar?scope=${effectiveScope}&source=${source}&weekOffset=${weekOffset}&limit=160`,
  );

  useEffect(() => {
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (refreshKey !== undefined && refreshKey > 0) {
      void refetch();
    }
  }, [refreshKey, refetch]);

  const scopes: { id: DeskCalendarScope; label: string }[] = [
    { id: "today", label: t.calendar.today },
    { id: "tomorrow", label: t.calendar.tomorrow },
    { id: "upcoming_high", label: t.calendar.highImpact },
    { id: "week", label: t.calendar.week },
  ];

  const clock = nowMs;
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

  const impactHeatmap = useMemo(() => {
    const counts = new Map<string, number>();
    let first = Infinity;
    let last = -Infinity;
    for (const event of filtered) {
      const date = new Date(event.at);
      const time = date.getTime();
      if (Number.isNaN(time)) continue;
      const weight =
        event.impact === "high"
          ? 3
          : event.impact === "medium" || event.impact === "holiday"
            ? 2
            : 1;
      const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
      counts.set(key, (counts.get(key) ?? 0) + weight);
      if (time < first) first = time;
      if (time > last) last = time;
    }
    if (counts.size < 2) return [];

    const startDay = new Date(
      new Date(first).getFullYear(),
      new Date(first).getMonth(),
      new Date(first).getDate(),
    );
    const endDay = new Date(
      new Date(last).getFullYear(),
      new Date(last).getMonth(),
      new Date(last).getDate(),
    );
    const start = new Date(
      startDay.getFullYear(),
      startDay.getMonth(),
      startDay.getDate() - ((startDay.getDay() + 6) % 7),
    );
    const end = new Date(
      endDay.getFullYear(),
      endDay.getMonth(),
      endDay.getDate() + (6 - ((endDay.getDay() + 6) % 7)),
    );
    const columns: {
      bin: number;
      bins: { bin: number; count: number; date: Date }[];
    }[] = [];
    for (let cursor = start; cursor.getTime() <= end.getTime(); ) {
      const date = cursor;
      columns.push({
        bin: columns.length,
        bins: [
          {
            bin: 0,
            count:
              counts.get(
                `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`,
              ) ?? 0,
            date,
          },
        ],
      });
      cursor = new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate() + 1,
      );
    }
    return columns;
  }, [filtered]);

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
      spotlight != null && !liveEvent && !nextEvent && spotlight.status === "past";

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
    const [m1, d1] = first.key.split("/");
    const [m2, d2] = last.key.split("/");
    if (d1 && m1 && d2 && m2) {
      return `${d1}/${m1}–${d2}/${m2}`;
    }
    return `${first.dayNum}–${last.dayNum}`;
  }, [weekStrip]);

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

  const handleSelectSource = (nextSource: "forexfactory" | "fxempire") => {
    setSource(nextSource);
    saveCalendarFilterState({
      impacts: Array.from(impacts),
      currencies: Array.from(ccySelected),
      source: nextSource,
    });
  };

  const extraCurrencies = currencies.filter(
    (c) => !(CORE_CURRENCIES as readonly string[]).includes(c),
  );

  const spotlightTime = briefing.spotlight
    ? formatDualZoneDateTime(briefing.spotlight.at)
    : null;
  const spotlightSession = briefing.spotlight
    ? classifyCalendarEventSession(briefing.spotlight.at)
    : null;
  const spotlightMinsLeft =
    briefing.spotlight && clock != null
      ? Math.round((briefing.spotlight.ts - clock) / 60_000)
      : null;

  return (
    <div className="flex flex-col md:flex-1 md:min-h-0 md:h-full gap-1.5">
      {showHeader ? (
        <PageHeader
          title={t.calendar.title}
          description={t.calendar.description}
          actions={
            <>
              <ButtonGroup
                aria-label={t.calendar.title}
                className="max-w-full flex-wrap"
              >
                {scopes.map((s) => {
                  const active = scope === s.id;
                  return (
                    <Button
                      key={s.id}
                      variant="ghost"
                      size="xs"
                      aria-pressed={active}
                      onClick={() => setScope(s.id)}
                      className="h-7 px-2 text-[11px] font-semibold touch-manipulation sm:px-2.5"
                    >
                      {s.label}
                    </Button>
                  );
                })}
              </ButtonGroup>

              <ButtonGroup aria-label={t.common.refresh}>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={refetch}
                  disabled={loading}
                >
                  <RefreshCwIcon
                    className={cn("size-3.5", loading && "animate-spin")}
                    aria-hidden
                  />
                  <span className="hidden sm:inline">{t.common.refresh}</span>
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  render={
                    <Link
                      to="/chat"
                      search={{ q: `economic_calendar scope=${scope}` }}
                    />
                  }
                >
                  <MessageSquareIcon className="size-3.5" />
                  <span className="hidden sm:inline">{t.common.chat}</span>
                </Button>
              </ButtonGroup>
            </>
          }
        />
      ) : null}

      {error ? (
        <EmptyState
          title={t.calendar.error}
          description={localizeError(error, locale)}
        />
      ) : loading && !data ? (
        <DeskLoadingState
          pattern="loading"
          label={t.calendar.loading}
          className="min-h-56"
        />
      ) : data && clock != null ? (
        <section className="rounded-2xl border border-border bg-card overflow-hidden flex flex-col md:flex-1 md:min-h-0 min-h-[280px]">
          {/* FILTER DECK — clean wrap on narrow viewports */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-border/60 px-2.5 py-1.5 shrink-0">
            <div className="flex flex-wrap items-center gap-1.5">
              {/* Scope */}
              <ButtonGroup aria-label={t.calendar.window} className="shrink-0">
                {scopes.map((s) => {
                  const active = effectiveScope === s.id;
                  const disabledForOtherWeek =
                    weekOffset !== 0 && s.id !== "week";
                  return (
                    <Button
                      key={s.id}
                      variant="ghost"
                      size="xs"
                      aria-pressed={active}
                      disabled={disabledForOtherWeek}
                      onClick={() => {
                        setScope(s.id);
                        setSelectedDay("all");
                      }}
                      className="h-6 px-2 text-[11px] font-semibold"
                    >
                      {s.label}
                    </Button>
                  );
                })}
              </ButtonGroup>

              {/* Week Stepper */}
              <ButtonGroup aria-label={t.calendar.week} className="shrink-0">
                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => goWeekOffset(weekOffset - 1)}
                  disabled={weekOffset <= MIN_CALENDAR_WEEK_OFFSET || loading}
                  title={t.calendar.prevWeek}
                  aria-label={t.calendar.prevWeek}
                  className="size-6"
                >
                  <ChevronLeftIcon className="size-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="xs"
                  aria-pressed={weekOffset !== 0}
                  onClick={() => goWeekOffset(0)}
                  disabled={loading}
                  title={
                    weekOffset === 0
                      ? t.calendar.thisWeek
                      : `${t.calendar.backToThisWeek} (${weekRangeLabel})`
                  }
                  className="h-6 px-2 font-mono text-[11px] font-semibold tabular-nums"
                >
                  {weekOffset === 0
                    ? weekRangeLabel || t.calendar.thisWeek
                    : `${weekOffset > 0 ? `+${weekOffset}w` : `${weekOffset}w`} · ${weekRangeLabel}`}
                </Button>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => goWeekOffset(weekOffset + 1)}
                  disabled={weekOffset >= MAX_CALENDAR_WEEK_OFFSET || loading}
                  title={t.calendar.nextWeek}
                  aria-label={t.calendar.nextWeek}
                  className="size-6"
                >
                  <ChevronRightIcon className="size-3.5" />
                </Button>
              </ButtonGroup>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {/* Impact */}
              <ButtonGroup
                aria-label={t.calendar.impactFilter}
                className="shrink-0"
              >
                {(
                  [
                    { id: "low", label: t.calendar.impactLow, dot: "bg-info" },
                    {
                      id: "medium",
                      label: t.calendar.impactMed,
                      dot: "bg-warn",
                    },
                    { id: "high", label: t.calendar.impactHigh, dot: "bg-bear" },
                  ] as const
                ).map((opt) => {
                  const active = impacts.has(opt.id);
                  return (
                    <Button
                      key={opt.id}
                      variant="ghost"
                      size="xs"
                      aria-pressed={active}
                      onClick={() => toggleImpact(opt.id)}
                      className="h-6 gap-1 px-1.5 text-[11px] font-semibold"
                    >
                      <span
                        className={cn("size-1.5 rounded-full shrink-0", opt.dot)}
                      />
                      <span>{opt.label}</span>
                    </Button>
                  );
                })}
              </ButtonGroup>

              {/* Currencies */}
              <ButtonGroup
                aria-label={t.calendar.currencyFilter}
                className="shrink-0"
              >
                {CORE_CURRENCIES.map((c) => {
                  const active = ccySelected.has(c);
                  return (
                    <Button
                      key={c}
                      variant="ghost"
                      size="xs"
                      aria-pressed={active}
                      onClick={() => toggleCcy(c)}
                      className="h-6 px-1.5 font-mono text-[11px] font-semibold"
                    >
                      {c}
                    </Button>
                  );
                })}

                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="ghost"
                      size="xs"
                      aria-label={t.calendar.currencyFilter}
                      className="h-6 gap-0.5 px-1.5 font-mono text-[11px] font-semibold"
                    >
                      <PlusIcon className="size-3" />
                      <span>
                        {ccySelected.size}/{currencies.length}
                      </span>
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent align="end" className="w-64 p-3 space-y-2.5">
                    <div className="space-y-1.5">
                      <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {t.calendar.currencyFilter}
                      </span>
                      <div className="grid grid-cols-3 gap-1">
                        {extraCurrencies.map((c) => {
                          const active = ccySelected.has(c);
                          return (
                            <Button
                              key={c}
                              variant="outline"
                              size="sm"
                              onClick={() => toggleCcy(c)}
                              className={cn(
                                "h-auto rounded-md px-2 py-1 font-mono text-[11px] font-semibold",
                                active
                                  ? "border-primary/50 bg-primary/10 text-primary hover:not-disabled:bg-primary/15 hover:not-disabled:text-primary"
                                  : "border-border/50 bg-background text-muted-foreground hover:not-disabled:text-foreground",
                              )}
                            >
                              {c}
                            </Button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="border-t border-border/50 pt-2 space-y-1.5">
                      <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {t.calendar.sourceLabel}
                      </span>
                      <ButtonGroup
                        aria-label={t.calendar.sourceLabel}
                        className="w-full *:flex-1"
                      >
                        {(["forexfactory", "fxempire"] as const).map((src) => (
                          <Button
                            key={src}
                            variant="ghost"
                            size="xs"
                            aria-pressed={source === src}
                            onClick={() => handleSelectSource(src)}
                            className="h-7 px-2 text-[11px] font-semibold"
                          >
                            {src === "forexfactory" ? "Forex Factory" : "FXEmpire"}
                          </Button>
                        ))}
                      </ButtonGroup>
                    </div>
                  </PopoverContent>
                </Popover>
              </ButtonGroup>

              {/* Session Filter */}
              <ButtonGroup
                aria-label={t.calendar.sessionFilter}
                className="shrink-0"
              >
                {(
                  [
                    { id: "all", label: t.calendar.sessionAll },
                    { id: "asia", label: t.calendar.sessionAsia },
                    { id: "london", label: "LDN" },
                    { id: "ny", label: "NY" },
                  ] as const
                ).map((opt) => {
                  const active = sessionFilter === opt.id;
                  return (
                    <Button
                      key={opt.id}
                      variant="ghost"
                      size="xs"
                      aria-pressed={active}
                      onClick={() => setSessionFilter(opt.id)}
                      className="h-6 px-1.5 text-[11px] font-semibold"
                    >
                      {opt.label}
                    </Button>
                  );
                })}
              </ButtonGroup>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setWeekDialogOpen(true)}
                className="h-6 px-2 text-[11px] font-semibold shrink-0"
              >
                <CalendarDaysIcon className="size-3" />
                <span className="hidden sm:inline">
                  {isVi ? "Mật độ" : "Density"}
                </span>
              </Button>
            </div>
          </div>

          {/* 7-DAY VOLATILITY RHYTHM STRIP */}
          <div className="border-b border-border/60 bg-muted/15 px-2.5 py-1.5 shrink-0">
            <div className="flex items-stretch gap-1 overflow-x-auto scrollbar-none md:grid md:grid-cols-7 md:gap-1.5">
              {weekStrip.map((d) => {
                const active = selectedDay === d.key;
                const barWidthPct =
                  d.total > 0
                    ? Math.max(18, Math.round((d.total / maxDayTotal) * 100))
                    : 10;
                return (
                  <button
                    key={d.key}
                    type="button"
                    onClick={() => {
                      if (scope !== "week") {
                        setScope("week");
                        setSelectedDay(d.key);
                        return;
                      }
                      setSelectedDay((curr) => (curr === d.key ? "all" : d.key));
                    }}
                    className={cn(
                      "flex flex-col justify-between gap-1 rounded-lg border px-2 py-1 text-left transition-colors min-w-[78px] md:min-w-0",
                      active
                        ? "border-primary/65 bg-primary/12 text-foreground"
                        : d.isToday
                          ? "border-primary/35 bg-background text-foreground hover:border-primary/50"
                          : "border-border/50 bg-background/70 text-muted-foreground hover:text-foreground hover:border-border",
                    )}
                  >
                    <div className="flex items-center justify-between gap-1 w-full font-mono text-[10.5px] tabular-nums">
                      <span className="font-semibold">
                        {d.short} {d.dayNum}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        {d.total > 0 ? (
                          <RollingNumber
                            value={d.total}
                            className="font-semibold text-foreground"
                          />
                        ) : (
                          <span>0</span>
                        )}
                        {d.high > 0 ? (
                          <span className="rounded bg-bear/15 px-1 py-0 text-[9.5px] font-bold text-bear">
                            {d.high}!
                          </span>
                        ) : null}
                      </span>
                    </div>
                    <div className="h-1 w-full rounded-full bg-border/35 overflow-hidden">
                      <div
                        className={cn(
                          "h-full rounded-full transition-[width]",
                          d.high > 0
                            ? "bg-bear"
                            : d.total > 0
                              ? "bg-primary/70"
                              : "bg-muted-foreground/20",
                        )}
                        style={{ width: `${barWidthPct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            <Dialog open={weekDialogOpen} onOpenChange={setWeekDialogOpen}>
              <Dialog.Content variant="inset" className="sm:max-w-2xl">
                <Dialog.Header
                  title={isVi ? "Mật độ tin trong tuần" : "Weekly event density"}
                />
                <Dialog.Body>
                  {impactHeatmap.length >= 2 ? (
                    <HeatmapChart
                      data={impactHeatmap}
                      rows={1}
                      layout="fill"
                      gap={6}
                      cornerRadius={6}
                      color="var(--warn)"
                      label={
                        isVi ? "Mật độ tin tức theo ngày" : "News density by day"
                      }
                      formatCellLabel={(cell) =>
                        cell.date
                          ? `${cell.date.toLocaleDateString(isVi ? "vi-VN" : "en-US")}: ${cell.count}`
                          : null
                      }
                    >
                      <HeatmapChart.Cells />
                      <HeatmapChart.XAxis
                        labels={impactHeatmap.map((column) => {
                          const date = column.bins[0]?.date;
                          if (!date) return "";
                          const names = isVi
                            ? ["CN", "T2", "T3", "T4", "T5", "T6", "T7"]
                            : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
                          return names[date.getDay()] ?? "";
                        })}
                      />
                      <HeatmapChart.Tooltip
                        formatLabel={(cell) =>
                          cell.date
                            ? `${cell.date.toLocaleDateString(isVi ? "vi-VN" : "en-US")}: ${cell.count}`
                            : ""
                        }
                      />
                    </HeatmapChart>
                  ) : (
                    <p className="text-[13px] text-muted-foreground py-2">
                      {isVi
                        ? "Chọn phạm vi Tuần để xem biểu đồ mật độ 7 ngày."
                        : "Switch scope to Week to view the 7-day density heatmap."}
                    </p>
                  )}
                </Dialog.Body>
              </Dialog.Content>
            </Dialog>
          </div>

          {/* ASYMMETRIC SPLIT: Left Catalyst Briefing Column + Right Event Ledger */}
          <div className="grid grid-cols-1 lg:grid-cols-[312px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)] md:flex-1 md:min-h-0 lg:divide-x lg:divide-border/60">
            {/* LEFT BRIEFING RAIL */}
            <aside className="flex flex-col gap-2.5 p-2.5 sm:p-3 bg-background/40 border-b border-border/60 lg:border-b-0 lg:overflow-y-auto scrollbar-thin">
              {/* 1. Next Catalyst Spotlight */}
              <div className="rounded-xl border border-border/70 bg-card/80 p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {briefing.isSpotlightPast
                      ? isVi
                        ? "Tin công bố gần nhất"
                        : "Latest Release"
                      : briefing.spotlight?.status === "live"
                        ? isVi
                          ? "Đang ra tin"
                          : "Live Catalyst"
                        : isVi
                          ? "Tâm điểm kế tiếp"
                          : "Next Catalyst"}
                  </span>
                  {briefing.spotlight ? (
                    <span
                      className={cn(
                        "rounded px-1.5 py-0 font-mono text-[10px] font-bold uppercase",
                        briefing.spotlight.impact === "high"
                          ? "bg-bear/15 text-bear"
                          : briefing.spotlight.impact === "medium"
                            ? "bg-warn/15 text-warn"
                            : "bg-info/15 text-info",
                      )}
                    >
                      {briefing.spotlight.currency} · {briefing.spotlight.impact}
                    </span>
                  ) : null}
                </div>

                {briefing.spotlight ? (
                  <>
                    <div className="space-y-1">
                      <h3 className="text-[13px] font-bold leading-snug text-foreground">
                        {briefing.spotlight.title}
                      </h3>
                      <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[11px] tabular-nums">
                        {spotlightTime?.sharedDate ? (
                          <span className="inline-flex flex-wrap items-center gap-1.5">
                            <span className="text-muted-foreground">{spotlightTime.sharedDate}</span>
                            <span className="text-muted-foreground/45">·</span>
                            <span className="text-primary font-semibold">
                              {spotlightTime.utc7Time} {LABEL_UTC7}
                            </span>
                            <span className="text-muted-foreground/45">·</span>
                            <span className="text-muted-foreground font-normal">
                              {spotlightTime.utcTime} {LABEL_UTC}
                            </span>
                          </span>
                        ) : spotlightTime ? (
                          <span className="inline-flex flex-wrap items-center gap-1.5">
                            <span className="text-primary font-semibold">
                              {spotlightTime.utc7Date} · {spotlightTime.utc7Time} {LABEL_UTC7}
                            </span>
                            <span className="text-muted-foreground/45">·</span>
                            <span className="text-muted-foreground font-normal">
                              {spotlightTime.utcDate} · {spotlightTime.utcTime} {LABEL_UTC}
                            </span>
                          </span>
                        ) : null}
                        {spotlightMinsLeft != null && spotlightMinsLeft > 0 ? (
                          <DurationFlow
                            totalMinutes={spotlightMinsLeft}
                            locale={isVi ? "vi" : "en"}
                            prefix={isVi ? "còn " : "in "}
                            className="text-primary font-semibold"
                          />
                        ) : null}
                      </div>
                      {spotlightSession?.killzone ? (
                        <span className="inline-block rounded border border-info/30 bg-info/10 px-1.5 py-0 font-mono text-[10px] font-semibold text-info">
                          {spotlightSession.killzone}
                        </span>
                      ) : null}
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-border/50 bg-background/60 p-2 font-mono tabular-nums">
                      <div>
                        <span className="block text-[9.5px] uppercase text-muted-foreground">
                          {t.calendar.previous}
                        </span>
                        <span className="text-xs font-semibold text-muted-foreground">
                          {cellVal(briefing.spotlight.previous)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[9.5px] uppercase text-muted-foreground">
                          {t.calendar.forecast}
                        </span>
                        <span className="text-xs font-semibold text-foreground">
                          {cellVal(briefing.spotlight.forecast)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[9.5px] uppercase text-muted-foreground">
                          {t.calendar.actual}
                        </span>
                        <span className="text-xs font-bold text-primary">
                          {cellVal(briefing.spotlight.actual)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      {briefing.nextHigh ? (
                        <span className="font-mono text-[10.5px] text-bear leading-snug">
                          Tier-1: {briefing.nextHigh.currency}{" "}
                          {briefing.nextHigh.title}
                        </span>
                      ) : (
                        <span className="text-[10.5px] text-muted-foreground">
                          {spotlightSession?.sessions.join(" · ") || ""}
                        </span>
                      )}
                      <Link
                        to="/chat"
                        search={{
                          q: `/plan-news ${briefing.spotlight.currency} ${briefing.spotlight.title}`,
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-primary/45 bg-primary/10 px-2 py-1 text-[11px] font-semibold text-primary hover:bg-primary/15 shrink-0"
                      >
                        <MessageSquareIcon className="size-3" />
                        <span>{isVi ? "Lập kế hoạch AI" : "Plan AI"}</span>
                      </Link>
                    </div>
                  </>
                ) : (
                  <p className="text-[11.5px] text-muted-foreground">
                    {t.calendar.noMatchFilter}
                  </p>
                )}
              </div>

              {/* 2. Week Macro Pulse + Currency Exposure */}
              <div className="rounded-xl border border-border/70 bg-card/80 p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2 font-mono text-[10.5px]">
                  <span className="font-semibold uppercase tracking-wider text-muted-foreground">
                    {isVi ? "Phân bổ tác động" : "Impact Breakdown"}
                  </span>
                  <span className="tabular-nums text-foreground font-semibold">
                    {briefing.pastCount}/{briefing.total}{" "}
                    <span className="text-muted-foreground font-normal">
                      {isVi ? "đã ra" : "released"}
                    </span>
                  </span>
                </div>

                {/* Segmented impact bar */}
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted/40">
                  {briefing.highCount > 0 ? (
                    <div
                      className="bg-bear h-full"
                      style={{
                        width: `${(briefing.highCount / Math.max(1, briefing.total)) * 100}%`,
                      }}
                    />
                  ) : null}
                  {briefing.medCount > 0 ? (
                    <div
                      className="bg-warn h-full"
                      style={{
                        width: `${(briefing.medCount / Math.max(1, briefing.total)) * 100}%`,
                      }}
                    />
                  ) : null}
                  {briefing.lowCount > 0 ? (
                    <div
                      className="bg-info h-full"
                      style={{
                        width: `${(briefing.lowCount / Math.max(1, briefing.total)) * 100}%`,
                      }}
                    />
                  ) : null}
                </div>

                <div className="flex items-center justify-between font-mono text-[10.5px] tabular-nums text-muted-foreground">
                  <span className="text-bear font-semibold">
                    High: <RollingNumber value={briefing.highCount} />
                  </span>
                  <span className="text-warn font-semibold">
                    Med: <RollingNumber value={briefing.medCount} />
                  </span>
                  <span className="text-info font-semibold">
                    Low: <RollingNumber value={briefing.lowCount} />
                  </span>
                </div>

                {briefing.topCurrencies.length > 0 ? (
                  <div className="border-t border-border/50 pt-2 grid grid-cols-2 gap-1.5">
                    {briefing.topCurrencies.map(([ccy, count]) => (
                      <div
                        key={ccy}
                        className="flex items-center justify-between gap-2 rounded-md border border-border/40 bg-background/50 px-2 py-1 font-mono text-[11px] tabular-nums"
                      >
                        <span className="font-bold text-foreground">{ccy}</span>
                        <span className="text-muted-foreground">{count}</span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>

              {/* 3. Biggest Surprises */}
              <div className="rounded-xl border border-border/70 bg-card/80 p-2.5 space-y-1.5">
                <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {isVi ? "Chênh lệch thực tế lớn nhất" : "Biggest Surprises"}
                </span>
                {briefing.topSurprises.length > 0 ? (
                  <div className="divide-y divide-border/40">
                    {briefing.topSurprises.map((s, idx) => (
                      <div
                        key={`${s.currency}-${s.title}-${idx}`}
                        className="flex items-center justify-between gap-2 py-1 first:pt-0 last:pb-0 text-[11px]"
                      >
                        <div className="min-w-0 flex items-center gap-1.5">
                          <span className="rounded bg-muted px-1 py-0 font-mono text-[10px] font-bold text-foreground shrink-0">
                            {s.currency}
                          </span>
                          <span className="truncate text-foreground/90">
                            {s.title}
                          </span>
                        </div>
                        <span
                          className={cn(
                            "font-mono font-bold tabular-nums shrink-0",
                            s.direction === "beat" ? "text-bull" : "text-bear",
                          )}
                        >
                          {s.formattedDelta}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-muted-foreground">
                    {isVi
                      ? "Chưa có số liệu thực tế công bố trong bộ lọc này."
                      : "No actual prints released yet in this selection."}
                  </p>
                )}
              </div>
            </aside>

            {/* RIGHT STAGE: Event Ledger */}
            <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <CalendarTimeline
                events={displayEvents}
                nowMs={clock}
                selectedDay={selectedDay}
                onSelectDay={setSelectedDay}
                collapsePastGroups={weekOffset === 0}
                emptyLabel={
                  enriched.length === 0
                    ? t.calendar.noEvents
                    : t.calendar.noMatchFilter
                }
              />
            </div>
          </div>

          {/* Consolidated Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/50 bg-muted/10 px-3 py-1 text-[11px] shrink-0">
            <span className="inline-flex items-baseline gap-1.5 font-mono tabular-nums text-muted-foreground">
              <RollingNumber value={displayEvents.length} />
              <span>{isVi ? "sự kiện" : "events"}</span>
              {briefing.highCount > 0 ? (
                <>
                  <span>·</span>
                  <RollingNumber
                    value={briefing.highCount}
                    className="text-bear font-semibold"
                  />
                  <span className="text-bear">Tier-1</span>
                </>
              ) : null}
            </span>

            <span className="ml-auto text-muted-foreground/80 truncate">
              {data.source === "forexfactory"
                ? t.calendar.sourceFfScrapling
                : data.source === "forexfactory-weekly"
                  ? t.calendar.sourceFfNoActual
                  : t.calendar.sourceFx}
              {data.stale ? (
                <span className="ml-1 text-warn">· {t.calendar.stale}</span>
              ) : null}
            </span>
          </div>
        </section>
      ) : data ? (
        <DeskLoadingState
          pattern="loading"
          label={t.calendar.loading}
          className="min-h-56"
        />
      ) : null}
    </div>
  );
}
