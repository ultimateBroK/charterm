"use client";

import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { MessageSquareIcon, RefreshCwIcon } from "lucide-react";

import { DeskLoadingState } from "@/components/ui/dot-matrix-loader";
import { Button } from "@/components/ui/button";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskCalendarResponse } from "@/lib/desk";
import type { DeskCalendarScope } from "@/lib/desk/calendar";
import { localizeError, useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import {
  CalendarFilterBar,
  CalendarHero,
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
import { HeatmapChart } from "@/components/panelui/heatmap-chart";

export function CalendarPage({
  showHeader = false,
  refreshKey,
}: {
  showHeader?: boolean;
  refreshKey?: number;
} = {}) {
  const { t, locale } = useI18n();
  const [scope, setScope] = useState<DeskCalendarScope>("week");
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
  const [nowMs, setNowMs] = useState<number | null>(null);

  const { data, error, loading, refetch } = useDeskFetch<DeskCalendarResponse>(
    `/api/desk/calendar?scope=${scope}&source=${source}&limit=120`,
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
  const filtered = useMemo(
    () => filterEvents(enriched, impacts, ccySelected),
    [enriched, impacts, ccySelected],
  );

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
  const isHighOnly = impacts.size === 1 && impacts.has("high");
  const handleFilterHighOnly = () => {
    if (isHighOnly) {
      const next = new Set<ImpactLevel>(["medium", "high"]);
      setImpacts(next);
      saveCalendarFilterState({
        impacts: Array.from(next),
        currencies: Array.from(ccySelected),
        source,
      });
    } else {
      const next = new Set<ImpactLevel>(["high"]);
      setImpacts(next);
      saveCalendarFilterState({
        impacts: Array.from(next),
        currencies: Array.from(ccySelected),
        source,
      });
    }
  };

  return (
    <div className="flex flex-col lg:flex-1 lg:min-h-0 lg:h-full gap-2">
      {showHeader ? (
        <PageHeader
        title={t.calendar.title}
        description={t.calendar.description}
        actions={
          <>
            <div
              className="glass-chip flex max-w-full flex-wrap rounded-lg p-0.5"
              role="group"
              aria-label={t.calendar.title}
            >
              {scopes.map((s) => {
                const active = scope === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setScope(s.id)}
                    className={cn(
                      "rounded-md px-2 py-1.5 text-[11px] font-semibold touch-manipulation transition-colors sm:px-2.5",
                      active
                        ? s.id === "upcoming_high"
                          ? "bg-bear/15 text-bear shadow-sm"
                          : "bg-primary-soft text-primary shadow-sm"
                        : "text-muted-foreground hover:text-foreground/80",
                    )}
                  >
                    {s.label}
                  </button>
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
              asChild
              size="sm"
              variant="secondary"
              className="h-8 bg-primary-soft text-primary hover:bg-primary/25"
            >
              <Link
                to="/chat"
                search={{ q: `economic_calendar scope=${scope}` }}
              >
                <MessageSquareIcon className="size-3.5" />
                <span className="hidden sm:inline">{t.common.chat}</span>
              </Link>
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
          <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-[310px_minmax(0,1fr)] xl:grid-cols-[336px_minmax(0,1fr)] lg:flex-1 lg:min-h-0">
            {/* LEFT COMMAND RAIL: Spotlight + Hazard + Controls + Weekly Density */}
            <aside className="flex flex-col gap-2.5 lg:min-h-0 lg:overflow-y-auto scrollbar-none">
              <CalendarHero
                events={displayEvents}
                nowMs={clock}
                highImpactCount={
                  displayEvents.filter((e) => e.impact === "high").length
                }
                from={data.from}
                to={data.to}
                cached={data.cached}
                source={data.source ?? source}
                onFilterHighOnly={handleFilterHighOnly}
                isHighOnly={isHighOnly}
                variant="rail"
              />

              <CalendarFilterBar
                scope={scope}
                onSelectScope={setScope}
                scopes={scopes}
                source={source}
                onSelectSource={handleSelectSource}
                impacts={impacts}
                onToggleImpact={toggleImpact}
                currencies={currencies}
                selected={ccySelected}
                onToggleCurrency={toggleCcy}
              />

              {/* Window Composition & Weekly Density */}
              <section className="rounded-xl border border-border/50 bg-background/40 p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="font-semibold tracking-wider uppercase text-muted-foreground">
                    {locale === "vi" ? "Tỷ trọng tin tức" : "Feed Breakdown"}
                  </span>
                  <span className="font-mono tabular-nums text-muted-foreground">
                    {displayEvents.length} {locale === "vi" ? "sự kiện" : "events"}
                  </span>
                </div>

                {(() => {
                  const hi = displayEvents.filter((e) => e.impact === "high").length;
                  const med = displayEvents.filter((e) => e.impact === "medium").length;
                  const lo = displayEvents.filter((e) => e.impact === "low").length;
                  const total = Math.max(1, displayEvents.length);
                  return (
                    <>
                      <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted/35 gap-px">
                        {hi > 0 ? <div className="bg-bear" style={{ width: `${(hi / total) * 100}%` }} /> : null}
                        {med > 0 ? <div className="bg-warn" style={{ width: `${(med / total) * 100}%` }} /> : null}
                        {lo > 0 ? <div className="bg-info/75" style={{ width: `${(lo / total) * 100}%` }} /> : null}
                      </div>
                      <div className="grid grid-cols-3 gap-1 font-mono text-[10px] tabular-nums">
                        <div className="flex items-center justify-between rounded bg-bear/10 px-1.5 py-0.5 text-bear">
                          <span>HIGH</span>
                          <span className="font-bold">{hi}</span>
                        </div>
                        <div className="flex items-center justify-between rounded bg-warn/10 px-1.5 py-0.5 text-warn">
                          <span>MED</span>
                          <span className="font-bold">{med}</span>
                        </div>
                        <div className="flex items-center justify-between rounded bg-info/10 px-1.5 py-0.5 text-info">
                          <span>LOW</span>
                          <span className="font-bold">{lo}</span>
                        </div>
                      </div>
                    </>
                  );
                })()}

                {impactHeatmap.length >= 2 ? (
                  <div className="border-t border-border/35 pt-2">
                    <p className="mb-1 text-[10px] font-semibold tracking-wider uppercase text-muted-foreground">
                      {locale === "vi" ? "Mật độ tin trong tuần" : "Weekly event density"}
                    </p>
                    <HeatmapChart
                      data={impactHeatmap}
                      rows={1}
                      layout="fill"
                      gap={4}
                      cornerRadius={4}
                      color="var(--warn)"
                      label={locale === "vi" ? "Mật độ tin tức theo ngày" : "News density by day"}
                      formatCellLabel={(cell) =>
                        cell.date
                          ? `${cell.date.toLocaleDateString(locale === "vi" ? "vi-VN" : "en-US")}: ${cell.count}`
                          : null
                      }
                    >
                      <HeatmapChart.Cells />
                      <HeatmapChart.XAxis
                        labels={impactHeatmap.map((column) => {
                          const date = column.bins[0]?.date;
                          if (!date) return "";
                          const names = locale === "vi"
                            ? ["CN", "T2", "T3", "T4", "T5", "T6", "T7"]
                            : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
                          return names[date.getDay()] ?? "";
                        })}
                      />
                      <HeatmapChart.Tooltip
                        formatLabel={(cell) =>
                          cell.date
                            ? `${cell.date.toLocaleDateString(locale === "vi" ? "vi-VN" : "en-US")}: ${cell.count}`
                            : ""
                        }
                      />
                    </HeatmapChart>
                  </div>
                ) : null}
              </section>
            </aside>

            {/* RIGHT STREAM: Full-Height Economic Event Timeline */}
            <CalendarTimeline
              events={displayEvents}
              nowMs={clock}
              emptyLabel={
                enriched.length === 0
                  ? t.calendar.noEvents
                  : t.calendar.noMatchFilter
              }
            />
          </div>

          <p className="shrink-0 text-center text-[10px] leading-none text-muted-foreground/60 py-0.5">
            {data.source === "forexfactory"
              ? t.calendar.sourceFfScrapling
              : data.source === "forexfactory-weekly"
                ? t.calendar.sourceFfNoActual
                : t.calendar.sourceFx}
            {data.source ? (
              <span className="ml-1 opacity-60">
                · {data.source === "forexfactory" ? "Forex Factory" : data.source === "fxempire" ? "FXEmpire" : "FF weekly"}
              </span>
            ) : null}
            {data.stale ? (
              <span className="ml-1 text-amber-400">· {t.calendar.stale}</span>
            ) : null}
          </p>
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
