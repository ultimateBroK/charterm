import type { OhlcBar } from "./analyze";

function getNodeBuiltin<T>(id: string): T | null {
  if (typeof process === "undefined") return null;
  const getter = (process as unknown as { getBuiltinModule?: (name: string) => T | undefined })
    .getBuiltinModule;
  return typeof getter === "function" ? (getter(id) ?? null) : null;
}

export interface BunFfi {
  dlopen: (
    path: string,
    symbols: Record<string, { args: string[]; returns: string }>,
  ) => { symbols: ChartermCoreSymbols };
  ptr: (buf: Buffer | Uint8Array | Float64Array) => unknown;
  CString: new (ptr: unknown) => { toString: () => string };
}

export interface ChartermCoreSymbols {
  charterm_smc_scan: (ptr: unknown, len: bigint) => unknown;
  charterm_smc_backtest: (ptr: unknown, len: bigint) => unknown;
  charterm_smc_scan_binary: (ptr: unknown, barCount: bigint, swingLength: bigint) => unknown;
  charterm_smc_backtest_binary: (
    ptr: unknown,
    barCount: bigint,
    initialBalance: number,
    riskPercent: number,
    rrRatio: number,
    swingLength: bigint,
  ) => unknown;
  charterm_ict_smc_binary: (
    ptr: unknown,
    barCount: bigint,
    swingLength: bigint,
    decimals: number,
    flags: number,
  ) => unknown;
  charterm_support_resistance_binary: (
    ptr: unknown,
    barCount: bigint,
    swingLength: bigint,
    decimals: number,
    maxLevels: bigint,
    clusterPct: number,
    methodFlag: number,
  ) => unknown;
  charterm_correlation_matrix: (ptr: unknown, len: bigint) => unknown;
  charterm_bias_audit_binary: (ptr: unknown, tradeCount: bigint) => unknown;
  charterm_trade_overview_binary: (
    ptr: unknown,
    tradeCount: bigint,
    baseBalance: number,
    serverOffsetHours: number,
    nowMs: number,
    openPosCommission: number,
    openPosSwap: number,
  ) => unknown;
  charterm_pa_backtest_binary: (
    ltfPtr: unknown,
    ltfCount: bigint,
    htfPtr: unknown,
    htfCount: bigint,
    newsPtr: unknown,
    newsCount: bigint,
    optsPtr: unknown,
    optsLen: bigint,
  ) => unknown;
  charterm_pa_signal_binary: (
    ltfPtr: unknown,
    ltfCount: bigint,
    htfPtr: unknown,
    htfCount: bigint,
    optsPtr: unknown,
    optsLen: bigint,
  ) => unknown;
  charterm_strategy_fingerprint_binary: (
    barsPtr: unknown,
    countsPtr: unknown,
    inputPtr: unknown,
    inputLen: bigint,
  ) => unknown;
  charterm_orb_scan_binary: (
    barsPtr: unknown,
    barCount: bigint,
    symbolCode: number,
    accountBalance: number,
    riskPercent: number,
    maxPendingBars: bigint,
    nowMs: number,
  ) => unknown;
  charterm_forecast_binary: (
    barsPtr: unknown,
    barCount: bigint,
    horizon: bigint,
    lookback: bigint,
    confidenceThreshold: number,
    swingLength: bigint,
  ) => unknown;
  charterm_free_string: (ptr: unknown) => void;
}

export type LegacyBarLike = OhlcBar & { time?: number };

export function getBunFfi(): BunFfi | null {
  const bun = (globalThis as unknown as { Bun?: { FFI?: BunFfi } }).Bun;
  return bun?.FFI ?? null;
}

let cachedSymbols: ChartermCoreSymbols | null = null;
let loadAttempted = false;

