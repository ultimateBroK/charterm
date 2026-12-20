"use client";

import { Fragment, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { FROSTED_PANEL_CHROME } from "@/components/panelui/frosted-surface";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/panelui/popover";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  MessageSquareIcon,
} from "lucide-react";
import {
  classifyCalendarEventSession,
  computeNewsSurprise,
} from "@/lib/desk/macro-timeline";
import type { CalendarPreferredSource } from "@/lib/forex/calendar";
export type CalendarEventRow = {
  title: string;
  currency: string;
  at: string;
  impact: "high" | "medium" | "low" | "holiday" | "unknown";
  forecast?: string;
  previous?: string;
  actual?: string;
};
import { RollingNumber } from "@/components/panelui/rolling-number";
import { DurationFlow } from "@/components/desk/rolling-time";
import { fill, useI18n, type Messages } from "@/lib/i18n";
import {
  formatDualZoneDateTime,
  formatEventTimeShortPair,
  formatInZone,
  LABEL_UTC7,
  TZ_UTC7,
} from "@/lib/time/display";
import { cn } from "@/lib/utils";

/** Multi-select impact levels (Low / Med / High) */
export type ImpactLevel = "low" | "medium" | "high";

export type ImpactFilter = Set<ImpactLevel>;

export type CalendarSessionFilter =
  | "all"
  | "asia"
  | "london"
  | "ny_am"
  | "ny_pm";

export type EnrichedCalendarEvent = CalendarEventRow & {
  ts: number;
  status: "past" | "live" | "upcoming";
  hasActual: boolean;
  isNext: boolean;
  isNextHigh: boolean;
};

type Enriched = EnrichedCalendarEvent;

/** G7 + CHF + CNY — desk majors (non-majors stripped server-side) */
export const MAJOR_CURRENCIES = [
  "USD",
  "EUR",
  "GBP",
  "JPY",
  "CAD",
  "AUD",
  "NZD",
  "CHF",
  "CNY",
] as const;

const CCY_ORDER: string[] = [...MAJOR_CURRENCIES];

/** Default: Med + High */
export function createDefaultImpactFilter(): ImpactFilter {
  return new Set<ImpactLevel>(["medium", "high"]);
}

/** Default currencies: USD, EUR, GBP, JPY */
export function createDefaultCurrencySet(): Set<string> {
  return new Set(["USD", "EUR", "GBP", "JPY"]);
}

export const CALENDAR_FILTER_STORAGE_KEY = "desk:calendar:filters";
export const CALENDAR_FILTER_CHANGED_EVENT = "charterm:calendar-filter-changed";

export type CalendarFilterState = {
  impacts: ImpactLevel[];
  currencies: string[];
  source?: CalendarPreferredSource;
};

export const DEFAULT_CALENDAR_FILTER_STATE: CalendarFilterState = {
  impacts: ["medium", "high"],
  currencies: ["USD", "EUR", "GBP", "JPY"],
  source: "biquote",
};

function parseCalendarSource(raw: unknown): CalendarPreferredSource {
  if (raw === "biquote" || raw === "fxempire") {
    return raw;
  }
  return "biquote";
}

export function loadCalendarFilterState(): CalendarFilterState {
  if (typeof window === "undefined") {
    return DEFAULT_CALENDAR_FILTER_STATE;
  }
  try {
    const raw = localStorage.getItem(CALENDAR_FILTER_STORAGE_KEY);
    if (!raw) {
      return {
        impacts: ["medium", "high"],
        currencies: ["USD", "EUR", "GBP", "JPY"],
        source: "biquote",
      };
    }
    const parsed = JSON.parse(raw);
    const impacts = Array.isArray(parsed?.impacts)
      ? (parsed.impacts.filter(
          (i: unknown): i is ImpactLevel =>
            i === "low" || i === "medium" || i === "high",
        ) as ImpactLevel[])
      : (["medium", "high"] as ImpactLevel[]);
    const currencies = Array.isArray(parsed?.currencies)
      ? (parsed.currencies.filter(
          (c: unknown): c is string => typeof c === "string",
        ) as string[])
      : ["USD", "EUR", "GBP", "JPY"];
    const source = parseCalendarSource(parsed?.source);
    return {
      impacts: impacts.length ? impacts : ["medium", "high"],
      currencies: currencies.length ? currencies : ["USD", "EUR", "GBP", "JPY"],
      source,
    };
  } catch {
    return {
      impacts: ["medium", "high"],
      currencies: ["USD", "EUR", "GBP", "JPY"],
      source: "biquote",
    };
  }
}

export function saveCalendarFilterState(state: CalendarFilterState): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(CALENDAR_FILTER_STORAGE_KEY, JSON.stringify(state));
    window.dispatchEvent(
      new CustomEvent(CALENDAR_FILTER_CHANGED_EVENT, { detail: state }),
    );
  } catch {
    // ignore quota/storage errors
  }
}

