import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { TradingCandle } from "@/lib/charts/types";
import { detectLocationGatedPaTriggers } from "./pa-triggers";

function makeBaseBars(count: number, startPrice = 2000, stepSec = 900): TradingCandle[] {
  const baseTime = 1710000000;
  return Array.from({ length: count }, (_, i) => ({
    time: baseTime + i * stepSec,
    open: startPrice,
    high: startPrice + 5,
    low: startPrice - 5,
    close: startPrice + (i % 2 === 0 ? 1 : -1),
  }));
}

describe("detectLocationGatedPaTriggers", () => {
  it("emits bullish Pinbar ONLY when touching a matching support/POI anchor (suppresses mid-air pinbars)", () => {
    const bars = makeBaseBars(20, 2000);
    // Bar 12: strong bullish pinbar in mid-air (low=1990, close=2002) — anchor is far away at 1950..1956
    bars[12] = { time: bars[12]!.time, open: 1999, high: 2003, low: 1988, close: 2002 };
    // Bar 18: strong bullish pinbar sweeping into support zone 1950..1956 and closing high
    bars[18] = { time: bars[18]!.time, open: 1962, high: 1966, low: 1952, close: 1965 };

    const markers = detectLocationGatedPaTriggers({
      candles: bars,
      anchors: [{ low: 1950, high: 1956, source: "sr", direction: "bull" }],
    });

    assert.equal(markers.length, 1);
    assert.equal(markers[0]!.time, bars[18]!.time);
    assert.equal(markers[0]!.text, "Pin ↑");
    assert.equal(markers[0]!.position, "belowBar");
  });

  it("ignores unclosed live bar so PA markers never repaint intra-bar", () => {
    const bars = makeBaseBars(20, 2000);
    // Last bar is unclosed and looks like a bullish pinbar at support
    bars[19] = { time: bars[19]!.time, open: 1962, high: 1966, low: 1952, close: 1965 };

    const withUnclosed = detectLocationGatedPaTriggers({
      candles: bars,
      anchors: [{ low: 1950, high: 1956, source: "sr", direction: "bull" }],
      isLiveBarUnclosed: true,
    });
    assert.equal(withUnclosed.length, 0);

    const whenClosed = detectLocationGatedPaTriggers({
      candles: bars,
      anchors: [{ low: 1950, high: 1956, source: "sr", direction: "bull" }],
      isLiveBarUnclosed: false,
    });
    assert.equal(whenClosed.length, 1);
  });

  it("detects bearish Engulfing at resistance and Inside Bar breakout with cooldown", () => {
    const bars = makeBaseBars(25, 2000);
    // Bearish Engulfing at bar 15 touching resistance 2048..2055
    bars[14] = { time: bars[14]!.time, open: 2044, high: 2050, low: 2043, close: 2049 };
    bars[15] = { time: bars[15]!.time, open: 2050, high: 2052, low: 2036, close: 2038 };

    // Inside Bar breakout down at bar 22 touching resistance 2048..2055
    bars[20] = { time: bars[20]!.time, open: 2049, high: 2054, low: 2042, close: 2045 };
    bars[21] = { time: bars[21]!.time, open: 2046, high: 2051, low: 2044, close: 2047 }; // inside bar
    bars[22] = { time: bars[22]!.time, open: 2047, high: 2048, low: 2035, close: 2036 }; // breaks mother low 2042

    const markers = detectLocationGatedPaTriggers({
      candles: bars,
      anchors: [{ low: 2048, high: 2055, source: "sr", direction: "bear" }],
    });

    assert.equal(markers.length, 2);
    assert.equal(markers[0]!.text, "Eng ↓");
    assert.equal(markers[1]!.text, "IB ↓");
  });
});
