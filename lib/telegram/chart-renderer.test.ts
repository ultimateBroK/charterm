import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  clearChartRendererCache,
  fetchChartBars,
  renderPositionChartPng,
  buildDemoPosition,
  ensurePositionCandleCoverage,
} from "./chart-renderer";
import { buildPositionChartSvg } from "./chart-image";
import type { OhlcBar } from "@/lib/forex/analyze";

const realFetch = globalThis.fetch;

function stubGateM30Klines() {
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    const m = url.match(/begin_time=(\d+)&end_time=(\d+)/);
    const endSec = m ? Number(m[2]) : Math.floor(Date.now() / 1000);
    const beginSec = m ? Number(m[1]) : endSec - 60 * 1800;
    const step = 1800;
    const list: Array<{ t: number; o: string; h: string; l: string; c: string }> = [];
    for (let t = beginSec - (beginSec % step); t <= endSec && list.length < 120; t += step) {
      const base = 2650 + (list.length % 6) * 2;
      list.push({
        t,
        o: base.toFixed(2),
        h: (base + 4).toFixed(2),
        l: (base - 4).toFixed(2),
        c: (base + 1).toFixed(2),
      });
    }
    return new Response(JSON.stringify({ label: "", data: { list } }));
  }) as typeof fetch;
}

beforeEach(() => {
  clearChartRendererCache();
});

afterEach(() => {
  globalThis.fetch = realFetch;
  clearChartRendererCache();
});

function makeBars(n = 60, base = 2500, intervalMs = 30 * 60 * 1000): OhlcBar[] {
  const bars: OhlcBar[] = [];
  const start = 1_700_000_000_000;
  for (let i = 0; i < n; i++) {
    const open = base + (i % 5) * 2;
    bars.push({
      timestamp: start + i * intervalMs,
      open,
      high: open + 5,
      low: open - 5,
      close: open + 1,
    });
  }
  return bars;
}

describe("chart-renderer M30 timeframe", () => {
  it("buildPositionChartSvg formats M30 timeframe label correctly in the header", () => {
    const bars = makeBars(50, 2650);
    const pos = buildDemoPosition("XAUUSD", 2650);
    const svg = buildPositionChartSvg({
      bars,
      symbol: "XAUUSD",
      position: pos,
      language: "vi",
      timeframeLabel: "M30",
    });

    assert.match(svg, /M30/);
    assert.match(svg, /VỊ THẾ MỞ · M30/);
    assert.match(svg, />XAUUSD</);
  });

  it("buildPositionChartSvg formats closed trade with M30 timeframe label", () => {
    const bars = makeBars(50, 2650);
    const pos = buildDemoPosition("XAUUSD", 2650, { isClosed: true, profit: 125.5 });
    const svg = buildPositionChartSvg({
      bars,
      symbol: "XAUUSD",
      position: pos,
      language: "vi",
      timeframeLabel: "M30",
    });

    assert.match(svg, /VỊ THẾ ĐÃ ĐÓNG · M30/);
    assert.match(svg, /P\/L \+125\.50/);
  });

  it("fetchChartBars prioritizes M30 for supported Gate pairs", async () => {
    stubGateM30Klines();
    const data = await fetchChartBars("XAUUSD");
    assert.ok(data !== null, "fetchChartBars should return data for XAUUSD");
    assert.equal(data.timeframe, "M30", "Default timeframe should be M30");
    assert.equal(data.source, "gate");
    assert.ok(data.bars.length >= 30, "Should contain at least MIN_BARS bars");
  });

  it("renderPositionChartPng produces a valid PNG Buffer with M30 bars", async () => {
    stubGateM30Klines();
    const demo = buildDemoPosition("XAUUSD", 2650, { type: "BUY", volume: 0.2 });
    const png = await renderPositionChartPng("XAUUSD", demo, { language: "vi" });

    assert.ok(png instanceof Buffer, "renderPositionChartPng should return a Buffer");
    assert.ok(png.length > 1000, "PNG buffer should not be empty");
    // Verify PNG header signature (0x89 0x50 0x4E 0x47)
    assert.equal(png[0], 0x89);
    assert.equal(png[1], 0x50);
    assert.equal(png[2], 0x4e);
    assert.equal(png[3], 0x47);
  });

  it("fetchChartBars supports historical range query for XAUUSD", async () => {
    stubGateM30Klines();
    const oct28UtcMs = Date.parse("2026-10-28T09:16:12Z");
    const beginTimeSec = Math.floor(oct28UtcMs / 1000) - 36 * 3600;
    const endTimeSec = Math.floor(oct28UtcMs / 1000) + 24 * 3600;

    const data = await fetchChartBars("XAUUSD", undefined, "m30", false, { beginTimeSec, endTimeSec });
    assert.ok(data !== null, "fetchChartBars with range should return data");
    assert.equal(data.source, "gate");
    assert.ok(data.bars.length >= 20, "Should contain historical bars");
    // Check that bars overlap the requested range
    const firstBar = data.bars[0];
    const lastBar = data.bars[data.bars.length - 1];
    assert.ok(firstBar.timestamp <= oct28UtcMs, "First bar should be before or at open time");
    assert.ok(lastBar.timestamp >= oct28UtcMs, "Last bar should be after open time");
  });
});

