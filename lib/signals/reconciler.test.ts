import test from "node:test";
import assert from "node:assert/strict";
import { evaluateSignalAgainstCandles, type TradingSignalRecord } from "./reconciler";
import type { OhlcBar } from "@/lib/forex/analyze";

function makeBars(
  specs: Array<[number, number, number, number]>,
  startMs = 1700000000000,
  intervalMs = 900000,
): OhlcBar[] {
  return specs.map(([open, high, low, close], idx) => ({
    timestamp: startMs + idx * intervalMs,
    open,
    high,
    low,
    close,
  }));
}

function createMockSignal(overrides: Partial<TradingSignalRecord> = {}): TradingSignalRecord {
  return {
    id: "sig_test_001",
    symbol: "XAUUSD",
    timeframe: "m15",
    htfTimeframe: "h4",
    stance: "buy",
    setup: "smc_a_sequence",
    setupNameVi: "Setup SMC A-Sequence",
    executionModel: "limit_ce",
    confirmedBarTime: 1700000000000,
    entryPrice: 2000.0,
    entryMin: 1999.0,
    entryMax: 2001.0,
    stopLoss: 1990.0,
    takeProfit1: 2020.0,
    takeProfit2: 2040.0,
    rrRatio: 2.0,
    lotSize: 0.1,
    riskUsd: 100.0,
    riskPercent: 1.0,
    scoreTotal: 8,
    scoreGrade: "A",
    scorecardJson: "{}",
    status: "PENDING",
    currentPrice: 2005.0,
    hitPrice: null,
    hitTime: null,
    pnlPips: null,
    realizedRr: null,
    maxFavorablePips: null,
    maxAdversePips: null,
    createdAt: new Date(1700000000000).toISOString(),
    evaluatedAt: null,
    ...overrides,
  };
}

test("Reconciler: Pending Buy enters and hits TP1 without repainting baseline", () => {
  const signal = createMockSignal({ status: "PENDING" });

  // T0: Bar above entry (open 2005, high 2006, low 2003, close 2004) -> Not triggered
  // T1: Bar dips into entry (open 2004, high 2004, low 1999.5, close 2002) -> Triggered!
  // T2: Bar advances (open 2002, high 2012, low 2001, close 2010)
  // T3: Bar spikes to TP1 (open 2010, high 2021, low 2009, close 2019) -> Hits TP1!
  const bars = makeBars([
    [2005, 2006, 2003, 2004],
    [2004, 2004, 1999.5, 2002],
    [2002, 2012, 2001, 2010],
    [2010, 2021, 2009, 2019],
  ]);

  const outcome = evaluateSignalAgainstCandles(signal, bars);

  assert.equal(outcome.newStatus, "TP1_HIT");
  assert.equal(outcome.hitPrice, 2020.0);
  assert.equal(outcome.changed, true);
  // Gold pip is 0.1, entry 2000 to tp 2020 is 200 pips
  assert.equal(outcome.pnlPips, 200.0);
  assert.equal(outcome.realizedRr, 2.0);

  // Baseline invariants MUST NOT mutate
  assert.equal(signal.entryPrice, 2000.0);
  assert.equal(signal.stopLoss, 1990.0);
  assert.equal(signal.takeProfit1, 2020.0);
  assert.equal(signal.confirmedBarTime, 1700000000000);
});

test("Reconciler: Pending Buy enters and hits TP2 when runner extends", () => {
  const signal = createMockSignal({ status: "PENDING" });

  const bars = makeBars([
    [2004, 2004, 1999.0, 2002], // Triggered
    [2002, 2022, 2001, 2021], // Touched TP1 (2020)
    [2021, 2042, 2019, 2038], // Touched TP2 (2040)
  ]);

  const outcome = evaluateSignalAgainstCandles(signal, bars);

  assert.equal(outcome.newStatus, "TP2_HIT");
  assert.equal(outcome.hitPrice, 2040.0);
  // 2000 to 2040 is 400 pips
  assert.equal(outcome.pnlPips, 400.0);
  assert.equal(outcome.realizedRr, 4.0);
});

test("Reconciler: Pending Buy triggers and stops out at SL", () => {
  const signal = createMockSignal({ status: "PENDING" });

  // T0: triggers entry at 1999.5
  // T1: dumps below SL 1990 (low 1988)
  const bars = makeBars([
    [2002, 2003, 1999.5, 2001],
    [2001, 2002, 1988.0, 1989],
  ]);

  const outcome = evaluateSignalAgainstCandles(signal, bars);

  assert.equal(outcome.newStatus, "SL_HIT");
  assert.equal(outcome.hitPrice, 1990.0);
  // Entry 2000 to SL 1990 is -100 pips
  assert.equal(outcome.pnlPips, -100.0);
  assert.equal(outcome.realizedRr, -1.0);
});

test("Reconciler: Sell Signal enters and stops out or hits TP", () => {
  const sellSignal = createMockSignal({
    stance: "sell",
    entryPrice: 1.1000,
    entryMin: 1.0995,
    entryMax: 1.1005,
    stopLoss: 1.1030,
    takeProfit1: 1.0940,
    takeProfit2: 1.0900,
    symbol: "EURUSD",
    status: "PENDING",
  });

  // T0: Rallies into entry zone (high 1.1002)
  // T1: Drops to TP1 (low 1.0935)
  const bars = makeBars([
    [1.0980, 1.1002, 1.0975, 1.0990],
    [1.0990, 1.0992, 1.0935, 1.0945],
  ]);

  const outcome = evaluateSignalAgainstCandles(sellSignal, bars);

  assert.equal(outcome.newStatus, "TP1_HIT");
  assert.equal(outcome.hitPrice, 1.0940);
  // EURUSD pip 0.0001, 1.1000 - 1.0940 = 60 pips
  assert.equal(outcome.pnlPips, 60.0);
  assert.equal(outcome.realizedRr, 2.0);
});

test("Reconciler: Untouched Pending signal expires after maxBarsPending", () => {
  const signal = createMockSignal({ status: "PENDING", entryPrice: 2000, entryMin: 1999, entryMax: 2001 });

  // 35 bars that stay above 2010 (never touch 2001)
  const specs: Array<[number, number, number, number]> = Array.from({ length: 35 }, () => [
    2015, 2020, 2012, 2016,
  ]);
  const bars = makeBars(specs);

  const outcome = evaluateSignalAgainstCandles(signal, bars, 30);

  assert.equal(outcome.newStatus, "EXPIRED");
  assert.equal(outcome.changed, true);
});
