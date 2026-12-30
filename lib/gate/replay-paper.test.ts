import { describe, expect, test } from "bun:test";
import {
  advanceReplayBar,
  closeReplayPosition,
  createReplayState,
  modifyReplaySlTp,
  placeReplayOrder,
  replayMetrics,
} from "./replay-paper";

describe("replay-paper ledger", () => {
  test("opens and closes market position with exact floating and realized PnL", () => {
    let s = createReplayState(10_000, 100);
    s = placeReplayOrder(s, {
      symbol: "XAUUSD",
      side: "buy",
      kind: "market",
      lots: 0.1,
      price: 2650,
      time: 100,
    });
    expect(s.positions).toHaveLength(1);
    expect(replayMetrics(s, 2660).floating).toBe(100);
    expect(replayMetrics(s, 2660).equity).toBe(10_100);

    s = closeReplayPosition(s, 1, 2660, 200, "manual");
    expect(s.positions).toHaveLength(0);
    expect(s.history[0]).toMatchObject({ reason: "manual", pnlUsd: 100 });
    expect(replayMetrics(s, 2660).balance).toBe(10_100);
  });

  test("activates limit/stop pending orders strictly on matching cursor bar", () => {
    let s = createReplayState(10_000, 100);
    s = placeReplayOrder(s, {
      symbol: "XAUUSD",
      side: "buy",
      kind: "limit",
      lots: 0.1,
      price: 2640,
      sl: 2630,
      tp: 2660,
      time: 100,
    });
    // Bar stays above limit price -> does not fill
    s = advanceReplayBar(s, { time: 200, open: 2650, high: 2655, low: 2642, close: 2645 });
    expect(s.pending).toHaveLength(1);
    expect(s.positions).toHaveLength(0);

    // Bar dips to 2639 -> limit fills at 2640
    s = advanceReplayBar(s, { time: 300, open: 2645, high: 2648, low: 2639, close: 2644 });
    expect(s.pending).toHaveLength(0);
    expect(s.positions).toHaveLength(1);
    expect(s.positions[0].entry).toBe(2640);
  });

  test("uses conservative SL-before-TP tie-break when both hit on the same bar", () => {
    let s = createReplayState(10_000, 100);
    s = placeReplayOrder(s, {
      symbol: "XAUUSD",
      side: "buy",
      kind: "market",
      lots: 0.1,
      price: 2650,
      sl: 2640,
      tp: 2670,
      time: 100,
    });
    s = advanceReplayBar(s, { time: 200, open: 2650, high: 2680, low: 2635, close: 2660 });
    expect(s.positions).toHaveLength(0);
    expect(s.history[0]).toMatchObject({ reason: "SL", exit: 2640, pnlUsd: -100 });
  });

  test("ignores duplicate or backward bars to prevent lookahead/double-close", () => {
    let s = createReplayState(10_000, 100);
    s = placeReplayOrder(s, {
      symbol: "XAUUSD",
      side: "sell",
      kind: "market",
      lots: 0.1,
      price: 2650,
      tp: 2640,
      time: 100,
    });
    s = modifyReplaySlTp(s, 1, 2660, 2640);
    const bar = { time: 200, open: 2650, high: 2652, low: 2638, close: 2641 };
    const afterFirst = advanceReplayBar(s, bar);
    expect(afterFirst.history).toHaveLength(1);
    expect(afterFirst.history[0]).toMatchObject({ reason: "TP", pnlUsd: 100 });

    const afterDup = advanceReplayBar(afterFirst, bar);
    expect(afterDup).toBe(afterFirst);
    const afterBack = advanceReplayBar(afterFirst, { ...bar, time: 150 });
    expect(afterBack).toBe(afterFirst);
  });

  test("rejects inverted SL/TP levels and converts non-USD quote PnL via fx", () => {
    let s = createReplayState(10_000, 100_000, 0.0065);
    // Inverted SL above Buy entry must be rejected
    const badSl = placeReplayOrder(s, {
      symbol: "USDJPY",
      side: "buy",
      kind: "market",
      lots: 1,
      price: 150,
      sl: 155,
      time: 100,
    });
    expect(badSl.positions).toHaveLength(0);

    // Inverted TP above Sell entry must be rejected
    const badTp = placeReplayOrder(s, {
      symbol: "USDJPY",
      side: "sell",
      kind: "market",
      lots: 1,
      price: 150,
      tp: 151,
      time: 100,
    });
    expect(badTp.positions).toHaveLength(0);

    // Valid USDJPY Buy: +1.00 JPY * 100,000 * 0.0065 = $650.00
    s = placeReplayOrder(s, {
      symbol: "USDJPY",
      side: "buy",
      kind: "market",
      lots: 1,
      price: 150,
      sl: 149,
      tp: 152,
      time: 100,
    });
    expect(s.positions).toHaveLength(1);
    expect(replayMetrics(s, 151).floating).toBe(650);
    s = closeReplayPosition(s, 1, 151, 200, "manual");
    expect(s.history[0]?.pnlUsd).toBe(650);
  });
});
