import { cacheGetStale } from "../cache";
import { BIQUOTE_CACHE_KEY, fetchBiquoteCalendar } from "./biquote-client";
import { FXEMPIRE_CACHE_KEY, fetchFxEmpireCalendar } from "./fxempire-client";
import {
  TRADINGVIEW_CACHE_KEY,
  fetchTradingViewCalendar,
} from "./tradingview-client";
import type { CalendarEvent, CalendarImpact } from "./schema";
import { clampWeekOffset, resolveCalendarWeekWindow } from "./week-window";

const STALE_MAX_AGE_MS = 12 * 3600_000;
const FAILURE_BACKOFF_MS = 60_000;
const lastFailureByWeek = new Map<number, number>();

export type CalendarPreferredSource = "tradingview" | "biquote" | "fxempire";

export type EconomicCalendarResult = {
  /** tradingview | biquote | fxempire */
  source: CalendarPreferredSource;
  fetchedAt: string;
  cached: boolean;
  from: string;
  to: string;
  events: CalendarEvent[];
  totalRaw: number;
  /** True when served from last-good cache because every upstream failed. */
  stale?: boolean;
};

function impactRank(i: CalendarImpact): number {
  switch (i) {
    case "high":
      return 3;
    case "medium":
      return 2;
    case "low":
      return 1;
    case "holiday":
      return 0;
    default:
      return -1;
  }
}

/** Newest cached calendar (any source, any age ≤ 12h), flagged stale. */
export function readStaleCalendar(
  now = Date.now(),
  weekOffset = 0,
): EconomicCalendarResult | null {
  const offset = clampWeekOffset(weekOffset);
  const win = resolveCalendarWeekWindow(offset, new Date(now));
  const keys =
    offset === 0
      ? [TRADINGVIEW_CACHE_KEY, BIQUOTE_CACHE_KEY, FXEMPIRE_CACHE_KEY]
      : [
          `${TRADINGVIEW_CACHE_KEY}:${win.dateFrom}_${win.dateTo}`,
          `${BIQUOTE_CACHE_KEY}:${win.dateFrom}_${win.dateTo}`,
          `${FXEMPIRE_CACHE_KEY}:${win.dateFrom}_${win.dateTo}`,
        ];
  let best: EconomicCalendarResult | null = null;
  let bestAt = -Infinity;
  for (const key of keys) {
    const v = cacheGetStale<EconomicCalendarResult>(key);
    if (!v || !Array.isArray(v.events)) continue;
    const at = Date.parse(v.fetchedAt);
    if (Number.isNaN(at) || now - at > STALE_MAX_AGE_MS) continue;
    if (at > bestAt) {
      best = v;
      bestAt = at;
    }
  }
  return best ? { ...best, cached: true, stale: true } : null;
}

/**
 * Preferred: TradingView (default), Biquote, or FXEmpire with automatic fallback
 * across all open feeds. When every source fails, serves the last good cache
 * (flagged stale) and suppresses upstream retries for FAILURE_BACKOFF_MS.
 */
export async function fetchEconomicCalendar(options?: {
  bypassCache?: boolean;
  preferredSource?: CalendarPreferredSource;
  weekOffset?: number;
}): Promise<EconomicCalendarResult | { error: string }> {
  const weekOffset = clampWeekOffset(options?.weekOffset ?? 0);
  const lastFail = lastFailureByWeek.get(weekOffset) ?? 0;

  if (!options?.bypassCache && Date.now() - lastFail < FAILURE_BACKOFF_MS) {
    const s = readStaleCalendar(Date.now(), weekOffset);
    if (s) return s;
  }

  const sourceOpts = {
    bypassCache: options?.bypassCache,
    weekOffset,
  };
  const pref = options?.preferredSource ?? "tradingview";

  type AttemptFn = (opts?: {
    bypassCache?: boolean;
    weekOffset?: number;
  }) => Promise<EconomicCalendarResult | { error: string }>;

  const orderedByPref: Record<CalendarPreferredSource, AttemptFn[]> = {
    tradingview: [fetchTradingViewCalendar, fetchFxEmpireCalendar, fetchBiquoteCalendar],
    biquote: [fetchBiquoteCalendar, fetchTradingViewCalendar, fetchFxEmpireCalendar],
    fxempire: [fetchFxEmpireCalendar, fetchTradingViewCalendar, fetchBiquoteCalendar],
  };

  const attempts = orderedByPref[pref] ?? orderedByPref.tradingview;

  const errors: string[] = [];
  for (const attempt of attempts) {
    const r = await attempt(sourceOpts);
    if (!("error" in r)) {
      lastFailureByWeek.delete(weekOffset);
      return r;
    }
    errors.push(r.error);
  }

  lastFailureByWeek.set(weekOffset, Date.now());
  const s = readStaleCalendar(Date.now(), weekOffset);
  if (s) return s;
  return { error: errors.join(" · ") };
}

