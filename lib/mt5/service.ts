import type {
  Mt5AccountSummary,
  Mt5Position,
  Mt5HistoryTrade,
  TelegramNotificationConfig,
  Mt5WebhookPayload,
} from "./types";
import {
  sendTelegramMessage,
  sendTelegramMessageToAll,
  getTelegramChatIds,
  editTelegramMessage,
  formatTradeOpenedMessage,
  formatTradeClosedMessage,
  formatSlTpModifiedMessage,
  formatMarginCallWarningMessage,
} from "@/lib/telegram/bot";

// ---------------------------------------------------------------------------
// Anchor ALL mutable state to globalThis so it survives Next.js HMR reloads.
// Module-level let/const are reset on every hot-reload, which was the root
// cause of duplicate Telegram notifications.
// ---------------------------------------------------------------------------
declare global {
  var __mt5_service_state:
    | {
        currentAccount: Mt5AccountSummary | null;
        currentPositions: Mt5Position[];
        currentHistory: Mt5HistoryTrade[];
        lastMarginWarningSentTime: number;
        hasInitializedSync: boolean;
        ticketMessageIdMap: Map<number, Map<string, number>>; // ticket -> Map<chatId, messageId>
        notifiedOpeningTickets: Set<number>;
        notifiedClosedTickets: Set<number>;
      }
    | undefined;
}

if (!globalThis.__mt5_service_state) {
  globalThis.__mt5_service_state = {
    currentAccount: null,
    currentPositions: [],
    currentHistory: [],
    lastMarginWarningSentTime: 0,
    hasInitializedSync: false,
    ticketMessageIdMap: new Map<number, Map<string, number>>(),
    notifiedOpeningTickets: new Set<number>(),
    notifiedClosedTickets: new Set<number>(),
  };
}

// Convenient shorthand alias — always points to the globalThis singleton
const svcState = globalThis.__mt5_service_state;

/**
 * Mock demo data for instant UI preview.
 */
export const MOCK_DEMO_ACCOUNT: Mt5AccountSummary = {
  login: 88492015,
  name: "Prop Firm Demo Account",
  broker: "FTMO / Exness Real Server",
  server: "FTMO-Demo",
  currency: "USD",
  balance: 100000.0,
  equity: 102450.8,
  margin: 1850.0,
  freeMargin: 100600.8,
  marginLevel: 553.78, // %
  floatingProfit: 2450.8,
  leverage: 100,
  isLive: false,
  initialBalance: 100000.0,
  dailyStartingEquity: 100000.0,
  lastUpdated: new Date().toISOString(),
};

export const MOCK_DEMO_POSITIONS: Mt5Position[] = [
  {
    ticket: 1049281,
    symbol: "XAUUSD",
    type: "BUY",
    volume: 1.5,
    openPrice: 2412.5,
    currentPrice: 2428.8,
    sl: 2400.0,
    tp: 2450.0,
    profit: 2445.0,
    swap: -5.2,
    commission: -15.0,
    openTime: new Date(Date.now() - 3600 * 1000 * 3).toISOString(),
    comment: "Gold Scalp EA",
  },
  {
    ticket: 1049285,
    symbol: "EURUSD",
    type: "SELL",
    volume: 2.0,
    openPrice: 1.0890,
    currentPrice: 1.0880,
    sl: 1.0940,
    tp: 1.0820,
    profit: 200.0,
    swap: 2.1,
    commission: -14.0,
    openTime: new Date(Date.now() - 3600 * 1000 * 1).toISOString(),
    comment: "ICT FVG Sell",
  },
];

export const MOCK_DEMO_HISTORY: Mt5HistoryTrade[] = [
  {
    ticket: 1048812,
    symbol: "GBPUSD",
    type: "BUY",
    volume: 1.0,
    openPrice: 1.2780,
    closePrice: 1.2845,
    profit: 650.0,
    swap: -1.5,
    commission: -7.0,
    closeTime: new Date(Date.now() - 3600 * 1000 * 24).toISOString(),
    comment: "London Breakout",
  },
  {
    ticket: 1048850,
    symbol: "XAUUSD",
    type: "SELL",
    volume: 0.8,
    openPrice: 2435.0,
    closePrice: 2420.0,
    profit: 1200.0,
    swap: -5.0,
    commission: -8.0,
    closeTime: new Date(Date.now() - 3600 * 1000 * 36).toISOString(),
    comment: "Sweep High FVG",
  },
];

/**
 * Gets active MT5 Account summary (Live or Demo fallback).
 */
export function getMt5AccountSummary(): Mt5AccountSummary {
  return svcState.currentAccount || MOCK_DEMO_ACCOUNT;
}

