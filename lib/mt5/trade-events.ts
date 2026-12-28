import type { Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";

export const TRADING_SOUND_EVENT_KINDS = [
  "order_open",
  "tp_hit",
  "sl_hit",
  "manual_close_profit",
  "manual_close_loss",
  "manual_close_be",
  "partial_close",
  "sl_tp_modify",
] as const;

export type TradingSoundEventKind = (typeof TRADING_SOUND_EVENT_KINDS)[number];

export type TradeOrderType =
  | "market"
  | "limit"
  | "chase"
  | "stop_market"
  | "stop_limit"
  | "take_profit_market"
  | "take_profit_limit";

export type TradeOrderStatus =
  | "open"
  | "partially_filled"
  | "filled"
  | "cancelled";

export type Mt5CloseReason = "TP" | "SL" | "MANUAL";

export interface Mt5CloseClassification {
  reason: Mt5CloseReason;
  netProfit: number;
  isWin: boolean;
  isBreakeven: boolean;
}

export interface Mt5TradeEvent {
  seq: number;
  kind: TradingSoundEventKind;
  ticket: number;
  symbol: string;
  direction: "BUY" | "SELL";
  volume: number;
  price: number;
  profit?: number;
  sl?: number;
  tp?: number;
  slChanged?: boolean;
  tpChanged?: boolean;
  venue?: "mt5" | "propr" | "demo";
  volumeLabel?: string;
  orderType?: TradeOrderType;
  orderStatus?: TradeOrderStatus;
  actionLabel?: { en: string; vi: string };
  tpCount?: number;
  slCount?: number;
  timestamp: number;
}

export type Mt5TradeEventPayload = Omit<Mt5TradeEvent, "seq">;

export interface PendingClosedPosition {
  position: Mt5Position;
  disappearedAt: number;
}

const PRICE_EPSILON = 1e-4;
const LEVEL_CHANGE_EPSILON = 1e-6;
const VOLUME_DROP_EPSILON = 1e-6;
const BREAKEVEN_PROFIT_EPSILON = 0.005;
const DEFAULT_PENDING_CLOSE_TTL_MS = 15_000;

/** Infers MT5 order execution type (Limit, Stop, Stop Limit, Chase) from broker comment when available. */
export function inferOrderTypeFromComment(comment?: string): TradeOrderType | undefined {
  if (!comment) return undefined;
  const c = comment.toLowerCase();
  if (/\bstop[\s_-]*limit\b/.test(c)) return "stop_limit";
  if (/\b(?:buy|sell)[\s_-]*limit\b|\blimit\b/.test(c)) return "limit";
  if (/\b(?:buy|sell)[\s_-]*stop\b|\bstop[\s_-]*market\b/.test(c)) return "stop_market";
  if (/\bchase\b|\bgtx\b/.test(c)) return "chase";
  return undefined;
}

/**
 * Classifies how an MT5 trade closed (TP, SL, or Manual) using broker comments
 * first (`[tp]`, `[sl]`, `[so]`), falling back to strict close-price vs SL/TP checks.
 */
export function classifyMt5CloseReason(
  trade: Mt5HistoryTrade | Mt5Position,
): Mt5CloseClassification {
  const netProfit =
    (trade.profit || 0) + (trade.swap || 0) + (trade.commission || 0);
  const isBreakeven = Math.abs(netProfit) < BREAKEVEN_PROFIT_EPSILON;
  const isWin = netProfit >= BREAKEVEN_PROFIT_EPSILON;
  const isBuy = trade.type === "BUY";

  const commentLower =
    "comment" in trade && trade.comment ? trade.comment.toLowerCase() : "";
  const closePrice = "closePrice" in trade ? trade.closePrice || 0 : 0;
  const tp = "tp" in trade && typeof trade.tp === "number" ? trade.tp : 0;
  const sl = "sl" in trade && typeof trade.sl === "number" ? trade.sl : 0;

  let reason: Mt5CloseReason = "MANUAL";

  const isSlComment =
    /\[sl[\s\d.]*\]|^sl(\s+[\d.]+)?$|stop\s*loss|\[so[\s\d.]*\]|^so(\s+[\d.]+)?$|stop\s*out/i.test(
      commentLower,
    );
  const isTpComment =
    /\[tp[\s\d.]*\]|^tp(\s+[\d.]+)?$|take\s*profit/i.test(commentLower);

  if (isSlComment && !isTpComment) {
    reason = "SL";
  } else if (isTpComment && !isSlComment) {
    reason = "TP";
  } else if (isSlComment && isTpComment) {
    reason = netProfit < 0 ? "SL" : "TP";
  } else {
    const checkSlHit = (): boolean => {
      if (sl <= 0 || closePrice <= 0) return false;
      return isBuy
        ? closePrice <= sl + PRICE_EPSILON
        : closePrice >= sl - PRICE_EPSILON;
    };

    const checkTpHit = (): boolean => {
      if (tp <= 0 || closePrice <= 0) return false;
      return isBuy
        ? closePrice >= tp - PRICE_EPSILON
        : closePrice <= tp + PRICE_EPSILON;
    };

    if (netProfit < 0) {
      if (checkSlHit()) reason = "SL";
      else if (checkTpHit()) reason = "TP";
    } else {
      if (checkTpHit()) reason = "TP";
      else if (checkSlHit()) reason = "SL";
    }
  }

  return { reason, netProfit, isWin, isBreakeven };
}

/**
 * Verifies a history record represents a genuine position close rather than an MT5 entry-IN deal.
 */
export function isGenuineMt5Close(history: Mt5HistoryTrade): boolean {
  return Boolean(
    history.closeTime &&
      history.closeTime.length > 0 &&
      history.closeTime !== (history.openTime || "") &&
      (history.closePrice ?? 0) > 0,
  );
}

function buildCloseEvent(
  prevPos: Mt5Position,
  historyMatch: Mt5HistoryTrade,
  now: number,
): Mt5TradeEventPayload {
  const slVal =
    historyMatch.sl && historyMatch.sl > 0 ? historyMatch.sl : prevPos.sl || 0;
  const tpVal =
    historyMatch.tp && historyMatch.tp > 0 ? historyMatch.tp : prevPos.tp || 0;
  const enriched: Mt5HistoryTrade = {
    ...historyMatch,
    sl: slVal,
    tp: tpVal,
  };

  const { reason, netProfit, isWin, isBreakeven } =
    classifyMt5CloseReason(enriched);

  let kind: TradingSoundEventKind;
  if (reason === "TP") {
    kind = "tp_hit";
  } else if (reason === "SL") {
    kind = "sl_hit";
  } else if (isBreakeven) {
    kind = "manual_close_be";
  } else if (isWin) {
    kind = "manual_close_profit";
  } else {
    kind = "manual_close_loss";
  }

  return {
    kind,
    ticket: Number(prevPos.ticket),
    symbol: enriched.symbol,
    direction: enriched.type,
    volume: enriched.volume,
    price: enriched.closePrice,
    profit: Number(netProfit.toFixed(2)),
    sl: slVal || undefined,
    tp: tpVal || undefined,
    timestamp: now,
  };
}

/**
 * Diffs two consecutive MT5 snapshots and returns live trade events.
 * Returns [] when `prevPositions` is null (initial mount/startup) so existing orders never misfire.
 */
export function detectMt5TradeEvents(
  prevPositions: Mt5Position[] | null,
  nextPositions: Mt5Position[],
  nextHistory: Mt5HistoryTrade[],
  options?: {
    seenClosedTickets?: Set<number>;
    pendingClosedPositions?: Map<number, PendingClosedPosition>;
    pendingCloseTtlMs?: number;
    now?: number;
  },
): Mt5TradeEventPayload[] {
  if (!prevPositions) return [];

  const now = options?.now ?? Date.now();
  const seenClosed = options?.seenClosedTickets;
  const pendingClosed = options?.pendingClosedPositions;
  const pendingTtlMs = options?.pendingCloseTtlMs ?? DEFAULT_PENDING_CLOSE_TTL_MS;
  const events: Mt5TradeEventPayload[] = [];

  const prevByTicket = new Map<number, Mt5Position>();
  for (const p of prevPositions) {
    prevByTicket.set(Number(p.ticket), p);
  }

  const nextByTicket = new Map<number, Mt5Position>();
  for (const p of nextPositions) {
    nextByTicket.set(Number(p.ticket), p);
  }

  // 1. Newly opened positions (skip tickets reappearing from a transient pending-close glitch)
  for (const pos of nextPositions) {
    const ticket = Number(pos.ticket);
    if (!prevByTicket.has(ticket)) {
      const wasTransientPending = pendingClosed?.delete(ticket) ?? false;
      if (wasTransientPending) continue;
      const inferredOrderType = inferOrderTypeFromComment(pos.comment);
      events.push({
        kind: "order_open",
        ticket,
        symbol: pos.symbol,
        direction: pos.type,
        volume: pos.volume,
        price: pos.openPrice,
        sl: pos.sl || undefined,
        tp: pos.tp || undefined,
        ...(inferredOrderType ? { orderType: inferredOrderType, orderStatus: "filled" as const } : {}),
        timestamp: now,
      });
    }
  }

  // 2. Closed positions (require authoritative history confirmation; queue delayed history if pendingClosed provided)
  for (const prevPos of prevPositions) {
    const ticket = Number(prevPos.ticket);
    if (nextByTicket.has(ticket)) continue;
    if (seenClosed?.has(ticket)) {
      pendingClosed?.delete(ticket);
      continue;
    }

    const historyMatch = nextHistory.find((h) => Number(h.ticket) === ticket);
    if (!historyMatch || !isGenuineMt5Close(historyMatch)) {
      if (pendingClosed && !pendingClosed.has(ticket)) {
        pendingClosed.set(ticket, { position: prevPos, disappearedAt: now });
      }
      continue;
    }

    seenClosed?.add(ticket);
    pendingClosed?.delete(ticket);
    events.push(buildCloseEvent(prevPos, historyMatch, now));
  }

  // 2b. Resolve previously disappeared positions whose history arrived on a later poll tick
  if (pendingClosed && pendingClosed.size > 0) {
    for (const [ticket, entry] of pendingClosed.entries()) {
      if (nextByTicket.has(ticket) || seenClosed?.has(ticket) || now - entry.disappearedAt > pendingTtlMs) {
        pendingClosed.delete(ticket);
        continue;
      }
      const historyMatch = nextHistory.find((h) => Number(h.ticket) === ticket);
      if (!historyMatch || !isGenuineMt5Close(historyMatch)) continue;
      seenClosed?.add(ticket);
      pendingClosed.delete(ticket);
      events.push(buildCloseEvent(entry.position, historyMatch, now));
    }
  }

  // 3. Partial close & SL/TP modification on positions that remained open
  for (const nextPos of nextPositions) {
    const ticket = Number(nextPos.ticket);
    const prevPos = prevByTicket.get(ticket);
    if (!prevPos) continue;

    if (nextPos.volume < prevPos.volume - VOLUME_DROP_EPSILON) {
      events.push({
        kind: "partial_close",
        ticket,
        symbol: nextPos.symbol,
        direction: nextPos.type,
        volume: Number((prevPos.volume - nextPos.volume).toFixed(4)),
        price: nextPos.currentPrice || nextPos.openPrice,
        profit: Number(
          ((nextPos.profit || 0) + (nextPos.swap || 0) + (nextPos.commission || 0)).toFixed(2),
        ),
        sl: nextPos.sl || undefined,
        tp: nextPos.tp || undefined,
        timestamp: now,
      });
    }

    const slChanged =
      Math.abs((nextPos.sl || 0) - (prevPos.sl || 0)) > LEVEL_CHANGE_EPSILON;
    const tpChanged =
      Math.abs((nextPos.tp || 0) - (prevPos.tp || 0)) > LEVEL_CHANGE_EPSILON;
    if (slChanged || tpChanged) {
      events.push({
        kind: "sl_tp_modify",
        ticket,
        symbol: nextPos.symbol,
        direction: nextPos.type,
        volume: nextPos.volume,
        price: nextPos.currentPrice || nextPos.openPrice,
        sl: nextPos.sl || undefined,
        tp: nextPos.tp || undefined,
        slChanged,
        tpChanged,
        timestamp: now,
      });
    }
  }

  return events;
}

// ── Server-Side In-Memory Event Bus (HMR-safe singleton) ────────────────

const MAX_EVENT_BUFFER = 100;

type TradeEventListener = (event: Mt5TradeEvent) => void;

interface Mt5TradeEventBusState {
  bootId: string;
  seq: number;
  buffer: Mt5TradeEvent[];
  listeners: Set<TradeEventListener>;
}

declare global {
  var __mt5_trade_event_bus: Mt5TradeEventBusState | undefined;
}

function createBootId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function getBus(): Mt5TradeEventBusState {
  if (!globalThis.__mt5_trade_event_bus) {
    globalThis.__mt5_trade_event_bus = {
      bootId: createBootId(),
      seq: 0,
      buffer: [],
      listeners: new Set(),
    };
  }
  return globalThis.__mt5_trade_event_bus;
}

export function getMt5TradeEventBusBootId(): string {
  return getBus().bootId;
}

export function publishMt5TradeEvents(
  payloads: Mt5TradeEventPayload[],
): Mt5TradeEvent[] {
  if (!payloads.length) return [];
  const bus = getBus();
  const published: Mt5TradeEvent[] = [];

  for (const payload of payloads) {
    bus.seq += 1;
    const evt: Mt5TradeEvent = { ...payload, seq: bus.seq };
    bus.buffer.push(evt);
    if (bus.buffer.length > MAX_EVENT_BUFFER) {
      bus.buffer.splice(0, bus.buffer.length - MAX_EVENT_BUFFER);
    }
    published.push(evt);
    for (const listener of bus.listeners) {
      try {
        listener(evt);
      } catch {
        // isolate subscriber errors
      }
    }
  }

  return published;
}

export function subscribeMt5TradeEvents(
  listener: TradeEventListener,
): () => void {
  const bus = getBus();
  bus.listeners.add(listener);
  return () => {
    bus.listeners.delete(listener);
  };
}

export function getMt5TradeEventsSince(sinceSeq: number): Mt5TradeEvent[] {
  const bus = getBus();
  if (!Number.isFinite(sinceSeq) || sinceSeq < 0) return [];
  return bus.buffer.filter((e) => e.seq > sinceSeq);
}

export function getLatestMt5TradeEventSeq(): number {
  return getBus().seq;
}

export function resetMt5TradeEventBusForTest(): void {
  const bus = getBus();
  bus.bootId = createBootId();
  bus.seq = 0;
  bus.buffer = [];
  bus.listeners.clear();
}
