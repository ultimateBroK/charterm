import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  barsToCandleData,
  candleYDomain,
  toUnixSeconds,
  toUnixMillis,
  type CandleDatum,
} from "./candle";

describe("toUnixSeconds", () => {
  it("converts millisecond timestamps to seconds", () => {
    assert.equal(toUnixSeconds(1_700_000_000_000), 1_700_000_000);
  });
  it("keeps second-scale timestamps as-is (floored)", () => {
    assert.equal(toUnixSeconds(1_700_000_000), 1_700_000_000);
    assert.equal(toUnixSeconds(123.9), 123);
  });
});

describe("toUnixMillis", () => {
  it("converts second timestamps to milliseconds", () => {
    assert.equal(toUnixMillis(1_700_000_000), 1_700_000_000_000);
  });
  it("keeps millisecond-scale timestamps as-is (floored)", () => {
    assert.equal(toUnixMillis(1_700_000_000_000), 1_700_000_000_000);
    assert.equal(toUnixMillis(1_700_000_000_123.4), 1_700_000_000_123);
  });
  it("converts microsecond timestamps to milliseconds", () => {
    assert.equal(toUnixMillis(1_700_000_000_000_000), 1_700_000_000_000);
  });
});

describe("barsToCandleData", () => {
  const label = (ts: number) => `t${ts}`;

  it("returns [] for non-array input", () => {
    // @ts-expect-error intentional bad input
    assert.deepEqual(barsToCandleData(null, label), []);
  });

  it("maps valid bars and sets isUp flag", () => {
    const out = barsToCandleData(
      [
        { timestamp: 1000, open: 5, high: 6, low: 4, close: 6 },
        { timestamp: 2000, open: 6, high: 7, low: 3, close: 4 },
      ],
      label,
    );
    assert.equal(out.length, 2);
    assert.equal(out[0]!.isUp, true);
    assert.equal(out[1]!.isUp, false);
    assert.equal(out[0]!.t, "t1000");
    assert.equal(out[0]!.time, 1000);
  });

  it("filters out invalid / non-finite bars", () => {
    const out = barsToCandleData(
      [
        { timestamp: NaN, open: 1, high: 2, low: 0, close: 1 },
        { timestamp: 1000, open: Infinity, high: 2, low: 0, close: 1 },
        // @ts-expect-error missing fields
        { timestamp: 1000 },
        // @ts-expect-error null bar
        null,
        { timestamp: 3000, open: 1, high: 2, low: 0, close: 1.5 },
      ],
      label,
    );
    assert.equal(out.length, 1);
    assert.equal(out[0]!.time, 3000);
  });
});

describe("candleYDomain", () => {
  it("returns [0,1] for empty data", () => {
    assert.deepEqual(candleYDomain([]), [0, 1]);
  });

  it("pads around min/max", () => {
    const data: CandleDatum[] = [
      { t: "a", open: 10, high: 12, low: 8, close: 11, isUp: true },
      { t: "b", open: 11, high: 14, low: 9, close: 13, isUp: true },
    ];
    const [lo, hi] = candleYDomain(data, 0.1);
    // range 14-8=6, pad=0.6
    assert.ok(Math.abs(lo - 7.4) < 1e-9);
    assert.ok(Math.abs(hi - 14.6) < 1e-9);
  });

  it("expands a flat (min === max) domain", () => {
    const data: CandleDatum[] = [
      { t: "a", open: 10, high: 10, low: 10, close: 10, isUp: true },
    ];
    const [lo, hi] = candleYDomain(data);
    assert.ok(lo < 10 && hi > 10);
  });

  it("handles zero-value flat domain with fallback pad of 1", () => {
    const data: CandleDatum[] = [
      { t: "a", open: 0, high: 0, low: 0, close: 0, isUp: true },
    ];
    assert.deepEqual(candleYDomain(data), [-1, 1]);
  });
});
