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
  detectAioSrZones,
  type SupportResistanceResult,
} from "./support-resistance";

function makeAioSparseMergeSeries(): OhlcBar[] {
  const base = Date.UTC(2026, 6, 1);
  // 24 bars: oscillates up/down for swing_cluster supports, then a sharp sell displacement creates active AIO r1 resistance
  const raw: Array<[number, number, number, number]> = [
    [100, 100.8, 99.2, 100],
    [100, 101.2, 99.5, 101],
    [101, 102.0, 100.5, 101.5],
    [101.5, 101.8, 99.0, 99.2],
    [99.2, 99.8, 98.0, 98.4],
    [98.4, 100.5, 98.2, 100.2],
    [100.2, 101.5, 99.8, 101.0],
    [101.0, 101.2, 98.5, 98.8],
    [98.8, 99.4, 97.6, 98.0],
    [98.0, 100.2, 97.8, 100.0],
    [100.0, 102.0, 99.6, 101.6],
    [101.6, 102.2, 100.2, 101.0],
    [101.0, 101.4, 99.2, 99.6],
    [99.6, 100.0, 98.2, 98.5],
    [98.5, 100.4, 98.3, 100.1],
    [100.1, 101.0, 99.8, 100.8],
    [100.8, 101.2, 100.0, 101.0],
    // AIO r1 cluster (b2 = idx 18 small range 0.8, b1 = idx 19 big drop body 3.5 > 1.6, b0 = idx 20 high < b2.low - 0.8)
    [101.0, 101.4, 100.6, 101.2],
    [101.2, 101.3, 97.8, 97.8],
    [97.8, 98.5, 97.0, 97.4],
    [97.4, 98.2, 96.8, 97.2],
    [97.2, 98.4, 96.9, 97.6],
  ];
  return raw.map(([o, h, l, c], i) => ({
    timestamp: base + i * 3600_000,
    open: o,
    high: h,
    low: l,
    close: c,
  }));
}

