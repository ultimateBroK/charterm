import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import { cacheSet } from "../cache";
import type { CalendarEvent } from "./schema";
import {
  calendarModelBrief,
  FF_WEEKLY_CACHE_KEY,
  fetchEconomicCalendar,
  filterCalendarEvents,
  readStaleCalendar,
  type EconomicCalendarResult,
} from "./ff-client";
import { FF_SCRAPLING_CACHE_KEY } from "./ff-scrapling";
import { FXEMPIRE_CACHE_KEY } from "./fxempire-client";
import { resolveCalendarWeekWindow } from "./week-window";

// Keep fixture writes out of the real .cache/forex (cache.ts picks its dir lazily).
process.env.NODE_ENV ??= "test";

const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
});

const events: CalendarEvent[] = [
  {
    title: "Nonfarm Payrolls",
    currency: "USD",
    at: "2026-01-05T13:30:00.000Z",
    impact: "high",
    actual: "200K",
    forecast: "180K",
    previous: "150K",
  },
  {
    title: "ECB Rate Decision",
    currency: "EUR",
    at: "2026-01-06T12:45:00.000Z",
    impact: "high",
  },
  {
    title: "Retail Sales",
    currency: "GBP",
    at: "2026-01-07T07:00:00.000Z",
    impact: "medium",
  },
  {
    title: "Trade Balance",
    currency: "USD",
    at: "2026-01-08T13:30:00.000Z",
    impact: "low",
  },
];

describe("filterCalendarEvents", () => {
  it("filters by currency (case-insensitive)", () => {
    const r = filterCalendarEvents(events, { currencies: ["usd"] });
    assert.equal(r.length, 2);
    assert.ok(r.every((e) => e.currency === "USD"));
  });

  it("filters by minimum impact", () => {
    const high = filterCalendarEvents(events, { minImpact: "high" });
    assert.equal(high.length, 2);
    const medPlus = filterCalendarEvents(events, { minImpact: "medium" });
    assert.equal(medPlus.length, 3);
  });

  it("filters by date-only from/to (UTC day bounds)", () => {
    const r = filterCalendarEvents(events, {
      from: "2026-01-06",
      to: "2026-01-07",
    });
    assert.equal(r.length, 2);
    assert.deepEqual(
      r.map((e) => e.title),
      ["ECB Rate Decision", "Retail Sales"],
    );
  });

  it("respects a full-ISO from bound and a limit", () => {
    const r = filterCalendarEvents(events, {
      from: "2026-01-06T00:00:00.000Z",
      limit: 1,
    });
    assert.equal(r.length, 1);
    assert.equal(r[0]!.title, "ECB Rate Decision");
  });

  it("ignores invalid date bounds", () => {
    const r = filterCalendarEvents(events, { from: "garbage", to: "garbage" });
    assert.equal(r.length, events.length);
  });

  it("returns everything when no filters given", () => {
    assert.equal(filterCalendarEvents(events).length, events.length);
  });
});

describe("calendarModelBrief", () => {
  it("summarizes counts and lists high-impact events", () => {
    const brief = calendarModelBrief(events, "Week ahead");
    assert.match(brief, /^Week ahead/);
    assert.match(brief, /events=4 high=2/);
    assert.match(brief, /USD HIGH \| Nonfarm Payrolls/);
    assert.match(brief, /a=200K/);
    assert.match(brief, /f=180K/);
    assert.match(brief, /p=150K/);
    // medium/low events are not listed as high-impact lines
    assert.doesNotMatch(brief, /Retail Sales/);
  });

  it("uses a default label and handles an empty list", () => {
    const brief = calendarModelBrief([]);
    assert.match(brief, /^Economic calendar/);
    assert.match(brief, /events=0 high=0/);
  });
});

