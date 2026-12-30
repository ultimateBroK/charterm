import { describe, expect, it } from "bun:test";
import type { OhlcBar } from "@/lib/forex/analyze";
import {
  buildMilestoneSnapshot,
  findBarIndexForTimestamp,
  fromCompactCandleTuples,
  mergeSnapshotIntoBundle,
  ohlcBarsToTradingCandles,
  parseSnapshotBundle,
  resampleOhlcBars,
  selectPanoramicTimeframe,
  slicePanoramicWindow,
  summarizeSnapshotBundle,
} from "./signal-snapshot";

const M5 = 5 * 60_000;
const HOUR = 60 * 60_000;
const BASE_TS = Date.UTC(2026, 10, 23, 14, 0, 0);

function generateM5Bars(count: number, startTs = BASE_TS, startPrice = 3670): OhlcBar[] {
  const bars: OhlcBar[] = [];
  let price = startPrice;
  for (let i = 0; i < count; i++) {
    const open = price;
    const close = Number((price - 0.35 + (i % 3 === 0 ? 0.5 : -0.2)).toFixed(2));
    const high = Number((Math.max(open, close) + 0.8).toFixed(2));
    const low = Number((Math.min(open, close) - 0.9).toFixed(2));
    bars.push({
      timestamp: startTs + i * M5,
      open,
      high,
      low,
      close,
      volume: 100,
    });
    price = close;
  }
  return bars;
}

