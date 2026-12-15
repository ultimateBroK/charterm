"use client";

import { Fragment, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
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
        "group relative border-b border-border/50 px-4 py-2 last:border-0 transition-colors hover:bg-muted/25",
        e.status === "past" && !e.isNext && "opacity-65",
        e.isNext && "bg-primary/5 ring-1 ring-inset ring-primary/20",
        e.impact === "high" &&
          !e.isNext &&
          e.status !== "past" &&
          "bg-bear/[0.04]",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "absolute top-2 bottom-2 left-0 w-0.5 rounded-full",
          e.isNext && "bg-primary",
          !e.isNext && e.impact === "high" && "bg-bear/75",
          !e.isNext && e.impact === "medium" && "bg-warn/55",
          !e.isNext &&
            e.impact !== "high" &&
            e.impact !== "medium" &&
            "bg-info/55",
        )}
      />

      <div
        className={cn(
          "grid grid-cols-1 gap-1.5 sm:items-center sm:gap-2.5",
          compact
            ? "sm:grid-cols-[11rem_minmax(0,1fr)_4.5rem_4.5rem_5.25rem_2.25rem]"
            : "sm:grid-cols-[14.5rem_minmax(0,1fr)_5.25rem_5.25rem_6.25rem_2.5rem]",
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
            "min-w-0 pl-1.5 sm:pl-1 flex items-center gap-2 font-mono text-xs tabular-nums whitespace-nowrap",
            onInspectEvent && showTime && "cursor-pointer hover:text-info transition-colors",
          )}
        >
          {showTime ? (
            <>
              <span className="font-semibold text-[13px] text-primary">
                {short.utc7.replace(/^.*?,\s*/, "")}
              </span>
              {!compact ? (
                <span className="text-xs text-muted-foreground/80">
                  {short.utc.replace(/^.*?,\s*/, "")}
                </span>
              ) : null}
              <span
                className={cn(
                  "ml-auto sm:ml-0 rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0",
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
            <span
              className="inline-flex items-center pl-2 text-muted-foreground/45"
              aria-hidden
            >
              <span className="size-1.5 rounded-full bg-border" />
            </span>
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
                className="h-auto min-w-0 justify-start gap-2 rounded-lg pl-1.5 sm:pl-0 pr-1.5 py-0.5 text-left font-normal hover:not-disabled:bg-accent/40"
              >
                <span
                  className={cn("size-2.5 rounded-full shrink-0", impactDotClass(e.impact))}
                  aria-label={e.impact}
                />
                <Badge
                  variant="secondary"
                  size="sm"
                  className="rounded-md font-mono text-xs font-bold tracking-wide shrink-0"
                >
                  {e.currency}
                </Badge>
                <span className="truncate text-[13.5px] font-medium tracking-tight text-foreground leading-snug">
                  {e.title}
                </span>
                {(e.status === "live" || e.isNext) && (
                  <Badge
                    variant={e.status === "live" ? "warning" : "info"}
                    size="sm"
                    className="shrink-0 rounded-full font-semibold uppercase"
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
        <div className="grid grid-cols-3 gap-2 border-t border-border/40 pt-1.5 pl-1.5 sm:contents sm:border-0 sm:pt-0 sm:pl-0">
          <div className="min-w-0 sm:text-right">
            <span className="block text-[11px] uppercase text-muted-foreground sm:hidden">
              {t.calendar.previous}
            </span>
            <span className="block truncate font-mono text-[13px] tabular-nums text-muted-foreground">
              {prevText}
            </span>
          </div>

          <div className="min-w-0 sm:text-right">
            <span className="block text-[11px] uppercase text-muted-foreground sm:hidden">
              {t.calendar.forecast}
            </span>
            <span className="block truncate font-mono text-[13px] tabular-nums text-foreground/90">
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
                  "truncate font-mono text-[13px] tabular-nums",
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
                    "shrink-0 font-mono text-xs font-semibold tabular-nums",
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
            search={{ q: `/plan ${e.currency} news ${e.title}` }}
            className="inline-flex size-7 items-center justify-center rounded-lg border border-border/50 bg-muted/25 text-muted-foreground transition-colors hover:border-primary/45 hover:bg-primary/15 hover:text-primary"
            title={isVi ? `Hỏi AI ${e.currency} ${e.title}` : `Plan AI ${e.currency} ${e.title}`}
          >
            <MessageSquareIcon className="size-3.5" />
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
    <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-card px-4 py-2 text-xs">
      <div className="flex flex-wrap items-center gap-2 min-w-0">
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
      className="flex items-center gap-2.5 bg-primary/[0.06] border-b border-primary/25 px-4 py-1"
    >
      <span className="font-mono text-[11px] font-bold tracking-widest uppercase text-primary">
        {isVi ? "BÂY GIỜ" : "NOW"}
      </span>
      <span className="h-px flex-1 bg-primary/30" />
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
        "hidden sm:grid items-center gap-2.5 border-b border-border/60 bg-muted/20 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground shrink-0",
        compact
          ? "sm:grid-cols-[11rem_minmax(0,1fr)_4.5rem_4.5rem_5.25rem_2.25rem]"
          : "sm:grid-cols-[14.5rem_minmax(0,1fr)_5.25rem_5.25rem_6.25rem_2.5rem]",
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
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 bg-muted/20 px-4 py-2 text-xs shrink-0">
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

      {/* Single-Column Table Header */}
      <div className="hidden md:grid grid-cols-1 shrink-0">
        {renderColumnHeader(false)}
      </div>

      {/* Scrollable Timeline Viewport */}
      <div className="flex flex-col md:flex-1 md:min-h-0 md:overflow-y-auto scrollbar-thin bg-background">
        <div className="md:hidden">
          {renderColumnHeader(false)}
        </div>
        {visibleGroups.map(renderGroupMobile)}

        {recentPastHighlights.length > 0 ? (
          <div className="border-t border-border/60 bg-background mt-2">
            <div className="flex items-center justify-between gap-2 border-b border-border/50 bg-card px-4 py-2 text-xs">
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
    </div>
  );
}
