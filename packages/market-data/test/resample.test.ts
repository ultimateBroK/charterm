import { expect, test } from "bun:test";
import { resampleBars } from "../src";

test("chronological open/close survive inversions within a bucket without mutating input", () => {
  const bars = [
    { time: 30, open: 11, high: 14, low: 10, close: 12, volume: 3 },
    { time: 10, open: 9, high: 11, low: 8, close: 11, volume: 2 },
    { time: 60, open: 12, high: 13, low: 9, close: 10 },
  ];
  const out = resampleBars(bars, {
    time: b => b.time, bucketStart: t => Math.floor(t / 60) * 60, missingVolume: "preserve",
  });
  expect(out).toEqual([
    { timestamp: 0, open: 9, high: 14, low: 8, close: 12, volume: 5 },
    { timestamp: 60, open: 12, high: 13, low: 9, close: 10, volume: undefined },
  ]);
  expect(bars.map(b => b.time)).toEqual([30, 10, 60]);
});
