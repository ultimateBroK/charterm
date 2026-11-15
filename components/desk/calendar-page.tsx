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
import { NumberFlow } from "@/components/ui/number-flow";
import { Button } from "@/components/panelui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { formatInZone, TZ_UTC7 } from "@/lib/time/display";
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
import { DeskCard } from "./desk-card";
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
export function CalendarPage({
  showHeader = false,
  refreshKey,
}: {
  showHeader?: boolean;
  refreshKey?: number;
} = {}) {
  const { t, locale } = useI18n();
  const [scope, setScope] = useState<DeskCalendarScope>("week");
  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [source, setSource] = useState<"forexfactory" | "fxempire">(() => {
    return loadCalendarFilterState().source ?? "forexfactory";
  });
  // Default: Med + High (synced with storage)
  const [impacts, setImpacts] = useState<ImpactFilter>(() => {
    return new Set(loadCalendarFilterState().impacts);
  });
  // Default: USD · EUR · GBP · JPY (synced with storage)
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

  // Gate on nowMs so status (past/live/next) never SSRs with epoch-0 clock
  const clock = nowMs;
  const enriched = useMemo(
    () =>
      data && clock != null ? enrichEvents(data.events, clock) : [],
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

  // One column per day, one row. A Monday-week column would be a single
  // vertical strip, and `fill` would stretch that strip to the card width.
  // Padding out to Monday–Sunday keeps a short week at seven cells. Today
  // (one active day) stays hidden.
  const impactHeatmap = useMemo(() => {
    const counts = new Map<string, number>();
    let first = Infinity;
    let last = -Infinity;
    for (const event of filtered) {
      const date = new Date(event.at);
      const time = date.getTime();
      if (Number.isNaN(time)) continue;
      const weight =
        event.impact === "high" ? 3 : event.impact === "medium" || event.impact === "holiday" ? 2 : 1;
      const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
      counts.set(key, (counts.get(key) ?? 0) + weight);
      if (time < first) first = time;
      if (time > last) last = time;
    }
    if (counts.size < 2) return [];

    const startDay = new Date(new Date(first).getFullYear(), new Date(first).getMonth(), new Date(first).getDate());
    const endDay = new Date(new Date(last).getFullYear(), new Date(last).getMonth(), new Date(last).getDate());
    const start = new Date(startDay.getFullYear(), startDay.getMonth(), startDay.getDate() - ((startDay.getDay() + 6) % 7));
    const end = new Date(endDay.getFullYear(), endDay.getMonth(), endDay.getDate() + (6 - ((endDay.getDay() + 6) % 7)));
    const columns: { bin: number; bins: { bin: number; count: number; date: Date }[] }[] = [];
    for (let cursor = start; cursor.getTime() <= end.getTime(); ) {
      const date = cursor;
      columns.push({
        bin: columns.length,
        bins: [{
          bin: 0,
          count: counts.get(`${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`) ?? 0,
          date,
        }],
      });
      cursor = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
    }
    return columns;
  }, [filtered]);

  // Next/markers recompute on filtered set so list + hero stay aligned
  const displayEvents = useMemo(() => {
    if (clock == null || filtered.length === 0) return filtered;
    return enrichEvents(
      filtered.map(({ title, currency, at, impact: imp, forecast, previous, actual }) => ({
        title,
        currency,
        at,
        impact: imp,
        forecast,
        previous,
        actual,
      })),
      clock,
    );
  }, [filtered, clock]);
  const topSurprise = useMemo(() => {
    let best: {
      title: string;
      currency: string;
      formattedDelta: string;
      direction: "beat" | "miss" | "inline";
      absDelta: number;
    } | null = null;
    for (const ev of displayEvents) {
      const res = computeNewsSurprise(ev.actual, ev.forecast);
      if (!res || res.delta === 0) continue;
      const abs = Math.abs(res.delta);
      if (!best || abs > best.absDelta) {
        best = {
          title: ev.title,
          currency: ev.currency,
          formattedDelta: res.formattedDelta,
          direction: res.direction,
          absDelta: abs,
        };
      }
    }
    return best;
  }, [displayEvents]);

  const weekWindow = useMemo(
    () => (clock != null ? resolveCalendarWeekWindow(weekOffset, new Date(clock)) : null),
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
  const highDisplayCount = useMemo(
    () => displayEvents.filter((e) => e.impact === "high").length,
    [displayEvents],
  );
  const isVi = locale === "vi";
  return (
    <div className="flex flex-col lg:flex-1 lg:min-h-0 lg:h-full gap-2">
      {showHeader ? (
        <PageHeader
        title={t.calendar.title}
        description={t.calendar.description}
        actions={
          <>
            <div
              className="flex max-w-full flex-wrap rounded-lg border border-border bg-card p-0.5"
              role="group"
              aria-label={t.calendar.title}
            >
              {scopes.map((s) => {
                const active = scope === s.id;
                return (
                  <Button
                    key={s.id}
                    variant="ghost"
                    size="sm"
                    onClick={() => setScope(s.id)}
                    className={cn(
                      "h-auto rounded-md px-2 py-1.5 text-[11px] font-semibold touch-manipulation sm:px-2.5",
                      active
                        ? s.id === "upcoming_high"
                          ? "bg-bear/15 text-bear shadow-sm hover:not-disabled:bg-bear/20 hover:not-disabled:text-bear"
                          : "bg-primary-soft text-primary shadow-sm hover:not-disabled:bg-primary-soft hover:not-disabled:text-primary"
                        : "text-muted-foreground hover:not-disabled:text-foreground/80",
                    )}
                  >
                    {s.label}
                  </Button>
                );
              })}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={refetch}
              disabled={loading}
              className="h-8 border-border/60"
            >
              <RefreshCwIcon
                className={cn("size-3.5", loading && "animate-spin")}
                aria-hidden
              />
              <span className="hidden sm:inline">{t.common.refresh}</span>
            </Button>
            <Button
              size="sm"
              variant="secondary"
              className="h-8 bg-primary-soft text-primary hover:bg-primary/25"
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
          </>
        }
        />
      ) : null}

      {error ? (
        <EmptyState title={t.calendar.error} description={localizeError(error, locale)} />
      ) : loading && !data ? (
        <DeskLoadingState
          pattern="loading"
          label={t.calendar.loading}
          className="min-h-56"
        />
      ) : data && clock != null ? (
      <>
        <DeskCard
          flush
          className="lg:flex-1 lg:min-h-0 min-h-[320px]"
          bodyClassName="flex flex-col lg:flex-1 lg:min-h-0 p-0 sm:p-0"
        >
          {/* SINGLE FILTER ROW */}
          <div className="flex flex-wrap items-center gap-2 border-b border-border/60 px-3 py-2 shrink-0">
            {/* Scope */}
            <div
              className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5 shrink-0"
              role="group"
              aria-label={t.calendar.window}
            >
              {scopes.map((s) => {
                const active = effectiveScope === s.id;
                const disabledForOtherWeek = weekOffset !== 0 && s.id !== "week";
                return (
                  <Button
                    key={s.id}
                    variant="ghost"
                    size="sm"
                    disabled={disabledForOtherWeek}
                    onClick={() => {
                      setScope(s.id);
                      setSelectedDay("all");
                    }}
                    className={cn(
                      "h-auto rounded-md px-2 py-0.5 text-[11px] font-semibold",
                      active
                        ? "bg-card text-primary border border-primary/40 hover:not-disabled:bg-card hover:not-disabled:text-primary"
                        : "border border-transparent text-muted-foreground hover:not-disabled:text-foreground",
                    )}
                  >
                    {s.label}
                  </Button>
                );
              })}
            </div>

            {/* Week Stepper (Past / Current / Future Weeks) */}
            <div
              className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-0.5 shrink-0"
              role="group"
              aria-label={t.calendar.week}
            >
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => goWeekOffset(weekOffset - 1)}
                disabled={weekOffset <= MIN_CALENDAR_WEEK_OFFSET || loading}
                title={t.calendar.prevWeek}
                aria-label={t.calendar.prevWeek}
                className="size-6 rounded-md text-muted-foreground hover:not-disabled:text-foreground"
              >
                <ChevronLeftIcon className="size-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => goWeekOffset(0)}
                disabled={loading}
                title={
                  weekOffset === 0
                    ? t.calendar.thisWeek
                    : `${t.calendar.backToThisWeek} (${weekRangeLabel})`
                }
                className={cn(
                  "h-6 rounded-md px-2 font-mono text-[11px] font-semibold tabular-nums",
                  weekOffset === 0
                    ? "text-foreground"
                    : "bg-primary/15 text-primary hover:not-disabled:bg-primary/20",
                )}
              >
                {weekOffset === 0
                  ? `${t.calendar.thisWeek}${weekRangeLabel ? ` · ${weekRangeLabel}` : ""}`
                  : `${weekOffset > 0 ? `+${weekOffset}w` : `${weekOffset}w`} · ${weekRangeLabel}`}
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => goWeekOffset(weekOffset + 1)}
                disabled={weekOffset >= MAX_CALENDAR_WEEK_OFFSET || loading}
                title={t.calendar.nextWeek}
                aria-label={t.calendar.nextWeek}
                className="size-6 rounded-md text-muted-foreground hover:not-disabled:text-foreground"
              >
                <ChevronRightIcon className="size-3.5" />
              </Button>
            </div>

            <span className="hidden sm:inline-block h-4 w-px bg-border/70" />

            {/* Impact */}
            <div
              className="inline-flex items-center gap-1 shrink-0"
              role="group"
              aria-label={t.calendar.impactFilter}
            >
              {(
                [
                  { id: "low", label: t.calendar.impactLow, dot: "bg-info", activeCls: "border-info/50 bg-info/10 text-info" },
                  { id: "medium", label: t.calendar.impactMed, dot: "bg-warn", activeCls: "border-warn/50 bg-warn/10 text-warn" },
                  { id: "high", label: t.calendar.impactHigh, dot: "bg-bear", activeCls: "border-bear/50 bg-bear/10 text-bear" },
                ] as const
              ).map((opt) => {
                const active = impacts.has(opt.id);
                return (
                  <Button
                    key={opt.id}
                    variant="outline"
                    size="sm"
                    aria-pressed={active}
                    onClick={() => toggleImpact(opt.id)}
                    className={cn(
                      "h-auto gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold",
                      active
                        ? opt.activeCls
                        : "border-border/50 bg-background text-muted-foreground hover:not-disabled:text-foreground",
                    )}
                  >
                    <span className={cn("size-1.5 rounded-full shrink-0", opt.dot)} />
                    <span>{opt.label}</span>
                  </Button>
                );
              })}
            </div>

            <span className="hidden sm:inline-block h-4 w-px bg-border/70" />

            {/* Currencies (4 core inline + popover for remaining + feed source) */}
            <div className="inline-flex items-center gap-1 shrink-0">
              {CORE_CURRENCIES.map((c) => {
                const active = ccySelected.has(c);
                return (
                  <Button
                    key={c}
                    variant="outline"
                    size="sm"
                    aria-pressed={active}
                    onClick={() => toggleCcy(c)}
                    className={cn(
                      "h-auto rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold",
                      active
                        ? "border-primary/50 bg-primary/10 text-primary hover:not-disabled:bg-primary/15 hover:not-disabled:text-primary"
                        : "border-border/50 bg-background text-muted-foreground hover:not-disabled:text-foreground",
                    )}
                  >
                    {c}
                  </Button>
                );
              })}

              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={t.calendar.currencyFilter}
                    className="h-auto gap-0.5 rounded-md border-border/60 bg-background px-1.5 py-0.5 font-mono text-[11px] font-semibold text-muted-foreground hover:not-disabled:text-foreground"
                  >
                    <PlusIcon className="size-3" />
                    <span>
                      {ccySelected.size}/{currencies.length}
                    </span>
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-64 p-3 space-y-2.5">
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
                    <div className="grid grid-cols-2 gap-1">
                      {(["forexfactory", "fxempire"] as const).map((src) => (
                        <Button
                          key={src}
                          variant="outline"
                          size="sm"
                          onClick={() => handleSelectSource(src)}
                          className={cn(
                            "h-auto rounded-md px-2 py-1 text-[11px] font-semibold",
                            source === src
                              ? "border-primary/50 bg-primary/10 text-primary hover:not-disabled:bg-primary/15 hover:not-disabled:text-primary"
                              : "border-border/50 bg-background text-muted-foreground hover:not-disabled:text-foreground",
                          )}
                        >
                          {src === "forexfactory" ? "Forex Factory" : "FXEmpire"}
                        </Button>
                      ))}
                    </div>
                  </div>
                </PopoverContent>
              </Popover>
            </div>

            <span className="hidden lg:inline-block h-4 w-px bg-border/70" />

            {/* Session Filter */}
            <div
              className="inline-flex items-center gap-1 shrink-0"
              role="group"
              aria-label={t.calendar.sessionFilter}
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
                    variant="outline"
                    size="sm"
                    aria-pressed={active}
                    onClick={() => setSessionFilter(opt.id)}
                    className={cn(
                      "h-auto rounded-md px-2 py-0.5 text-[11px] font-semibold",
                      active
                        ? "border-primary/50 bg-primary/10 text-primary hover:not-disabled:bg-primary/15 hover:not-disabled:text-primary"
                        : "border-border/50 bg-background text-muted-foreground hover:not-disabled:text-foreground",
                    )}
                  >
                    {opt.label}
                  </Button>
                );
              })}
            </div>

            <div className="ml-auto flex items-center gap-2 shrink-0">
              <span className="hidden xl:inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-muted-foreground">
                <span className="inline-flex items-baseline gap-1">
                  <NumberFlow value={displayEvents.length} className="[font-family:inherit]" />
                  <span>{isVi ? "tin" : "events"}</span>
                </span>
                {highDisplayCount > 0 ? (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-baseline gap-1 text-bear font-semibold">
                      <NumberFlow value={highDisplayCount} className="[font-family:inherit]" />
                      <span>high</span>
                    </span>
                  </>
                ) : null}
              </span>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setWeekDialogOpen(true)}
                className="h-7 px-2.5 text-[11px] font-semibold"
              >
                <CalendarDaysIcon className="size-3.5" />
                <span>{t.calendar.week}</span>
              </Button>
            </div>
          </div>

          {/* 7-DAY WEEK STRIP */}
          <div className="border-b border-border/60 bg-muted/10 px-3 py-1.5 shrink-0">
            <div className="flex items-center gap-1 overflow-x-auto scrollbar-none md:grid md:grid-cols-7 md:gap-1.5">
              {weekStrip.map((d) => {
                const active = selectedDay === d.key;
                return (
                  <Button
                    key={d.key}
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (scope !== "week") {
                        setScope("week");
                        setSelectedDay(d.key);
                        return;
                      }
                      setSelectedDay((curr) => (curr === d.key ? "all" : d.key));
                    }}
                    className={cn(
                      "h-auto gap-1.5 rounded-md px-2 py-1 font-mono text-[11px] tabular-nums",
                      active
                        ? "border-primary/60 bg-primary/10 text-primary font-semibold hover:not-disabled:bg-primary/15 hover:not-disabled:text-primary"
                        : d.isToday
                          ? "border-primary/35 bg-background text-foreground font-semibold"
                          : "border-border/50 bg-background text-muted-foreground hover:not-disabled:text-foreground",
                    )}
                  >
                    <span>
                      {d.short} {d.dayNum}
                    </span>
                    <span className="text-muted-foreground inline-flex items-baseline">
                      ·{d.total > 0 ? <NumberFlow value={d.total} className="[font-family:inherit]" /> : "–"}
                    </span>
                    {d.high > 0 ? (
                      <span className="size-1.5 rounded-full bg-bear shrink-0" />
                    ) : null}
                  </Button>
                );
              })}
            </div>

            <Dialog open={weekDialogOpen} onOpenChange={setWeekDialogOpen}>
              <DialogContent className="w-[95vw] max-w-2xl sm:max-w-2xl">
                <DialogHeader>
                  <DialogTitle className="text-[13px] font-semibold">
                    {isVi ? "Mật độ tin trong tuần" : "Weekly event density"}
                  </DialogTitle>
                </DialogHeader>
                {impactHeatmap.length >= 2 ? (
                  <HeatmapChart
                    data={impactHeatmap}
                    rows={1}
                    layout="fill"
                    gap={6}
                    cornerRadius={6}
                    color="var(--warn)"
                    label={isVi ? "Mật độ tin tức theo ngày" : "News density by day"}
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
                  <p className="text-[13px] text-muted-foreground py-4">
                    {isVi
                      ? "Chọn phạm vi Tuần để xem biểu đồ mật độ 7 ngày."
                      : "Switch scope to Week to view the 7-day density heatmap."}
                  </p>
                )}
              </DialogContent>
            </Dialog>
          </div>

          {/* HERO: Full-Width 6-Column Event Table */}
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

          {/* Consolidated Card Footer: Top Surprise + Data Source */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/50 bg-muted/10 px-3 py-1.5 text-[11px] shrink-0">
            {topSurprise ? (
              <span className="inline-flex items-center gap-1.5 text-muted-foreground min-w-0">
                <span className="uppercase tracking-wider font-semibold shrink-0">
                  {isVi ? "Chênh lớn nhất" : "Top surprise"}:
                </span>
                <span className="font-mono font-semibold text-foreground shrink-0">
                  {topSurprise.currency}
                </span>
                <span className="max-w-[180px] sm:max-w-[260px] truncate text-foreground/90">
                  {topSurprise.title}
                </span>
                <span
                  className={cn(
                    "font-mono font-bold tabular-nums shrink-0",
                    topSurprise.direction === "beat" ? "text-bull" : "text-bear",
                  )}
                >
                  {topSurprise.formattedDelta}
                </span>
              </span>
            ) : (
              <span className="inline-flex items-baseline gap-1 font-mono tabular-nums text-muted-foreground">
                <NumberFlow value={displayEvents.length} className="[font-family:inherit]" />
                <span>{isVi ? "tin" : "events"}</span>
                {highDisplayCount > 0 ? (
                  <>
                    <span>·</span>
                    <NumberFlow value={highDisplayCount} className="[font-family:inherit]" />
                    <span>high</span>
                  </>
                ) : null}
              </span>
            )}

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
        </DeskCard>
      </>
      ) : data ? (
        <DeskLoadingState
          pattern="loading"
          label={t.calendar.loading}
          className="min-h-40"
        />
      ) : null}
    </div>
  );
}
