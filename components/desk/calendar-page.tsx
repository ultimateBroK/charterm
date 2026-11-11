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

export function CalendarPage({
  showHeader = false,
  refreshKey,
}: {
  showHeader?: boolean;
  refreshKey?: number;
} = {}) {
  const { t, locale } = useI18n();
  const [scope, setScope] = useState<DeskCalendarScope>("today");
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

  // Scroll next event into view when scope changes / data loads
  useEffect(() => {
    if (!data || loading) return;
    const id = globalThis.setTimeout(() => {
      document
        .getElementById("cal-next")
        ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }, 120);
    return () => globalThis.clearTimeout(id);
  }, [data, scope, loading, impacts, ccySelected]);

  return (
    <div className="flex flex-col gap-2 sm:gap-2.5">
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
          />

          <div
            className={cn(
              "glass-surface rounded-2xl px-3 py-2.5 sm:px-3.5",
            )}
          >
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
          </div>

          <CalendarTimeline
            events={displayEvents}
            nowMs={clock}
            emptyLabel={
              enriched.length === 0
                ? t.calendar.noEvents
                : t.calendar.noMatchFilter
            }
          />

          <p className="pt-0.5 text-center text-[10px] text-muted-foreground/60">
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
