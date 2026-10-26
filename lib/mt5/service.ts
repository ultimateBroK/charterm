import { existsSync, readFileSync, writeFileSync, mkdirSync, unlinkSync } from "node:fs";
import path from "node:path";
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
  sendTelegramPhotoToAll,
  getTelegramChatIds,
  editTelegramMessage,
  editTelegramPhotoMedia,
  formatTradeOpenedMessage,
  formatTradeClosedMessage,
  formatSlTpModifiedMessage,
  formatMarginCallWarningMessage,
} from "@/lib/telegram/bot";
import { renderPositionChartPng, clearChartRendererCache } from "@/lib/telegram/chart-renderer";
import { loadRuntimeMcpConfig } from "./runtime-config";

// Disk persistence for Telegram ticket -> messageId map so it survives
// server restarts / shutdowns.
export function getTicketMessagesPath(): string {
  return path.join(process.cwd(), "data", "mt5", "mt5-ticket-messages.json");
}
const TICKET_MESSAGES_PATH = getTicketMessagesPath();

export function loadPersistedTicketMessageMap(): Map<number, Map<string, number>> {
  const map = new Map<number, Map<string, number>>();
  const canonicalPath = getTicketMessagesPath();
  const legacyPath = path.join(process.cwd(), ".data", "mt5-ticket-messages.json");

  try {
    let legacyObj: Record<string, Record<string, number>> = {};
    if (existsSync(legacyPath)) {
      try {
        legacyObj = JSON.parse(readFileSync(legacyPath, "utf-8")) as Record<string, Record<string, number>>;
      } catch (err) {
        console.error("[MT5 Service] Failed to read legacy ticket messages:", err);
      }
    }

    let canonicalObj: Record<string, Record<string, number>> = {};
    if (existsSync(canonicalPath)) {
      try {
        canonicalObj = JSON.parse(readFileSync(canonicalPath, "utf-8")) as Record<string, Record<string, number>>;
      } catch (err) {
        console.error("[MT5 Service] Failed to read canonical ticket messages:", err);
      }
    }

    // Merge: canonical takes precedence, but any ticket/chat from legacy is merged in
    const mergedObj: Record<string, Record<string, number>> = { ...legacyObj };
    for (const [ticketStr, chatMap] of Object.entries(canonicalObj)) {
      mergedObj[ticketStr] = {
        ...(mergedObj[ticketStr] || {}),
        ...chatMap,
      };
    }

    // Convert to map
    for (const [ticketStr, chatMapObj] of Object.entries(mergedObj)) {
      const ticket = Number(ticketStr);
      if (Number.isNaN(ticket)) continue;
      const chatMap = new Map<string, number>();
      for (const [cId, msgId] of Object.entries(chatMapObj)) {
        chatMap.set(cId, Number(msgId));
      }
      map.set(ticket, chatMap);
    }

    // If legacy file existed, migrate to canonical and remove legacy to eliminate split-brain
    if (existsSync(legacyPath)) {
      const dir = path.dirname(canonicalPath);
      if (!existsSync(dir)) {
        mkdirSync(dir, { recursive: true });
      }
      writeFileSync(canonicalPath, JSON.stringify(mergedObj, null, 2), "utf-8");
      try {
        unlinkSync(legacyPath);
      } catch {
        writeFileSync(legacyPath, "{}", "utf-8");
      }
    }
  } catch (err) {
    console.error("[MT5 Service] Failed to load persisted ticket message map:", err);
  }
  return map;
}

export function savePersistedTicketMessageMap(map: Map<number, Map<string, number>>): void {
  try {
    const dir = path.dirname(TICKET_MESSAGES_PATH);
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
    const obj: Record<string, Record<string, number>> = {};
    for (const [ticket, chatMap] of map.entries()) {
      obj[String(ticket)] = Object.fromEntries(chatMap.entries());
    }
    writeFileSync(TICKET_MESSAGES_PATH, JSON.stringify(obj, null, 2), "utf-8");
  } catch (err) {
    console.error("[MT5 Service] Failed to save persisted ticket message map:", err);
  }
}