/**
 * Gets open positions (Live or Demo fallback).
 */
export function getMt5Positions(): Mt5Position[] {
  return svcState.currentPositions.length > 0 || svcState.currentAccount
    ? svcState.currentPositions
    : MOCK_DEMO_POSITIONS;
}

/**
 * Gets history trades (Live or Demo fallback).
 */
export function getMt5History(): Mt5HistoryTrade[] {
  return svcState.currentHistory.length > 0 || svcState.currentAccount
    ? svcState.currentHistory
    : MOCK_DEMO_HISTORY;
}

/**
 * Process incoming Webhook Payload from MT5 Read-Only EA or MCP Server.
 * Evaluates trade diffs and sends Telegram notifications if enabled.
 * NOTE: All mutable state lives in globalThis.__mt5_service_state (svcState)
 * so it survives Next.js HMR module reloads and is truly singleton.
 */
export async function processMt5WebhookPayload(
  payload: Mt5WebhookPayload,
  telegramConfig?: TelegramNotificationConfig
): Promise<{
  success: boolean;
  openedTradesNotified: number;
  closedTradesNotified: number;
  slTpModifiedNotified: number;
  marginCallNotified: boolean;
}> {
  const previousPositions = svcState.currentPositions;

  // Update in-memory cache
  svcState.currentAccount = {
    ...payload.account,
    lastUpdated: new Date().toISOString(),
  };
  svcState.currentPositions = payload.positions || [];

  // CRITICAL: Only overwrite currentHistory if the new payload actually has records.
  // If MT5 MCP returns history=[] due to a transient glitch, we preserve the last
  // known history. Overwriting with [] was the root cause of false "Trade Closed" alerts.
  if (payload.history && payload.history.length > 0) {
    svcState.currentHistory = payload.history;
  }

  if (svcState.currentAccount && svcState.currentHistory.length > 0) {
    const totalRealized = svcState.currentHistory.reduce(
      (acc, h) => acc + (h.profit || 0) + (h.swap || 0) + (h.commission || 0),
      0
    );
    svcState.currentAccount.totalRealizedProfit = parseFloat(totalRealized.toFixed(2));
    svcState.currentAccount.initialBalance = parseFloat((svcState.currentAccount.balance - totalRealized).toFixed(2));
  }

  /** Small helper to avoid Telegram rate-limit (1 msg/sec per chat). */
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  let openedNotified = 0;
  let closedNotified = 0;
  let slTpModifiedNotified = 0;
  let marginCallNotified = false;

  const targetChatIds = telegramConfig ? getTelegramChatIds(telegramConfig) : [];

  if (!telegramConfig || !telegramConfig.enabled || !telegramConfig.botToken || targetChatIds.length === 0) {
    svcState.hasInitializedSync = true;
    return {
      success: true,
      openedTradesNotified: 0,
      closedTradesNotified: 0,
      slTpModifiedNotified: 0,
      marginCallNotified: false,
    };
  }

  const { botToken } = telegramConfig;

  // If this is the initial server sync, set baseline state without alerting pre-existing positions
  if (!svcState.hasInitializedSync) {
    svcState.hasInitializedSync = true;
    svcState.currentPositions.forEach((p) => {
      // Seed pre-existing positions as notified so we don't spam on startup
      svcState.notifiedOpeningTickets.add(p.ticket);
    });
    return {
      success: true,
      openedTradesNotified: 0,
      closedTradesNotified: 0,
      slTpModifiedNotified: 0,
      marginCallNotified: false,
    };
  }

  // 1. Check Trade Opening Notifications
  if (telegramConfig.notifyTradeOpening) {
    for (const pos of svcState.currentPositions) {
      if (!svcState.notifiedOpeningTickets.has(pos.ticket)) {
        const hasBothTpSl = pos.sl > 0 && pos.tp > 0;
        const requireBoth = telegramConfig.requireBothTpSlToNotify !== false;

        // If user configured to require BOTH TP & SL set, wait until EA populates both sl > 0 and tp > 0
        if (requireBoth && !hasBothTpSl) {
          continue; // Skip for now, will notify on subsequent poll when EA sets TP & SL
        }

        if (openedNotified > 0) await sleep(1100); // Rate-limit guard
        const msg = formatTradeOpenedMessage(telegramConfig, pos);
        const res = await sendTelegramMessageToAll(botToken, targetChatIds, msg);

        if (res.success) {
          if (!svcState.ticketMessageIdMap.has(pos.ticket)) {
            svcState.ticketMessageIdMap.set(pos.ticket, new Map());
          }
          const ticketMap = svcState.ticketMessageIdMap.get(pos.ticket)!;
          res.messageIdMap.forEach((msgId, cId) => {
            ticketMap.set(cId, msgId);
          });
          svcState.notifiedOpeningTickets.add(pos.ticket);
          openedNotified++;
        }
      }
    }
  }

  // 2. Check Closed Trades (Only notify if position is confirmed in history and not already notified)
  if (telegramConfig.notifyTradeClosing && previousPositions.length > 0) {
    const currTickets = new Set(svcState.currentPositions.map((p) => p.ticket));
    const candidateClosed = previousPositions.filter(
      (p) => !currTickets.has(p.ticket) && !svcState.notifiedClosedTickets.has(p.ticket)
    );

    for (const pos of candidateClosed) {
      // CRITICAL: ALWAYS require a confirmed history record before sending close notification.
      // This is the only authoritative proof that MT5 actually closed the trade.
      // If no historyMatch exists → the position disappeared due to a transient API glitch
      // (positions=[]) → we must NEVER send a false "Trade Closed" notification.
      const historyMatch = svcState.currentHistory.find((h) => h.ticket === pos.ticket);
      if (!historyMatch) {
        // No confirmed close in MT5 history — skip entirely, do NOT alert
        continue;
      }

      // Second-layer guard: verify the history record is a genuine close deal.
      // MT5 may include "entry IN" deals with closeTime == openTime or no closePrice.
      // A genuine close MUST have: a non-empty closeTime different from openTime, AND closePrice > 0.
      const isGenuineClose =
        historyMatch.closeTime &&
        historyMatch.closeTime.length > 0 &&
        historyMatch.closeTime !== (historyMatch.openTime || "") &&
        (historyMatch.closePrice ?? 0) > 0;

      if (!isGenuineClose) {
        // History record looks like an "entry IN" deal, not a close — skip
        console.warn(
          `[MT5 Service] Skipping false close for ticket #${pos.ticket}: closeTime="${historyMatch.closeTime}" openTime="${historyMatch.openTime}" closePrice=${historyMatch.closePrice}`
        );
        continue;
      }

      if (closedNotified > 0 || openedNotified > 0) await sleep(1100); // Rate-limit guard
      const msg = formatTradeClosedMessage(telegramConfig, historyMatch, svcState.currentAccount || undefined);
      const res = await sendTelegramMessageToAll(botToken, targetChatIds, msg);

      if (res.success) {
        svcState.notifiedClosedTickets.add(pos.ticket);
        closedNotified++;
        svcState.ticketMessageIdMap.delete(pos.ticket);
      }
    }
  }

  // 3. Check SL / TP Modifications & Edit Existing Telegram Message In-Place
  if ((telegramConfig.notifySlModifications || telegramConfig.notifyTpModifications) && previousPositions.length > 0) {
    const prevMap = new Map(previousPositions.map((p) => [p.ticket, p]));
    for (const pos of svcState.currentPositions) {
      const oldPos = prevMap.get(pos.ticket);
      if (oldPos && svcState.notifiedOpeningTickets.has(pos.ticket)) {
        const slChanged = oldPos.sl !== pos.sl && telegramConfig.notifySlModifications;
        const tpChanged = oldPos.tp !== pos.tp && telegramConfig.notifyTpModifications;

        if (slChanged || tpChanged) {
          const ticketMap = svcState.ticketMessageIdMap.get(pos.ticket);
          if (ticketMap && ticketMap.size > 0) {
            // Edit original trade opened message directly in place across channels!
            const updatedMsg = formatTradeOpenedMessage(telegramConfig, pos);
            for (const [cId, messageId] of ticketMap.entries()) {
              const editRes = await editTelegramMessage(botToken, cId, messageId, updatedMsg);
              if (editRes.success) {
                slTpModifiedNotified++;
              }
            }
          }
        }
      }
    }
  }

  // 4. Check Margin Call Warning (Rate limited to once per 15 minutes)
  const now = Date.now();
  if (
    svcState.currentAccount.marginLevel > 0 &&
    svcState.currentAccount.marginLevel < telegramConfig.marginWarningThresholdPercent &&
    now - svcState.lastMarginWarningSentTime > 15 * 60 * 1000
  ) {
    const msg = formatMarginCallWarningMessage(telegramConfig, svcState.currentAccount);
    await sendTelegramMessageToAll(botToken, targetChatIds, msg);
    svcState.lastMarginWarningSentTime = now;
    marginCallNotified = true;
  }

  return {
    success: true,
    openedTradesNotified: openedNotified,
    closedTradesNotified: closedNotified,
    slTpModifiedNotified: slTpModifiedNotified,
    marginCallNotified: marginCallNotified,
  };
}
