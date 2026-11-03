/**
 * Native SMC (Smart Money Concepts) Acceleration Bridge.
 *
 * Primary execution path:
 * - Bun FFI dlopen of native Rust library `crates/chartlab_core` (`libchartlab_core.so` / `.dylib`).
 * - Executes Swing Points, FVGs, Order Blocks, Liquidity, and BOS/CHOCH in < 0.2 ms.
 *
 * Fallback tier 1: Native TypeScript in-memory analysis (`analyzeSmc` in `lib/forex/smc/run.ts`) in ~1 ms.
 * Fallback tier 2: Python subprocess via Pixi (`scripts/smc_scanner.py`) in ~600 ms.
 */

import fs from "node:fs";
import path from "node:path";
import type { OhlcBar } from "../analyze";
import type {
  PythonSmcBacktestOptions,
  PythonSmcBacktestResult,
  PythonSmcScanResult,
} from "./python-smc-bridge";
import { analyzeSmc } from "./run";

export type SmcEngineType = "rust-ffi" | "typescript-fallback" | "python-process";

interface NativeSymbols {
  chartlab_smc_scan: (ptr: any, len: bigint) => any;
  chartlab_smc_backtest: (ptr: any, len: bigint) => any;
  chartlab_free_string: (ptr: any) => void;
}
interface BunFfi {
  dlopen: (
    path: string,
    symbols: Record<string, { args: string[]; returns: string }>,
  ) => { symbols: NativeSymbols };
  ptr: (buf: Buffer | Uint8Array) => any;
  CString: new (ptr: any) => { toString: () => string };
}

function getBunFfi(): BunFfi | null {
  const bun = (globalThis as any).Bun;
  if (!bun || !bun.FFI) {
    return null;
  }
  return bun.FFI as BunFfi;
}

let nativeSymbols: NativeSymbols | null = null;
let nativeEngineLoaded = false;
let nativeLoadAttempted = false;

function resolveLibPath(): string | null {
  const isDarwin = process.platform === "darwin";
  const isWindows = process.platform === "win32";
  const libName = isWindows
    ? "chartlab_core.dll"
    : isDarwin
    ? "libchartlab_core.dylib"
    : "libchartlab_core.so";

  const candidates = [
    path.resolve(process.cwd(), "target/release", libName),
    path.resolve(process.cwd(), "target/debug", libName),
    path.resolve(import.meta.dir, "../../../target/release", libName),
    path.resolve(import.meta.dir, "../../../target/debug", libName),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function initNativeSymbols(): NativeSymbols | null {
  if (nativeLoadAttempted) {
    return nativeSymbols;
  }
  nativeLoadAttempted = true;

  try {
    const ffi = getBunFfi();
    if (!ffi) {
      return null;
    }

    const libPath = resolveLibPath();
    if (!libPath) {
      return null;
    }

    const { symbols } = ffi.dlopen(libPath, {
      chartlab_smc_scan: {
        args: ["ptr", "u64"],
        returns: "ptr",
      },
      chartlab_smc_backtest: {
        args: ["ptr", "u64"],
        returns: "ptr",
      },
      chartlab_free_string: {
        args: ["ptr"],
        returns: "void",
      },
    });

    nativeSymbols = symbols as NativeSymbols;
    nativeEngineLoaded = true;
    return nativeSymbols;
  } catch (err) {
    console.warn("[NativeSmcBridge] Failed to load native Rust FFI library:", err);
    nativeSymbols = null;
    nativeEngineLoaded = false;
    return null;
  }
}

/**
 * Returns whether the native Rust FFI library is available and loaded.
 */
export function isNativeSmcAvailable(): boolean {
  return initNativeSymbols() !== null;
}

/**
 * Returns current active SMC engine type.
 */
export function getActiveSmcEngineType(): SmcEngineType {
  if (initNativeSymbols() !== null) {
    return "rust-ffi";
  }
  return "typescript-fallback";
}

/**
 * High-performance SMC scan using Rust FFI, falling back to TypeScript in-memory analysis.
 */
export async function runNativeSmcScan(
  bars: OhlcBar[],
  swingLength = 5,
): Promise<PythonSmcScanResult & { _engine: SmcEngineType; _latencyMs: number }> {
  const t0 = performance.now();
  const symbols = initNativeSymbols();

  const ffi = getBunFfi();
  if (symbols && ffi) {
    try {
      const payload = JSON.stringify({ bars, swing_length: swingLength });
      const buf = Buffer.from(payload);

      const resPtr = symbols.chartlab_smc_scan(ffi.ptr(buf), BigInt(buf.length));
      if (!resPtr) {
        throw new Error("Rust FFI returned null pointer");
      }

      const resStr = new ffi.CString(resPtr).toString();
      symbols.chartlab_free_string(resPtr);
      const parsed = JSON.parse(resStr);
      if (parsed.error) {
        throw new Error(parsed.error);
      }

      const elapsed = performance.now() - t0;
      return {
        ...parsed,
        _engine: "rust-ffi" as const,
        _latencyMs: Number(elapsed.toFixed(3)),
      };
    } catch (ffiErr) {
      console.warn("[NativeSmcBridge] Rust FFI scan failed, dropping to TypeScript fallback:", ffiErr);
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
  const symbols = initNativeSymbols();

  const ffi = getBunFfi();
  if (symbols && ffi) {
    try {
      const payload = JSON.stringify({
        bars,
        initialBalance: options.initialBalance ?? 10000.0,
        riskPercent: options.riskPercent ?? 1.0,
        rrRatio: options.rrRatio ?? 2.5,
        swingLength: options.swingLength ?? 5,
      });
      const buf = Buffer.from(payload);

      const resPtr = symbols.chartlab_smc_backtest(ffi.ptr(buf), BigInt(buf.length));
      if (!resPtr) {
        throw new Error("Rust FFI returned null pointer");
      }

      const resStr = new ffi.CString(resPtr).toString();
      symbols.chartlab_free_string(resPtr);
      const parsed = JSON.parse(resStr);
      if (parsed.error) {
        throw new Error(parsed.error);
      }

      const elapsed = performance.now() - t0;
      return {
        ...parsed,
        _engine: "rust-ffi" as const,
        _latencyMs: Number(elapsed.toFixed(3)),
      };
    } catch (ffiErr) {
      console.warn("[NativeSmcBridge] Rust FFI backtest failed:", ffiErr);
    }
  }

  // Subprocess fallback if FFI fails for backtest
  const { runPythonSmcBacktest } = await import("./python-smc-bridge");
  const pyRes = await runPythonSmcBacktest(bars, options);
  const elapsed = performance.now() - t0;
  return {
    ...pyRes,
    _engine: "python-process" as const,
    _latencyMs: Number(elapsed.toFixed(3)),
  };
}
