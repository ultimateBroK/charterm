import { cacheGet, cacheSet } from "../cache";
import { fetchFxEmpireCalendar } from "./fxempire-client";
import {
  FfRawEventSchema,
  normalizeImpact,
  type CalendarEvent,
  type CalendarImpact,
} from "./schema";
import { mapCountryToCurrency } from "./map-currency";

const FF_WEEKLY_URL = "https://nfs.faireconomy.media/ff_calendar_thisweek.json";
const CACHE_KEY = "ff_calendar_thisweek_v1";
const TTL_MS = 30 * 60 * 1000; // 30 minutes — respect FF rate limits

export type EconomicCalendarResult = {
  /** fxempire preferred (has Actual); FF weekly has no Actual field */
  source: "fxempire" | "forexfactory-weekly";
  fetchedAt: string;
  cached: boolean;
  from: string;
  to: string;
  events: CalendarEvent[];
  totalRaw: number;
};

let inflight: Promise<EconomicCalendarResult> | null = null;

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

async function fetchRaw(): Promise<unknown> {
  const res = await fetch(FF_WEEKLY_URL, {
    headers: { Accept: "application/json" },
    // Next.js fetch cache off — we use own cache
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Forex Factory calendar HTTP ${res.status}`);
  }
  return res.json();
}

function parseEvents(raw: unknown): CalendarEvent[] {
  if (!Array.isArray(raw)) return [];
  const out: CalendarEvent[] = [];
  for (const item of raw) {
    const parsed = FfRawEventSchema.safeParse(item);
    if (!parsed.success) continue;
    const e = parsed.data;
    out.push({
      title: e.title,
      currency: mapCountryToCurrency(e.country),
      at: new Date(e.date).toISOString(),
      impact: normalizeImpact(e.impact),
      forecast: e.forecast || undefined,
      previous: e.previous || undefined,
      actual: e.actual || undefined,
    });
  }
  return out.sort((a, b) => a.at.localeCompare(b.at));
}

async function fetchForexFactoryWeek(options?: {
  bypassCache?: boolean;
}): Promise<EconomicCalendarResult | { error: string }> {
  if (!options?.bypassCache) {
    const hit = cacheGet<EconomicCalendarResult>(CACHE_KEY);
    if (hit) return { ...hit, cached: true };
  }

  if (inflight) {
    try {
      return await inflight;
    } catch (e) {
      return {
        error: e instanceof Error ? e.message : "Calendar fetch failed",
      };
    }
  }

  inflight = (async () => {
    const raw = await fetchRaw();
    const events = parseEvents(raw);
    const times = events.map((e) => e.at).filter(Boolean);
    const result: EconomicCalendarResult = {
      source: "forexfactory-weekly",
      fetchedAt: new Date().toISOString(),
      cached: false,
      from: times[0] ?? new Date().toISOString(),
      to: times[times.length - 1] ?? new Date().toISOString(),
      events,
      totalRaw: Array.isArray(raw) ? raw.length : 0,
    };
    cacheSet(CACHE_KEY, result, TTL_MS);
    return result;
  })();

  try {
    return await inflight;
  } catch (e) {
    return {
      error:
        e instanceof Error
          ? `Không lấy được lịch FF: ${e.message}`
          : "Không lấy được lịch kinh tế.",
    };
  } finally {
    inflight = null;
  }
}

/**
 * Preferred: FXEmpire (includes Actual after release).
 * Fallback: Forex Factory weekly JSON (Forecast + Previous only — no Actual).
 */
export async function fetchEconomicCalendar(options?: {
  bypassCache?: boolean;
}): Promise<EconomicCalendarResult | { error: string }> {
  const primary = await fetchFxEmpireCalendar({
    bypassCache: options?.bypassCache,
  });
  if (!("error" in primary)) {
    return {
      source: "fxempire",
      fetchedAt: primary.fetchedAt,
      cached: primary.cached,
      from: primary.from,
      to: primary.to,
      events: primary.events,
      totalRaw: primary.totalRaw,
    };
  }

  const fallback = await fetchForexFactoryWeek(options);
  if (!("error" in fallback)) return fallback;

  return {
    error: `${primary.error} · fallback: ${fallback.error}`,
  };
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
    // Date-only → start of UTC day
    const t = new Date(
      raw.length <= 10 ? `${raw}T00:00:00.000Z` : raw,
    ).getTime();
    if (!Number.isNaN(t)) {
      list = list.filter((e) => new Date(e.at).getTime() >= t);
    }
  }
  if (filters?.to) {
    const raw = filters.to.trim();
    // Date-only → end of UTC day (include all events that day)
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
  const lines = head.map(
    (e) =>
      `${e.at.slice(0, 16)} ${e.currency} ${e.impact.toUpperCase()} ${e.title}` +
      (e.actual ? ` a=${e.actual}` : "") +
      (e.forecast ? ` f=${e.forecast}` : "") +
      (e.previous ? ` p=${e.previous}` : ""),
  );
  return [
    label ?? "Economic calendar",
    `events=${events.length} high=${high.length}`,
    ...lines,
  ].join(" | ");
}
