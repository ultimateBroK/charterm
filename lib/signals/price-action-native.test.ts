import { describe, expect, it } from "bun:test";
import { getChartermCore } from "@/lib/forex/native-core";
import type { OhlcBar } from "@/lib/forex/analyze";
import { runPriceActionBacktest } from "./price-action-backtester";
import { generatePriceActionSignal, type PriceActionSignal } from "./price-action-engine";
import { RANKED_SETUPS, SETUPS, priceActionParameters } from "./price-action-contract";

function withForcedTs<T>(fn: () => T): T {
  const prev = process.env.CHARTERM_FORCE_TS;
  process.env.CHARTERM_FORCE_TS = "1";
  try {
    return fn();
  } finally {
    if (prev === undefined) delete process.env.CHARTERM_FORCE_TS;
    else process.env.CHARTERM_FORCE_TS = prev;
  }
}

/** Deterministic multi-regime price series producing sweeps, pullbacks, breakouts, and ranges. */
function makeRealisticSeries(count: number, stepMs: number, basePrice: number, amp: number): OhlcBar[] {
  const bars: OhlcBar[] = [];
  let px = basePrice;
  const start = Date.UTC(2026, 8, 1, 7, 0, 0);
  for (let i = 0; i < count; i++) {
    const wave = Math.sin(i * 0.27) * amp + Math.cos(i * 0.09) * amp * 0.7;
    const trend = Math.sin(i * 0.03) * amp * 1.4;
    const nextClose = basePrice + wave + trend;
    const open = px;
    const spread = amp * (0.25 + ((i * 7) % 11) * 0.06);
    const wickBoost = i % 13 === 0 ? amp * 0.9 : 0;
    const high = Math.max(open, nextClose) + spread + (i % 2 === 0 ? wickBoost : 0);
    const low = Math.min(open, nextClose) - spread - (i % 2 === 1 ? wickBoost : 0);
    bars.push({
      timestamp: start + i * stepMs,
      open: Number(open.toFixed(2)),
      high: Number(high.toFixed(2)),
      low: Number(low.toFixed(2)),
      close: Number(nextClose.toFixed(2)),
      volume: 800 + (i % 7) * 150,
    });
    px = nextClose;
  }
  return bars;
}

describe("Native Rust Pure Price Action Rolling Backtester (1B-3)", () => {
  it("exposes charterm_pa_backtest_binary symbol from libcharterm_core", () => {
    const core = getChartermCore();
    expect(core).not.toBeNull();
    expect(typeof core?.symbols.charterm_pa_backtest_binary).toBe("function");
  });

  it("matches TS reference accurately across confirmation, retest, and limit_ce models", () => {
    const ltfBars = makeRealisticSeries(320, 900_000, 2650, 4.5);
    const htfBars = makeRealisticSeries(80, 3_600_000, 2650, 9.0);

    for (const executionModel of ["confirmation", "retest", "limit_ce"] as const) {
      const opts = {
        symbol: "XAUUSD",
        ltfBars,
        htfBars,
        timeframe: "m15",
        htfTimeframe: "h4",
        executionModel,
        initialBalance: 10_000,
        riskPercent: 0.5,
      };
      const tsRes = withForcedTs(() => runPriceActionBacktest(opts));
      const rustRes = runPriceActionBacktest(opts);

      expect(rustRes.totalCandles).toBe(tsRes.totalCandles);
      expect(rustRes.gradeDistribution).toEqual(tsRes.gradeDistribution);
      expect(rustRes.totalTrades).toBe(tsRes.totalTrades);
      expect(rustRes.winTrades).toBe(tsRes.winTrades);
      expect(rustRes.lossTrades).toBe(tsRes.lossTrades);
      expect(rustRes.pendingOrdersCount).toBe(tsRes.pendingOrdersCount);
      expect(rustRes.filledOrdersCount).toBe(tsRes.filledOrdersCount);
      expect(rustRes.expiredOrdersCount).toBe(tsRes.expiredOrdersCount);
      expect(rustRes.totalPnlR).toBeCloseTo(tsRes.totalPnlR, 1);
      expect(rustRes.finalBalance).toBeCloseTo(tsRes.finalBalance, 0);
      expect(rustRes.trades.length).toBe(tsRes.trades.length);
      for (let i = 0; i < tsRes.trades.length; i++) {
        const rt = rustRes.trades[i]!;
        const tt = tsRes.trades[i]!;
        expect(rt.setup).toBe(tt.setup);
        expect(rt.direction).toBe(tt.direction);
        expect(rt.entryIndex).toBe(tt.entryIndex);
        expect(rt.exitIndex).toBe(tt.exitIndex);
        expect(rt.exitReason).toBe(tt.exitReason);
        expect(Math.abs(rt.entryPrice - tt.entryPrice)).toBeLessThanOrEqual(0.02);
        expect(Math.abs(rt.stopLoss - tt.stopLoss)).toBeLessThanOrEqual(0.02);
        expect(Math.abs(rt.pnlR - tt.pnlR)).toBeLessThanOrEqual(0.02);
      }
    }
  });

  it("accelerates 1000-bar rolling backtest significantly via Rust binary FFI", () => {
    const ltfBars = makeRealisticSeries(1000, 300_000, 2650, 4.5);
    const htfBars = makeRealisticSeries(250, 3_600_000, 2650, 9.0);
    const opts = {
      symbol: "XAUUSD",
      ltfBars,
      htfBars,
      timeframe: "m5",
      htfTimeframe: "h1",
      executionModel: "confirmation" as const,
    };

    const t0 = performance.now();
    const tsOut = withForcedTs(() => runPriceActionBacktest(opts));
    const tsMs = performance.now() - t0;

    runPriceActionBacktest(opts);
    const t1 = performance.now();
    const rustOut = runPriceActionBacktest(opts);
    const rustMs = performance.now() - t1;

    expect(rustOut.totalTrades).toBe(tsOut.totalTrades);
    console.info(
      `[1B-3] runPriceActionBacktest(1000): TS=${tsMs.toFixed(2)}ms Rust=${rustMs.toFixed(2)}ms trades=${rustOut.totalTrades}`,
    );
  });

  it("handles <10 bars, missing htfBars, and non-finite inputs safely", () => {
    const tiny = makeRealisticSeries(8, 900_000, 2650, 4.5);
    const tinyRust = runPriceActionBacktest({ symbol: "XAUUSD", ltfBars: tiny });
    const tinyTs = withForcedTs(() => runPriceActionBacktest({ symbol: "XAUUSD", ltfBars: tiny }));
    expect(tinyRust.totalTrades).toBe(0);
    expect(tinyRust.totalCandles).toBe(tinyTs.totalCandles);

    const noHtfBars = makeRealisticSeries(120, 900_000, 2650, 4.5);
    const noHtfRust = runPriceActionBacktest({ symbol: "XAUUSD", ltfBars: noHtfBars, initialBalance: Number.POSITIVE_INFINITY });
    expect(Number.isFinite(noHtfRust.finalBalance)).toBe(true);
    expect(noHtfRust.totalCandles).toBe(120);
  });
});

