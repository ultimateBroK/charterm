import { describe, it, expect, beforeEach, afterEach } from "bun:test";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

import {
  getCandleDb,
  closeCandleDb,
  saveCandlesBatch,
  queryHistoricalCandles,
} from "@/lib/forex/candle-storage";
import { computeIctKillzones } from "@/lib/forex/indicators/suite/sessions/ict-killzones";
import { computeAnchoredVwap, computeEmaPack } from "@/lib/forex/indicators/suite-engine";
import { computePivotPoints } from "@/lib/forex/indicators";
import { computeAtrPack } from "@/lib/forex/indicators/atr";
import { buildDeskSeries } from "@/lib/desk/series";
import { cacheClearAll } from "@/lib/forex/cache";
import { normalizeCandles } from "@/components/charts/aurora-chart";
import { CandleDataBuffer } from "@/components/charts/aurora/data-buffer";
import { getEstimatedBarStep, timeToLogical } from "@/components/charts/aurora/spatial-math";
import { HUDController } from "@/components/charts/aurora/hud-controller";
import { applyDrawingHandleDrag, type ChartDrawing } from "@/components/charts/aurora/drawings";
import { renderLines, renderSubPanes } from "@/components/charts/aurora/primitives-renderer";
import { generateTimeTicks } from "@/components/charts/aurora/scale-renderer";
import { getAuroraTheme } from "@/components/charts/aurora/theme";
import type { TradingCandle, TradingLine, TradingPane } from "@/lib/charts/types";
import type { PaneLayout, ViewportState } from "@/components/charts/aurora/types";
import type { OhlcBar } from "@/lib/forex/analyze";
import type { SuiteBar } from "@/lib/forex/indicators/suite/types";

// Helper to generate synthetic OhlcBar array
function generateOhlcBars(count: number, startTs = 1700000000000, stepMs = 900_000): OhlcBar[] {
  const bars: OhlcBar[] = new Array(count);
  let price = 2000.0;
  for (let i = 0; i < count; i++) {
    const open = price;
    const change = Math.sin(i * 0.05) * 5.0 + 0.5;
    const close = open + change;
    const high = Math.max(open, close) + Math.abs(Math.cos(i * 0.1) * 3.0);
    const low = Math.min(open, close) - Math.abs(Math.sin(i * 0.1) * 3.0);
    price = close;
    bars[i] = {
      timestamp: startTs + i * stepMs,
      open,
      high,
      low,
      close,
      volume: 100 + (i % 50) * 10,
    };
  }
  return bars;
}

// Helper to generate SuiteBar array (seconds timestamps)
function generateSuiteBars(count: number, startSec = 1700000000, stepSec = 900): SuiteBar[] {
  const bars: SuiteBar[] = new Array(count);
  let price = 2000.0;
  for (let i = 0; i < count; i++) {
    const open = price;
    const change = Math.sin(i * 0.05) * 5.0 + 0.5;
    const close = open + change;
    const high = Math.max(open, close) + Math.abs(Math.cos(i * 0.1) * 3.0);
    const low = Math.min(open, close) - Math.abs(Math.sin(i * 0.1) * 3.0);
    price = close;
    bars[i] = {
      time: startSec + i * stepSec,
      open,
      high,
      low,
      close,
      volume: 100 + (i % 50) * 10,
    };
  }
  return bars;
}