function makeAioPureSeries(): OhlcBar[] {
  const base = Date.UTC(2026, 6, 1);
  // Active bull AIO s1 below current close (around 109) + active bear AIO r1 above (around 114)
  const raw: Array<[number, number, number, number]> = [
    // Support s1 #1 around 100
    [100.0, 100.4, 99.8, 100.2],
    [100.2, 100.5, 99.83, 100.1],
    [100.1, 100.5, 99.9, 100.3], // b2 range=0.6
    [100.3, 103.5, 100.2, 103.2], // b1 body=2.9 > 1.2
    [103.2, 104.0, 102.8, 103.6], // b0 low=102.8 > 100.5-0.6
    // Support s1 #2 around 104
    [103.6, 104.1, 103.5, 103.9], // b2 range=0.6
    [103.9, 107.0, 103.8, 106.8], // b1 body=2.9 > 1.2
    [106.8, 107.5, 106.5, 107.1], // b0 low=106.5 > 104.1-0.6
    // Peak & two r1 resistances above 109 (step down then partial bounce keeping r1s unmitigated)
    [115.0, 115.6, 115.0, 115.4], // b2 #1 range=0.6
    [115.4, 115.5, 112.0, 112.1], // b1 #1 body=3.3 > 1.2
    [112.1, 113.0, 111.5, 112.0], // b0 #1 high=113.0 < 115.0-0.6=114.4
    [112.0, 112.5, 111.9, 112.1], // b2 #2 range=0.6
    [112.1, 112.2, 108.6, 108.8], // b1 #2 body=3.3 > 1.2
    [108.8, 110.2, 108.5, 109.4], // b0 #2 high=110.2 < 111.9-0.6=111.3
    // Final consolidation bars staying between s1 (104.1) and r1 (111.9..115.6)
    [109.4, 109.8, 108.9, 109.2],
    [109.2, 109.6, 108.8, 109.1],
  ];
  return raw.map(([o, h, l, c], i) => ({
    timestamp: base + i * 3600_000,
    open: o,
    high: h,
    low: l,
    close: c,
  }));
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

    const bars = makeAioPureSeries();
    const packed = packBarsToFloat64(bars);
    const directAio = callRustJsonFree<SupportResistanceResult & { error?: string }>(
      core!.ffi,
      core!.symbols.charterm_free_string,
      () =>
        core!.symbols.charterm_support_resistance_binary(
          core!.ffi.ptr(packed),
          BigInt(bars.length),
          BigInt(2),
          2,
          BigInt(2),
          0.0008,
          0,
        ),
    );
    expect(directAio.method).toBe("aio_pattern");
    expect(directAio.swingLength).toBe(0);
    expect(directAio.levels.some((l) => l.pattern !== undefined)).toBe(true);
    expect(stripUndefinedKeys(directAio)).toEqual(
      stripUndefinedKeys(
        computeSupportResistanceTs(bars, {
          swingLength: 2,
          decimals: 2,
          maxLevels: 2,
          clusterPct: 0.0008,
          method: "aio_pattern",
        }),
      ),
    );
  });

  it("matches computeSupportResistanceTs across pure AIO, sparse-side merge, swing_cluster, <15 bar AIO, and large/invalid options", () => {
    const aioPure = makeAioPureSeries();
    expect(detectAioSrZones(aioPure).length).toBeGreaterThan(3);

    // 1. Pure AIO without sparse-side supplement (maxLevels = 2, supports >= 2 && resistances >= 2)
    const pureRes = computeSupportResistance(aioPure, {
      swingLength: 2,
      decimals: 2,
      maxLevels: 2,
      method: "aio_pattern",
    });
    expect(pureRes.method).toBe("aio_pattern");
    expect(pureRes.swingLength).toBe(0);
    expect(pureRes.levels.every((l) => l.pattern !== undefined && l.isMajorSwing === undefined)).toBe(
      true,
    );
    expect(stripUndefinedKeys(pureRes)).toEqual(
      stripUndefinedKeys(
        computeSupportResistanceTs(aioPure, {
          swingLength: 2,
          decimals: 2,
          maxLevels: 2,
          method: "aio_pattern",
        }),
      ),
    );

    // 2. Sparse-side supplemental merge (active AIO r1 resistance + swing_cluster support supplement)
    const aioSparse = makeAioSparseMergeSeries();
    const sparseRes = computeSupportResistance(aioSparse, {
      swingLength: 2,
      decimals: 2,
      maxLevels: 3,
      method: "aio_pattern",
    });
    expect(sparseRes.method).toBe("aio_pattern");
    expect(sparseRes.swingLength).toBe(2);
    expect(sparseRes.levels.some((l) => l.pattern !== undefined)).toBe(true);
    expect(stripUndefinedKeys(sparseRes)).toEqual(
      stripUndefinedKeys(
        computeSupportResistanceTs(aioSparse, {
          swingLength: 2,
          decimals: 2,
          maxLevels: 3,
          method: "aio_pattern",
        }),
      ),
    );

    // 3. < 15 bars active AIO omits reaction fields identically
    const shortAio = aioPure.slice(0, 14);
    const shortAioRes = computeSupportResistance(shortAio, {
      swingLength: 2,
      decimals: 2,
      maxLevels: 2,
      method: "aio_pattern",
    });
    expect(shortAioRes.levels.length).toBeGreaterThan(0);
    expect(shortAioRes.levels.every((l) => l.isFlip === undefined)).toBe(true);
    expect(stripUndefinedKeys(shortAioRes)).toEqual(
      stripUndefinedKeys(
        computeSupportResistanceTs(shortAio, {
          swingLength: 2,
          decimals: 2,
          maxLevels: 2,
          method: "aio_pattern",
        }),
      ),
    );

    // 4. Full matrix + oversized / invalid options (maxLevels: 1e25, swingLength: 2**64, clusterPct: 0/-1/NaN)
    const gentleBars = makeGentleSwingSeries(65);
    const optionMatrix = [
      { method: "aio_pattern" as const, swingLength: 2, decimals: 2, maxLevels: 3 },
      { method: "aio_pattern" as const, swingLength: 3, decimals: 4, maxLevels: 4, clusterPct: 0 },
      { method: "swing_cluster" as const, swingLength: 2, decimals: 5, maxLevels: 3, clusterPct: -1 },
      { method: "swing_cluster" as const, swingLength: 5, decimals: 2, maxLevels: 2, clusterPct: Number.NaN },
      { method: "swing_cluster" as const, swingLength: 0, decimals: -1, maxLevels: 0 },
      { method: "aio_pattern" as const, swingLength: 2.8, decimals: 12, maxLevels: 2.9 },
      { method: "swing_cluster" as const, swingLength: 2 ** 64, decimals: 2, maxLevels: 1e25 },
    ];

    for (const bars of [aioSparse, gentleBars]) {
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
    const bars = makeAioPureSeries();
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
