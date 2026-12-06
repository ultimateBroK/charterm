import { cacheGet, cacheSet } from "../cache";
import { mapCountryToCurrency } from "./map-currency";
import {
  hasPendingRelease,
  type CalendarEvent,
  type CalendarImpact,
} from "./schema";
import { resolveCalendarWeekWindow } from "./week-window";

const BASE = "https://economic-calendar.tradingview.com/events";
const TV_COUNTRIES = "US,EU,DE,FR,IT,ES,GB,JP,CA,AU,NZ,CH,CN";
export const TRADINGVIEW_CACHE_KEY = "tradingview_calendar_week_v1";
const TTL_MS = 10 * 60 * 1000;
const PAST_WEEK_TTL_MS = 6 * 3600 * 1000;

export type TradingViewCalendarResult = {
  source: "tradingview";
  fetchedAt: string;
  cached: boolean;
  from: string;
  to: string;
  events: CalendarEvent[];
  totalRaw: number;
};

type RawTvEvent = {
  id?: string;
  title?: string;
  country?: string;
  currency?: string;
  importance?: number;
  date?: string;
  actual?: number | string | null;
  forecast?: number | string | null;
  previous?: number | string | null;
  unit?: string | null;
  scale?: string | null;
};

type RawTvResponse = {
  status?: string;
  result?: RawTvEvent[];
};

const inflightMap = new Map<string, Promise<TradingViewCalendarResult>>();

function impactFromImportance(imp: unknown): CalendarImpact {
  if (imp === 1) return "high";
  if (imp === 0) return "medium";
  if (imp === -1) return "low";
  return "unknown";
}

function formatTvMetric(
  value: unknown,
  unit?: string | null,
  scale?: string | null,
): string | undefined {
  if (value == null || value === "") return undefined;
  const raw = typeof value === "number" ? value : Number(String(value).trim());
  const numStr = Number.isFinite(raw) ? String(raw) : String(value).trim();
  if (!numStr) return undefined;

  const cleanUnit = unit?.trim() ?? "";
  const cleanScale = scale?.trim().toUpperCase() ?? "";
  const scaleSuffix =
    cleanScale === "K" || cleanScale === "M" || cleanScale === "B"
      ? cleanScale
      : "";

  if (cleanUnit === "%") {
    return `${numStr}%`;
  }
  const prefix = cleanUnit === "$" ? "$" : "";
  return `${prefix}${numStr}${scaleSuffix}`;
}

function parseTvEvent(raw: RawTvEvent): CalendarEvent | null {
  if (!raw?.date || !raw?.title) return null;
  const at = new Date(raw.date);
  if (Number.isNaN(at.getTime())) return null;

  const rawCurrency = raw.currency?.trim();
  const currency = rawCurrency
    ? rawCurrency.toUpperCase()
    : mapCountryToCurrency(raw.country ?? "");

  return {
    title: raw.title.trim(),
    currency,
    at: at.toISOString(),
    impact: impactFromImportance(raw.importance),
    forecast: formatTvMetric(raw.forecast, raw.unit, raw.scale),
    previous: formatTvMetric(raw.previous, raw.unit, raw.scale),
    actual: formatTvMetric(raw.actual, raw.unit, raw.scale),
  };
}

function weekBounds(now = new Date()): { from: string; to: string } {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const d = now.getUTCDate();
  const from = new Date(Date.UTC(y, m, d - 1));
  const to = new Date(Date.UTC(y, m, d + 6));
  return {
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
  };
}

/**
 * Fetch economic calendar week from TradingView's open JSON feed.
 */
export async function fetchTradingViewCalendar(options?: {
  bypassCache?: boolean;
  dateFrom?: string;
  dateTo?: string;
  weekOffset?: number;
}): Promise<TradingViewCalendarResult | { error: string }> {
  const hasExplicitRange = Boolean(options?.dateFrom || options?.dateTo);
  const weekOffset = options?.weekOffset ?? 0;
  const win = resolveCalendarWeekWindow(weekOffset);
  const bounds = weekBounds();

  const dateFrom =
    options?.dateFrom ?? (weekOffset !== 0 ? win.dateFrom : bounds.from);
  const dateTo =
    options?.dateTo ?? (weekOffset !== 0 ? win.dateTo : bounds.to);

  const isDefaultCurrentWeek = !hasExplicitRange && win.isCurrentWeek;
  const cacheKey = isDefaultCurrentWeek
    ? TRADINGVIEW_CACHE_KEY
    : `${TRADINGVIEW_CACHE_KEY}:${dateFrom}_${dateTo}`;
  const isHistoricalRange = dateTo < new Date().toISOString().slice(0, 10);

  if (!options?.bypassCache) {
    const hit = cacheGet<TradingViewCalendarResult>(cacheKey);
    if (hit && (isHistoricalRange || !hasPendingRelease(hit.events))) {
      return { ...hit, cached: true };
    }
  }

  const existingInflight = inflightMap.get(cacheKey);
  if (existingInflight) {
    try {
      return await existingInflight;
    } catch (e) {
      return {
        error: e instanceof Error ? e.message : "TradingView calendar fetch failed",
      };
    }
  }

  const promise = (async (): Promise<TradingViewCalendarResult> => {
    const url = new URL(BASE);
    url.searchParams.set("from", `${dateFrom}T00:00:00.000Z`);
    url.searchParams.set("to", `${dateTo}T23:59:59.999Z`);
    url.searchParams.set("countries", TV_COUNTRIES);

    const res = await fetch(url.toString(), {
      headers: {
        Accept: "application/json",
        Origin: "https://www.tradingview.com",
        Referer: "https://www.tradingview.com/",
        "User-Agent":
          "Mozilla/5.0 (compatible; ResearchDesk/1.0; +local economic calendar)",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      throw new Error(`TradingView calendar HTTP ${res.status}`);
    }

    const body = (await res.json()) as RawTvResponse;
    const rawList = Array.isArray(body?.result) ? body.result : [];
    const seen = new Set<string>();
    const events: CalendarEvent[] = [];

    for (const raw of rawList) {
      const ev = parseTvEvent(raw);
      if (!ev) continue;
      const dedupeKey = `${ev.at}|${ev.currency}|${ev.title}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      events.push(ev);
    }

    events.sort((a, b) => a.at.localeCompare(b.at));

    const result: TradingViewCalendarResult = {
      source: "tradingview",
      fetchedAt: new Date().toISOString(),
      cached: false,
      from: events[0]?.at ?? `${dateFrom}T00:00:00.000Z`,
      to: events[events.length - 1]?.at ?? `${dateTo}T23:59:59.999Z`,
      events,
      totalRaw: rawList.length,
    };

    cacheSet(
      cacheKey,
      result,
      isHistoricalRange ? PAST_WEEK_TTL_MS : TTL_MS,
    );
    return result;
  })();

  inflightMap.set(cacheKey, promise);
  try {
    return await promise;
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "TradingView calendar fetch failed",
    };
  } finally {
    inflightMap.delete(cacheKey);
  }
}
