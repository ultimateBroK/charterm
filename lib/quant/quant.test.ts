import { describe, expect, it } from "bun:test";
import {
  QUANT_FORMULAS,
  QUANT_STAGES,
  getFormulaById,
  getFormulasByStage,
  runQuantPipeline,
  type QuantContext,
} from "./index";
import type { OhlcBar } from "@/lib/forex/analyze";

// Deterministic synthetic candle bar generator
function generateMockBars(count = 100, basePrice = 2000, trend = 0.0005, vol = 0.005): OhlcBar[] {
  const bars: OhlcBar[] = [];
  const startT = 1700000000000;
  let price = basePrice;

  for (let i = 0; i < count; i++) {
    const shock = (Math.sin(i * 0.4) + Math.cos(i * 0.7)) * vol * price;
    const open = price;
    const close = Math.max(1, price + shock + trend * price);
    const high = Math.max(open, close) + Math.abs(shock) * 0.5 + 1;
    const low = Math.min(open, close) - Math.abs(shock) * 0.5 - 1;

    bars.push({
      timestamp: startT + i * 3600000,
      open,
      high,
      low,
      close,
      volume: 1000 + Math.floor(Math.abs(shock) * 500),
    });

    price = close;
  }

  return bars;
}

const mockContext: QuantContext = {
  bars: generateMockBars(120),
  symbol: "XAUUSD",
  timeframe: "h1",
  accountBalance: 10000,
  riskPercent: 0.5,
  recentTrades: [
    {
      id: 1,
      setup: "trend_pullback",
      setupNameVi: "Hồi quy theo xu hướng",
      setupNameEn: "Trend Pullback",
      direction: "buy",
      entryIndex: 10,
      entryTimestamp: 1700000000000,
      entryPrice: 2000,
      stopLoss: 1990,
      takeProfit1: 2022,
      takeProfit2: 2030,
      plannedRr: 2.2,
      lotSize: 0.1,
      riskUsd: 50,
      exitIndex: 15,
      exitTimestamp: 1700018000000,
      exitPrice: 2022,
      exitReason: "take_profit",
      pnlR: 2.2,
      pnlUsd: 110,
      maePoints: 3,
      mfePoints: 24,
      balanceAfter: 10110,
      barsHeld: 5,
    },
    {
      id: 2,
      setup: "liquidity_sweep_reversal",
      setupNameVi: "Đảo chiều quét thanh khoản",
      setupNameEn: "Liquidity Sweep Reversal",
      direction: "sell",
      entryIndex: 20,
      entryTimestamp: 1700036000000,
      entryPrice: 2030,
      stopLoss: 2040,
      takeProfit1: 2008,
      takeProfit2: 2000,
      plannedRr: 2.2,
      lotSize: 0.1,
      riskUsd: 50,
      exitIndex: 22,
      exitTimestamp: 1700043200000,
      exitPrice: 2040,
      exitReason: "stop_loss",
      pnlR: -1.0,
      pnlUsd: -50,
      maePoints: 10,
      mfePoints: 5,
      balanceAfter: 10060,
      barsHeld: 2,
    },
    {
      id: 3,
      setup: "smc_a_sequence",
      setupNameVi: "Chuỗi SMC Loại A",
      setupNameEn: "SMC A Sequence",
      direction: "buy",
      entryIndex: 30,
      entryTimestamp: 1700072000000,
      entryPrice: 2010,
      stopLoss: 2000,
      takeProfit1: 2035,
      takeProfit2: 2045,
      plannedRr: 2.5,
      lotSize: 0.1,
      riskUsd: 50,
      exitIndex: 38,
      exitTimestamp: 1700100800000,
      exitPrice: 2035,
      exitReason: "take_profit",
      pnlR: 2.5,
      pnlUsd: 125,
      maePoints: 2,
      mfePoints: 26,
      balanceAfter: 10185,
      barsHeld: 8,
    },
  ],
  orderBookProxy: {
    spreadPips: 1.2,
    bidDepth: 120,
    askDepth: 80,
    bestBid: 2015.0,
    bestAsk: 2015.2,
  },
};

