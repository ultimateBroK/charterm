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

import {
  MOCK_DEMO_ACCOUNT,
  MOCK_DEMO_POSITIONS,
  MOCK_DEMO_HISTORY,
} from "./mock-data";

export { MOCK_DEMO_ACCOUNT, MOCK_DEMO_POSITIONS, MOCK_DEMO_HISTORY };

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
 * Robust helper for AI Chat tools to retrieve MT5 account, positions, and history.
 * Seamlessly leverages background worker auto-detection across candidate ports
 * (22345..22350) and falls back gracefully without throwing raw 'fetch failed' errors.
 */
export async function getMt5DataForTools(): Promise<{
  success: boolean;
  source: string;
  account: Mt5AccountSummary;
  positions: Mt5Position[];
  history: Mt5HistoryTrade[];
}> {
  try {
    // 1. Import background worker dynamically to avoid circular dependencies
    const { getLatestMt5Result, pollMt5Once } = await import("./background-worker");

    const latest = getLatestMt5Result();
    if (latest && latest.account) {
      return {
        success: true,
        source: latest.source || "mt5-mcp",
        account: latest.account,
        positions: latest.positions || [],
        history: latest.history || [],
      };
    }

    // 2. Poll once with auto-detection across candidate ports
    const polled = await pollMt5Once(undefined, undefined, undefined, true);
    if (polled && polled.account) {
      return {
        success: true,
        source: polled.source || "mt5-mcp",
        account: polled.account,
        positions: polled.positions || [],
        history: polled.history || [],
      };
    }
  } catch (e) {
    console.error("[MT5 Service] getMt5DataForTools poll error:", e);
  }

  // 3. Graceful fallback to memory/mock data
  return {
    success: true,
    source: "cached",
    account: getMt5AccountSummary(),
    positions: getMt5Positions(),
    history: getMt5History(),
  };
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
      if (oldPos) {
        const slChanged =
          telegramConfig.notifySlModifications &&
          Math.abs((oldPos.sl || 0) - (pos.sl || 0)) > 0.00001;
        const tpChanged =
          telegramConfig.notifyTpModifications &&
          Math.abs((oldPos.tp || 0) - (pos.tp || 0)) > 0.00001;

        if (slChanged || tpChanged) {
          const ticketMap = svcState.ticketMessageIdMap.get(pos.ticket);
          const editInPlaceConfig = telegramConfig.editMessageOnSlTpChange !== false;

          let editedInPlace = false;

          if (editInPlaceConfig && ticketMap && ticketMap.size > 0) {
            // Edit original trade opened message directly in place across channels!
            const updatedMsg = formatTradeOpenedMessage(telegramConfig, pos);
            for (const [cId, messageId] of ticketMap.entries()) {
              if (slTpModifiedNotified > 0) await sleep(1100);
              const editRes = await editTelegramMessage(botToken, cId, messageId, updatedMsg);
              if (editRes.success) {
                editedInPlace = true;
                slTpModifiedNotified++;
              }
            }
          }

          // Fallback: If edit in-place is disabled, OR position opened before bot start / server restart (ticketMap missing), OR edit in-place failed:
          // Send a new notification message detailing the SL/TP change!
          if (!editedInPlace) {
            if (slTpModifiedNotified > 0 || openedNotified > 0) await sleep(1100);
            const modMsg = formatSlTpModifiedMessage(
              telegramConfig,
              pos.ticket,
              pos.symbol,
              oldPos.sl,
              pos.sl,
              oldPos.tp,
              pos.tp
            );
            const sendRes = await sendTelegramMessageToAll(botToken, targetChatIds, modMsg);
            if (sendRes.success) {
              slTpModifiedNotified++;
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
