/**
 * Native SMC (Smart Money Concepts) Acceleration Bridge.
 *
 * Primary execution path:
 * - Bun FFI dlopen of native Rust library `crates/charterm_core` (`libcharterm_core.so` / `.dylib`).
 * - Executes Swing Points, FVGs, Order Blocks, Liquidity, and BOS/CHOCH in < 0.2 ms.
 *
 * Fallback tier 1: Native TypeScript in-memory analysis (`analyzeSmc` in `lib/forex/smc/run.ts`) in ~1 ms.
 * Fallback tier 2: Python subprocess via Pixi (`scripts/smc_scanner.py`) in ~600 ms.
 */

import type { OhlcBar } from "../analyze";
import {
  callRustJsonFree,
  getChartermCore,
  packBarsToFloat64,
} from "../native-core";
import {
  type PythonSmcBacktestOptions,
  type PythonSmcBacktestResult,
  type PythonSmcScanResult,
  runRawPythonSmcBacktest,
} from "./python-smc-bridge";
import { analyzeSmc } from "./run";

export type SmcEngineType = "rust-ffi" | "typescript-fallback" | "python-process";

/**
 * Returns whether the native Rust FFI library is available and loaded.
 */
export function isNativeSmcAvailable(): boolean {
  return getChartermCore() !== null;
}

/**
 * Returns current active SMC engine type.
 */
export function getActiveSmcEngineType(): SmcEngineType {
  return getChartermCore() !== null ? "rust-ffi" : "typescript-fallback";
}

/**
 * High-performance SMC scan using Rust binary FFI, falling back to TypeScript in-memory analysis.
 */
export async function runNativeSmcScan(
  bars: OhlcBar[],
  swingLength = 5,
): Promise<PythonSmcScanResult & { _engine: SmcEngineType; _latencyMs: number }> {
  const t0 = performance.now();
  const core = getChartermCore();

  if (core && bars.length > 0) {
    try {
      const packed = packBarsToFloat64(bars);
      const parsed = callRustJsonFree<PythonSmcScanResult & { error?: string }>(
        core.ffi,
        core.symbols.charterm_free_string,
        () =>
          core.symbols.charterm_smc_scan_binary(
            core.ffi.ptr(packed),
            BigInt(bars.length),
            BigInt(Math.max(1, Math.trunc(swingLength))),
          ),
      );
      const elapsed = performance.now() - t0;
      return {
        ...parsed,
        _engine: "rust-ffi" as const,
        _latencyMs: Number(elapsed.toFixed(3)),
      };
    } catch (ffiErr) {
      console.warn(
        "[NativeSmcBridge] Rust binary FFI scan failed, dropping to TypeScript fallback:",
        ffiErr,
      );
    }
  }

  // Fallback: TypeScript in-memory analyzeSmc
  const tsResult = analyzeSmc(bars, { swingLength });
  const elapsed = performance.now() - t0;

  const fvgs = tsResult.fvg.map((f, i) => ({
    id: `fvg-${f.index}`,
    index: f.index,
    time: f.timestamp,
    direction: f.direction as "bull" | "bear",
    top: f.top,
    bottom: f.bottom,
    mitigated: f.mitigated,
    mitigatedIndex: f.mitigatedIndex ?? null,
  }));

  const orderBlocks = tsResult.orderBlocks.map((ob) => ({
    id: `ob-${ob.index}`,
    index: ob.index,
    time: ob.timestamp,
    direction: ob.direction as "bull" | "bear",
    top: ob.top,
    bottom: ob.bottom,
    status: (ob.status === "invalidated" ? "invalidated" : "active") as "active" | "invalidated",
    percentage: ob.strengthPct ?? 100,
    mitigatedIndex: ob.mitigatedIndex ?? null,
  }));

  const bosChoch = tsResult.structure.map((s) => ({
    type: (s.type === "bos" ? "bos" : "choch") as "bos" | "choch",
    direction: s.direction as "bull" | "bear",
    index: s.swingIndex,
    time: s.time ? new Date(s.time).getTime() : undefined,
    level: s.level,
    brokenIndex: s.brokenIndex ?? null,
  }));

  const liquidity = tsResult.liquidity.map((l) => ({
    side: (l.side === "buy_side" ? "buy_side" : "sell_side") as "buy_side" | "sell_side",
    index: l.startIndex,
    time: l.timestamp,
    level: l.level,
    swept: l.swept,
    endIndex: l.endIndex ?? null,
  }));

  return {
    success: true,
    totalBars: bars.length,
    fvg: fvgs,
    orderBlocks,
    bosChoch,
    liquidity,
    _engine: "typescript-fallback" as const,
    _latencyMs: Number(elapsed.toFixed(3)),
  };
}

/**
 * High-performance SMC backtest using Rust FFI.
 */
export async function runNativeSmcBacktest(
  bars: OhlcBar[],
  options: PythonSmcBacktestOptions = {},
): Promise<PythonSmcBacktestResult & { _engine: SmcEngineType; _latencyMs: number }> {
  const t0 = performance.now();
  if (bars.length === 0) {
    const initialBalance =
      typeof options.initialBalance === "number" &&
      Number.isFinite(options.initialBalance) &&
      options.initialBalance > 0
        ? options.initialBalance
        : 10000.0;
    return {
      success: false,
      initialBalance,
      finalBalance: initialBalance,
      netProfit: 0,
      netProfitPercent: 0,
      totalTrades: 0,
      winningTrades: 0,
      losingTrades: 0,
      winRate: 0,
      profitFactor: 0,
      maxDrawdownPercent: 0,
      maxDrawdownDollars: 0,
      equityCurve: [],
      trades: [],
      _engine: isNativeSmcAvailable() ? "rust-ffi" : "typescript-fallback",
      _latencyMs: Number((performance.now() - t0).toFixed(3)),
    };
  }

  const core = getChartermCore();

  if (core && bars.length > 0) {
    try {
      const packed = packBarsToFloat64(bars);
      const parsed = callRustJsonFree<PythonSmcBacktestResult & { error?: string }>(
        core.ffi,
        core.symbols.charterm_free_string,
        () =>
          core.symbols.charterm_smc_backtest_binary(
            core.ffi.ptr(packed),
            BigInt(bars.length),
            options.initialBalance ?? 10000.0,
            options.riskPercent ?? 1.0,
            options.rrRatio ?? 2.5,
            BigInt(Math.max(1, Math.trunc(options.swingLength ?? 5))),
          ),
      );
      const elapsed = performance.now() - t0;
      return {
        ...parsed,
        _engine: "rust-ffi" as const,
        _latencyMs: Number(elapsed.toFixed(3)),
      };
    } catch (ffiErr) {
      console.warn("[NativeSmcBridge] Rust binary FFI backtest failed:", ffiErr);
    }
  }

  // Subprocess fallback if FFI fails for backtest
  const pyRes = await runRawPythonSmcBacktest(bars, options);
  const elapsed = performance.now() - t0;
  return {
    ...pyRes,
    _engine: "python-process" as const,
    _latencyMs: Number(elapsed.toFixed(3)),
  };
}
