import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { cacheClearAll } from "./cache";
import { saveCandlesBatch, closeCandleDb } from "./candle-storage";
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

  it("detects and backfills open-market gaps in cached SQLite history even when total bars >= maxChartBars", async () => {
    closeCandleDb();
    // Seed BTCUSD m15 with old block + gap of 10 bars + latest block (total >= maxChartBars = 20)
    const stepMs = 900_000;
    const nowAlignedMs = Math.floor(Date.now() / stepMs) * stepMs;
    const oldBars = Array.from({ length: 15 }, (_, i) => ({
      timestamp: nowAlignedMs - (35 - i) * stepMs,
      open: 90000,
      high: 90100,
      low: 89900,
      close: 90050,
    }));
    saveCandlesBatch("BTCUSD", "m15", oldBars);

    // 10 missing bars at indices -20..-11; live fetch returns last 10 bars (-10..0)
    // and gap backfill returns all bars in the missing range.
    let sawRangeFetch = false;
    stubFetch((url) => {
      if (url.includes("from=") && url.includes("to=")) {
        sawRangeFetch = true;
        const m = url.match(/from=(\d+)&to=(\d+)/);
        const fromSec = Number(m?.[1] ?? 0);
        const toSec = Number(m?.[2] ?? 0);
        const items: string[][] = [];
        for (let t = fromSec - (fromSec % 900); t <= toSec; t += 900) {
          items.push([String(t), "1", "90050", "90100", "89900", "90000", "1", "false"]);
        }
        return new Response(JSON.stringify(items));
      }
      const recent: string[][] = [];
      for (let i = 10; i >= 0; i--) {
        const t = Math.floor((nowAlignedMs - i * stepMs) / 1000);
        recent.push([String(t), "1", "90050", "90100", "89900", "90000", "1", "false"]);
      }
      return new Response(JSON.stringify(recent));
    });

    const res = await fetchForexSeries({
      symbol: "BTCUSD",
      timeframe: "m15",
      source: "gate",
      maxChartBars: 20,
      bypassCache: true,
    });
    assert.ok(!("error" in res));
    if ("error" in res) return;
    assert.equal(sawRangeFetch, true);
    assert.equal(res.bars.length, 20);
    for (let i = 1; i < res.bars.length; i++) {
      assert.equal(res.bars[i]!.timestamp - res.bars[i - 1]!.timestamp, stepMs);
    }
  });

  it("heals large (>500 bars) TradFi open-market gaps via chunked range backfill", async () => {
    closeCandleDb();
    const stepMs = 300_000; // m5
    // Anchor at the latest Friday 20:00 UTC <= now so the preceding 118h (Sun 22:00..Fri 20:00 UTC)
    // is 100% continuous open-market weekday trading (~1,416 bars) with zero weekend closure.
    const d = new Date(Date.now());
    d.setUTCHours(20, 0, 0, 0);
    while (d.getUTCDay() !== 5 || d.getTime() > Date.now()) {
      d.setUTCDate(d.getUTCDate() - 1);
    }
    const headMs = d.getTime();
    // 650 old bars ending 650 bars before headMs -> all open-market bars, total >= maxChartBars (600)
    const oldEndMs = headMs - 650 * stepMs;
    const oldBars = Array.from({ length: 650 }, (_, i) => ({
      timestamp: oldEndMs - (649 - i) * stepMs,
      open: 1.08,
      high: 1.081,
      low: 1.079,
      close: 1.0805,
    }));
    saveCandlesBatch("EURUSD", "m5", oldBars);

    let rangeCalls = 0;
    stubFetch((url) => {
      if (url.includes("begin_time=") && url.includes("end_time=")) {
        rangeCalls++;
        const m = url.match(/begin_time=(\d+)&end_time=(\d+)/);
        const beginSec = Number(m?.[1] ?? 0);
        const endSec = Number(m?.[2] ?? 0);
        const list: Array<{ t: number; o: string; h: string; l: string; c: string }> = [];
        for (let t = beginSec - (beginSec % 300); t <= endSec; t += 300) {
          list.push({ t, o: "1.08", h: "1.081", l: "1.079", c: "1.0805" });
        }
        return tradfiKlines(list);
      }
      // Recent live call returns last 50 bars
      const recent = Array.from({ length: 50 }, (_, i) => ({
        t: Math.floor((headMs - (49 - i) * stepMs) / 1000),
        o: "1.08",
        h: "1.081",
        l: "1.079",
        c: "1.0805",
      }));
      return tradfiKlines(recent);
    });

    const res = await fetchForexSeries({
      symbol: "EURUSD",
      timeframe: "m5",
      source: "gate",
      maxChartBars: 600,
      bypassCache: true,
    });
    assert.ok(!("error" in res));
    if ("error" in res) return;
    assert.ok(rangeCalls >= 2, `Expected >= 2 chunked TradFi range calls, got ${rangeCalls}`);
    assert.equal(res.bars.length, 600);
    for (let i = 1; i < res.bars.length; i++) {
      assert.equal(res.bars[i]!.timestamp - res.bars[i - 1]!.timestamp, stepMs);
    }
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
