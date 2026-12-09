import type {
  Mt5TradeEventPayload,
  TradeOrderStatus,
  TradeOrderType,
  TradingSoundEventKind,
} from "@/lib/mt5/trade-events";
import { toFiniteNumber } from "./metrics";
import { hashProprIdToNumber, toChartermDisplaySymbol } from "./mt5-adapter";
import type { ProprUiOrderKind } from "./order-builder";
import type { ProprOrdersMutationDetail } from "./optimistic-sync";
import type { ProprOrder, ProprWsEvent } from "./types";
import { formatTradeVolume } from "./volume-unit";

const BREAKEVEN_PNL_EPSILON = 0.005;

function pickPositivePrice(...candidates: unknown[]): number {
  for (const candidate of candidates) {
    const val = toFiniteNumber(candidate as string | number | null | undefined, 0);
    if (val > 0) return val;
  }
  return 0;
}

export function resolveProprOrderType(
  rawType?: unknown,
  timeInForce?: unknown,
  explicitKind?: ProprUiOrderKind,
): TradeOrderType | undefined {
  if (explicitKind === "chase") return "chase";
  if (explicitKind === "limit") return "limit";
  if (explicitKind === "market") return "market";

  const t = String(rawType ?? "").toLowerCase().trim();
  const tif = String(timeInForce ?? "").toUpperCase().trim();
  if (t === "limit") return tif === "GTX" ? "chase" : "limit";
  if (t === "market") return "market";
  if (t === "stop_market") return "stop_market";
  if (t === "stop_limit") return "stop_limit";
  if (t === "take_profit_market") return "take_profit_market";
  if (t === "take_profit_limit") return "take_profit_limit";
  return undefined;
}

export function resolveProprOrderStatus(
  rawStatus?: unknown,
  orderType?: TradeOrderType,
): TradeOrderStatus | undefined {
  const s = String(rawStatus ?? "").toLowerCase().trim();
  if (s === "filled") return "filled";
  if (s === "partially_filled") return "partially_filled";
  if (s === "cancelled" || s === "canceled") return "cancelled";
  if (s === "open" || s === "pending" || s === "new" || s === "accepted") return "open";
  if (orderType === "market") return "filled";
  if (orderType) return "open";
  return undefined;
}

