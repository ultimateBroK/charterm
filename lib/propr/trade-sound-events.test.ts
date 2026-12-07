import { describe, expect, test } from "bun:test";
import { createElement, Fragment } from "react";
import { renderToString } from "react-dom/server";
import {
  buildTradeToastSpec,
  TradeToastDescription,
  TradeToastHeader,
  TradeToastPnlBadge,
} from "@/components/mt5/trading-sound-monitor";
import {
  mapProprMutationToTradeEvent,
  mapProprWsEventToTradeEvent,
} from "./trade-sound-events";
import type { ProprOrder } from "./types";

function makeOrder(partial: Partial<ProprOrder> = {}): ProprOrder {
  return {
    orderId: "urn:prp-order:1",
    intentId: "01TEST",
    accountId: "urn:prp-account:acc1",
    positionId: "urn:prp-position:pos1",
    exchange: "hyperliquid",
    productType: "perp",
    asset: "xyz:GOLD",
    base: "GOLD",
    quote: "USDC",
    type: "market",
    side: "buy",
    positionSide: "long",
    timeInForce: "IOC",
    status: "filled",
    quantity: "1",
    averageFillPrice: "3758.3",
    reduceOnly: false,
    closePosition: false,
    cumulativeQuantity: "1",
    cumulativeQuote: "3758.3",
    createdAt: "2026-12-07T00:00:00Z",
    updatedAt: "2026-12-07T00:00:00Z",
    ...partial,
  };
}

