import { describe, expect, test } from "bun:test";
import { buildTradingVoicePhrase } from "@/lib/audio/sound-packs";
import { buildTradeToastSpec } from "@/components/mt5/trading-sound-monitor";
import type { Order, Snapshot } from "./demo";
import {
  buildDemoTradeEventDetails,
  detectDemoSnapshotTradeEvents,
} from "./trade-sound-events";

function makeSnapshot(accountPartial: Partial<Snapshot["account"]> = {}): Snapshot {
  return {
    account: {
      revision: 1,
      initial: 1_000_000,
      leverage: 100,
      next: 1,
      pending: [],
      positions: [],
      history: [],
      ...accountPartial,
    },
    spec: {
      symbol: "XAUUSD",
      digits: 2,
      contract: 100,
      currency: "USD",
      fx: 100_000_000,
      minimumFee: 0,
      percentage: false,
      fee: 0,
      long: 0,
      short: 0,
      triple: 3,
      offset: 2,
      min: 1,
      max: 1000,
      step: 1,
      distance: 10,
      leverage: 100,
      leverages: [50, 100],
      hedge: 0,
      fetched: 1_700_000_000_000,
    },
    quote: {
      symbol: "XAUUSD",
      bid: 265000,
      ask: 265020,
      at: 1_700_000_000_000,
      mode: "4",
      open: true,
    },
    live: true,
    now: 1_700_000_000_000,
    totals: null,
  };
}

function makeOrder(partial: Partial<Order> = {}): Order {
  return {
    id: 1,
    symbol: "XAUUSD",
    digits: 2,
    side: "buy",
    size: 10,
    stop: false,
    limit: 264000,
    sl: null,
    tp: null,
    placed: 1_700_000_000_000,
    ...partial,
  };
}

function makePosition(partial: Partial<Snapshot["account"]["positions"][number]> = {}) {
  return {
    ...makeOrder({ limit: null }),
    entry: 265020,
    opened: 1_700_000_000_000,
    fee: 50,
    swap: 0,
    ...partial,
  };
}

