import { describe, expect, test } from "bun:test";
import { applyProprMutationToSnapshot } from "./optimistic-sync";
import { adaptProprSnapshotToMt5 } from "./mt5-adapter";
import type { ProprOrder, ProprPortfolioSnapshot } from "./types";

function makeSnapshot(): ProprPortfolioSnapshot {
  return {
    configured: true,
    fetchedAt: 1_700_000_000_000,
    stale: false,
    env: "live",
    health: null,
    user: null,
    accounts: [],
    selectedAccountId: "urn:prp-account:acc1",
    selectedAccount: {
      accountId: "urn:prp-account:acc1",
      kind: "challenge",
      status: "active",
      label: "Free Trial",
      slug: "free-trial",
      phaseName: "Phase 1",
      exchange: "hyperliquid",
      currency: "USDC",
      initialBalance: 5000,
      phaseStartingBalance: 5000,
      balance: 5000,
      highWaterMark: 5000,
      crossPositionMargin: 0,
      crossOrderMargin: 0,
      isolatedPositionMargin: 470,
      isolatedOrderMargin: 0,
      drawdownType: "static",
      maxDrawdownPercent: 6,
      maxDailyLossPercent: 3,
      profitTargetPercent: 10,
      profitSplitPercent: null,
      kycRequired: false,
      startedAt: null,
      updatedAt: null,
    },
    dailyMetrics: null,
    leverageLimits: { defaults: { commodity: 8 }, overrides: { "xyz:GOLD": 8 } },
    openPositions: [
      {
        positionId: "urn:prp-position:pos1",
        accountId: "urn:prp-account:acc1",
        exchange: "hyperliquid",
        productType: "perp",
        status: "open",
        asset: "xyz:GOLD",
        base: "GOLD",
        quote: "USDC",
        positionSide: "long",
        leverage: "8",
        marginMode: "isolated",
        quantity: "1",
        entryPrice: "3758.3",
        markPrice: "3760",
        unrealizedPnl: "1.7",
        realizedPnl: "0",
        marginUsed: "470",
        notionalValue: "3760",
      },
    ],
    closedPositions: [],
    openOrders: [
      {
        orderId: "urn:prp-order:old-tp",
        intentId: "01OLD1",
        accountId: "urn:prp-account:acc1",
        positionId: "urn:prp-position:pos1",
        exchange: "hyperliquid",
        productType: "perp",
        asset: "xyz:GOLD",
        base: "GOLD",
        quote: "USDC",
        type: "take_profit_market",
        side: "sell",
        positionSide: "long",
        timeInForce: "GTC",
        status: "pending",
        quantity: "1",
        triggerPrice: "3800",
        reduceOnly: true,
        closePosition: false,
        cumulativeQuantity: "0",
        cumulativeQuote: "0",
        createdAt: "2026-12-07T00:00:00Z",
        updatedAt: "2026-12-07T00:00:00Z",
      },
    ],
    recentOrders: [],
    trades: [],
    derivedPositions: [],
    derivedRisk: null,
    marks: { "xyz:GOLD": 3760 },
    error: null,
  };
}

function makeOrder(partial: Partial<ProprOrder> & { orderId: string }): ProprOrder {
  return {
    intentId: "01NEW",
    accountId: "urn:prp-account:acc1",
    positionId: null,
    exchange: "hyperliquid",
    productType: "perp",
    asset: "xyz:GOLD",
    base: "GOLD",
    quote: "USDC",
    type: "take_profit_market",
    side: "sell",
    positionSide: "long",
    timeInForce: "GTC",
    status: "pending",
    quantity: "1",
    reduceOnly: true,
    closePosition: false,
    cumulativeQuantity: "0",
    cumulativeQuote: "0",
    createdAt: "2026-12-07T01:00:00Z",
    updatedAt: "2026-12-07T01:00:00Z",
    ...partial,
  };
}

describe("applyProprMutationToSnapshot", () => {
  test("updates TP/SL immediately on tpsl_updated so adapted position reflects new TP/SL at 0ms", () => {
    const snap = makeSnapshot();
    const next = applyProprMutationToSnapshot(snap, {
      kind: "tpsl_updated",
      accountId: "urn:prp-account:acc1",
      positionId: "urn:prp-position:pos1",
      cancelledOrderIds: ["urn:prp-order:old-tp"],
      createdOrders: [
        makeOrder({ orderId: "urn:prp-order:new-tp", triggerPrice: "3820" }),
        makeOrder({ orderId: "urn:prp-order:new-sl", type: "stop_market", triggerPrice: "3720" }),
      ],
    });

    expect(next.openOrders.map((o) => o.orderId)).toEqual([
      "urn:prp-order:new-tp",
      "urn:prp-order:new-sl",
    ]);
    const adapted = adaptProprSnapshotToMt5(next);
    expect(adapted?.positions[0]?.tp).toBe(3820);
    expect(adapted?.positions[0]?.sl).toBe(3720);
  });

  test("removes closed position and its open orders immediately when closePosition order is filled", () => {
    const snap = makeSnapshot();
    const next = applyProprMutationToSnapshot(snap, {
      kind: "orders_created",
      accountId: "urn:prp-account:acc1",
      reduceOnly: true,
      closePosition: true,
      positionId: "urn:prp-position:pos1",
      createdOrders: [
        makeOrder({
          orderId: "urn:prp-order:close1",
          type: "market",
          status: "filled",
          closePosition: true,
        }),
      ],
    });

    expect(next.openPositions).toHaveLength(0);
    expect(next.openOrders).toHaveLength(0);
  });

  test("removes cancelled order and pending child orders sharing parent orderGroupId", () => {
    const snap = makeSnapshot();
    const limitOrder = makeOrder({
      orderId: "urn:prp-order:lim",
      orderGroupId: "01GRP",
      type: "limit",
      status: "open",
      reduceOnly: false,
      price: "3600",
    });
    const childTp = makeOrder({
      orderId: "urn:prp-order:lim-tp",
      orderGroupId: "01GRP",
      type: "take_profit_market",
      status: "pending",
      reduceOnly: true,
      triggerPrice: "3700",
    });
    const withGroup: ProprPortfolioSnapshot = {
      ...snap,
      openOrders: [limitOrder, childTp, ...snap.openOrders],
    };

    const next = applyProprMutationToSnapshot(withGroup, {
      kind: "order_cancelled",
      accountId: "urn:prp-account:acc1",
      orderId: "urn:prp-order:lim",
      cancelledOrder: limitOrder,
    });

    expect(next.openOrders.map((o) => o.orderId)).toEqual(["urn:prp-order:old-tp"]);
  });
});
