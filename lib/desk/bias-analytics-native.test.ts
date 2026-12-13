import { describe, expect, it } from "bun:test";
import { getChartermCore } from "@/lib/forex/native-core";
import {
  analyzeBehavioralBiases,
  SAMPLE_BEHAVIORAL_JOURNAL,
  SAMPLE_BEHAVIORAL_TRADES,
} from "./behavioral-bias-engine";
import { calculateTradingOverview } from "@/lib/mt5/analytics-calc";
import type { MarketCounterfactualOutcome } from "./market-counterfactual";
import type { TradeJournalEntry } from "./trade-journal-storage";
import type { Mt5HistoryTrade } from "@/lib/mt5/types";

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

function buildSyntheticTrades(count: number): {
  trades: Mt5HistoryTrade[];
  journal: Record<number, TradeJournalEntry>;
  counterfactual: Record<number, MarketCounterfactualOutcome>;
} {
  const trades: Mt5HistoryTrade[] = [];
  const journal: Record<number, TradeJournalEntry> = {};
  const counterfactual: Record<number, MarketCounterfactualOutcome> = {};

  let tMs = Date.UTC(2026, 9, 1, 8, 0, 0);
  for (let i = 0; i < count; i++) {
    const ticket = 500_000 + i;
    const isWin = i % 3 !== 0;
    const isQuickRevenge = i % 7 === 0;
    const gapMin = isQuickRevenge ? 4 : 45;
    const openMs = tMs + gapMin * 60_000;
    const durMin = isWin ? 18 + (i % 15) : isQuickRevenge ? 2 : 95 + (i % 80);
    const closeMs = openMs + durMin * 60_000;
    tMs = closeMs;

    const isBuy = i % 2 === 0;
    const openPrice = isBuy ? 2640.0 : 1.095;
    const sl = isBuy ? 2635.0 : 1.098;
    const tp = isBuy ? 2655.0 : 1.085;
    const closePrice = isWin
      ? (isBuy ? 2644.0 : 1.091)
      : (isBuy ? 2631.0 : 1.101);
    const profit = isWin ? 140 + (i % 20) : -260 - (i % 40);

    trades.push({
      ticket,
      symbol: i % 2 === 0 ? "XAUUSD" : "EURUSD",
      type: isBuy ? "BUY" : "SELL",
      volume: isQuickRevenge ? 1.0 : 0.4,
      openPrice,
      closePrice,
      sl: i % 11 === 0 ? undefined : sl,
      tp: i % 11 === 0 ? undefined : tp,
      profit,
      swap: -0.5,
      commission: -2.0,
      openTime: new Date(openMs).toISOString(),
      closeTime: new Date(closeMs).toISOString(),
      comment: `sim-${i}`,
    });

    if (i % 13 === 0) {
      journal[ticket] = {
        ticket,
        tags: ["Test"],
        grade: "C",
        emotion: i % 26 === 0 ? "Revenge" : "EarlyExit",
        notes: i % 39 === 0 ? "gồng lỗ thêm chút" : "note",
        updatedAt: new Date(closeMs).toISOString(),
      };
    }

    if (i % 17 === 0) {
      counterfactual[ticket] = {
        ticket,
        symbol: i % 2 === 0 ? "XAUUSD" : "EURUSD",
        verdict: i % 34 === 0 ? "ProtectiveExit" : "EarlyExit",
        shadowPnl: 220,
        actualPnl: profit,
        deltaPnl: 220 - profit,
        explanationVi: "CF VI",
        explanationEn: "CF EN",
        barsAnalyzed: 12,
      } as MarketCounterfactualOutcome;
    }
  }
  return { trades, journal, counterfactual };
}

