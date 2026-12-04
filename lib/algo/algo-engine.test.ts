import { describe, expect, it } from "bun:test";
import { DatabaseSync } from "node:sqlite";
import { runMigrations } from "@/lib/db/migrate";
import type { OhlcBar } from "@/lib/forex/analyze";
import {
  evaluateEntrySignalAtBar,
  runAlgoBacktest,
  runMonteCarloSimulation,
  runWalkForwardValidation,
} from "./backtester";
import { generateAlgoMql5Ea, generateAlgoPineScriptV6 } from "./codegen";
import { discoverProfitableStrategies } from "./discovery";
import { precomputeAlgoFeatures } from "./features";
import {
  deleteAlgoStrategy,
  listAlgoStrategies,
  saveAlgoStrategy,
  setAlgoStrategyPinned,
} from "./repository";
import { createDefaultStrategySpec, type AlgoStrategySpec } from "./types";

function buildSyntheticBars(count = 500): OhlcBar[] {
  const bars: OhlcBar[] = [];
  let price = 2650;
  const startTs = Date.UTC(2026, 0, 5, 8, 0, 0); // London open
  const stepMs = 15 * 60 * 1000;

  for (let i = 0; i < count; i++) {
    const wave = Math.sin(i / 8) * 3.5 + (i % 19 === 0 ? -6.2 : 0) + (i % 23 === 0 ? 6.5 : 0);
    const drift = Math.sin(i / 45) * 0.6 + 0.12;
    const open = price;
    const close = Number((open + drift + wave * 0.25).toFixed(2));
    const wickDown = i % 17 === 0 ? 7.5 : 1.8;
    const wickUp = i % 21 === 0 ? 7.2 : 1.9;
    const high = Number((Math.max(open, close) + wickUp).toFixed(2));
    const low = Number((Math.min(open, close) - wickDown).toFixed(2));

    bars.push({
      timestamp: startTs + i * stepMs,
      open,
      high,
      low,
      close,
      volume: 100 + (i % 50),
    });
    price = close;
  }
  return bars;
}

