import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import { fetchBiquoteCalendar } from "./biquote-client";
import { fetchEconomicCalendar } from "./ff-client";
import { fetchTradingViewCalendar } from "./tradingview-client";

process.env.NODE_ENV ??= "test";

const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
});

describe("fetchTradingViewCalendar", () => {
  it("parses importance, units, scales, and deduplicates events", async () => {
    let seenOrigin = "";
    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      seenOrigin = headers.get("origin") ?? "";
      return new Response(
        JSON.stringify({
          status: "ok",
          result: [
            {
              title: "Nonfarm Payrolls",
              country: "US",
              currency: "USD",
              importance: 1,
              date: "2020-02-07T13:30:00.000Z",
              actual: 225,
              forecast: 160,
              previous: 147,
              scale: "K",
            },
            {
              title: "Nonfarm Payrolls",
              country: "US",
              currency: "USD",
              importance: 1,
              date: "2020-02-07T13:30:00.000Z",
              actual: 225,
              forecast: 160,
              previous: 147,
              scale: "K",
            },
            {
              title: "CPI YoY",
              country: "EU",
              importance: 0,
              date: "2020-02-07T10:00:00.000Z",
              actual: 2.4,
              forecast: 2.3,
              previous: 2.2,
              unit: "%",
            },
            {
              title: "Trade Balance",
              country: "US",
              currency: "USD",
              importance: -1,
              date: "2020-02-07T13:30:00.000Z",
              actual: -48.9,
              unit: "$",
              scale: "B",
            },
          ],
        }),
      );
    }) as typeof fetch;

    const r = await fetchTradingViewCalendar({
      bypassCache: true,
      dateFrom: "2020-02-03",
      dateTo: "2020-02-09",
    });

    assert.ok(!("error" in r));
    if ("error" in r) return;
    assert.equal(seenOrigin, "https://www.tradingview.com");
    assert.equal(r.source, "tradingview");
    assert.equal(r.events.length, 3);

    const nfp = r.events.find((e) => e.title === "Nonfarm Payrolls")!;
    assert.equal(nfp.impact, "high");
    assert.equal(nfp.actual, "225K");
    assert.equal(nfp.forecast, "160K");
    assert.equal(nfp.previous, "147K");

    const cpi = r.events.find((e) => e.title === "CPI YoY")!;
    assert.equal(cpi.currency, "EUR");
    assert.equal(cpi.impact, "medium");
    assert.equal(cpi.actual, "2.4%");

    const tb = r.events.find((e) => e.title === "Trade Balance")!;
    assert.equal(tb.impact, "low");
    assert.equal(tb.actual, "$-48.9B");
  });

  it("returns an error on HTTP failure", async () => {
    globalThis.fetch = (async () =>
      new Response("bad", { status: 502 })) as typeof fetch;
    const r = await fetchTradingViewCalendar({
      bypassCache: true,
      dateFrom: "2020-02-10",
      dateTo: "2020-02-16",
    });
    assert.ok("error" in r);
    assert.match(r.error, /TradingView|502/);
  });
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
  it("uses TradingView by default and falls back to Biquote if TradingView and FXEmpire fail", async () => {
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("tradingview.com")) {
        return new Response("down", { status: 503 });
      }
      if (url.includes("fxempire.com")) {
        return new Response("down", { status: 503 });
      }
      if (url.includes("biquote.io")) {
        return new Response(
          JSON.stringify([
            {
              time: "2026-11-10T13:30:00Z",
              countryCode: "US",
              currency: "USD",
              name: "Fallback CPI",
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
    assert.equal(r.events[0]?.title, "Fallback CPI");
  });
});
