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
export function getNotificationStatePath(): string {
  return path.join(process.cwd(), "data", "mt5", "mt5-notification-state.json");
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

export function loadPersistedNotificationLedger(): {
  ticketMap: Map<number, Map<string, number>>;
  notifiedOpeningTickets: Set<number>;
  notifiedClosedTickets: Set<number>;
  notifiedSlMap: Map<number, number>;
  notifiedTpMap: Map<number, number>;
} {
  const ticketMap = loadPersistedTicketMessageMap();
  const notifiedOpening = new Set<number>();
  const notifiedClosed = new Set<number>();
  const slMap = new Map<number, number>();
  const tpMap = new Map<number, number>();

  for (const ticket of ticketMap.keys()) {
    notifiedOpening.add(ticket);
  }

  const statePath = getNotificationStatePath();
  if (existsSync(statePath)) {
    try {
      const data = JSON.parse(readFileSync(statePath, "utf-8"));
      if (Array.isArray(data.notifiedOpeningTickets)) {
        for (const t of data.notifiedOpeningTickets) notifiedOpening.add(Number(t));
      }
      if (Array.isArray(data.notifiedClosedTickets)) {
        for (const t of data.notifiedClosedTickets) notifiedClosed.add(Number(t));
      }
      if (data.notifiedSlMap && typeof data.notifiedSlMap === "object") {
        for (const [k, v] of Object.entries(data.notifiedSlMap)) {
          slMap.set(Number(k), Number(v));
        }
      }
      if (data.notifiedTpMap && typeof data.notifiedTpMap === "object") {
        for (const [k, v] of Object.entries(data.notifiedTpMap)) {
          tpMap.set(Number(k), Number(v));
        }
      }
    } catch (e) {
      console.error("[MT5 Service] Failed to read notification state ledger:", e);
    }
  }

  return {
    ticketMap,
    notifiedOpeningTickets: notifiedOpening,
    notifiedClosedTickets: notifiedClosed,
    notifiedSlMap: slMap,
    notifiedTpMap: tpMap,
  };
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

    if (globalThis.__mt5_service_state) {
      const statePath = getNotificationStatePath();
      const activeTickets = new Set(map.keys());
      const stateObj = {
        notifiedOpeningTickets: Array.from(activeTickets),
        notifiedClosedTickets: Array.from(globalThis.__mt5_service_state.notifiedClosedTickets ?? []),
        notifiedSlMap: Object.fromEntries(
          Array.from(globalThis.__mt5_service_state.notifiedSlMap?.entries?.() ?? []).filter(([t]) => activeTickets.has(t))
        ),
        notifiedTpMap: Object.fromEntries(
          Array.from(globalThis.__mt5_service_state.notifiedTpMap?.entries?.() ?? []).filter(([t]) => activeTickets.has(t))
        ),
      };
      writeFileSync(statePath, JSON.stringify(stateObj, null, 2), "utf-8");
    }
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
        notifiedSlMap: Map<number, number>; // ticket -> last confirmed SL
        notifiedTpMap: Map<number, number>; // ticket -> last confirmed TP
        notifyingPromise?: Promise<void> | null; // Promise-queue mutex: serialises concurrent processMt5WebhookPayload callers
        inFlightNotifications?: Map<string, number>; // ticket:action -> timestamp (atomic cross-tick lockout)
      }
    | undefined;
}