describe("ensurePositionCandleCoverage", () => {
  it("appends a missing forming M30 bar when position closes past the last closed bar", () => {
    const startTs = Date.UTC(2026, 10, 27, 12, 0, 0);
    const closedBars: OhlcBar[] = [
      { timestamp: startTs, open: 3678, high: 3681, low: 3672, close: 3674 },
      { timestamp: startTs + 30 * 60_000, open: 3674, high: 3676, low: 3668, close: 3670 },
    ];

    const covered = ensurePositionCandleCoverage(
      closedBars,
      {
        type: "SELL",
        openPrice: 3679.03,
        currentPrice: 3649.03,
        openTime: "2026.11.27 11:31:31",
        closeTime: "2026.11.27 15:20:03",
        isClosed: true,
      },
      "m30"
    );

    const expectedCloseBucket = Date.UTC(2026, 10, 27, 13, 0, 0);
    assert.equal(covered.length, 3);
    assert.equal(covered[2]!.timestamp, expectedCloseBucket);
    assert.equal(covered[2]!.open, 3670);
    assert.equal(covered[2]!.close, 3649.03);
    assert.ok(covered[2]!.low <= 3649.03);
  });

  it("extends tight spread wick within 0.5% without modifying prices outside tolerance", () => {
    const startTs = Date.UTC(2026, 10, 27, 13, 0, 0);
    const bar: OhlcBar = {
      timestamp: startTs,
      open: 3670,
      high: 3672,
      low: 3651,
      close: 3652,
    };

    const widened = ensurePositionCandleCoverage(
      [bar],
      {
        type: "SELL",
        openPrice: 3675,
        currentPrice: 3649.03,
        openTime: new Date(startTs).toISOString(),
        closeTime: new Date(startTs + 10 * 60_000).toISOString(),
        isClosed: true,
      },
      "m30"
    );
    assert.equal(widened[0]!.low, 3649.03);

    const untouchedFx: OhlcBar = {
      timestamp: startTs,
      open: 1.09,
      high: 1.092,
      low: 1.089,
      close: 1.091,
    };
    const fxResult = ensurePositionCandleCoverage(
      [untouchedFx],
      {
        type: "SELL",
        openPrice: 1.091,
        currentPrice: 1.05,
        openTime: new Date(startTs).toISOString(),
        closeTime: new Date(startTs + 10 * 60_000).toISOString(),
        isClosed: true,
      },
      "m30"
    );
    assert.equal(fxResult[0]!.low, 1.089);
  });
});
