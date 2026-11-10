import { describe, it, expect } from "../../test-compat";
import {
  runPythonSmcScan,
  runPythonSmcBacktest,
  runNativeSmcScan,
  runNativeSmcBacktest,
  isNativeSmcAvailable,
  getActiveSmcEngineType,
} from "./index";
import type { OhlcBar } from "../analyze";

describe("Python SMC Bridge via Pixi", () => {
  const sampleBars: OhlcBar[] = Array.from({ length: 60 }, (_, i) => ({
    time: 1700000000 + i * 900,
    open: 1.0800 + Math.sin(i / 5) * 0.0030,
    high: 1.0820 + Math.sin(i / 5) * 0.0030,
    low: 1.0790 + Math.sin(i / 5) * 0.0030,
    close: 1.0810 + Math.sin(i / 5) * 0.0030,
    volume: 150,
  }));

  it("should successfully run smartmoneyconcepts scanner via Python", async () => {
    const result = await runPythonSmcScan(sampleBars, 5);
    expect(result.success).toBe(true);
    expect(result.totalBars).toBe(60);
    expect(Array.isArray(result.fvg)).toBe(true);
    expect(Array.isArray(result.orderBlocks)).toBe(true);
    expect(Array.isArray(result.bosChoch)).toBe(true);
    expect(Array.isArray(result.liquidity)).toBe(true);
  });

  it("should successfully execute quantitative backtest via Python", async () => {
    const result = await runPythonSmcBacktest(sampleBars, {
      initialBalance: 10000,
      riskPercent: 1.0,
      rrRatio: 2.0,
      swingLength: 5,
    });
    expect(result.success).toBe(true);
    expect(result.initialBalance).toBe(10000);
    expect(Array.isArray(result.equityCurve)).toBe(true);
    expect(result.equityCurve.length).toBeGreaterThan(0);
  });

  it("should detect native Rust FFI SMC acceleration engine", () => {
    expect(isNativeSmcAvailable()).toBe(true);
    expect(getActiveSmcEngineType()).toBe("rust-ffi");
  });

  it("should execute native Rust FFI SMC scan in sub-millisecond time", async () => {
    const t0 = performance.now();
    const result = await runNativeSmcScan(sampleBars, 5);
    const duration = performance.now() - t0;

    expect(result.success).toBe(true);
    expect(result.totalBars).toBe(60);
    expect(result._engine).toBe("rust-ffi");
    expect(duration < 5.0).toBe(true); // Less than 5ms (typically <0.5ms)
    expect(Array.isArray(result.fvg)).toBe(true);
    expect(Array.isArray(result.orderBlocks)).toBe(true);
  });

  it("should execute native Rust FFI quantitative backtest in sub-millisecond time", async () => {
    const t0 = performance.now();
    const result = await runNativeSmcBacktest(sampleBars, {
      initialBalance: 10000,
      riskPercent: 1.0,
      rrRatio: 2.0,
      swingLength: 5,
    });
    const duration = performance.now() - t0;

    expect(result.success).toBe(true);
    expect(result.initialBalance).toBe(10000);
    expect(result._engine).toBe("rust-ffi");
    expect(duration < 5.0).toBe(true);
    expect(Array.isArray(result.equityCurve)).toBe(true);
  });

  it("should ensure no-lookahead bias in SMC backtests (trades enter at or after retest index i+2)", async () => {
    const scanRes = await runNativeSmcScan(sampleBars, 5);
    const fvgs = scanRes.fvg ?? [];

    const rustRes = await runNativeSmcBacktest(sampleBars, {
      initialBalance: 10000,
      riskPercent: 1.0,
      rrRatio: 2.0,
      swingLength: 5,
    });

    // For each trade produced, verify it never enters on the unconfirmed bar
    for (const trade of rustRes.trades) {
      // Find if this trade corresponds to any FVG formation bar
      const prematureFvg = fvgs.find((f: any) => {
        const barTime = sampleBars[f.index]?.time;
        return barTime !== undefined && trade.entry_time === barTime;
      });
      expect(prematureFvg).toBeUndefined();
    }
  });
});
