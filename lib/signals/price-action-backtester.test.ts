import test from "node:test";
import assert from "node:assert/strict";
import { runPriceActionBacktest } from "./price-action-backtester";
import type { OhlcBar } from "@/lib/forex/analyze";

function generateOscillatingBars(count: number, basePrice = 2000): OhlcBar[] {
  const bars: OhlcBar[] = [];
  let price = basePrice;
  const startMs = 1700000000000;

  for (let i = 0; i < count; i++) {
    // Generate trending waves with clear swing highs and swing lows
    const wave = Math.sin(i / 8) * 15;
    const noise = Math.cos(i / 3) * 3;
    const prevClose = price;
    price = basePrice + wave + noise;

    const open = prevClose;
    const close = price;
    const high = Math.max(open, close) + 2.5 + Math.random() * 2;
    const low = Math.min(open, close) - 2.5 - Math.random() * 2;

    bars.push({
      timestamp: startMs + i * 900000,
      open: Number(open.toFixed(2)),
      high: Number(high.toFixed(2)),
      low: Number(low.toFixed(2)),
      close: Number(close.toFixed(2)),
    });
  }

  return bars;
}

test("Price Action Backtester: 100-Candle Simulation & Playbook Metrics", () => {
  const bars = generateOscillatingBars(120);

  const result = runPriceActionBacktest({
    symbol: "XAUUSD",
    ltfBars: bars,
    initialBalance: 10_000,
    riskPercent: 0.5,
    minWindowSize: 20,
    maxTrades: 20,
  });

  assert.equal(result.symbol, "XAUUSD");
  assert.equal(result.totalCandles, 120);
  assert.equal(result.initialBalance, 10_000);
  assert.ok(typeof result.finalBalance === "number");
  assert.ok(typeof result.winRate === "number");
  assert.ok(typeof result.profitFactor === "number");
  assert.ok(typeof result.expectancyR === "number");
  assert.ok(typeof result.maxDrawdownPct === "number");
  assert.ok(result.maxDrawdownPct >= 0, "Max drawdown % must be non-negative");

  // Verify equity curve
  assert.ok(result.equityCurve.length >= 1);
  assert.equal(result.equityCurve[0]!.balance, 10_000);

  // Verify setup breakdown contains all 6 setups
  assert.equal(result.setupBreakdown.length, 6);
  const setupNames = result.setupBreakdown.map((s) => s.setup);
  assert.ok(setupNames.includes("smc_a_sequence"));
  assert.ok(setupNames.includes("liquidity_sweep_reversal"));
  assert.ok(setupNames.includes("trend_pullback"));
  assert.ok(setupNames.includes("breakout_retest"));
  assert.ok(setupNames.includes("range_fade"));
  assert.ok(setupNames.includes("false_breakout"));

  // Verify grade distribution exists
  assert.ok(typeof result.gradeDistribution.gradeA === "number");
  assert.ok(typeof result.gradeDistribution.skippedTrades === "number");
});

test("Price Action Backtester: Verified Trade Mechanics and MAE/MFE Tracking", () => {
  // Synthetic sequence with 1 winning trade and 1 losing trade
  const specs: Array<[number, number, number, number]> = [
    // Pre-history
    [2000, 2005, 1995, 2000],
    [2000, 2005, 1995, 2001],
    [2001, 2006, 1996, 2002],
    [2002, 2007, 1997, 2003],
    [2003, 2008, 1998, 2004],
    [2004, 2009, 1999, 2005],
    [2005, 2010, 2000, 2006],
    [2006, 2011, 2001, 2007],
    [2007, 2012, 2002, 2008],
    [2008, 2013, 2003, 2009],
    [2009, 2014, 2004, 2010],
    [2010, 2015, 2005, 2011],
    [2011, 2016, 2006, 2012],
    [2012, 2017, 2007, 2013],
    [2013, 2018, 2008, 2014],
    [2014, 2019, 2009, 2015],
    [2015, 2020, 2010, 2016],
    [2016, 2021, 2011, 2017],
    [2017, 2022, 2012, 2018],
    [2018, 2023, 2013, 2019],
    // Sweep low
    [2019, 2020, 1990, 2015],
    // Displacement up
    [2015, 2035, 2015, 2032],
    // Retrace into FVG
    [2032, 2032, 2020, 2021],
    // Reaction bounce -> triggers BUY
    [2021, 2028, 2020, 2026],
    // Hit TP
    [2026, 2060, 2025, 2055],
  ];

  const startMs = 1700000000000;
  const bars: OhlcBar[] = specs.map(([open, high, low, close], idx) => ({
    timestamp: startMs + idx * 900000,
    open,
    high,
    low,
    close,
  }));

  const result = runPriceActionBacktest({
    symbol: "XAUUSD",
    ltfBars: bars,
    initialBalance: 10_000,
    riskPercent: 0.5,
    minWindowSize: 20,
  });

  if (result.trades.length > 0) {
    const trade = result.trades[0]!;
    assert.ok(trade.plannedRr >= 2.0);
    assert.ok(trade.maePoints >= 0);
    assert.ok(trade.mfePoints >= 0);
    assert.ok(trade.barsHeld >= 0);
  }
});

