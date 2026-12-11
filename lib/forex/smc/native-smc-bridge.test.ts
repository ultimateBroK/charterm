import { describe, it, expect } from "../../test-compat";
import { packBarsToFloat64, callRustJsonFree } from "../native-core";
import { runNativeSmcScan, runNativeSmcBacktest } from "./native-smc-bridge";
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

  it("runs binary FFI SMC scan and backtest on canonical timestamp bars", async () => {
    const scan = await runNativeSmcScan(canonicalBars, 5);
    expect(scan.success).toBe(true);
    expect(scan.totalBars).toBe(80);
    expect(scan._engine).toBe("rust-ffi");

    const bt = await runNativeSmcBacktest(canonicalBars, {
      initialBalance: 10000,
      riskPercent: 1.0,
      rrRatio: 2.0,
      swingLength: 5,
    });
    expect(bt.success).toBe(true);
    expect(bt._engine).toBe("rust-ffi");
    expect(bt.equityCurve.length).toBeGreaterThan(0);
  });

  it("handles empty bars and NaN values gracefully via TS fallback without crashing", async () => {
    const empty = await runNativeSmcScan([], 5);
    expect(empty.success).toBe(true);
    expect(empty.totalBars).toBe(0);

    const poisoned: OhlcBar[] = [
      { timestamp: 1, open: Number.NaN, high: 2, low: 1, close: 1.5 },
      ...canonicalBars.slice(0, 10),
    ];
    const res = await runNativeSmcScan(poisoned, 5);
    expect(res.success).toBe(true);
    expect(res._engine).toBe("typescript-fallback");
  });
});