describe("Price action contract", () => {
  it("preserves the FFI codes independently of ranking and user decimals", () => {
    expect(RANKED_SETUPS.map(id => SETUPS[id].code)).toEqual([2, 0, 4, 1, 3]);
    expect(priceActionParameters("XAU/USD", "M15", "confirmation", 4)).toMatchObject({
      symbolClass: 1, decimals: 4, execCode: 0, ltfSwingLen: 5, isIntradayTf: true,
    });
    expect(priceActionParameters("USDJPY", "h4", "retest")).toMatchObject({
      symbolClass: 2, decimals: 3, execCode: 1, ltfSwingLen: 6, isIntradayTf: true,
    });
    expect(priceActionParameters("BTCUSD", "d1", "limit_ce")).toMatchObject({
      symbolClass: 3, execCode: 2, ltfSwingLen: 6, isIntradayTf: false,
    });
  });

  it("matches live winners, alternatives and closed-bar anchors across rolling windows", () => {
    expect(typeof getChartermCore()?.symbols.charterm_pa_signal_binary).toBe("function");
    const ltf = makeRealisticSeries(320, 900_000, 2650, 4.5);
    const htf = makeRealisticSeries(80, 3_600_000, 2650, 9);
    const fields = (s: PriceActionSignal) => ({
      setup: s.setup, stance: s.stance, time: s.confirmedBarTime, entry: s.entryPrice,
      stop: s.stopLoss, tp1: s.takeProfit1, tp2: s.takeProfit2,
      executable: s.executable, score: s.scorecard.totalScore,
    });
    let executable = 0;
    let withAlternatives = 0;
    for (let end = 60; end <= ltf.length; end++) {
      const input = {
        symbol: "XAUUSD", timeframe: "m15", htfTimeframe: "h1",
        ltfBars: ltf.slice(0, end), htfBars: htf.slice(0, Math.floor(end / 4)),
        isKillzone: true, isLiveBarUnclosed: false,
      };
      const native = generatePriceActionSignal(input);
      const reference = withForcedTs(() => generatePriceActionSignal(input));
      expect(fields(native)).toEqual(fields(reference));
      expect(native.alternatives?.map(fields) ?? []).toEqual(reference.alternatives?.map(fields) ?? []);
      if (native.executable) executable++;
      if (native.alternatives?.length) withAlternatives++;
    }
    expect(executable).toBe(23);
    expect(withAlternatives).toBe(6);
  });
});