describe("Algo Lab Pure PA/SMC Engine", () => {
  it("enforces strict causality (no-lookahead): truncated bars produce identical features and signals", () => {
    const fullBars = buildSyntheticBars(260);
    const cutoff = 180;
    const truncatedBars = fullBars.slice(0, cutoff + 1);

    const spec = createDefaultStrategySpec("XAUUSD", "m15", "none");
    spec.filters.sessions = [];
    spec.filters.htfBiasAlignment = false;

    const fullCache = precomputeAlgoFeatures(fullBars, undefined, "none");
    const truncCache = precomputeAlgoFeatures(truncatedBars, undefined, "none");

    for (let i = 20; i <= cutoff; i++) {
      expect(truncCache.atr14[i]).toBeCloseTo(fullCache.atr14[i]!, 8);
      expect(truncCache.ltfBias[i]).toBe(fullCache.ltfBias[i]!);
      expect(truncCache.lastSwingHigh[i]).toBe(fullCache.lastSwingHigh[i]!);
      expect(truncCache.lastSwingLow[i]).toBe(fullCache.lastSwingLow[i]!);

      const sigFull = evaluateEntrySignalAtBar(spec, fullCache, i);
      const sigTrunc = evaluateEntrySignalAtBar(spec, truncCache, i);
      expect(sigTrunc).toEqual(sigFull);
    }
  });

  it("models spread/slippage friction and conservative intrabar SL-before-TP", () => {
    const bars = buildSyntheticBars(400);
    const spec: AlgoStrategySpec = {
      ...createDefaultStrategySpec("XAUUSD", "m15", "none"),
      filters: {
        ...createDefaultStrategySpec("XAUUSD", "m15", "none").filters,
        htfBiasAlignment: false,
        sessions: [],
      },
      exit: {
        ...createDefaultStrategySpec("XAUUSD", "m15", "none").exit,
        tpRr: 2.0,
        tp1Rr: 1.0,
        tp1ClosePct: 50,
        moveToBeAtTp1: true,
      },
    };

    const zeroFriction = runAlgoBacktest(spec, bars, undefined, {
      spreadPoints: 0,
      slippagePoints: 0,
    });
    const realistic = runAlgoBacktest(spec, bars, undefined, {
      spreadPoints: 0.6,
      slippagePoints: 0.2,
    });

    expect(zeroFriction.metrics.totalTrades).toBeGreaterThan(0);
    expect(realistic.metrics.totalPnlUsd).toBeLessThanOrEqual(zeroFriction.metrics.totalPnlUsd);
  });

  it("computes 70/30 Walk-Forward validation and deterministic Monte Carlo stress test", () => {
    const bars = buildSyntheticBars(500);
    const spec = createDefaultStrategySpec("XAUUSD", "m15", "none");
    spec.filters.sessions = [];
    spec.filters.htfBiasAlignment = false;

    const full = runAlgoBacktest(spec, bars);
    const wf = runWalkForwardValidation(spec, bars);

    expect(wf.splitIndex).toBe(Math.floor(bars.length * 0.7));
    expect(wf.isCandles + wf.oosCandles).toBe(bars.length - 20);
    expect(["low", "medium", "high"]).toContain(wf.overfitRisk);

    const mc1 = runMonteCarloSimulation(full.trades, 10_000, 0.5, 200, 77);
    const mc2 = runMonteCarloSimulation(full.trades, 10_000, 0.5, 200, 77);
    expect(mc1).toEqual(mc2);
    expect(mc1.p95MaxDdPct).toBeGreaterThanOrEqual(mc1.medianMaxDdPct);
    expect(mc1.fanCurves.length).toBeGreaterThan(2);
  });

  it("discovers and ranks Pure PA/SMC strategies descending by composite score", () => {
    const bars = buildSyntheticBars(450);
    const result = discoverProfitableStrategies(
      {
        symbol: "XAUUSD",
        timeframe: "m15",
        htfTimeframe: "none",
        barsCount: 450,
        triggers: ["liquidity_sweep_reversal", "pinbar_rejection", "engulfing_at_structure"],
        minTrades: 5,
        maxDrawdownPct: 25,
        minProfitFactor: 1.0,
        riskPercent: 0.5,
        searchDepth: "fast",
      },
      bars,
    );

    expect(result.evaluatedCount).toBeGreaterThan(10);
    expect(result.candidates.length).toBeGreaterThan(0);
    for (let i = 1; i < result.candidates.length; i++) {
      expect(result.candidates[i - 1]!.compositeScore).toBeGreaterThanOrEqual(
        result.candidates[i]!.compositeScore,
      );
    }
  });

  it("compiles Pine Script v6 and MQL5 EA code without legacy lagging indicators", () => {
    const spec = createDefaultStrategySpec("XAUUSD", "m15", "h1");
    const pine = generateAlgoPineScriptV6(spec);
    const mql5 = generateAlgoMql5Ea(spec);

    expect(pine.startsWith("//@version=6")).toBe(true);
    expect(pine).toContain("strategy(");
    expect(pine).toContain("request.security");
    expect(pine).not.toMatch(/ta\.rsi|ta\.macd|ta\.bb/i);

    expect(mql5).toContain("#include <Trade\\Trade.mqh>");
    expect(mql5).toContain("void OnTick()");
    expect(mql5).toContain("PositionModify");
  });

  it("persists, pins, and deletes strategies in SQLite via migration 0007", () => {
    const db = new DatabaseSync(":memory:");
    runMigrations(db);

    const spec = createDefaultStrategySpec("EURUSD", "m15", "h1");
    const saved = saveAlgoStrategy(
      {
        spec,
        metrics: {
          returnPct: 12.4,
          expectancyR: 0.38,
          profitFactor: 1.65,
          winRatePct: 52.5,
          maxDrawdownPct: 4.2,
          totalTrades: 32,
          oosExpectancyR: 0.31,
          overfitRisk: "low",
        },
      },
      db,
    );

    expect(saved.symbol).toBe("EURUSD");
    expect(saved.pinnedToTerminal).toBe(false);

    const pinned = setAlgoStrategyPinned(saved.id, true, db);
    expect(pinned?.pinnedToTerminal).toBe(true);

    const pinnedList = listAlgoStrategies({ symbol: "EURUSD", pinnedOnly: true }, db);
    expect(pinnedList).toHaveLength(1);
    expect(pinnedList[0]?.id).toBe(saved.id);

    expect(deleteAlgoStrategy(saved.id, db)).toBe(true);
    expect(listAlgoStrategies({}, db)).toHaveLength(0);
    db.close();
  });
});
