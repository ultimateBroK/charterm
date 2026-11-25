import { describe, expect, it } from "bun:test";
import {
  computeAuditAnalytics,
  computeLosingStreakRow,
  computeWilsonInterval,
} from "./backtest-analytics";
import type { BacktestTrade, PriceActionBacktestResult } from "./price-action-backtester";
import { computeSignalStats, type TrackedSignalRecord } from "./signal-lifecycle";

function makeTrade(overrides: Partial<BacktestTrade> & { id: number; pnlR: number }): BacktestTrade {
  const riskUsd = 50;
  const pnlUsd = Number((overrides.pnlR * riskUsd).toFixed(2));
  return {
    setup: "liquidity_sweep_reversal",
    setupNameVi: "Đảo chiều quét thanh khoản",
    setupNameEn: "Liquidity Sweep Reversal",
    direction: "buy",
    entryIndex: overrides.id * 10,
    entryTimestamp: Date.UTC(2026, 10, 15, 9, 0) + overrides.id * 3600_000,
    entryPrice: 3500,
    stopLoss: 3490,
    takeProfit1: 3520,
    takeProfit2: 3530,
    plannedRr: 2,
    lotSize: 0.05,
    riskUsd,
    exitIndex: overrides.id * 10 + 4,
    exitTimestamp: Date.UTC(2026, 10, 15, 9, 20) + overrides.id * 3600_000,
    exitPrice: overrides.pnlR > 0 ? 3530 : 3490,
    exitReason: overrides.pnlR >= 2 ? "tp2_hit" : overrides.pnlR > 0 ? "be_after_tp1" : "stop_loss",
    tp1Hit: overrides.pnlR > 0,
    pnlUsd,
    maePoints: overrides.pnlR > 0 ? 3.5 : 10.2,
    mfePoints: overrides.pnlR > 0 ? 30 : 6.0,
    initialRiskDist: 10,
    maeR: overrides.pnlR > 0 ? 0.35 : 1.02,
    mfeR: overrides.pnlR > 0 ? 3.0 : 0.6,
    balanceAfter: 10_000 + pnlUsd,
    barsHeld: overrides.pnlR > 0 ? 6 : 2,
    ...overrides,
  };
}

function makeBacktest(trades: BacktestTrade[]): PriceActionBacktestResult {
  const totalPnlR = Number(trades.reduce((s, t) => s + t.pnlR, 0).toFixed(2));
  const totalPnlUsd = Number(trades.reduce((s, t) => s + t.pnlUsd, 0).toFixed(2));
  const winTrades = trades.filter((t) => t.pnlR > 0).length;
  const lossTrades = trades.length - winTrades;
  return {
    symbol: "XAUUSD",
    totalCandles: 2500,
    initialBalance: 10_000,
    finalBalance: 10_000 + totalPnlUsd,
    totalPnlUsd,
    totalPnlR,
    returnPct: Number(((totalPnlUsd / 10_000) * 100).toFixed(2)),
    totalTrades: trades.length,
    winTrades,
    lossTrades,
    winRate: trades.length > 0 ? Number(((winTrades / trades.length) * 100).toFixed(2)) : 0,
    lossRate: trades.length > 0 ? Number(((lossTrades / trades.length) * 100).toFixed(2)) : 0,
    avgWinR: 2.1,
    avgLossR: 1.02,
    expectancyR: trades.length > 0 ? Number((totalPnlR / trades.length).toFixed(2)) : 0,
    profitFactor: 1.8,
    maxDrawdownPct: 3.3,
    maxDrawdownUsd: 330,
    avgMaePoints: 7.0,
    avgMfePoints: 18.0,
    avgStopDistance: 10,
    avgTp1Distance: 20,
    avgBarsHeld: 4,
    gradeDistribution: { gradeA: 120, gradeB: 80, gradeC: 50, skippedTrades: 130 },
    executableGradeACount: 100,
    endOfDataCount: 0,
    setupBreakdown: [],
    equityCurve: [],
    trades,
  };
}