export function filterCalendarEvents(
  events: CalendarEvent[],
  filters?: {
    currencies?: string[];
    minImpact?: CalendarImpact;
    /** ISO date YYYY-MM-DD or full ISO — keep events on/after */
    from?: string;
    to?: string;
    limit?: number;
  },
): CalendarEvent[] {
  let list = events;
  if (filters?.currencies?.length) {
    const set = new Set(filters.currencies.map((c) => c.toUpperCase()));
    list = list.filter((e) => set.has(e.currency.toUpperCase()));
  }
  if (filters?.minImpact) {
    const min = impactRank(filters.minImpact);
    list = list.filter((e) => impactRank(e.impact) >= min);
  }
  if (filters?.from) {
    const raw = filters.from.trim();
    const t = new Date(
      raw.length <= 10 ? `${raw}T00:00:00.000Z` : raw,
    ).getTime();
    if (!Number.isNaN(t)) {
      list = list.filter((e) => new Date(e.at).getTime() >= t);
    }
  }
  if (filters?.to) {
    const raw = filters.to.trim();
    const t = new Date(
      raw.length <= 10 ? `${raw}T23:59:59.999Z` : raw,
    ).getTime();
    if (!Number.isNaN(t)) {
      list = list.filter((e) => new Date(e.at).getTime() <= t);
    }
  }
  if (filters?.limit && filters.limit > 0) {
    list = list.slice(0, filters.limit);
  }
  return list;
}

export function calendarModelBrief(events: CalendarEvent[], label?: string): string {
  const high = events.filter((e) => e.impact === "high");
  const head = high.slice(0, 8);
  const lines = head.map((e) => {
    let timeLabel = e.at.slice(0, 16);
    try {
      const d = new Date(e.at);
      if (!isNaN(d.getTime())) {
        const partsUTC = new Intl.DateTimeFormat("en-GB", {
          timeZone: "UTC",
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        }).formatToParts(d);
        const parts7 = new Intl.DateTimeFormat("en-GB", {
          timeZone: "Asia/Ho_Chi_Minh",
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        }).formatToParts(d);

        const dUtc = partsUTC.find((p) => p.type === "day")?.value;
        const mUtc = partsUTC.find((p) => p.type === "month")?.value;
        const yUtc = partsUTC.find((p) => p.type === "year")?.value;
        const hUtc = partsUTC.find((p) => p.type === "hour")?.value;
        const minUtc = partsUTC.find((p) => p.type === "minute")?.value;

        const d7 = parts7.find((p) => p.type === "day")?.value;
        const m7 = parts7.find((p) => p.type === "month")?.value;
        const h7 = parts7.find((p) => p.type === "hour")?.value;
        const min7 = parts7.find((p) => p.type === "minute")?.value;

        timeLabel = `${dUtc}/${mUtc}/${yUtc} ${hUtc}:${minUtc} UTC (${h7}:${min7} ${d7}/${m7} UTC+7)`;
      }
    } catch {
      /* fallback */
    }

    return (
      `${timeLabel} | ${e.currency} ${e.impact.toUpperCase()} | ${e.title}` +
      (e.actual ? ` a=${e.actual}` : "") +
      (e.forecast ? ` f=${e.forecast}` : "") +
      (e.previous ? ` p=${e.previous}` : "")
    );
  });
  return [
    label ?? "Economic calendar",
    `events=${events.length} high=${high.length}`,
    ...lines,
  ].join(" | ");
}
