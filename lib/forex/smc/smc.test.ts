import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { OhlcBar } from "../analyze";
import { analyzeSmc, detectFvg, detectSwings } from "./index";

function bar(
  i: number,
  o: number,
  h: number,
  l: number,
  c: number,
): OhlcBar {
  return {
    timestamp: Date.UTC(2026, 6, 1) + i * 3600_000,
    open: o,
    high: h,
    low: l,
    close: c,
    volume: 100,
  };
}

describe("detectFvg", () => {
  it("finds bullish FVG when gap between candle i-1 high and i+1 low", () => {
    // i-1: high 10, i: bullish body, i+1: low 12 → gap 10-12
    const bars: OhlcBar[] = [
      bar(0, 9, 10, 8.5, 9.5),
      bar(1, 9.5, 11.5, 9.4, 11.2), // bullish middle
      bar(2, 11.5, 13, 12, 12.5), // low 12 > prev high 10
      bar(3, 12.5, 13, 12.2, 12.8),
      bar(4, 12.8, 13.2, 12.5, 13),
    ];
    const fvgs = detectFvg(bars);
    const bull = fvgs.find((f) => f.direction === "bull");
    assert.ok(bull);
    assert.ok(bull!.bottom < bull!.top);
  });
});

describe("detectSwings + analyzeSmc", () => {
  it("returns structure pack without throwing", () => {
    const bars: OhlcBar[] = [];
    // zigzag path
    const closes = [
      10, 10.2, 10.5, 10.3, 10.1, 9.8, 9.5, 9.7, 10, 10.4, 10.8, 10.6, 10.2,
      9.9, 9.6, 9.4, 9.8, 10.1, 10.5, 10.9, 11.2, 11, 10.7, 10.3, 10.5, 10.8,
      11.1, 11.4, 11.2, 11, 11.3, 11.6, 11.8, 11.5, 11.2, 11.4, 11.7, 12, 11.8,
      11.5, 11.7, 12, 12.3, 12.1, 11.9, 12.2, 12.5, 12.8, 12.6, 12.4,
    ];
    for (let i = 0; i < closes.length; i++) {
      const c = closes[i]!;
      bars.push(bar(i, c - 0.05, c + 0.15, c - 0.15, c));
    }
    const swings = detectSwings(bars, 2);
    assert.ok(Array.isArray(swings));
    const smc = analyzeSmc(bars, { swingLength: 2, decimals: 2 });
    assert.equal(smc.bars, bars.length);
    assert.ok(Array.isArray(smc.fvg));
    assert.ok(Array.isArray(smc.orderBlocks));
    assert.ok(Array.isArray(smc.structure));
  });
});
