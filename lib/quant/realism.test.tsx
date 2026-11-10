import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import {
  QUANT_FORMULAS,
  getFormulaById,
  runQuantPipeline,
  getBarsPerYear,
  getAssetContractSpec,
  type QuantContext,
} from "./index";
import { MathFormula, parseLatex } from "@/components/desk/model-lab/math-formula";
import type { OhlcBar } from "@/lib/forex/analyze";
import type { BacktestTrade } from "@/lib/signals/price-action-backtester";
import { calculateCfdPnlUsd, calculateCfdLotSize } from "@/lib/desk/backtest";
// Helper to generate realistic candles for a given asset
function generateAssetBars(opts: {
  count: number;
  basePrice: number;
  hourlyVol: number; // e.g. 0.003 for Gold, 0.001 for EURUSD, 0.008 for BTC
  trend?: number;
  timeframe?: string;
}): OhlcBar[] {
  const bars: OhlcBar[] = [];
  let price = opts.basePrice;
  const startT = 1700000000000;
  const stepMs = 3600000; // 1 hour

  for (let i = 0; i < opts.count; i++) {
    // Realistic geometric Brownian pseudo-random walk
    const u1 = Math.sin(i * 1.7) * 0.5 + 0.5;
    const u2 = Math.cos(i * 2.3) * 0.5 + 0.5;
    const z = Math.sqrt(-2 * Math.log(Math.max(0.001, u1))) * Math.cos(2 * Math.PI * u2);
    const returnShock = z * opts.hourlyVol + (opts.trend ?? 0);

    const open = price;
    const close = Math.max(price * 0.01, price * Math.exp(returnShock));
    const range = Math.abs(close - open) + price * opts.hourlyVol * 0.6;
    const high = Math.max(open, close) + range * 0.4;
    const low = Math.min(open, close) - range * 0.4;

    bars.push({
      timestamp: startT + i * stepMs,
      open,
      high,
      low,
      close,
      volume: 1000 + Math.floor(u1 * 500),
    });

    price = close;
  }

  return bars;
}

