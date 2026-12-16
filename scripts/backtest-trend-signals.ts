import { Database } from "bun:sqlite";
import {
  computeTrendSignalsPro,
  DEFAULT_TREND_SIGNALS_OPTIONS,
  type TrendSignalEngine,
  type TrendSignalsOptions,
} from "../lib/forex/indicators/suite/signals/trend-signals-pro";
import type { SuiteBar } from "../lib/forex/indicators/suite/types";

const DB_PATH = "data/market-history.sqlite";

function loadBars(db: Database, symbol: string, timeframe: string, limit = 5000): SuiteBar[] {
  const rows = db
    .query(
      `SELECT timestamp, open, high, low, close, volume
       FROM historical_candles
       WHERE symbol = ? AND timeframe = ?
       ORDER BY timestamp DESC
       LIMIT ?`,
    )
    .all(symbol, timeframe, limit) as Array<{
    timestamp: number;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
  }>;

  rows.reverse();
  return rows.map((r) => ({
    time: Math.floor(r.timestamp / 1000),
    open: r.open,
    high: r.high,
    low: r.low,
    close: r.close,
    volume: r.volume ?? 0,
  }));
}

function fmtR(val: number): string {
  return `${val >= 0 ? "+" : ""}${val.toFixed(1)}R`;
}