export function resolveChartermCoreLibPath(): string | null {
  if (typeof process === "undefined") return null;

  const fs = getNodeBuiltin<typeof import("node:fs")>("node:fs");
  const path = getNodeBuiltin<typeof import("node:path")>("node:path");
  const url = getNodeBuiltin<typeof import("node:url")>("node:url");
  if (!fs || !path) return null;

  const libName =
    process.platform === "win32"
      ? "charterm_core.dll"
      : process.platform === "darwin"
      ? "libcharterm_core.dylib"
      : "libcharterm_core.so";

  const candidates = [
    path.resolve(process.cwd(), "target/release", libName),
    path.resolve(process.cwd(), "target/debug", libName),
  ];

  const metaUrl = import.meta.url;
  if (url && typeof metaUrl === "string" && metaUrl.startsWith("file:")) {
    const currentDir = path.dirname(url.fileURLToPath(metaUrl));
    candidates.push(
      path.resolve(currentDir, "../../target/release", libName),
      path.resolve(currentDir, "../../target/debug", libName),
    );
  }

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

export function getChartermCore(): { ffi: BunFfi; symbols: ChartermCoreSymbols } | null {
  const ffi = getBunFfi();
  if (!ffi) return null;

  if (!loadAttempted) {
    loadAttempted = true;
    const libPath = resolveChartermCoreLibPath();
    if (libPath) {
      try {
        const { symbols } = ffi.dlopen(libPath, {
          charterm_smc_scan: { args: ["ptr", "u64"], returns: "ptr" },
          charterm_smc_backtest: { args: ["ptr", "u64"], returns: "ptr" },
          charterm_smc_scan_binary: { args: ["ptr", "u64", "u64"], returns: "ptr" },
          charterm_smc_backtest_binary: {
            args: ["ptr", "u64", "f64", "f64", "f64", "u64"],
            returns: "ptr",
          },
          charterm_ict_smc_binary: {
            args: ["ptr", "u64", "u64", "u32", "u32"],
            returns: "ptr",
          },
          charterm_support_resistance_binary: {
            args: ["ptr", "u64", "u64", "u32", "u64", "f64", "u32"],
            returns: "ptr",
          },
          charterm_correlation_matrix: { args: ["ptr", "u64"], returns: "ptr" },
          charterm_bias_audit_binary: { args: ["ptr", "u64"], returns: "ptr" },
          charterm_trade_overview_binary: {
            args: ["ptr", "u64", "f64", "f64", "f64", "f64", "f64"],
            returns: "ptr",
          },
          charterm_pa_backtest_binary: {
            args: ["ptr", "u64", "ptr", "u64", "ptr", "u64", "ptr", "u64"],
            returns: "ptr",
          },
          charterm_pa_signal_binary: {
            args: ["ptr", "u64", "ptr", "u64", "ptr", "u64"],
            returns: "ptr",
          },
          charterm_strategy_fingerprint_binary: {
            args: ["ptr", "ptr", "ptr", "u64"],
            returns: "ptr",
          },
          charterm_orb_scan_binary: {
            args: ["ptr", "u64", "u32", "f64", "f64", "u64", "f64"],
            returns: "ptr",
          },
          charterm_forecast_binary: {
            args: ["ptr", "u64", "u64", "u64", "f64", "u64"],
            returns: "ptr",
          },
          charterm_free_string: { args: ["ptr"], returns: "void" },
        });
        cachedSymbols = symbols;
      } catch (err) {
        console.warn("[ChartermCore] Failed to dlopen native library:", err);
        cachedSymbols = null;
      }
    }
  }

  return cachedSymbols ? { ffi, symbols: cachedSymbols } : null;
}

/**
 * Packs OHLC bars into a contiguous 6-lane Float64Array:
 * `[time, open, high, low, close, volume]` per bar.
 */
export function packBarsToFloat64(bars: ReadonlyArray<LegacyBarLike>): Float64Array {
  const out = new Float64Array(bars.length * 6);
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i]!;
    const base = i * 6;
    const rawTime = typeof b.timestamp === "number" ? b.timestamp : b.time;
    out[base] = typeof rawTime === "number" ? rawTime : i;
    out[base + 1] = b.open;
    out[base + 2] = b.high;
    out[base + 3] = b.low;
    out[base + 4] = b.close;
    out[base + 5] = typeof b.volume === "number" ? b.volume : 100.0;
  }
  return out;
}

/**
 * Packs OHLC bars for `charterm_ict_smc_binary`, preserving missing/non-finite
 * volumes as `NaN` so Rust leaves `strengthPct` omitted like TypeScript.
 */
export function packIctSmcBars(bars: ReadonlyArray<LegacyBarLike>): Float64Array {
  const out = new Float64Array(bars.length * 6);
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i]!;
    const base = i * 6;
    const rawTime = typeof b.timestamp === "number" ? b.timestamp : b.time;
    out[base] = typeof rawTime === "number" ? rawTime : i;
    out[base + 1] = b.open;
    out[base + 2] = b.high;
    out[base + 3] = b.low;
    out[base + 4] = b.close;
    out[base + 5] =
      typeof b.volume === "number" && Number.isFinite(b.volume) ? b.volume : Number.NaN;
  }
  return out;
}

/**
 * Invokes a Rust FFI function returning a heap-allocated JSON `*mut c_char`
 * and guarantees `freeFn(ptr)` runs even if JSON parsing or validation throws.
 */
export function callRustJsonFree<T extends { error?: string }>(
  ffi: Pick<BunFfi, "CString">,
  freeFn: (ptr: unknown) => void,
  invoke: () => unknown,
): T {
  const ptr = invoke();
  if (!ptr) {
    throw new Error("Rust FFI returned null pointer");
  }
  let raw: string;
  try {
    raw = new ffi.CString(ptr).toString();
  } finally {
    freeFn(ptr);
  }
  const parsed = JSON.parse(raw) as T;
  if (parsed && typeof parsed === "object" && parsed.error) {
    throw new Error(parsed.error);
  }
  return parsed;
}