describe("Propr Trade Sound Event Mappers", () => {
  test("maps new order with attached TP/SL legs to order_open", () => {
    const mapped = mapProprMutationToTradeEvent(
      {
        kind: "orders_created",
        accountId: "urn:prp-account:acc1",
        symbol: "XAUUSD",
        createdOrders: [
          makeOrder({ orderId: "urn:prp-order:entry1" }),
          makeOrder({
            orderId: "urn:prp-order:tp1",
            type: "take_profit_market",
            triggerPrice: "3810",
            reduceOnly: true,
          }),
          makeOrder({
            orderId: "urn:prp-order:sl1",
            type: "stop_market",
            triggerPrice: "3720",
            reduceOnly: true,
          }),
        ],
      },
      1_700_000_000_000,
    );

    expect(mapped?.event).toMatchObject({
      kind: "order_open",
      symbol: "XAUUSD",
      direction: "BUY",
      volume: 1,
      price: 3758.3,
      tp: 3810,
      sl: 3720,
    });
    expect(mapped?.dedupeKeys).toContain("ord:urn:prp-order:entry1");
    expect(mapped?.dedupeKeys).toContain("pos:urn:prp-position:pos1");
  });

  test("maps closePosition orders to manual_close_profit, manual_close_loss, and manual_close_be", () => {
    const win = mapProprMutationToTradeEvent({
      kind: "orders_created",
      accountId: "acc1",
      closePosition: true,
      reduceOnly: true,
      positionId: "pos1",
      estimatedPnl: 125.4,
      createdOrders: [makeOrder({ closePosition: true, reduceOnly: true, side: "sell" })],
    });
    expect(win?.event.kind).toBe("manual_close_profit");
    expect(win?.event.profit).toBe(125.4);

    const loss = mapProprMutationToTradeEvent({
      kind: "orders_created",
      accountId: "acc1",
      closePosition: true,
      reduceOnly: true,
      positionId: "pos1",
      estimatedPnl: -45.2,
      createdOrders: [makeOrder({ closePosition: true, reduceOnly: true, side: "sell" })],
    });
    expect(loss?.event.kind).toBe("manual_close_loss");

    const be = mapProprMutationToTradeEvent({
      kind: "orders_created",
      accountId: "acc1",
      closePosition: true,
      reduceOnly: true,
      positionId: "pos1",
      estimatedPnl: 0.001,
      createdOrders: [makeOrder({ closePosition: true, reduceOnly: true, side: "sell" })],
    });
    expect(be?.event.kind).toBe("manual_close_be");
  });

  test("maps reduceOnly partial orders to partial_close and TP/SL updates to sl_tp_modify", () => {
    const partial = mapProprMutationToTradeEvent({
      kind: "orders_created",
      accountId: "acc1",
      reduceOnly: true,
      closePosition: false,
      positionId: "pos1",
      createdOrders: [makeOrder({ reduceOnly: true, quantity: "0.5" })],
    });
    expect(partial?.event.kind).toBe("partial_close");

    const tpsl = mapProprMutationToTradeEvent({
      kind: "tpsl_updated",
      accountId: "acc1",
      positionId: "pos1",
      cancelledOrderIds: [],
      symbol: "XAUUSD",
      positionSide: "long",
      quantity: 1,
      markPrice: 3760,
      createdOrders: [
        makeOrder({
          orderId: "tp-1",
          type: "take_profit_market",
          triggerPrice: "3800",
          reduceOnly: true,
        }),
      ],
    });
    expect(tpsl?.event).toMatchObject({
      kind: "sl_tp_modify",
      symbol: "XAUUSD",
      tp: 3800,
      tpChanged: true,
      slChanged: false,
    });
  });

  test("maps order_cancelled to sl_tp_modify and passive Propr WS events accurately", () => {
    const cancelled = mapProprMutationToTradeEvent({
      kind: "order_cancelled",
      accountId: "acc1",
      orderId: "ord-cancel-1",
      cancelledOrder: makeOrder({ orderId: "ord-cancel-1", type: "limit", price: "3600" }),
    });
    expect(cancelled?.event.kind).toBe("sl_tp_modify");
    expect(cancelled?.event.price).toBe(3600);

    const tpHit = mapProprWsEventToTradeEvent({
      type: "position.take_profit.hit",
      data: {
        positionId: "pos-1",
        asset: "xyz:GOLD",
        positionSide: "long",
        quantity: "1",
        closePrice: "3800",
        realizedPnl: "41.7",
      },
      timestamp: 1_700_000_000_000,
    });
    expect(tpHit?.event).toMatchObject({
      kind: "tp_hit",
      symbol: "XAUUSD",
      direction: "BUY",
      profit: 41.7,
    });

    const slHit = mapProprWsEventToTradeEvent({
      type: "position.stop_loss.hit",
      data: {
        positionId: "pos-2",
        asset: "BTC",
        positionSide: "short",
        quantity: "0.05",
        closePrice: "96000",
        realizedPnl: "-80",
      },
      timestamp: 1_700_000_000_000,
    });
    expect(slHit?.event).toMatchObject({
      kind: "sl_hit",
      symbol: "BTCUSD",
      direction: "SELL",
      profit: -80,
    });

    const markTick = mapProprWsEventToTradeEvent({
      type: "mark.updated",
      data: { marks: { hyperliquid: { "xyz:GOLD": "3760" } } },
    });
    expect(markTick).toBeNull();
  });

  test("buildTradeToastSpec produces semantic PanelUI Toast metadata with Propr units and SL/TP levels", () => {
    const mapped = mapProprMutationToTradeEvent({
      kind: "tpsl_updated",
      accountId: "acc1",
      positionId: "pos1",
      cancelledOrderIds: ["old-1"],
      symbol: "XAUUSD",
      positionSide: "long",
      quantity: 1,
      markPrice: 3758.3,
      createdOrders: [
        makeOrder({ orderId: "tp-1", type: "take_profit_market", triggerPrice: "3795.88", reduceOnly: true }),
        makeOrder({ orderId: "sl-1", type: "stop_market", triggerPrice: "3720.72", reduceOnly: true }),
      ],
    });
    expect(mapped).not.toBeNull();

    const spec = buildTradeToastSpec({ ...mapped!.event, seq: -1 }, false);
    expect(spec).toMatchObject({
      type: "info",
      venueLabel: "PROPR",
      directionLabel: "LONG",
      sizeText: "1 GOLD",
      priceText: "@ 3,758.30",
      tpText: "TP 3,795.88",
      slText: "SL 3,720.72",
      clearedText: null,
    });
    expect(spec.title).toContain("XAUUSD");

    const cleared = mapProprMutationToTradeEvent({
      kind: "tpsl_updated",
      accountId: "acc1",
      positionId: "pos1",
      cancelledOrderIds: ["tp-1", "sl-1"],
      symbol: "XAUUSD",
      positionSide: "long",
      quantity: 1,
      markPrice: 3758.3,
      createdOrders: [],
    });
    const clearedSpec = buildTradeToastSpec({ ...cleared!.event, seq: -2 }, true);
    expect(clearedSpec.clearedText).toBe("Đã xoá TP/SL");
    expect(clearedSpec.showClearedFooter).toBe(false);
  });

  test("buildTradeToastSpec avoids duplicate PnL in title, omits zero volume, and recovers cumulativeQuantity", () => {
    const mappedZeroOrderQty = mapProprMutationToTradeEvent({
      kind: "orders_created",
      accountId: "acc1",
      closePosition: true,
      reduceOnly: true,
      positionId: "pos1",
      symbol: "XAUUSD",
      estimatedPnl: 2.1,
      markPrice: 3760.45,
      createdOrders: [
        makeOrder({
          closePosition: true,
          reduceOnly: true,
          side: "sell",
          quantity: "0",
          cumulativeQuantity: "0.5",
          averageFillPrice: "3760.45",
        }),
      ],
    });
    expect(mappedZeroOrderQty?.event.volume).toBe(0.5);

    const closeSpec = buildTradeToastSpec(
      {
        kind: "manual_close_profit",
        ticket: 1,
        symbol: "XAUUSD",
        direction: "BUY",
        volume: 0,
        volumeLabel: "0 GOLD",
        venue: "propr",
        price: 3760.45,
        profit: 2.1,
        timestamp: 1_700_000_000_000,
        seq: -3,
      },
      false,
    );
    expect(closeSpec.title).toBe("Manual close · XAUUSD");
    expect(closeSpec.title).not.toContain("+$2.10");
    expect(closeSpec.profitText).toBe("+$2.10");
    expect(closeSpec.sizeText).toBe("");
    expect(closeSpec.priceValueText).toBe("3,760.45");

    const html = renderToString(
      createElement(
        Fragment,
        null,
        createElement(TradeToastHeader, { spec: closeSpec }),
        createElement(TradeToastDescription, { spec: closeSpec }),
      ),
    );
    expect(html).toContain("+$2.10");
    expect(html).toContain("PROPR");
    expect(html).toContain("LONG");
    expect(html).toContain("Exit");
    expect(html).toContain("3,760.45");
    expect(html).not.toContain("0 GOLD");
    expect(html).not.toContain("@3,760.45");
  });

  test("handles tiny negative breakeven PnL without -$0.00, preserves FX/JPY precision, and separates open/close dedupe keys", () => {
    const openMapped = mapProprMutationToTradeEvent({
      kind: "orders_created",
      accountId: "acc1",
      positionId: "pos-scalp",
      symbol: "EURUSD",
      createdOrders: [makeOrder({ orderId: "ord-open-1", asset: "EUR", base: "EUR" })],
    });
    const closeMapped = mapProprMutationToTradeEvent({
      kind: "orders_created",
      accountId: "acc1",
      positionId: "pos-scalp",
      closePosition: true,
      reduceOnly: true,
      symbol: "EURUSD",
      estimatedPnl: -0.001,
      createdOrders: [
        makeOrder({
          orderId: "ord-close-1",
          asset: "EUR",
          base: "EUR",
          closePosition: true,
          reduceOnly: true,
          side: "sell",
        }),
      ],
    });
    const openKeySet = new Set(openMapped!.dedupeKeys);
    expect(closeMapped!.dedupeKeys.some((k) => openKeySet.has(k))).toBe(false);

    const beSpec = buildTradeToastSpec(
      {
        ...closeMapped!.event,
        price: 1.08425,
        seq: -4,
      },
      false,
    );
    expect(beSpec.profitText).toBe("$0.00");
    expect(beSpec.priceValueText).toBe("1.08425");

    const jpySpec = buildTradeToastSpec(
      {
        kind: "order_open",
        ticket: 2,
        symbol: "USDJPY",
        direction: "SELL",
        volume: 0.2,
        venue: "mt5",
        price: 152.345,
        timestamp: 1_700_000_000_000,
        seq: -5,
      },
      true,
    );
    expect(jpySpec.priceValueText).toBe("152.345");
    expect(jpySpec.sizeText).toBe("0.20L");
  });
});
