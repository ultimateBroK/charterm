import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  fetchChartBars,
  renderPositionChartPng,
  buildDemoPosition,
} from "./chart-renderer";
import { buildPositionChartSvg } from "./chart-image";
import type { OhlcBar } from "@/lib/forex/analyze";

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
    const data = await fetchChartBars("XAUUSD");
    assert.ok(data !== null, "fetchChartBars should return data for XAUUSD");
    assert.equal(data.timeframe, "M30", "Default timeframe should be M30");
    assert.equal(data.source, "gate");
    assert.ok(data.bars.length >= 30, "Should contain at least MIN_BARS bars");
  });

  it("renderPositionChartPng produces a valid PNG Buffer with M30 bars", async () => {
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
});
