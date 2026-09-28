import assert from "node:assert/strict";
import { describe, it, beforeEach } from "node:test";
import {
  getMt5AccountSummary,
  getMt5Positions,
  getMt5History,
  processMt5WebhookPayload,
  MOCK_DEMO_ACCOUNT,
} from "./service";
import type { Mt5WebhookPayload } from "./types";

describe("MT5 Service State & Webhook Processor", () => {
  beforeEach(() => {
    // Reset global state for test isolation
    if (globalThis.__mt5_service_state) {
      globalThis.__mt5_service_state.currentAccount = null;
      globalThis.__mt5_service_state.currentPositions = [];
      globalThis.__mt5_service_state.currentHistory = [];
      globalThis.__mt5_service_state.hasInitializedSync = false;
      globalThis.__mt5_service_state.hasInitializedTelegramSync = false;
      globalThis.__mt5_service_state.notifiedOpeningTickets.clear();
      globalThis.__mt5_service_state.notifiedClosedTickets.clear();
    }
  });

  it("returns fallback demo account and positions when no live data has synced", () => {
    const account = getMt5AccountSummary();
    assert.equal(account.login, MOCK_DEMO_ACCOUNT.login);
    assert.equal(account.name, MOCK_DEMO_ACCOUNT.name);

    const positions = getMt5Positions();
    assert.ok(positions.length > 0);

    const history = getMt5History();
    assert.ok(history.length > 0);
  });

  it("processes webhook payload and updates live account, positions, and history", async () => {
    const payload: Mt5WebhookPayload = {
      account: {
        login: 12345678,
        name: "Real Trading Account",
        server: "MetaQuotes-Demo",
        currency: "USD",
        leverage: 100,
        balance: 10500.0,
        equity: 10650.0,
        margin: 200.0,
        freeMargin: 10450.0,
        marginLevel: 5325.0,
        openPositionsCount: 1,
        floatingProfit: 150.0,
        isLiveConnected: true,
      },
      positions: [
        {
          ticket: 99901,
          symbol: "XAUUSD.x",
          type: "BUY",
          volume: 0.1,
          openPrice: 2400.0,
          currentPrice: 2401.5,
          sl: 2390.0,
          tp: 2420.0,
          profit: 150.0,
          swap: 0,
          openTime: new Date().toISOString(),
        },
      ],
      history: [
        {
          ticket: 88801,
          symbol: "EURUSD",
          type: "BUY",
          volume: 0.5,
          openPrice: 1.0800,
          closePrice: 1.0850,
          sl: 1.0750,
          tp: 1.0850,
          profit: 250.0,
          swap: -2.0,
          commission: -5.0,
          openTime: "2026-08-01T10:00:00Z",
          closeTime: "2026-08-01T12:00:00Z",
        },
      ],
    };

    const res = await processMt5WebhookPayload(payload, { enabled: false } as any);
    assert.equal(res.success, true);

    const activeAccount = getMt5AccountSummary();
    assert.equal(activeAccount.login, 12345678);
    assert.equal(activeAccount.name, "Real Trading Account");
    assert.equal(activeAccount.totalRealizedProfit, 243.0); // 250 - 2 - 5
    assert.equal(activeAccount.initialBalance, 10257.0); // 10500 - 243

    const activePositions = getMt5Positions();
    assert.equal(activePositions.length, 1);
    assert.equal(activePositions[0].ticket, 99901);

    const activeHistory = getMt5History();
    assert.equal(activeHistory.length, 1);
    assert.equal(activeHistory[0].ticket, 88801);
  });

  it("does not send false notifications for pre-existing positions when Telegram is activated after unconfigured sync", async () => {
    const payload: Mt5WebhookPayload = {
      account: {
        login: 12345678,
        name: "Real Trading Account",
        server: "MetaQuotes-Demo",
        currency: "USD",
        leverage: 100,
        balance: 10000.0,
        equity: 10000.0,
        margin: 0,
        freeMargin: 10000.0,
        marginLevel: 0,
        openPositionsCount: 1,
        floatingProfit: 50.0,
        isLiveConnected: true,
      },
      positions: [
        {
          ticket: 77701,
          symbol: "XAUUSD.x",
          type: "BUY",
          volume: 0.1,
          openPrice: 2400.0,
          currentPrice: 2405.0,
          sl: 2390.0,
          tp: 2420.0,
          profit: 50.0,
          swap: 0,
          openTime: new Date().toISOString(),
        },
      ],
      history: [],
    };

    // 1. Initial unconfigured sync (server startup without telegramConfig)
    const res1 = await processMt5WebhookPayload(payload, undefined);
    assert.equal(res1.openedTradesNotified, 0);

    // 2. Client passes telegramConfig for the first time
    const fakeTgConfig = {
      enabled: true,
      botToken: "mock-token",
      chatIds: ["-100123456789"],
      notifyTradeOpening: true,
      notifyTradeClosing: true,
    } as any;

    const res2 = await processMt5WebhookPayload(payload, fakeTgConfig);
    // Pre-existing position 77701 must NOT trigger a push notification!
    assert.equal(res2.openedTradesNotified, 0);

    // Verify ticket 77701 is marked as notified
    assert.ok(globalThis.__mt5_service_state?.notifiedOpeningTickets.has(77701));
  });

  it("does not suppress tickets in ticketMessageIdMap on initial sync", async () => {
    // Simulate a tracked ticket whose open notification was sent in a previous session
    if (globalThis.__mt5_service_state) {
      globalThis.__mt5_service_state.ticketMessageIdMap.set(
        55501,
        new Map([["-100123456789", 42]])
      );
    }

    const payload: Mt5WebhookPayload = {
      account: {
        login: 12345678,
        name: "Test Account",
        server: "Demo",
        currency: "USD",
        leverage: 100,
        balance: 10000.0,
        equity: 10000.0,
        margin: 0,
        freeMargin: 10000.0,
        marginLevel: 0,
        openPositionsCount: 0,
        floatingProfit: 0,
        isLiveConnected: true,
      },
      positions: [],
      history: [
        {
          ticket: 55501,
          symbol: "XAUUSD.x",
          type: "SELL",
          volume: 0.1,
          openPrice: 2400.0,
          closePrice: 2390.0,
          sl: 2410.0,
          tp: 2390.0,
          profit: 100.0,
          swap: 0,
          commission: 0,
          openTime: "2026-08-01T10:00:00Z",
          closeTime: "2026-08-01T11:00:00Z",
        },
        {
          ticket: 44401,
          symbol: "EURUSD",
          type: "BUY",
          volume: 0.1,
          openPrice: 1.08,
          closePrice: 1.085,
          profit: 50.0,
          openTime: "2026-07-01T10:00:00Z",
          closeTime: "2026-07-01T11:00:00Z",
        },
      ],
    };

    // Initial sync with Telegram config
    const fakeTgConfig = {
      enabled: true,
      botToken: "mock-token",
      chatIds: ["-100123456789"],
      notifyTradeOpening: true,
      notifyTradeClosing: true,
    } as any;

    await processMt5WebhookPayload(payload, fakeTgConfig);

    // Untracked old history ticket 44401 must be suppressed in notifiedClosedTickets
    assert.ok(globalThis.__mt5_service_state?.notifiedClosedTickets.has(44401));

    // Tracked ticket 55501 must NOT have been marked as closed on initial sync, preserving it for proper close alerting
    assert.ok(!globalThis.__mt5_service_state?.notifiedClosedTickets.has(55501));
  });

  it("handles string ticket IDs in history and matches number keys in ticketMessageIdMap", async () => {
    if (globalThis.__mt5_service_state) {
      globalThis.__mt5_service_state.ticketMessageIdMap.set(
        130389992,
        new Map([["-100123456789", 1393]])
      );
    }

    const payload: Mt5WebhookPayload = {
      account: {
        login: 12345678,
        name: "Test Account",
        server: "Demo",
        currency: "USD",
        leverage: 100,
        balance: 10000.0,
        equity: 10000.0,
        margin: 0,
        freeMargin: 10000.0,
        marginLevel: 0,
        openPositionsCount: 0,
        floatingProfit: 0,
        isLiveConnected: true,
      },
      positions: [],
      history: [
        {
          ticket: "130389992" as any,
          symbol: "XAUUSD.x",
          type: "SELL",
          volume: 0.05,
          openPrice: 4153.54,
          closePrice: 4113.57,
          sl: 4153.44,
          tp: 4113.54,
          profit: 199.85,
          swap: 0,
          commission: -0.25,
          openTime: "2026-09-28T17:02:35",
          closeTime: "2026-09-28T17:57:19",
        },
      ],
    };

    const fakeTgConfig = {
      enabled: true,
      botToken: "mock-token",
      chatIds: ["-100123456789"],
      notifyTradeOpening: true,
      notifyTradeClosing: true,
    } as any;

    await processMt5WebhookPayload(payload, fakeTgConfig);

    // Tracked ticket 130389992 must NOT have been suppressed on initial sync
    assert.ok(!globalThis.__mt5_service_state?.notifiedClosedTickets.has(130389992));
    assert.ok(!globalThis.__mt5_service_state?.notifiedClosedTickets.has("130389992" as any));
  });
});
