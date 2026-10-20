import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildCleanLevels,
  buildCleanBoxes,
  buildCleanMarkers,
} from "./chart-cleaner";
import { PRESETS, DEFAULT_INDICATORS } from "./indicator-profiles";
import type { TradingCandle } from "@/components/charts/trading-chart";

const sampleCandles: TradingCandle[] = [
  { time: 1710000000, open: 2150, high: 2160, low: 2145, close: 2155 },
  { time: 1710000060, open: 2155, high: 2165, low: 2150, close: 2160 },
  { time: 1710000120, open: 2160, high: 2170, low: 2158, close: 2168 },
  { time: 1710000180, open: 2168, high: 2175, low: 2162, close: 2165 },
  { time: 1710000240, open: 2165, high: 2180, low: 2160, close: 2172 },
];

describe("buildCleanLevels", () => {
  it("enforces strict Clutter Guard cap of <= 5 levels total", () => {
    const srLevels = [
      { price: 2150, kind: "support" },
      { price: 2140, kind: "support" },
      { price: 2130, kind: "support" },
      { price: 2120, kind: "support" },
      { price: 2180, kind: "resistance" },
      { price: 2190, kind: "resistance" },
      { price: 2200, kind: "resistance" },
      { price: 2210, kind: "resistance" },
    ];

    const levels = buildCleanLevels({
      srLevels,
      premiumDiscount: {
        equilibrium: 2165,
        dealingRangeHigh: 2220,
        dealingRangeLow: 2110,
      },
      drawOnLiquidity: {
        bsl: { level: 2200, description: "Major High" },
        ssl: { level: 2130, description: "Major Low" },
      },
      pivot: {
        current: { pivot: 2166, r1: 2180, s1: 2150 },
      },
      currentPrice: 2170,
      indicators: PRESETS.full,
    });

    assert.ok(levels.length <= 5, `Expected levels <= 5, got ${levels.length}`);
    const eq = levels.find((l) => l.title === "EQ 50%");
    assert.ok(eq, "EQ 50% must be preserved");
    assert.equal(eq.price, 2165);
  });

  it("selects closest Resistance and Support around currentPrice", () => {
    const srLevels = [
      { price: 2100, kind: "support" },
      { price: 2150, kind: "support" }, // closest support to 2165
      { price: 2180, kind: "resistance" }, // closest resistance to 2165
      { price: 2250, kind: "resistance" },
    ];

    const levels = buildCleanLevels({
      srLevels,
      currentPrice: 2165,
      indicators: {
        ...PRESETS.clean,
        sr: true,
      },
    });

    assert.equal(levels.length, 2);
    const res = levels.find((l) => l.title === "Kháng cự");
    const sup = levels.find((l) => l.title === "Hỗ trợ");
    assert.ok(res && sup);
    assert.equal(res.price, 2180);
    assert.equal(sup.price, 2150);
  });

  it("converts BSL/SSL into clean horizontal levels and ignores swept liquidity", () => {
    const liquidity = [
      { side: "buy_side" as const, level: 2190, swept: false },
      { side: "buy_side" as const, level: 2185, swept: true }, // swept - must be ignored!
      { side: "sell_side" as const, level: 2140, swept: false },
      { side: "sell_side" as const, level: 2135, swept: true }, // swept - must be ignored!
    ];

    const levels = buildCleanLevels({
      liquidity,
      currentPrice: 2165,
      indicators: {
        ...PRESETS.clean,
        liq: true,
      },
    });

    assert.equal(levels.length, 2);
    const bsl = levels.find((l) => l.title === "$$$ BSL");
    const ssl = levels.find((l) => l.title === "$$$ SSL");
    assert.ok(bsl && ssl);
    assert.equal(bsl.price, 2190);
    assert.equal(ssl.price, 2140);
  });

  it("draws only central Pivot P and never the full 7-line grid", () => {
    const levels = buildCleanLevels({
      pivot: {
        current: { pivot: 2160, r1: 2180, r2: 2200, r3: 2220, s1: 2140, s2: 2120, s3: 2100 },
      },
      currentPrice: 2165,
      indicators: {
        ...PRESETS.clean,
        pivot: true,
      },
    });

    assert.equal(levels.length, 1);
    assert.equal(levels[0]?.title, "Pivot P");
    assert.equal(levels[0]?.price, 2160);
  });

  it("returns empty array when all indicators are off (clean preset)", () => {
    const levels = buildCleanLevels({
      srLevels: [{ price: 2100, kind: "support" }],
      premiumDiscount: { equilibrium: 2150 },
      drawOnLiquidity: { bsl: { level: 2200 } },
      currentPrice: 2150,
      indicators: PRESETS.clean,
    });
    assert.equal(levels.length, 0);
  });
});

