import type { Mt5TradeEventPayload, TradingSoundEventKind } from "@/lib/mt5/trade-events";
import { toFiniteNumber } from "./metrics";
import { hashProprIdToNumber, toChartermDisplaySymbol } from "./mt5-adapter";
import type { ProprOrdersMutationDetail } from "./optimistic-sync";
import type { ProprOrder, ProprWsEvent } from "./types";
import { formatTradeVolume } from "./volume-unit";

const BREAKEVEN_PNL_EPSILON = 0.005;

function extractConditionalTargets(orders: readonly ProprOrder[]): {
  tp?: number;
  sl?: number;
  tpCount: number;
  slCount: number;
} {
  let tp: number | undefined;
  let sl: number | undefined;
  let tpCount = 0;
  let slCount = 0;
  for (const ord of orders) {
    const t = String(ord.type || "").toLowerCase();
    const trigger = toFiniteNumber(ord.triggerPrice ?? ord.price, 0);
    if (trigger <= 0) continue;
    if (t === "take_profit_market" || t === "take_profit_limit") {
      if (tp === undefined) tp = trigger;
      tpCount++;
    } else if (t === "stop_market" || t === "stop_limit") {
      if (sl === undefined) sl = trigger;
      slCount++;
    }
  }
  return { tp, sl, tpCount, slCount };
}

function classifyPnlCloseKind(pnl: number): TradingSoundEventKind {
  if (Math.abs(pnl) < BREAKEVEN_PNL_EPSILON) return "manual_close_be";
  return pnl > 0 ? "manual_close_profit" : "manual_close_loss";
}

function resolveProprSymbol(rawAsset?: string | null, rawBase?: string | null, fallback?: string): string {
  if (fallback && fallback.trim()) return fallback.trim();
  if (rawAsset && rawAsset.trim()) return toChartermDisplaySymbol(rawAsset, rawBase ?? undefined);
  if (rawBase && rawBase.trim()) return toChartermDisplaySymbol(rawBase, rawBase);
  return "PROPR";
}

/**
 * Maps a completed user-initiated Propr mutation (`POST` / `PUT` / `DELETE /api/propr/orders`)
 * into a unified `Mt5TradeEventPayload` + dedupe keys so `TradingSoundMonitor` plays the
 * matching platform sound/voice immediately and suppresses any duplicate passive SSE echo.
 */