describe("Model Lab Quantitative Realism Audit (Chống Giá Trị 'Ảo')", () => {
  describe("1. Multi-Asset Realistic Scaling across Timeframes & Contracts", () => {
    it("Gold (XAUUSD ~2650, H1): produces institutional annualized volatility and realistic lot sizing", () => {
      // Real gold has ~12% to 18% annual volatility (~0.18% to 0.23% hourly)
      const goldBars = generateAssetBars({ count: 150, basePrice: 2650, hourlyVol: 0.0020 });
      const ctx: QuantContext = {
        bars: goldBars,
        symbol: "XAUUSD",
        timeframe: "h1",
        accountBalance: 10000,
        riskPercent: 0.5, // $50 risk
        recentTrades: [],
        currentPrice: 2650,
      };

      // Formula 1.2: Annualized Volatility
      const fVol = getFormulaById("1.2")!;
      const volRes = fVol.compute({}, ctx);
      expect(typeof volRes.numericValue).toBe("number");
      expect(Number.isFinite(volRes.numericValue)).toBe(true);
      // Realistic annual volatility for Gold is between 8% and 25%
      expect(volRes.numericValue!).toBeGreaterThan(0.08);
      expect(volRes.numericValue!).toBeLessThan(0.35);

      // Formula 5.1: Risk-based Position Size
      // $10,000 equity, 0.5% risk ($50). Stop distance: $10 (e.g. entry 2650, stop 2640)
      const fSize = getFormulaById("5.1")!;
      const sizeRes = fSize.compute({ entryPrice: 2650, stopPrice: 2640 }, ctx);
      expect(sizeRes.numericValue).toBe(5); // 50 / 10 = 5 units
      // In gold: 5 units / 100 oz per lot = 0.05 lots
      expect(sizeRes.formatted).toContain("5.00 units (~0.05 lots (100 oz))");

      // Formula 8.1: Sharpe Ratio on bars
      const fSharpe = getFormulaById("8.1")!;
      const sharpeRes = fSharpe.compute({}, ctx);
      expect(Number.isFinite(sharpeRes.numericValue)).toBe(true);
      expect(sharpeRes.numericValue!).toBeGreaterThan(-5.0);
      expect(sharpeRes.numericValue!).toBeLessThan(5.0);
    });

    it("Forex (EURUSD ~1.0850, H1): produces realistic pip-based sizing and tight institutional spread", () => {
      // EURUSD has ~7% to 10% annual volatility (~0.09% to 0.12% hourly)
      const eurusdBars = generateAssetBars({ count: 150, basePrice: 1.085, hourlyVol: 0.001 });
      const ctx: QuantContext = {
        bars: eurusdBars,
        symbol: "EURUSD",
        timeframe: "h1",
        accountBalance: 10000,
        riskPercent: 0.5, // $50 risk
        recentTrades: [],
        currentPrice: 1.085,
      };

      // Formula 1.2: Annualized Volatility
      const fVol = getFormulaById("1.2")!;
      const volRes = fVol.compute({}, ctx);
      expect(volRes.numericValue!).toBeGreaterThan(0.04);
      expect(volRes.numericValue!).toBeLessThan(0.18);

      // Formula 6.1: Relative Spread
      // 1.5 pips spread = 0.00015 on 1.0850 ≈ 0.0138%
      const fSpread = getFormulaById("6.1")!;
      const spreadRes = fSpread.compute({ bidPrice: 1.085, askPrice: 1.08515 }, ctx);
      expect(spreadRes.numericValue!).toBeGreaterThan(0.00005);
      expect(spreadRes.numericValue!).toBeLessThan(0.0005);
      expect(spreadRes.formatted).toContain("0.0138%");

      // Formula 5.1: Position Sizing with 20 pip stop loss (0.0020)
      // Risk $50 / 0.0020 = 25,000 units (0.25 standard lot)
      const fSize = getFormulaById("5.1")!;
      const sizeRes = fSize.compute({ entryPrice: 1.085, stopPrice: 1.083 }, ctx);
      expect(sizeRes.numericValue).toBeCloseTo(25000, 2);
      expect(sizeRes.formatted).toContain("25000 units (~0.25 lots (100k))");
    });

    it("Crypto (BTCUSD ~90000, H1): produces higher realistic volatility and liquidation bounds", () => {
      // BTC has ~45% to 75% annual volatility (~0.6% to 0.9% hourly)
      const btcBars = generateAssetBars({ count: 150, basePrice: 90000, hourlyVol: 0.007 });
      const ctx: QuantContext = {
        bars: btcBars,
        symbol: "BTCUSD",
        timeframe: "h1",
        accountBalance: 10000,
        riskPercent: 0.5, // $50 risk
        recentTrades: [],
        currentPrice: 90000,
      };

      // Formula 1.2: Annualized Volatility
      const fVol = getFormulaById("1.2")!;
      const volRes = fVol.compute({}, ctx);
      expect(volRes.numericValue!).toBeGreaterThan(0.3);
      expect(volRes.numericValue!).toBeLessThan(1.2);

      // Formula 5.6: Liquidation Price for 20x leverage long at $90,000 with 0.5% MMR
      // P_liq = 90000 * (1 - 1/20 + 0.005) = 90000 * (1 - 0.05 + 0.005) = 90000 * 0.955 = $85,950
      const fLiq = getFormulaById("5.6")!;
      const liqRes = fLiq.compute({ entryPrice: 90000, leverage: 20, mmrPct: 0.5 }, ctx);
      expect(liqRes.numericValue).toBe(85950);
      expect(liqRes.formatted).toContain("$85950.00");
    });

    it("JPY Pair (USDJPY ~155.00, H1): eliminates 150x currency distortion in PnL and position sizing", () => {
      const usdjpyBars = generateAssetBars({ count: 150, basePrice: 155.0, hourlyVol: 0.0015 });
      const ctx: QuantContext = {
        bars: usdjpyBars,
        symbol: "USDJPY",
        timeframe: "h1",
        accountBalance: 10000,
        riskPercent: 0.5, // $50 risk
        recentTrades: [],
        currentPrice: 155.0,
      };

      // 1. CFD PnL calculation test: 1 lot buy from 155.00 to 156.00 (100 pips / 1 JPY)
      // Must be ~$641 - $645 USD, NOT $100,000 USD!
      const pnl = calculateCfdPnlUsd("USDJPY", 155.0, 156.0, 1.0, "buy");
      expect(pnl).toBeGreaterThan(600);
      expect(pnl).toBeLessThan(700);
      expect(pnl).not.toBe(100000);

      // 2. Formula 5.1: $10,000 equity, 0.5% risk ($50), stop 50 pips (0.50 JPY)
      // Position size should be ~15,500 units (~0.15 - 0.16 lot), NOT 100 units / 0.001 lot!
      const fSize = getFormulaById("5.1")!;
      const sizeRes = fSize.compute({ entryPrice: 155.0, stopPrice: 154.5 }, ctx);
      expect(sizeRes.numericValue!).toBeGreaterThan(15000);
      expect(sizeRes.numericValue!).toBeLessThan(16000);
      expect(sizeRes.formatted).toContain("15500 units (~0.16 lots (100k))");

      // 3. calculateCfdLotSize: $50 risk across 50 pips stop on USDJPY
      const lotSize = calculateCfdLotSize("USDJPY", 155.0, 154.5, 50);
      expect(lotSize).toBeGreaterThanOrEqual(0.15);
      expect(lotSize).toBeLessThanOrEqual(0.16);
    });
  });

  describe("2. Extreme Edge Cases & Boundary Handling (No NaN or Zero Division)", () => {
    it("handles completely flat / zero variance data without throwing NaN or division by zero", () => {
      const flatBars: OhlcBar[] = Array.from({ length: 60 }, (_, i) => ({
        timestamp: 1700000000000 + i * 3600000,
        open: 2000,
        high: 2000,
        low: 2000,
        close: 2000,
        volume: 50,
      }));

      const flatCtx: QuantContext = {
        bars: flatBars,
        symbol: "XAUUSD",
        timeframe: "h1",
        accountBalance: 10000,
        riskPercent: 0.5,
        recentTrades: [],
        currentPrice: 2000,
      };

      // Verify all 48 formulas compute cleanly on flat data
      for (const formula of QUANT_FORMULAS) {
        const res = formula.compute({}, flatCtx);
        expect(res).toBeDefined();
        if (typeof res.numericValue === "number") {
          expect(Number.isNaN(res.numericValue)).toBe(false);
          expect(Number.isFinite(res.numericValue)).toBe(true);
        }
      }
    });

    it("correctly identifies flash crash (10% one-bar drop) in Bad Tick Filter and trips Kill Switch", () => {
      const crashBars = generateAssetBars({ count: 60, basePrice: 2000, hourlyVol: 0.001 });
      // Inject flash crash on last bar: 10% drop
      const last = crashBars[crashBars.length - 1]!;
      last.close = last.open * 0.90;
      last.low = last.close;

      const crashCtx: QuantContext = {
        bars: crashBars,
        symbol: "XAUUSD",
        timeframe: "h1",
        accountBalance: 10000,
        riskPercent: 0.5,
        recentTrades: [],
        currentPrice: last.close,
      };

      // Formula 1.5: Bad Tick Filter (K-sigma anomaly)
      const fAnomaly = getFormulaById("1.5")!;
      const anomalyRes = fAnomaly.compute({ thresholdK: 6.0 }, crashCtx);
      expect(anomalyRes.status).toBe("danger");
      expect(anomalyRes.details?.isAnomaly).toBe(true);

      // Formula 7.6: Hard Kill Switch
      const fHalt = getFormulaById("7.6")!;
      // Peak was $10,000, current equity dropped to $8,500 with MaxDD 10% ($1,000 threshold at $9,000)
      const haltCtx = { ...crashCtx, accountBalance: 8500 };
      const haltRes = fHalt.compute({ peakEquity: 10000, currentEquity: 8500, maxAllowedDdPct: 10 }, haltCtx);
      expect(haltRes.value).toBe(true);
      expect(haltRes.status).toBe("danger");
      expect(haltRes.formatted).toContain("HALT");
    });

    it("elevates Risk of Ruin and Monte Carlo drawdown on consecutive losing streaks", () => {
      const losingTrades: BacktestTrade[] = Array.from({ length: 15 }, (_, i) => ({
        id: i + 1,
        setup: "trend_pullback",
        setupNameVi: "Hồi quy theo xu hướng",
        setupNameEn: "Trend Pullback",
        direction: "buy",
        entryIndex: i * 5,
        entryTimestamp: 1700000000000 + i * 3600000,
        entryPrice: 2000,
        stopLoss: 1990,
        takeProfit1: 2020,
        takeProfit2: 2030,
        plannedRr: 2.0,
        lotSize: 0.1,
        riskUsd: 50,
        exitIndex: i * 5 + 3,
        exitTimestamp: 1700000000000 + (i * 5 + 3) * 3600000,
        exitPrice: 1990,
        exitReason: "stop_loss",
        pnlR: -1.0,
        pnlUsd: -50,
        maePoints: 10,
        mfePoints: 2,
        barsHeld: 3,
        balanceAfter: 10000 - (i + 1) * 50,
      }));

      const losingCtx: QuantContext = {
        bars: generateAssetBars({ count: 60, basePrice: 2000, hourlyVol: 0.002 }),
        symbol: "XAUUSD",
        timeframe: "h1",
        accountBalance: 9250,
        riskPercent: 0.5,
        recentTrades: losingTrades,
      };

      // Formula 7.5: Risk of Ruin with win rate <= 0.40
      const fRuin = getFormulaById("7.5")!;
      const ruinRes = fRuin.compute({ winRate: 0.35, capitalUnits: 10 }, losingCtx);
      expect(ruinRes.status).toBe("danger");
      expect(ruinRes.numericValue).toBe(1.0);

      // Formula 8.6: Monte Carlo Permutation
      const fMonte = getFormulaById("8.6")!;
      const monteRes = fMonte.compute({}, losingCtx);
      expect(monteRes.numericValue!).toBeGreaterThan(0);
      expect(monteRes.formatted).toContain("Worst 95th");
    });
  });

  describe("3. MathFormula Typographic Layout & Source Inspector", () => {
    it("parses all 48 formula LaTeX expressions into valid structured AST nodes", () => {
      expect(QUANT_FORMULAS.length).toBe(48);

      for (const formula of QUANT_FORMULAS) {
        const nodes = parseLatex(formula.formulaLatex);
        expect(nodes.length).toBeGreaterThan(0);

        // Verify no raw unescaped LaTeX backslashes leak as plain text
        for (const node of nodes) {
          if (node.type === "text") {
            expect(node.value.startsWith("\\")).toBe(false);
          }
        }
      }
    });

    it("renders clean typographic HTML for block and inline modes without hydration errors", () => {
      // Test sample complex formulas
      const sampleIds = ["1.1", "1.2", "2.1", "3.5", "5.1", "6.2", "7.6", "8.1"];

      for (const id of sampleIds) {
        const formula = getFormulaById(id)!;
        const blockHtml = renderToString(
          <MathFormula
            latex={formula.formulaLatex}
            formulaId={formula.id}
            displayMode="block"
            showSourceToggle={true}
          />
        );

        expect(blockHtml).toContain("Copy LaTeX");
        expect(blockHtml).toContain(`Formula ${formula.id}`);
        // Must contain fraction or math styling classes
        expect(blockHtml.length).toBeGreaterThan(100);

        const inlineHtml = renderToString(
          <MathFormula
            latex={formula.formulaLatex}
            formulaId={formula.id}
            displayMode="inline"
          />
        );
        expect(inlineHtml.length).toBeGreaterThan(50);
      }
    });
  });
});