// Anchor ALL mutable state to globalThis so it survives Next.js HMR reloads.
// Module-level let/const are reset on every hot-reload, which was the root
// cause of duplicate Telegram notifications.
declare global {
  var __mt5_service_state:
    | {
        currentAccount: Mt5AccountSummary | null;
        currentPositions: Mt5Position[];
        currentHistory: Mt5HistoryTrade[];
        lastMarginWarningSentTime: number;
        hasInitializedSync: boolean;
        hasInitializedTelegramSync: boolean;
        ticketMessageIdMap: Map<number, Map<string, number>>; // ticket -> Map<chatId, messageId>
        notifiedOpeningTickets: Set<number>;
        notifiedClosedTickets: Set<number>;
        chartSentTickets: Set<number>; // tickets whose position chart photo was already pushed
        isNotifying: boolean; // cross-path notification mutex: prevents background worker + webhook from double-sending
      }
    | undefined;
}

const persistedTicketMap = loadPersistedTicketMessageMap();
const initialNotifiedTickets = new Set<number>();
const initialChartSentTickets = new Set<number>();
for (const ticket of persistedTicketMap.keys()) {
  initialNotifiedTickets.add(ticket);
  initialChartSentTickets.add(ticket);
}

if (!globalThis.__mt5_service_state) {
  globalThis.__mt5_service_state = {
    currentAccount: null,
    currentPositions: [],
    currentHistory: [],
    lastMarginWarningSentTime: 0,
    hasInitializedSync: false,
    hasInitializedTelegramSync: false,
    ticketMessageIdMap: persistedTicketMap,
    notifiedOpeningTickets: initialNotifiedTickets,
    notifiedClosedTickets: new Set<number>(),
    chartSentTickets: initialChartSentTickets,
    isNotifying: false,
  };
} else {
  // If state already exists in globalThis (e.g. after HMR/cache reload), ensure any newly loaded persisted tickets are retained
  for (const ticket of persistedTicketMap.keys()) {
    globalThis.__mt5_service_state.notifiedOpeningTickets.add(ticket);
    globalThis.__mt5_service_state.chartSentTickets.add(ticket);
  }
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

  // Cross-path duplicate-notification guard. The background worker polls every
  // 500 ms; the MT5 EA webhook fires concurrently. Both call this function and
  // would both see the same un-notified tickets before either await completes.
  // isNotifying serialises notification evaluation across all callers.
  if (svcState.isNotifying) {
    console.log('[MT5 Service] processMt5WebhookPayload: notification mutex held by another caller — skipping duplicate notification');
    // Still apply state updates synchronously, but skip sending Telegram messages.
    svcState.currentAccount = { ...payload.account, lastUpdated: new Date().toISOString() };
    svcState.currentPositions = payload.positions || [];
    if (payload.history && payload.history.length > 0) svcState.currentHistory = payload.history;
    return {
      success: true,
      openedTradesNotified: 0,
      closedTradesNotified: 0,
      slTpModifiedNotified: 0,
      marginCallNotified: false,
    };
  }
  svcState.isNotifying = true;

  try {
    // Re-read and merge the persisted ticket ledger from disk on every cycle
    const diskTicketMap = loadPersistedTicketMessageMap();
    for (const [ticket, chatMap] of diskTicketMap.entries()) {
      svcState.notifiedOpeningTickets.add(ticket);
      svcState.chartSentTickets.add(ticket);
      if (!svcState.ticketMessageIdMap.has(ticket)) {
        svcState.ticketMessageIdMap.set(ticket, chatMap);
      }
    }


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

  /**
   * Renders and pushes the position chart photo (ENTRY / TP / SL drawn on a
   * black candlestick chart). Rules:
   *   - only when the user enabled `showPositionChart` (default ON)
   *   - ONLY when BOTH TP and SL are set — no levels, no image
   *   - once per ticket (chartSentTickets) — a later TP/SL edit re-pushes
   *     a fresh image only if the first one never went out
   * Data source: Gate TradFi → MetaTrader MarketData MCP fallback. If neither
   * has the symbol, the text notification still goes out, image is skipped.
   */
  const maybeSendPositionChart = async (
    config: TelegramNotificationConfig,
    botToken: string,
    chatIds: string[],
    pos: Mt5Position,
    needsDelay = false
  ): Promise<{ success: boolean; messageIdMap?: Map<string, number> }> => {
    if (config.showPositionChart === false) return { success: false };
    if (pos.sl <= 0 || pos.tp <= 0) return { success: false };
    if (svcState.chartSentTickets.has(pos.ticket)) return { success: false };

    if (needsDelay) await sleep(1100);

    try {
      const runtime = loadRuntimeMcpConfig();
      const png = await renderPositionChartPng(
        pos.symbol,
        {
          type: pos.type,
          openPrice: pos.openPrice,
          sl: pos.sl,
          tp: pos.tp,
          currentPrice: pos.currentPrice,
          volume: pos.volume,
          ticket: pos.ticket,
          openTime: pos.openTime,
        },
        {
          language: config.language === "vi" ? "vi" : "en",
          mtMarketDataKey: runtime.mtMarketDataKey,
          bypassCache: true,
        }
      );
      if (!png) {
        console.warn(
          `[MT5 Service] No price data for ${pos.symbol} — skipping chart image for #${pos.ticket}`
        );
        return { success: false };
      }
      const caption = formatTradeOpenedMessage(config, pos);
      const res = await sendTelegramPhotoToAll(botToken, chatIds, png, caption);
      if (res.success) {
        svcState.chartSentTickets.add(pos.ticket);
        return { success: true, messageIdMap: res.messageIdMap };
      }
      console.warn(
        `[MT5 Service] Chart photo send failed for #${pos.ticket}:`,
        res.errors?.join("; ")
      );
      return { success: false };
    } catch (e) {
      console.error(`[MT5 Service] Chart render failed for #${pos.ticket}:`, e);
      return { success: false };
    }
  };

  let openedNotified = 0;
  let closedNotified = 0;
  let slTpModifiedNotified = 0;
  let marginCallNotified = false;
  const newlyNotifiedTicketsInThisCycle = new Set<number>();
  const targetChatIds = telegramConfig ? getTelegramChatIds(telegramConfig) : [];
  const isTelegramActive = Boolean(
    telegramConfig &&
    (telegramConfig.enabled ?? true) &&
    telegramConfig.botToken &&
    targetChatIds.length > 0
  );

  if (!telegramConfig || !isTelegramActive) {
    svcState.hasInitializedSync = true;
    // Seed pre-existing positions and history into notified sets so they are not spammed when Telegram is later activated
    svcState.currentPositions.forEach((p) => {
      const t = Number(p.ticket);
      svcState.notifiedOpeningTickets.add(t);
      svcState.chartSentTickets.add(t);
    });
    if (svcState.currentHistory.length > 0) {
      svcState.currentHistory.forEach((h) => {
        const t = Number(h.ticket);
        if (!svcState.ticketMessageIdMap.has(t)) {
          svcState.notifiedClosedTickets.add(t);
        }
      });
    }
    return {
      success: true,
      openedTradesNotified: 0,
      closedTradesNotified: 0,
      slTpModifiedNotified: 0,
      marginCallNotified: false,
    };
  }

  const { botToken } = telegramConfig;

  // If this is the initial Telegram sync, set baseline state without alerting pre-existing positions or old untracked history
  if (!svcState.hasInitializedTelegramSync || !svcState.hasInitializedSync) {
    svcState.hasInitializedTelegramSync = true;
    svcState.hasInitializedSync = true;
    svcState.currentPositions.forEach((p) => {
      // Seed pre-existing positions as notified so we don't spam on startup or after cache reset
      const t = Number(p.ticket);
      svcState.notifiedOpeningTickets.add(t);
      svcState.chartSentTickets.add(t);
    });
    if (svcState.currentHistory.length > 0) {
      svcState.currentHistory.forEach((h) => {
        // Do not suppress tickets that our bot announced when opened and is awaiting close alert
        const t = Number(h.ticket);
        if (!svcState.ticketMessageIdMap.has(t)) {
          svcState.notifiedClosedTickets.add(t);
        }
      });
    }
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
      const posTicket = Number(pos.ticket);
      if (!svcState.notifiedOpeningTickets.has(posTicket)) {
        const hasBothTpSl = pos.sl > 0 && pos.tp > 0;
        const requireBoth = telegramConfig.requireBothTpSlToNotify !== false;

        // Skip opening alert if TP and SL are both missing when requireBothTpSlToNotify is enabled
        if (requireBoth && !hasBothTpSl) {
          continue;
        }

        // Optimistically pre-reserve ticket immediately to close the in-flight network/render window
        svcState.notifiedOpeningTickets.add(posTicket);

        if (openedNotified > 0) await sleep(1100); // Rate-limit guard
        const msg = formatTradeOpenedMessage(telegramConfig, pos);

        let sentSuccess = false;

        // First attempt: try sending photo with caption if chart feature is enabled and TP & SL are present
        if (telegramConfig.showPositionChart !== false && hasBothTpSl) {
          const chartRes = await maybeSendPositionChart(telegramConfig, botToken, targetChatIds, pos, false);
          if (chartRes.success) {
            sentSuccess = true;
            if (!svcState.ticketMessageIdMap.has(posTicket)) {
              svcState.ticketMessageIdMap.set(posTicket, new Map());
            }
            const ticketMap = svcState.ticketMessageIdMap.get(posTicket)!;
            chartRes.messageIdMap?.forEach((msgId: number, cId: string) => {
              ticketMap.set(cId, msgId);
            });
            savePersistedTicketMessageMap(svcState.ticketMessageIdMap);
            newlyNotifiedTicketsInThisCycle.add(posTicket);
            openedNotified++;
          }
        }

        // Fallback: send text-only message if photo was not sent (chart disabled, missing TP/SL, no market data, or photo error)
        if (!sentSuccess) {
          const res = await sendTelegramMessageToAll(botToken, targetChatIds, msg);

          if (res.success) {
            sentSuccess = true;
            if (!svcState.ticketMessageIdMap.has(posTicket)) {
              svcState.ticketMessageIdMap.set(posTicket, new Map());
            }
            const ticketMap = svcState.ticketMessageIdMap.get(posTicket)!;
            res.messageIdMap.forEach((msgId, cId) => {
              ticketMap.set(cId, msgId);
            });
            savePersistedTicketMessageMap(svcState.ticketMessageIdMap);
            newlyNotifiedTicketsInThisCycle.add(posTicket);
            openedNotified++;
          }
        }

        // If neither chart nor text fallback succeeded, release optimistic reservation
        if (!sentSuccess) {
          svcState.notifiedOpeningTickets.delete(posTicket);
        }
      }
    }
  }

  // 2. Check Closed Trades (Only notify if position is confirmed in history and not already notified)
  if (telegramConfig.notifyTradeClosing !== false) {
    const currTickets = new Set(svcState.currentPositions.map((p) => Number(p.ticket)));
    const candidateTickets = new Set<number>();

    if (previousPositions.length > 0) {
      for (const p of previousPositions) {
        const t = Number(p.ticket);
        if (!currTickets.has(t) && !svcState.notifiedClosedTickets.has(t)) {
          candidateTickets.add(t);
        }
      }
    }
    // Also include any active tracked tickets from previous session that closed
    for (const rawTicket of svcState.ticketMessageIdMap.keys()) {
      const ticket = Number(rawTicket);
      if (!currTickets.has(ticket) && !svcState.notifiedClosedTickets.has(ticket)) {
        candidateTickets.add(ticket);
      }
    }

    for (const ticket of candidateTickets) {
      // CRITICAL: ALWAYS require a confirmed history record before sending close notification.
      // This is the only authoritative proof that MT5 actually closed the trade.
      // If no historyMatch exists → the position disappeared due to a transient API glitch
      // (positions=[]) → we must NEVER send a false "Trade Closed" notification.
      const historyMatch = svcState.currentHistory.find((h) => Number(h.ticket) === ticket);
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
          `[MT5 Service] Skipping false close for ticket #${ticket}: closeTime="${historyMatch.closeTime}" openTime="${historyMatch.openTime}" closePrice=${historyMatch.closePrice}`
        );
        continue;
      }

      const prevPos = previousPositions.find((p) => Number(p.ticket) === ticket);
      // Enrich history trade with TP/SL from open position if history deal lacks them (MT5 history deals often have sl=0, tp=0)
      const slVal = (historyMatch.sl && historyMatch.sl > 0) ? historyMatch.sl : (prevPos?.sl || 0);
      const tpVal = (historyMatch.tp && historyMatch.tp > 0) ? historyMatch.tp : (prevPos?.tp || 0);

      const enrichedHistoryMatch: Mt5HistoryTrade = {
        ...historyMatch,
        sl: slVal,
        tp: tpVal,
      };

      if (closedNotified > 0 || openedNotified > 0) await sleep(1100); // Rate-limit guard
      const msg = formatTradeClosedMessage(telegramConfig, enrichedHistoryMatch, svcState.currentAccount || undefined);

      // Support replying to opening trade message if recorded in ticketMessageIdMap
      const ticketMap = svcState.ticketMessageIdMap.get(ticket);
      const sendOpts =
        telegramConfig.replyToThread !== false && ticketMap && ticketMap.size > 0
          ? { replyToMessageMap: ticketMap }
          : undefined;

      let sentPhoto = false;
      if (telegramConfig.showPositionChart !== false) {
        try {
          const runtime = loadRuntimeMcpConfig();
          const png = await renderPositionChartPng(
            historyMatch.symbol,
            {
              type: historyMatch.type,
              openPrice: historyMatch.openPrice,
              sl: slVal,
              tp: tpVal,
              currentPrice: historyMatch.closePrice,
              volume: historyMatch.volume,
              ticket: historyMatch.ticket,
              openTime: historyMatch.openTime,
              profit: historyMatch.profit,
              isClosed: true,
            },
            {
              language: telegramConfig.language === "vi" ? "vi" : "en",
              mtMarketDataKey: runtime.mtMarketDataKey,
              sourceNote:
                telegramConfig.language === "vi"
                  ? "Ảnh chốt lệnh · Nguồn Gate / MT5 MCP"
                  : "Closed Trade Chart · Source Gate / MT5 MCP",
              bypassCache: true,
            }
          );

          if (png) {
            const photoRes = await sendTelegramPhotoToAll(botToken, targetChatIds, png, msg, sendOpts);
            if (photoRes.success) {
              sentPhoto = true;
              svcState.notifiedClosedTickets.add(ticket);
              svcState.chartSentTickets.delete(ticket);
              closedNotified++;
              svcState.ticketMessageIdMap.delete(ticket);
              savePersistedTicketMessageMap(svcState.ticketMessageIdMap);
              clearChartRendererCache();
            }
          }
        } catch (err) {
          console.error("[MT5 Service] Error rendering closed trade chart photo:", err);
        }
      }

      // Fallback: send text notification if photo was not sent
      if (!sentPhoto) {
        const res = await sendTelegramMessageToAll(botToken, targetChatIds, msg, sendOpts);
        if (res.success) {
          svcState.notifiedClosedTickets.add(ticket);
          svcState.chartSentTickets.delete(ticket);
          closedNotified++;
          svcState.ticketMessageIdMap.delete(ticket);
          savePersistedTicketMessageMap(svcState.ticketMessageIdMap);
          clearChartRendererCache();
        }
      }
    }
  }

  // 3. Check SL / TP Modifications & Edit Existing Telegram Message In-Place
  if ((telegramConfig.notifySlModifications || telegramConfig.notifyTpModifications) && previousPositions.length > 0) {
    const prevMap = new Map(previousPositions.map((p) => [Number(p.ticket), p]));
    for (const pos of svcState.currentPositions) {
      const posTicket = Number(pos.ticket);

      // Skip tickets newly announced in Section 1 during this cycle
      if (newlyNotifiedTicketsInThisCycle.has(posTicket)) {
        continue;
      }

      const oldPos = prevMap.get(posTicket);
      if (oldPos) {
        // Guard against initial zero-level assignment for trades not yet announced in a prior cycle
        if (oldPos.sl === 0 && oldPos.tp === 0 && !svcState.notifiedOpeningTickets.has(posTicket)) {
          continue;
        }

        const slChanged =
          telegramConfig.notifySlModifications &&
          Math.abs((oldPos.sl || 0) - (pos.sl || 0)) > 0.00001;
        const tpChanged =
          telegramConfig.notifyTpModifications &&
          Math.abs((oldPos.tp || 0) - (pos.tp || 0)) > 0.00001;

        if (slChanged || tpChanged) {
          const ticketMap = svcState.ticketMessageIdMap.get(posTicket);
          const editInPlaceConfig = telegramConfig.editMessageOnSlTpChange !== false;
          const showChart = telegramConfig.showPositionChart !== false;

          let editedInPlace = false;
          const updatedMsg = formatTradeOpenedMessage(telegramConfig, pos);

          // Render updated chart photo with new TP/SL levels
          let newPng: Buffer | null = null;
          if (showChart && pos.sl > 0 && pos.tp > 0) {
            try {
              const runtime = loadRuntimeMcpConfig();
              newPng = await renderPositionChartPng(
                pos.symbol,
                {
                  type: pos.type,
                  openPrice: pos.openPrice,
                  sl: pos.sl,
                  tp: pos.tp,
                  currentPrice: pos.currentPrice,
                  volume: pos.volume,
                  ticket: posTicket,
                  openTime: pos.openTime,
                },
                {
                  language: telegramConfig.language === "vi" ? "vi" : "en",
                  mtMarketDataKey: runtime.mtMarketDataKey,
                  bypassCache: true,
                }
              );
            } catch (err) {
              console.error(`[MT5 Service] Error rendering updated chart for #${posTicket}:`, err);
            }
          }

          if (editInPlaceConfig && ticketMap && ticketMap.size > 0) {
            // Edit original trade opened message directly in place with new photo & caption!
            for (const [cId, messageId] of ticketMap.entries()) {
              if (!targetChatIds.includes(cId)) continue; // Skip channels that are currently unchecked/disabled!
              if (slTpModifiedNotified > 0) await sleep(1100);

              let editRes;
              if (newPng) {
                editRes = await editTelegramPhotoMedia(botToken, cId, messageId, newPng, updatedMsg);
              } else {
                editRes = await editTelegramMessage(botToken, cId, messageId, updatedMsg);
              }

              if (editRes.success) {
                editedInPlace = true;
                svcState.chartSentTickets.add(posTicket);
              }
            }
            if (editedInPlace) {
              slTpModifiedNotified++;
            }
          }

          // Fallback: If edit in-place is disabled OR original messageId is missing (e.g. server restarted):
          // Send updated photo message (or fallback text message detailing the SL/TP change)!
          if (!editedInPlace) {
            if (slTpModifiedNotified > 0 || openedNotified > 0) await sleep(1100);

            let sendSuccess = false;

            const modMsg = formatSlTpModifiedMessage(
              telegramConfig,
              posTicket,
              pos.symbol,
              oldPos.sl,
              pos.sl,
              oldPos.tp,
              pos.tp
            );

            if (newPng) {
              const photoRes = await sendTelegramPhotoToAll(botToken, targetChatIds, newPng, modMsg);
              if (photoRes.success) {
                sendSuccess = true;
                if (!svcState.ticketMessageIdMap.has(posTicket)) {
                  svcState.ticketMessageIdMap.set(posTicket, new Map());
                }
                const ticketMap = svcState.ticketMessageIdMap.get(posTicket)!;
                photoRes.messageIdMap?.forEach((msgId, cId) => ticketMap.set(cId, msgId));
                savePersistedTicketMessageMap(svcState.ticketMessageIdMap);
                svcState.chartSentTickets.add(posTicket);
              }
            }

            if (!sendSuccess) {
              const sendRes = await sendTelegramMessageToAll(botToken, targetChatIds, modMsg);
              if (sendRes.success) {
                sendSuccess = true;
              }
            }

            if (sendSuccess) {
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
  } finally {
    svcState.isNotifying = false;
  }
}