export function mapProprMutationToTradeEvent(
  detail: ProprOrdersMutationDetail,
  now = Date.now(),
): { event: Mt5TradeEventPayload; dedupeKeys: string[] } | null {
  if (detail.kind === "tpsl_updated") {
    const firstCreated = detail.createdOrders[0];
    const { tp, sl, tpCount, slCount } = extractConditionalTargets(detail.createdOrders);
    const symbol = resolveProprSymbol(firstCreated?.asset, firstCreated?.base, detail.symbol);
    const direction =
      (detail.positionSide ?? firstCreated?.positionSide) === "short" ? "SELL" : "BUY";
    const volume = detail.quantity ?? toFiniteNumber(firstCreated?.quantity, 0);
    const dedupeKeys = [
      `tpsl:${detail.positionId}`,
      ...detail.createdOrders.map((o) => `ord:${o.orderId}`),
    ];

    const clearedAll = detail.createdOrders.length === 0;
    return {
      dedupeKeys,
      event: {
        kind: "sl_tp_modify",
        ticket: hashProprIdToNumber(detail.positionId),
        symbol,
        direction,
        volume,
        volumeLabel: formatTradeVolume(volume, symbol, true),
        venue: "propr",
        price: detail.markPrice ?? 0,
        sl,
        tp,
        slCount,
        tpCount,
        slChanged: clearedAll ? detail.cancelledOrderIds.length > 0 : sl !== undefined,
        tpChanged: clearedAll ? detail.cancelledOrderIds.length > 0 : tp !== undefined,
        ...(clearedAll
          ? { actionLabel: { en: "TP/SL Cleared", vi: "Đã xoá TP/SL" } }
          : tpCount > 1 || slCount > 1
            ? { actionLabel: { en: "Partial TP/SL Updated", vi: "Cập nhật TP/SL từng phần" } }
            : {}),
        timestamp: now,
      },
    };
  }

  if (detail.kind === "orders_created") {
    const primary = detail.createdOrders[0];
    if (!primary) return null;

    const symbol = resolveProprSymbol(primary.asset, primary.base, detail.symbol);
    const direction = primary.positionSide === "short" ? "SELL" : "BUY";
    const volume =
      toFiniteNumber(primary.quantity, 0) ||
      toFiniteNumber(primary.cumulativeQuantity, 0) ||
      toFiniteNumber(detail.quantity, 0);
    const volumeLabel = formatTradeVolume(volume, symbol, true);
    const price = toFiniteNumber(
      primary.averageFillPrice ?? primary.price ?? primary.triggerPrice ?? detail.markPrice,
      0,
    );
    const { tp, sl, tpCount, slCount } = extractConditionalTargets(detail.createdOrders.slice(1));
    const ticketSource = detail.positionId || primary.positionId || primary.orderId;
    const orderDedupeKeys = detail.createdOrders.map((o) => `ord:${o.orderId}`);

    if (detail.closePosition || primary.closePosition) {
      const pnl = detail.estimatedPnl ?? 0;
      return {
        dedupeKeys: [
          ...orderDedupeKeys,
          ...(ticketSource ? [`close:${ticketSource}`] : []),
        ],
        event: {
          kind: classifyPnlCloseKind(pnl),
          ticket: hashProprIdToNumber(ticketSource),
          symbol,
          direction,
          volume,
          volumeLabel,
          venue: "propr",
          price,
          profit: Number(pnl.toFixed(2)),
          timestamp: now,
        },
      };
    }

    if (detail.reduceOnly || primary.reduceOnly) {
      return {
        dedupeKeys: [
          ...orderDedupeKeys,
          ...(primary.orderId ? [`partial:${primary.orderId}`] : []),
        ],
        event: {
          kind: "partial_close",
          ticket: hashProprIdToNumber(ticketSource),
          symbol,
          direction,
          volume,
          volumeLabel,
          venue: "propr",
          price,
          profit:
            typeof detail.estimatedPnl === "number"
              ? Number(detail.estimatedPnl.toFixed(2))
              : undefined,
          timestamp: now,
        },
      };
    }

    const orderType = String(primary.type || "").toLowerCase();
    const isRestingLimit = orderType === "limit" && String(primary.status || "").toLowerCase() === "open";
    const isChase = primary.timeInForce === "GTX";
    return {
      dedupeKeys: [
        ...orderDedupeKeys,
        ...(ticketSource ? [`open:${ticketSource}`, `pos:${ticketSource}`] : []),
      ],
      event: {
        kind: "order_open",
        ticket: hashProprIdToNumber(ticketSource),
        symbol,
        direction,
        volume,
        volumeLabel,
        venue: "propr",
        price,
        sl,
        tp,
        slCount,
        tpCount,
        ...(isChase
          ? { actionLabel: { en: "Chase Order Placed", vi: "Đặt lệnh Chase (GTX)" } }
          : isRestingLimit
            ? { actionLabel: { en: "Limit Order Placed", vi: "Đặt lệnh Limit" } }
            : {}),
        timestamp: now,
      },
    };
  }

  if (detail.kind === "order_cancelled") {
    const ord = detail.cancelledOrder;
    const symbol = resolveProprSymbol(ord?.asset, ord?.base, detail.symbol);
    const direction = ord?.positionSide === "short" ? "SELL" : "BUY";
    const volume = toFiniteNumber(ord?.quantity, 0);
    return {
      dedupeKeys: [`cancel:${detail.orderId}`, `ord:${detail.orderId}`],
      event: {
        kind: "sl_tp_modify",
        ticket: hashProprIdToNumber(ord?.positionId || detail.orderId),
        symbol,
        direction,
        volume,
        volumeLabel: formatTradeVolume(volume, symbol, true),
        venue: "propr",
        price: toFiniteNumber(ord?.price ?? ord?.triggerPrice, 0),
        actionLabel: { en: "Order Cancelled", vi: "Đã huỷ lệnh" },
        timestamp: now,
      },
    };
  }

  return null;
}

/**
 * Maps passive exchange events pushed over `/api/propr/stream` SSE (e.g. background Limit fills,
 * TP hits, SL hits, liquidations) to sound events while ignoring noisy price ticks.
 */