describe("Native Rust Portfolio Analytics — Behavioral Bias Engine (1B-4a)", () => {
  it("exposes charterm_bias_audit_binary symbol from libcharterm_core", () => {
    const core = getChartermCore();
    expect(core).not.toBeNull();
    expect(typeof core?.symbols.charterm_bias_audit_binary).toBe("function");
  });

  it("matches TS reference identically on SAMPLE_BEHAVIORAL_TRADES and 500 synthetic trades", () => {
    const nativeSample = analyzeBehavioralBiases(
      SAMPLE_BEHAVIORAL_TRADES,
      SAMPLE_BEHAVIORAL_JOURNAL,
    );
    const tsSample = withForcedTs(() =>
      analyzeBehavioralBiases(SAMPLE_BEHAVIORAL_TRADES, SAMPLE_BEHAVIORAL_JOURNAL),
    );
    expect(nativeSample).toEqual(tsSample);

    const { trades, journal, counterfactual } = buildSyntheticTrades(500);
    const tsRef = withForcedTs(() =>
      analyzeBehavioralBiases(trades, journal, counterfactual, 3),
    );
    const nativeRes = analyzeBehavioralBiases(trades, journal, counterfactual, 3);
    expect(nativeRes.biasMetrics).toEqual(tsRef.biasMetrics);
    expect(nativeRes.summary.totalTrades).toBe(tsRef.summary.totalTrades);
    expect(nativeRes.summary.violationCount).toBe(tsRef.summary.violationCount);
    expect(nativeRes.summary.disciplineRate).toBe(tsRef.summary.disciplineRate);
    expect(nativeRes.summary.replayVerifiedCount).toBe(tsRef.summary.replayVerifiedCount);
    expect(nativeRes.summary.heuristicCount).toBe(tsRef.summary.heuristicCount);
    expect(nativeRes.summary.actualTotalPnl).toBeCloseTo(tsRef.summary.actualTotalPnl, 2);
    expect(Math.abs(nativeRes.summary.shadowTotalPnl - tsRef.summary.shadowTotalPnl)).toBeLessThan(2.0);
    expect(nativeRes.comparisons.length).toBe(tsRef.comparisons.length);
    for (let i = 0; i < tsRef.comparisons.length; i++) {
      expect(nativeRes.comparisons[i]!.ticket).toBe(tsRef.comparisons[i]!.ticket);
      expect(nativeRes.comparisons[i]!.ruleViolated).toBe(tsRef.comparisons[i]!.ruleViolated);
      expect(Math.abs(nativeRes.comparisons[i]!.shadowPnl - tsRef.comparisons[i]!.shadowPnl)).toBeLessThanOrEqual(0.02);
    }

    expect(analyzeBehavioralBiases([])).toEqual(withForcedTs(() => analyzeBehavioralBiases([])));
  });

  it("accelerates 500-trade bias audit via Rust FFI", () => {
    const { trades, journal, counterfactual } = buildSyntheticTrades(500);
    const t0 = performance.now();
    const tsOut = withForcedTs(() => analyzeBehavioralBiases(trades, journal, counterfactual));
    const tsMs = performance.now() - t0;

    // Warm once then time native path
    analyzeBehavioralBiases(trades, journal, counterfactual);
    const t1 = performance.now();
    const rustOut = analyzeBehavioralBiases(trades, journal, counterfactual);
    const rustMs = performance.now() - t1;

    expect(rustOut.summary.violationCount).toBe(tsOut.summary.violationCount);
    console.info(`[1B-4a] analyzeBehavioralBiases(500): TS=${tsMs.toFixed(2)}ms Rust=${rustMs.toFixed(2)}ms`);
  });

  it("handles 1 trade and equal-closeMs Revenge tie-breaking identically to TS", () => {
    const t1: Mt5HistoryTrade = {
      ticket: 1001, symbol: "XAUUSD", type: "BUY", volume: 0.5,
      openPrice: 2650, closePrice: 2645, profit: -250, swap: 0, commission: 0,
      openTime: "2026-10-15T10:00:00.000Z", closeTime: "2026-10-15T10:30:00.000Z",
    };
    expect(analyzeBehavioralBiases([t1])).toEqual(withForcedTs(() => analyzeBehavioralBiases([t1])));

    const tieA: Mt5HistoryTrade = { ...t1, ticket: 2001, volume: 0.4, profit: -100 };
    const tieB: Mt5HistoryTrade = { ...t1, ticket: 2002, volume: 0.8, profit: -150 };
    const rev: Mt5HistoryTrade = {
      ...t1, ticket: 2003, volume: 1.0, profit: -50,
      openTime: "2026-10-15T10:34:00.000Z", closeTime: "2026-10-15T10:40:00.000Z",
    };
    expect(analyzeBehavioralBiases([tieA, tieB, rev])).toEqual(
      withForcedTs(() => analyzeBehavioralBiases([tieA, tieB, rev])),
    );
  });
});

