import {
  clampWeekOffset,
  fetchEconomicCalendar,
  filterCalendarEvents,
  type CalendarEvent,
  type CalendarImpact,
  type CalendarPreferredSource,
} from "@/lib/forex/calendar";

import type { DeskCalendarResponse } from "./types";

/** Desk calendar only shows G7 + CHF + CNY (no exotic/minor FX noise). */
export const DESK_MAJOR_CURRENCIES = [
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

const MAJOR_SET = new Set<string>(DESK_MAJOR_CURRENCIES);

function isMajorCurrency(ccy: string): boolean {
  return MAJOR_SET.has(ccy.toUpperCase());
}

export type DeskCalendarScope =
  | "week"
  | "today"
  | "tomorrow"
  | "next_24h"
  | "upcoming_high";

function startOfUtcDay(d: Date): Date {
  return new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
  );
}

function applyScope(
  events: CalendarEvent[],
  scope: DeskCalendarScope,
): { events: CalendarEvent[]; scopeLabel: string } {
  const now = Date.now();

  if (scope === "week") {
    return { events, scopeLabel: "week" };
  }

  if (scope === "today") {
    const utcStart = startOfUtcDay(new Date(now)).getTime();
    // Cover full day from 00:00 UTC+7 to 24:00 UTC
    const start = utcStart - 7 * 3600_000;
    const end = utcStart + 24 * 3600_000 + 7 * 3600_000;
    return {
      events: events.filter((e) => {
        const t = new Date(e.at).getTime();
        return t >= start && t < end;
      }),
      scopeLabel: "today",
    };
  }

  if (scope === "tomorrow") {
    const utcStart = startOfUtcDay(new Date(now)).getTime() + 24 * 3600_000;
    const start = utcStart - 7 * 3600_000;
    const end = utcStart + 24 * 3600_000 + 7 * 3600_000;
    return {
      events: events.filter((e) => {
        const t = new Date(e.at).getTime();
        return t >= start && t < end;
      }),
      scopeLabel: "tomorrow",
    };
  }

  if (scope === "next_24h") {
    const utcStart = startOfUtcDay(new Date(now)).getTime();
    const start = utcStart - 7 * 3600_000;
    const end = now + 24 * 3600_000;
    return {
      events: events.filter((e) => {
        const t = new Date(e.at).getTime();
        return t >= start && t < end;
      }),
      scopeLabel: "next_24h",
    };
  }

  // upcoming_high: high-impact events from today onwards
  const utcStart = startOfUtcDay(new Date(now)).getTime();
  const start = utcStart - 7 * 3600_000;
  const upcoming = events
    .filter((e) => new Date(e.at).getTime() >= start && e.impact === "high")
    .slice(0, 20);
  return { events: upcoming, scopeLabel: "upcoming_high" };
}

export function parseCalendarScope(raw?: string | null): DeskCalendarScope {
  const v = (raw ?? "next_24h").toLowerCase().trim();
  if (
    v === "week" ||
    v === "today" ||
    v === "tomorrow" ||
    v === "next_24h" ||
    v === "upcoming_high"
  ) {
    return v;
  }
  return "next_24h";
}

export async function buildDeskCalendar(options?: {
  scope?: DeskCalendarScope;
  currencies?: string[];
  minImpact?: CalendarImpact;
  limit?: number;
  source?: CalendarPreferredSource;
  bypassCache?: boolean;
  weekOffset?: number;
}): Promise<DeskCalendarResponse> {
  const weekOffset = clampWeekOffset(options?.weekOffset ?? 0);
  const scope: DeskCalendarScope =
    weekOffset !== 0 ? "week" : (options?.scope ?? "week");
  const limit = options?.limit ?? (weekOffset !== 0 ? 200 : 60);
  const preferredSource = options?.source ?? "tradingview";
  const week = await fetchEconomicCalendar({
    preferredSource,
    bypassCache: options?.bypassCache,
    weekOffset,
  });
  if ("error" in week) {
    throw new Error(week.error);
  }
  let events = week.events.filter((e) => isMajorCurrency(e.currency));
  if (options?.currencies?.length) {
    // Intersect requested list with majors only
    const allowed = options.currencies
      .map((c) => c.toUpperCase())
      .filter((c) => isMajorCurrency(c));
    if (allowed.length) {
      events = filterCalendarEvents(events, { currencies: allowed });
    }
  }
  if (options?.minImpact) {
    events = filterCalendarEvents(events, { minImpact: options.minImpact });
  }
  const scoped = applyScope(events, scope);
  const sliced = scoped.events.slice(0, limit);
  const highImpactCount = sliced.filter((e) => e.impact === "high").length;

  return {
    events: sliced.map((e) => ({
      title: e.title,
      currency: e.currency,
      at: e.at,
      impact: e.impact,
      forecast: e.forecast,
      previous: e.previous,
      actual: e.actual,
    })),
    scope,
    scopeLabel: scoped.scopeLabel,
    from: week.from,
    to: week.to,
    highImpactCount,
    weekOffset,
    cached: week.cached,
    fetchedAt: new Date().toISOString(),
    source: week.source,
    stale: week.stale,
  };
}