export function mapProprWsEventToTradeEvent(
  wsEvent: ProprWsEvent,
  now = Date.now(),
): { event: Mt5TradeEventPayload; dedupeKeys: string[] } | null {
  const data = (wsEvent.data ?? {}) as Record<string, unknown>;
  const type = String(wsEvent.type || "");
  if (!type) return null;

  const positionId =
    typeof data.positionId === "string" && data.positionId ? data.positionId : undefined;
  const orderId =
    typeof data.orderId === "string" && data.orderId ? data.orderId : undefined;
  const asset = typeof data.asset === "string" ? data.asset : undefined;
  const base = typeof data.base === "string" ? data.base : undefined;
  const symbol = resolveProprSymbol(asset, base);
  const rawPosSide = String(data.positionSide ?? data.side ?? "").toLowerCase();
  const direction: "BUY" | "SELL" =
    rawPosSide === "short" || rawPosSide === "sell" ? "SELL" : "BUY";
  const volume = Math.abs(toFiniteNumber(data.quantity as string | number | undefined, 0));
  const volumeLabel = formatTradeVolume(volume, symbol, true);
  const price = toFiniteNumber(
    (data.averageFillPrice ??
      data.closePrice ??
      data.triggerPrice ??
      data.price ??
      data.markPrice ??
      data.entryPrice) as string | number | undefined,
    0,
  );
  const pnl = toFiniteNumber(data.realizedPnl as string | number | undefined, 0);
  const ticketSource = positionId || orderId || `${type}:${now}`;
  const ticket = hashProprIdToNumber(ticketSource);

  if (type === "position.take_profit.hit") {
    return {
      dedupeKeys: [
        ...(positionId ? [`tp:${positionId}`, `close:${positionId}`] : []),
        ...(orderId ? [`ord:${orderId}`] : []),
      ],
      event: {
        kind: "tp_hit",
        ticket,
        symbol,
        direction,
        volume,
        volumeLabel,
        venue: "propr",
        price,
        profit: Number(pnl.toFixed(2)),
        timestamp: now,
      },
    };
  }

  if (type === "position.stop_loss.hit" || type === "position.liquidated") {
    return {
      dedupeKeys: [
        ...(positionId ? [`sl:${positionId}`, `close:${positionId}`] : []),
        ...(orderId ? [`ord:${orderId}`] : []),
      ],
      event: {
        kind: "sl_hit",
        ticket,
        symbol,
        direction,
        volume,
        volumeLabel,
        venue: "propr",
        price,
        profit: Number(pnl.toFixed(2)),
        actionLabel:
          type === "position.liquidated"
            ? { en: "Account Liquidated", vi: "Thanh lý vị thế" }
            : undefined,
        timestamp: now,
      },
    };
  }

  if (type === "position.closed") {
    return {
      dedupeKeys: [
        ...(positionId ? [`close:${positionId}`] : []),
        ...(orderId ? [`ord:${orderId}`] : []),
      ],
      event: {
        kind: classifyPnlCloseKind(pnl),
        ticket,
        symbol,
        direction,
        volume,
        volumeLabel,
        venue: "propr",
        price,
        profit: Number(pnl.toFixed(2)),
        timestamp: now,
      },
    };
  }

  if (type === "position.opened") {
    return {
      dedupeKeys: [
        ...(positionId ? [`open:${positionId}`, `pos:${positionId}`] : []),
        ...(orderId ? [`ord:${orderId}`] : []),
      ],
      event: {
        kind: "order_open",
        ticket,
        symbol,
        direction,
        volume,
        volumeLabel,
        venue: "propr",
        price,
        timestamp: now,
      },
    };
  }

  if (type === "order.filled" && data.reduceOnly !== true) {
    return {
      dedupeKeys: [
        ...(orderId ? [`ord:${orderId}`] : []),
        ...(positionId ? [`open:${positionId}`, `pos:${positionId}`] : []),
      ],
      event: {
        kind: "order_open",
        ticket,
        symbol,
        direction,
        volume,
        volumeLabel,
        venue: "propr",
        price,
        timestamp: now,
      },
    };
  }

  return null;
}

