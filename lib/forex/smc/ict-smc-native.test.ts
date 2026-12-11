import { describe, it, expect } from "../../test-compat";
import type { OhlcBar } from "../analyze";
import {
  callRustJsonFree,
  getBunFfi,
  getChartermCore,
  packIctSmcBars,
} from "../native-core";
import { analyzeSmc, analyzeSmcTs, type SmcAnalysisExtended } from "./run";

function makeSeries(n = 120, volumeMode: "present" | "none" | "zero" = "present"): OhlcBar[] {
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
      ...(volumeMode === "present"
        ? { volume: 100 + (i % 5) * 40 }
        : volumeMode === "zero"
        ? { volume: 0 }
        : {}),
    });
  }
  return bars;
}

/**
 * Multi-regime fixture generating equal highs/lows, CHoCH reversals,
 * wide displacement FVGs (qualified: true), bearish/bullish OBs, and BSL/SSL DOL.
 */
function makeMultiRegimeSeries(volumeMode: "present" | "none" | "zero" = "present"): OhlcBar[] {
  const base = Date.UTC(2026, 6, 1);
  const closes = [
    // Rising swings -> BOS bull, peak 1 (117.9) + lower swing low (111), higher peak 2 (118.0 -> EQH + HH),
    // then break below 111 -> CHoCH/MSS bear, then equal lows around 90 -> EQL
    100, 102, 106, 104, 102, 105, 110, 107, 104, 107, 114, 117.9, 115, 112,
    115, 118.0, 114, 110, 105, 98, 92, 95, 97, 92, 90, 93, 95, 91, 90, 94, 96, 95,
  ];
  return closes.map((c, i) => {
    const prev = i > 0 ? closes[i - 1]! : c - 1;
    const isDisplacement = Math.abs(c - prev) >= 6;
    const bodyHalf = Math.abs(c - prev) * 0.45;
    const open = i > 0 ? prev + (c > prev ? 0.2 : -0.2) : c - 0.8;
    const high = Math.max(open, c) + (i === 3 || i === 9 ? 0.0 : isDisplacement ? 1.2 : 0.8);
    const low = Math.min(open, c) - (i === 14 || i === 19 ? 0.0 : Math.max(0.6, bodyHalf * 0.1));
    return {
      timestamp: base + i * 900_000,
      open: Number(open.toFixed(2)),
      high: Number(high.toFixed(2)),
      low: Number(low.toFixed(2)),
      close: Number(c.toFixed(2)),
      ...(volumeMode === "present"
        ? { volume: 120 + (i % 4) * 50 }
        : volumeMode === "zero"
        ? { volume: 0 }
        : {}),
    };
  });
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
  it("verifies Rust FFI binary symbol is active under Bun and matches analyzeSmcTs directly", () => {
    if (!getBunFfi()) return;
    const core = getChartermCore();
    expect(core !== null).toBe(true);
    const bars = makeMultiRegimeSeries("present");
    const packed = packIctSmcBars(bars);
    const directRust = callRustJsonFree<SmcAnalysisExtended & { error?: string }>(
      core!.ffi,
      core!.symbols.charterm_free_string,
      () =>
        core!.symbols.charterm_ict_smc_binary(
          core!.ffi.ptr(packed),
          BigInt(bars.length),
          BigInt(2),
          2,
          1 | 2 | 4,
        ),
    );
    const tsOut = stripUndefinedKeys(
      analyzeSmcTs(bars, { swingLength: 2, decimals: 2 }),
    );
    expect(stripUndefinedKeys(directRust)).toEqual(tsOut);
  });

  it("matches analyzeSmcTs across default, multi-regime (liquidity/DOL/CHoCH/qualified FVG), and option normalization", () => {
    const trending = makeSeries(120, "present");
    const multi = makeMultiRegimeSeries("present");

    const multiFull = analyzeSmc(multi, { swingLength: 2, decimals: 2, includeLiquidity: true });
    const multiNoLiq = analyzeSmc(multi, { swingLength: 2, decimals: 2, includeLiquidity: false });
    expect(multiFull.liquidity.length).toBeGreaterThan(0);
    expect(multiNoLiq.liquidity).toEqual([]);
    expect(Boolean(multiFull.drawOnLiquidity?.bsl || multiFull.drawOnLiquidity?.ssl)).toBe(true);
    expect(multiFull.structure.some((s) => s.type === "choch" || s.type === "mss")).toBe(true);
    expect(multiFull.fvg.some((z) => z.qualified)).toBe(true);
    expect(multiFull.orderBlocks.some((o) => o.direction === "bull")).toBe(true);
    expect(multiFull.orderBlocks.some((o) => o.direction === "bear")).toBe(true);

    const combos = [
      { swingLength: 3, decimals: 2 },
      { swingLength: 5, decimals: 5, closeBreak: false, fvgMitigationMethod: "close" as const },
      { swingLength: 4, decimals: 2, includeLiquidity: false, includePremiumDiscount: false },
      // Verify out-of-range / fractional option clamping parity
      { swingLength: 0, decimals: -1 },
      { swingLength: 2.7, decimals: 12 },
    ];
    for (const bars of [trending, multi]) {
      for (const opts of combos) {
        const tsOut = stripUndefinedKeys(analyzeSmcTs(bars, opts));
        const nativeOut = stripUndefinedKeys(analyzeSmc(bars, opts));
        expect(nativeOut).toEqual(tsOut);
      }
    }
  });

  it("preserves undefined strengthPct when volume is omitted vs defined when volume=0", () => {
    const multiNoVol = makeMultiRegimeSeries("none");
    const multiZeroVol = makeMultiRegimeSeries("zero");

    const outNoVol = analyzeSmc(multiNoVol, { swingLength: 2, decimals: 2 });
    const tsNoVol = analyzeSmcTs(multiNoVol, { swingLength: 2, decimals: 2 });
    expect(outNoVol.orderBlocks.length).toBeGreaterThan(0);
    expect(outNoVol.orderBlocks.every((o) => o.strengthPct === undefined)).toBe(true);
    expect(stripUndefinedKeys(outNoVol)).toEqual(stripUndefinedKeys(tsNoVol));

    const outZeroVol = analyzeSmc(multiZeroVol, { swingLength: 2, decimals: 2 });
    const tsZeroVol = analyzeSmcTs(multiZeroVol, { swingLength: 2, decimals: 2 });
    expect(outZeroVol.orderBlocks.length).toBeGreaterThan(0);
    expect(outZeroVol.orderBlocks.every((o) => o.strengthPct === undefined)).toBe(true);
    expect(stripUndefinedKeys(outZeroVol)).toEqual(stripUndefinedKeys(tsZeroVol));
  });

  it("handles empty, short, flat, and NaN bars identically to analyzeSmcTs", () => {
    expect(stripUndefinedKeys(analyzeSmc([]))).toEqual(stripUndefinedKeys(analyzeSmcTs([])));
    const short = makeSeries(5, "present");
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

    const poisoned = [...makeSeries(20, "present")];
    poisoned[0] = { ...poisoned[0]!, high: Number.NaN };
    expect(analyzeSmc(poisoned, { decimals: 2 })).toEqual(analyzeSmcTs(poisoned, { decimals: 2 }));
  });

  it("falls back cleanly to analyzeSmcTs when Bun.FFI is unavailable", () => {
    const bars = makeSeries(80, "present");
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
