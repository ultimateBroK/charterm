import type {
  Mt5TradeEventPayload,
  TradeOrderType,
  TradingSoundEventKind,
} from "@/lib/mt5/trade-events";
import { digits, type Order, type Snapshot } from "./demo";

export const DEMO_TRADE_EVENT = "charterm:demo-trade-event";

export interface DemoTradeSoundEventPayload extends Mt5TradeEventPayload {
  batchCount?: number;
}

export interface DemoTradeEventDetail {
  event: Mt5TradeEventPayload;
  dedupeKey: string;
  immediate: boolean;
  /** Suppress chime/voice when multiple demo positions close in the same snapshot revision. */
  suppressSound?: boolean;
  /** Aggregated chime/voice payload emitted once for a multi-position close batch. */
  soundEvent?: DemoTradeSoundEventPayload;
}

const BREAKEVEN_PNL_EPSILON = 0.005;
const DEMO_CLOSE_KINDS = new Set<TradingSoundEventKind>([
  "tp_hit",
  "sl_hit",
  "manual_close_profit",
  "manual_close_loss",
  "manual_close_be",
]);

function toPrice(order: Pick<Order, "digits" | "symbol">, ticks: number | null | undefined): number {
  if (ticks == null || !Number.isFinite(ticks) || ticks <= 0) return 0;
  return ticks / 10 ** (order.digits ?? digits(order.symbol));
}

function toOptionalPrice(
  order: Pick<Order, "digits" | "symbol">,
  ticks: number | null | undefined,
): number | undefined {
  const value = toPrice(order, ticks);
  return value > 0 ? value : undefined;
}

function toDirection(side: Order["side"]): "BUY" | "SELL" {
  return side === "buy" ? "BUY" : "SELL";
}

function toOrderType(order: Pick<Order, "stop">): TradeOrderType {
  return order.stop ? "stop_market" : "limit";
}

function formatDemoLotLabel(size: number): string {
  return `${(size / 100).toFixed(2)} lot`;
}

function classifyManualCloseKind(netProfit: number): TradingSoundEventKind {
  if (Math.abs(netProfit) < BREAKEVEN_PNL_EPSILON) return "manual_close_be";
  return netProfit > 0 ? "manual_close_profit" : "manual_close_loss";
}

function buildPendingActionLabel(
  orderType: TradeOrderType,
  status: "open" | "filled" | "cancelled",
): { en: string; vi: string } {
  if (orderType === "stop_market") {
    if (status === "filled") return { en: "Stop Order Filled", vi: "Khớp lệnh Stop" };
    if (status === "cancelled") return { en: "Stop Order Cancelled", vi: "Đã huỷ lệnh Stop" };
    return { en: "Stop Order Placed", vi: "Đặt lệnh chờ Stop" };
  }
  if (status === "filled") return { en: "Limit Order Filled", vi: "Khớp lệnh Limit" };
  if (status === "cancelled") return { en: "Limit Order Cancelled", vi: "Đã huỷ lệnh Limit" };
  return { en: "Limit Order Placed", vi: "Đặt lệnh chờ Limit" };
}

function isLikelyAccountReset(prev: Snapshot, next: Snapshot): boolean {
  const p = prev.account;
  const n = next.account;
  if (n.revision < p.revision) return true;
  if (n.next < p.next) return true;
  if (n.history.length < p.history.length) return true;
  return false;
}

export function buildDemoTradeEventDetails(
  events: readonly Mt5TradeEventPayload[],
  revision: number,
  immediate: boolean,
): DemoTradeEventDetail[] {
  const closeIndices: number[] = [];
  for (let i = 0; i < events.length; i += 1) {
    if (DEMO_CLOSE_KINDS.has(events[i].kind)) {
      closeIndices.push(i);
    }
  }

  let firstCloseIdx = -1;
  let batchSoundEvent: DemoTradeSoundEventPayload | undefined;
  const suppressedIndices = new Set<number>();

  if (closeIndices.length > 1) {
    firstCloseIdx = closeIndices[0];
    const closeEvents = closeIndices.map((idx) => events[idx]);
    const totalProfit = Number(
      closeEvents.reduce((sum, evt) => sum + (evt.profit ?? 0), 0).toFixed(2),
    );
    const allTp = closeEvents.every((evt) => evt.kind === "tp_hit");
    const allSl = closeEvents.every((evt) => evt.kind === "sl_hit");
    const summaryKind: TradingSoundEventKind = allTp
      ? "tp_hit"
      : allSl
        ? "sl_hit"
        : classifyManualCloseKind(totalProfit);
    const uniqueSymbols = new Set(closeEvents.map((evt) => evt.symbol));
    const sharedSymbol = uniqueSymbols.size === 1 ? closeEvents[0].symbol : "";

    batchSoundEvent = {
      ...events[firstCloseIdx],
      kind: summaryKind,
      symbol: sharedSymbol,
      price: 0,
      profit: totalProfit,
      sl: undefined,
      tp: undefined,
      orderType: undefined,
      orderStatus: undefined,
      batchCount: closeEvents.length,
    };

    for (let i = 1; i < closeIndices.length; i += 1) {
      suppressedIndices.add(closeIndices[i]);
    }
  }

  return events.map((event, idx) => {
    const dedupeKey = `demo:${revision}:${event.kind}:${event.ticket}:${event.orderStatus ?? ""}`;
    if (idx === firstCloseIdx && batchSoundEvent) {
      return { event, dedupeKey, immediate, soundEvent: batchSoundEvent };
    }
    if (suppressedIndices.has(idx)) {
      return { event, dedupeKey, immediate, suppressSound: true };
    }
    return { event, dedupeKey, immediate };
  });
}