export function eventImpactLevel(
  impact: CalendarEventRow["impact"],
): ImpactLevel {
  if (impact === "high") return "high";
  if (impact === "medium") return "medium";
  return "low"; // low | holiday | unknown
}

/** Live window: ±15 min around release for "hot" styling */
const LIVE_MS = 15 * 60_000;

export function formatRelativeMs(
  deltaMs: number,
  t: Messages["calendar"],
): string {
  const abs = Math.abs(deltaMs);
  const totalMins = Math.round(abs / 60_000);
  if (totalMins < 1) return t.now;
  if (totalMins < 60) {
    return deltaMs >= 0
      ? fill(t.inMins, { n: totalMins })
      : fill(t.agoMins, { n: totalMins });
  }
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return deltaMs >= 0
    ? fill(t.inHours, { h, m })
    : fill(t.agoHours, { h, m });
}

function ImpactSignalBars({ impact }: { impact: CalendarEventRow["impact"] }) {
  const level = eventImpactLevel(impact);
  const bar1 =
    level === "high"
      ? "bg-bear"
      : level === "medium"
        ? "bg-warn"
        : "bg-info/80";
  const bar2 =
    level === "high"
      ? "bg-bear"
      : level === "medium"
        ? "bg-warn"
        : "bg-border/65";
  const bar3 = level === "high" ? "bg-bear" : "bg-border/55";

  return (
    <span
      className="inline-flex h-3.5 items-end gap-[2px] shrink-0"
      aria-label={impact}
      title={impact.toUpperCase()}
    >
      <span className={cn("w-[3px] h-1.5 rounded-[1px]", bar1)} />
      <span className={cn("w-[3px] h-2.5 rounded-[1px]", bar2)} />
      <span className={cn("w-[3px] h-3.5 rounded-[1px]", bar3)} />
    </span>
  );
}

function currencyChipClass(impact: CalendarEventRow["impact"]) {
  switch (impact) {
    case "high":
      return "border-bear/40 bg-bear/12 text-bear";
    case "medium":
      return "border-warn/35 bg-warn/10 text-warn";
    default:
      return "border-border/75 bg-muted/45 text-muted-foreground";
  }
}

function impactBadgeClass(impact: CalendarEventRow["impact"]) {
  switch (impact) {
    case "high":
      return "border-bear/35 bg-bear/15 text-bear";
    case "medium":
      return "border-warn/35 bg-warn/15 text-warn";
    case "holiday":
      return "border-info/25 bg-info/10 text-info/90";
    case "low":
      return "border-info/35 bg-info/15 text-info";
    default:
      return "border-info/25 bg-info/10 text-info/85";
  }
}

function cell(value?: string) {
  const v = value?.trim();
  return v && v.length > 0 ? v : "—";
}

function actualTone(
  actual?: string,
  forecast?: string,
): "actual" | "beat" | "miss" | "muted" | "default" {
  if (!actual?.trim()) return "muted";
  const surprise = computeNewsSurprise(actual, forecast);
  if (!surprise) return "actual";
  if (surprise.direction === "beat") return "beat";
  if (surprise.direction === "miss") return "miss";
  return "actual";
}