export function buildProprOrderActionLabel(
  orderType?: TradeOrderType,
  orderStatus?: TradeOrderStatus,
  options?: { reduceOnly?: boolean },
): { en: string; vi: string } | undefined {
  if (options?.reduceOnly && orderStatus === "open") {
    switch (orderType) {
      case "chase":
        return { en: "Reduce-Only Chase Placed", vi: "Đặt lệnh Chase giảm vị thế" };
      case "limit":
        return { en: "Reduce-Only Limit Placed", vi: "Đặt lệnh Limit giảm vị thế" };
      case "stop_market":
        return { en: "Reduce-Only Stop Placed", vi: "Đặt lệnh Stop giảm vị thế" };
      case "stop_limit":
        return { en: "Reduce-Only Stop Limit Placed", vi: "Đặt lệnh Stop Limit giảm vị thế" };
      default:
        return { en: "Reduce-Only Order Placed", vi: "Đặt lệnh chờ giảm vị thế" };
    }
  }

  if (!orderType) {
    if (orderStatus === "cancelled") {
      return { en: "Order Cancelled", vi: "Đã huỷ lệnh" };
    }
    return undefined;
  }

  switch (orderType) {
    case "market":
      if (orderStatus === "partially_filled") {
        return { en: "Market Partially Filled", vi: "Khớp một phần Market" };
      }
      if (orderStatus === "open") {
        return { en: "Market Order Placed", vi: "Đặt lệnh Market" };
      }
      if (orderStatus === "cancelled") {
        return { en: "Market Order Cancelled", vi: "Đã huỷ lệnh Market" };
      }
      return { en: "Market Order Filled", vi: "Khớp lệnh Market" };

    case "limit":
      if (orderStatus === "filled") {
        return { en: "Limit Order Filled", vi: "Khớp lệnh Limit" };
      }
      if (orderStatus === "partially_filled") {
        return { en: "Limit Partially Filled", vi: "Khớp một phần Limit" };
      }
      if (orderStatus === "cancelled") {
        return { en: "Limit Order Cancelled", vi: "Đã huỷ lệnh Limit" };
      }
      return { en: "Limit Order Placed", vi: "Đặt lệnh chờ Limit" };

    case "chase":
      if (orderStatus === "filled") {
        return { en: "Chase Order Filled", vi: "Khớp lệnh Chase (GTX)" };
      }
      if (orderStatus === "partially_filled") {
        return { en: "Chase Partially Filled", vi: "Khớp một phần Chase (GTX)" };
      }
      if (orderStatus === "cancelled") {
        return { en: "Chase Order Cancelled", vi: "Đã huỷ lệnh Chase (GTX)" };
      }
      return { en: "Chase Order Placed", vi: "Đặt lệnh Chase (GTX)" };

    case "stop_market":
      if (orderStatus === "filled") {
        return { en: "Stop Order Filled", vi: "Khớp lệnh Stop" };
      }
      if (orderStatus === "partially_filled") {
        return { en: "Stop Partially Filled", vi: "Khớp một phần Stop" };
      }
      if (orderStatus === "cancelled") {
        return { en: "Stop Order Cancelled", vi: "Đã huỷ lệnh Stop" };
      }
      return { en: "Stop Order Placed", vi: "Đặt lệnh chờ Stop" };

    case "stop_limit":
      if (orderStatus === "filled") {
        return { en: "Stop Limit Filled", vi: "Khớp lệnh Stop Limit" };
      }
      if (orderStatus === "partially_filled") {
        return { en: "Stop Limit Partially Filled", vi: "Khớp một phần Stop Limit" };
      }
      if (orderStatus === "cancelled") {
        return { en: "Stop Limit Cancelled", vi: "Đã huỷ lệnh Stop Limit" };
      }
      return { en: "Stop Limit Placed", vi: "Đặt lệnh chờ Stop Limit" };

    case "take_profit_market":
    case "take_profit_limit":
      if (orderStatus === "filled") {
        return { en: "TP Order Filled", vi: "Khớp lệnh TP" };
      }
      if (orderStatus === "cancelled") {
        return { en: "TP Order Cancelled", vi: "Đã huỷ lệnh TP" };
      }
      return { en: "TP Order Placed", vi: "Đặt lệnh chờ TP" };
  }
}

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
    const orderType = resolveProprOrderType(primary.type, primary.timeInForce, detail.orderKind);
    const orderStatus = resolveProprOrderStatus(primary.status, orderType);
    const isRestingOrder = orderStatus === "open";
    const price = isRestingOrder
      ? pickPositivePrice(
          primary.price,
          primary.triggerPrice,
          detail.markPrice,
          primary.averageFillPrice,
        )
      : pickPositivePrice(
          primary.averageFillPrice,
          primary.price,
          primary.triggerPrice,
          detail.markPrice,
        );
    const { tp, sl, tpCount, slCount } = extractConditionalTargets(detail.createdOrders.slice(1));
    const ticketSource = detail.positionId || primary.positionId || primary.orderId;
    const orderDedupeKeys = detail.createdOrders.map((o) => `ord:${o.orderId}`);
    const placedDedupeKeys = detail.createdOrders.map((o) => `placed:${o.orderId}`);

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
          orderType,
          orderStatus,
          profit: Number(pnl.toFixed(2)),
          timestamp: now,
        },
      };
    }

    if (detail.reduceOnly || primary.reduceOnly) {
      const actionLabel = buildProprOrderActionLabel(orderType, orderStatus, {
        reduceOnly: true,
      });
      return {
        dedupeKeys: isRestingOrder
          ? placedDedupeKeys
          : [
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
          ...(orderType ? { orderType } : {}),
          ...(orderStatus ? { orderStatus } : {}),
          ...(actionLabel ? { actionLabel } : {}),
          profit:
            !isRestingOrder && typeof detail.estimatedPnl === "number"
              ? Number(detail.estimatedPnl.toFixed(2))
              : undefined,
          timestamp: now,
        },
      };
    }

    const actionLabel = buildProprOrderActionLabel(orderType, orderStatus);
    return {
      dedupeKeys: isRestingOrder
        ? placedDedupeKeys
        : [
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
        ...(orderType ? { orderType } : {}),
        ...(orderStatus ? { orderStatus } : {}),
        ...(actionLabel ? { actionLabel } : {}),
        timestamp: now,
      },
    };
  }

  if (detail.kind === "order_cancelled") {
    const ord = detail.cancelledOrder;
    const symbol = resolveProprSymbol(ord?.asset, ord?.base, detail.symbol);
    const direction = ord?.positionSide === "short" ? "SELL" : "BUY";
    const volume = toFiniteNumber(ord?.quantity, 0);
    const orderType = resolveProprOrderType(ord?.type, ord?.timeInForce);
    const actionLabel =
      buildProprOrderActionLabel(orderType, "cancelled") ??
      { en: "Order Cancelled", vi: "Đã huỷ lệnh" };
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
        price: pickPositivePrice(ord?.price, ord?.triggerPrice),
        ...(orderType ? { orderType } : {}),
        orderStatus: "cancelled",
        actionLabel,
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
    const orderType = resolveProprOrderType(data.orderType ?? data.type, data.timeInForce);
    const actionLabel = orderType ? buildProprOrderActionLabel(orderType, "filled") : undefined;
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
        ...(orderType ? { orderType, orderStatus: "filled" as const } : {}),
        ...(actionLabel ? { actionLabel } : {}),
        timestamp: now,
      },
    };
  }

  if (type === "order.filled" && data.reduceOnly !== true) {
    const orderType = resolveProprOrderType(data.type ?? data.orderType, data.timeInForce);
    const actionLabel = orderType ? buildProprOrderActionLabel(orderType, "filled") : undefined;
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
        ...(orderType ? { orderType, orderStatus: "filled" as const } : {}),
        ...(actionLabel ? { actionLabel } : {}),
        timestamp: now,
      },
    };
  }

  if (type === "order.partially_filled" && data.reduceOnly !== true) {
    const orderType = resolveProprOrderType(data.type ?? data.orderType, data.timeInForce);
    const actionLabel = orderType
      ? buildProprOrderActionLabel(orderType, "partially_filled")
      : { en: "Order Partially Filled", vi: "Khớp một phần lệnh" };
    return {
      dedupeKeys: [
        ...(orderId ? [`partial_fill:${orderId}:${volume}`] : []),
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
        ...(orderType ? { orderType } : {}),
        orderStatus: "partially_filled",
        actionLabel,
        timestamp: now,
      },
    };
  }

  if (type === "order.cancelled" && data.reduceOnly !== true) {
    const orderType = resolveProprOrderType(data.type ?? data.orderType, data.timeInForce);
    const actionLabel =
      buildProprOrderActionLabel(orderType, "cancelled") ??
      { en: "Order Cancelled", vi: "Đã huỷ lệnh" };
    return {
      dedupeKeys: [
        ...(orderId ? [`cancel:${orderId}`, `ord:${orderId}`] : []),
      ],
      event: {
        kind: "sl_tp_modify",
        ticket,
        symbol,
        direction,
        volume,
        volumeLabel,
        venue: "propr",
        price,
        ...(orderType ? { orderType } : {}),
        orderStatus: "cancelled",
        actionLabel,
        timestamp: now,
      },
    };
  }

  return null;
}