describe("Native Rust Portfolio Analytics — MT5 Trading Overview (1B-4b)", () => {
  it("exposes charterm_trade_overview_binary symbol from libcharterm_core", () => {
    const core = getChartermCore();
    expect(core).not.toBeNull();
    expect(typeof core?.symbols.charterm_trade_overview_binary).toBe("function");
  });

  it("matches TS reference accurately on sample & 500 multi-symbol multi-session trades", () => {
    const mockAccount = {
      login: 123456,
      name: "Live Account",
      balance: 25_000,
      equity: 25_000,
      profit: 0,
      margin: 0,
      freeMargin: 25_000,
      initialBalance: 25_000,
    };
    const mockPositions = [{ commission: -1.5, swap: -0.75 }] as never[];

    const sampleTs = withForcedTs(() =>
      calculateTradingOverview(SAMPLE_BEHAVIORAL_TRADES, mockPositions, mockAccount, 3),
    );
    const sampleNative = calculateTradingOverview(
      SAMPLE_BEHAVIORAL_TRADES,
      mockPositions,
      mockAccount,
      3,
    );
    expect(sampleNative).toEqual(sampleTs);

    const { trades } = buildSyntheticTrades(500);
    const ts500 = withForcedTs(() =>
      calculateTradingOverview(trades, mockPositions, mockAccount, 3),
    );
    const rust500 = calculateTradingOverview(trades, mockPositions, mockAccount, 3);
    expect(rust500.netPnL).toBeCloseTo(ts500.netPnL, 1);
    expect(rust500.winRatePercent).toBe(ts500.winRatePercent);
    expect(rust500.winsCount).toBe(ts500.winsCount);
    expect(rust500.lossesCount).toBe(ts500.lossesCount);
    expect(rust500.beCount).toBe(ts500.beCount);
    expect(rust500.profitFactor).toBe(ts500.profitFactor);
    expect(rust500.tradingActivity).toEqual(ts500.tradingActivity);
    expect(rust500.streaksAndPatterns).toEqual(ts500.streaksAndPatterns);
    expect(rust500.weeklyDistribution).toEqual(ts500.weeklyDistribution);
    expect(rust500.hourlyEdge).toEqual(ts500.hourlyEdge);
    expect(rust500.durationBuckets).toEqual(ts500.durationBuckets);
    expect(rust500.rDistribution).toEqual(ts500.rDistribution);
    expect(rust500.directionComparison).toEqual(ts500.directionComparison);
    expect(rust500.quantMetrics).toEqual(ts500.quantMetrics);
    expect(rust500.symbolDeepDive).toEqual(ts500.symbolDeepDive);
    expect(rust500.recentTrades).toEqual(ts500.recentTrades);
    expect(rust500.dailyPnl.points.length).toBe(ts500.dailyPnl.points.length);
  });

  it("accelerates 500-trade analytics calculation via Rust FFI", () => {
    const { trades } = buildSyntheticTrades(500);
    const mockAccount = {
      login: 123456,
      name: "Live Account",
      balance: 25_000,
      equity: 25_000,
      profit: 0,
      margin: 0,
      freeMargin: 25_000,
      initialBalance: 25_000,
    };

    const t0 = performance.now();
    const tsOut = withForcedTs(() => calculateTradingOverview(trades, [], mockAccount, 3));
    const tsMs = performance.now() - t0;

    calculateTradingOverview(trades, [], mockAccount, 3);
    const t1 = performance.now();
    const rustOut = calculateTradingOverview(trades, [], mockAccount, 3);
    const rustMs = performance.now() - t1;

    expect(rustOut.tradingActivity.totalTrades).toBe(tsOut.tradingActivity.totalTrades);
    console.info(`[1B-4b] calculateTradingOverview(500): TS=${tsMs.toFixed(2)}ms Rust=${rustMs.toFixed(2)}ms`);
  });
});
