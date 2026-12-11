import { describe, it, expect } from "../../test-compat";
import type { OhlcBar } from "../analyze";
import { analyzeSmc, analyzeSmcTs } from "./run";

function makeSeries(n = 120, includeVolume = true): OhlcBar[] {
  const base = Date.UTC(2026, 6, 1);
  const bars: OhlcBar[] = [];
  let c = 2600;
  for (let i = 0; i < n; i++) {
    c += Math.sin(i / 4) * 6 + (i % 7 === 0 ? -9 : 3.2);
    bars.push({
      timestamp: base + i * 900_000,
      open: c - 1.5,
      high: c + 4.0,
      low: c - 4.0,
      close: c + (i % 2 === 0 ? 1.8 : -1.8),
      ...(includeVolume ? { volume: 100 + (i % 5) * 40 } : {}),
    });
  }
  return bars;
}

function stripUndefinedKeys<T>(val: T): T {
  if (Array.isArray(val)) {
    return val.map(stripUndefinedKeys) as unknown as T;
  }
  if (val && typeof val === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) {
        out[k] = stripUndefinedKeys(v);
      }
    }
    return out as T;
  }
  return val;
}

describe("ICT SMC Rust FFI vs TypeScript differential parity", () => {
  it("matches analyzeSmcTs across default and custom option bitmasks", () => {
    const bars = makeSeries(120, true);
    const combos = [
      { swingLength: 3, decimals: 2 },
      { swingLength: 5, decimals: 5, closeBreak: false, fvgMitigationMethod: "close" as const },
      { swingLength: 4, decimals: 2, includeLiquidity: false, includePremiumDiscount: false },
    ];
    for (const opts of combos) {
      const tsOut = stripUndefinedKeys(analyzeSmcTs(bars, opts));
      const nativeOut = stripUndefinedKeys(analyzeSmc(bars, opts));
      expect(nativeOut).toEqual(tsOut);
    }
  });

  it("preserves undefined strengthPct when volume is omitted", () => {
    const barsNoVol = makeSeries(100, false);
    expect(stripUndefinedKeys(analyzeSmc(barsNoVol, { swingLength: 3, decimals: 2 }))).toEqual(
      stripUndefinedKeys(analyzeSmcTs(barsNoVol, { swingLength: 3, decimals: 2 })),
    );
  });

  it("handles empty, short, flat, and NaN bars identically to analyzeSmcTs", () => {
    expect(stripUndefinedKeys(analyzeSmc([]))).toEqual(stripUndefinedKeys(analyzeSmcTs([])));
    const short = makeSeries(5, true);
    expect(stripUndefinedKeys(analyzeSmc(short, { decimals: 2 }))).toEqual(
      stripUndefinedKeys(analyzeSmcTs(short, { decimals: 2 })),
    );
    const flat: OhlcBar[] = Array.from({ length: 20 }, (_, i) => ({
      timestamp: Date.UTC(2026, 0, 1) + i * 3600_000,
      open: 1.1,
      high: 1.1,
      low: 1.1,
      close: 1.1,
    }));
    expect(stripUndefinedKeys(analyzeSmc(flat))).toEqual(stripUndefinedKeys(analyzeSmcTs(flat)));

    const poisoned = [...makeSeries(20, true)];
    poisoned[0] = { ...poisoned[0]!, high: Number.NaN };
    expect(analyzeSmc(poisoned, { decimals: 2 })).toEqual(analyzeSmcTs(poisoned, { decimals: 2 }));
  });

  it("falls back cleanly to analyzeSmcTs when Bun.FFI is unavailable", () => {
    const bars = makeSeries(80, true);
    const bunGlobal = (globalThis as unknown as { Bun?: { FFI?: unknown } }).Bun;
    const origFfi = bunGlobal?.FFI;
    try {
      if (bunGlobal) bunGlobal.FFI = undefined;
      expect(analyzeSmc(bars, { swingLength: 3, decimals: 2 })).toEqual(
        analyzeSmcTs(bars, { swingLength: 3, decimals: 2 }),
      );
    } finally {
      if (bunGlobal) bunGlobal.FFI = origFfi;
    }
  });
});
