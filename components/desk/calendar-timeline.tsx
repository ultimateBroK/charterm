"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/panelui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/panelui/popover";
import {
  ChevronDownIcon,
  ChevronLeftIcon,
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
  LABEL_UTC,
  LABEL_UTC7,
  TZ_UTC,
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
  source: "tradingview",
};

function parseCalendarSource(raw: unknown): CalendarPreferredSource {
  if (raw === "tradingview" || raw === "biquote" || raw === "fxempire") {
    return raw;
  }
  return "tradingview";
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
        source: "tradingview",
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
      source: "tradingview",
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

function impactDotClass(impact: CalendarEventRow["impact"]) {
  switch (impact) {
    case "high":
      return "bg-bear shadow-[0_0_8px_color-mix(in_oklab,var(--bear)_45%,transparent)]";
    case "medium":
      return "bg-warn shadow-[0_0_6px_color-mix(in_oklab,var(--warn)_40%,transparent)]";
    case "holiday":
      return "bg-info/70";
    case "low":
      return "bg-info shadow-[0_0_6px_color-mix(in_oklab,var(--info)_45%,transparent)]";
    default:
      return "bg-info/55";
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

function dayHeading(iso: string): { utc: string; utc7: string } {
  const opts: Intl.DateTimeFormatOptions = {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
  };
  return {
    utc: formatInZone(iso, TZ_UTC, opts),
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

function EventRow({
  e,
  nowMs,
  showTime = true,
  compact = false,
  onInspectEvent,
}: {
  e: Enriched;
  nowMs: number;
  showTime?: boolean;
  compact?: boolean;
  onInspectEvent?: (ev: Enriched) => void;
}) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const short = formatEventTimeShortPair(e.at);
  const dual = formatDualZoneDateTime(e.at);
  const rel = formatRelativeMs(e.ts - nowMs, t.calendar);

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
  const sessionInfo = classifyCalendarEventSession(e.at);
  const sessionTag = sessionInfo
    ? sessionInfo.killzone === "NY AM"
      ? "NY AM"
      : sessionInfo.killzone === "NY PM"
        ? "NY PM"
        : sessionInfo.killzone === "London Open"
          ? "LDN"
          : sessionInfo.killzone === "London Close"
            ? "LDN C"
            : sessionInfo.killzone === "Asia"
              ? "ASIA"
              : sessionInfo.sessions.includes("London") &&
                  sessionInfo.sessions.includes("New York")
                ? "LDN·NY"
                : sessionInfo.sessions.includes("New York")
                  ? "NY"
                  : sessionInfo.sessions.includes("London")
                    ? "LDN"
                    : sessionInfo.sessions.includes("Tokyo") ||
                        sessionInfo.sessions.includes("Sydney")
                      ? "ASIA"
                      : null
    : null;

  const prevText = cell(e.previous);
  const rowTitle = `${e.title}${prevText !== "—" ? ` · ${t.calendar.previous}: ${prevText}` : ""}`;

  return (
    <li
      id={e.isNext ? "cal-next" : e.isNextHigh ? "cal-next-high" : undefined}
      className={cn(
        "group relative border-b border-border/60 px-2.5 py-1 last:border-0",
        e.status === "past" && !e.isNext && "opacity-65",
        e.isNext && "bg-primary/5 ring-1 ring-inset ring-primary/20",
        e.impact === "high" &&
          !e.isNext &&
          e.status !== "past" &&
          "bg-bear/5",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "absolute top-1.5 bottom-1.5 left-0 w-0.5 rounded-full",
          e.isNext && "bg-primary",
          !e.isNext && e.impact === "high" && "bg-bear/70",
          !e.isNext && e.impact === "medium" && "bg-warn/50",
          !e.isNext &&
            e.impact !== "high" &&
            e.impact !== "medium" &&
            "bg-info/55",
        )}
      />

      <div
        className={cn(
          "grid grid-cols-1 gap-1 sm:items-center sm:gap-1.5",
          compact
            ? "sm:grid-cols-[10rem_minmax(0,1fr)_3.75rem_3.75rem_4.75rem_1.75rem]"
            : "sm:grid-cols-[13.5rem_minmax(0,1fr)_4.75rem_4.75rem_5.75rem_2rem]",
        )}
      >
        {/* Col 1: Time (UTC+7 / UTC) */}
        <div
          onClick={onInspectEvent ? () => onInspectEvent(e) : undefined}
          title={
            onInspectEvent
              ? isVi
                ? "Ghim giờ này lên bản đồ 24H"
                : "Pin this event on the 24H map"
              : undefined
          }
          className={cn(
            "min-w-0 pl-1.5 sm:pl-1 flex items-center gap-1.5 font-mono text-[11px] tabular-nums whitespace-nowrap",
            onInspectEvent && showTime && "cursor-pointer hover:text-info transition-colors",
          )}
        >
          {showTime ? (
            <>
              <span className="font-semibold text-[12px] text-primary">
                {short.utc7.replace(/^.*?,\s*/, "")}
              </span>
              {!compact ? (
                <span className="text-[11px] text-muted-foreground/80">
                  {short.utc.replace(/^.*?,\s*/, "")}
                </span>
              ) : null}
              <span
                className={cn(
                  "ml-auto sm:ml-0 rounded px-1 py-0 text-[11px] font-medium whitespace-nowrap shrink-0",
                  e.status === "live"
                    ? "bg-warn/15 text-warn font-semibold"
                    : e.isNext
                      ? "bg-primary/15 text-primary font-semibold"
                      : "text-muted-foreground",
                )}
              >
                {(e.isNext || e.status === "live") && e.ts - nowMs >= 60_000 ? (
                  <DurationFlow
                    totalMinutes={Math.round((e.ts - nowMs) / 60_000)}
                    locale={isVi ? "vi" : "en"}
                    prefix={isVi ? "còn " : "in "}
                    className="font-mono"
                  />
                ) : (
                  rel
                )}
              </span>
            </>
          ) : (
            <span className="text-[11px] text-muted-foreground/50">↳</span>
          )}
        </div>

        {/* Col 2: Event (impact dot + ccy + title) — Popover avoids layout shift */}
        <Popover>
          <PopoverTrigger
            render={
              <Button
                variant="ghost"
                size="sm"
                title={rowTitle}
                className="h-auto min-w-0 justify-start gap-1.5 rounded-md pl-1.5 sm:pl-0 pr-1 py-0.5 text-left font-normal hover:not-disabled:bg-accent/40"
              >
                <span
                  className={cn("size-2 rounded-full shrink-0", impactDotClass(e.impact))}
                  aria-label={e.impact}
                />
                <span className="rounded bg-muted/80 px-1 py-0 font-mono text-[11px] font-bold tracking-wide shrink-0">
                  {e.currency}
                </span>
                <span className="truncate text-[12.5px] font-medium tracking-tight text-foreground/95 leading-snug">
                  {e.title}
                </span>
                {(e.status === "live" || e.isNext) && (
                  <span
                    className={cn(
                      "shrink-0 rounded px-1 py-0 text-[10px] font-semibold uppercase",
                      e.status === "live"
                        ? "bg-warn/15 text-warn"
                        : "bg-primary/15 text-primary",
                    )}
                  >
                    {statusLabel}
                  </span>
                )}
              </Button>
            }
          />
          <PopoverContent align="start" className="w-72 p-2.5 space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 font-mono">
                <span className="font-bold text-foreground">{e.currency}</span>
                {dual?.sharedDate ? (
                  <>
                    <span className="text-muted-foreground">{dual.sharedDate}</span>
                    <span className="text-muted-foreground/45">·</span>
                    <span className="text-primary font-semibold">
                      {dual.utc7Time} {LABEL_UTC7}
                    </span>
                    <span className="text-muted-foreground">
                      · {dual.utcTime} {LABEL_UTC}
                    </span>
                  </>
                ) : dual ? (
                  <>
                    <span className="text-primary font-semibold">
                      {dual.utc7Date} · {dual.utc7Time} {LABEL_UTC7}
                    </span>
                    <span className="text-muted-foreground">
                      · {dual.utcDate} · {dual.utcTime} {LABEL_UTC}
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
            <p className="text-[12.5px] font-semibold leading-snug text-foreground">
              {e.title}
            </p>
            <div className="grid grid-cols-3 gap-2 border-t border-border/50 pt-1.5 font-mono tabular-nums">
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
              <div className="flex items-center justify-between border-t border-border/50 pt-1 text-[11px]">
                <span className="text-muted-foreground">{t.sessions.timelineSessions}</span>
                <span className="font-mono font-semibold text-info">{sessionTag}</span>
              </div>
            ) : null}
          </PopoverContent>
        </Popover>

        {/* Col 3, 4 & 5: Previous, Forecast & Actual */}
        <div className="grid grid-cols-3 gap-2 border-t border-border/40 pt-1 pl-1.5 sm:contents sm:border-0 sm:pt-0 sm:pl-0">
          <div className="min-w-0 sm:text-right">
            <span className="block text-[11px] uppercase text-muted-foreground sm:hidden">
              {t.calendar.previous}
            </span>
            <span className="block truncate font-mono text-[12px] tabular-nums text-muted-foreground">
              {prevText}
            </span>
          </div>

          <div className="min-w-0 sm:text-right">
            <span className="block text-[11px] uppercase text-muted-foreground sm:hidden">
              {t.calendar.forecast}
            </span>
            <span className="block truncate font-mono text-[12px] tabular-nums text-foreground/85">
              {cell(e.forecast)}
            </span>
          </div>

          <div className="min-w-0 sm:text-right">
            <span className="block text-[11px] uppercase text-muted-foreground sm:hidden">
              {t.calendar.actual}
            </span>
            <div className="flex items-baseline gap-1 sm:justify-end">
              <span
                className={cn(
                  "truncate font-mono text-[12px] tabular-nums",
                  !e.actual?.trim() && "text-muted-foreground",
                  e.actual?.trim() && tone === "beat" && "font-semibold text-bull",
                  e.actual?.trim() && tone === "miss" && "font-semibold text-bear",
                  e.actual?.trim() && tone === "actual" && "font-semibold text-foreground",
                  e.actual?.trim() && tone === "muted" && "text-muted-foreground",
                  e.actual?.trim() && tone === "default" && "text-foreground/90",
                )}
              >
                {actualDisplay}
              </span>
              {surprise && !compact ? (
                <span
                  className={cn(
                    "shrink-0 font-mono text-[11px] font-semibold tabular-nums",
                    surprise.direction === "beat"
                      ? "text-bull"
                      : surprise.direction === "miss"
                        ? "text-bear"
                        : "text-muted-foreground",
                  )}
                  title={`${t.calendar.surprise}: ${surprise.formattedDelta}`}
                >
                  {surprise.formattedDelta}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {/* Col 6: AI Copilot */}
        <div className="flex items-center justify-end">
          <Link
            to="/chat"
            search={{ q: `/plan-news ${e.currency} ${e.title}` }}
            className="inline-flex size-6 items-center justify-center rounded-md border border-border/40 bg-muted/20 text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/15 hover:text-primary"
            title={isVi ? `Hỏi AI ${e.currency} ${e.title}` : `Plan AI ${e.currency} ${e.title}`}
          >
            <MessageSquareIcon className="size-3" />
          </Link>
        </div>
      </div>
    </li>
  );
}

type AgendaDayGroup = {
  key: string;
  heading: { utc: string; utc7: string };
  events: Enriched[];
  highCount: number;
  allPast: boolean;
};

type AgendaRenderItem =
  | { kind: "heading"; key: string; group: AgendaDayGroup; height: number }
  | { kind: "now"; key: string; height: number }
  | {
      kind: "event";
      key: string;
      event: Enriched;
      showTime: boolean;
      isNowTarget: boolean;
      height: number;
    };

const AGENDA_HEADING_PX = 26;
const AGENDA_NOW_PX = 20;
const AGENDA_ROW_PX = 33;

function buildAgendaColumns(
  groups: AgendaDayGroup[],
  firstNowEvent: Enriched | null,
  pastEventCount: number,
  colBudgetPx: number,
): AgendaRenderItem[][] {
  const flat: AgendaRenderItem[] = [];
  for (const g of groups) {
    flat.push({
      kind: "heading",
      key: `h-${g.key}`,
      group: g,
      height: AGENDA_HEADING_PX,
    });
    g.events.forEach((e, i) => {
      const showTime = i === 0 || g.events[i - 1]?.at !== e.at;
      const showNowLine =
        e === firstNowEvent &&
        (pastEventCount > 0 || (i > 0 && g.events[i - 1]?.status === "past"));
      if (showNowLine) {
        flat.push({
          kind: "now",
          key: `now-${g.key}-${i}`,
          height: AGENDA_NOW_PX,
        });
      }
      flat.push({
        kind: "event",
        key: `ev-${e.at}-${e.currency}-${e.title}-${i}`,
        event: e,
        showTime,
        isNowTarget: e.isNext || e === firstNowEvent,
        height: AGENDA_ROW_PX,
      });
    });
  }

  if (flat.length === 0) return [];

  const columns: AgendaRenderItem[][] = [];
  let curr: AgendaRenderItem[] = [];
  let currH = 0;

  for (let i = 0; i < flat.length; i++) {
    const item = flat[i]!;
    const next = flat[i + 1];
    // Prevent orphan heading at bottom of column
    const needed =
      item.kind === "heading" && next ? item.height + next.height : item.height;

    if (curr.length > 0 && currH + needed > colBudgetPx) {
      columns.push(curr);
      curr = [];
      currH = 0;
    }

    const placed =
      curr.length === 0 && item.kind === "event" && !item.showTime
        ? { ...item, showTime: true }
        : item;
    curr.push(placed);
    currH += item.height;
  }
  if (curr.length > 0) columns.push(curr);

  return columns;
}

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
  const [pageIndex, setPageIndex] = useState(0);
  const [hasManualPage, setHasManualPage] = useState(false);
  const [viewport, setViewport] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });
  const [isMdUp, setIsMdUp] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mql = window.matchMedia("(min-width: 768px)");
    setIsMdUp(mql.matches);
    const onChange = (e: MediaQueryListEvent) => setIsMdUp(e.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const measure = () => {
      setViewport((prev) =>
        prev.width === el.clientWidth && prev.height === el.clientHeight
          ? prev
          : { width: el.clientWidth, height: el.clientHeight },
      );
    };
    measure();
    const ro =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [events.length]);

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

  const canPaginate = isMdUp && viewport.height >= 120;

  const { pages, defaultPageIdx } = useMemo(() => {
    if (!canPaginate) {
      return { pages: [] as AgendaRenderItem[][][], defaultPageIdx: 0 };
    }
    const cols = buildAgendaColumns(
      visibleGroups,
      firstNowEvent,
      pastEventCount,
      Math.max(132, viewport.height - 4),
    );
    const groupedPages: AgendaRenderItem[][][] = cols.map((col) => [col]);
    let nowIdx = 0;
    for (let p = 0; p < groupedPages.length; p++) {
      const hasNow = groupedPages[p]!.some((col) =>
        col.some((item) => item.kind === "event" && item.isNowTarget),
      );
      if (hasNow) {
        nowIdx = p;
        break;
      }
    }
    return { pages: groupedPages, defaultPageIdx: nowIdx };
  }, [
    canPaginate,
    visibleGroups,
    firstNowEvent,
    pastEventCount,
    viewport.height,
  ]);

  // Reset manual page override when filters or dataset change
  useEffect(() => {
    setHasManualPage(false);
  }, [events, activeDayKey, pastExpanded]);

  const totalPages = pages.length;
  const safePageIndex = hasManualPage
    ? Math.min(pageIndex, Math.max(0, totalPages - 1))
    : Math.min(defaultPageIdx, Math.max(0, totalPages - 1));

  const currentPageCols = pages[safePageIndex] ?? [];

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
    <div className="flex items-center justify-between gap-2 border-b border-border bg-card px-2.5 py-1 text-[11px]">
      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
        {g.heading.utc7 === g.heading.utc ? (
          <span className="font-semibold text-primary whitespace-nowrap">
            {g.heading.utc7}
          </span>
        ) : (
          <>
            <span className="font-semibold text-primary whitespace-nowrap">
              {g.heading.utc7} {LABEL_UTC7}
            </span>
            <span className="text-muted-foreground whitespace-nowrap">
              · {g.heading.utc} {LABEL_UTC}
            </span>
          </>
        )}
      </div>
      <div className="tabular-nums text-muted-foreground shrink-0">
        <span className="text-foreground/85">
          <RollingNumber value={g.events.length} />
        </span>
        {g.highCount > 0 ? (
          <span className="ml-1.5 text-bear">
            · <RollingNumber value={g.highCount} /> high
          </span>
        ) : null}
      </div>
    </div>
  );

  const renderNowDivider = () => (
    <div
      aria-hidden
      className="flex items-center gap-2 bg-primary/[0.06] border-b border-primary/25 px-2.5 py-0.5"
    >
      <span className="font-mono text-[10px] font-bold tracking-widest uppercase text-primary">
        {isVi ? "BÂY GIỜ" : "NOW"}
      </span>
      <span className="h-px flex-1 bg-primary/25" />
    </div>
  );

  const renderGroupMobile = (g: AgendaDayGroup) => (
    <div key={g.key}>
      <div className="sticky top-0 z-[1]">{renderGroupHeading(g)}</div>
      <ul>
        {g.events.map((e, i) => {
          const showTime = i === 0 || g.events[i - 1]?.at !== e.at;
          const showNowLine =
            e === firstNowEvent &&
            (pastEventCount > 0 || (i > 0 && g.events[i - 1]?.status === "past"));
          return (
            <Fragment key={`${e.at}-${e.currency}-${e.title}-${i}`}>
              {showNowLine ? <li>{renderNowDivider()}</li> : null}
              <EventRow
                e={e}
                nowMs={nowMs}
                showTime={showTime}
                onInspectEvent={onInspectEvent}
              />
            </Fragment>
          );
        })}
      </ul>
    </div>
  );

  const renderColumnHeader = (compact: boolean) => (
    <div
      className={cn(
        "hidden sm:grid items-center gap-1.5 border-b border-border/60 bg-muted/20 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground shrink-0",
        compact
          ? "sm:grid-cols-[10rem_minmax(0,1fr)_3.75rem_3.75rem_4.75rem_1.75rem]"
          : "sm:grid-cols-[13.5rem_minmax(0,1fr)_4.75rem_4.75rem_5.75rem_2rem]",
      )}
    >
      <span className="pl-1">
        {compact ? LABEL_UTC7 : `${LABEL_UTC7} / ${LABEL_UTC}`}
      </span>
      <span>{isVi ? "Sự kiện" : "Event"}</span>
      <span className="text-right">{t.calendar.previous}</span>
      <span className="text-right">{t.calendar.forecast}</span>
      <span className="text-right">{t.calendar.actual}</span>
      <span className="text-right">AI</span>
    </div>
  );

  return (
    <div
      className={cn(
        "flex flex-col md:flex-1 md:min-h-0 md:overflow-hidden",
        className,
      )}
    >
      {/* Top Context Bars (Day Filter / Past Events Collapse) */}
      {(activeDayKey !== "all" || pastEventCount > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 bg-muted/15 px-2.5 py-1 text-[11px] shrink-0">
          {pastEventCount > 0 ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setPastExpanded((v) => !v)}
              className="h-auto justify-start rounded-none gap-1.5 px-0 py-0 text-left text-[11px] font-medium text-muted-foreground hover:not-disabled:text-foreground hover:not-disabled:bg-transparent"
            >
              {pastExpanded ? (
                <ChevronDownIcon className="size-3.5 shrink-0" />
              ) : (
                <ChevronRightIcon className="size-3.5 shrink-0" />
              )}
              <span>
                {isVi
                  ? `${pastEventCount} tin đã qua${pastRangeLabel ? ` (${pastRangeLabel})` : ""} · bấm để ${pastExpanded ? "ẩn" : "hiện"}`
                  : `${pastEventCount} past events${pastRangeLabel ? ` (${pastRangeLabel})` : ""} · click to ${pastExpanded ? "hide" : "show"}`}
              </span>
            </Button>
          ) : (
            <span className="text-muted-foreground">
              {isVi ? "Đang lọc 1 ngày" : "Filtered to 1 day"}
            </span>
          )}

          {activeDayKey !== "all" ? (
            <Button
              variant="link"
              size="sm"
              onClick={() => setDay("all")}
              className="ml-auto h-auto p-0 text-[11px] font-semibold text-primary"
            >
              {isVi ? "Hiện cả tuần" : "Show all days"}
            </Button>
          ) : null}
        </div>
      )}

      {/* Single-Column Table Header */}
      <div className="hidden md:grid grid-cols-1 shrink-0">
        {renderColumnHeader(false)}
      </div>

      {/* Zero-Scroll Measured Viewport on md+, Natural Flow on Mobile */}
      <div
        ref={viewportRef}
        className="flex flex-col md:flex-1 md:min-h-0 md:overflow-hidden"
      >
        {canPaginate ? (
          <div
            className={cn(
              "flex flex-col min-h-0",
              recentPastHighlights.length > 0 && totalPages <= 1
                ? "flex-1 overflow-y-auto scrollbar-thin"
                : "flex-1 overflow-hidden",
            )}
          >
            <div
              className={cn(
                "grid grid-cols-1 overflow-hidden",
                recentPastHighlights.length > 0 && totalPages <= 1
                  ? "shrink-0"
                  : "flex-1 min-h-0",
              )}
            >
              {currentPageCols.map((col, colIdx) => (
                <div key={colIdx} className="min-w-0 overflow-hidden">
                  <ul>
                    {col.map((item) => {
                      if (item.kind === "heading") {
                        return (
                          <li key={item.key}>{renderGroupHeading(item.group)}</li>
                        );
                      }
                      if (item.kind === "now") {
                        return <li key={item.key}>{renderNowDivider()}</li>;
                      }
                      return (
                        <EventRow
                          key={item.key}
                          e={item.event}
                          nowMs={nowMs}
                          showTime={item.showTime}
                          compact={false}
                          onInspectEvent={onInspectEvent}
                        />
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>

            {recentPastHighlights.length > 0 && totalPages <= 1 ? (
              <div className="border-t border-border/60 bg-background/30 mt-2">
                <div className="flex items-center justify-between gap-2 border-b border-border/50 bg-muted/20 px-2.5 py-1.5 text-[11px]">
                  <span className="font-mono font-semibold uppercase tracking-wider text-muted-foreground">
                    {isVi
                      ? "Tin đáng chú ý đã công bố trong tuần"
                      : "Recent Releases This Week"}
                  </span>
                  <Button
                    variant="link"
                    size="xs"
                    onClick={() => setPastExpanded(true)}
                    className="h-auto p-0 text-[11px] font-semibold text-primary"
                  >
                    {isVi
                      ? `Hiện toàn bộ ${pastEventCount} tin`
                      : `Show all ${pastEventCount} past`}
                  </Button>
                </div>
                <ul>
                  {recentPastHighlights.map((e, i) => (
                    <EventRow
                      key={`recent-${e.at}-${e.currency}-${e.title}-${i}`}
                      e={e}
                      nowMs={nowMs}
                      showTime
                      onInspectEvent={onInspectEvent}
                    />
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : (
          <div>
            {renderColumnHeader(false)}
            {pastExpanded && pastGroups.length > 0
              ? pastGroups.map(renderGroupMobile)
              : null}
            {currentAndFutureGroups.map(renderGroupMobile)}
            {recentPastHighlights.length > 0 ? (
              <div className="border-t border-border/60 bg-background/30 mt-2">
                <div className="flex items-center justify-between gap-2 border-b border-border/50 bg-muted/20 px-2.5 py-1.5 text-[11px]">
                  <span className="font-mono font-semibold uppercase tracking-wider text-muted-foreground">
                    {isVi ? "Tin đã ra trong tuần" : "Recent Releases"}
                  </span>
                  <Button
                    variant="link"
                    size="xs"
                    onClick={() => setPastExpanded(true)}
                    className="h-auto p-0 text-[11px] font-semibold text-primary"
                  >
                    {isVi
                      ? `Hiện ${pastEventCount} tin`
                      : `Show all ${pastEventCount}`}
                  </Button>
                </div>
                <ul>
                  {recentPastHighlights.map((e, i) => (
                    <EventRow
                      key={`recent-m-${e.at}-${e.currency}-${e.title}-${i}`}
                      e={e}
                      nowMs={nowMs}
                      showTime
                      onInspectEvent={onInspectEvent}
                    />
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        )}
      </div>

      {/* Compact Pagination Bar (only when events exceed 1 viewport page on md+) */}
      {canPaginate && totalPages > 1 ? (
        <div className="flex items-center justify-between gap-2 border-t border-border/50 bg-muted/15 px-2.5 py-1 text-[11px] shrink-0">
          <span className="font-mono text-muted-foreground tabular-nums">
            {isVi
              ? `Trang ${safePageIndex + 1} / ${totalPages} · ${events.length} tin`
              : `Page ${safePageIndex + 1} / ${totalPages} · ${events.length} events`}
          </span>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="xs"
              disabled={safePageIndex <= 0}
              onClick={() => {
                setHasManualPage(true);
                setPageIndex(Math.max(0, safePageIndex - 1));
              }}
              aria-label={isVi ? "Trang trước" : "Previous page"}
              className="h-6 gap-0.5 px-2 text-[11px] font-semibold"
            >
              <ChevronLeftIcon className="size-3" />
              <span>{isVi ? "Trước" : "Prev"}</span>
            </Button>
            <Button
              variant="outline"
              size="xs"
              disabled={safePageIndex >= totalPages - 1}
              onClick={() => {
                setHasManualPage(true);
                setPageIndex(Math.min(totalPages - 1, safePageIndex + 1));
              }}
              aria-label={isVi ? "Trang sau" : "Next page"}
              className="h-6 gap-0.5 px-2 text-[11px] font-semibold"
            >
              <span>{isVi ? "Sau" : "Next"}</span>
              <ChevronRightIcon className="size-3" />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
