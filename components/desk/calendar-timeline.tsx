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

function dayHeading(iso: string, isVi: boolean): { utc7: string } {
  const opts: Intl.DateTimeFormatOptions = {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
  };
  return {
    utc7: isVi
      ? formatInZone(iso, TZ_UTC7, { ...opts, month: "2-digit", day: "2-digit" }, "vi-VN")
      : formatInZone(iso, TZ_UTC7, opts),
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

const SLOT_COLUMNS = "@min-[680px]/agenda:grid-cols-[9rem_minmax(0,1fr)] @min-[900px]/agenda:grid-cols-[11rem_minmax(0,1fr)]";
const EVENT_COLUMNS = "grid min-w-0 items-center gap-2 px-3 @min-[680px]/agenda:grid-cols-[minmax(0,1fr)_4.25rem_4.25rem_6rem] @min-[900px]/agenda:grid-cols-[minmax(0,1fr)_5rem_5rem_8rem]";

const STALE_PENDING_MS = 6 * 3_600_000;

function EventRow({ e, nowMs }: { e: Enriched; nowMs: number }) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const dual = formatDualZoneDateTime(e.at);

  const isQualitative = !e.forecast?.trim() && !e.previous?.trim();
  const isMissingActualStale =
    !e.actual?.trim() &&
    !isQualitative &&
    e.status === "past" &&
    nowMs - e.ts > STALE_PENDING_MS;
  const actualDisplay = e.actual?.trim()
    ? e.actual.trim()
    : (e.status === "live" || (e.status === "past" && nowMs - e.ts <= STALE_PENDING_MS)) &&
        !isQualitative
      ? t.calendar.pending
      : "—";
  const tone = actualTone(e.actual, e.forecast);
  const surprise = computeNewsSurprise(e.actual, e.forecast);
  const sessionTag = resolveSessionTag(e.at);

  const prevText = cell(e.previous);
  const askLabel = isVi ? `Hỏi AI về ${e.currency} ${e.title}` : `Ask AI about ${e.currency} ${e.title}`;

  return (
    <li
      id={e.isNext ? "cal-next" : e.isNextHigh ? "cal-next-high" : undefined}
      className={cn(
        "flex min-w-0 items-stretch transition-colors hover:bg-muted/35 focus-within:bg-muted/35",
        e.isNext && "bg-primary/[0.05]",
      )}
    >
      <Popover>
        <PopoverTrigger
          className={cn(
            EVENT_COLUMNS,
            "flex-1 cursor-pointer py-2.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
          )}
        >
          <span className="flex min-w-0 items-center gap-2">
            <ImpactSignalBars impact={e.impact} />
            <span className="font-mono text-xs font-semibold text-muted-foreground">{e.currency}</span>
            <span className="min-w-0 flex-1 text-sm font-medium leading-snug text-foreground [overflow-wrap:anywhere]">
              {e.title}
            </span>
            {(e.status === "live" || e.isNext) && (
              <Badge variant={e.status === "live" ? "warning" : "info"} size="sm" className="shrink-0">
                {e.status === "live" ? t.calendar.live : t.calendar.due}
              </Badge>
            )}
          </span>
          <span className="grid grid-cols-3 gap-2 pl-5 @min-[680px]/agenda:contents">
            <span className="min-w-0 @min-[680px]/agenda:text-right">
              <span className="block text-micro text-muted-foreground @min-[680px]/agenda:sr-only">
                {t.calendar.previous}
              </span>
              <span className="block truncate font-mono text-[12.5px] @min-[680px]/agenda:text-[13px] tabular-nums text-muted-foreground">
                {prevText}
              </span>
            </span>

            <span className="min-w-0 @min-[680px]/agenda:text-right">
              <span className="block text-micro text-muted-foreground @min-[680px]/agenda:sr-only">
                {t.calendar.forecast}
              </span>
              <span className="block truncate font-mono text-[12.5px] @min-[680px]/agenda:text-[13px] tabular-nums text-foreground/85">
                {cell(e.forecast)}
              </span>
            </span>

            <span className="min-w-0 @min-[680px]/agenda:text-right">
              <span className="block text-micro text-muted-foreground @min-[680px]/agenda:sr-only">
                {t.calendar.actual}
              </span>
              <span className="flex flex-wrap items-center gap-1.5 @min-[680px]/agenda:justify-end">
                <span
                  className={cn(
                    "truncate font-mono text-[12.5px] @min-[680px]/agenda:text-[13px] tabular-nums",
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
                {surprise ? (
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
              </span>
            </span>
          </span>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-80 max-w-[calc(100vw-1rem)] p-3.5 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 font-mono">
              <span className="font-semibold text-foreground">{e.currency}</span>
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
              <span className="block text-[11px] text-muted-foreground">
                {t.calendar.previous}
              </span>
              <span className="font-semibold text-foreground">{prevText}</span>
            </div>
            <div>
              <span className="block text-[11px] text-muted-foreground">
                {t.calendar.forecast}
              </span>
              <span className="font-semibold text-foreground">{cell(e.forecast)}</span>
            </div>
            <div>
              <span className="block text-[11px] text-muted-foreground">
                {t.calendar.actual}
              </span>
              <span className="font-semibold text-foreground">{actualDisplay}</span>
            </div>
          </div>
          {isMissingActualStale ? (
            <p className="rounded-lg border border-warn/30 bg-warn/10 px-2.5 py-1.5 text-[11px] leading-snug text-warn">
              {isVi
                ? "Nguồn chưa cập nhật số thực tế (sự kiện có thể đã dời lịch nghỉ lễ — thử đổi nguồn FXEmpire trong Bộ lọc)."
                : "No actual reported by source (event may have been rescheduled for a holiday — try FXEmpire in Filters)."}
            </p>
          ) : null}
          {sessionTag ? (
            <div className="flex items-center justify-between border-t border-border/50 pt-1.5 text-[11px]">
              <span className="text-muted-foreground">{t.sessions.timelineSessions}</span>
              <span className="font-mono font-semibold text-info">{sessionTag}</span>
            </div>
          ) : null}
        </PopoverContent>
      </Popover>
      <Link
        to="/chat"
        search={{ q: `/plan ${e.currency} news ${e.title}` }}
        className="flex w-11 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        title={askLabel}
        aria-label={askLabel}
      >
        <MessageSquareIcon className="size-4" />
      </Link>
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

  const TimeAnchor = onInspectEvent ? "button" : "div";

  return (
    <div
      className={cn(
        "border-b border-border/55 last:border-b-0 @min-[680px]/agenda:grid",
        SLOT_COLUMNS,
        cluster.hasLive && "bg-warn/[0.025]",
        cluster.isNextSlot && !cluster.hasLive && "bg-primary/[0.025]",
      )}
    >
      {/* Left Time & Session Anchor Rail */}
      <TimeAnchor
        type={onInspectEvent ? "button" : undefined}
        onClick={onInspectEvent ? () => onInspectEvent(lead) : undefined}
        title={
          onInspectEvent
            ? isVi
              ? "Ghim giờ này lên bản đồ 24H"
              : "Pin this event on the 24H map"
            : undefined
        }
        className={cn(
          "flex w-full text-left flex-wrap @min-[680px]/agenda:flex-col items-center @min-[680px]/agenda:items-start justify-between @min-[680px]/agenda:justify-center gap-x-3 gap-y-1 px-3 py-2 @min-[680px]/agenda:py-3 border-b border-border/35 @min-[680px]/agenda:border-b-0 @min-[680px]/agenda:border-r @min-[680px]/agenda:border-border/45 bg-card/25",
          cluster.allPast && "opacity-75",
          onInspectEvent && "cursor-pointer hover:bg-card/55 transition-colors",
        )}
      >
        <div className="flex items-baseline gap-2 font-mono tabular-nums">
          <span
            className={cn(
              "text-[14px] @min-[680px]/agenda:text-[15px] font-semibold leading-none",
              cluster.hasLive
                ? "text-warn"
                : cluster.isNextSlot
                  ? "text-primary"
                  : cluster.allPast
                    ? "text-muted-foreground"
                    : "text-foreground",
            )}
          >
            {short.utc7.replace(/^.*?,\s*/, "")}
          </span>
          {cluster.events.length > 1 ? (
            <span className="text-micro font-semibold text-muted-foreground">
              ×{cluster.events.length}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums">
          <span
            className={cn(
              "font-medium whitespace-nowrap",
              cluster.hasLive
                ? "text-warn font-semibold"
                : cluster.isNextSlot
                  ? "text-primary font-semibold"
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
            <span className="text-micro text-muted-foreground">
              {sessionTag}
            </span>
          ) : null}
        </div>
      </TimeAnchor>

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

  const activeDayKey = onSelectDay ? selectedDay : internalDay;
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
      heading: dayHeading(list[0]!.at, isVi),
      events: list,
      highCount: list.filter((x) => x.impact === "high").length,
      allPast: list.every((x) => x.status === "past" && !x.isNext),
    }));
  }, [events, isVi]);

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

  if (visibleGroups.length === 0) {
    return (
      <div
        className={cn(
          "flex flex-1 flex-col items-center justify-center px-4 py-8 text-center",
          className,
        )}
      >
        <p className="text-body text-muted-foreground">{emptyLabel}</p>
        {activeDayKey !== "all" && (
          <Button variant="link" size="sm" onClick={() => setDay("all")}>
            {isVi ? "Hiện cả tuần" : "Show all days"}
          </Button>
        )}
      </div>
    );
  }

  const renderGroupHeading = (g: AgendaDayGroup) => (
    <div className="flex items-center justify-between gap-2 border-b border-border/70 dark:border-white/[0.09] bg-card px-3 py-1.5 text-xs">
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <span className="font-semibold text-foreground">
          {g.heading.utc7}
        </span>
      </div>
      <div className="font-mono tabular-nums text-muted-foreground shrink-0">
        <span className="font-semibold text-foreground">
          <RollingNumber value={g.events.length} />
        </span>
        {g.highCount > 0 ? (
          <span className="ml-2 font-semibold text-bear">
            · <RollingNumber value={g.highCount} /> {t.calendar.impactHigh}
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
      <span className="size-1.5 rounded-full bg-primary shrink-0" />
      <span className="font-mono text-[11px] font-medium text-primary">
        {isVi ? "Bây giờ" : "Now"}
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

  return (
    <div
      className={cn(
        "@container/agenda flex flex-col flex-1 min-h-0 overflow-hidden",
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
              aria-expanded={pastExpanded}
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
                  ? `${pastEventCount} tin đã qua${pastRangeLabel ? ` (${pastRangeLabel})` : ""}`
                  : `${pastEventCount} past events${pastRangeLabel ? ` (${pastRangeLabel})` : ""}`}
              </span>
            </Button>
          ) : null}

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

      <div
        className={cn(
          "hidden @min-[680px]/agenda:grid items-center border-b border-border/60 text-micro font-semibold text-muted-foreground shrink-0",
          FROSTED_PANEL_CHROME,
          SLOT_COLUMNS,
        )}
      >
        <span className="px-3 py-2 border-r border-border/45">
          {isVi ? `Giờ (${LABEL_UTC7})` : `Time (${LABEL_UTC7})`}
        </span>
        <div className="flex items-center">
          <div className={cn(EVENT_COLUMNS, "flex-1")}>
            <span>{isVi ? "Sự kiện" : "Event"}</span>
            <span className="text-right">{t.calendar.previous}</span>
            <span className="text-right">{t.calendar.forecast}</span>
            <span className="text-right">{t.calendar.actual}</span>
          </div>
          <span className="w-11 text-center">AI</span>
        </div>
      </div>

      {/* Scrollable Timeline Viewport */}
      <div className="flex flex-col flex-1 min-h-0 overflow-y-auto md:overflow-y-auto scrollbar-thin bg-transparent pb-2">
        {visibleGroups.map(renderGroupMobile)}

        {recentPastHighlights.length > 0 ? (
          <div className="border-t border-border/60 dark:border-white/[0.08] bg-transparent mt-2">
            <div className={cn("flex items-center justify-between gap-2 border-b border-border/50 dark:border-white/[0.08] px-3.5 py-1.5 text-xs", FROSTED_PANEL_CHROME)}>
              <span className="font-medium text-muted-foreground">
                {isVi
                  ? "Tin đáng chú ý đã công bố trong tuần"
                  : "Recent releases this week"}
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
