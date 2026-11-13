import assert from "node:assert/strict";
import { describe, it, beforeEach, afterEach } from "node:test";
import { existsSync, unlinkSync } from "node:fs";
import {
  getMt5AccountSummary,
  getMt5Positions,
  getMt5History,
  processMt5WebhookPayload,
  MOCK_DEMO_ACCOUNT,
  getTicketMessagesPath,
  getNotificationStatePath,
  loadPersistedTicketMessageMap,
  savePersistedTicketMessageMap,
} from "./service";
import { ensureMt5BackgroundWorkerStarted, scheduleNextAdaptiveTick } from "./background-worker";
import type { Mt5WebhookPayload, TelegramNotificationConfig } from "./types";


const TEST_TICKETS = [99101, 99202, 99303, 88801, 77701, 55501, 44401];

function cleanupTestTicketsFromDisk() {
  const map = loadPersistedTicketMessageMap();
  let changed = false;
  for (const t of TEST_TICKETS) {
    if (map.has(t)) {
      map.delete(t);
      changed = true;
    }
  }
  if (changed) {
    savePersistedTicketMessageMap(map);
  }
  const statePath = getNotificationStatePath();
  if (existsSync(statePath)) {
    try {
      unlinkSync(statePath);
    } catch {}
  }
}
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
      globalThis.__mt5_service_state.chartSentTickets.clear();
      globalThis.__mt5_service_state.notifiedSlMap.clear();
      globalThis.__mt5_service_state.notifiedTpMap.clear();
      globalThis.__mt5_service_state.ticketMessageIdMap.clear();
      globalThis.__mt5_service_state.inFlightNotifications?.clear();
      globalThis.__mt5_service_state.notifyingPromise = null;
    }
    cleanupTestTicketsFromDisk();
  });

  afterEach(() => {
    cleanupTestTicketsFromDisk();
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

  it("does not swallow positions when Telegram is activated after unconfigured sync, and alerts positions with valid TP/SL", async () => {
    const originalFetch = globalThis.__telegram_fetch;
    let messageCount = 0;
    try {
      globalThis.__telegram_fetch = (async (_url: RequestInfo | URL, _init?: RequestInit) => {
        messageCount++;
        return new Response(JSON.stringify({ ok: true, result: { message_id: 100 + messageCount } }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as typeof fetch;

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
      // Position 77701 must NOT be swallowed into notifiedOpeningTickets while Telegram is unconfigured!
      assert.equal(globalThis.__mt5_service_state?.notifiedOpeningTickets.has(77701), false);

      // 2. Client passes telegramConfig for the first time
      const fakeTgConfig: TelegramNotificationConfig = {
        enabled: true,
        botToken: "mock-token",
        chatIds: ["-100123456789"],
        notifyTradeOpening: true,
        notifyTradeClosing: true,
        requireBothTpSlToNotify: true,
        showPositionChart: false,
      };

      const res2 = await processMt5WebhookPayload(payload, fakeTgConfig);
      // Position 77701 has both TP & SL -> must be notified immediately when Telegram is active!
      assert.equal(res2.openedTradesNotified, 1);
      assert.equal(messageCount, 1);
      assert.ok(globalThis.__mt5_service_state?.notifiedOpeningTickets.has(77701));

      // 3. Subsequent cycle with same payload -> must not duplicate alert
      const res3 = await processMt5WebhookPayload(payload, fakeTgConfig);
      assert.equal(res3.openedTradesNotified, 0);
      assert.equal(messageCount, 1);
    } finally {
      globalThis.__telegram_fetch = originalFetch;
    }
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

  it("handles Zero-to-Valid SL/TP transition without duplicate notification", async () => {
    const originalFetch = globalThis.__telegram_fetch;
    let messageCount = 0;
    try {
      globalThis.__telegram_fetch = (async (_url: any, _init: any) => {
        messageCount++;
        return new Response(JSON.stringify({ ok: true, result: { message_id: 200 + messageCount } }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as any;

      const tgConfig = {
        enabled: true,
        botToken: "123456:mock-token",
        chatIds: ["-1003743019919"],
        notifyTradeOpening: true,
        notifySlModifications: true,
        notifyTpModifications: true,
        requireBothTpSlToNotify: true,
        showPositionChart: false,
      } as any;

      // Baseline initial sync (no positions)
      await processMt5WebhookPayload(
        {
          account: { login: 12345678, balance: 10000, equity: 10000 } as any,
          positions: [],
          history: [],
        },
        tgConfig
      );

      // Step 1: Position opens at market without SL/TP (sl: 0, tp: 0)
      const payload1: Mt5WebhookPayload = {
        account: { login: 12345678, balance: 10000, equity: 10000 } as any,
        positions: [
          {
            ticket: 99101,
            symbol: "XAUUSD.x",
            type: "BUY",
            volume: 0.1,
            openPrice: 4000.0,
            currentPrice: 4001.0,
            sl: 0,
            tp: 0,
            profit: 10,
            openTime: new Date().toISOString(),
          },
        ],
        history: [],
      };

      const res1 = await processMt5WebhookPayload(payload1, tgConfig);
      assert.equal(res1.openedTradesNotified, 0, "No opening alert when sl=0, tp=0 with requireBothTpSlToNotify: true");
      assert.equal(res1.slTpModifiedNotified, 0, "No SL/TP modification alert on initial 0 level");
      assert.equal(messageCount, 0, "Zero Telegram messages sent in Step 1");

      // Step 2: Next tick arrives with valid SL/TP assigned (sl: 4000, tp: 4050)
      const payload2: Mt5WebhookPayload = {
        account: { login: 12345678, balance: 10000, equity: 10000 } as any,
        positions: [
          {
            ticket: 99101,
            symbol: "XAUUSD.x",
            type: "BUY",
            volume: 0.1,
            openPrice: 4000.0,
            currentPrice: 4001.0,
            sl: 4000.0,
            tp: 4050.0,
            profit: 10,
            openTime: new Date().toISOString(),
          },
        ],
        history: [],
      };

      const res2 = await processMt5WebhookPayload(payload2, tgConfig);
      assert.equal(res2.openedTradesNotified, 1, "Exactly 1 opening alert when SL/TP became valid");
      assert.equal(res2.slTpModifiedNotified, 0, "Section 3 must NOT trigger duplicate modification alert in same cycle");
      assert.equal(messageCount, 1, "Exactly 1 Telegram message sent across both ticks");
    } finally {
      globalThis.__telegram_fetch = originalFetch;
    }
  });

  it("optimistically pre-reserves ticket to prevent duplicate alerts during concurrent evaluation", async () => {
    const originalFetch = globalThis.__telegram_fetch;
    let messageCount = 0;
    try {
      const { promise: inFlightGate, resolve: releaseInFlight } = Promise.withResolvers<void>();
      globalThis.__telegram_fetch = (async (_url: any, _init: any) => {
        messageCount++;
        await inFlightGate;
        return new Response(JSON.stringify({ ok: true, result: { message_id: 300 + messageCount } }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as any;

      const tgConfig = {
        enabled: true,
        botToken: "123456:mock-token",
        chatIds: ["-1003743019919"],
        notifyTradeOpening: true,
        requireBothTpSlToNotify: false,
        showPositionChart: false,
      } as any;

      // Baseline sync
      await processMt5WebhookPayload(
        {
          account: { login: 12345678, balance: 10000, equity: 10000 } as any,
          positions: [],
          history: [],
        },
        tgConfig
      );

      const payload: Mt5WebhookPayload = {
        account: { login: 12345678, balance: 10000, equity: 10000 } as any,
        positions: [
          {
            ticket: 99202,
            symbol: "BTCUSD",
            type: "BUY",
            volume: 0.05,
            openPrice: 95000.0,
            currentPrice: 95100.0,
            sl: 94000.0,
            tp: 98000.0,
            profit: 5,
            openTime: new Date().toISOString(),
          },
        ],
        history: [],
      };

      // Launch two concurrent evaluations simultaneously
      const promise1 = processMt5WebhookPayload(payload, tgConfig);
      const promise2 = processMt5WebhookPayload(payload, tgConfig);
      releaseInFlight();
      const [res1, res2] = await Promise.all([promise1, promise2]);
      const totalOpened = res1.openedTradesNotified + res2.openedTradesNotified;
      assert.equal(totalOpened, 1, "Only one concurrent evaluation may announce the trade");
      assert.equal(messageCount, 1, "Exactly one Telegram message dispatched");
    } finally {
      globalThis.__telegram_fetch = originalFetch;
    }
  });

  it("synchronizes disk ledger on every evaluation cycle to prevent duplicate alert for disk-persisted tickets", async () => {
    const originalFetch = globalThis.__telegram_fetch;
    let messageCount = 0;
    const testTicket = 88801;
    const existingMap = loadPersistedTicketMessageMap();

    try {
      globalThis.__telegram_fetch = (async (_url: any, _init: any) => {
        messageCount++;
        return new Response(JSON.stringify({ ok: true, result: { message_id: 400 + messageCount } }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as any;

      const tgConfig = {
        enabled: true,
        botToken: "123456:mock-token",
        chatIds: ["-1003743019919"],
        notifyTradeOpening: true,
        requireBothTpSlToNotify: false,
        showPositionChart: false,
      } as any;

      // Baseline sync
      await processMt5WebhookPayload(
        {
          account: { login: 12345678, balance: 10000, equity: 10000 } as any,
          positions: [],
          history: [],
        },
        tgConfig
      );

      // Write ticket 88801 directly to disk ledger as already notified in prior session/worker
      const testMap = new Map(existingMap);
      testMap.set(testTicket, new Map([["-1003743019919", 777]]));
      savePersistedTicketMessageMap(testMap);

      // In-memory state does not know about 88801 yet
      globalThis.__mt5_service_state?.notifiedOpeningTickets.delete(testTicket);

      const payload: Mt5WebhookPayload = {
        account: { login: 12345678, balance: 10000, equity: 10000 } as any,
        positions: [
          {
            ticket: testTicket,
            symbol: "EURUSD",
            type: "BUY",
            volume: 0.5,
            openPrice: 1.08,
            currentPrice: 1.085,
            sl: 1.075,
            tp: 1.09,
            profit: 25,
            openTime: new Date().toISOString(),
          },
        ],
        history: [],
      };

      const res = await processMt5WebhookPayload(payload, tgConfig);
      assert.equal(res.openedTradesNotified, 0, "Ticket in disk ledger must not trigger opening alert");
      assert.equal(messageCount, 0, "No Telegram message dispatched for disk-persisted ticket");
    } finally {
      globalThis.__telegram_fetch = originalFetch;
      // Clean up test ticket from disk
      existingMap.delete(testTicket);
      savePersistedTicketMessageMap(existingMap);
    }
  });

  it("prevents duplicate notification on subsequent ticks after zero-to-valid SL/TP transition", async () => {
    const originalFetch = globalThis.__telegram_fetch;
    let messageCount = 0;
    const testTicket = 99202;

    try {
      globalThis.__telegram_fetch = (async (_url: any, _init: any) => {
        messageCount++;
        return new Response(JSON.stringify({ ok: true, result: { message_id: 500 + messageCount } }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as any;

      const tgConfig = {
        enabled: true,
        botToken: "123456:mock-token",
        chatIds: ["-1003743019919"],
        notifyTradeOpening: true,
        notifySlModifications: true,
        notifyTpModifications: true,
        requireBothTpSlToNotify: true,
        showPositionChart: false,
      } as any;

      // Baseline sync
      await processMt5WebhookPayload(
        {
          account: { login: 12345678, balance: 10000, equity: 10000 } as any,
          positions: [],
          history: [],
        },
        tgConfig
      );

      // Tick 1: Trade opened with sl=0, tp=0 (skipped due to requireBothTpSlToNotify)
      const res1 = await processMt5WebhookPayload(
        {
          account: { login: 12345678, balance: 10000, equity: 10000 } as any,
          positions: [
            {
              ticket: testTicket,
              symbol: "XAUUSD.x",
              type: "SELL",
              volume: 0.04,
              openPrice: 5300.0,
              currentPrice: 5301.0,
              sl: 0,
              tp: 0,
              profit: -4,
              openTime: new Date().toISOString(),
            },
          ],
          history: [],
        },
        tgConfig
      );
      assert.equal(res1.openedTradesNotified, 0, "Tick 1: sl=0, tp=0 skipped");
      assert.equal(messageCount, 0, "No telegram message on tick 1");

      // Tick 2: User sets SL=5337.8, TP=5275.0 (dispatches opened trade message)
      const res2 = await processMt5WebhookPayload(
        {
          account: { login: 12345678, balance: 10000, equity: 10000 } as any,
          positions: [
            {
              ticket: testTicket,
              symbol: "XAUUSD.x",
              type: "SELL",
              volume: 0.04,
              openPrice: 5300.0,
              currentPrice: 5301.0,
              sl: 5337.8,
              tp: 5275.0,
              profit: -4,
              openTime: new Date().toISOString(),
            },
          ],
          history: [],
        },
        tgConfig
      );
      assert.equal(res2.openedTradesNotified, 1, "Tick 2: Dispatches 1 opened trade notification");
      assert.equal(res2.slTpModifiedNotified, 0, "Tick 2: Section 3 must NOT trigger in same cycle");
      assert.equal(messageCount, 1, "Exactly 1 Telegram message dispatched so far");

      // Tick 3: 1 second later, next payload arrives with the exact same position
      const res3 = await processMt5WebhookPayload(
        {
          account: { login: 12345678, balance: 10000, equity: 10000 } as any,
          positions: [
            {
              ticket: testTicket,
              symbol: "XAUUSD.x",
              type: "SELL",
              volume: 0.04,
              openPrice: 5300.0,
              currentPrice: 5300.5,
              sl: 5337.8,
              tp: 5275.0,
              profit: 2,
              openTime: new Date().toISOString(),
            },
          ],
          history: [],
        },
        tgConfig
      );
      assert.equal(res3.openedTradesNotified, 0, "Tick 3: Must NOT re-notify opening");
      assert.equal(res3.slTpModifiedNotified, 0, "Tick 3: Must NOT trigger SL/TP modification alert");
      assert.equal(messageCount, 1, "Still exactly 1 Telegram message total (NO duplicate message 587)");
    } finally {
      globalThis.__telegram_fetch = originalFetch;
    }
  });

  it("dispatches text message only when in-place edit is not available during SL/TP modification", async () => {
    const originalFetch = globalThis.__telegram_fetch;
    const sentUrls: string[] = [];
    const testTicket = 99303;

    try {
      globalThis.__telegram_fetch = (async (url: any, _init: any) => {
        sentUrls.push(String(url));
        return new Response(JSON.stringify({ ok: true, result: { message_id: 600 + sentUrls.length } }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as any;

      const tgConfig = {
        enabled: true,
        botToken: "123456:mock-token",
        chatIds: ["-1003743019919"],
        notifyTradeOpening: true,
        notifySlModifications: true,
        notifyTpModifications: true,
        editMessageOnSlTpChange: false, // In-place edit disabled -> tests fallback path
        showPositionChart: true,
      } as any;

      // Baseline sync
      await processMt5WebhookPayload(
        {
          account: { login: 12345678, balance: 10000, equity: 10000 } as any,
          positions: [],
          history: [],
        },
        tgConfig
      );

      // Open trade with SL/TP
      await processMt5WebhookPayload(
        {
          account: { login: 12345678, balance: 10000, equity: 10000 } as any,
          positions: [
            {
              ticket: testTicket,
              symbol: "XAUUSD.x",
              type: "BUY",
              volume: 0.1,
              openPrice: 2000.0,
              currentPrice: 2001.0,
              sl: 1990.0,
              tp: 2020.0,
              profit: 10,
              openTime: new Date().toISOString(),
            },
          ],
          history: [],
        },
        tgConfig
      );

      // Clear URLs from opening trade
      sentUrls.length = 0;

      // Genuine modification: Move SL from 1990.0 to 1995.0
      const res = await processMt5WebhookPayload(
        {
          account: { login: 12345678, balance: 10000, equity: 10000 } as any,
          positions: [
            {
              ticket: testTicket,
              symbol: "XAUUSD.x",
              type: "BUY",
              volume: 0.1,
              openPrice: 2000.0,
              currentPrice: 2002.0,
              sl: 1995.0,
              tp: 2020.0,
              profit: 20,
              openTime: new Date().toISOString(),
            },
          ],
          history: [],
        },
        tgConfig
      );

      assert.equal(res.slTpModifiedNotified, 1, "Exactly 1 SL modification notified");
      assert.equal(sentUrls.length, 1, "Exactly 1 message dispatched");
      assert.ok(
        sentUrls[0].includes("sendMessage"),
        `Fallback must call sendMessage, never sendPhoto. Called: ${sentUrls[0]}`
      );
      assert.ok(
        !sentUrls[0].includes("sendPhoto"),
        "Fallback must NEVER call sendPhoto for SL modification"
      );
    } finally {
      globalThis.__telegram_fetch = originalFetch;
    }
  });
  it("prevents duplicate alerts when multiple parallel callers evaluate the same trade opening concurrently", async () => {
    const originalFetch = globalThis.__telegram_fetch;
    const sentDispatches: Array<{ url: string; body?: string }> = [];
    const testTicket = 88801;

    try {
      globalThis.__telegram_recent_dispatches?.clear();
      globalThis.__telegram_fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        sentDispatches.push({ url, body: init?.body ? String(init.body) : undefined });
        return new Response(
          JSON.stringify({ ok: true, result: { message_id: 888000 + sentDispatches.length } }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      };

      const tgConfig = {
        enabled: true,
        botToken: "123456:mock-token",
        chatIds: ["-1003743019919"],
        notifyTradeOpening: true,
        notifyTradeClosing: true,
        notifySlModifications: true,
        notifyTpModifications: true,
        showPositionChart: false,
      } as unknown as TelegramNotificationConfig;

      const mockAccount = {
        login: 12345678,
        broker: "Demo",
        server: "Demo-Server",
        currency: "USD",
        balance: 10000,
        equity: 10000,
        margin: 0,
        freeMargin: 10000,
        marginLevel: 0,
        floatingProfit: 0,
        leverage: 100,
        isLive: false,
        lastUpdated: new Date().toISOString(),
      };

      // Baseline sync to establish connection
      await processMt5WebhookPayload(
        {
          account: mockAccount,
          positions: [],
          history: [],
        },
        tgConfig
      );

      // 5 concurrent calls arriving at the exact same millisecond with the newly opened position
      const concurrentPayload: Mt5WebhookPayload = {
        account: mockAccount,
        positions: [
          {
            ticket: testTicket,
            symbol: "XAUUSD.x",
            type: "BUY",
            volume: 0.1,
            openPrice: 2400.0,
            currentPrice: 2401.0,
            sl: 2390.0,
            tp: 2420.0,
            profit: 10,
            swap: 0,
            commission: 0,
            openTime: new Date().toISOString(),
          },
        ],
        history: [],
      };

      const results = await Promise.all([
        processMt5WebhookPayload(concurrentPayload, tgConfig),
        processMt5WebhookPayload(concurrentPayload, tgConfig),
        processMt5WebhookPayload(concurrentPayload, tgConfig),
        processMt5WebhookPayload(concurrentPayload, tgConfig),
        processMt5WebhookPayload(concurrentPayload, tgConfig),
      ]);

      const totalOpenedNotified = results.reduce((sum, r) => sum + r.openedTradesNotified, 0);
      assert.equal(totalOpenedNotified, 1, "Exactly 1 call reports openedTradesNotified = 1");
      assert.equal(sentDispatches.length, 1, "Exactly 1 Telegram HTTP call made across all 5 concurrent calls");
    } finally {
      globalThis.__telegram_fetch = originalFetch;
    }
  });

  it("does not spawn duplicate timers or leak when ensureMt5BackgroundWorkerStarted is called rapidly", async () => {

    const workerState = globalThis.__mt5_background_worker;
    assert.ok(workerState, "workerState exists");

    // Clear any existing timer
    if (workerState.intervalId) {
      clearTimeout(workerState.intervalId);
      workerState.intervalId = undefined;
    }
    workerState.started = true;
    workerState.isTickScheduled = false;
    workerState.pendingReschedule = false;
    workerState.telegramConfigStr = "{}";

    // Simulate worker actively processing a tick
    workerState.isProcessing = true;

    // Directly calling scheduleNextAdaptiveTick while processing must defer reschedule without timer
    scheduleNextAdaptiveTick();
    assert.equal(workerState.intervalId, undefined, "No timer leaked while isProcessing is true");
    assert.equal(workerState.pendingReschedule, true, "pendingReschedule flag set to true");

    // Calling ensureMt5BackgroundWorkerStarted with new config while processing must also keep timer clear
    const newTgStr = JSON.stringify({ enabled: true, botToken: "456:def", chatIds: ["999"] });
    await ensureMt5BackgroundWorkerStarted(workerState.endpoint, workerState.apiKey, newTgStr, 1.0);
    assert.equal(workerState.intervalId, undefined, "No timer leaked after ensureMt5BackgroundWorkerStarted");
    assert.equal(workerState.pendingReschedule, true, "pendingReschedule remains true");

    // Clean up
    workerState.isProcessing = false;
    workerState.pendingReschedule = false;
  });

  it("prevents autoRefreshSec ping-pong between oscillating passive polls while honoring explicit updates", async () => {
    const workerState = globalThis.__mt5_background_worker;
    assert.ok(workerState, "workerState exists");

    const origStarted = workerState.started;
    const origProcessing = workerState.isProcessing;
    const origAutoRefresh = workerState.autoRefreshSec;
    const origUpdatedAt = workerState.lastAutoRefreshUpdatedAt;
    const origExplicitAt = workerState.lastExplicitAutoRefreshAt;
    const origSeenAt = workerState.lastCurrentRefreshSeenAt;

    try {
      workerState.started = true;
      workerState.isProcessing = true; // prevent scheduling background timers during test
      workerState.autoRefreshSec = 1;
      workerState.lastAutoRefreshUpdatedAt = 0;
      workerState.lastExplicitAutoRefreshAt = 0;
      workerState.lastCurrentRefreshSeenAt = 0;

      // Passive faster poll (0.5s) overrides slower passive default (1s) once
      await ensureMt5BackgroundWorkerStarted(workerState.endpoint, workerState.apiKey, undefined, 0.5, "poll");
      assert.equal(workerState.autoRefreshSec, 0.5, "Adopts faster active poll 0.5s");

      // Alternating slower passive polls (1s) must NOT flap back and forth
      await ensureMt5BackgroundWorkerStarted(workerState.endpoint, workerState.apiKey, undefined, 1, "poll");
      assert.equal(workerState.autoRefreshSec, 0.5, "Ignores slower passive 1s poll while 0.5s is active");

      await ensureMt5BackgroundWorkerStarted(workerState.endpoint, workerState.apiKey, undefined, 0.5, "poll");
      await ensureMt5BackgroundWorkerStarted(workerState.endpoint, workerState.apiKey, undefined, 1, "poll");
      assert.equal(workerState.autoRefreshSec, 0.5, "Remains stable at 0.5s across alternating passive polls");

      // Explicit user update (e.g. clicking 2s or Off) must take effect immediately
      await ensureMt5BackgroundWorkerStarted(workerState.endpoint, workerState.apiKey, undefined, 2, "explicit");
      assert.equal(workerState.autoRefreshSec, 2, "Explicit user update applies immediately");

      // Even a faster passive poll (0.5s) must not override a recent explicit user update
      await ensureMt5BackgroundWorkerStarted(workerState.endpoint, workerState.apiKey, undefined, 0.5, "poll");
      assert.equal(workerState.autoRefreshSec, 2, "Passive poll respects recent explicit selection");
    } finally {
      workerState.started = origStarted;
      workerState.isProcessing = origProcessing;
      workerState.pendingReschedule = false;
      workerState.autoRefreshSec = origAutoRefresh;
      workerState.lastAutoRefreshUpdatedAt = origUpdatedAt;
      workerState.lastExplicitAutoRefreshAt = origExplicitAt;
      workerState.lastCurrentRefreshSeenAt = origSeenAt;
    }
  });
});
