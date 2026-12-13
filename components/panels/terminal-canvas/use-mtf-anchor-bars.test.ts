import { describe, expect, it } from "bun:test";
import { syncAnchorWithLiveBar } from "./use-mtf-anchor-bars";

describe("syncAnchorWithLiveBar", () => {
  const m1Bars = [
    { time: 1_760_000_040, open: 3500, high: 3502, low: 3499, close: 3501 },
    { time: 1_760_000_100, open: 3501, high: 3503, low: 3500, close: 3502 },
  ];

  it("patches lower-TF anchor bars when viewing an HTF chart (e.g. D1 or H1)", () => {
    // Active D1 candle opened earlier than the M1 tail bar, but lies in the same D1 bucket
    const d1Latest = {
      time: 1_759_968_000, // 00:00 UTC of that day
      open: 3490,
      high: 3510,
      low: 3485,
      close: 3508.5,
    };

    const synced = syncAnchorWithLiveBar(m1Bars, d1Latest, 60, 86400);
    expect(synced).toBeDefined();
    expect(synced!.length).toBe(2);
    expect(synced![1]!.close).toBe(3508.5);
    expect(synced![1]!.high).toBe(3508.5);
    expect(synced![1]!.low).toBe(3500);
  });

  it("skips truly stale live bars that precede the anchor outside the active HTF bucket", () => {
    const stalePrevDay = {
      time: 1_759_881_600, // previous day 00:00 UTC
      open: 3450,
      high: 3460,
      low: 3440,
      close: 3455,
    };

    const synced = syncAnchorWithLiveBar(m1Bars, stalePrevDay, 60, 86400);
    expect(synced).toBe(m1Bars);
  });

  it("appends a new forming bucket when live time advances cleanly beyond tail bucket", () => {
    const nextMin = {
      time: 1_760_000_160,
      open: 3502,
      high: 3506,
      low: 3501,
      close: 3505,
    };

    const synced = syncAnchorWithLiveBar(m1Bars, nextMin, 60, 60);
    expect(synced).toBeDefined();
    expect(synced!.length).toBe(3);
    expect(synced![2]!.time).toBe(1_760_000_160);
    expect(synced![2]!.close).toBe(3505);
  });
});
