import { describe, it, expect } from "../../test-compat";
import {
  packBarsToFloat64,
  callRustJsonFree,
  getChartermCore,
  resolveChartermCoreLibPath,
} from "../native-core";
import {
  runNativeSmcScan,
  runNativeSmcBacktest,
  isNativeSmcAvailable,
} from "./native-smc-bridge";
import type { OhlcBar } from "../analyze";

describe("native-core binary FFI & SMC bridge", () => {
  const canonicalBars: OhlcBar[] = Array.from({ length: 80 }, (_, i) => ({
    timestamp: 1700000000 + i * 900,
    open: 1.08 + Math.sin(i / 5) * 0.003,
    high: 1.082 + Math.sin(i / 5) * 0.003,
    low: 1.079 + Math.sin(i / 5) * 0.003,
    close: 1.081 + Math.sin(i / 5) * 0.003,
    volume: 150,
  }));

  it("packs canonical timestamp and legacy time bars with default volume=100", () => {
    const legacy = [{ time: 12345, open: 1, high: 2, low: 0.5, close: 1.5 } as unknown as OhlcBar];
    const buf = packBarsToFloat64(legacy);
    expect(buf.length).toBe(6);
    expect(buf[0]).toBe(12345);
    expect(buf[1]).toBe(1);
    expect(buf[2]).toBe(2);
    expect(buf[3]).toBe(0.5);
    expect(buf[4]).toBe(1.5);
    expect(buf[5]).toBe(100);
  });

  it("always frees Rust pointer in callRustJsonFree even when JSON parsing fails", () => {
    let freedPtr: unknown = null;
    const fakeFfi = {
      CString: class {
        constructor(public ptr: unknown) {}
        toString() {
          return "{invalid-json";
        }
      },
    } as any;

    let threw = false;
    try {
      callRustJsonFree(fakeFfi, (p) => {
        freedPtr = p;
      }, () => 999);
    } catch {
      threw = true;
    }
    expect(threw).toBe(true);
    expect(freedPtr).toBe(999);
  });

  it("runs binary FFI SMC scan (or TS fallback under Node) and matches legacy JSON FFI", async () => {
    const hasNative = isNativeSmcAvailable();
    const scan = await runNativeSmcScan(canonicalBars, 5);
    expect(scan.success).toBe(true);
    expect(scan.totalBars).toBe(80);
    expect(scan._engine).toBe(hasNative ? "rust-ffi" : "typescript-fallback");

    const core = getChartermCore();
    if (core) {
      const legacyBuf = Buffer.from(JSON.stringify({ bars: canonicalBars, swing_length: 5 }));
      const legacyRes = callRustJsonFree<typeof scan>(
        core.ffi,
        core.symbols.charterm_free_string,
        () => core.symbols.charterm_smc_scan(core.ffi.ptr(legacyBuf), BigInt(legacyBuf.length)),
      );
      expect(scan.fvg).toEqual(legacyRes.fvg);
      expect(scan.orderBlocks).toEqual(legacyRes.orderBlocks);
      expect(scan.bosChoch).toEqual(legacyRes.bosChoch);
      expect(scan.liquidity).toEqual(legacyRes.liquidity);

      const bt = await runNativeSmcBacktest(canonicalBars, {
        initialBalance: 10000,
        riskPercent: 1.0,
        rrRatio: 2.0,
        swingLength: 5,
      });
      expect(bt.success).toBe(true);
      expect(bt._engine).toBe("rust-ffi");
      expect(bt.equityCurve.length).toBeGreaterThan(0);

      const btBuf = Buffer.from(
        JSON.stringify({
          bars: canonicalBars,
          initialBalance: 10000,
          riskPercent: 1.0,
          rrRatio: 2.0,
          swingLength: 5,
        }),
      );
      const legacyBt = callRustJsonFree<typeof bt>(
        core.ffi,
        core.symbols.charterm_free_string,
        () => core.symbols.charterm_smc_backtest(core.ffi.ptr(btBuf), BigInt(btBuf.length)),
      );
      expect(bt.trades).toEqual(legacyBt.trades);
      expect(bt.equityCurve).toEqual(legacyBt.equityCurve);
    }
  });

  it("falls back to typescript-fallback when Bun.FFI is unavailable", async () => {
    const bunGlobal = (globalThis as unknown as { Bun?: { FFI?: unknown } }).Bun;
    const origFfi = bunGlobal?.FFI;
    try {
      if (bunGlobal) bunGlobal.FFI = undefined;
      expect(isNativeSmcAvailable()).toBe(false);
      const res = await runNativeSmcScan(canonicalBars, 5);
      expect(res.success).toBe(true);
      expect(res._engine).toBe("typescript-fallback");
    } finally {
      if (bunGlobal) bunGlobal.FFI = origFfi;
    }
  });

  it("returns clean empty results on [] without spawning Python and handles NaN values", async () => {
    const emptyScan = await runNativeSmcScan([], 5);
    expect(emptyScan.success).toBe(true);
    expect(emptyScan.totalBars).toBe(0);

    const emptyBt = await runNativeSmcBacktest([], { initialBalance: 5000 });
    expect(emptyBt.success).toBe(false);
    expect(emptyBt.initialBalance).toBe(5000);
    expect(emptyBt.finalBalance).toBe(5000);
    expect(emptyBt.totalTrades).toBe(0);
    expect(emptyBt.equityCurve).toEqual([]);
    expect(emptyBt.trades).toEqual([]);

    const poisoned: OhlcBar[] = [
      { timestamp: 1, open: Number.NaN, high: 2, low: 1, close: 1.5 },
      ...canonicalBars.slice(0, 10),
    ];
    const res = await runNativeSmcScan(poisoned, 5);
    expect(res.success).toBe(true);
    expect(res._engine).toBe("typescript-fallback");
  });

  it("stays client-bundle safe (no static node:* imports) and resolves libcharterm_core under Bun", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const src = fs.readFileSync(path.resolve(process.cwd(), "lib/forex/native-core.ts"), "utf8");
    expect(/from\s+["']node:/.test(src)).toBe(false);

    // Under Bun server runtime, resolves native library even if window is mocked in tests
    const origWin = (globalThis as any).window;
    try {
      (globalThis as any).window = {};
      expect(typeof resolveChartermCoreLibPath()).toBe("string");
    } finally {
      if (origWin === undefined) delete (globalThis as any).window;
      else (globalThis as any).window = origWin;
    }
  });
});
