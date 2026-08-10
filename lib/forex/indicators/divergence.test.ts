import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { computeDivergences } from "./divergence";
import { computeClassicPack } from "./classic";
import type { OhlcBar } from "../analyze";

describe("computeDivergences", () => {
  it("returns empty array when not enough bars", () => {
    const bars: OhlcBar[] = [
      { timestamp: 1, open: 1, high: 1.1, low: 0.9, close: 1 },
    ];
    const res = computeDivergences(bars, [], []);
    assert.equal(res.items.length, 0);
    assert.equal(res.hasBullish, false);
    assert.equal(res.hasBearish, false);
  });

  it("integrates successfully in computeClassicPack", () => {
    const bars: OhlcBar[] = [];
    let price = 100;
    for (let i = 0; i < 50; i++) {
      price += i % 2 === 0 ? 1 : -0.5;
      bars.push({
        timestamp: i + 1,
        open: price,
        high: price + 0.5,
        low: price - 0.5,
        close: price,
      });
    }

    const pack = computeClassicPack(bars);
    assert.ok(pack.divergence);
    assert.equal(typeof pack.divergence.activeSummary, "string");
  });
});