function main() {
  const db = new Database(DB_PATH, { readonly: true });

  const datasets: Array<{ symbol: string; timeframe: string }> = [
    { symbol: "XAUUSD", timeframe: "m15" },
    { symbol: "XAUUSD", timeframe: "h1" },
    { symbol: "EURUSD", timeframe: "h1" },
    { symbol: "BTCUSD", timeframe: "m15" },
    { symbol: "NAS100", timeframe: "m15" },
  ];

  const engines: TrendSignalEngine[] = [
    "twin_trend",
    "chandelier",
    "chandelier_pro",
    "supertrend",
    "range_filter",
  ];

  console.log("=== 1. ENGINE COMPARISON (indi.pine default settings, last 5,000 bars) ===");
  console.log(
    "Symbol/TF     | Engine         | Bars | Sigs | WR(TP1+) | TP2%  | TP3%  | BE%   | SL%   | PineNetR | SplitNetR | SplitPF | MaxDD | Tier",
  );
  console.log("-".repeat(142));

  for (const ds of datasets) {
    const bars = loadBars(db, ds.symbol, ds.timeframe, 5000);
    if (bars.length < 100) continue;

    for (const engine of engines) {
      const res = computeTrendSignalsPro(bars, {
        ...DEFAULT_TREND_SIGNALS_OPTIONS,
        engine,
      });
      const s = res.stats;
      const pairLabel = `${ds.symbol}/${ds.timeframe}`.padEnd(13);
      const engLabel = engine.padEnd(14);
      console.log(
        `${pairLabel} | ${engLabel} | ${String(bars.length).padStart(4)} | ${String(s.totalSignals).padStart(4)} | ${s.winRatePct.toFixed(1).padStart(7)}% | ${s.tp2RatePct.toFixed(1).padStart(4)}% | ${s.tp3RatePct.toFixed(1).padStart(4)}% | ${s.beRatePct.toFixed(1).padStart(4)}% | ${s.slRatePct.toFixed(1).padStart(4)}% | ${fmtR(s.netR).padStart(8)} | ${fmtR(s.splitNetR).padStart(9)} | ${s.splitProfitFactor.toFixed(2).padStart(7)} | ${("-" + s.splitMaxDrawdownR.toFixed(1) + "R").padStart(5)} | ${s.credibility}`,
      );
    }
    console.log("-".repeat(142));
  }

  console.log("\n=== 2. RISK-MANAGEMENT ABLATION ON XAUUSD M15 & H1 (Twin Trend Default) ===");
  const variants: Array<{ name: string; opts: TrendSignalsOptions }> = [
    {
      name: "Pine Default (BE=off, Reverse)",
      opts: { engine: "twin_trend", enableBe: false, slTrailMode: "dynamic_trail", tradeExecMode: "reverse" },
    },
    {
      name: "BE at TP1 ON (Reverse)",
      opts: { engine: "twin_trend", enableBe: true, slTrailMode: "dynamic_trail", tradeExecMode: "reverse" },
    },
    {
      name: "Step Lock (BE@TP1 + LockTP1@TP2)",
      opts: { engine: "twin_trend", enableBe: true, slTrailMode: "step_lock", enableTrailTp2: true, tradeExecMode: "reverse" },
    },
    {
      name: "Wait TP/SL + BE@TP1 + StepLock",
      opts: { engine: "twin_trend", enableBe: true, slTrailMode: "step_lock", enableTrailTp2: true, tradeExecMode: "wait_exit" },
    },
    {
      name: "Trailing Runner after TP3",
      opts: { engine: "twin_trend", enableBe: true, slTrailMode: "dynamic_trail", tp3Action: "trailing_runner", tradeExecMode: "reverse" },
    },
    {
      name: "SuperSmoother ON (len=3)",
      opts: { engine: "twin_trend", smoothFilter: true, smoothLen: 3, enableBe: true, slTrailMode: "step_lock" },
    },
  ];

  for (const tf of ["m5", "m15", "h1"]) {
    const bars = loadBars(db, "XAUUSD", tf, tf === "m5" ? 10000 : 5000);
    console.log(`\n--- XAUUSD ${tf.toUpperCase()} (${bars.length} bars) ---`);
    for (const v of variants) {
      const res = computeTrendSignalsPro(bars, v.opts);
      const s = res.stats;
      console.log(
        `${v.name.padEnd(34)} | Sigs=${String(s.totalSignals).padStart(3)} | WR=${s.winRatePct.toFixed(1).padStart(5)}% TP2=${s.tp2RatePct.toFixed(1).padStart(4)}% TP3=${s.tp3RatePct.toFixed(1).padStart(4)}% BE=${s.beRatePct.toFixed(1).padStart(4)}% SL=${s.slRatePct.toFixed(1).padStart(4)}% | PineNet=${fmtR(s.netR).padStart(7)} | SplitNet=${fmtR(s.splitNetR).padStart(7)} PF=${s.splitProfitFactor.toFixed(2)} DD=-${s.splitMaxDrawdownR.toFixed(1)}R`,
      );
    }
  }

  console.log("\n=== 3. ANTI-WHIPSAW & CONTINUATION ABLATION (XAUUSD M5/M15, BTCUSD M15) ===");
  const filterVariants: Array<{ name: string; opts: TrendSignalsOptions }> = [
    { name: "Baseline (Pine Default)", opts: { engine: "twin_trend" } },
    { name: "Confirm=2 bars", opts: { engine: "twin_trend", confirmBars: 2 } },
    {
      name: "Confirm=2 + Bias EMA89 + StepLock",
      opts: { engine: "twin_trend", confirmBars: 2, trendBiasLen: 89, enableBe: true, slTrailMode: "step_lock" },
    },
    {
      name: "Confirm=2 + Bias89 + Re-entry",
      opts: {
        engine: "twin_trend",
        confirmBars: 2,
        trendBiasLen: 89,
        reentryPullback: true,
        enableBe: true,
        slTrailMode: "step_lock",
      },
    },
    {
      name: "WaitExit + Confirm=2 + Bias89 + Re",
      opts: {
        engine: "twin_trend",
        confirmBars: 2,
        trendBiasLen: 89,
        reentryPullback: true,
        tradeExecMode: "wait_exit",
        enableBe: true,
        slTrailMode: "step_lock",
      },
    },
  ];

  for (const ds of [
    { symbol: "XAUUSD", timeframe: "m5", limit: 10000 },
    { symbol: "XAUUSD", timeframe: "m15", limit: 5000 },
    { symbol: "BTCUSD", timeframe: "m15", limit: 5000 },
  ]) {
    const bars = loadBars(db, ds.symbol, ds.timeframe, ds.limit);
    console.log(`\n--- ${ds.symbol} ${ds.timeframe.toUpperCase()} (${bars.length} bars) ---`);
    for (const v of filterVariants) {
      const res = computeTrendSignalsPro(bars, v.opts);
      const s = res.stats;
      const re = res.trades.filter((t) => t.isReentry).length;
      console.log(
        `${v.name.padEnd(34)} | Sigs=${String(s.totalSignals).padStart(3)} (Re=${String(re).padStart(2)}) | WR=${s.winRatePct.toFixed(1).padStart(5)}% | Pine=${fmtR(s.netR).padStart(7)} | Split=${fmtR(s.splitNetR).padStart(7)} PF=${s.splitProfitFactor.toFixed(2)} DD=-${s.splitMaxDrawdownR.toFixed(1)}R`,
      );
    }
  }

  db.close();
}

main();
