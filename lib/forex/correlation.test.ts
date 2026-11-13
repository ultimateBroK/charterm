import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { OhlcBar } from "./analyze";
import {
  alignClosesByTimestamp,
  computeCorrelationMatrix,
} from "./correlation";

function series(
  start: number,
  drift: number,
  n = 30,
  startTs = 0,
  step = 3600_000,
): OhlcBar[] {
  const bars: OhlcBar[] = [];
  let c = start;
  for (let i = 0; i < n; i++) {
    c *= 1 + drift + (i % 3 === 0 ? -0.001 : 0.0005);
    bars.push({
      timestamp: startTs + i * step,
      open: c,
      high: c * 1.001,
      low: c * 0.999,
      close: c,
    });
  }
  return bars;
}

describe("alignClosesByTimestamp", () => {
  it("aligns shared timestamps and drops gaps", () => {
    const a = series(1.1, 0.001, 10, 0);
    // b missing middle timestamps
    const b = [
      ...series(1.2, 0.001, 3, 0),
      ...series(1.25, 0.001, 3, 5 * 3600_000),
      ...series(1.3, 0.001, 2, 8 * 3600_000),
    ];
    const aligned = alignClosesByTimestamp([
      { symbol: "EURUSD", bars: a },
      { symbol: "GBPUSD", bars: b },
    ]);
    assert.ok(aligned);
    assert.ok(aligned!.timestamps.length >= 5);
    // every timestamp must exist in both
    for (const ts of aligned!.timestamps) {
      assert.ok(a.some((x) => x.timestamp === ts));
      assert.ok(b.some((x) => x.timestamp === ts));
    }
  });
});

describe("computeCorrelationMatrix", () => {
  it("returns perfect self and ordered pairs", () => {
    const a = series(1.1, 0.001);
    const b = series(1.1, 0.001); // same path → high corr
    const c = series(150, -0.001); // inverse drift
    const m = computeCorrelationMatrix([
      { symbol: "EURUSD", bars: a },
      { symbol: "GBPUSD", bars: b },
      { symbol: "USDJPY", bars: c },
    ]);
    assert.ok(!("error" in m));
    if ("error" in m) return;
    assert.equal(m.symbols.length, 3);
    assert.equal(m.matrix[0]![0], 1);
    assert.ok(m.pairs.length === 3);
    assert.ok(m.alignedBars >= 5);
    const eurgbp = m.pairs.find((p) => p.a === "EURUSD" && p.b === "GBPUSD");
    assert.ok(eurgbp);
    assert.ok(eurgbp!.pearson != null && eurgbp!.pearson > 0.9);
    assert.ok(Array.isArray(eurgbp!.rolling) && eurgbp!.rolling!.length >= 3);
    assert.ok(eurgbp!.rolling!.every((v) => v >= -1 && v <= 1));
  });

  it("errors on single series", () => {
    const m = computeCorrelationMatrix([
      { symbol: "EURUSD", bars: series(1.1, 0.001) },
    ]);
    assert.ok("error" in m);
  });

  it("does not treat undefined pearson as zero", () => {
    // Constant series → zero variance → pearson null
    const flat: OhlcBar[] = Array.from({ length: 20 }, (_, i) => ({
      timestamp: i * 3600_000,
      open: 1.1,
      high: 1.1,
      low: 1.1,
      close: 1.1,
    }));
    const moving = series(1.1, 0.002, 20);
    const m = computeCorrelationMatrix([
      { symbol: "FLAT", bars: flat },
      { symbol: "MOVE", bars: moving },
    ]);
    assert.ok(!("error" in m));
    if ("error" in m) return;
    const p = m.pairs[0];
    assert.ok(p);
    assert.equal(p!.pearson, null);
    assert.equal(m.matrix[0]![1], null);
  });

  it("misaligned holiday-style series still correlates on intersection", () => {
    const a = series(1.1, 0.001, 40, 0);
    // Skip every other bar → still shared even indices
    const b = series(1.1, 0.001, 40, 0).filter((_, i) => i % 2 === 0);
    const m = computeCorrelationMatrix([
      { symbol: "A", bars: a },
      { symbol: "B", bars: b },
    ]);
    assert.ok(!("error" in m));
    if ("error" in m) return;
    assert.ok(m.alignedBars < 40);
    assert.ok(m.alignedBars >= 5);
  });
});