describe("backtest-analytics", () => {
  it("reproduces Section 8.4 Markov losing-streak probabilities exactly", () => {
    const r50 = computeLosingStreakRow(50, 100);
    expect(r50.streak5Pct).toBeCloseTo(81.0, 0);
    expect(r50.streak8Pct).toBeCloseTo(17.0, 0);
    expect(r50.streak10Pct).toBeCloseTo(4.4, 0);
    expect(r50.streak12Pct).toBeCloseTo(1.1, 0);

    const r45 = computeLosingStreakRow(45, 100);
    expect(r45.streak5Pct).toBeCloseTo(92.0, 0);
    expect(r45.streak8Pct).toBeCloseTo(30.7, 0);
    expect(r45.streak10Pct).toBeCloseTo(10.1, 0);
    expect(r45.streak12Pct).toBeCloseTo(3.1, 0);
  });

  it("computes accurate 95% Wilson CI for win rate", () => {
    const ci = computeWilsonInterval(27, 58);
    expect(ci.lowerPct).toBeGreaterThan(33);
    expect(ci.lowerPct).toBeLessThan(35.5);
    expect(ci.upperPct).toBeGreaterThan(58.5);
    expect(ci.upperPct).toBeLessThan(60.5);
    expect(ci.halfWidthPct).toBeCloseTo((ci.upperPct - ci.lowerPct) / 2, 1);

    const empty = computeWilsonInterval(0, 0);
    expect(empty).toEqual({ lowerPct: 0, upperPct: 0, halfWidthPct: 0 });
  });

  it("computes SQN, Payoff, Streaks, Attribution, R-Distribution, and Accuracy Checks", () => {
    // 40 deterministic trades: 20 wins (+2.48R or +0.98R), 20 losses (-1.02R)
    const trades: BacktestTrade[] = [];
    for (let i = 1; i <= 40; i++) {
      const isWin = i % 2 === 1;
      const pnlR = isWin ? (i % 4 === 1 ? 2.48 : 0.98) : -1.02;
      const hourUtc = [2, 9, 14, 20][(i - 1) % 4]!;
      trades.push(
        makeTrade({
          id: i,
          direction: i <= 24 ? "buy" : "sell",
          entryTimestamp: Date.UTC(2026, 10, 15, hourUtc, 0),
          pnlR,
        }),
      );
    }

    const analytics = computeAuditAnalytics(makeBacktest(trades));
    expect(analytics.avgWinR).toBeCloseTo(1.73, 2);
    expect(analytics.avgLossR).toBeCloseTo(1.02, 2);
    expect(analytics.payoffRatio).toBeCloseTo(1.7, 1);
    expect(analytics.sqn).toBeGreaterThan(1.0);
    expect(analytics.avgWinnerMaeR).toBeCloseTo(0.35, 2);
    expect(analytics.avgLoserMfeR).toBeCloseTo(0.6, 2);
    expect(analytics.maxWinStreak).toBe(1);
    expect(analytics.maxLossStreak).toBe(1);
    expect(analytics.directionBreakdown.reduce((s, d) => s + d.tradesCount, 0)).toBe(40);
    expect(analytics.sessionBreakdown.reduce((s, d) => s + d.tradesCount, 0)).toBe(40);
    expect(analytics.rDistribution.reduce((s, b) => s + b.count, 0)).toBe(40);
    expect(analytics.accuracy.verdict).toBe("moderate");
    expect(analytics.accuracy.checks).toHaveLength(4);
  });

  it("caps live per-setup and per-symbol tp1HitRatePct at <= 100% when open TP1_HIT signals exist", () => {
    const baseRecord: Omit<TrackedSignalRecord, "id" | "status" | "realizedRr"> = {
      symbol: "XAUUSD",
      timeframe: "m5",
      htfTimeframe: "h1",
      executionModel: "limit_ce",
      stance: "buy",
      setup: "trend_pullback",
      setupNameVi: "Hồi theo xu hướng",
      setupNameEn: "Trend Pullback",
      scoreTotal: 8,
      scoreGrade: "A",
      entryPrice: 3500,
      entryFilledPrice: 3500,
      stopLoss: 3490,
      activeStopLoss: 3500,
      takeProfit1: 3520,
      takeProfit2: 3530,
      rrRatio: 2,
      lotSize: 0.05,
      riskUsd: 50,
      confirmedBarTime: Date.UTC(2026, 10, 20, 8, 0),
      entryFilledAt: Date.UTC(2026, 10, 20, 8, 5),
      tp1HitAt: Date.UTC(2026, 10, 20, 8, 15),
      hitTime: null,
      hitPrice: null,
      maxAdversePips: 10,
      maxFavorablePips: 210,
      barsElapsed: 3,
      maxPendingBars: 10,
      invalidationReason: null,
      scorecardJson: null,
      snapshotJson: null,
      source: "live",
    };

    const records: TrackedSignalRecord[] = [
      { ...baseRecord, id: "sig-1", status: "TP1_HIT", realizedRr: null },
      { ...baseRecord, id: "sig-2", status: "TP2_HIT", realizedRr: 2.5, hitTime: "2026-11-20T08:30:00Z" },
    ];

    const stats = computeSignalStats(records);
    expect(stats.tp1HitRatePct).toBe(100);
    const setupRow = stats.setupBreakdown.find((r) => r.setup === "trend_pullback")!;
    expect(setupRow.tp1HitRatePct).toBe(100);
    const symRow = stats.symbolBreakdown.find((r) => r.symbol === "XAUUSD")!;
    expect(symRow.tp1HitRatePct).toBe(100);
  });
});