describe("fetchEconomicCalendar", () => {
  it("returns the FXEmpire result when preferredSource is fxempire", async () => {
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          calendar: [
            {
              day: "2020-01-06",
              events: [
                {
                  date: "2020-01-06T13:30:00.000Z",
                  name: "GDP",
                  impact: 3,
                  country: "United States",
                  actual: "2.1%",
                },
              ],
            },
          ],
          last: true,
        }),
      )) as typeof fetch;

    const r = await fetchEconomicCalendar({
      preferredSource: "fxempire",
      bypassCache: true,
    });
    assert.ok(!("error" in r));
    if ("error" in r) return;
    assert.equal(r.source, "fxempire");
    assert.ok(r.events.some((e) => e.title === "GDP"));
  });

  it("passes date bounds for past/future weekOffset to FXEmpire", async () => {
    let requestedUrl = "";
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      requestedUrl = String(input);
      return new Response(
        JSON.stringify({
          calendar: [
            {
              day: "2026-11-09",
              events: [
                {
                  date: "2026-11-09T13:30:00.000Z",
                  name: "Past Week Event",
                  impact: 3,
                  country: "United States",
                  previous: "1.5%",
                  forecast: "1.6%",
                  actual: "1.7%",
                },
              ],
            },
          ],
          last: true,
        }),
      );
    }) as typeof fetch;

    const r = await fetchEconomicCalendar({
      preferredSource: "fxempire",
      weekOffset: -1,
      bypassCache: true,
    });
    assert.ok(!("error" in r));
    if ("error" in r) return;
    const expected = resolveCalendarWeekWindow(-1);
    assert.ok(requestedUrl.includes(`dateFrom=${expected.dateFrom}`));
    assert.ok(requestedUrl.includes(`dateTo=${expected.dateTo}`));
    assert.equal(r.events[0]?.previous, "1.5%");
  });
});

describe("resolveCalendarWeekWindow", () => {
  it("computes Sunday-based FF week params for current, past, and future weeks", () => {
    const base = new Date("2026-11-15T10:00:00.000Z"); // Sunday
    const curr = resolveCalendarWeekWindow(0, base);
    const prev = resolveCalendarWeekWindow(-1, base);
    const next = resolveCalendarWeekWindow(1, base);

    assert.equal(curr.ffWeekParam, "nov15.2026");
    assert.equal(curr.dateFrom, "2026-11-15");
    assert.equal(curr.dateTo, "2026-11-21");
    assert.equal(curr.mondayDate, "2026-11-16");

    assert.equal(prev.ffWeekParam, "nov8.2026");
    assert.equal(prev.dateFrom, "2026-11-08");
    assert.equal(prev.dateTo, "2026-11-14");
    assert.equal(prev.isPastWeek, true);

    assert.equal(next.ffWeekParam, "nov22.2026");
    assert.equal(next.dateFrom, "2026-11-22");
    assert.equal(next.dateTo, "2026-11-28");
    assert.equal(next.isCurrentWeek, false);
    assert.equal(next.isPastWeek, false);
  });
});

describe("readStaleCalendar", () => {
  const mk = (
    source: EconomicCalendarResult["source"],
    ageMs: number,
  ): EconomicCalendarResult => ({
    source,
    fetchedAt: new Date(Date.now() - ageMs).toISOString(),
    cached: false,
    from: events[0]!.at,
    to: events[0]!.at,
    events,
    totalRaw: events.length,
  });

  it("returns the newest entry flagged stale + cached", () => {
    cacheSet(FF_SCRAPLING_CACHE_KEY, mk("forexfactory", 13 * 3600_000), 60_000);
    cacheSet(FXEMPIRE_CACHE_KEY, mk("fxempire", 3 * 3600_000), 60_000);
    cacheSet(FF_WEEKLY_CACHE_KEY, mk("forexfactory-weekly", 1 * 3600_000), 60_000);
    const r = readStaleCalendar();
    assert.ok(r);
    assert.equal(r.source, "forexfactory-weekly");
    assert.equal(r.stale, true);
    assert.equal(r.cached, true);
  });

  it("returns null when every entry is older than 12h", () => {
    cacheSet(FF_SCRAPLING_CACHE_KEY, mk("forexfactory", 13 * 3600_000), 60_000);
    cacheSet(FXEMPIRE_CACHE_KEY, mk("fxempire", 14 * 3600_000), 60_000);
    cacheSet(FF_WEEKLY_CACHE_KEY, mk("forexfactory-weekly", 20 * 3600_000), 60_000);
    assert.equal(readStaleCalendar(), null);
  });
});
