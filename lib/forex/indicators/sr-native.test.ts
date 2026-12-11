import { describe, it, expect } from "../../test-compat";
import type { OhlcBar } from "../analyze";
import {
  callRustJsonFree,
  getBunFfi,
  getChartermCore,
  packBarsToFloat64,
} from "../native-core";
import {
  computeSupportResistance,
  computeSupportResistanceTs,
  type SupportResistanceResult,
} from "./support-resistance";

function makeAioAndFlipSeries(): OhlcBar[] {
  const base = Date.UTC(2026, 6, 1);
  // 60 oscillating bars with wide impulse drops/rallies (triggers AIO r1/s1 + swings + polarity flips)
  const closes = [
    100, 100.5, 101, 103.5, 98, 97, 99, 102, 104, 101, 98, 96,
    98.5, 101.5, 105, 108, 103, 100, 99, 102, 106, 111, 107, 104,
    101, 104.5, 109, 113, 108, 104, 101, 96, 92, 95, 98, 94,
    91, 95, 101, 104, 100, 97, 94, 98, 103, 106, 102, 99,
    102, 106, 109, 104, 100, 97, 100, 104, 102, 99, 101, 103,
  ];
  return closes.map((c, i) => {
    const prev = i > 0 ? closes[i - 1]! : c;
    const isImpulse = Math.abs(c - prev) >= 4.5;
    const open = i > 0 ? prev : c - 0.3;
    return {
      timestamp: base + i * 3600_000,
      open: Number(open.toFixed(2)),
      high: Number((Math.max(open, c) + (isImpulse ? 0.5 : 0.9)).toFixed(2)),
      low: Number((Math.min(open, c) - (isImpulse ? 0.5 : 0.9)).toFixed(2)),
      close: Number(c.toFixed(2)),
    };
  });
}

function makeGentleSwingSeries(n = 65): OhlcBar[] {
  const base = Date.UTC(2026, 6, 1);
  const bars: OhlcBar[] = [];
  for (let i = 0; i < n; i++) {
    const c = 1.1 + Math.sin(i / 3) * 0.004 + (i % 9 === 0 ? 0.001 : 0);
    bars.push({
      timestamp: base + i * 900_000,
      open: Number((c - 0.0004).toFixed(5)),
      high: Number((c + 0.0008).toFixed(5)),
      low: Number((c - 0.0008).toFixed(5)),
      close: Number(c.toFixed(5)),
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

describe("Support/Resistance Rust FFI vs TypeScript differential parity", () => {
  it("verifies Rust FFI binary symbol executes directly under Bun and matches computeSupportResistanceTs", () => {
    if (!getBunFfi()) return;
    const core = getChartermCore();
    expect(core !== null).toBe(true);

    const bars = makeAioAndFlipSeries();
    const packed = packBarsToFloat64(bars);
    const directSwing = callRustJsonFree<SupportResistanceResult & { error?: string }>(
      core!.ffi,
      core!.symbols.charterm_free_string,
      () =>
        core!.symbols.charterm_support_resistance_binary(
          core!.ffi.ptr(packed),
          BigInt(bars.length),
          BigInt(2),
          2,
          BigInt(3),
          0.0008,
          1,
        ),
    );
    expect(directSwing.method).toBe("swing_cluster");
    expect(directSwing.levels.length).toBeGreaterThan(0);
    expect(stripUndefinedKeys(directSwing)).toEqual(
      stripUndefinedKeys(
        computeSupportResistanceTs(bars, {
          swingLength: 2,
          decimals: 2,
          maxLevels: 3,
          clusterPct: 0.0008,
          method: "swing_cluster",
        }),
      ),
    );
  });

  it("matches computeSupportResistanceTs across aio_pattern, swing_cluster, sparse merge, and normalized options", () => {
    const aioBars = makeAioAndFlipSeries();
    const gentleBars = makeGentleSwingSeries(65);
    const optionMatrix = [
      { method: "aio_pattern" as const, swingLength: 2, decimals: 2, maxLevels: 3 },
      { method: "aio_pattern" as const, swingLength: 3, decimals: 4, maxLevels: 4, clusterPct: 0.0012 },
      { method: "swing_cluster" as const, swingLength: 2, decimals: 5, maxLevels: 3, clusterPct: 0.0008 },
      { method: "swing_cluster" as const, swingLength: 5, decimals: 2, maxLevels: 2 },
      // Out-of-range / fractional normalization parity
      { method: "swing_cluster" as const, swingLength: 0, decimals: -1, maxLevels: 0 },
      { method: "aio_pattern" as const, swingLength: 2.8, decimals: 12, maxLevels: 2.9 },
    ];

    for (const bars of [aioBars, gentleBars]) {
      for (const opts of optionMatrix) {
        const tsOut = stripUndefinedKeys(computeSupportResistanceTs(bars, opts));
        const nativeOut = stripUndefinedKeys(computeSupportResistance(bars, opts));
        expect(nativeOut).toEqual(tsOut);
      }
    }
  });

  it("handles empty, short, flat, and NaN bars identically to computeSupportResistanceTs", () => {
    expect(stripUndefinedKeys(computeSupportResistance([]))).toEqual(
      stripUndefinedKeys(computeSupportResistanceTs([])),
    );
    const short4 = makeGentleSwingSeries(4);
    expect(
      stripUndefinedKeys(computeSupportResistance(short4, { swingLength: 2, decimals: 4 })),
    ).toEqual(
      stripUndefinedKeys(computeSupportResistanceTs(short4, { swingLength: 2, decimals: 4 })),
    );
    const short14 = makeAioAndFlipSeries().slice(0, 14);
    expect(
      stripUndefinedKeys(computeSupportResistance(short14, { swingLength: 2, decimals: 2 })),
    ).toEqual(
      stripUndefinedKeys(computeSupportResistanceTs(short14, { swingLength: 2, decimals: 2 })),
    );

    const flat: OhlcBar[] = Array.from({ length: 24 }, (_, i) => ({
      timestamp: Date.UTC(2026, 0, 1) + i * 3600_000,
      open: 1.1,
      high: 1.1,
      low: 1.1,
      close: 1.1,
    }));
    expect(stripUndefinedKeys(computeSupportResistance(flat))).toEqual(
      stripUndefinedKeys(computeSupportResistanceTs(flat)),
    );

    const poisoned = [...makeGentleSwingSeries(25)];
    poisoned[0] = { ...poisoned[0]!, high: Number.NaN };
    expect(computeSupportResistance(poisoned, { decimals: 4 })).toEqual(
      computeSupportResistanceTs(poisoned, { decimals: 4 }),
    );
  });

  it("falls back cleanly when Bun.FFI is unavailable", () => {
    const bars = makeAioAndFlipSeries();
    const bunGlobal = (globalThis as unknown as { Bun?: { FFI?: unknown } }).Bun;
    const origFfi = bunGlobal?.FFI;
    try {
      if (bunGlobal) bunGlobal.FFI = undefined;
      expect(computeSupportResistance(bars, { swingLength: 2, decimals: 2 })).toEqual(
        computeSupportResistanceTs(bars, { swingLength: 2, decimals: 2 }),
      );
    } finally {
      if (bunGlobal) bunGlobal.FFI = origFfi;
    }
  });
});
