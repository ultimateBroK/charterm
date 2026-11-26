import { describe, expect, it, beforeEach } from "bun:test";
import type { Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";
import {
  classifyMt5CloseReason,
  detectMt5TradeEvents,
  getLatestMt5TradeEventSeq,
  getMt5TradeEventBusBootId,
  getMt5TradeEventsSince,
  publishMt5TradeEvents,
  resetMt5TradeEventBusForTest,
  subscribeMt5TradeEvents,
  type Mt5TradeEvent,
  type PendingClosedPosition,
} from "./trade-events";

function pos(overrides: Partial<Mt5Position> = {}): Mt5Position {
  return {
    ticket: 1001,
    symbol: "XAUUSD",
    type: "BUY",
    volume: 0.2,
    openPrice: 2650.0,
    currentPrice: 2655.0,
    sl: 2640.0,
    tp: 2670.0,
    profit: 100,
    swap: 0,
    commission: 0,
    openTime: "2026.11.24 10:00:00",
    ...overrides,
  };
}

function hist(overrides: Partial<Mt5HistoryTrade> = {}): Mt5HistoryTrade {
  return {
    ticket: 1001,
    symbol: "XAUUSD",
    type: "BUY",
    volume: 0.2,
    openPrice: 2650.0,
    closePrice: 2670.0,
    sl: 2640.0,
    tp: 2670.0,
    profit: 400,
    swap: 0,
    commission: 0,
    openTime: "2026.11.24 10:00:00",
    closeTime: "2026.11.24 10:45:00",
    ...overrides,
  };
}

describe("MT5 Trade Event Detection & Classification", () => {
  beforeEach(() => {
    resetMt5TradeEventBusForTest();
  });

  it("never emits events on initial null snapshot", () => {
    expect(detectMt5TradeEvents(null, [pos()], [])).toEqual([]);
  });

  it("detects newly opened orders", () => {
    const events = detectMt5TradeEvents([], [pos({ ticket: 2001, type: "SELL" })], [], { now: 1234 });
    expect(events).toEqual([
      {
        kind: "order_open",
        ticket: 2001,
        symbol: "XAUUSD",
        direction: "SELL",
        volume: 0.2,
        price: 2650,
        sl: 2640,
        tp: 2670,
        timestamp: 1234,
      },
    ]);
  });

  it("classifies TP hit via comment or closePrice fallback (even when history sl/tp are 0)", () => {
    const byComment = detectMt5TradeEvents(
      [pos({ ticket: 1001 })],
      [],
      [hist({ ticket: 1001, comment: "[tp 2670.00]", sl: 0, tp: 0, closePrice: 2669.5, profit: 390 })],
    );
    expect(byComment.map((e) => e.kind)).toEqual(["tp_hit"]);

    const byPrice = detectMt5TradeEvents(
      [pos({ ticket: 1002, tp: 2670 })],
      [],
      [hist({ ticket: 1002, comment: "", sl: 0, tp: 0, closePrice: 2670.05, profit: 401 })],
    );
    expect(byPrice.map((e) => e.kind)).toEqual(["tp_hit"]);
  });

  it("classifies SL hit via [sl]/[so] comment or closePrice breach", () => {
    const byComment = detectMt5TradeEvents(
      [pos({ ticket: 1003 })],
      [],
      [hist({ ticket: 1003, comment: "[sl 2640.00]", closePrice: 2640.0, profit: -200 })],
    );
    expect(byComment.map((e) => e.kind)).toEqual(["sl_hit"]);

    const byStopOut = classifyMt5CloseReason(
      hist({ comment: "so: 49.8%/120.0/241.0", profit: -150, closePrice: 2642 }),
    );
    expect(byStopOut.reason).toBe("MANUAL");

    const byStopOutTag = classifyMt5CloseReason(
      hist({ comment: "[so]", profit: -150, closePrice: 2642 }),
    );
    expect(byStopOutTag.reason).toBe("SL");

    const byPrice = detectMt5TradeEvents(
      [pos({ ticket: 1004, type: "SELL", openPrice: 2650, sl: 2660, tp: 2630 })],
      [],
      [hist({ ticket: 1004, type: "SELL", openPrice: 2650, closePrice: 2660.1, sl: 0, tp: 0, profit: -202 })],
    );
    expect(byPrice.map((e) => e.kind)).toEqual(["sl_hit"]);
  });

  it("classifies manual closes into profit, loss, and breakeven", () => {
    const win = detectMt5TradeEvents(
      [pos({ ticket: 1010, tp: 2670, sl: 2640 })],
      [],
      [hist({ ticket: 1010, closePrice: 2660, profit: 180, commission: -2 })],
    );
    expect(win.map((e) => e.kind)).toEqual(["manual_close_profit"]);
    expect(win[0]?.profit).toBe(178);

    const loss = detectMt5TradeEvents(
      [pos({ ticket: 1011, tp: 2670, sl: 2640 })],
      [],
      [hist({ ticket: 1011, closePrice: 2645, profit: -100 })],
    );
    expect(loss.map((e) => e.kind)).toEqual(["manual_close_loss"]);

    const be = detectMt5TradeEvents(
      [pos({ ticket: 1012, tp: 2670, sl: 2640 })],
      [],
      [hist({ ticket: 1012, closePrice: 2650.0, profit: 2.0, commission: -2.0 })],
    );
    expect(be.map((e) => e.kind)).toEqual(["manual_close_be"]);
  });

  it("skips unconfirmed closes (API glitch or entry-IN deal)", () => {
    const missingHist = detectMt5TradeEvents([pos({ ticket: 1020 })], [], []);
    expect(missingHist).toEqual([]);

    const entryIn = detectMt5TradeEvents(
      [pos({ ticket: 1021 })],
      [],
      [hist({ ticket: 1021, openTime: "2026.11.24 10:00:00", closeTime: "2026.11.24 10:00:00" })],
    );
    expect(entryIn).toEqual([]);
  });

  it("detects partial close and SL/TP modifications on open tickets", () => {
    const prev = [pos({ ticket: 1030, volume: 0.4, sl: 2640, tp: 2670 })];
    const next = [pos({ ticket: 1030, volume: 0.2, sl: 2650, tp: 2670 })];
    const events = detectMt5TradeEvents(prev, next, []);
    expect(events.map((e) => e.kind)).toEqual(["partial_close", "sl_tp_modify"]);
    expect(events[0]?.volume).toBe(0.2);
    expect(events[1]?.sl).toBe(2650);
  });

  it("deduplicates already-seen closed tickets", () => {
    const seen = new Set<number>();
    const first = detectMt5TradeEvents([pos({ ticket: 1040 })], [], [hist({ ticket: 1040 })], {
      seenClosedTickets: seen,
    });
    const second = detectMt5TradeEvents([pos({ ticket: 1040 })], [], [hist({ ticket: 1040 })], {
      seenClosedTickets: seen,
    });
    expect(first).toHaveLength(1);
    expect(second).toHaveLength(0);
  });

  it("publishes monotonic sequences to subscribers and supports sinceSeq replay", () => {
    const received: Mt5TradeEvent[] = [];
    const unsub = subscribeMt5TradeEvents((e) => received.push(e));

    const published = publishMt5TradeEvents([
      {
        kind: "order_open",
        ticket: 1,
        symbol: "EURUSD",
        direction: "BUY",
        volume: 0.1,
        price: 1.085,
        timestamp: 1000,
      },
      {
        kind: "tp_hit",
        ticket: 1,
        symbol: "EURUSD",
        direction: "BUY",
        volume: 0.1,
        price: 1.09,
        profit: 50,
        timestamp: 2000,
      },
    ]);

    unsub();

    expect(published.map((e) => e.seq)).toEqual([1, 2]);
    expect(received.map((e) => e.kind)).toEqual(["order_open", "tp_hit"]);
    expect(getLatestMt5TradeEventSeq()).toBe(2);
    expect(getMt5TradeEventsSince(1).map((e) => e.seq)).toEqual([2]);
  });

  it("recovers delayed close history via pendingClosedPositions and cancels transient reappearances", () => {
    const pending = new Map<number, PendingClosedPosition>();
    const seen = new Set<number>();

    // Tick 1: position disappears before history is returned by MT5 MCP
    const tick1 = detectMt5TradeEvents([pos({ ticket: 3001, tp: 2670 })], [], [], {
      seenClosedTickets: seen,
      pendingClosedPositions: pending,
      now: 1000,
    });
    expect(tick1).toEqual([]);
    expect(pending.has(3001)).toBe(true);

    // Tick 2: history arrives one poll later -> emits tp_hit
    const tick2 = detectMt5TradeEvents([], [], [hist({ ticket: 3001, closePrice: 2670.0, profit: 400 })], {
      seenClosedTickets: seen,
      pendingClosedPositions: pending,
      now: 1600,
    });
    expect(tick2.map((e) => e.kind)).toEqual(["tp_hit"]);
    expect(pending.has(3001)).toBe(false);

    // Transient glitch: position disappears on tick 3 then reappears on tick 4 -> pending entry cleared
    detectMt5TradeEvents([pos({ ticket: 3002 })], [], [], {
      seenClosedTickets: seen,
      pendingClosedPositions: pending,
      now: 2000,
    });
    expect(pending.has(3002)).toBe(true);
    const tick4 = detectMt5TradeEvents([], [pos({ ticket: 3002 })], [], {
      seenClosedTickets: seen,
      pendingClosedPositions: pending,
      now: 2500,
    });
    expect(tick4).toEqual([]);
    expect(pending.has(3002)).toBe(false);
  });

  it("rotates event bus bootId on reset so clients detect server restarts", () => {
    const boot1 = getMt5TradeEventBusBootId();
    expect(typeof boot1).toBe("string");
    expect(boot1.length).toBeGreaterThan(4);
    resetMt5TradeEventBusForTest();
    const boot2 = getMt5TradeEventBusBootId();
    expect(boot2).not.toBe(boot1);
  });
});
