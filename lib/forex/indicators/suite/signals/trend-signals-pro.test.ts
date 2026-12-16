import { describe, expect, it } from "bun:test";
import type { TradingCandle } from "@/lib/charts/types";
import { buildTrendSignalsChartIndicator } from "@/lib/desk/trend-signals-indicator";
import type { SuiteBar } from "../types";
import {
  computeTrendSignalsPro,
  DEFAULT_TREND_SIGNALS_OPTIONS,
  type TrendSignalEngine,
} from "./trend-signals-pro";

function makeTrendWaveBars(count = 120): SuiteBar[] {
  const bars: SuiteBar[] = [];
  const baseTime = 1710000000;
  let price = 2000;
  for (let i = 0; i < count; i++) {
    const phase = Math.floor(i / 25) % 2;
    const step = phase === 0 ? 4.5 : -4.5;
    const open = price;
    const close = open + step;
    const high = Math.max(open, close) + 2.0;
    const low = Math.min(open, close) - 2.0;
    bars.push({
      time: baseTime + i * 900,
      open,
      high,
      low,
      close,
      volume: 1000 + i * 10,
    });
    price = close;
  }
  return bars;
}

describe("Trend Signals Pro Engine (indi.pine port)", () => {
  const waveBars = makeTrendWaveBars(140);

  it("runs all 5 signal engines cleanly and generates buy/sell + TP/SL stats", () => {
    const engines: TrendSignalEngine[] = [
      "twin_trend",
      "chandelier",
      "chandelier_pro",
      "supertrend",
      "range_filter",
    ];
    for (const engine of engines) {
      const res = computeTrendSignalsPro(waveBars, {
        engine,
        atrLen: 5,
        sensitivity: 1.5,
      });
      expect(res.signalDirs.length).toBe(waveBars.length);
      expect(res.trailStops.length).toBe(waveBars.length);
      expect(res.stats.totalSignals).toBeGreaterThan(0);
      expect(res.trades.length).toBe(res.stats.totalSignals);
      expect(Number.isFinite(res.stats.netR)).toBe(true);
      expect(Number.isFinite(res.stats.winRatePct)).toBe(true);
    }
  });

  it("tracks TP1 -> TP2 -> TP3 hits and Pine netR accounting accurately", () => {
    // Craft bars: downtrend first to set dir=-1, then sharp reversal up hitting TP1, TP2, TP3
    const bars: SuiteBar[] = [];
    const baseTime = 1710000000;
    let p = 2100;
    for (let i = 0; i < 20; i++) {
      bars.push({
        time: baseTime + i * 900,
        open: p,
        high: p + 1,
        low: p - 5,
        close: p - 4,
        volume: 500,
      });
      p -= 4;
    }
    // Strong breakout upward to trigger BUY and hit TP1/TP2/TP3
    for (let i = 20; i < 55; i++) {
      bars.push({
        time: baseTime + i * 900,
        open: p,
        high: p + 12,
        low: p - 1,
        close: p + 10,
        volume: 800,
      });
      p += 10;
    }

    const res = computeTrendSignalsPro(bars, {
      engine: "supertrend",
      atrLen: 5,
      sensitivity: 1.5,
      tp1Mult: 1.0,
      tp2Mult: 2.0,
      tp3Mult: 3.0,
      tp3Action: "exit_full",
    });

    const buyTrades = res.trades.filter((t) => t.isLong);
    expect(buyTrades.length).toBeGreaterThanOrEqual(1);
    const firstBuy = buyTrades[0]!;
    expect(firstBuy.tp1Hit).toBe(true);
    expect(firstBuy.tp2Hit).toBe(true);
    expect(firstBuy.tp3Hit).toBe(true);
    expect(firstBuy.exitReason).toBe("tp3");
    expect(firstBuy.pineR).toBeCloseTo(3.0, 4);
    expect(firstBuy.splitR).toBeCloseTo(2.0, 4);
    expect(res.stats.tp1Hits).toBeGreaterThanOrEqual(1);
    expect(res.stats.tp2Hits).toBeGreaterThanOrEqual(1);
    expect(res.stats.tp3Hits).toBeGreaterThanOrEqual(1);
  });

  it("respects enableBe + step_lock trailing SL and wait_exit execution mode", () => {
    const resWait = computeTrendSignalsPro(waveBars, {
      engine: "supertrend",
      atrLen: 5,
      sensitivity: 1.2,
      enableBe: true,
      slTrailMode: "step_lock",
      tradeExecMode: "wait_exit",
    });
    const resRev = computeTrendSignalsPro(waveBars, {
      engine: "supertrend",
      atrLen: 5,
      sensitivity: 1.2,
      enableBe: true,
      slTrailMode: "step_lock",
      tradeExecMode: "reverse",
    });
    expect(resWait.stats.totalSignals).toBeLessThanOrEqual(resRev.stats.totalSignals);
  });

  it("builds AuroraChart primitives (markers, trail lines, R:R box, TP/SL segments, active levels)", () => {
    const candles: TradingCandle[] = waveBars.map((b) => ({
      time: b.time,
      open: b.open,
      high: b.high,
      low: b.low,
      close: b.close,
      volume: b.volume,
    }));

    const out = buildTrendSignalsChartIndicator({
      candles,
      params: {
        ...DEFAULT_TREND_SIGNALS_OPTIONS,
        atrLen: 5,
        sensitivity: 1.5,
        showTrailLine: true,
        showRrBox: true,
        showTpMarkers: true,
        showPerfTable: true,
      },
      symbol: "XAUUSD",
      timeframe: "m15",
      decimals: 2,
      isDark: true,
      isVi: true,
    });

    expect(out.lines.length).toBe(2);
    expect(out.levels.length).toBe(0);
    const sigMarkers = out.markers.filter((m) => m.text === "BUY" || m.text === "SELL");
    expect(sigMarkers.length).toBeGreaterThan(0);
    expect(sigMarkers.every((m) => m.variant === "solid")).toBe(true);
    const milestoneMarkers = out.markers.filter((m) => m.kind === "history");
    expect(milestoneMarkers.every((m) => m.variant === "subtle")).toBe(true);
    expect(out.boxes.length).toBe(1);
    expect(out.boxes[0]!.kind).toBe("risk_reward");
    expect(out.segments.some((s) => s.id.startsWith("tsp-seg-tp1-"))).toBe(true);
    expect(out.segments.some((s) => s.id.startsWith("tsp-seg-tp3-"))).toBe(true);
  });

  it("handles 20,000+ candles without slicing or timing out so long chart scroll keeps signals", () => {
    const longBars = makeTrendWaveBars(20_000);
    const candles: TradingCandle[] = longBars.map((b) => ({
      time: b.time,
      open: b.open,
      high: b.high,
      low: b.low,
      close: b.close,
      volume: b.volume,
    }));
    const t0 = performance.now();
    const out = buildTrendSignalsChartIndicator({
      candles,
      params: {
        ...DEFAULT_TREND_SIGNALS_OPTIONS,
        atrLen: 10,
        sensitivity: 3.0,
        showTrailLine: false,
        showRrBox: true,
        showTpMarkers: true,
        showPerfTable: true,
      },
      symbol: "XAUUSD",
      timeframe: "m1",
      decimals: 2,
      isDark: false,
      isVi: true,
    });
    const elapsedMs = performance.now() - t0;
    const firstBuyOrSell = out.markers.find((m) => m.text === "BUY" || m.text === "SELL");
    expect(firstBuyOrSell).toBeDefined();
    // Must emit signals in the early portion of the 20k history (well before the last 5,000 bars)
    expect(firstBuyOrSell!.time).toBeLessThan(candles[5000]!.time);
    expect(elapsedMs).toBeLessThan(250);
  });

  it("supports confirmBars anti-whipsaw debounce, trendBiasLen EMA filter, and pullback re-entry (SELL+)", () => {
    // 1. Continuous downtrend with an early TP3 hit, a 1-bar spike whipsaw attempt, and a pullback to EMA21 followed by drop
    const bars: SuiteBar[] = [];
    const baseTime = 1710000000;
    let p = 2300;
    // Slight rise first so Twin flips bearish on drop
    for (let i = 0; i < 15; i++) {
      bars.push({ time: baseTime + i * 300, open: p, high: p + 1, low: p - 0.5, close: p + 0.5, volume: 300 });
      p += 0.5;
    }
    // Initial selloff -> triggers SELL and hits TP3
    for (let i = 15; i < 32; i++) {
      bars.push({ time: baseTime + i * 300, open: p, high: p + 0.5, low: p - 5.0, close: p - 4.5, volume: 500 });
      p -= 4.5;
    }
    // Mild pause so EMA21 catches up to price while staying well below SuperTrend stop band
    for (let i = 32; i < 55; i++) {
      bars.push({ time: baseTime + i * 300, open: p, high: p + 1.0, low: p - 1.2, close: p - 0.1, volume: 350 });
      p -= 0.1;
    }
    // Pullback touching above EMA21 without flipping SuperTrend stop, then continuation drop
    for (let i = 55; i < 58; i++) {
      bars.push({ time: baseTime + i * 300, open: p, high: p + 2.2, low: p - 0.2, close: p + 1.2, volume: 400 });
      p += 1.2;
    }
    for (let i = 58; i < 80; i++) {
      bars.push({ time: baseTime + i * 300, open: p, high: p + 0.2, low: p - 4.5, close: p - 4.0, volume: 600 });
      p -= 4.0;
    }

    const withReentry = computeTrendSignalsPro(bars, {
      engine: "supertrend",
      atrLen: 5,
      sensitivity: 6.0,
      slCalcMode: "atr_mult",
      slAtrMult: 1.0,
      confirmBars: 2,
      trendBiasLen: 50,
      reentryPullback: true,
    });
    const reentries = withReentry.trades.filter((t) => t.isReentry);
    expect(reentries.length).toBeGreaterThanOrEqual(1);
    expect(reentries.every((t) => !t.isLong)).toBe(true);

    const chart = buildTrendSignalsChartIndicator({
      candles: bars.map((b) => ({ ...b, volume: b.volume })),
      params: {
        ...DEFAULT_TREND_SIGNALS_OPTIONS,
        engine: "supertrend",
        atrLen: 5,
        sensitivity: 6.0,
        slCalcMode: "atr_mult",
        slAtrMult: 1.0,
        confirmBars: 2,
        trendBiasLen: 50,
        reentryPullback: true,
        showTrailLine: false,
        showRrBox: true,
        showTpMarkers: true,
        showPerfTable: true,
      },
      symbol: "XAUUSD",
      timeframe: "m5",
      decimals: 2,
      isDark: true,
      isVi: true,
    });
    expect(chart.markers.some((m) => m.text === "SELL+" && m.variant === "solid")).toBe(true);
  });
});
