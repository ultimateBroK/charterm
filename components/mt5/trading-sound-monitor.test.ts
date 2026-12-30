import { describe, expect, it } from "bun:test";
import { buildTradeToastSpec, resolveTradeToastMotion } from "./trading-sound-monitor";
import type { Mt5TradeEvent } from "@/lib/mt5/trade-events";

function makeEvent(overrides: Partial<Mt5TradeEvent>): Mt5TradeEvent {
  return {
    seq: 1,
    kind: "order_open",
    ticket: 1001,
    symbol: "XAUUSD",
    direction: "BUY",
    volume: 0.1,
    price: 3000,
    timestamp: Date.now(),
    ...overrides,
  };
}

describe("resolveTradeToastMotion", () => {
  it("maps filled buy/sell entries to open-long and open-short", () => {
    const buyEvt = makeEvent({ kind: "order_open", direction: "BUY", orderStatus: "filled" });
    expect(resolveTradeToastMotion(buyEvt, buildTradeToastSpec(buyEvt, true))).toBe("open-long");

    const sellEvt = makeEvent({ kind: "order_open", direction: "SELL", orderStatus: "filled" });
    expect(resolveTradeToastMotion(sellEvt, buildTradeToastSpec(sellEvt, true))).toBe("open-short");
  });

  it("maps profit and TP closes to close-profit", () => {
    const tpEvt = makeEvent({ kind: "tp_hit", profit: 120 });
    expect(resolveTradeToastMotion(tpEvt, buildTradeToastSpec(tpEvt, true))).toBe("close-profit");

    const winEvt = makeEvent({ kind: "manual_close_profit", profit: 25.5 });
    expect(resolveTradeToastMotion(winEvt, buildTradeToastSpec(winEvt, true))).toBe("close-profit");
  });

  it("maps loss and SL closes to close-loss", () => {
    const slEvt = makeEvent({ kind: "sl_hit", profit: -85 });
    expect(resolveTradeToastMotion(slEvt, buildTradeToastSpec(slEvt, true))).toBe("close-loss");

    const lossEvt = makeEvent({ kind: "manual_close_loss", profit: -12.4 });
    expect(resolveTradeToastMotion(lossEvt, buildTradeToastSpec(lossEvt, true))).toBe("close-loss");
  });

  it("maps breakeven and cancelled orders to close-cancel", () => {
    const beEvt = makeEvent({ kind: "manual_close_be", profit: 0 });
    expect(resolveTradeToastMotion(beEvt, buildTradeToastSpec(beEvt, true))).toBe("close-cancel");

    const cancelEvt = makeEvent({ kind: "order_open", orderStatus: "cancelled" });
    expect(resolveTradeToastMotion(cancelEvt, buildTradeToastSpec(cancelEvt, true))).toBe("close-cancel");
  });

  it("maps pending placement and SL/TP modifications to pending", () => {
    const pendingEvt = makeEvent({ kind: "order_open", orderStatus: "open", orderType: "limit" });
    expect(resolveTradeToastMotion(pendingEvt, buildTradeToastSpec(pendingEvt, true))).toBe("pending");

    const modEvt = makeEvent({ kind: "sl_tp_modify", slChanged: true, sl: 2990 });
    expect(resolveTradeToastMotion(modEvt, buildTradeToastSpec(modEvt, true))).toBe("pending");
  });

  it("maps partial closes according to realized profit sign", () => {
    const posPartial = makeEvent({ kind: "partial_close", profit: 42 });
    expect(resolveTradeToastMotion(posPartial, buildTradeToastSpec(posPartial, true))).toBe("close-profit");

    const negPartial = makeEvent({ kind: "partial_close", profit: -18 });
    expect(resolveTradeToastMotion(negPartial, buildTradeToastSpec(negPartial, true))).toBe("close-loss");
  });
});
