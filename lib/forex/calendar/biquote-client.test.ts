import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import { fetchBiquoteCalendar } from "./biquote-client";
import { fetchEconomicCalendar } from "./ff-client";

process.env.NODE_ENV ??= "test";

const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
});

describe("fetchBiquoteCalendar", () => {
  it("parses importance, percent, multiplier, and caches subsequent calls", async () => {
    let calls = 0;
    let seenUrl = "";
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      calls += 1;
      seenUrl = String(input);
      return new Response(
        JSON.stringify([
          {
            time: "2020-03-04T13:30:00Z",
            countryCode: "US",
            currency: "USD",
            name: "ISM Services PMI",
            importance: "high",
            actual: 57.3,
            forecast: 54.9,
            previous: 55.5,
          },
          {
            time: "2020-03-04T10:00:00Z",
            countryCode: "DE",
            name: "Retail Sales m/m",
            importance: "medium",
            unit: "percent",
            actual: 0.9,
            forecast: 0.5,
            previous: -0.3,
          },
          {
            time: "2020-03-04T15:00:00Z",
            countryCode: "US",
            currency: "USD",
            name: "Trade Balance",
            importance: "low",
            unit: "usd",
            multiplier: "billions",
            actual: -45.3,
          },
        ]),
      );
    }) as typeof fetch;

    const first = await fetchBiquoteCalendar({
      bypassCache: true,
      dateFrom: "2020-03-01",
      dateTo: "2020-03-07",
    });

    assert.ok(!("error" in first));
    if ("error" in first) return;
    assert.ok(seenUrl.includes("limit=500"));
    assert.equal(first.source, "biquote");
    assert.equal(first.events.length, 3);

    const retail = first.events.find((e) => e.title === "Retail Sales m/m")!;
    assert.equal(retail.currency, "EUR");
    assert.equal(retail.impact, "medium");
    assert.equal(retail.actual, "0.9%");

    const tb = first.events.find((e) => e.title === "Trade Balance")!;
    assert.equal(tb.impact, "low");
    assert.equal(tb.actual, "$-45.3B");

    const second = await fetchBiquoteCalendar({
      dateFrom: "2020-03-01",
      dateTo: "2020-03-07",
    });
    assert.ok(!("error" in second));
    if ("error" in second) return;
    assert.equal(second.cached, true);
    assert.equal(calls, 1);
  });
});

describe("fetchEconomicCalendar multi-source routing", () => {
  it("uses Biquote by default without calling TradingView", async () => {
    const requestedUrls: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      requestedUrls.push(url);
      if (url.includes("biquote.io")) {
        return new Response(
          JSON.stringify([
            {
              time: "2026-11-10T13:30:00Z",
              countryCode: "US",
              currency: "USD",
              name: "Default Biquote CPI",
              importance: "high",
              forecast: 2.5,
              unit: "percent",
            },
          ]),
        );
      }
      return new Response("not found", { status: 404 });
    }) as typeof fetch;

    const r = await fetchEconomicCalendar({
      weekOffset: -2,
      bypassCache: true,
    });
    assert.ok(!("error" in r));
    if ("error" in r) return;
    assert.equal(r.source, "biquote");
    assert.equal(r.events[0]?.title, "Default Biquote CPI");
    assert.ok(requestedUrls.every((u) => !u.includes("tradingview.com")));
  });

  it("falls back to FXEmpire when Biquote fails", async () => {
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("biquote.io")) {
        return new Response("down", { status: 503 });
      }
      if (url.includes("fxempire.com")) {
        return new Response(
          JSON.stringify({
            calendar: [
              {
                day: "2026-11-03",
                events: [
                  {
                    date: "2026-11-03T13:30:00.000Z",
                    name: "FXEmpire Fallback Event",
                    impact: 3,
                    country: "United States",
                    forecast: "2.1%",
                  },
                ],
              },
            ],
            last: true,
          }),
        );
      }
      return new Response("not found", { status: 404 });
    }) as typeof fetch;

    const r = await fetchEconomicCalendar({
      weekOffset: -3,
      bypassCache: true,
    });
    assert.ok(!("error" in r));
    if ("error" in r) return;
    assert.equal(r.source, "fxempire");
    assert.equal(r.events[0]?.title, "FXEmpire Fallback Event");
  });
});
