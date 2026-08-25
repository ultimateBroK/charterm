import { describe, it, expect } from "bun:test";
import { computeVolumeProfile } from "./volume-profile";

describe("Volume Profile Indicator", () => {
  it("should handle empty or degenerate bars gracefully", () => {
    const emptyResult = computeVolumeProfile([]);
    expect(emptyResult.bins).toHaveLength(0);
    expect(emptyResult.totalVolume).toBe(0);

    const singleBarResult = computeVolumeProfile([
      { open: 1.08, high: 1.08, low: 1.08, close: 1.08, volume: 100 },
    ]);
    expect(singleBarResult.pocPrice).toBe(1.08);
  });

  it("should correctly compute POC, VAH, and VAL from synthetic candle distribution", () => {
    const bars = [
      { open: 1.0800, high: 1.0820, low: 1.0790, close: 1.0810, volume: 100 },
      { open: 1.0810, high: 1.0860, low: 1.0805, close: 1.0850, volume: 500 }, // heavy volume zone
      { open: 1.0850, high: 1.0855, low: 1.0840, close: 1.0845, volume: 400 }, // heavy volume zone
      { open: 1.0845, high: 1.0900, low: 1.0840, close: 1.0895, volume: 150 },
      { open: 1.0895, high: 1.0920, low: 1.0880, close: 1.0910, volume: 50 },
    ];

    const result = computeVolumeProfile(bars, { numBins: 20, valueAreaPercent: 0.7 });

    expect(result.bins.length).toBe(20);
    expect(result.totalVolume).toBe(1200);
    expect(result.pocPrice).toBeGreaterThan(1.080);
    expect(result.pocPrice).toBeLessThan(1.090);
    expect(result.vahPrice).toBeGreaterThanOrEqual(result.pocPrice);
    expect(result.valPrice).toBeLessThanOrEqual(result.pocPrice);

    const pocBin = result.bins.find((b) => b.isPoc);
    expect(pocBin).toBeDefined();
    expect(pocBin?.widthPercent).toBe(100);
  });
});
