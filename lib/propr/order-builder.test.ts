import { describe, expect, test } from "bun:test";
import {
  buildProprOrderBatch,
  buildProprPositionTpSlBatch,
  generateUlid,
} from "./order-builder";
import { createProprTradingClient } from "./trading-client";
import {
  formatProprQuantity,
  formatTradeVolume,
  isProprAccount,
  summarizeVenueVolume,
} from "./volume-unit";
import type { ProprCredentials } from "./types";

const TEST_CREDS: ProprCredentials = {
  apiKey: "pk_live_test_1234567890abcdef",
  builderCode: "builder_test_9876543210",
  env: "live",
  baseUrl: "https://api.propr.xyz/v1",
  wsUrl: "wss://api.propr.xyz/ws",
};

describe("Propr Order Builder & Trading Client", () => {
  test("generateUlid produces valid 26-char Crockford Base32 ULIDs", () => {
    const id1 = generateUlid(1700000000000);
    const id2 = generateUlid(1700000000001);
    expect(id1).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
    expect(id2).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
    expect(id1).not.toBe(id2);
  });

  test("buildProprOrderBatch builds single market order without orderGroupId", () => {
    let seq = 0;
    const batch = buildProprOrderBatch({
      accountId: "urn:prp-account:acc1",
      symbolOrAsset: "XAUUSD",
      orderKind: "market",
      side: "buy",
      quantity: 2,
      idGenerator: () => `01TESTULID000000000000000${++seq}`,
    });

    expect(batch.orderGroupId).toBeUndefined();
    expect(batch.orders).toHaveLength(1);
    expect(batch.orders[0]).toMatchObject({
      accountId: "urn:prp-account:acc1",
      intentId: "01TESTULID0000000000000001",
      exchange: "hyperliquid",
      productType: "perp",
      type: "market",
      side: "buy",
      positionSide: "long",
      timeInForce: "IOC",
      asset: "xyz:GOLD",
      base: "GOLD",
      quote: "USDC",
      quantity: "2",
      reduceOnly: false,
      closePosition: false,
    });
  });

  test("buildProprOrderBatch maps Chase to GTX limit order at live mark price", () => {
    let seq = 0;
    const batch = buildProprOrderBatch({
      accountId: "urn:prp-account:acc1",
      symbolOrAsset: "XAUUSD",
      orderKind: "chase",
      side: "sell",
      quantity: 1.25,
      markPrice: 2890.55,
      idGenerator: () => `01CHASE000000000000000000${++seq}`,
    });

    expect(batch.orders).toHaveLength(1);
    expect(batch.orders[0]).toMatchObject({
      type: "limit",
      side: "sell",
      positionSide: "short",
      timeInForce: "GTX",
      price: "2890.55",
      quantity: "1.25",
    });
  });

  test("buildProprOrderBatch attaches orderGroupId and reduceOnly TP/SL legs", () => {
    let seq = 0;
    const batch = buildProprOrderBatch({
      accountId: "urn:prp-account:acc1",
      symbolOrAsset: "XAUUSD",
      orderKind: "limit",
      side: "buy",
      quantity: 2,
      limitPrice: 2900,
      conditionalLegs: [
        { kind: "tp", triggerPrice: 2950, limitPrice: 2949.5, quantity: 1 },
        { kind: "sl", triggerPrice: 2875, quantity: 2 },
      ],
      idGenerator: () => `01BATCH000000000000000000${++seq}`,
    });

    expect(batch.orderGroupId).toBe("01BATCH0000000000000000001");
    expect(batch.orders).toHaveLength(3);
    expect(batch.orders[0]!.orderGroupId).toBe("01BATCH0000000000000000001");
    expect(batch.orders[1]).toMatchObject({
      type: "take_profit_limit",
      side: "sell",
      positionSide: "long",
      triggerPrice: "2950",
      price: "2949.5",
      quantity: "1",
      reduceOnly: true,
    });
    expect(batch.orders[2]).toMatchObject({
      type: "stop_market",
      side: "sell",
      positionSide: "long",
      triggerPrice: "2875",
      quantity: "2",
      reduceOnly: true,
    });
  });

  test("buildProprOrderBatch sets positionSide to the existing position side when reduceOnly is true", () => {
    const closeLong = buildProprOrderBatch({
      accountId: "acc-1",
      symbolOrAsset: "XAUUSD",
      orderKind: "market",
      side: "sell",
      quantity: 1,
      reduceOnly: true,
      closePosition: true,
    });
    expect(closeLong.orders[0]).toMatchObject({
      side: "sell",
      positionSide: "long",
      reduceOnly: true,
      closePosition: true,
    });

    const closeShort = buildProprOrderBatch({
      accountId: "acc-1",
      symbolOrAsset: "XAUUSD",
      orderKind: "market",
      side: "buy",
      quantity: 1,
      reduceOnly: true,
    });
    expect(closeShort.orders[0]).toMatchObject({
      side: "buy",
      positionSide: "short",
      reduceOnly: true,
      closePosition: false,
    });
  });

  test("createProprTradingClient posts orders and updates margin-config via Propr REST endpoints", async () => {
    const calls: Array<{ url: string; method: string; body: string | null }> = [];
    const mockFetch: typeof fetch = (async (input, init) => {
      calls.push({
        url: String(input),
        method: String(init?.method ?? "GET"),
        body: typeof init?.body === "string" ? init.body : null,
      });
      return new Response(
        JSON.stringify({ data: [{ orderId: "urn:prp-order:1", status: "open" }], configId: "cfg1" }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      );
    }) as typeof fetch;

    const client = createProprTradingClient(TEST_CREDS, { fetchImpl: mockFetch });
    const batch = buildProprOrderBatch({
      accountId: "acc-1",
      symbolOrAsset: "BTCUSD",
      orderKind: "market",
      side: "buy",
      quantity: 0.01,
    });
    await client.createOrders("acc-1", batch);
    await client.cancelOrder("acc-1", "ord-1");
    await client.updateMarginConfig("acc-1", "cfg-1", {
      asset: "xyz:GOLD",
      marginMode: "isolated",
      leverage: 8,
    });

    expect(calls).toHaveLength(3);
    expect(calls[0]!.url).toBe("https://api.propr.xyz/v1/accounts/acc-1/orders");
    expect(calls[0]!.method).toBe("POST");
    expect(calls[1]!.url).toBe("https://api.propr.xyz/v1/accounts/acc-1/orders/ord-1/cancel");
    expect(calls[1]!.method).toBe("POST");
    expect(calls[2]!.url).toBe("https://api.propr.xyz/v1/accounts/acc-1/margin-config/cfg-1");
    expect(calls[2]!.method).toBe("PUT");
  });

  test("buildProprPositionTpSlBatch builds standalone reduceOnly TP/SL orders for open positions", () => {
    let seq = 0;
    const batch = buildProprPositionTpSlBatch({
      accountId: "urn:prp-account:acc1",
      symbolOrAsset: "XAUUSD",
      positionSide: "long",
      quantity: 1,
      tpPrice: 3820,
      slPrice: 3730,
      idGenerator: () => `01TPSL0000000000000000000${++seq}`,
    });
    expect(batch.orderGroupId).toBe("01TPSL00000000000000000001");
    expect(batch.orders).toHaveLength(2);
    expect(batch.orders[0]).toMatchObject({
      orderGroupId: "01TPSL00000000000000000001",
      type: "take_profit_market",
      side: "sell",
      positionSide: "long",
      triggerPrice: "3820",
      quantity: "1",
      reduceOnly: true,
      closePosition: false,
    });
    expect(batch.orders[1]).toMatchObject({
      orderGroupId: "01TPSL00000000000000000001",
      type: "stop_market",
      side: "sell",
      positionSide: "long",
      triggerPrice: "3730",
      quantity: "1",
      reduceOnly: true,
      closePosition: false,
    });

    const singleSl = buildProprPositionTpSlBatch({
      accountId: "urn:prp-account:acc1",
      symbolOrAsset: "XAUUSD",
      positionSide: "long",
      quantity: 1,
      slPrice: 3730,
    });
    expect(singleSl.orderGroupId).toBeUndefined();
    expect(singleSl.orders).toHaveLength(1);
    expect(singleSl.orders[0]?.orderGroupId).toBeUndefined();

    const partialWithLimits = buildProprPositionTpSlBatch({
      accountId: "urn:prp-account:acc1",
      symbolOrAsset: "XAUUSD",
      positionSide: "long",
      quantity: 2,
      conditionalLegs: [
        { kind: "tp", triggerPrice: 3800, limitPrice: 3799.5, quantity: 1 },
        { kind: "tp", triggerPrice: 3850, quantity: 1 },
        { kind: "sl", triggerPrice: 3720, limitPrice: 3719, quantity: 2 },
      ],
    });
    expect(partialWithLimits.orders).toHaveLength(3);
    expect(partialWithLimits.orders[0]).toMatchObject({
      type: "take_profit_limit",
      triggerPrice: "3800",
      price: "3799.5",
      quantity: "1",
    });
    expect(partialWithLimits.orders[1]).toMatchObject({
      type: "take_profit_market",
      triggerPrice: "3850",
      quantity: "1",
    });
    expect(partialWithLimits.orders[2]).toMatchObject({
      type: "stop_limit",
      triggerPrice: "3720",
      price: "3719",
      quantity: "2",
    });
  });

  test("volume-unit helpers use base asset units for Propr and lots for MT5", () => {
    expect(isProprAccount({ broker: "Propr (Hyperliquid)" })).toBe(true);
    expect(isProprAccount({ broker: "FTMO MT5" })).toBe(false);
    expect(formatProprQuantity(1)).toBe("1");
    expect(formatProprQuantity(1.25)).toBe("1.25");
    expect(formatTradeVolume(1, "XAUUSD", true, "L")).toBe("1 GOLD");
    expect(formatTradeVolume(0.05, "BTCUSD", true, "L")).toBe("0.05 BTC");
    expect(formatTradeVolume(1, "XAUUSD", false, "L")).toBe("1.00L");
    expect(
      summarizeVenueVolume(
        [
          { symbol: "XAUUSD", volume: 1 },
          { symbol: "XAUUSD", volume: 1.5 },
        ],
        true,
        "L",
      ),
    ).toEqual({ valueText: "2.5", unitLabel: "GOLD", formatted: "2.5 GOLD" });
    expect(
      summarizeVenueVolume(
        [
          { symbol: "XAUUSD", volume: 1 },
          { symbol: "BTCUSD", volume: 0.1 },
        ],
        true,
        "L",
      ).unitLabel,
    ).toBe("units");
  });
});