describe("signal-snapshot engine", () => {
  it("selects panoramic higher timeframes as hold duration grows", () => {
    // 2h on M5 -> 24 bars <= 48 -> stays M5
    const shortTrade = selectPanoramicTimeframe("m5", BASE_TS, BASE_TS + 2 * HOUR);
    expect(shortTrade.timeframe).toBe("m5");
    expect(shortTrade.autoUpgraded).toBe(false);
    expect(shortTrade.availableTimeframes).toEqual(["m5", "m15", "m30", "h1", "h4"]);

    // 4h40m on M5 (56 bars > 48) -> upgrades to M15
    const medTrade = selectPanoramicTimeframe("m5", BASE_TS, BASE_TS + 4 * HOUR + 40 * 60_000);
    expect(medTrade.timeframe).toBe("m15");
    expect(medTrade.autoUpgraded).toBe(true);
    expect(medTrade.estimatedTradeBars).toBe(19);

    // 18h on M5 -> upgrades to M30
    const longTrade = selectPanoramicTimeframe("m5", BASE_TS, BASE_TS + 18 * HOUR);
    expect(longTrade.timeframe).toBe("m30");
    expect(longTrade.autoUpgraded).toBe(true);

    // 36h on M5 -> upgrades to H1
    const multiDayTrade = selectPanoramicTimeframe("m5", BASE_TS, BASE_TS + 36 * HOUR);
    expect(multiDayTrade.timeframe).toBe("h1");
    expect(multiDayTrade.autoUpgraded).toBe(true);

    // 5 days on M15 -> upgrades to H4
    const swingTrade = selectPanoramicTimeframe("m15", BASE_TS, BASE_TS + 5 * 24 * HOUR);
    expect(swingTrade.timeframe).toBe("h4");
    expect(swingTrade.autoUpgraded).toBe(true);
  });

  it("resamples M5 OHLC bars into exact M15 candles", () => {
    const m5Bars: OhlcBar[] = [
      { timestamp: BASE_TS, open: 100, high: 103, low: 99, close: 102, volume: 10 },
      { timestamp: BASE_TS + M5, open: 102, high: 106, low: 101, close: 104, volume: 20 },
      { timestamp: BASE_TS + 2 * M5, open: 104, high: 105, low: 98, close: 101, volume: 15 },
      { timestamp: BASE_TS + 3 * M5, open: 101, high: 102, low: 97, close: 99, volume: 12 },
    ];
    const m15 = resampleOhlcBars(m5Bars, "m15", "XAUUSD");
    expect(m15).toHaveLength(2);
    expect(m15[0]).toEqual({
      timestamp: BASE_TS,
      open: 100,
      high: 106,
      low: 98,
      close: 101,
      volume: 45,
    });
    expect(m15[1]).toEqual({
      timestamp: BASE_TS + 3 * M5,
      open: 101,
      high: 102,
      low: 97,
      close: 99,
      volume: 12,
    });
  });

  it("maps lower-timeframe event timestamps into the containing higher-timeframe candle bucket", () => {
    const m5Bars = generateM5Bars(90);
    const m15Candles = ohlcBarsToTradingCandles(resampleOhlcBars(m5Bars, "m15", "XAUUSD"));
    // Event at BASE_TS + 10m falls inside the first M15 bucket [BASE_TS, BASE_TS + 15m)
    expect(findBarIndexForTimestamp(m15Candles, BASE_TS + 2 * M5, "m15")).toBe(0);
    // Event at BASE_TS + 20m falls inside the second M15 bucket
    expect(findBarIndexForTimestamp(m15Candles, BASE_TS + 4 * M5, "m15")).toBe(1);
  });

  it("preserves Entry in panoramic window and merges TP1 -> TP2 milestone captures cleanly", () => {
    const m5Bars = generateM5Bars(110); // ~9 hours
    const confirmTs = BASE_TS + 20 * M5;
    const tp1Ts = BASE_TS + 50 * M5;
    const tp2Ts = BASE_TS + 80 * M5; // 5h hold (60 M5 bars -> auto M15)

    // 1. Capture TP1 on M5 (30 bars <= 48)
    const tp1Sel = selectPanoramicTimeframe("m5", confirmTs, tp1Ts);
    expect(tp1Sel.timeframe).toBe("m5");
    const tp1Snap = buildMilestoneSnapshot({
      milestone: "TP1_HIT",
      capturedAt: tp1Ts,
      baseTimeframe: "m5",
      timeframe: tp1Sel.timeframe,
      autoUpgraded: tp1Sel.autoUpgraded,
      anchorStartMs: confirmTs,
      holdStartMs: confirmTs,
      milestonePrice: 3652,
      realizedRr: 2.0,
      candles: ohlcBarsToTradingCandles(m5Bars),
    });
    expect(tp1Snap).not.toBeNull();
    let bundle = mergeSnapshotIntoBundle(null, tp1Snap!);
    expect(bundle.latestMilestone).toBe("TP1_HIT");
    expect(Object.keys(bundle.captures)).toEqual(["TP1_HIT"]);

    // 2. Capture TP2 on M15 (60 M5 bars > 48 -> auto M15)
    const tp2Sel = selectPanoramicTimeframe("m5", confirmTs, tp2Ts);
    expect(tp2Sel.timeframe).toBe("m15");
    expect(tp2Sel.autoUpgraded).toBe(true);
    const m15Candles = ohlcBarsToTradingCandles(resampleOhlcBars(m5Bars, "m15", "XAUUSD"));
    const tp2Snap = buildMilestoneSnapshot({
      milestone: "TP2_HIT",
      capturedAt: tp2Ts,
      baseTimeframe: "m5",
      timeframe: tp2Sel.timeframe,
      autoUpgraded: tp2Sel.autoUpgraded,
      anchorStartMs: confirmTs,
      holdStartMs: confirmTs,
      milestonePrice: 3642,
      realizedRr: 2.5,
      candles: m15Candles,
    });
    expect(tp2Snap).not.toBeNull();

    // Ensure Entry timestamp is fully inside the TP2 panoramic capture (never cropped!)
    const unpackedTp2 = fromCompactCandleTuples(tp2Snap!.bars);
    expect(unpackedTp2[0]!.time * 1000).toBeLessThanOrEqual(confirmTs);
    expect(unpackedTp2[unpackedTp2.length - 1]!.time * 1000).toBeGreaterThanOrEqual(tp2Ts - 15 * 60_000);

    bundle = mergeSnapshotIntoBundle(bundle, tp2Snap!);
    expect(bundle.latestMilestone).toBe("TP2_HIT");
    expect(bundle.captures.TP1_HIT).toBeDefined();
    expect(bundle.captures.TP2_HIT).toBeDefined();

    // Round-trip JSON parse & summary
    const raw = JSON.stringify(bundle);
    const parsed = parseSnapshotBundle(raw);
    expect(parsed?.latestMilestone).toBe("TP2_HIT");
    const summary = summarizeSnapshotBundle(raw);
    expect(summary).toMatchObject({
      latestMilestone: "TP2_HIT",
      capturedMilestones: ["TP1_HIT", "TP2_HIT"],
      timeframe: "m15",
      baseTimeframe: "m5",
      autoUpgraded: true,
    });
  });

  it("flags truncatedStart when manual timeframe forces more bars than maxBars", () => {
    const m5Bars = generateM5Bars(120);
    const candles = ohlcBarsToTradingCandles(m5Bars);
    const sliced = slicePanoramicWindow(candles, BASE_TS + 5 * M5, BASE_TS + 100 * M5, {
      isFrozenEnd: true,
      timeframe: "m5",
      maxBars: 60,
    });
    expect(sliced.truncatedStart).toBe(true);
    expect(sliced.candles).toHaveLength(60);
  });
});

it("uses each source's H4 grid and retains snapshot zero-volume semantics", () => {
  const bars = [{ timestamp: Date.UTC(2026, 10, 16, 13, 30), open: 2650, high: 2653, low: 2649, close: 2651 }];
  const gate = resampleOhlcBars(bars, "h4", "XAUUSD", "gate");
  const propr = resampleOhlcBars(bars, "h4", "XAUUSD", "propr");
  expect(gate[0]!.timestamp).toBe(Date.UTC(2026, 10, 16, 10));
  expect(propr[0]!.timestamp).toBe(Date.UTC(2026, 10, 16, 12));
  expect(gate[0]!.volume).toBe(0);
});