describe("buildCleanBoxes", () => {
  it("completely eliminates mitigated/invalidated boxes (zero dead boxes)", () => {
    const smcData = {
      fvg: [
        { direction: "bull" as const, top: 2155, bottom: 2150, mitigated: true, ce: 2152.5 },
        { direction: "bear" as const, top: 2180, bottom: 2175, mitigated: true, ce: 2177.5 },
        { direction: "bull" as const, top: 2160, bottom: 2158, mitigated: false, ce: 2159 },
      ],
      orderBlocks: [
        { direction: "bull" as const, top: 2148, bottom: 2140, status: "mitigated" as const },
        { direction: "bear" as const, top: 2195, bottom: 2190, status: "invalidated" as const },
        { direction: "bull" as const, top: 2152, bottom: 2146, status: "active" as const },
      ],
    };

    const boxes = buildCleanBoxes({
      smcData,
      indicators: { ...PRESETS.clean, fvg: true, ob: true },
      currentPrice: 2165,
    });

    assert.equal(boxes.length, 2);
    assert.ok(boxes.every((b) => !b.label?.includes("FILL") && !b.label?.includes("MIT")));
    const fvgBox = boxes.find((b) => b.kind === "fvg");
    const obBox = boxes.find((b) => b.kind === "ob");
    assert.ok(fvgBox);
    assert.ok(obBox);
    assert.equal(fvgBox.top, 2160);
    assert.equal(obBox.top, 2152);
  });

  it("caps active FVG to at most 2 (1 bull, 1 bear) closest to price", () => {
    const smcData = {
      fvg: [
        { direction: "bull" as const, top: 2130, bottom: 2125, mitigated: false },
        { direction: "bull" as const, top: 2150, bottom: 2145, mitigated: false }, // closer bull
        { direction: "bear" as const, top: 2180, bottom: 2175, mitigated: false }, // closer bear
        { direction: "bear" as const, top: 2210, bottom: 2205, mitigated: false },
      ],
    };

    const boxes = buildCleanBoxes({
      smcData,
      indicators: { ...PRESETS.clean, fvg: true },
      currentPrice: 2165,
    });

    assert.equal(boxes.length, 2);
    assert.equal(boxes[0]?.top, 2150);
    assert.equal(boxes[1]?.top, 2180);
    assert.equal(boxes[0]?.label, "FVG");
    assert.equal(boxes[0]?.midlineLabel, "CE 50%");
  });

  it("handles Breaker blocks with dashed border and breaker label", () => {
    const smcData = {
      orderBlocks: [
        { direction: "bull" as const, top: 2170, bottom: 2160, status: "breaker" as const, isBreaker: true },
      ],
    };

    const boxes = buildCleanBoxes({
      smcData,
      indicators: { ...PRESETS.clean, ob: true },
      currentPrice: 2165,
    });

    assert.equal(boxes.length, 1);
    assert.equal(boxes[0]?.label, "Breaker");
    assert.equal(boxes[0]?.dashed, true);
    assert.equal(boxes[0]?.kind, "breaker");
    assert.equal(boxes[0]?.midlineLabel, "MT 50%");
  });

  it("does not create boxes for liquidity (rendered as levels instead)", () => {
    const smcData = {
      liquidity: [
        { side: "buy_side" as const, level: 2200, swept: false },
      ],
    };

    const boxes = buildCleanBoxes({
      smcData,
      indicators: { ...PRESETS.clean, liq: true },
      currentPrice: 2165,
    });

    assert.equal(boxes.length, 0);
  });
});

describe("buildCleanMarkers", () => {
  it("returns empty array when structure indicator is disabled", () => {
    const markers = buildCleanMarkers({
      structureEvents: [
        { type: "mss", direction: "bull", level: 2170, brokenTime: "2024-03-09T18:41:00.000Z" },
      ],
      indicators: { ...DEFAULT_INDICATORS, structure: false },
      candleData: sampleCandles,
    });
    assert.equal(markers.length, 0);
  });

  it("maps MSS events to arrow shapes and #38bdf8 color", () => {
    const markers = buildCleanMarkers({
      structureEvents: [
        { type: "mss", direction: "bull", level: 2170, brokenIndex: 2 },
        { type: "mss", direction: "bear", level: 2150, brokenIndex: 4 },
      ],
      indicators: { ...DEFAULT_INDICATORS, structure: true },
      candleData: sampleCandles,
    });

    assert.equal(markers.length, 2);
    assert.equal(markers[0]?.shape, "arrowUp");
    assert.equal(markers[0]?.text, "MSS ↑");
    assert.equal(markers[0]?.color, "#38bdf8");
    assert.equal(markers[0]?.position, "belowBar");

    assert.equal(markers[1]?.shape, "arrowDown");
    assert.equal(markers[1]?.text, "MSS ↓");
    assert.equal(markers[1]?.color, "#38bdf8");
    assert.equal(markers[1]?.position, "aboveBar");
  });

  it("maps BOS events to square shape and CHoCH to circle shape", () => {
    const markers = buildCleanMarkers({
      structureEvents: [
        { type: "bos", direction: "bull", level: 2165, brokenIndex: 1 },
        { type: "choch", direction: "bear", level: 2155, brokenIndex: 3 },
      ],
      indicators: { ...DEFAULT_INDICATORS, structure: true },
      candleData: sampleCandles,
    });

    assert.equal(markers.length, 2);
    assert.equal(markers[0]?.shape, "square");
    assert.equal(markers[0]?.text, "BOS");
    assert.equal(markers[0]?.color, "#10b981");

    assert.equal(markers[1]?.shape, "circle");
    assert.equal(markers[1]?.text, "CHoCH");
    assert.equal(markers[1]?.color, "#f59e0b");
  });

  it("limits to at most the 3 most recent structure events and sorts by time ascending", () => {
    const markers = buildCleanMarkers({
      structureEvents: [
        { type: "bos", direction: "bull", level: 2140, brokenIndex: 0 },
        { type: "choch", direction: "bear", level: 2150, brokenIndex: 1 },
        { type: "bos", direction: "bull", level: 2160, brokenIndex: 2 },
        { type: "bos", direction: "bull", level: 2165, brokenIndex: 3 },
        { type: "mss", direction: "bull", level: 2170, brokenIndex: 4 },
      ],
      indicators: { ...DEFAULT_INDICATORS, structure: true },
      candleData: sampleCandles,
    });

    assert.equal(markers.length, 3);
    assert.equal(markers[0]?.time, sampleCandles[2]?.time);
    assert.equal(markers[1]?.time, sampleCandles[3]?.time);
    assert.equal(markers[2]?.time, sampleCandles[4]?.time);
    assert.ok(markers[0].time <= markers[1].time && markers[1].time <= markers[2].time);
  });
});