export function emitDemoTradeEvents(
  events: readonly Mt5TradeEventPayload[],
  revision: number,
  immediate: boolean,
): void {
  if (typeof window === "undefined" || events.length === 0) return;
  for (const detail of buildDemoTradeEventDetails(events, revision, immediate)) {
    window.dispatchEvent(new CustomEvent<DemoTradeEventDetail>(DEMO_TRADE_EVENT, { detail }));
  }
}

/**
 * Diffs two consecutive Gate Demo snapshots and emits unified trade sound/toast events.
 * Returns [] on initial mount (`prev === null`), unchanged revisions, or account resets.
 */
export function detectDemoSnapshotTradeEvents(
  prev: Snapshot | null,
  next: Snapshot,
  now = Date.now(),
): Mt5TradeEventPayload[] {
  if (!prev) return [];
  if (next.account.revision === prev.account.revision) return [];
  if (isLikelyAccountReset(prev, next)) return [];

  const events: Mt5TradeEventPayload[] = [];
  const prevPositions = new Map(prev.account.positions.map((p) => [p.id, p]));
  const nextPositions = new Map(next.account.positions.map((p) => [p.id, p]));
  const prevPending = new Map(prev.account.pending.map((o) => [o.id, o]));
  const nextPending = new Map(next.account.pending.map((o) => [o.id, o]));
  const nextHistoryById = new Map(next.account.history.map((h) => [h.id, h]));

  // 1. Newly opened positions (either direct market execution or triggered pending order)
  for (const pos of next.account.positions) {
    if (prevPositions.has(pos.id)) continue;
    const fromPending = prevPending.get(pos.id);
    const orderType: TradeOrderType = fromPending ? toOrderType(fromPending) : "market";
    const actionLabel = fromPending
      ? buildPendingActionLabel(orderType, "filled")
      : { en: "Market Order Filled", vi: "Khớp lệnh Market" };
    events.push({
      kind: "order_open",
      ticket: pos.id,
      symbol: pos.symbol,
      direction: toDirection(pos.side),
      volume: pos.size / 100,
      volumeLabel: formatDemoLotLabel(pos.size),
      venue: "demo",
      price: toPrice(pos, pos.entry),
      sl: toOptionalPrice(pos, pos.sl),
      tp: toOptionalPrice(pos, pos.tp),
      orderType,
      orderStatus: "filled",
      actionLabel,
      timestamp: now,
    });
  }

  // 2. Newly placed pending orders (limit / stop)
  for (const ord of next.account.pending) {
    if (prevPending.has(ord.id)) continue;
    const orderType = toOrderType(ord);
    events.push({
      kind: "order_open",
      ticket: ord.id,
      symbol: ord.symbol,
      direction: toDirection(ord.side),
      volume: ord.size / 100,
      volumeLabel: formatDemoLotLabel(ord.size),
      venue: "demo",
      price: toPrice(ord, ord.limit),
      sl: toOptionalPrice(ord, ord.sl),
      tp: toOptionalPrice(ord, ord.tp),
      orderType,
      orderStatus: "open",
      actionLabel: buildPendingActionLabel(orderType, "open"),
      timestamp: now,
    });
  }

  // 3. Closed positions (manual, TP, SL, or stop-out liquidation)
  for (const prevPos of prev.account.positions) {
    if (nextPositions.has(prevPos.id)) continue;
    const closed = nextHistoryById.get(prevPos.id);
    if (!closed) continue;
    const netProfit = (closed.gross + closed.swap - closed.fee) / 100;
    const reason = closed.reason.toUpperCase();
    let kind: TradingSoundEventKind;
    let actionLabel: { en: string; vi: string } | undefined;

    if (reason === "TP") {
      kind = "tp_hit";
    } else if (reason === "SL") {
      kind = "sl_hit";
    } else if (reason === "LIQUIDATION") {
      kind = "sl_hit";
      actionLabel = { en: "Account Liquidated", vi: "Thanh lý vị thế" };
    } else {
      kind = classifyManualCloseKind(netProfit);
    }

    events.push({
      kind,
      ticket: closed.id,
      symbol: closed.symbol,
      direction: toDirection(closed.side),
      volume: closed.size / 100,
      volumeLabel: formatDemoLotLabel(closed.size),
      venue: "demo",
      price: toPrice(closed, closed.exit),
      profit: Number(netProfit.toFixed(2)),
      sl: toOptionalPrice(closed, closed.sl),
      tp: toOptionalPrice(closed, closed.tp),
      ...(actionLabel ? { actionLabel } : {}),
      timestamp: now,
    });
  }

  // 4. Partial closes & modified SL/TP on open positions
  for (const nextPos of next.account.positions) {
    const prevPos = prevPositions.get(nextPos.id);
    if (!prevPos) continue;

    if (nextPos.size < prevPos.size) {
      const closedSize = prevPos.size - nextPos.size;
      const latestPartial = next.account.history.find(
        (h) => h.id === nextPos.id && h.reason.toLowerCase() === "partial",
      );
      const partialNet = latestPartial
        ? (latestPartial.gross + latestPartial.swap - latestPartial.fee) / 100
        : undefined;
      events.push({
        kind: "partial_close",
        ticket: nextPos.id,
        symbol: nextPos.symbol,
        direction: toDirection(nextPos.side),
        volume: closedSize / 100,
        volumeLabel: formatDemoLotLabel(closedSize),
        venue: "demo",
        price: toPrice(
          nextPos,
          latestPartial?.exit ?? next.marks?.[nextPos.id]?.exit ?? nextPos.entry,
        ),
        ...(partialNet !== undefined ? { profit: Number(partialNet.toFixed(2)) } : {}),
        sl: toOptionalPrice(nextPos, nextPos.sl),
        tp: toOptionalPrice(nextPos, nextPos.tp),
        timestamp: now,
      });
    }

    const slChanged = prevPos.sl !== nextPos.sl;
    const tpChanged = prevPos.tp !== nextPos.tp;
    if (!slChanged && !tpChanged) continue;
    const clearedAll = nextPos.sl == null && nextPos.tp == null;
    events.push({
      kind: "sl_tp_modify",
      ticket: nextPos.id,
      symbol: nextPos.symbol,
      direction: toDirection(nextPos.side),
      volume: nextPos.size / 100,
      volumeLabel: formatDemoLotLabel(nextPos.size),
      venue: "demo",
      price: toPrice(nextPos, next.marks?.[nextPos.id]?.exit ?? nextPos.entry),
      sl: toOptionalPrice(nextPos, nextPos.sl),
      tp: toOptionalPrice(nextPos, nextPos.tp),
      slChanged,
      tpChanged,
      ...(clearedAll ? { actionLabel: { en: "TP/SL Cleared", vi: "Đã xoá TP/SL" } } : {}),
      timestamp: now,
    });
  }

  // 5. Modified pending orders (limit/trigger price, SL, or TP)
  for (const nextOrd of next.account.pending) {
    const prevOrd = prevPending.get(nextOrd.id);
    if (!prevOrd) continue;
    const slChanged = prevOrd.sl !== nextOrd.sl;
    const tpChanged = prevOrd.tp !== nextOrd.tp;
    const limitChanged = prevOrd.limit !== nextOrd.limit;
    if (!slChanged && !tpChanged && !limitChanged) continue;
    const orderType = toOrderType(nextOrd);
    events.push({
      kind: "sl_tp_modify",
      ticket: nextOrd.id,
      symbol: nextOrd.symbol,
      direction: toDirection(nextOrd.side),
      volume: nextOrd.size / 100,
      volumeLabel: formatDemoLotLabel(nextOrd.size),
      venue: "demo",
      price: toPrice(nextOrd, nextOrd.limit),
      sl: toOptionalPrice(nextOrd, nextOrd.sl),
      tp: toOptionalPrice(nextOrd, nextOrd.tp),
      slChanged,
      tpChanged,
      orderType,
      ...(!slChanged && !tpChanged && limitChanged
        ? {
            actionLabel:
              orderType === "stop_market"
                ? { en: "Stop Order Updated", vi: "Đã sửa lệnh Stop" }
                : { en: "Limit Order Updated", vi: "Đã sửa lệnh Limit" },
          }
        : {}),
      timestamp: now,
    });
  }

  // 6. Cancelled pending orders (removed from pending without opening a position)
  const hadLiquidation = events.some((e) => e.actionLabel?.en === "Account Liquidated");
  for (const prevOrd of prev.account.pending) {
    if (nextPending.has(prevOrd.id) || nextPositions.has(prevOrd.id)) continue;
    const orderType = toOrderType(prevOrd);
    events.push({
      kind: "sl_tp_modify",
      ticket: prevOrd.id,
      symbol: prevOrd.symbol,
      direction: toDirection(prevOrd.side),
      volume: prevOrd.size / 100,
      volumeLabel: formatDemoLotLabel(prevOrd.size),
      venue: "demo",
      price: toPrice(prevOrd, prevOrd.limit),
      orderType,
      orderStatus: "cancelled",
      actionLabel: hadLiquidation
        ? {
            en:
              orderType === "stop_market"
                ? "Stop Order Cancelled (Liquidation)"
                : "Limit Order Cancelled (Liquidation)",
            vi:
              orderType === "stop_market"
                ? "Huỷ lệnh Stop do thanh lý"
                : "Huỷ lệnh Limit do thanh lý",
          }
        : buildPendingActionLabel(orderType, "cancelled"),
      timestamp: now,
    });
  }

  return events;
}
