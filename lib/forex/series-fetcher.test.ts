import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { cacheClearAll } from "./cache";
import {
  fetchForexSeries,
  formatBarLabel,
  fetchRealTimeSpotPrice,
} from "./series-fetcher";

const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
});

beforeEach(() => {
  cacheClearAll();
});

function stubFetch(handler: (url: string) => Response) {
  globalThis.fetch = (async (input: unknown) =>
    handler(String(input))) as typeof fetch;
}

function tradfiKlines(
  items: Array<{ t: number; o: string; h: string; l: string; c: string }>,
) {
  return new Response(JSON.stringify({ label: "", data: { list: items } }));
}

const nowSec = Math.floor(Date.now() / 1000);
const SAMPLE = Array.from({ length: 250 }, (_, i) => {
  const t = nowSec - (250 - i) * 3600;
  return {
    t,
    o: (1.10 + (i % 10) * 0.001).toFixed(4),
    h: (1.11 + (i % 10) * 0.001).toFixed(4),
    l: (1.09 + (i % 10) * 0.001).toFixed(4),
    c: (1.105 + (i % 10) * 0.001).toFixed(4),
  };
});

describe("fetchForexSeries", () => {
  it("errors for an unsupported pair", async () => {
    const r = await fetchForexSeries({ symbol: "NOTAPAIR" });
    assert.ok("error" in r);
    assert.match(r.error, /Unsupported pair/);
  });

  it("builds a series result from fetched Gate klines", async () => {
    stubFetch(() => tradfiKlines(SAMPLE));
    const r = await fetchForexSeries({
      symbol: "EURUSD",
      timeframe: "h1",
      bypassCache: true,
      maxChartBars: 120,
    });
    assert.ok(!("error" in r));
    if ("error" in r) return;
    assert.equal(r.symbol, "EURUSD");
    assert.equal(r.timeframe, "h1");
    assert.equal(r.source, "gate");
    assert.ok(Array.isArray(r.bars));
    assert.ok(r.bars.length > 0);
  });

  it("errors when the source returns no data", async () => {
    stubFetch(() => tradfiKlines([]));
    const r = await fetchForexSeries({
      symbol: "USDJPY",
      timeframe: "h1",
      bypassCache: true,
      maxChartBars: 120,
    });
    assert.ok("error" in r);
    assert.match(r.error, /No data/);
  });

  it("serves a cached result on the second call (cached:true)", async () => {
    let hits = 0;
    stubFetch(() => {
      hits += 1;
      return tradfiKlines(SAMPLE);
    });
    const opts = {
      symbol: "GBPUSD" as const,
      timeframe: "h1" as const,
      maxChartBars: 120,
    };
    const first = await fetchForexSeries(opts);
    assert.ok(!("error" in first));
    const second = await fetchForexSeries(opts);
    assert.ok(!("error" in second));
    if ("error" in second) return;
    assert.equal(second.cached, true);
    assert.equal(hits, 1); // network only touched once
  });

  it("computes bars from lookbackDays without throwing", async () => {
    stubFetch(() => tradfiKlines(SAMPLE));
    const r = await fetchForexSeries({
      symbol: "XAUUSD",
      timeframe: "d1",
      lookbackDays: 30,
      bypassCache: true,
    });
    assert.ok(!("error" in r));
  });
});

describe("formatBarLabel", () => {
  const ts = Date.UTC(2026, 6, 15, 9, 5); // 2026-07-15 09:05 UTC

  it("returns MM-DD for daily timeframe", () => {
    assert.equal(formatBarLabel(ts, "d1"), "07-15");
  });

  it("returns MM-DD HH:MM (UTC) for intraday", () => {
    assert.equal(formatBarLabel(ts, "h1"), "07-15 09:05");
  });
});

describe("fetchRealTimeSpotPrice", () => {
  it("returns a price for a Gate pair", async () => {
    stubFetch(() =>
      new Response(JSON.stringify({ label: "", data: { last_price: "1.2345" } })),
    );
    const r = await fetchRealTimeSpotPrice("EURUSD");
    assert.ok("price" in r);
    assert.equal(r.price, 1.2345);
  });

  it("errors for a non-Gate symbol", async () => {
    const r = await fetchRealTimeSpotPrice("NOTAPAIR");
    assert.ok("error" in r);
    assert.match(r.error, /not available on Gate/);
  });
});
