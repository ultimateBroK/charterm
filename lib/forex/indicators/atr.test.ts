import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeAtrPack } from "./atr";

// high - low = 2 and close = prev close → every true range is exactly 2,
// so Wilder ATR(14) converges to a constant 2.
const bar = (close: number) => ({ open: close, high: close + 1, low: close - 1, close });

describe("computeAtrPack", () => {
  it("returns a constant ATR when every true range is 2", () => {
    const bars = Array.from({ length: 20 }, () => bar(100));
    const pack = computeAtrPack(bars, { decimals: 5 });

    assert.equal(pack.period, 14);
    assert.equal(pack.value, 2);
    assert.equal(pack.pct, 2);
    assert.equal(pack.series.at(-1)?.index, 19);
    assert.equal(pack.series.at(-1)?.value, 2);
  });

  it("returns null value and pct when there are too few bars", () => {
    const pack = computeAtrPack(Array.from({ length: 5 }, () => bar(100)), {
      decimals: 5,
    });

    assert.equal(pack.value, null);
    assert.equal(pack.pct, null);
  });

  it("honours seriesStep for the overlay series", () => {
    const bars = Array.from({ length: 20 }, () => bar(100));
    const pack = computeAtrPack(bars, { decimals: 5, seriesStep: 5 });

    assert.deepEqual(
      pack.series.map((s) => s.index),
      [15, 19],
    );
  });
});
