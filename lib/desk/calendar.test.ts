import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import {
  parseCalendarScope,
  DESK_MAJOR_CURRENCIES,
  buildDeskCalendar,
} from "./calendar";
describe("parseCalendarScope", () => {
  it("accepts each known scope (case-insensitive, trimmed)", () => {
    assert.equal(parseCalendarScope("week"), "week");
    assert.equal(parseCalendarScope("TODAY"), "today");
    assert.equal(parseCalendarScope(" tomorrow "), "tomorrow");
    assert.equal(parseCalendarScope("next_24h"), "next_24h");
    assert.equal(parseCalendarScope("upcoming_high"), "upcoming_high");
  });

  it("defaults to next_24h for empty or unknown input", () => {
    assert.equal(parseCalendarScope(undefined), "next_24h");
    assert.equal(parseCalendarScope(null), "next_24h");
    assert.equal(parseCalendarScope("garbage"), "next_24h");
  });
});

describe("DESK_MAJOR_CURRENCIES", () => {
  it("contains the G7 majors plus CHF and CNY", () => {
    for (const ccy of ["USD", "EUR", "GBP", "JPY", "CAD", "AUD", "NZD", "CHF", "CNY"]) {
      assert.ok(DESK_MAJOR_CURRENCIES.includes(ccy as (typeof DESK_MAJOR_CURRENCIES)[number]));
    }
    assert.equal(DESK_MAJOR_CURRENCIES.length, 9);
  });
});

describe("buildDeskCalendar", () => {
  const realFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  it("filters events by minImpact and major currencies", async () => {
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          calendar: [
            {
              day: "2026-07-20",
              events: [
                {
                  date: "2026-07-20T12:30:00.000Z",
                  name: "High Impact USD",
                  impact: 3,
                  country: "United States",
                  actual: "2.1%",
                },
                {
                  date: "2026-07-20T13:30:00.000Z",
                  name: "Medium Impact EUR",
                  impact: 2,
                  country: "germany",
                },
                {
                  date: "2026-07-20T14:30:00.000Z",
                  name: "Low Impact USD",
                  impact: 1,
                  country: "United States",
                },
                {
                  date: "2026-07-20T15:30:00.000Z",
                  name: "High Impact TRY (Exotic)",
                  impact: 3,
                  country: "turkey",
                },
              ],
            },
          ],
          last: true,
        }),
      )) as typeof fetch;

    const res = await buildDeskCalendar({
      scope: "week",
      source: "fxempire",
      minImpact: "medium",
      bypassCache: true,
    });

    // Should exclude exotic currency (TRY) and low impact
    assert.equal(res.events.length, 2);
    assert.deepEqual(
      res.events.map((e) => e.title),
      ["High Impact USD", "Medium Impact EUR"],
    );

    const highOnlyRes = await buildDeskCalendar({
      scope: "week",
      source: "fxempire",
      minImpact: "high",
      bypassCache: true,
    });
    assert.equal(highOnlyRes.events.length, 1);
    assert.equal(highOnlyRes.events[0]?.title, "High Impact USD");
  });

  it("forces week scope and preserves previous field when weekOffset != 0", async () => {
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          calendar: [
            {
              day: "2026-11-09",
              events: [
                {
                  date: "2026-11-09T13:30:00.000Z",
                  name: "Past CPI",
                  impact: 3,
                  country: "United States",
                  previous: "2.4%",
                  forecast: "2.5%",
                  actual: "2.6%",
                },
              ],
            },
          ],
          last: true,
        }),
      )) as typeof fetch;

    const res = await buildDeskCalendar({
      scope: "today",
      weekOffset: -1,
      source: "fxempire",
      bypassCache: true,
    });

    assert.equal(res.weekOffset, -1);
    assert.equal(res.scope, "week");
    assert.equal(res.events.length, 1);
    assert.equal(res.events[0]?.previous, "2.4%");
  });
});
