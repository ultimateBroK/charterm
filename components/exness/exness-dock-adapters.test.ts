import { describe, expect, it } from "bun:test";
import type { ExnessDeal, ExnessSnapshot } from "@/lib/exness/types";
import {
  adaptExnessDeals,
  adaptExnessPendingOrders,
  adaptExnessPositions,
} from "./exness-dock-adapters";

describe("exness-dock-adapters", () => {
  it("maps Exness raw.direction and live tick into Mt5Position with computed P&L", () => {
    const snap = {
      configured: true,
      config: {
        configured: true,
        source: "file",
        accountId: "30000371605",
        apiKeyMasked: "exnsk-…",
        discoveryBaseUrl: "https://api.exness.com",
        hasPrivateKey: true,
      },
      account: {
        accountId: "30000371605",
        streamId: "sg",
        accountType: "Pro",
        accountName: "Pro",
        isDemo: true,
        currency: "USD",
        leverage: "500",
        marginCallLevel: "30",
        stopoutLevel: "0",
        tradeMode: "enabled",
        accountStatus: "active",
        executionMode: "market",
      },
      conditions: {
        instrument: "BTCUSD",
        description: "BTC",
        internationalName: "BTC",
        category: "Crypto",
        baseCurrency: "BTC",
        quoteCurrency: "USD",
        marginCurrency: "BTC",
        pointDigits: 2,
        calcMode: "forex",
        execMode: "market",
        marginPercent: "1",
        contractSize: "1",
        volumeMin: "0.01",
        volumeMax: "200",
        volumeStep: "0.01",
        swapLong: "0",
        swapShort: "0",
        swapMultipliers: [],
        tradeMode: "enabled",
        tradeSessions: [],
      },
      positions: [
        {
          positionId: "33327240",
          instrument: "BTCUSD",
          side: "",
          volume: "10",
          openPrice: "49376.78",
          raw: {
            direction: "buy",
            create_time: "2027-01-01T14:12:05.516+00:00",
          },
        } as never,
      ],
    } as ExnessSnapshot;

    const rows = adaptExnessPositions(snap, {
      instrument: "BTCUSD",
      bid: 49326.78,
      ask: 49331.26,
      spread: 4.48,
      timeMs: 1,
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].type).toBe("BUY");
    expect(rows[0].currentPrice).toBeCloseTo(49326.78, 2);
    expect(rows[0].profit).toBeCloseTo(-500, 1);
    expect(rows[0].openTime).toBe("2027-01-01T14:12:05.516+00:00");
  });

  it("excludes balance and open deals and maps closed deals with direction", () => {
    const deals: ExnessDeal[] = [
      {
        dealId: "",
        dealType: "",
        raw: {
          deal: {
            deal_id: "68408624",
            type: "balance",
            profit: { amount: "100000", currency: "USD" },
            create_time: "2027-01-01T11:30:53.036131+00:00",
            comment: "D-trial-USD",
          },
        },
      } as never,
      {
        dealId: "68466935",
        dealType: "open",
        instrument: "BTCUSD",
        side: "buy",
        volume: "10",
        price: "49376.78",
        profit: "0",
      } as never,
      {
        dealId: "68467000",
        dealType: "close",
        instrument: "BTCUSD",
        volume: "2",
        price: "49500.00",
        profit: "246.44",
        raw: {
          deal: {
            direction: "sell",
            create_time: "2027-01-01T16:00:00+00:00",
          },
        },
      } as never,
    ];
    const rows = adaptExnessDeals(deals);
    expect(rows).toHaveLength(1);
    expect(rows[0].ticket).toBe(68467000);
    expect(rows[0].symbol).toBe("BTCUSD");
    expect(rows[0].type).toBe("SELL");
    expect(rows[0].profit).toBeCloseTo(246.44, 2);
  });

  it("uses positionConditions and liveTicks for cross-symbol open positions", () => {
    const snap = {
      configured: true,
      symbol: "XAUUSD",
      exnessSymbol: "XAUUSD",
      config: {
        configured: true,
        source: "file",
        accountId: "30000371605",
        apiKeyMasked: "exnsk-…",
        discoveryBaseUrl: "https://api.exness.com",
        hasPrivateKey: true,
      },
      account: {
        accountId: "30000371605",
        streamId: "sg",
        accountType: "Pro",
        accountName: "Pro",
        isDemo: true,
        currency: "USD",
        leverage: "500",
        marginCallLevel: "30",
        stopoutLevel: "0",
        tradeMode: "enabled",
        accountStatus: "active",
        executionMode: "market",
      },
      conditions: {
        instrument: "XAUUSD",
        description: "Gold",
        internationalName: "XAU/USD",
        category: "Metals",
        baseCurrency: "XAU",
        quoteCurrency: "USD",
        marginCurrency: "XAU",
        pointDigits: 3,
        calcMode: "forex",
        execMode: "instant",
        marginPercent: "1",
        contractSize: "100",
        volumeMin: "0.01",
        volumeMax: "200",
        volumeStep: "0.01",
        swapLong: "0",
        swapShort: "0",
        swapMultipliers: [],
        tradeMode: "trading_disabled",
        tradeSessions: [],
      },
      positionConditions: {
        BTCUSD: {
          instrument: "BTCUSD",
          description: "BTC",
          internationalName: "BTC",
          category: "Crypto",
          baseCurrency: "BTC",
          quoteCurrency: "USD",
          marginCurrency: "BTC",
          pointDigits: 2,
          calcMode: "forex",
          execMode: "market",
          marginPercent: "1",
          contractSize: "1",
          volumeMin: "0.01",
          volumeMax: "200",
          volumeStep: "0.01",
          swapLong: "0",
          swapShort: "0",
          swapMultipliers: [],
          tradeMode: "enabled",
          tradeSessions: [],
        },
      },
      positions: [
        {
          positionId: "33327240",
          instrument: "BTCUSD",
          side: "buy",
          volume: "10",
          openPrice: "49376.78",
          profit: null,
        } as never,
      ],
    } as ExnessSnapshot;

    const rows = adaptExnessPositions(snap, null, {
      BTCUSD: {
        instrument: "BTCUSD",
        bid: 49276.78,
        ask: 49281.26,
        spread: 4.48,
        timeMs: 10,
      },
    });
    expect(rows[0].currentPrice).toBeCloseTo(49276.78, 2);
    // Uses BTCUSD contractSize=1 (not XAUUSD contractSize=100)
    expect(rows[0].profit).toBeCloseTo(-1000, 1);
  });

  it("adapts Exness pending orders including nested raw.order payload", () => {
    const rows = adaptExnessPendingOrders([
      {
        orderId: "",
        instrument: "",
        side: "",
        orderType: "",
        status: "",
        volume: "",
        raw: {
          order: {
            order_id: "9001",
            instrument: "BTCUSD",
            direction: "sell",
            order_type: "limit",
            state: "pending",
            volume: "0.5",
            price: "51000",
            stop_loss_price: "52000",
            take_profit_price: "48000",
            create_time: "2027-01-01T18:00:00Z",
          },
        },
      } as never,
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: "9001",
      symbol: "BTCUSD",
      side: "SELL",
      orderType: "limit",
      volume: 0.5,
      price: 51000,
      sl: 52000,
      tp: 48000,
      status: "pending",
    });
  });
});