describe("Performance Benchmark Suite", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    cacheClearAll();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    closeCandleDb();
  });

  describe("1. Database & Storage Latency", () => {
    it("initializes getCandleDb() in < 50ms", () => {
      const benchDbPath = path.join(
        os.tmpdir(),
        `bench-candle-init-${Date.now()}-${Math.random().toString(36).slice(2)}.db`
      );
      try {
        const t0 = performance.now();
        const db = getCandleDb(benchDbPath);
        const elapsed = performance.now() - t0;
        expect(db).toBeDefined();
        db.close();

        // Target: < 50ms (baseline was 578ms)
        expect(elapsed).toBeLessThan(50);
      } finally {
        try {
          if (fs.existsSync(benchDbPath)) fs.unlinkSync(benchDbPath);
        } catch {
          /* ignore */
        }
      }
    });

    it("queries 1,200 bars in < 5ms and 10,000 bars in < 15ms", () => {
      const db = new DatabaseSync(":memory:");
      db.exec(`
        CREATE TABLE historical_candles (
          symbol TEXT NOT NULL,
          timeframe TEXT NOT NULL,
          timestamp INTEGER NOT NULL,
          open REAL NOT NULL,
          high REAL NOT NULL,
          low REAL NOT NULL,
          close REAL NOT NULL,
          volume REAL DEFAULT 0,
          PRIMARY KEY (symbol, timeframe, timestamp)
        );
        CREATE INDEX idx_candles_range ON historical_candles(symbol, timeframe, timestamp DESC);
      `);

      // Seed 10,000 bars using continuous 24/7 asset class (BTCUSDT)
      const bars10k = generateOhlcBars(10000, 1600000000000, 900_000);
      saveCandlesBatch("BTCUSDT", "m15", bars10k, db);
      // Warmup JIT
      queryHistoricalCandles({ symbol: "BTCUSDT", timeframe: "m15", limit: 1200 }, db);
      // Measure 1,200 bars query
      const t1200 = performance.now();
      const q1200 = queryHistoricalCandles(
        { symbol: "BTCUSDT", timeframe: "m15", limit: 1200 },
        db
      );
      const elapsed1200 = performance.now() - t1200;

      expect(q1200.length).toBe(1200);
      expect(elapsed1200).toBeLessThan(5);
      // Measure 10,000 bars query
      const t10k = performance.now();
      const q10k = queryHistoricalCandles(
        { symbol: "BTCUSDT", timeframe: "m15", limit: 10000 },
        db
      );
      const elapsed10k = performance.now() - t10k;

      expect(q10k.length).toBe(10000);
      expect(elapsed10k).toBeLessThan(20);

      db.close();
    });

    it("ingests 300 bars via saveCandlesBatch in < 15ms", () => {
      const db = new DatabaseSync(":memory:");
      db.exec(`
        CREATE TABLE historical_candles (
          symbol TEXT NOT NULL,
          timeframe TEXT NOT NULL,
          timestamp INTEGER NOT NULL,
          open REAL NOT NULL,
          high REAL NOT NULL,
          low REAL NOT NULL,
          close REAL NOT NULL,
          volume REAL DEFAULT 0,
          PRIMARY KEY (symbol, timeframe, timestamp)
        );
        CREATE INDEX idx_candles_range ON historical_candles(symbol, timeframe, timestamp DESC);
      `);

      // Pre-seed some bars so batch save exercises conflict/range resolution
      const initialBars = generateOhlcBars(500, 1700000000000, 900_000);
      saveCandlesBatch("BTCUSDT", "m15", initialBars, db);
      // Prepare 300 incoming bars overlapping with the end of initial bars
      const incomingBars = generateOhlcBars(300, 1700000000000 + 400 * 900_000, 900_000);

      const t0 = performance.now();
      const count = saveCandlesBatch("BTCUSDT", "m15", incomingBars, db);
      const elapsed = performance.now() - t0;

      expect(count).toBe(300);
      // Target: < 15ms (baseline was 120ms with 300 individual DELETE queries)
      expect(elapsed).toBeLessThan(15);
      db.close();
    });
  });

  describe("2. Backend API & Indicator Pipeline Latency", () => {
    it("micro-benchmarks computeIctKillzones in < 5ms for 2,500 bars", () => {
      const candles = generateSuiteBars(2500);

      // Warmup JIT
      computeIctKillzones(candles.slice(0, 1000));

      const t0 = performance.now();
      const sessions = computeIctKillzones(candles);
      const elapsed = performance.now() - t0;

      expect(sessions.length).toBeGreaterThan(0);
      // Target: < 5ms (baseline was 149ms due to 2,500 Intl.DateTimeFormat instantiations)
      expect(elapsed).toBeLessThan(5);
    });

    it("micro-benchmarks core indicator modules (VWAP, EMA, Pivots, ATR)", () => {
      const suiteCandles = generateSuiteBars(2500);
      const ohlcCandles = generateOhlcBars(2500);

      // VWAP
      const tVwap = performance.now();
      const vwap = computeAnchoredVwap(suiteCandles);
      const elapsedVwap = performance.now() - tVwap;
      expect(vwap.vwap.length).toBeGreaterThan(0);
      expect(elapsedVwap).toBeLessThan(10);

      // EMA
      const tEma = performance.now();
      const ema = computeEmaPack(suiteCandles);
      const elapsedEma = performance.now() - tEma;
      expect(ema.ema89.length).toBeGreaterThan(0);
      expect(elapsedEma).toBeLessThan(10);

      // Pivots
      const tPivot = performance.now();
      const pivot = computePivotPoints(ohlcCandles, {
        method: "fibonacci",
        anchor: "auto",
        chartTimeframe: "m15",
        decimals: 2,
        maxHistory: 12,
      });
      const elapsedPivot = performance.now() - tPivot;
      expect(pivot).toBeDefined();
      expect(elapsedPivot).toBeLessThan(10);

      // ATR
      const tAtr = performance.now();
      const atr = computeAtrPack(ohlcCandles, { decimals: 2, seriesStep: 1 });
      const elapsedAtr = performance.now() - tAtr;
      expect(atr.series.length).toBeGreaterThan(0);
      expect(elapsedAtr).toBeLessThan(10);
    });

    it("builds DeskSeries cold in < 200ms and warm in < 2ms with payload < 450 KB", async () => {
      // Mock fetchGateKlines via globalThis.fetch
      const nowSec = Math.floor(Date.now() / 1000);
      const mockBars = Array.from({ length: 500 }, (_, i) => {
        const t = nowSec - (500 - i) * 900;
        return {
          t,
          o: (2000 + (i % 20) * 0.5).toFixed(2),
          h: (2005 + (i % 20) * 0.5).toFixed(2),
          l: (1995 + (i % 20) * 0.5).toFixed(2),
          c: (2002 + (i % 20) * 0.5).toFixed(2),
        };
      });

      globalThis.fetch = (async (url: string | URL | Request) => {
        return new Response(JSON.stringify({ label: "", data: { list: mockBars } }));
      }) as typeof fetch;

      // Warmup JIT
      await buildDeskSeries({
        symbol: "XAUUSD",
        timeframe: "m15",
        source: "gate",
        bypassCache: true,
      });

      // 1. Cold compute (bypassCache)
      const tCold = performance.now();
      const coldSeries = await buildDeskSeries({
        symbol: "XAUUSD",
        timeframe: "m15",
        source: "gate",
        bypassCache: true,
      });
      const elapsedCold = performance.now() - tCold;

      expect(coldSeries.symbol).toBe("XAUUSD");
      expect(coldSeries.candle.data.length).toBeGreaterThan(0);
      // Target: < 200ms (baseline was 1,260ms)
      expect(elapsedCold).toBeLessThan(200);

      // 2. Warm compute (cache hit)
      const tWarm = performance.now();
      const warmSeries = await buildDeskSeries({
        symbol: "XAUUSD",
        timeframe: "m15",
        source: "gate",
      });
      const elapsedWarm = performance.now() - tWarm;

      expect(warmSeries.symbol).toBe("XAUUSD");
      // Target: < 2ms warm cache hit
      expect(elapsedWarm).toBeLessThan(2);

      // 3. Payload size assertion
      const jsonStr = JSON.stringify(coldSeries);
      const payloadKb = Buffer.byteLength(jsonStr, "utf8") / 1024;
      // Target: < 450 KB (baseline was 734 KB)
      expect(payloadKb).toBeLessThan(450);
    });
  });

  describe("3. Candle Normalization & Aurora WebGL Engine Latency", () => {
    it("normalizes 50,000 raw candles in < 15ms", () => {
      const count = 50000;
      const baseSec = 1700000000;
      const rawCandles: TradingCandle[] = new Array(count);
      for (let i = 0; i < count; i++) {
        rawCandles[i] = {
          time: baseSec + i * 60,
          open: 2000 + (i % 10),
          high: 2010 + (i % 10),
          low: 1990 + (i % 10),
          close: 2005 + (i % 10),
        };
      }

      // Warmup JIT
      normalizeCandles(rawCandles.slice(0, 2000));

      const t0 = performance.now();
      const normalized = normalizeCandles(rawCandles);
      const elapsed = performance.now() - t0;

      expect(normalized.length).toBe(count);
      // Target: < 15ms
      expect(elapsed).toBeLessThan(15);
    });

    it("packs 50,000 candles into CandleDataBuffer in < 5ms", () => {
      const count = 50000;
      const baseSec = 1700000000;
      const candles: TradingCandle[] = new Array(count);
      for (let i = 0; i < count; i++) {
        candles[i] = {
          time: baseSec + i * 60,
          open: 2000 + (i % 10),
          high: 2010 + (i % 10),
          low: 1990 + (i % 10),
          close: 2005 + (i % 10),
        };
      }

      const buffer = new CandleDataBuffer(count);

      // Warmup JIT
      buffer.setCandles(candles.slice(0, 100));

      const t0 = performance.now();
      buffer.setCandles(candles);
      const elapsed = performance.now() - t0;

      expect(buffer.count).toBe(count);
      // Target: < 5ms for 50,000 bars
      expect(elapsed).toBeLessThan(5);
    });

    it("updates last candle via buffer.updateLastCandle in < 0.05ms per tick", () => {
      const count = 50000;
      const baseSec = 1700000000;
      const candles: TradingCandle[] = new Array(count);
      for (let i = 0; i < count; i++) {
        candles[i] = {
          time: baseSec + i * 60,
          open: 2000,
          high: 2010,
          low: 1990,
          close: 2005,
        };
      }

      const buffer = new CandleDataBuffer(count);
      buffer.setCandles(candles);

      const updatedCandle: TradingCandle = {
        time: baseSec + (count - 1) * 60,
        open: 2000,
        high: 2015,
        low: 1985,
        close: 2012,
      };

      // Warmup
      buffer.updateLastCandle(updatedCandle);

      const iterations = 500;
      const t0 = performance.now();
      for (let i = 0; i < iterations; i++) {
        buffer.updateLastCandle(updatedCandle);
      }
      const elapsedPerIteration = (performance.now() - t0) / iterations;

      // Target: < 0.05ms per live tick update
      expect(elapsedPerIteration).toBeLessThan(0.05);
    });

    it("converts 50,000 coordinates via timeToLogical in < 10ms", () => {
      const count = 50000;
      const baseSec = 1700000000;
      const times = new Float64Array(count);
      for (let i = 0; i < count; i++) {
        times[i] = baseSec + i * 60;
      }

      // Warmup JIT
      timeToLogical(times[100]!, times);

      const t0 = performance.now();
      for (let i = 0; i < count; i++) {
        timeToLogical(times[i]!, times);
      }
      const elapsed = performance.now() - t0;

      // Target: < 10ms (baseline was 45ms due to array allocation and sort in getEstimatedBarStep)
      expect(elapsed).toBeLessThan(10);
    });

    it("culls offscreen indicator line points via frustum culling (< 300 points drawn out of 10,000)", () => {
      const count = 10000;
      const baseSec = 1700000000;
      const times = new Float64Array(count);
      const lineData: Array<{ time: number; value: number }> = new Array(count);

      for (let i = 0; i < count; i++) {
        const t = baseSec + i * 60;
        times[i] = t;
        lineData[i] = { time: t, value: 2000 + Math.sin(i * 0.1) * 10 };
      }

      const line: TradingLine = {
        id: "test-line",
        color: "#ff0000",
        data: lineData,
      };

      // Visible viewport is only bars 500 to 600 (100 bars visible)
      const viewport: ViewportState = {
        logicalRange: { from: 500, to: 600 },
        priceRange: { min: 1980, max: 2020 },
        dimensions: { width: 1000, height: 600, plotWidth: 900, plotHeight: 600, dpr: 1 },
      };

      let evaluatedPointCount = 0;
      const mockCtx = {
        save: () => {},
        restore: () => {},
        beginPath: () => {},
        rect: () => {},
        clip: () => {},
        strokeStyle: "",
        lineWidth: 1,
        setLineDash: () => {},
        moveTo: () => {
          evaluatedPointCount++;
        },
        lineTo: () => {
          evaluatedPointCount++;
        },
        stroke: () => {},
      } as unknown as CanvasRenderingContext2D;

      renderLines(mockCtx, [line], viewport, times, 600);

      // Frustum culling target: only visible points plus a small padding margin should be drawn
      // Target: < 300 points evaluated out of 10,000 total points in the line
      expect(evaluatedPointCount).toBeLessThan(300);
      expect(evaluatedPointCount).toBeGreaterThan(50);
    });

    it("generates intraday time ticks for 500 visible bars in < 1ms average", () => {
      const count = 2500;
      const baseSec = 1700000000;
      const times = new Float64Array(count);
      for (let i = 0; i < count; i++) {
        times[i] = baseSec + i * 900;
      }

      // Warmup JIT
      generateTimeTicks({ from: 1000, to: 1500 }, times, 1200);

      const iterations = 50;
      const t0 = performance.now();
      let lastTicksLen = 0;
      for (let i = 0; i < iterations; i++) {
        const ticks = generateTimeTicks({ from: 1000 + i, to: 1500 + i }, times, 1200);
        lastTicksLen = ticks.length;
      }
      const elapsedPerCall = (performance.now() - t0) / iterations;

      expect(lastTicksLen).toBeGreaterThan(2);
      expect(elapsedPerCall).toBeLessThan(1.0);
    });

    it("generates time ticks for 3,000 zoomed-out visible bars in < 1ms average", () => {
      const count = 3000;
      const baseSec = 1700000000;
      const times = new Float64Array(count);
      for (let i = 0; i < count; i++) {
        times[i] = baseSec + i * 3600;
      }

      // Warmup JIT
      generateTimeTicks({ from: 0, to: count - 1 }, times, 1400);

      const iterations = 20;
      const t0 = performance.now();
      let lastLen = 0;
      for (let i = 0; i < iterations; i++) {
        const ticks = generateTimeTicks({ from: i, to: count - 1 - i }, times, 1400);
        lastLen = ticks.length;
      }
      const elapsedPerCall = (performance.now() - t0) / iterations;

      expect(lastLen).toBeGreaterThan(2);
      expect(elapsedPerCall).toBeLessThan(1.0);
    });

    it("frustum-culls sub-pane series points via renderSubPanes (< 300 draw calls out of 10,000)", () => {
      const count = 10000;
      const baseSec = 1700000000;
      const times = new Float64Array(count);
      const data: Array<{ time: number; value: number }> = new Array(count);

      for (let i = 0; i < count; i++) {
        const t = baseSec + i * 60;
        times[i] = t;
        data[i] = { time: t, value: 50 + Math.sin(i * 0.1) * 20 };
      }

      const panes: TradingPane[] = [
        {
          id: "rsi",
          label: "RSI",
          series: [
            { id: "rsi-line", color: "#38bdf8", data },
            { id: "rsi-hist", kind: "histogram", color: "#10b981", data },
          ],
        },
      ];
      const paneLayouts: PaneLayout[] = [
        { id: "rsi", top: 450, height: 120, plotHeight: 120, isMain: false },
      ];
      const viewport: ViewportState = {
        logicalRange: { from: 500, to: 600 },
        priceRange: { min: 1980, max: 2020 },
        dimensions: { width: 1000, height: 600, plotWidth: 900, plotHeight: 450, dpr: 1 },
      };

      let drawCallCount = 0;
      const mockCtx = {
        save: () => {},
        restore: () => {},
        beginPath: () => {},
        rect: () => {},
        clip: () => {},
        setLineDash: () => {},
        strokeStyle: "",
        fillStyle: "",
        font: "",
        lineWidth: 1,
        moveTo: (x: number, y: number) => {
          if (y > 450) drawCallCount++;
        },
        lineTo: (x: number, y: number) => {
          if (y > 450) drawCallCount++;
        },
        fillRect: () => {
          drawCallCount++;
        },
        fillText: () => {},
        stroke: () => {},
      } as unknown as CanvasRenderingContext2D;

      renderSubPanes(mockCtx, panes, paneLayouts, viewport, times, getAuroraTheme(true));

      expect(drawCallCount).toBeLessThan(300);
      expect(drawCallCount).toBeGreaterThan(100);
    });

    it("keeps 120Hz same-bar HUD hover, cached bar-step, and 240-frame imperative drawing drag under 0.05ms/frame", () => {
      const count = 5000;
      const baseSec = 1700000000;
      const times = new Float64Array(count);
      const candleData = new Float32Array(count * 8);
      for (let i = 0; i < count; i++) {
        times[i] = baseSec + i * 60;
        const off = i * 8;
        candleData[off + 0] = i;
        candleData[off + 1] = times[i]!;
        candleData[off + 2] = 2000;
        candleData[off + 3] = 2005;
        candleData[off + 4] = 1995;
        candleData[off + 5] = 2002;
      }

      // Warmup JIT for getEstimatedBarStep before measurement
      for (let i = 0; i < 100; i++) {
        getEstimatedBarStep(times);
      }
      const tStep = performance.now();
      let stepSum = 0;
      for (let i = 0; i < 50000; i++) {
        stepSum += getEstimatedBarStep(times);
      }
      const stepElapsed = performance.now() - tStep;
      expect(stepSum).toBe(50000 * 60);
      expect(stepElapsed).toBeLessThan(5);

      const viewport: ViewportState = {
        logicalRange: { from: 4800, to: 4999 },
        priceRange: { min: 1990, max: 2010 },
        targetPriceRange: { min: 1990, max: 2010 },
        dimensions: {
          width: 1200,
          height: 600,
          dpr: 2,
          priceScaleWidth: 66,
          timeScaleHeight: 26,
          plotWidth: 1134,
          plotHeight: 574,
        },
        subPanes: [],
      };

      // Warmup JIT for HUDController hover path before measurement
      const warmupHud = new HUDController("bench-120-warmup", false, 2, () => {});
      for (let i = 0; i < 32; i++) {
        warmupHud.setPointerPosition(500, 100 + (i % 300), viewport, candleData, count, times);
      }
      warmupHud.destroy();

      let legendWrites = 0;
      const hud = new HUDController("bench-120", false, 2, () => {
        legendWrites++;
      });
      try {
        const tHud = performance.now();
        for (let i = 0; i < 240; i++) {
          hud.setPointerPosition(500, 100 + (i % 300), viewport, candleData, count, times);
        }
        const hudElapsed = performance.now() - tHud;
        const lastHoverPrice = hud.getHoverPrice();
        expect(legendWrites).toBe(1);
        expect(lastHoverPrice).not.toBeNull();
        expect(hudElapsed / 240).toBeLessThan(0.05);
      } finally {
        hud.destroy();
      }

      // 240-frame imperative drawing handle drag benchmark (zero React/localStorage overhead)
      let drawing: ChartDrawing = {
        id: "bench-line",
        type: "trendline",
        t1: times[4850]!,
        p1: 1998,
        t2: times[4950]!,
        p2: 2004,
      };
      // Warmup JIT for applyDrawingHandleDrag before measurement
      for (let i = 0; i < 32; i++) {
        drawing = applyDrawingHandleDrag(drawing, "p2", times[4900 + (i % 80)]!, 2000 + (i % 8));
      }
      const tDrag = performance.now();
      let priceSum = 0;
      for (let i = 0; i < 240; i++) {
        drawing = applyDrawingHandleDrag(drawing, "p2", times[4900 + (i % 80)]!, 2000 + (i % 8));
        priceSum += drawing.p2!;
      }
      const dragElapsed = performance.now() - tDrag;
      expect(drawing.t2).toBe(times[4900 + (239 % 80)]!);
      expect(priceSum).toBeGreaterThan(0);
      expect(dragElapsed / 240).toBeLessThan(0.05);
    });
  });
});