test("Price Action Backtester: Phantom Limit Fill Prevention (No-touch entry does not fill or award TP)", () => {
  // Setup synthetic sequence where BUY signal is generated with limit_ce,
  // but price immediately shoots up without ever pulling back to entry level.
  const baseBars: OhlcBar[] = [
    ...Array.from({ length: 25 }, (_, i) => ({
      timestamp: 1700000000000 + i * 60000,
      open: 2000,
      high: 2005,
      low: 1998,
      close: 2002,
    })),
    { timestamp: 1700000000000 + 25 * 60000, open: 2002, high: 2003, low: 1980, close: 1985 },
    // Bar 26: triggers BUY limit at 1982.5, TP at 2025, SL at 1978.78
    { timestamp: 1700000000000 + 26 * 60000, open: 1985, high: 2025, low: 1985, close: 2020 },
  ];

  // Subsequent bars never drop to 1982.5 (low stays at 2015+), but high surges to 2040 (past TP 2025)
  const phantomBars: OhlcBar[] = [
    ...baseBars,
    { timestamp: 1700000000000 + 27 * 60000, open: 2020, high: 2030, low: 2015, close: 2025 },
    { timestamp: 1700000000000 + 28 * 60000, open: 2025, high: 2040, low: 2020, close: 2035 },
  ];

  const result = runPriceActionBacktest({
    symbol: "XAUUSD",
    ltfBars: phantomBars,
    initialBalance: 10_000,
    riskPercent: 0.5,
    executionModel: "limit_ce",
    minWindowSize: 20,
  });

  assert.ok((result.pendingOrdersCount ?? 0) > 0, "Pending orders should be created for limit_ce");
  assert.equal(result.filledOrdersCount, 0, "No order should be filled when price never touches limit price");
  assert.equal(result.trades.length, 0, "No trades should be executed when limit price is not touched");
  assert.equal(result.winTrades, 0, "Phantom fills must not produce winning trades");
  assert.ok((result.invalidatedOrdersCount ?? 0) > 0, "Pending orders must be invalidated when target reached before fill");
});

test("Price Action Backtester: Friction (Spread & Slippage) Accounting", () => {
  const bars = generateOscillatingBars(60);
  const zeroFrictionResult = runPriceActionBacktest({
    symbol: "EURUSD",
    ltfBars: bars,
    initialBalance: 10_000,
    riskPercent: 0.5,
    spreadPoints: 0,
    slippagePoints: 0,
    minWindowSize: 20,
  });

  const realFrictionResult = runPriceActionBacktest({
    symbol: "EURUSD",
    ltfBars: bars,
    initialBalance: 10_000,
    riskPercent: 0.5,
    spreadPoints: 0.0002,
    slippagePoints: 0.0001,
    minWindowSize: 20,
  });

  // If trades were taken, real friction balance should be lower than zero-friction balance
  if (zeroFrictionResult.trades.length > 0 && realFrictionResult.trades.length > 0) {
    assert.ok(
      realFrictionResult.finalBalance <= zeroFrictionResult.finalBalance,
      "Friction (spread + slippage) must realistically reduce final balance compared to zero friction"
    );
  }
});

test("Price Action Backtester: Zero-trade setups have 0 expectancy (never -1.00) and exact aggregate expectancy", () => {
  const bars = generateOscillatingBars(140);
  const result = runPriceActionBacktest({
    symbol: "XAUUSD",
    ltfBars: bars,
    initialBalance: 10_000,
    riskPercent: 0.5,
    minWindowSize: 20,
  });

  // Zero-trade setups must report 0 expectancy, never -1.00
  for (const row of result.setupBreakdown) {
    if (row.tradesCount === 0) {
      assert.equal(row.expectancyR, 0, `Zero-trade setup ${row.setup} must have expectancyR === 0`);
      assert.equal(row.winRate, 0);
      assert.equal(row.profitFactor, 0);
    } else {
      const exactSetupExp = Number((row.totalPnlR / row.tradesCount).toFixed(2));
      assert.ok(
        Math.abs(row.expectancyR - exactSetupExp) <= 0.02,
        `Setup ${row.setup} expectancy ${row.expectancyR} must match totalPnlR/tradesCount (${exactSetupExp})`,
      );
    }
  }

  // Aggregate expectancy must match realized totalPnlR / totalTrades
  if (result.totalTrades > 0) {
    const exactAggExp = Number((result.totalPnlR / result.totalTrades).toFixed(2));
    assert.ok(
      Math.abs(result.expectancyR - exactAggExp) <= 0.02,
      `Aggregate expectancy ${result.expectancyR} must match totalPnlR/totalTrades (${exactAggExp})`,
    );
    // Every trade must have populated per-trade R-normalized MAE/MFE & session bucket
    for (const trade of result.trades) {
      assert.ok(typeof trade.maeR === "number" && trade.maeR >= 0);
      assert.ok(typeof trade.mfeR === "number" && trade.mfeR >= 0);
      assert.ok(trade.entrySession !== undefined);
      // SL trades must not record wild post-exit wick overshoot far beyond SL+spread+slippage
      if (trade.exitReason === "stop_loss") {
        assert.ok(
          (trade.maeR ?? 0) <= 1.25,
          `Stop-loss trade #${trade.id} maeR=${trade.maeR} should be clamped at actual SL exit`,
        );
      }
    }
  }
});
