import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildCleanLevels,
  buildCleanBoxes,
  buildCleanMarkers,
  buildCleanLines,
  buildCleanSegments,
} from "./chart-cleaner";
import { PRESETS } from "./indicator-profiles";
import type { TradingCandle } from "@/components/charts/trading-chart";
import type { DeskAdhdIndicators } from "./types";

const sampleCandles: TradingCandle[] = [
  { time: 1710000000, open: 2150, high: 2160, low: 2145, close: 2155 },
  { time: 1710000060, open: 2155, high: 2165, low: 2150, close: 2160 },
  { time: 1710000120, open: 2160, high: 2170, low: 2158, close: 2168 },
  { time: 1710000180, open: 2168, high: 2175, low: 2162, close: 2165 },
  { time: 1710000240, open: 2165, high: 2180, low: 2160, close: 2172 },
];

const mockAdhdData: DeskAdhdIndicators = {
  vwap: {
    vwap: sampleCandles.map((c) => ({ time: c.time, value: 2162 })),
    upperBand: sampleCandles.map((c) => ({ time: c.time, value: 2175 })),
    lowerBand: sampleCandles.map((c) => ({ time: c.time, value: 2150 })),
  },
  ema: {
    ema89: sampleCandles.map((c) => ({ time: c.time, value: 2152 })),
  },
  smc: {
    bullObs: [
      {
        top: 2155,
        bottom: 2148,
        mid: 2151.5,
        startTime: 1710000000,
        endTime: 1710000240,
        isBull: true,
        isBreaker: false,
        mitigated: false,
      },
    ],
    bearObs: [],
    bullBbs: [],
    bearBbs: [
      {
        top: 2185,
        bottom: 2178,
        mid: 2181.5,
        startTime: 1710000000,
        endTime: 1710000240,
        isBull: false,
        isBreaker: true,
        mitigated: false,
      },
    ],
  },
  htf: {
    pdh: 2175,
    pdl: 2140,
    d2High: 2180,
    d2Low: 2135,
    pwh: 2200,
    pwl: 2120,
  },
  killzones: [
    {
      name: "London",
      startTime: 1710000000,
      endTime: 1710000180,
      high: 2175,
      low: 2150,
      range: 25,
    },
  ],
  mtfDashboard: {
    bullCount: 8,
    totalCount: 10,
    scorePct: 80,
    ratingText: "SIÊU TĂNG (80%)",
    ratingColor: "#00E676",
    ratingBg: "#133816",
    isHighConfluence: true,
    timeframes: [],
    ema89Trend: {
      emaValue: 2152,
      lastPrice: 2172,
      isAbove: true,
      diffPct: 0.93,
    },
  },
};

describe("ADHD Chart Cleaner Suite", () => {
  describe("buildCleanLevels", () => {
    it("returns empty levels for clean preset", () => {
      const levels = buildCleanLevels({
        adhd: mockAdhdData,
        indicators: PRESETS.clean,
      });
      assert.equal(levels.length, 0);
    });

    it("generates HTF levels when key_levels preset is active", () => {
      const levels = buildCleanLevels({
        adhd: mockAdhdData,
        indicators: PRESETS.key_levels,
      });
      assert.ok(levels.length >= 6, `Expected at least 6 HTF levels, got ${levels.length}`);
      
      const pdh = levels.find((l) => l.title.startsWith("PDH"));
      assert.ok(pdh);
      assert.equal(pdh.price, 2175);
    });
  });

  describe("buildCleanBoxes", () => {
    it("returns empty boxes for clean preset", () => {
      const boxes = buildCleanBoxes({
        adhd: mockAdhdData,
        indicators: PRESETS.clean,
        candles: sampleCandles,
      });
      assert.equal(boxes.length, 0);
    });

    it("renders SMC OB and BB boxes with 50% Mean Threshold in smc_blocks preset", () => {
      const boxes = buildCleanBoxes({
        adhd: mockAdhdData,
        indicators: PRESETS.smc_blocks,
        candles: sampleCandles,
      });
      assert.equal(boxes.length, 2);
      const ob = boxes.find((b) => b.kind === "ob");
      const bb = boxes.find((b) => b.kind === "breaker");
      assert.ok(ob && bb);
      assert.equal(ob.midline, true);
      assert.equal(ob.midlineLabel, "50% MT");
    });

    it("renders ICT Killzone box in key_levels preset", () => {
      const boxes = buildCleanBoxes({
        adhd: mockAdhdData,
        indicators: PRESETS.key_levels,
        candles: sampleCandles,
      });
      const kz = boxes.find((b) => b.kind === "session");
      assert.ok(kz);
      assert.ok(kz.label?.includes("London"));
    });

    it("renders market break boxes when breaks indicator is enabled with symbol", () => {
      const friSec = Math.floor(new Date("2026-03-20T12:00:00Z").getTime() / 1000);
      const monSec = Math.floor(new Date("2026-03-23T12:00:00Z").getTime() / 1000);
      const weekendCandles: TradingCandle[] = [
        { time: friSec, open: 2150, high: 2160, low: 2140, close: 2155 },
        { time: monSec, open: 2155, high: 2165, low: 2150, close: 2160 },
      ];

      const boxes = buildCleanBoxes({
        adhd: mockAdhdData,
        indicators: { ...PRESETS.clean, breaks: true },
        candles: weekendCandles,
        symbol: "XAUUSD",
      });
      const breakBox = boxes.find((b) => b.sessionTag === "Weekend Break");
      assert.ok(breakBox != null);
      assert.equal(breakBox.kind, "session");

      const btcBoxes = buildCleanBoxes({
        adhd: mockAdhdData,
        indicators: { ...PRESETS.clean, breaks: true },
        candles: weekendCandles,
        symbol: "BTCUSD",
      });
      assert.equal(btcBoxes.length, 0);
    });
  });

  describe("buildCleanSegments", () => {
    it("returns empty segments when orderflow and pivot points are removed", () => {
      const segments = buildCleanSegments({
        adhd: mockAdhdData,
        indicators: PRESETS.key_levels,
        candles: sampleCandles,
      });
      assert.equal(segments.length, 0);
    });
  });

  describe("buildCleanMarkers", () => {
    it("returns empty markers when signals are removed", () => {
      const markers = buildCleanMarkers({
        adhd: mockAdhdData,
        indicators: PRESETS.trend_mtf,
      });
      assert.equal(markers.length, 0);
    });
  });

  describe("buildCleanLines", () => {
    it("returns empty lines for clean preset", () => {
      const lines = buildCleanLines({
        adhd: mockAdhdData,
        indicators: PRESETS.clean,
        candles: sampleCandles,
      });
      assert.equal(lines.length, 0);
    });

    it("renders only EMA 89 in trend_mtf preset", () => {
      const lines = buildCleanLines({
        adhd: mockAdhdData,
        indicators: PRESETS.trend_mtf,
        candles: sampleCandles,
      });
      assert.equal(lines.length, 1);
      assert.equal(lines[0]!.key, "adhd-ema-89");
      assert.equal(lines[0]!.color, "#FF0000");
    });

    it("renders VWAP and StdDev bands in vwap preset", () => {
      const lines = buildCleanLines({
        adhd: mockAdhdData,
        indicators: PRESETS.vwap,
        candles: sampleCandles,
      });
      assert.equal(lines.length, 3);
      assert.ok(lines.some((l) => l.key === "adhd-vwap"));
      assert.ok(lines.some((l) => l.key === "adhd-vwap-upper"));
      assert.ok(lines.some((l) => l.key === "adhd-vwap-lower"));
    });
  });
});