describe("detectDemoSnapshotTradeEvents", () => {
  test("ignores initial snapshot, unchanged revision, and account resets", () => {
    const pos = makePosition({ id: 1 });
    const s1 = makeSnapshot({ revision: 2, next: 2, positions: [pos] });
    expect(detectDemoSnapshotTradeEvents(null, s1, 1000)).toEqual([]);
    expect(detectDemoSnapshotTradeEvents(s1, s1, 1000)).toEqual([]);

    const resetSnap = makeSnapshot({ revision: 3, next: 1, positions: [], pending: [], history: [] });
    expect(detectDemoSnapshotTradeEvents(s1, resetSnap, 1000)).toEqual([]);

    const sWithHist = makeSnapshot({
      revision: 3,
      next: 2,
      history: [{ ...pos, exit: 265500, closed: 1_700_000_010_000, reason: "manual", gross: 4800 }],
    });
    const resetAfterHist = makeSnapshot({ revision: 4, next: 2, history: [] });
    expect(detectDemoSnapshotTradeEvents(sWithHist, resetAfterHist, 1000)).toEqual([]);
  });

  test("emits market order_open, pending placed, pending filled, and pending cancelled", () => {
    const empty = makeSnapshot({ revision: 1, next: 1 });
    const withMarket = makeSnapshot({
      revision: 2,
      next: 2,
      positions: [makePosition({ id: 1, sl: 264000, tp: 267000 })],
    });
    const marketEvents = detectDemoSnapshotTradeEvents(empty, withMarket, 1000);
    expect(marketEvents).toHaveLength(1);
    expect(marketEvents[0]).toMatchObject({
      kind: "order_open",
      venue: "demo",
      ticket: 1,
      symbol: "XAUUSD",
      direction: "BUY",
      volume: 0.1,
      volumeLabel: "0.10 lot",
      price: 2650.2,
      sl: 2640,
      tp: 2670,
      orderType: "market",
      orderStatus: "filled",
    });

    const withPending = makeSnapshot({
      revision: 3,
      next: 3,
      positions: withMarket.account.positions,
      pending: [makeOrder({ id: 2, stop: true, side: "sell", limit: 263000 })],
    });
    const placedEvents = detectDemoSnapshotTradeEvents(withMarket, withPending, 2000);
    expect(placedEvents).toHaveLength(1);
    expect(placedEvents[0]).toMatchObject({
      kind: "order_open",
      venue: "demo",
      ticket: 2,
      direction: "SELL",
      price: 2630,
      orderType: "stop_market",
      orderStatus: "open",
    });

    const triggered = makeSnapshot({
      revision: 4,
      next: 3,
      positions: [
        ...withMarket.account.positions,
        makePosition({ id: 2, side: "sell", stop: true, entry: 262990 }),
      ],
      pending: [],
    });
    const filledEvents = detectDemoSnapshotTradeEvents(withPending, triggered, 3000);
    expect(filledEvents).toHaveLength(1);
    expect(filledEvents[0]).toMatchObject({
      kind: "order_open",
      venue: "demo",
      ticket: 2,
      orderType: "stop_market",
      orderStatus: "filled",
      price: 2629.9,
    });

    const cancelled = makeSnapshot({
      revision: 4,
      next: 3,
      positions: withMarket.account.positions,
      pending: [],
    });
    const cancelEvents = detectDemoSnapshotTradeEvents(withPending, cancelled, 3000);
    expect(cancelEvents).toHaveLength(1);
    expect(cancelEvents[0]).toMatchObject({
      kind: "sl_tp_modify",
      venue: "demo",
      ticket: 2,
      orderType: "stop_market",
      orderStatus: "cancelled",
    });
  });

  test("classifies TP, SL, liquidation, and manual closes using net PnL (gross + swap - fee)", () => {
    const pos = makePosition({ id: 10, fee: 100, swap: -50 });
    const open = makeSnapshot({ revision: 1, next: 11, positions: [pos] });

    const closeWith = (reason: string, gross: number, exit: number) =>
      detectDemoSnapshotTradeEvents(
        open,
        makeSnapshot({
          revision: 2,
          next: 11,
          positions: [],
          history: [{ ...pos, exit, closed: 1_700_000_050_000, reason, gross }],
        }),
        5000,
      )[0];

    expect(closeWith("TP", 5000, 267000)).toMatchObject({
      kind: "tp_hit",
      venue: "demo",
      profit: 48.5,
      price: 2670,
    });
    expect(closeWith("SL", -2000, 264000)).toMatchObject({
      kind: "sl_hit",
      venue: "demo",
      profit: -21.5,
    });
    expect(closeWith("liquidation", -9000, 260000)).toMatchObject({
      kind: "sl_hit",
      venue: "demo",
      actionLabel: { en: "Account Liquidated", vi: "Thanh lý vị thế" },
    });
    expect(closeWith("manual", 1000, 265500)?.kind).toBe("manual_close_profit");
    expect(closeWith("manual", -500, 264800)?.kind).toBe("manual_close_loss");
    expect(closeWith("manual", 150, 265020)).toMatchObject({
      kind: "manual_close_be",
      profit: 0,
    });
  });

  test("emits sl_tp_modify for position SL/TP updates, clears, and pending edits", () => {
    const pos = makePosition({ id: 1, sl: 264000, tp: 267000 });
    const ord = makeOrder({ id: 2, limit: 263500, sl: null, tp: null });
    const s1 = makeSnapshot({ revision: 1, next: 3, positions: [pos], pending: [ord] });
    const s2 = makeSnapshot({
      revision: 2,
      next: 3,
      positions: [{ ...pos, sl: null, tp: null }],
      pending: [{ ...ord, limit: 263200 }],
    });

    const events = detectDemoSnapshotTradeEvents(s1, s2, 4000);
    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({
      kind: "sl_tp_modify",
      ticket: 1,
      slChanged: true,
      tpChanged: true,
      actionLabel: { en: "TP/SL Cleared", vi: "Đã xoá TP/SL" },
    });
    expect(events[1]).toMatchObject({
      kind: "sl_tp_modify",
      ticket: 2,
      orderType: "limit",
      price: 2632,
      actionLabel: { en: "Limit Order Updated", vi: "Đã sửa lệnh Limit" },
    });
  });

  test("renders DEMO venue badge in buildTradeToastSpec", () => {
    const [evt] = detectDemoSnapshotTradeEvents(
      makeSnapshot({ revision: 1, next: 1 }),
      makeSnapshot({ revision: 2, next: 2, positions: [makePosition({ id: 7 })] }),
      1000,
    );
    const spec = buildTradeToastSpec({ ...evt, seq: -1 }, true);
    expect(spec.venueLabel).toBe("DEMO");
    expect(spec.directionLabel).toBe("BUY");
    expect(spec.sizeText).toBe("0.10 lot");
    expect(spec.orderTypeBadge).toBe("MARKET");
  });

  test("emits partial_close when open position size decreases", () => {
    const s1 = makeSnapshot({
      revision: 1,
      next: 2,
      positions: [makePosition({ id: 5, size: 10, fee: 100 })],
    });
    const s2 = makeSnapshot({
      revision: 2,
      next: 2,
      positions: [makePosition({ id: 5, size: 7, fee: 70 })],
      history: [
        {
          ...makePosition({ id: 5, size: 3, fee: 30 }),
          exit: 266000,
          closed: 1_700_000_050_000,
          reason: "partial",
          gross: 2940,
        },
      ],
    });
    const events = detectDemoSnapshotTradeEvents(s1, s2, 5000);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      kind: "partial_close",
      venue: "demo",
      ticket: 5,
      volume: 0.03,
      volumeLabel: "0.03 lot",
      profit: 29.1,
    });
  });

  test("batches multiple demo closes into a single chime and voice summary", () => {
    const pos = [1, 2, 3, 4, 5].map((id) =>
      makePosition({ id, symbol: "XAUUSD", fee: 0, swap: 0 }),
    );
    const open = makeSnapshot({ revision: 1, next: 6, positions: pos });
    const closed = makeSnapshot({
      revision: 2,
      next: 6,
      positions: [],
      history: [
        { ...pos[0], exit: 265500, closed: 1_700_000_050_000, reason: "manual", gross: 5000 },
        { ...pos[1], exit: 265400, closed: 1_700_000_050_000, reason: "manual", gross: 4000 },
        { ...pos[2], exit: 264800, closed: 1_700_000_050_000, reason: "manual", gross: -2000 },
        { ...pos[3], exit: 265300, closed: 1_700_000_050_000, reason: "manual", gross: 3000 },
        { ...pos[4], exit: 265200, closed: 1_700_000_050_000, reason: "manual", gross: 2000 },
      ],
    });

    const events = detectDemoSnapshotTradeEvents(open, closed, 5000);
    expect(events).toHaveLength(5);

    const details = buildDemoTradeEventDetails(events, 2, true);
    expect(details).toHaveLength(5);

    const audible = details.filter((d) => !d.suppressSound);
    expect(audible).toHaveLength(1);
    expect(audible[0].soundEvent).toMatchObject({
      kind: "manual_close_profit",
      symbol: "XAUUSD",
      profit: 120,
      batchCount: 5,
      price: 0,
    });
    expect(details.slice(1).every((d) => d.suppressSound === true)).toBe(true);

    const phraseVi = buildTradingVoicePhrase(audible[0].soundEvent!.kind, {
      voiceLang: "vi",
      symbol: audible[0].soundEvent!.symbol,
      profit: audible[0].soundEvent!.profit,
      batchCount: audible[0].soundEvent!.batchCount,
    });
    expect(phraseVi).toBe("Đã đóng 5 lệnh, Vàng, lãi 120 đô");

    const phraseEn = buildTradingVoicePhrase(audible[0].soundEvent!.kind, {
      voiceLang: "en",
      symbol: audible[0].soundEvent!.symbol,
      profit: audible[0].soundEvent!.profit,
      batchCount: audible[0].soundEvent!.batchCount,
    });
    expect(phraseEn).toBe("Closed 5 positions, Gold, plus 120 dollars");
  });

  test("uses TP/SL summary phrasing when all closed demo positions share TP or SL and clears symbol when mixed", () => {
    const pos = [
      makePosition({ id: 1, symbol: "XAUUSD", fee: 0, swap: 0 }),
      makePosition({ id: 2, symbol: "EURUSD", digits: 5, fee: 0, swap: 0 }),
    ];
    const open = makeSnapshot({ revision: 10, next: 3, positions: pos });
    const allSl = makeSnapshot({
      revision: 11,
      next: 3,
      positions: [],
      history: [
        { ...pos[0], exit: 264000, closed: 1_700_000_050_000, reason: "SL", gross: -3000 },
        { ...pos[1], exit: 108000, closed: 1_700_000_050_000, reason: "SL", gross: -1500 },
      ],
    });
    const details = buildDemoTradeEventDetails(
      detectDemoSnapshotTradeEvents(open, allSl, 5000),
      11,
      false,
    );
    const audible = details.filter((d) => !d.suppressSound);
    expect(audible).toHaveLength(1);
    expect(audible[0].soundEvent).toMatchObject({
      kind: "sl_hit",
      symbol: "",
      profit: -45,
      batchCount: 2,
    });
    expect(
      buildTradingVoicePhrase("sl_hit", {
        voiceLang: "vi",
        symbol: "",
        profit: -45,
        batchCount: 2,
      }),
    ).toBe("Đã cắt lỗ 2 lệnh, lỗ 45 đô");
  });
});