describe("Model Lab Quant Engine — 8 Stages & 48 Formulas Registry", () => {
  it("registers exactly 8 stages and 48 formulas", () => {
    expect(QUANT_STAGES.length).toBe(8);
    expect(QUANT_FORMULAS.length).toBe(48);

    // Each stage must have exactly 6 formulas
    for (let s = 1; s <= 8; s++) {
      const formulas = getFormulasByStage(s as any);
      expect(formulas.length).toBe(6);
    }
  });

  it("ensures every formula has valid metadata and bilingual descriptions", () => {
    for (const f of QUANT_FORMULAS) {
      expect(f.id).toBeTruthy();
      expect(f.name).toBeTruthy();
      expect(f.nameVi).toBeTruthy();
      expect(f.formulaLatex).toBeTruthy();
      expect(f.summary).toBeTruthy();
      expect(f.summaryVi).toBeTruthy();
      expect(f.failsWhen).toBeTruthy();
      expect(f.failsWhenVi).toBeTruthy();
      expect(typeof f.compute).toBe("function");
    }
  });

  describe("Stage 1: Data Formulas (1.1 - 1.6)", () => {
    it("1.1 Log Return calculates correctly and catches zero/negative prices", () => {
      const f = getFormulaById("1.1")!;
      const res = f.compute({ pCurrent: 2050, pPrev: 2000 }, mockContext);
      expect(typeof res.numericValue).toBe("number");
      expect(res.numericValue).toBeCloseTo(Math.log(2050 / 2000), 4);

      const invalidRes = f.compute({ pCurrent: 0, pPrev: 2000 }, mockContext);
      expect(invalidRes.status).toBe("danger");
    });

    it("1.2 Annualized Volatility computes positive scaled vol", () => {
      const f = getFormulaById("1.2")!;
      const res = f.compute({ barsPerYear: 252, lookback: 30 }, mockContext);
      expect(typeof res.numericValue).toBe("number");
      expect(res.numericValue!).toBeGreaterThan(0);
    });

    it("1.3 EWMA Volatility applies exponential decay", () => {
      const f = getFormulaById("1.3")!;
      const res = f.compute({ lambda: 0.94, barsLookback: 40 }, mockContext);
      expect(typeof res.numericValue).toBe("number");
      expect(res.numericValue!).toBeGreaterThan(0);
    });

    it("1.4 True Range & ATR computes Wilder RMA", () => {
      const f = getFormulaById("1.4")!;
      const res = f.compute({ period: 14 }, mockContext);
      expect(typeof res.numericValue).toBe("number");
      expect(res.numericValue!).toBeGreaterThan(0);
    });

    it("1.5 Bad Tick Filter verifies clean series against K threshold", () => {
      const f = getFormulaById("1.5")!;
      const res = f.compute({ thresholdK: 6.0, sampleWindow: 40 }, mockContext);
      expect(res.status).toBe("ok");
    });

    it("1.6 No-Lookahead Checker asserts strictly monotonic timestamps", () => {
      const f = getFormulaById("1.6")!;
      const res = f.compute({}, mockContext);
      expect(res.value).toBe(true);
      expect(res.status).toBe("ok");
    });
  });

  describe("Stage 2: Signal Formulas (2.1 - 2.6)", () => {
    it("2.1 Z-Score calculates standardized distance from mean", () => {
      const f = getFormulaById("2.1")!;
      const res = f.compute({ period: 20 }, mockContext);
      expect(typeof res.numericValue).toBe("number");
    });

    it("2.2 EMA computes exponential moving average", () => {
      const f = getFormulaById("2.2")!;
      const res = f.compute({ period: 20 }, mockContext);
      expect(typeof res.numericValue).toBe("number");
      expect(res.numericValue!).toBeGreaterThan(100);
    });

    it("2.3 Momentum 12-1 calculates skip-month drift", () => {
      const f = getFormulaById("2.3")!;
      const res = f.compute({ shortLag: 10, longLag: 60 }, mockContext);
      expect(typeof res.numericValue).toBe("number");
    });

    it("2.4 RSI oscillator stays bounded in [0, 100]", () => {
      const f = getFormulaById("2.4")!;
      const res = f.compute({ period: 14 }, mockContext);
      expect(res.numericValue!).toBeGreaterThanOrEqual(0);
      expect(res.numericValue!).toBeLessThanOrEqual(100);
    });

    it("2.5 Order Book Imbalance computes normalized [-1, 1] queue skew", () => {
      const f = getFormulaById("2.5")!;
      const res = f.compute({ bidDepth: 120, askDepth: 80 }, mockContext);
      expect(res.numericValue!).toBeCloseTo((120 - 80) / 200, 3);
    });

    it("2.6 Funding Rate APR computes annualized carry", () => {
      const f = getFormulaById("2.6")!;
      const res = f.compute({ funding8hPct: 0.01 }, mockContext);
      expect(res.numericValue!).toBeCloseTo(0.0001 * 3 * 365, 4);
    });
  });

  describe("Stage 3: Filter Formulas (3.1 - 3.6)", () => {
    it("3.1 t-statistic evaluates return significance", () => {
      const f = getFormulaById("3.1")!;
      const res = f.compute({ minBars: 50 }, mockContext);
      expect(typeof res.numericValue).toBe("number");
    });

    it("3.2 ADF test computes Dickey-Fuller regression t-stat", () => {
      const f = getFormulaById("3.2")!;
      const res = f.compute({ lookback: 60 }, mockContext);
      expect(typeof res.numericValue).toBe("number");
    });

    it("3.3 Half-Life estimates decay bars", () => {
      const f = getFormulaById("3.3")!;
      const res = f.compute({ period: 60 }, mockContext);
      expect(res.formatted).toBeTruthy();
    });

    it("3.4 Hurst exponent stays bounded in [0, 1]", () => {
      const f = getFormulaById("3.4")!;
      const res = f.compute({ window: 64 }, mockContext);
      expect(res.numericValue!).toBeGreaterThan(0);
      expect(res.numericValue!).toBeLessThan(1);
    });

    it("3.5 Pearson correlation stays bounded in [-1, 1]", () => {
      const f = getFormulaById("3.5")!;
      const res = f.compute({ period: 30 }, mockContext);
      expect(res.numericValue!).toBeGreaterThanOrEqual(-1);
      expect(res.numericValue!).toBeLessThanOrEqual(1);
    });

    it("3.6 Volatility regime switch calculates short/long vol ratio", () => {
      const f = getFormulaById("3.6")!;
      const res = f.compute({ ratioThreshold: 1.5 }, mockContext);
      expect(typeof res.numericValue).toBe("number");
      expect(res.numericValue!).toBeGreaterThan(0);
    });
  });

  describe("Stage 4: Edge Formulas (4.1 - 4.6)", () => {
    it("4.1 EV computes dollar expectation p*W - (1-p)*L", () => {
      const f = getFormulaById("4.1")!;
      // Use clean context without trades to check explicit mathematical params
      const res = f.compute({ winRate: 0.50, avgWin: 300, avgLoss: 150 }, { ...mockContext, recentTrades: [] });
      expect(res.numericValue).toBe(75);
    });

    it("4.2 Breakeven win rate matches 1 / (1 + b)", () => {
      const f = getFormulaById("4.2")!;
      const res = f.compute({ rrRatio: 2.0 }, { ...mockContext, recentTrades: [] });
      expect(res.numericValue!).toBeCloseTo(1 / 3, 3);
    });

    it("4.3 Expectancy in R matches p*R - (1-p)*1.0", () => {
      const f = getFormulaById("4.3")!;
      const res = f.compute({ winRate: 0.5, rWin: 2.0 }, { ...mockContext, recentTrades: [] });
      expect(res.numericValue).toBeCloseTo(0.5, 2);
    });

    it("4.4 Profit Factor computes gross wins / gross losses", () => {
      const f = getFormulaById("4.4")!;
      const res = f.compute({ grossWins: 18000, grossLosses: 10000 }, { ...mockContext, recentTrades: [] });
      expect(res.numericValue).toBe(1.8);
    });

    it("4.5 Bayesian win rate updates with Beta prior", () => {
      const f = getFormulaById("4.5")!;
      const res = f.compute({ alphaPrior: 2, betaPrior: 2, sampleWins: 14, sampleTotal: 25 }, { ...mockContext, recentTrades: [] });
      expect(res.numericValue!).toBeCloseTo((2 + 14) / (4 + 25), 4);
    });

    it("4.6 Net Edge deducts roundtrip fee and slippage", () => {
      const f = getFormulaById("4.6")!;
      const res = f.compute({ grossEdgePct: 0.85, feePct: 0.05, slipPct: 0.04 }, mockContext);
      expect(res.numericValue!).toBeCloseTo((0.85 - 2 * (0.05 + 0.04)) / 100, 5);
    });
  });

  describe("Stage 5: Size Formulas (5.1 - 5.6)", () => {
    it("5.1 Risk-Based Size computes units based on equity and stop distance", () => {
      const f = getFormulaById("5.1")!;
      const res = f.compute(
        { equity: 10000, riskPct: 0.5, entryPrice: 2000, stopPrice: 1990 },
        { ...mockContext, accountBalance: 10000, riskPercent: 0.5 }
      );
      // Risk = $50, StopDist = $10 -> Units = 5
      expect(res.numericValue).toBe(5);
    });

    it("5.2 Discrete Kelly computes f* and half-Kelly", () => {
      const f = getFormulaById("5.2")!;
      const res = f.compute({ winRate: 0.55, payoffRatio: 1.5 }, { ...mockContext, recentTrades: [] });
      const fStar = 0.55 - 0.45 / 1.5; // 0.25
      expect(res.numericValue!).toBeCloseTo(fStar * 0.5, 4); // 0.125
    });

    it("5.3 Continuous Kelly computes drift / variance", () => {
      const f = getFormulaById("5.3")!;
      const res = f.compute({ driftPct: 12, rfPct: 2, volPct: 20 }, mockContext);
      const fStar = 0.10 / 0.04; // 2.50
      expect(res.numericValue!).toBeCloseTo(fStar * 0.5, 2); // 1.25
    });

    it("5.4 Volatility Targeting scales inversely with realized vol", () => {
      const f = getFormulaById("5.4")!;
      const res = f.compute({ targetVolPct: 10, maxLeverage: 2.0 }, mockContext);
      expect(typeof res.numericValue).toBe("number");
      expect(res.numericValue!).toBeGreaterThan(0);
      expect(res.numericValue!).toBeLessThanOrEqual(2.0);
    });

    it("5.5 Risk Parity weights inversely by volatility", () => {
      const f = getFormulaById("5.5")!;
      const res = f.compute({ volAssetA: 10, volAssetB: 20 }, mockContext);
      // 1/10 / (1/10 + 1/20) = 0.10 / 0.15 = 2/3 ≈ 66.7%
      expect(res.numericValue!).toBeCloseTo(2 / 3, 3);
    });

    it("5.6 Liquidation Price computes boundary based on leverage and MMR", () => {
      const f = getFormulaById("5.6")!;
      const res = f.compute({ entryPrice: 2000, leverage: 20, mmrPct: 0.5 }, mockContext);
      // 2000 * (1 - 0.05 + 0.005) = 2000 * 0.955 = 1910
      expect(res.numericValue!).toBeCloseTo(1910, 1);
    });
  });

  describe("Stage 6: Execute Formulas (6.1 - 6.6)", () => {
    it("6.1 Relative Spread computes (ask - bid) / mid", () => {
      const f = getFormulaById("6.1")!;
      const res = f.compute({ askPrice: 2000.30, bidPrice: 2000.10 }, { ...mockContext, orderBookProxy: undefined });
      expect(res.numericValue!).toBeCloseTo(0.20 / 2000.20, 6);
    });

    it("6.2 Microprice skews towards side with higher opposite depth", () => {
      const f = getFormulaById("6.2")!;
      const res = f.compute(
        { bidPrice: 2000.0, askPrice: 2001.0, bidQty: 80, askQty: 20 },
        { ...mockContext, orderBookProxy: undefined }
      );
      // (2000*20 + 2001*80) / 100 = 2000.80
      expect(res.numericValue!).toBeCloseTo(2000.80, 2);
    });

    it("6.3 Square-Root Impact scales with sqrt(Q/V)", () => {
      const f = getFormulaById("6.3")!;
      const res = f.compute({ orderQty: 50, dailyVol: 50000, dailyVolPct: 1.5, yFactor: 0.6 }, mockContext);
      expect(typeof res.numericValue).toBe("number");
      expect(res.numericValue!).toBeGreaterThan(0);
    });

    it("6.4 VWAP computes volume weighted price", () => {
      const f = getFormulaById("6.4")!;
      const res = f.compute({ barsLookback: 20 }, mockContext);
      expect(typeof res.numericValue).toBe("number");
      expect(res.numericValue!).toBeGreaterThan(100);
    });

    it("6.5 Slippage measures adverse execution divergence", () => {
      const f = getFormulaById("6.5")!;
      const res = f.compute({ expectedPrice: 2000.0, fillPrice: 2000.40 }, mockContext);
      expect(res.numericValue!).toBeCloseTo(0.02, 3);
    });

    it("6.6 Maker vs Taker computes roundtrip fee drag", () => {
      const f = getFormulaById("6.6")!;
      const res = f.compute({ entryFeeBps: 5, exitFeeBps: 5 }, mockContext);
      expect(res.numericValue).toBe(10);
    });
  });

  describe("Stage 7: Risk Formulas (7.1 - 7.6)", () => {
    it("7.1 Max Drawdown computes peak-to-trough drop", () => {
      const f = getFormulaById("7.1")!;
      const res = f.compute({ peakEquity: 12500, troughEquity: 10000 }, { ...mockContext, recentTrades: [] });
      expect(res.numericValue).toBeCloseTo(2500 / 12500, 3); // 20%
    });

    it("7.2 Recovery Math calculates non-linear gain needed", () => {
      const f = getFormulaById("7.2")!;
      const res = f.compute({ drawdownPct: 20.0 }, mockContext);
      // 0.20 / (1 - 0.20) = 0.25 (25%)
      expect(res.numericValue).toBeCloseTo(0.25, 3);
    });

    it("7.3 VaR 95% estimates 1.645 * sigma * value", () => {
      const f = getFormulaById("7.3")!;
      const res = f.compute({ portfolioValue: 10000, barVolPct: 1.2, zAlpha: 1.645 }, mockContext);
      expect(typeof res.numericValue).toBe("number");
      expect(res.numericValue!).toBeGreaterThan(0);
    });

    it("7.4 Portfolio Volatility incorporates correlation", () => {
      const f = getFormulaById("7.4")!;
      const res = f.compute({ w1Pct: 50, sig1Pct: 15, sig2Pct: 15, rho: 0.0 }, mockContext);
      // sqrt( (0.5*0.15)^2 + (0.5*0.15)^2 ) = sqrt( 0.005625 + 0.005625 ) ≈ 0.1061
      expect(res.numericValue!).toBeCloseTo(0.106066, 4);
    });

    it("7.5 Risk of Ruin evaluates ((1-p)/p)^N", () => {
      const f = getFormulaById("7.5")!;
      const res = f.compute({ winRate: 0.55, capitalUnits: 20 }, mockContext);
      const expected = Math.pow(0.45 / 0.55, 20);
      expect(res.numericValue!).toBeCloseTo(expected, 4);
    });

    it("7.6 Hard Kill Switch trips when drawdown breaches threshold", () => {
      const f = getFormulaById("7.6")!;
      // Case 1: Safe
      const safeRes = f.compute({ peakEquity: 10000, currentEquity: 9500, maxAllowedDdPct: 10.0 }, { ...mockContext, accountBalance: 9500 });
      expect(safeRes.value).toBe(false);

      // Case 2: Tripped (Equity 8800 < 9000)
      const haltRes = f.compute({ peakEquity: 10000, currentEquity: 8800, maxAllowedDdPct: 10.0 }, { ...mockContext, accountBalance: 8800 });
      expect(haltRes.value).toBe(true);
      expect(haltRes.status).toBe("danger");
    });
  });

  describe("Stage 8: Validate Formulas (8.1 - 8.6)", () => {
    it("8.1 Annualized Sharpe computes scaled excess return / vol", () => {
      const f = getFormulaById("8.1")!;
      const res = f.compute({ annualRfPct: 2.0 }, mockContext);
      expect(typeof res.numericValue).toBe("number");
    });

    it("8.2 Sharpe t-stat evaluates statistical significance over track record", () => {
      const f = getFormulaById("8.2")!;
      const res = f.compute({ sharpeRatio: 1.4, trackYears: 2.5 }, mockContext);
      expect(res.numericValue!).toBeCloseTo(1.4 * Math.sqrt(2.5), 3);
    });

    it("8.3 Multiple Testing False Discovery calculates Bonferroni probability", () => {
      const f = getFormulaById("8.3")!;
      const res = f.compute({ alphaPerTest: 5.0, numTrials: 40 }, mockContext);
      const expected = 1 - Math.pow(0.95, 40);
      expect(res.numericValue!).toBeCloseTo(expected, 4);
    });

    it("8.4 Bailey-López de Prado Expected Max Noise Sharpe computes penalty", () => {
      const f = getFormulaById("8.4")!;
      const res = f.compute({ numTrials: 100, sigmaSharpe: 0.5, observedSharpe: 1.8 }, mockContext);
      const expectedNoise = 0.5 * Math.sqrt(2 * Math.log(100));
      expect(res.numericValue!).toBeCloseTo(expectedNoise, 3);
    });

    it("8.5 Walk-Forward Split computes WFE ratio", () => {
      const f = getFormulaById("8.5")!;
      const res = f.compute({ trainPct: 70, numWindows: 5 }, mockContext);
      expect(typeof res.numericValue).toBe("number");
      expect(res.numericValue!).toBeGreaterThan(0);
    });

    it("8.6 Monte Carlo trade shuffle simulates 1,000 permutations", () => {
      const f = getFormulaById("8.6")!;
      const res = f.compute({ numSimulations: 200 }, mockContext);
      expect(typeof res.numericValue).toBe("number");
      expect(res.numericValue!).toBeGreaterThan(0);
      expect(res.formatted).toContain("Worst 95th");
    });
  });

  describe("End-to-End Pipeline Execution", () => {
    it("runs runQuantPipeline across all 8 stages without throwing", () => {
      const report = runQuantPipeline(mockContext);
      expect(report.symbol).toBe("XAUUSD");
      expect(report.timeframe).toBe("h1");
      expect(report.stages.length).toBe(8);
      expect(report.summaryMetrics).toBeDefined();
      expect(typeof report.summaryMetrics.sharpe).toBe("number");
      expect(typeof report.summaryMetrics.ev).toBe("number");
      expect(typeof report.summaryMetrics.maxDrawdown).toBe("number");
      expect(typeof report.summaryMetrics.winRate).toBe("number");
      expect(typeof report.summaryMetrics.halfKelly).toBe("number");
      expect(typeof report.summaryMetrics.regime).toBe("string");
      expect(typeof report.summaryMetrics.killSwitchTripped).toBe("boolean");
    });
  });
});