function dayKey(iso: string): string {
  return formatInZone(iso, TZ_UTC7, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function dayHeading(iso: string): { utc7: string } {
  const opts: Intl.DateTimeFormatOptions = {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
  };
  return {
    utc7: formatInZone(iso, TZ_UTC7, opts),
  };
}

export function enrichEvents(
  events: CalendarEventRow[],
  nowMs: number,
): Enriched[] {
  const sorted = [...events].sort(
    (a, b) => new Date(a.at).getTime() - new Date(b.at).getTime(),
  );

  let nextIdx = -1;
  let nextHighIdx = -1;
  for (let i = 0; i < sorted.length; i++) {
    const ts = new Date(sorted[i]!.at).getTime();
    if (ts >= nowMs - LIVE_MS) {
      if (nextIdx < 0) nextIdx = i;
      if (nextHighIdx < 0 && sorted[i]!.impact === "high") nextHighIdx = i;
    }
  }
  // Prefer pure upcoming (>= now) for "next" markers
  for (let i = 0; i < sorted.length; i++) {
    const ts = new Date(sorted[i]!.at).getTime();
    if (ts >= nowMs) {
      nextIdx = i;
      break;
    }
  }
  for (let i = 0; i < sorted.length; i++) {
    const ts = new Date(sorted[i]!.at).getTime();
    if (ts >= nowMs && sorted[i]!.impact === "high") {
      nextHighIdx = i;
      break;
    }
  }

  return sorted.map((e, i) => {
    const ts = new Date(e.at).getTime();
    const hasActual = Boolean(e.actual?.trim());
    let status: Enriched["status"] = "upcoming";
    if (ts < nowMs - LIVE_MS) status = "past";
    else if (Math.abs(ts - nowMs) <= LIVE_MS) status = "live";
    return {
      ...e,
      ts,
      status,
      hasActual,
      isNext: i === nextIdx,
      isNextHigh: i === nextHighIdx,
    };
  });
}

export function filterEvents(
  events: Enriched[],
  impacts: ImpactFilter,
  currencies: Set<string>,
): Enriched[] {
  return events.filter((e) => {
    if (impacts.size === 0) return false;
    if (!impacts.has(eventImpactLevel(e.impact))) return false;
    // Empty currency set = nothing selected → no rows
    if (currencies.size === 0) return false;
    if (!currencies.has(e.currency.toUpperCase())) return false;
    return true;
  });
}

export function uniqueCurrencies(events: CalendarEventRow[]): string[] {
  const set = new Set(events.map((e) => e.currency).filter(Boolean));
  return [...set].sort((a, b) => {
    const ia = CCY_ORDER.indexOf(a);
    const ib = CCY_ORDER.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
  });
}

/** Always list desk majors (feed is already majors-only server-side). */
export function filterCurrencyOptions(_events?: CalendarEventRow[]): string[] {
  return [...MAJOR_CURRENCIES];
}

function resolveSessionTag(isoAt: string): string | null {
  const sessionInfo = classifyCalendarEventSession(isoAt);
  if (!sessionInfo) return null;
  if (sessionInfo.killzone === "NY AM") return "NY AM";
  if (sessionInfo.killzone === "NY PM") return "NY PM";
  if (sessionInfo.killzone === "London Open") return "LDN";
  if (sessionInfo.killzone === "London Close") return "LDN C";
  if (sessionInfo.killzone === "Asia") return "ASIA";
  if (
    sessionInfo.sessions.includes("London") &&
    sessionInfo.sessions.includes("New York")
  ) {
    return "LDN·NY";
  }
  if (sessionInfo.sessions.includes("New York")) return "NY";
  if (sessionInfo.sessions.includes("London")) return "LDN";
  if (
    sessionInfo.sessions.includes("Tokyo") ||
    sessionInfo.sessions.includes("Sydney")
  ) {
    return "ASIA";
  }
  return null;
}

function EventRow({
  e,
  nowMs,
  compact = false,
}: {
  e: Enriched;
  nowMs: number;
  compact?: boolean;
}) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const dual = formatDualZoneDateTime(e.at);

  const isQualitative = !e.forecast?.trim() && !e.previous?.trim();
  const isReleased =
    (e.hasActual || (isQualitative && e.status === "past")) &&
    e.status === "past";

  const statusLabel = isReleased
    ? t.calendar.released
    : e.status === "live"
      ? t.calendar.live
      : e.status === "past"
        ? t.calendar.past
        : e.isNext
          ? t.calendar.due
          : t.calendar.upcoming;

  const actualDisplay = e.actual?.trim()
    ? e.actual.trim()
    : (e.status === "past" || e.status === "live") && !isQualitative
      ? t.calendar.pending
      : "—";
  const tone = actualTone(e.actual, e.forecast);
  const surprise = computeNewsSurprise(e.actual, e.forecast);
  const sessionTag = resolveSessionTag(e.at);

  const prevText = cell(e.previous);
  const rowTitle = `${e.title}${prevText !== "—" ? ` · ${t.calendar.previous}: ${prevText}` : ""}`;
  const isHighUpcoming = e.impact === "high" && e.status !== "past";

  return (
    <li
      id={e.isNext ? "cal-next" : e.isNextHigh ? "cal-next-high" : undefined}
      className={cn(
        "group relative px-3.5 sm:px-4 py-2.5 transition-colors hover:bg-muted/25",
        e.status === "past" && !e.isNext && "opacity-75",
        e.isNext && "bg-primary/[0.06]",
        isHighUpcoming && !e.isNext && "bg-bear/[0.045] hover:bg-bear/[0.075]",
      )}
    >
      {/* Purpose-driven left edge indicator: live/next or high-impact catalyst */}
      {(e.isNext || e.status === "live" || isHighUpcoming) && (
        <span
          aria-hidden
          className={cn(
            "absolute top-2 bottom-2 left-0 w-[3px] rounded-r-full",
            e.status === "live"
              ? "bg-warn"
              : e.isNext
                ? "bg-primary"
                : "bg-bear/85",
          )}
        />
      )}

      <div
        className={cn(
          "grid grid-cols-1 gap-2 sm:items-center sm:gap-2.5",
          compact
            ? "sm:grid-cols-[minmax(0,1fr)_4.25rem_4.25rem_5.75rem_2rem]"
            : "sm:grid-cols-[minmax(0,1fr)_4.75rem_4.75rem_7.25rem_2.25rem] lg:grid-cols-[minmax(0,1fr)_5.25rem_5.25rem_8rem_2.25rem]",
        )}
      >
        {/* Event Identity: Signal Bars + Currency Chip + Title + Live/Next Status */}
        <div className="flex items-center justify-between gap-2 min-w-0">
          <Popover>
            <PopoverTrigger
              render={
                <Button
                  variant="ghost"
                  size="sm"
                  title={rowTitle}
                  className="h-auto min-w-0 flex-1 justify-start gap-2.5 rounded-lg px-1.5 py-1 text-left font-normal hover:not-disabled:bg-accent/45"
                >
                  <ImpactSignalBars impact={e.impact} />
                  <span
                    className={cn(
                      "inline-flex items-center justify-center rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-bold tracking-wider shrink-0",
                      currencyChipClass(e.impact),
                    )}
                  >
                    {e.currency}
                  </span>
                  <span
                    className={cn(
                      "min-w-0 flex-1 text-[13.5px] sm:text-[14px] tracking-tight leading-snug line-clamp-2 sm:truncate whitespace-normal sm:whitespace-nowrap",
                      isHighUpcoming || e.isNext || e.status === "live"
                        ? "font-semibold text-foreground"
                        : "font-medium text-foreground/90",
                    )}
                  >
                    {e.title}
                  </span>
                  {(e.status === "live" || e.isNext) && (
                    <Badge
                      variant={e.status === "live" ? "warning" : "info"}
                      size="sm"
                      className="shrink-0 rounded-full font-mono text-[10px] font-bold uppercase"
                    >
                      {statusLabel}
                    </Badge>
                  )}
                </Button>
              }
            />
            <PopoverContent align="start" className="w-80 p-3.5 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 font-mono">
                  <span className="font-bold text-foreground">{e.currency}</span>
                  {dual ? (
                    <>
                      <span className="text-muted-foreground">{dual.utc7Date}</span>
                      <span className="text-muted-foreground/45">·</span>
                      <span className="text-primary font-semibold">
                        {dual.utc7Time} {LABEL_UTC7}
                      </span>
                    </>
                  ) : null}
                </div>
                <span
                  className={cn(
                    "rounded border px-1.5 py-0 font-semibold uppercase",
                    impactBadgeClass(e.impact),
                  )}
                >
                  {e.impact}
                </span>
              </div>
              <p className="text-[13px] font-semibold leading-snug text-foreground">
                {e.title}
              </p>
              <div className="grid grid-cols-3 gap-2 border-t border-border/50 pt-2 font-mono tabular-nums">
                <div>
                  <span className="block text-[10px] uppercase text-muted-foreground">
                    {t.calendar.previous}
                  </span>
                  <span className="font-semibold text-foreground">{prevText}</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase text-muted-foreground">
                    {t.calendar.forecast}
                  </span>
                  <span className="font-semibold text-foreground">{cell(e.forecast)}</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase text-muted-foreground">
                    {t.calendar.actual}
                  </span>
                  <span className="font-semibold text-foreground">{actualDisplay}</span>
                </div>
              </div>
              {sessionTag ? (
                <div className="flex items-center justify-between border-t border-border/50 pt-1.5 text-[11px]">
                  <span className="text-muted-foreground">{t.sessions.timelineSessions}</span>
                  <span className="font-mono font-semibold text-info">{sessionTag}</span>
                </div>
              ) : null}
            </PopoverContent>
          </Popover>

          {/* Mobile inline AI action */}
          <Link
            to="/chat"
            search={{ q: `/plan ${e.currency} news ${e.title}` }}
            className="sm:hidden inline-flex size-7 shrink-0 items-center justify-center rounded-lg border border-border/50 bg-muted/25 text-muted-foreground transition-colors hover:border-primary/45 hover:bg-primary/15 hover:text-primary"
            title={isVi ? `Hỏi AI ${e.currency} ${e.title}` : `Plan AI ${e.currency} ${e.title}`}
          >
            <MessageSquareIcon className="size-3.5" />
          </Link>
        </div>

        {/* Numeric Trio: Prev / Fcst / Actual (+ separate Surprise Pill) */}
        <div className="grid grid-cols-3 gap-2 rounded-lg border border-border/45 bg-muted/20 px-2.5 py-1.5 sm:contents sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0">
          <div className="min-w-0 sm:text-right">
            <span className="block text-[10px] font-mono uppercase tracking-wider text-muted-foreground/75 sm:hidden">
              {t.calendar.previous}
            </span>
            <span className="block truncate font-mono text-[12.5px] sm:text-[13px] tabular-nums text-muted-foreground">
              {prevText}
            </span>
          </div>

          <div className="min-w-0 sm:text-right">
            <span className="block text-[10px] font-mono uppercase tracking-wider text-muted-foreground/75 sm:hidden">
              {t.calendar.forecast}
            </span>
            <span className="block truncate font-mono text-[12.5px] sm:text-[13px] tabular-nums text-foreground/85">
              {cell(e.forecast)}
            </span>
          </div>

          <div className="min-w-0 sm:text-right">
            <span className="block text-[10px] font-mono uppercase tracking-wider text-muted-foreground/75 sm:hidden">
              {t.calendar.actual}
            </span>
            <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
              <span
                className={cn(
                  "truncate font-mono text-[12.5px] sm:text-[13px] tabular-nums",
                  !e.actual?.trim() && "text-muted-foreground",
                  e.actual?.trim() && tone === "beat" && "font-bold text-bull",
                  e.actual?.trim() && tone === "miss" && "font-bold text-bear",
                  e.actual?.trim() && tone === "actual" && "font-bold text-foreground",
                  e.actual?.trim() && tone === "muted" && "text-muted-foreground",
                  e.actual?.trim() && tone === "default" && "text-foreground/90",
                )}
              >
                {actualDisplay}
              </span>
              {surprise && !compact ? (
                <span
                  className={cn(
                    "shrink-0 rounded border px-1.5 py-0 font-mono text-[11px] font-semibold tabular-nums leading-tight",
                    surprise.direction === "beat"
                      ? "border-bull/35 bg-bull/14 text-bull"
                      : surprise.direction === "miss"
                        ? "border-bear/35 bg-bear/14 text-bear"
                        : "border-border/60 bg-muted/40 text-muted-foreground",
                  )}
                  title={`${t.calendar.surprise}: ${surprise.formattedDelta}`}
                >
                  {surprise.formattedDelta}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {/* Desktop AI Copilot */}
        <div className="hidden sm:flex items-center justify-end">
          <Link
            to="/chat"
            search={{ q: `/plan ${e.currency} news ${e.title}` }}
            className="inline-flex size-7 items-center justify-center rounded-lg border border-border/50 bg-muted/20 text-muted-foreground transition-colors hover:border-primary/45 hover:bg-primary/15 hover:text-primary"
            title={isVi ? `Hỏi AI ${e.currency} ${e.title}` : `Plan AI ${e.currency} ${e.title}`}
          >
            <MessageSquareIcon className="size-3.5" />
          </Link>
        </div>
      </div>
    </li>
  );
}

type TimeSlotCluster = {
  at: string;
  ts: number;
  events: Enriched[];
  hasHigh: boolean;
  hasLive: boolean;
  isNextSlot: boolean;
  allPast: boolean;
};

function groupEventsByTimeSlot(events: Enriched[]): TimeSlotCluster[] {
  const clusters: TimeSlotCluster[] = [];
  for (const ev of events) {
    const prev = clusters[clusters.length - 1];
    if (prev && prev.at === ev.at) {
      prev.events.push(ev);
      if (ev.impact === "high") prev.hasHigh = true;
      if (ev.status === "live") prev.hasLive = true;
      if (ev.isNext) prev.isNextSlot = true;
      if (ev.status !== "past" || ev.isNext) prev.allPast = false;
    } else {
      clusters.push({
        at: ev.at,
        ts: ev.ts,
        events: [ev],
        hasHigh: ev.impact === "high",
        hasLive: ev.status === "live",
        isNextSlot: ev.isNext,
        allPast: ev.status === "past" && !ev.isNext,
      });
    }
  }
  return clusters;
}

function TimeClusterBlock({
  cluster,
  nowMs,
  onInspectEvent,
}: {
  cluster: TimeSlotCluster;
  nowMs: number;
  onInspectEvent?: (ev: Enriched) => void;
}) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const lead = cluster.events[0]!;
  const short = formatEventTimeShortPair(lead.at);
  const rel = formatRelativeMs(cluster.ts - nowMs, t.calendar);
  const sessionTag = resolveSessionTag(lead.at);

  return (
    <div
      className={cn(
        "border-b border-border/55 last:border-b-0 sm:grid sm:grid-cols-[12rem_minmax(0,1fr)] md:grid-cols-[13rem_minmax(0,1fr)]",
        cluster.hasLive && "bg-warn/[0.025]",
        cluster.isNextSlot && !cluster.hasLive && "bg-primary/[0.025]",
      )}
    >
      {/* Left Time & Session Anchor Rail */}
      <div
        onClick={onInspectEvent ? () => onInspectEvent(lead) : undefined}
        title={
          onInspectEvent
            ? isVi
              ? "Ghim giờ này lên bản đồ 24H"
              : "Pin this event on the 24H map"
            : undefined
        }
        className={cn(
          "flex flex-wrap sm:flex-col items-center sm:items-start justify-between sm:justify-center gap-x-3 gap-y-1 px-4 py-2 sm:py-3 border-b border-border/35 sm:border-b-0 sm:border-r sm:border-border/45 bg-card/25",
          cluster.allPast && "opacity-75",
          onInspectEvent && "cursor-pointer hover:bg-card/55 transition-colors",
        )}
      >
        <div className="flex items-baseline gap-2 font-mono tabular-nums">
          <span
            className={cn(
              "text-[14px] sm:text-[15px] font-bold leading-none",
              cluster.hasLive
                ? "text-warn"
                : cluster.isNextSlot
                  ? "text-primary"
                  : cluster.allPast
                    ? "text-muted-foreground"
                    : "text-primary",
            )}
          >
            {short.utc7.replace(/^.*?,\s*/, "")}
          </span>
          {cluster.events.length > 1 ? (
            <span className="rounded-md border border-border/60 bg-background/70 px-1.5 py-0 text-[10px] font-semibold text-muted-foreground">
              ×{cluster.events.length}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums">
          <span
            className={cn(
              "rounded-full px-2 py-0.5 font-medium whitespace-nowrap",
              cluster.hasLive
                ? "bg-warn/15 text-warn font-semibold"
                : cluster.isNextSlot
                  ? "bg-primary/15 text-primary font-semibold"
                  : "text-muted-foreground/85",
            )}
          >
            {(cluster.isNextSlot || cluster.hasLive) &&
            cluster.ts - nowMs >= 60_000 ? (
              <DurationFlow
                totalMinutes={Math.round((cluster.ts - nowMs) / 60_000)}
                locale={isVi ? "vi" : "en"}
                prefix={isVi ? "còn " : "in "}
                className="font-mono"
              />
            ) : (
              rel
            )}
          </span>
          {sessionTag ? (
            <span className="rounded border border-border/60 bg-background/60 px-1.5 py-0 text-[10px] font-semibold uppercase tracking-wide text-info/90">
              {sessionTag}
            </span>
          ) : null}
        </div>
      </div>

      {/* Right Event Stack within this Release Time */}
      <ul className="min-w-0 divide-y divide-border/40">
        {cluster.events.map((ev, idx) => (
          <EventRow
            key={`${ev.at}-${ev.currency}-${ev.title}-${idx}`}
            e={ev}
            nowMs={nowMs}
          />
        ))}
      </ul>
    </div>
  );
}

type AgendaDayGroup = {
  key: string;
  heading: { utc7: string };
  events: Enriched[];
  highCount: number;
  allPast: boolean;
};

export function CalendarTimeline({
  events,
  nowMs,
  emptyLabel,
  selectedDay = "all",
  onSelectDay,
  onInspectEvent,
  collapsePastGroups = true,
  className,
}: {
  events: Enriched[];
  nowMs: number;
  emptyLabel: string;
  selectedDay?: string;
  onSelectDay?: (dayKey: string) => void;
  onInspectEvent?: (ev: Enriched) => void;
  collapsePastGroups?: boolean;
  className?: string;
}) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const [internalDay, setInternalDay] = useState<string>("all");
  const [pastExpanded, setPastExpanded] = useState(false);

  const activeDayInput = onSelectDay ? selectedDay : internalDay;
  const setDay = onSelectDay ?? setInternalDay;

  const groups = useMemo<AgendaDayGroup[]>(() => {
    const map = new Map<string, Enriched[]>();
    for (const e of events) {
      const k = dayKey(e.at);
      const list = map.get(k);
      if (list) list.push(e);
      else map.set(k, [e]);
    }
    return [...map.entries()].map(([key, list]) => ({
      key,
      heading: dayHeading(list[0]!.at),
      events: list,
      highCount: list.filter((x) => x.impact === "high").length,
      allPast: list.every((x) => x.status === "past" && !x.isNext),
    }));
  }, [events]);

  const activeDayKey =
    activeDayInput === "all" || !groups.some((g) => g.key === activeDayInput)
      ? "all"
      : activeDayInput;

  const { pastGroups, currentAndFutureGroups, pastEventCount, pastRangeLabel } =
    useMemo(() => {
      const filteredGroups =
        activeDayKey === "all"
          ? groups
          : groups.filter((g) => g.key === activeDayKey);

      if (activeDayKey !== "all" || !collapsePastGroups) {
        return {
          pastGroups: [] as AgendaDayGroup[],
          currentAndFutureGroups: filteredGroups,
          pastEventCount: 0,
          pastRangeLabel: "",
        };
      }

      const firstLiveIdx = filteredGroups.findIndex((g) => !g.allPast);
      if (firstLiveIdx <= 0) {
        return {
          pastGroups: [] as AgendaDayGroup[],
          currentAndFutureGroups: filteredGroups,
          pastEventCount: 0,
          pastRangeLabel: "",
        };
      }

      const past = filteredGroups.slice(0, firstLiveIdx);
      const rest = filteredGroups.slice(firstLiveIdx);
      const count = past.reduce((sum, g) => sum + g.events.length, 0);
      const firstLabel = past[0]?.heading.utc7 ?? "";
      const lastLabel = past[past.length - 1]?.heading.utc7 ?? "";
      const range =
        firstLabel && lastLabel && firstLabel !== lastLabel
          ? `${firstLabel} – ${lastLabel}`
          : firstLabel;
      return {
        pastGroups: past,
        currentAndFutureGroups: rest,
        pastEventCount: count,
        pastRangeLabel: range,
      };
    }, [groups, activeDayKey, collapsePastGroups]);

  const upcomingCount = useMemo(
    () =>
      currentAndFutureGroups.reduce((sum, g) => sum + g.events.length, 0),
    [currentAndFutureGroups],
  );

  const recentPastHighlights = useMemo(() => {
    if (pastExpanded || pastGroups.length === 0 || upcomingCount > 4) {
      return [] as Enriched[];
    }
    const allPast = pastGroups.flatMap((g) => g.events);
    // Prioritize most recent releases (especially high-impact or with actual prints)
    return [...allPast]
      .sort((a, b) => {
        const aScore = (a.impact === "high" ? 2 : 0) + (a.hasActual ? 1 : 0);
        const bScore = (b.impact === "high" ? 2 : 0) + (b.hasActual ? 1 : 0);
        if (bScore !== aScore && Math.abs(b.ts - a.ts) < 36 * 3600_000) {
          return bScore - aScore;
        }
        return b.ts - a.ts;
      })
      .slice(0, 5);
  }, [pastExpanded, pastGroups, upcomingCount]);

  const firstNowEvent = useMemo(() => {
    for (const g of currentAndFutureGroups) {
      const match = g.events.find((e) => e.status !== "past");
      if (match) return match;
    }
    return null;
  }, [currentAndFutureGroups]);

  const visibleGroups = useMemo(
    () =>
      pastExpanded && pastGroups.length > 0
        ? [...pastGroups, ...currentAndFutureGroups]
        : currentAndFutureGroups,
    [pastExpanded, pastGroups, currentAndFutureGroups],
  );

  if (events.length === 0) {
    return (
      <div
        className={cn(
          "flex flex-1 flex-col items-center justify-center px-4 py-8 text-center",
          className,
        )}
      >
        <p className="text-[13px] font-semibold text-foreground">{emptyLabel}</p>
        <p className="mt-1 text-[11px] text-muted-foreground">
          {isVi
            ? "Không có sự kiện phù hợp trong phạm vi này. Bạn có thể chọn phạm vi Tuần hoặc bật thêm bộ lọc."
            : "No events matching the current filters. Try selecting 'Week' or enabling more currencies / impacts."}
        </p>
      </div>
    );
  }

  const renderGroupHeading = (g: AgendaDayGroup) => (
    <div className="flex items-center justify-between gap-2 border-b border-border/70 dark:border-white/[0.09] bg-card dark:bg-[rgb(8_8_8)] px-3.5 py-1.5 text-xs">
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <span className="font-semibold text-primary whitespace-nowrap">
          {g.heading.utc7}
        </span>
      </div>
      <div className="font-mono tabular-nums text-muted-foreground shrink-0">
        <span className="font-semibold text-foreground">
          <RollingNumber value={g.events.length} />
        </span>
        {g.highCount > 0 ? (
          <span className="ml-2 font-semibold text-bear">
            · <RollingNumber value={g.highCount} /> high
          </span>
        ) : null}
      </div>
    </div>
  );

  const renderNowDivider = () => (
    <div
      aria-hidden
      className="flex items-center gap-2.5 bg-primary/[0.06] border-y border-primary/25 px-4 py-1.5"
    >
      <span className="size-2 rounded-full bg-primary shadow-[0_0_8px_var(--primary)] shrink-0" />
      <span className="font-mono text-[11px] font-bold tracking-widest uppercase text-primary">
        {isVi ? "BÂY GIỜ" : "NOW"}
      </span>
      <span className="h-px flex-1 bg-primary/30" />
    </div>
  );

  const renderGroupMobile = (g: AgendaDayGroup) => {
    const clusters = groupEventsByTimeSlot(g.events);
    return (
      <div key={g.key}>
        <div className="sticky top-0 z-10">{renderGroupHeading(g)}</div>
        <div>
          {clusters.map((cluster, idx) => {
            const prevCluster = idx > 0 ? clusters[idx - 1] : null;
            const showNowLine =
              firstNowEvent != null &&
              cluster.events.includes(firstNowEvent) &&
              (pastEventCount > 0 || (prevCluster != null && prevCluster.allPast));
            return (
              <Fragment key={`${cluster.at}-${idx}`}>
                {showNowLine ? renderNowDivider() : null}
                <TimeClusterBlock
                  cluster={cluster}
                  nowMs={nowMs}
                  onInspectEvent={onInspectEvent}
                />
              </Fragment>
            );
          })}
        </div>
      </div>
    );
  };

  const renderColumnHeader = (compact: boolean) => (
    <div
      className={cn(
        "hidden sm:grid items-center border-b border-border/60 dark:border-white/[0.08] text-[11px] font-semibold uppercase tracking-wider text-muted-foreground shrink-0",
        FROSTED_PANEL_CHROME,
        compact
          ? "sm:grid-cols-[11rem_minmax(0,1fr)]"
          : "sm:grid-cols-[12rem_minmax(0,1fr)] md:grid-cols-[13rem_minmax(0,1fr)]",
      )}
    >
      <span className="px-3.5 py-1.5 border-r border-border/45 dark:border-white/[0.07]">
        {isVi ? `Giờ (${LABEL_UTC7})` : `Time (${LABEL_UTC7})`}
      </span>
      <div
        className={cn(
          "grid items-center gap-2.5 px-3.5 py-1.5",
          compact
            ? "sm:grid-cols-[minmax(0,1fr)_4.25rem_4.25rem_5.75rem_2rem]"
            : "sm:grid-cols-[minmax(0,1fr)_4.75rem_4.75rem_7.25rem_2.25rem] lg:grid-cols-[minmax(0,1fr)_5.25rem_5.25rem_8rem_2.25rem]",
        )}
      >
        <span>{isVi ? "Sự kiện & Mức độ" : "Catalyst & Impact"}</span>
        <span className="text-right">{t.calendar.previous}</span>
        <span className="text-right">{t.calendar.forecast}</span>
        <span className="text-right">{t.calendar.actual}</span>
        <span className="text-right">AI</span>
      </div>
    </div>
  );

  return (
    <div
      className={cn(
        "flex flex-col flex-1 min-h-0 overflow-hidden",
        className,
      )}
    >
      {/* Top Context Bars (Day Filter / Past Events Collapse) */}
      {(activeDayKey !== "all" || pastEventCount > 0) && (
        <div className={cn("flex flex-wrap items-center justify-between gap-2 border-b border-border/60 dark:border-white/[0.08] px-3 sm:px-3.5 py-1 text-xs shrink-0", FROSTED_PANEL_CHROME)}>
          {pastEventCount > 0 ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setPastExpanded((v) => !v)}
              className="h-auto justify-start rounded-lg gap-2 px-1.5 py-0.5 text-left text-xs font-medium text-muted-foreground hover:not-disabled:text-foreground hover:not-disabled:bg-accent/40"
            >
              {pastExpanded ? (
                <ChevronDownIcon className="size-4 shrink-0" />
              ) : (
                <ChevronRightIcon className="size-4 shrink-0" />
              )}
              <span>
                {isVi
                  ? `${pastEventCount} tin đã qua${pastRangeLabel ? ` (${pastRangeLabel})` : ""} · bấm để ${pastExpanded ? "ẩn" : "hiện"}`
                  : `${pastEventCount} past events${pastRangeLabel ? ` (${pastRangeLabel})` : ""} · click to ${pastExpanded ? "hide" : "show"}`}
              </span>
            </Button>
          ) : (
            <span className="text-muted-foreground font-medium">
              {isVi ? "Đang lọc 1 ngày" : "Filtered to 1 day"}
            </span>
          )}

          {activeDayKey !== "all" ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDay("all")}
              className="ml-auto rounded-lg text-xs font-semibold text-primary"
            >
              {isVi ? "Hiện cả tuần" : "Show all days"}
            </Button>
          ) : null}
        </div>
      )}

      {/* Single-Column Table Header (Locked on sm+) */}
      <div className="grid grid-cols-1 shrink-0">
        {renderColumnHeader(false)}
      </div>

      {/* Scrollable Timeline Viewport */}
      <div className="flex flex-col flex-1 min-h-0 overflow-y-auto md:overflow-y-auto scrollbar-thin bg-transparent">
        {visibleGroups.map(renderGroupMobile)}

        {recentPastHighlights.length > 0 ? (
          <div className="border-t border-border/60 dark:border-white/[0.08] bg-transparent mt-2">
            <div className={cn("flex items-center justify-between gap-2 border-b border-border/50 dark:border-white/[0.08] px-3.5 py-1.5 text-xs", FROSTED_PANEL_CHROME)}>
              <span className="font-mono font-semibold uppercase tracking-wider text-muted-foreground">
                {isVi
                  ? "Tin đáng chú ý đã công bố trong tuần"
                  : "Recent Releases This Week"}
              </span>
              <Button
                variant="link"
                size="xs"
                onClick={() => setPastExpanded(true)}
                className="h-auto p-0 text-xs font-semibold text-primary"
              >
                {isVi
                  ? `Hiện toàn bộ ${pastEventCount} tin`
                  : `Show all ${pastEventCount} past`}
              </Button>
            </div>
            <div>
              {groupEventsByTimeSlot(recentPastHighlights).map((cluster, idx) => (
                <TimeClusterBlock
                  key={`recent-${cluster.at}-${idx}`}
                  cluster={cluster}
                  nowMs={nowMs}
                  onInspectEvent={onInspectEvent}
                />
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
