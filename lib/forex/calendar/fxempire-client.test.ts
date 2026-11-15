import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import { fetchFxEmpireCalendar } from "./fxempire-client";

const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
});

type RawEvent = {
  date?: string;
  name?: string;
  impact?: number;
  country?: string;
  forecast?: string | null;
  previous?: string | null;
  actual?: string | number | null;
};

function pageResponse(events: RawEvent[], last: boolean): Response {
  return new Response(
    JSON.stringify({
      calendar: [{ day: "2020-01-06", events }],
      last,
    }),
  );
}

/** Serve a queue of Responses, one per fetch call. */
function stubQueue(responses: Response[]) {
  let i = 0;
  globalThis.fetch = (async () => {
    const r = responses[Math.min(i, responses.length - 1)]!;
    i += 1;
    return r;
  }) as typeof fetch;
  return () => i;
}

const PAST = "2020-01-06T13:30:00.000Z";

describe("fetchFxEmpireCalendar", () => {
  it("parses a single successful page", async () => {
    stubQueue([
      pageResponse(
        [
          {
            date: PAST,
            name: "Nonfarm Payrolls",
            impact: 3,
            country: "United States",
            forecast: "180K",
            previous: "150K",
            actual: "200K",
          },
          {
            date: PAST,
            name: "Unemployment Rate",
            impact: 2,
            country: "United States",
            forecast: "3.7%",
            previous: "3.7%",
            actual: "3.6%",
          },
        ],
        true,
      ),
    ]);

    const r = await fetchFxEmpireCalendar({
      bypassCache: true,
      dateFrom: "2020-01-06",
      dateTo: "2020-01-12",
    });
    assert.ok(!("error" in r));
    if ("error" in r) return;
    assert.equal(r.source, "fxempire");
    assert.equal(r.events.length, 2);
    assert.equal(r.totalRaw, 2);
    const nfp = r.events.find((e) => e.title === "Nonfarm Payrolls")!;
    assert.equal(nfp.impact, "high");
    assert.equal(nfp.actual, "200K");
  });

  it("paginates until the last page flag", async () => {
    const page1 = Array.from({ length: 25 }, (_, i) => ({
      date: PAST,
      name: `Event A${i}`,
      impact: 1,
      country: "United States",
      actual: "x",
    }));
    const page2 = Array.from({ length: 5 }, (_, i) => ({
      date: PAST,
      name: `Event B${i}`,
      impact: 1,
      country: "United States",
      actual: "x",
    }));
    const count = stubQueue([
      pageResponse(page1, false),
      pageResponse(page2, true),
    ]);

    const r = await fetchFxEmpireCalendar({
      bypassCache: true,
      dateFrom: "2020-01-06",
      dateTo: "2020-01-12",
    });
    assert.ok(!("error" in r));
    if ("error" in r) return;
    assert.equal(r.events.length, 30);
    assert.equal(count(), 2); // exactly two pages fetched
  });

  it("drops malformed / null-ish fields via strField", async () => {
    stubQueue([
      pageResponse(
        [
          {
            date: PAST,
            name: "CPI",
            impact: 3,
            country: "United States",
            forecast: "null",
            previous: "-",
            actual: null,
          },
          // missing name → skipped
          { date: PAST, impact: 3, country: "United States" },
          // invalid date → skipped
          { date: "not-a-date", name: "Bad", impact: 3 },
        ],
        true,
      ),
    ]);

    const r = await fetchFxEmpireCalendar({
      bypassCache: true,
      dateFrom: "2020-01-06",
      dateTo: "2020-01-12",
    });
    assert.ok(!("error" in r));
    if ("error" in r) return;
    assert.equal(r.events.length, 1);
    const cpi = r.events[0]!;
    assert.equal(cpi.forecast, undefined); // "null" scrubbed
    assert.equal(cpi.previous, undefined); // "-" scrubbed
    assert.equal(cpi.actual, undefined); // null scrubbed
  });

  it("returns an error on HTTP failure", async () => {
    globalThis.fetch = (async () =>
      new Response("nope", { status: 500 })) as typeof fetch;
    const r = await fetchFxEmpireCalendar({
      bypassCache: true,
      dateFrom: "2020-01-06",
      dateTo: "2020-01-12",
    });
    assert.ok("error" in r);
    assert.match(r.error, /FXEmpire|HTTP 500/);
  });

  it("serves a cached result on a follow-up call", async () => {
    stubQueue([
      pageResponse(
        [
          {
            date: PAST,
            name: "Retail Sales",
            impact: 3,
            country: "United States",
            actual: "0.5%",
          },
        ],
        true,
      ),
    ]);
    // Prime the cache (bypassCache still writes it).
    const first = await fetchFxEmpireCalendar({
      bypassCache: true,
      dateFrom: "2020-01-06",
      dateTo: "2020-01-12",
    });
    assert.ok(!("error" in first));

    // Now with cache enabled: no network, cached flag set.
    let networkTouched = false;
    globalThis.fetch = (async () => {
      networkTouched = true;
      return new Response("{}");
    }) as typeof fetch;
    const second = await fetchFxEmpireCalendar({
      dateFrom: "2020-01-06",
      dateTo: "2020-01-12",
    });
    assert.ok(!("error" in second));
    if ("error" in second) return;
    assert.equal(second.cached, true);
    assert.equal(networkTouched, false);
  });

  it("isolates cache entries across different date ranges", async () => {
    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      return pageResponse(
        [
          {
            date: "2020-01-13T13:30:00.000Z",
            name: "Next Week CPI",
            impact: 3,
            country: "United States",
            previous: "2.0%",
            forecast: "2.1%",
          },
        ],
        true,
      );
    }) as typeof fetch;

    const r = await fetchFxEmpireCalendar({
      dateFrom: "2020-01-13",
      dateTo: "2020-01-19",
    });
    assert.ok(!("error" in r));
    if ("error" in r) return;
    assert.equal(calls, 1);
    assert.equal(r.events[0]?.title, "Next Week CPI");
    assert.equal(r.events[0]?.previous, "2.0%");
  });
});
