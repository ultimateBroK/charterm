"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/panelui/button";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  MessageSquareIcon,
} from "lucide-react";
import {
  classifyCalendarEventSession,
  computeNewsSurprise,
} from "@/lib/desk/macro-timeline";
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
  source?: "forexfactory" | "fxempire";
};

export const DEFAULT_CALENDAR_FILTER_STATE: CalendarFilterState = {
  impacts: ["medium", "high"],
  currencies: ["USD", "EUR", "GBP", "JPY"],
  source: "forexfactory",
};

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
        source: "forexfactory",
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
    const source =
      parsed?.source === "fxempire" || parsed?.source === "forexfactory"
        ? parsed.source
        : "forexfactory";
    return {
      impacts: impacts.length ? impacts : ["medium", "high"],
      currencies: currencies.length ? currencies : ["USD", "EUR", "GBP", "JPY"],
      source,
    };
  } catch {
    return {
      impacts: ["medium", "high"],
      currencies: ["USD", "EUR", "GBP", "JPY"],
      source: "forexfactory",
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
}: {
  e: Enriched;
  nowMs: number;
  showTime?: boolean;
}) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const [expanded, setExpanded] = useState(false);
  const short = formatEventTimeShortPair(e.at);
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
        "group relative border-b border-border/60 px-3 py-1.5 last:border-0",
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

      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-[10.5rem_minmax(0,1fr)_5rem_5rem_6.25rem_2.25rem] sm:items-center sm:gap-2">
        {/* Col 1: Time (UTC+7 / UTC) */}
        <div className="min-w-0 pl-1.5 sm:pl-1 flex items-center gap-1.5 font-mono text-[11px] tabular-nums whitespace-nowrap">
          {showTime ? (
            <>
              <span className="font-semibold text-[13px] text-primary">
                {short.utc7.replace(/^.*?,\s*/, "")}
              </span>
              <span className="text-[11px] text-muted-foreground/80">
                {short.utc.replace(/^.*?,\s*/, "")}
              </span>
              <span
                className={cn(
                  "ml-auto sm:ml-0 rounded px-1.5 py-0 text-[11px] font-medium",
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

        {/* Col 2: Event (impact dot + ccy + title) */}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setExpanded((v) => !v)}
          title={rowTitle}
          className="h-auto min-w-0 justify-start gap-2 rounded-md pl-1.5 sm:pl-0 pr-1.5 py-0.5 text-left font-normal hover:not-disabled:bg-accent/40"
        >
          <span
            className={cn("size-2 rounded-full shrink-0", impactDotClass(e.impact))}
            aria-label={e.impact}
          />
          <span className="rounded bg-muted/80 px-1.5 py-0 font-mono text-[11px] font-bold tracking-wide shrink-0">
            {e.currency}
          </span>
          <span className="truncate text-[13px] font-medium tracking-tight text-foreground/95 leading-snug">
            {e.title}
          </span>
          {(e.status === "live" || e.isNext) && (
            <span
              className={cn(
                "shrink-0 rounded px-1.5 py-0 text-[11px] font-semibold uppercase",
                e.status === "live"
                  ? "bg-warn/15 text-warn"
                  : "bg-primary/15 text-primary",
              )}
            >
              {statusLabel}
            </span>
          )}
        </Button>

        {/* Col 3, 4 & 5: Previous, Forecast & Actual */}
        <div className="grid grid-cols-3 gap-2 border-t border-border/40 pt-1 pl-1.5 sm:contents sm:border-0 sm:pt-0 sm:pl-0">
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
            <span className="block truncate font-mono text-[13px] tabular-nums text-foreground/85">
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
              {surprise ? (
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

        {/* Col 5: AI Copilot */}
        <div className="flex items-center justify-end">
          <Link
            to="/chat"
            search={{ q: `/plan-news ${e.currency} ${e.title}` }}
            className="inline-flex size-7 items-center justify-center rounded-md border border-border/40 bg-muted/20 text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/15 hover:text-primary"
            title={isVi ? `Hỏi AI ${e.currency} ${e.title}` : `Plan AI ${e.currency} ${e.title}`}
          >
            <MessageSquareIcon className="size-3.5" />
          </Link>
        </div>
      </div>

      {expanded ? (
        <div className="mt-1.5 ml-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md border border-border/50 bg-muted/20 px-2.5 py-1 text-[11px] text-muted-foreground">
          <span>
            {t.calendar.previous}:{" "}
            <strong className="font-mono text-foreground">{prevText}</strong>
          </span>
          <span
            className={cn(
              "rounded border px-1.5 py-0 font-semibold uppercase",
              impactBadgeClass(e.impact),
            )}
          >
            {e.impact}
          </span>
          {sessionTag ? (
            <span className="font-mono text-info">{sessionTag}</span>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

export function CalendarTimeline({
  events,
  nowMs,
  emptyLabel,
  selectedDay = "all",
  onSelectDay,
  collapsePastGroups = true,
  className,
}: {
  events: Enriched[];
  nowMs: number;
  emptyLabel: string;
  selectedDay?: string;
  onSelectDay?: (dayKey: string) => void;
  collapsePastGroups?: boolean;
  className?: string;
}) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const [internalDay, setInternalDay] = useState<string>("all");
  const [pastExpanded, setPastExpanded] = useState(false);
  const [scrollHint, setScrollHint] = useState<{ up: boolean; down: boolean }>({
    up: false,
    down: false,
  });
  const scrollBoxRef = useRef<HTMLDivElement>(null);

  const updateScrollHint = useCallback(() => {
    const el = scrollBoxRef.current;
    if (!el) return;
    const up = el.scrollTop > 4;
    const down = el.scrollTop + el.clientHeight < el.scrollHeight - 4;
    setScrollHint((prev) =>
      prev.up === up && prev.down === down ? prev : { up, down },
    );
  }, []);

  const activeDayInput = onSelectDay ? selectedDay : internalDay;
  const setDay = onSelectDay ?? setInternalDay;

  const groups = useMemo(() => {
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
          pastGroups: [] as typeof groups,
          currentAndFutureGroups: filteredGroups,
          pastEventCount: 0,
          pastRangeLabel: "",
        };
      }

      const firstLiveIdx = filteredGroups.findIndex((g) => !g.allPast);
      if (firstLiveIdx <= 0) {
        return {
          pastGroups: [] as typeof groups,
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

  useEffect(() => {
    const box = scrollBoxRef.current;
    if (!box) return;
    updateScrollHint();
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => updateScrollHint())
        : null;
    ro?.observe(box);
    return () => ro?.disconnect();
  }, [events.length, activeDayKey, pastExpanded, updateScrollHint]);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      !window.matchMedia("(min-width: 1024px)").matches
    ) {
      return;
    }
    const box = scrollBoxRef.current;
    if (!box) return;
    const id = globalThis.setTimeout(() => {
      const target = box.querySelector<HTMLElement>("#cal-next");
      if (!target) return;
      const boxRect = box.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      if (targetRect.top < boxRect.top || targetRect.bottom > boxRect.bottom) {
        const offset = targetRect.top - boxRect.top - box.clientHeight * 0.2;
        box.scrollBy({ top: offset, behavior: "smooth" });
      }
      updateScrollHint();
    }, 80);
    return () => globalThis.clearTimeout(id);
  }, [events.length, activeDayKey, updateScrollHint]);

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

  const firstNowEvent = useMemo(() => {
    for (const g of currentAndFutureGroups) {
      const match = g.events.find((e) => e.status !== "past");
      if (match) return match;
    }
    return null;
  }, [currentAndFutureGroups]);

  const renderGroup = (g: (typeof groups)[number]) => (
    <div key={g.key}>
      <div className="sticky top-0 z-[1] flex items-center justify-between gap-2 border-b border-border bg-card px-3 py-1 text-[11px]">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-primary">
            {g.heading.utc7} {LABEL_UTC7}
          </span>
          <span className="text-muted-foreground">
            · {g.heading.utc} {LABEL_UTC}
          </span>
        </div>
        <div className="tabular-nums text-muted-foreground">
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
      <ul>
        {g.events.map((e, i) => {
          const showTime = i === 0 || g.events[i - 1]?.at !== e.at;
          const showNowLine =
            e === firstNowEvent &&
            (pastEventCount > 0 || (i > 0 && g.events[i - 1]?.status === "past"));
          return (
            <Fragment key={`${e.at}-${e.currency}-${e.title}-${i}`}>
              {showNowLine ? (
                <li
                  aria-hidden
                  className="flex items-center gap-2 bg-primary/[0.06] border-b border-primary/25 px-3 py-0.5"
                >
                  <span className="font-mono text-[11px] font-bold tracking-widest uppercase text-primary">
                    {isVi ? "BÂY GIỜ" : "NOW"}
                  </span>
                  <span className="h-px flex-1 bg-primary/25" />
                </li>
              ) : null}
              <EventRow
                e={e}
                nowMs={nowMs}
                showTime={showTime}
              />
            </Fragment>
          );
        })}
      </ul>
    </div>
  );

  return (
    <div
      className={cn(
        "flex flex-col lg:flex-1 lg:min-h-0 lg:overflow-hidden",
        className,
      )}
    >
      {/* 6-Column Sticky Table Header (Desktop) */}
      <div className="hidden sm:grid sm:grid-cols-[10.5rem_minmax(0,1fr)_5rem_5rem_6.25rem_2.25rem] items-center gap-2 border-b border-border/60 bg-muted/20 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground shrink-0">
        <span className="pl-1">
          {LABEL_UTC7} / {LABEL_UTC}
        </span>
        <span>{isVi ? "Sự kiện" : "Event"}</span>
        <span className="text-right">{t.calendar.previous}</span>
        <span className="text-right">{t.calendar.forecast}</span>
        <span className="text-right">{t.calendar.actual}</span>
        <span className="text-right">AI</span>
      </div>

      {/* Scoped Scroll Container with Scrollability Shadows */}
      <div className="relative flex flex-col lg:flex-1 lg:min-h-0">
        {scrollHint.up ? (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 z-10 h-3 bg-gradient-to-b from-black/35 to-transparent"
          />
        ) : null}
        <div
          ref={scrollBoxRef}
          onScroll={updateScrollHint}
          className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto scrollbar-thin"
        >
        {activeDayKey !== "all" ? (
          <div className="flex items-center justify-between border-b border-border/50 bg-muted/15 px-3 py-1 text-[11px]">
            <span className="text-muted-foreground">
              {isVi ? "Đang lọc 1 ngày" : "Filtered to 1 day"}
            </span>
            <Button
              variant="link"
              size="sm"
              onClick={() => setDay("all")}
              className="h-auto p-0 text-[11px] font-semibold text-primary"
            >
              {isVi ? "Hiện cả tuần" : "Show all days"}
            </Button>
          </div>
        ) : null}

        {pastEventCount > 0 ? (
          <div className="border-b border-border/60 bg-muted/15">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setPastExpanded((v) => !v)}
              className="h-auto w-full justify-start rounded-none gap-2 px-3 py-1.5 text-left text-[11px] font-medium text-muted-foreground hover:not-disabled:text-foreground hover:not-disabled:bg-transparent"
            >
              {pastExpanded ? (
                <ChevronDownIcon className="size-3.5 shrink-0" />
              ) : (
                <ChevronRightIcon className="size-3.5 shrink-0" />
              )}
              <span>
                {isVi
                  ? `${pastEventCount} tin đã qua${pastRangeLabel ? ` (${pastRangeLabel})` : ""} — bấm để ${pastExpanded ? "thu gọn" : "mở"}`
                  : `${pastEventCount} past events${pastRangeLabel ? ` (${pastRangeLabel})` : ""} — click to ${pastExpanded ? "collapse" : "expand"}`}
              </span>
            </Button>
            {pastExpanded ? pastGroups.map(renderGroup) : null}
          </div>
        ) : null}

        {currentAndFutureGroups.map(renderGroup)}
        </div>
        {scrollHint.down ? (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end justify-center h-6 bg-gradient-to-t from-card via-card/80 to-transparent pb-0.5"
          >
            <span className="font-mono text-[11px] font-medium text-muted-foreground">
              {isVi ? "↓ Cuộn xem thêm" : "↓ Scroll for more"}
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
