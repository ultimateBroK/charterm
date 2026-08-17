import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  detectPoiRejections,
  type PoiZone,
} from "./poi-rejection";

const bar = (
  i: number,
  over: Partial<{ open: number; high: number; low: number; close: number }>,
) => ({
  open: 1.1,
  high: 1.1,
  low: 1.1,
  close: 1.1,
  ...over,
  index: i,
});

const BULL_OB: PoiZone = {
  id: "ob-bull-1",
  type: "ob",
  direction: "bull",
  top: 1.098,
  bottom: 1.096,
};
const BEAR_FVG: PoiZone = {
  id: "fvg-bear-1",
  type: "fvg",
  direction: "bear",
  top: 1.104,
  bottom: 1.102,
};

describe("detectPoiRejections", () => {
  it("returns empty for no bars / no zones / zero ATR", () => {
    assert.deepEqual(detectPoiRejections([], [BULL_OB], 0.01), []);
    assert.deepEqual(
      detectPoiRejections([bar(0, { close: 1.1 })], [], 0.01),
      [],
    );
    assert.deepEqual(
      detectPoiRejections([bar(0, { close: 1.1 })], [BULL_OB], 0),
      [],
    );
  });

  it("detects a strong bull rejection: wick into zone, close back above", () => {
    const bars = [
      bar(0, { open: 1.1, high: 1.101, low: 1.099, close: 1.1005 }),
      bar(1, { open: 1.1005, high: 1.101, low: 1.0955, close: 1.099 }), // sweep + reclaim
    ];
    const out = detectPoiRejections(bars, [BULL_OB], 0.001, { decimals: 4 });
    const hit = out.find((r) => r.zone.id === "ob-bull-1");
    assert.ok(hit);
    assert.equal(hit.rejected, true);
    assert.equal(hit.strength, "strong"); // close 1.099 > zone top 1.098
    assert.equal(hit.candle?.index, 1);
  });

  it("flags a moderate pinbar rejection at the zone without full reclaim", () => {
    // low pierces the zone top, bullish pinbar closes in the zone upper half
    const bars = [
      bar(0, { open: 1.1, high: 1.101, low: 1.099, close: 1.1005 }),
      bar(1, { open: 1.0982, high: 1.0985, low: 1.0958, close: 1.0974 }),
    ];
    const out = detectPoiRejections(bars, [BULL_OB], 0.001, { decimals: 4 });
    const hit = out.find((r) => r.zone.id === "ob-bull-1");
    assert.ok(hit);
    assert.equal(hit.rejected, true);
    assert.equal(hit.strength, "moderate");
  });

  it("reports the zone as NOT rejected when price never enters it", () => {
    const bars = [
      bar(0, { open: 1.1, high: 1.101, low: 1.099, close: 1.1005 }),
      bar(1, { open: 1.1005, high: 1.101, low: 1.0995, close: 1.1008 }),
    ];
    const out = detectPoiRejections(bars, [BULL_OB], 0.005, { decimals: 4 });
    const hit = out.find((r) => r.zone.id === "ob-bull-1");
    assert.ok(hit, "zone is within maxDistanceAtr and must be reported");
    assert.equal(hit.rejected, false);
  });

  it("detects a strong bear rejection at a sell FVG", () => {
    const bars = [
      bar(0, { open: 1.1, high: 1.101, low: 1.099, close: 1.1005 }),
      bar(1, { open: 1.1005, high: 1.105, low: 1.101, close: 1.1012 }), // spike + reclaim below
    ];
    const out = detectPoiRejections(bars, [BEAR_FVG], 0.001, { decimals: 4 });
    const hit = out.find((r) => r.zone.id === "fvg-bear-1");
    assert.ok(hit);
    assert.equal(hit.rejected, true);
    assert.equal(hit.strength, "strong"); // close 1.1012 < zone bottom 1.102
  });

  it("skips zones farther than maxDistanceAtr from price", () => {
    const bars = [bar(0, { close: 1.1 })];
    const out = detectPoiRejections(bars, [BULL_OB], 0.01, {
      maxDistanceAtr: 0.1,
    });
    assert.equal(out.length, 0); // zone mid 1.097 vs 1.1 → 0.3 ATR > 0.1
  });

  it("only scans the configured lookback window", () => {
    // rejection happened 3 bars ago — outside lookbackBars=2 → not rejected
    const bars = [
      bar(0, { open: 1.1, high: 1.101, low: 1.0955, close: 1.099 }), // old sweep
      bar(1, { open: 1.099, high: 1.1, low: 1.0985, close: 1.0995 }),
      bar(2, { open: 1.0995, high: 1.1005, low: 1.099, close: 1.1 }),
    ];
    const out = detectPoiRejections(bars, [BULL_OB], 0.005, {
      lookbackBars: 2,
      decimals: 4,
    });
    assert.ok(out.find((r) => r.zone.id === "ob-bull-1"));
    assert.equal(out.find((r) => r.zone.id === "ob-bull-1")?.rejected, false);
  });
});
