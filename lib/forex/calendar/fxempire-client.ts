import { cacheGet, cacheSet } from "../cache";
import {
  hasPendingRelease,
  type CalendarEvent,
  type CalendarImpact,
} from "./schema";
import { mapCountryToCurrency } from "./map-currency";
import { resolveCalendarWeekWindow } from "./week-window";

/**
 * FXEmpire public calendar — includes Actual (unlike FF weekly export).
 * GET https://www.fxempire.com/api/v1/en/economic-calendar?dateFrom=&dateTo=&page=
 */
const BASE =
  "https://www.fxempire.com/api/v1/en/economic-calendar";
export const FXEMPIRE_CACHE_KEY = "fxempire_calendar_week_v2";
/** Shorter TTL so Actuals refresh after releases */
const TTL_MS = 10 * 60 * 1000;
const PAST_WEEK_TTL_MS = 6 * 3600 * 1000;
const MAX_PAGES = 16;
const PAGE_HINT = 50;

export type FxEmpireCalendarResult = {
  source: "fxempire";
  fetchedAt: string;
  cached: boolean;
  from: string;
  to: string;
  events: CalendarEvent[];
  totalRaw: number;
};

type RawEvent = {
  id?: number;
  date?: string;
  name?: string;
  impact?: number;
  country?: string;
  forecast?: string | null;
  previous?: string | null;
  actual?: string | number | null;
  revised?: string | null;
};

type RawDay = { day?: string; events?: RawEvent[] };
type RawResponse = {
  calendar?: RawDay[];
  range?: { start?: string; end?: string };
  last?: boolean;
};

const inflightMap = new Map<string, Promise<FxEmpireCalendarResult>>();

function impactFromRank(n: unknown): CalendarImpact {
  if (n === 3) return "high";
  if (n === 2) return "medium";
  if (n === 1) return "low";
  return "unknown";
}

function strField(v: unknown): string | undefined {
  if (v == null) return undefined;
  const s = String(v).trim();
  const lower = s.toLowerCase();
  if (
    !s ||
    lower === "null" ||
    lower === "none" ||
    lower === "undefined" ||
    s === "—" ||
    s === "-"
  ) {
    return undefined;
  }
  return s;
}

function weekBounds(now = new Date()): { from: string; to: string } {
  // Cover FF-style "this week": yesterday → +6d (UTC calendar days)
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

function parseEvent(raw: RawEvent): CalendarEvent | null {
  if (!raw?.date || !raw?.name) return null;
  const at = new Date(raw.date);
  if (Number.isNaN(at.getTime())) return null;
  const currency = mapCountryToCurrency(raw.country ?? "");
  return {
    title: raw.name.trim(),
    currency,
    at: at.toISOString(),
    impact: impactFromRank(raw.impact),
    forecast: strField(raw.forecast),
    previous: strField(raw.previous),
    actual: strField(raw.actual),
  };
}

async function fetchPage(
  dateFrom: string,
  dateTo: string,
  page: number,
): Promise<RawResponse> {
  const url = new URL(BASE);
  url.searchParams.set("dateFrom", dateFrom);
  url.searchParams.set("dateTo", dateTo);
  url.searchParams.set("page", String(page));

  const res = await fetch(url.toString(), {
    headers: {
      Accept: "application/json",
      "User-Agent":
        "Mozilla/5.0 (compatible; ResearchDesk/1.0; +local economic calendar)",
      Referer: "https://www.fxempire.com/en/economic-calendar",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    throw new Error(`FXEmpire calendar HTTP ${res.status}`);
  }
  return (await res.json()) as RawResponse;
}

function collectPageEvents(body: RawResponse): CalendarEvent[] {
  const out: CalendarEvent[] = [];
  for (const day of body.calendar ?? []) {
    for (const raw of day.events ?? []) {
      const e = parseEvent(raw);
      if (e) out.push(e);
    }
  }
  return out;
}

/**
 * Fetch week window with pagination until `last: true`.
 */
export async function fetchFxEmpireCalendar(options?: {
  bypassCache?: boolean;
  dateFrom?: string;
  dateTo?: string;
  weekOffset?: number;
}): Promise<FxEmpireCalendarResult | { error: string }> {
  const hasExplicitRange = Boolean(options?.dateFrom || options?.dateTo);
  const weekOffset = options?.weekOffset ?? 0;
  const win = resolveCalendarWeekWindow(weekOffset);
  const bounds = weekBounds();

  const dateFrom =
    options?.dateFrom ??
    (weekOffset !== 0 ? win.dateFrom : bounds.from);
  const dateTo =
    options?.dateTo ??
    (weekOffset !== 0 ? win.dateTo : bounds.to);

  const isDefaultCurrentWeek = !hasExplicitRange && win.isCurrentWeek;
  const cacheKey = isDefaultCurrentWeek
    ? FXEMPIRE_CACHE_KEY
    : `${FXEMPIRE_CACHE_KEY}:${dateFrom}_${dateTo}`;
  const isHistoricalRange = dateTo < new Date().toISOString().slice(0, 10);

  if (!options?.bypassCache) {
    const hit = cacheGet<FxEmpireCalendarResult>(cacheKey);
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
        error: e instanceof Error ? e.message : "FXEmpire calendar failed",
      };
    }
  }

  const promise = (async () => {
    const all: CalendarEvent[] = [];
    let totalRaw = 0;

    for (let page = 1; page <= MAX_PAGES; page++) {
      const body = await fetchPage(dateFrom, dateTo, page);
      const batch = collectPageEvents(body);
      totalRaw += batch.length;
      all.push(...batch);
      // Guard: empty page or last flag
      if (body.last === true || batch.length === 0) break;
      // Some responses omit last until short page
      if (batch.length < PAGE_HINT * 0.4 && page > 1) break;
    }

    // Dedupe by at+currency+title (pagination can overlap day boundaries)
    const seen = new Set<string>();
    const events: CalendarEvent[] = [];
    for (const e of all.sort((a, b) => a.at.localeCompare(b.at))) {
      const k = `${e.at}|${e.currency}|${e.title}`;
      if (seen.has(k)) continue;
      seen.add(k);
      events.push(e);
    }

    const times = events.map((e) => e.at);
    const result: FxEmpireCalendarResult = {
      source: "fxempire",
      fetchedAt: new Date().toISOString(),
      cached: false,
      from: times[0] ?? new Date(`${dateFrom}T00:00:00.000Z`).toISOString(),
      to:
        times[times.length - 1] ??
        new Date(`${dateTo}T23:59:59.000Z`).toISOString(),
      events,
      totalRaw,
    };
    cacheSet(cacheKey, result, isHistoricalRange ? PAST_WEEK_TTL_MS : TTL_MS);
    return result;
  })();

  inflightMap.set(cacheKey, promise);
  try {
    return await promise;
  } catch (e) {
    return {
      error:
        e instanceof Error
          ? `Không lấy được lịch FXEmpire: ${e.message}`
          : "Không lấy được lịch kinh tế.",
    };
  } finally {
    inflightMap.delete(cacheKey);
  }
}