const initialLedger = loadPersistedNotificationLedger();
const initialChartSentTickets = new Set<number>();
for (const ticket of initialLedger.ticketMap.keys()) {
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
    ticketMessageIdMap: initialLedger.ticketMap,
    notifiedOpeningTickets: initialLedger.notifiedOpeningTickets,
    notifiedClosedTickets: initialLedger.notifiedClosedTickets,
    chartSentTickets: initialChartSentTickets,
    notifiedSlMap: initialLedger.notifiedSlMap,
    notifiedTpMap: initialLedger.notifiedTpMap,
    notifyingPromise: null,
    inFlightNotifications: new Map<string, number>(),
  };
} else {
  // If state already exists in globalThis (e.g. after HMR/cache reload), ensure all collections exist
  if (!globalThis.__mt5_service_state.ticketMessageIdMap) {
    globalThis.__mt5_service_state.ticketMessageIdMap = initialLedger.ticketMap;
  }
  if (!globalThis.__mt5_service_state.notifiedOpeningTickets) {
    globalThis.__mt5_service_state.notifiedOpeningTickets = new Set();
  }
  if (!globalThis.__mt5_service_state.notifiedClosedTickets) {
    globalThis.__mt5_service_state.notifiedClosedTickets = new Set();
  }
  if (!globalThis.__mt5_service_state.chartSentTickets) {
    globalThis.__mt5_service_state.chartSentTickets = new Set();
  }
  if (!globalThis.__mt5_service_state.notifiedSlMap) {
    globalThis.__mt5_service_state.notifiedSlMap = new Map();
  }
  if (!globalThis.__mt5_service_state.notifiedTpMap) {
    globalThis.__mt5_service_state.notifiedTpMap = new Map();
  }
  if (!globalThis.__mt5_service_state.inFlightNotifications) {
    globalThis.__mt5_service_state.inFlightNotifications = new Map();
  }
  if (globalThis.__mt5_service_state.notifyingPromise === undefined) {
    globalThis.__mt5_service_state.notifyingPromise = null;
  }

  // Merge newly loaded persisted tickets
  for (const ticket of initialLedger.ticketMap.keys()) {
    globalThis.__mt5_service_state.notifiedOpeningTickets.add(ticket);
    globalThis.__mt5_service_state.chartSentTickets.add(ticket);
  }
  for (const ticket of initialLedger.notifiedOpeningTickets) {
    globalThis.__mt5_service_state.notifiedOpeningTickets.add(ticket);
  }
  for (const ticket of initialLedger.notifiedClosedTickets) {
    globalThis.__mt5_service_state.notifiedClosedTickets.add(ticket);
  }
  for (const [ticket, sl] of initialLedger.notifiedSlMap) {
    if (!globalThis.__mt5_service_state.notifiedSlMap.has(ticket)) {
      globalThis.__mt5_service_state.notifiedSlMap.set(ticket, sl);
    }
  }
  for (const [ticket, tp] of initialLedger.notifiedTpMap) {
    if (!globalThis.__mt5_service_state.notifiedTpMap.has(ticket)) {
      globalThis.__mt5_service_state.notifiedTpMap.set(ticket, tp);
    }
  }
}
// Convenient shorthand alias — always points to the globalThis singleton
const svcState = globalThis.__mt5_service_state;
function isNotificationInFlight(ticket: number, action: "open" | "close"): boolean {
  if (!svcState.inFlightNotifications) {
    svcState.inFlightNotifications = new Map();
  }
  const key = `${ticket}:${action}`;
  const timestamp = svcState.inFlightNotifications.get(key);
  if (!timestamp) return false;
  const now = Date.now();
  if (now - timestamp < 30_000) {
    return true; // Still locked within 30s window
  }
  svcState.inFlightNotifications.delete(key);
  return false;
}

