import { cacheGet, cacheSet } from "../cache";
import { mapCountryToCurrency } from "./map-currency";
import {
  hasPendingRelease,
  type CalendarEvent,
  type CalendarImpact,
} from "./schema";
import { resolveCalendarWeekWindow } from "./week-window";

const BASE = "https://biquote.io/api/calendar";
const BQ_COUNTRIES = "US,EU,DE,FR,IT,ES,GB,JP,CA,AU,NZ,CH,CN";
export const BIQUOTE_CACHE_KEY = "biquote_calendar_week_v1";
const TTL_MS = 10 * 60 * 1000;
const PAST_WEEK_TTL_MS = 6 * 3600 * 1000;

export type BiquoteCalendarResult = {
  source: "biquote";
  fetchedAt: string;
  cached: boolean;
  from: string;
  to: string;
  events: CalendarEvent[];
  totalRaw: number;
};

type RawBiquoteEvent = {
  id?: string;
  time?: string;
  countryCode?: string;
  currency?: string;
  name?: string;
  importance?: string;
  unit?: string | null;
  multiplier?: string | null;
  digits?: number | null;
  actual?: number | string | null;
  forecast?: number | string | null;
  previous?: number | string | null;
};

const inflightMap = new Map<string, Promise<BiquoteCalendarResult>>();

function impactFromImportance(imp: unknown): CalendarImpact {
  const s = typeof imp === "string" ? imp.trim().toLowerCase() : "";
  if (s === "high") return "high";
  if (s === "medium" || s === "med") return "medium";
  if (s === "low") return "low";
  if (s === "holiday") return "holiday";
  return "unknown";
}

function multiplierSuffix(mult?: string | null): string {
  const m = mult?.trim().toLowerCase() ?? "";
  if (m === "thousands" || m === "k") return "K";
  if (m === "millions" || m === "m") return "M";
  if (m === "billions" || m === "b") return "B";
  return "";
}

function formatBiquoteMetric(
  value: unknown,
  unit?: string | null,
  multiplier?: string | null,
): string | undefined {
  if (value == null || value === "") return undefined;
  const raw = typeof value === "number" ? value : Number(String(value).trim());
  const numStr = Number.isFinite(raw) ? String(raw) : String(value).trim();
  if (!numStr) return undefined;

  const u = unit?.trim().toLowerCase() ?? "";
  if (u === "percent" || u === "%") {
    return `${numStr}%`;
  }
  const suffix = multiplierSuffix(multiplier);
  const prefix = u === "usd" || u === "$" ? "$" : "";
  return `${prefix}${numStr}${suffix}`;
}

function parseBiquoteEvent(raw: RawBiquoteEvent): CalendarEvent | null {
  if (!raw?.time || !raw?.name) return null;
  const at = new Date(raw.time);
  if (Number.isNaN(at.getTime())) return null;

  const rawCurrency = raw.currency?.trim();
  const currency = rawCurrency
    ? rawCurrency.toUpperCase()
    : mapCountryToCurrency(raw.countryCode ?? "");

  return {
    title: raw.name.trim(),
    currency,
    at: at.toISOString(),
    impact: impactFromImportance(raw.importance),
    forecast: formatBiquoteMetric(raw.forecast, raw.unit, raw.multiplier),
    previous: formatBiquoteMetric(raw.previous, raw.unit, raw.multiplier),
    actual: formatBiquoteMetric(raw.actual, raw.unit, raw.multiplier),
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
 * Fetch economic calendar week from Biquote's keyless JSON API.
 */
export async function fetchBiquoteCalendar(options?: {
  bypassCache?: boolean;
  dateFrom?: string;
  dateTo?: string;
  weekOffset?: number;
}): Promise<BiquoteCalendarResult | { error: string }> {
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
    ? BIQUOTE_CACHE_KEY
    : `${BIQUOTE_CACHE_KEY}:${dateFrom}_${dateTo}`;
  const isHistoricalRange = dateTo < new Date().toISOString().slice(0, 10);

  if (!options?.bypassCache) {
    const hit = cacheGet<BiquoteCalendarResult>(cacheKey);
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
        error: e instanceof Error ? e.message : "Biquote calendar fetch failed",
      };
    }
  }

  const promise = (async (): Promise<BiquoteCalendarResult> => {
    const url = new URL(BASE);
    url.searchParams.set("from", `${dateFrom}T00:00:00Z`);
    url.searchParams.set("to", `${dateTo}T23:59:59Z`);
    url.searchParams.set("countries", BQ_COUNTRIES);
    url.searchParams.set("limit", "500");

    const res = await fetch(url.toString(), {
      headers: {
        Accept: "application/json",
        "User-Agent":
          "Mozilla/5.0 (compatible; ResearchDesk/1.0; +local economic calendar)",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      throw new Error(`Biquote calendar HTTP ${res.status}`);
    }

    const body = (await res.json()) as RawBiquoteEvent[];
    const rawList = Array.isArray(body) ? body : [];
    const seen = new Set<string>();
    const events: CalendarEvent[] = [];

    for (const raw of rawList) {
      const ev = parseBiquoteEvent(raw);
      if (!ev) continue;
      const dedupeKey = `${ev.at}|${ev.currency}|${ev.title}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      events.push(ev);
    }

    events.sort((a, b) => a.at.localeCompare(b.at));

    const result: BiquoteCalendarResult = {
      source: "biquote",
      fetchedAt: new Date().toISOString(),
      cached: false,
      from: events[0]?.at ?? `${dateFrom}T00:00:00Z`,
      to: events[events.length - 1]?.at ?? `${dateTo}T23:59:59Z`,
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
      error: e instanceof Error ? e.message : "Biquote calendar fetch failed",
    };
  } finally {
    inflightMap.delete(cacheKey);
  }
}