function markNotificationInFlight(ticket: number, action: "open" | "close"): void {
  if (!svcState.inFlightNotifications) {
    svcState.inFlightNotifications = new Map();
  }
  const key = `${ticket}:${action}`;
  svcState.inFlightNotifications.set(key, Date.now());
}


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
  // Promise-queue mutex: serialises concurrent callers (background worker +
  // webhook route both call this function). Unlike a boolean flag, a Promise
  // chain prevents the TOCTOU window where two macrotask callbacks both enter
  // before either sets the guard. The second caller awaits the first to finish,
  // then runs with up-to-date dedup sets (notifiedOpeningTickets etc.) already
  // mutated by the first caller — guaranteeing no duplicate Telegram sends.
  const prev = svcState.notifyingPromise ?? Promise.resolve();
  const { promise, resolve: resolveNotifying } = Promise.withResolvers<void>();
  svcState.notifyingPromise = promise;
  await prev;

  const previousPositions = svcState.currentPositions;
  try {
    // Re-read and merge the persisted notification ledger from disk on every cycle
    const diskLedger = loadPersistedNotificationLedger();
    for (const [ticket, chatMap] of diskLedger.ticketMap.entries()) {
      svcState.notifiedOpeningTickets.add(ticket);
      svcState.chartSentTickets.add(ticket);
      if (!svcState.ticketMessageIdMap.has(ticket)) {
        svcState.ticketMessageIdMap.set(ticket, chatMap);
      }
    }
    for (const ticket of diskLedger.notifiedOpeningTickets) {
      svcState.notifiedOpeningTickets.add(ticket);
    }
    for (const ticket of diskLedger.notifiedClosedTickets) {
      svcState.notifiedClosedTickets.add(ticket);
    }
    for (const [ticket, sl] of diskLedger.notifiedSlMap.entries()) {
      if (!svcState.notifiedSlMap.has(ticket)) {
        svcState.notifiedSlMap.set(ticket, sl);
      }
    }
    for (const [ticket, tp] of diskLedger.notifiedTpMap.entries()) {
      if (!svcState.notifiedTpMap.has(ticket)) {
        svcState.notifiedTpMap.set(ticket, tp);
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
      const { promise: timeoutPromise, resolve: resolveTimeout } = Promise.withResolvers<null>();
      const timerId = setTimeout(() => {
        console.warn(
          `[MT5 Service] Chart render timed out (>6000ms) for #${pos.ticket} — skipping chart image`
        );
        resolveTimeout(null);
      }, 6000);

      const png = await Promise.race([
        renderPositionChartPng(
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
        ),
        timeoutPromise,
      ]).finally(() => {
        clearTimeout(timerId);
      });
      if (!png) {
        console.warn(
          `[MT5 Service] No price data for ${pos.symbol} — skipping chart image for #${pos.ticket}`
        );
        return { success: false };
      }
      const caption = formatTradeOpenedMessage(config, pos);
      const res = await sendTelegramPhotoToAll(botToken, chatIds, png, caption, { ticket: pos.ticket });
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
    // Only mark positions as notified if they are already tracked in the disk ledger
    svcState.currentPositions.forEach((p) => {
      const t = Number(p.ticket);
      if (diskLedger.ticketMap.has(t) || svcState.ticketMessageIdMap.has(t)) {
        svcState.notifiedOpeningTickets.add(t);
        svcState.chartSentTickets.add(t);
        if (p.sl > 0) svcState.notifiedSlMap.set(t, p.sl);
        if (p.tp > 0) svcState.notifiedTpMap.set(t, p.tp);
      }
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

  // If this is the initial Telegram sync, set baseline state without alerting pre-existing old untracked history
  if (!svcState.hasInitializedTelegramSync || !svcState.hasInitializedSync) {
    svcState.hasInitializedTelegramSync = true;
    svcState.hasInitializedSync = true;
    svcState.currentPositions.forEach((p) => {
      const t = Number(p.ticket);
      if (diskLedger.ticketMap.has(t) || svcState.ticketMessageIdMap.has(t)) {
        svcState.notifiedOpeningTickets.add(t);
        svcState.chartSentTickets.add(t);
        if (p.sl > 0) svcState.notifiedSlMap.set(t, p.sl);
        if (p.tp > 0) svcState.notifiedTpMap.set(t, p.tp);
      }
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
    // Do NOT return early: allow positions with complete TP/SL to proceed to opening notifications
  }

  // 1. Check Trade Opening Notifications
  if (telegramConfig.notifyTradeOpening) {
    for (const pos of svcState.currentPositions) {
      const posTicket = Number(pos.ticket);
      if (!svcState.notifiedOpeningTickets.has(posTicket)) {
        if (isNotificationInFlight(posTicket, "open")) {
          continue;
        }

        const hasBothTpSl = pos.sl > 0 && pos.tp > 0;
        const requireBoth = telegramConfig.requireBothTpSlToNotify !== false;

        // Skip opening alert if TP and SL are both missing when requireBothTpSlToNotify is enabled
        if (requireBoth && !hasBothTpSl) {
          continue;
        }

        // Optimistically pre-reserve ticket immediately to close the in-flight network/render window
        markNotificationInFlight(posTicket, "open");
        svcState.notifiedOpeningTickets.add(posTicket);
        if (pos.sl > 0) svcState.notifiedSlMap.set(posTicket, pos.sl);
        if (pos.tp > 0) svcState.notifiedTpMap.set(posTicket, pos.tp);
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
            svcState.inFlightNotifications?.delete(`${posTicket}:open`);
          }
        }

        // Fallback: send text-only message if photo was not sent (chart disabled, missing TP/SL, no market data, or photo error)
        if (!sentSuccess) {
          const res = await sendTelegramMessageToAll(botToken, targetChatIds, msg, { ticket: posTicket });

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
            svcState.inFlightNotifications?.delete(`${posTicket}:open`);
          }
        }

        // If neither chart nor text fallback succeeded, release optimistic reservation
        if (!sentSuccess) {
          svcState.notifiedOpeningTickets.delete(posTicket);
          svcState.notifiedSlMap.delete(posTicket);
          svcState.notifiedTpMap.delete(posTicket);
          svcState.inFlightNotifications?.delete(`${posTicket}:open`);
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
      if (isNotificationInFlight(ticket, "close")) {
        continue;
      }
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

      // Optimistically pre-reserve closed ticket immediately
      markNotificationInFlight(ticket, "close");
      svcState.notifiedClosedTickets.add(ticket);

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
      const sendOpts = {
        ...(telegramConfig.replyToThread !== false && ticketMap && ticketMap.size > 0
          ? { replyToMessageMap: ticketMap }
          : {}),
        ticket,
      };

      let sentPhoto = false;
      if (telegramConfig.showPositionChart !== false) {
        try {
          const runtime = loadRuntimeMcpConfig();
          const { promise: timeoutPromise, resolve: resolveTimeout } = Promise.withResolvers<null>();
          const timerId = setTimeout(() => {
            console.warn(
              `[MT5 Service] Closed chart render timed out (>6000ms) for #${ticket} — skipping chart image`
            );
            resolveTimeout(null);
          }, 6000);

          const png = await Promise.race([
            renderPositionChartPng(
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
                closeTime: historyMatch.closeTime,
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
            ),
            timeoutPromise,
          ]).finally(() => {
            clearTimeout(timerId);
          });

          if (png) {
            const photoRes = await sendTelegramPhotoToAll(botToken, targetChatIds, png, msg, sendOpts);
            if (photoRes.success) {
              sentPhoto = true;
              svcState.chartSentTickets.delete(ticket);
              svcState.notifiedSlMap.delete(ticket);
              svcState.notifiedTpMap.delete(ticket);
              closedNotified++;
              svcState.ticketMessageIdMap.delete(ticket);
              savePersistedTicketMessageMap(svcState.ticketMessageIdMap);
              clearChartRendererCache();
              svcState.inFlightNotifications?.delete(`${ticket}:close`);
            } else {
              console.warn(
                `[MT5 Service] Closed chart photo send failed for #${ticket}:`,
                photoRes.errors?.join("; ")
              );
            }
          }
        } catch (err) {
          console.error("[MT5 Service] Error rendering closed trade chart photo:", err);
        }
      }

      // Fallback: send text notification if photo was not sent
      let sentText = false;
      if (!sentPhoto) {
        const res = await sendTelegramMessageToAll(botToken, targetChatIds, msg, sendOpts);
        if (res.success) {
          sentText = true;
          svcState.chartSentTickets.delete(ticket);
          svcState.notifiedSlMap.delete(ticket);
          svcState.notifiedTpMap.delete(ticket);
          closedNotified++;
          svcState.ticketMessageIdMap.delete(ticket);
          savePersistedTicketMessageMap(svcState.ticketMessageIdMap);
          clearChartRendererCache();
          svcState.inFlightNotifications?.delete(`${ticket}:close`);
        }
      }
      if (!sentPhoto && !sentText) {
        svcState.notifiedClosedTickets.delete(ticket);
        svcState.inFlightNotifications?.delete(`${ticket}:close`);
      }
    }
  }

  // 3. Check SL / TP Modifications & Edit Existing Telegram Message In-Place
  if ((telegramConfig.notifySlModifications || telegramConfig.notifyTpModifications) && previousPositions.length > 0) {
    for (const pos of svcState.currentPositions) {
      const posTicket = Number(pos.ticket);

      // Skip tickets newly announced in Section 1 during this cycle
      if (newlyNotifiedTicketsInThisCycle.has(posTicket)) {
        continue;
      }

      const lastSl = svcState.notifiedSlMap.get(posTicket);
      const lastTp = svcState.notifiedTpMap.get(posTicket);

      // If SL or TP were never tracked/announced before (e.g. trade just acquired initial SL/TP outside Section 1),
      // record current values and skip modification alert. Initial assignment is not a modification!
      if (typeof lastSl === "undefined" || lastSl === 0) {
        if (pos.sl > 0) svcState.notifiedSlMap.set(posTicket, pos.sl);
      }
      if (typeof lastTp === "undefined" || lastTp === 0) {
        if (pos.tp > 0) svcState.notifiedTpMap.set(posTicket, pos.tp);
      }

      const slChanged =
        Boolean(telegramConfig.notifySlModifications) &&
        typeof lastSl === "number" &&
        lastSl > 0 &&
        pos.sl > 0 &&
        Math.abs(lastSl - pos.sl) > 0.00001;

      const tpChanged =
        Boolean(telegramConfig.notifyTpModifications) &&
        typeof lastTp === "number" &&
        lastTp > 0 &&
        pos.tp > 0 &&
        Math.abs(lastTp - pos.tp) > 0.00001;

      if (slChanged || tpChanged) {
        const ticketMap = svcState.ticketMessageIdMap.get(posTicket);
        const editInPlaceConfig = telegramConfig.editMessageOnSlTpChange !== false;
        const showChart = telegramConfig.showPositionChart !== false;

        let editedInPlace = false;
        const updatedMsg = formatTradeOpenedMessage(telegramConfig, pos);

        // Render updated chart photo with new TP/SL levels ONLY for in-place edit
        let newPng: Buffer | null = null;
        if (showChart && pos.sl > 0 && pos.tp > 0) {
          try {
            const runtime = loadRuntimeMcpConfig();
            const { promise: timeoutPromise, resolve: resolveTimeout } = Promise.withResolvers<null>();
            const timerId = setTimeout(() => {
              console.warn(
                `[MT5 Service] Modified chart render timed out (>6000ms) for #${posTicket} — skipping chart image`
              );
              resolveTimeout(null);
            }, 6000);

            newPng = await Promise.race([
              renderPositionChartPng(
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
              ),
              timeoutPromise,
            ]).finally(() => {
              clearTimeout(timerId);
            });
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
            svcState.notifiedSlMap.set(posTicket, pos.sl);
            svcState.notifiedTpMap.set(posTicket, pos.tp);
            savePersistedTicketMessageMap(svcState.ticketMessageIdMap);
            slTpModifiedNotified++;
          }
        }

        // Fallback: If edit in-place is disabled OR original messageId is missing:
        // Dispatch concise text-only notification detailing the change. NEVER push duplicate chart photos!
        if (!editedInPlace) {
          if (slTpModifiedNotified > 0 || openedNotified > 0) await sleep(1100);

          const modMsg = formatSlTpModifiedMessage(
            telegramConfig,
            posTicket,
            pos.symbol,
            lastSl ?? 0,
            pos.sl,
            lastTp ?? 0,
            pos.tp
          );

          const sendRes = await sendTelegramMessageToAll(botToken, targetChatIds, modMsg, { ticket: posTicket });
          if (sendRes.success) {
            svcState.notifiedSlMap.set(posTicket, pos.sl);
            svcState.notifiedTpMap.set(posTicket, pos.tp);
            savePersistedTicketMessageMap(svcState.ticketMessageIdMap);
            slTpModifiedNotified++;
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
    resolveNotifying();
  }
}
