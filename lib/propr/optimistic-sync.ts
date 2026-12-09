import { deriveProprLiveMetrics } from "./metrics";
import type { ProprUiOrderKind } from "./order-builder";
import type { ProprOrder, ProprPortfolioSnapshot } from "./types";

export const PROPR_ORDERS_CHANGED_EVENT = "charterm:propr-orders-changed";

export type ProprOrdersMutationDetail =
  | {
      kind: "tpsl_updated";
      accountId: string;
      positionId: string;
      cancelledOrderIds: readonly string[];
      createdOrders: readonly ProprOrder[];
      symbol?: string;
      positionSide?: "long" | "short";
      quantity?: number;
      markPrice?: number;
    }
  | {
      kind: "orders_created";
      accountId: string;
      orderKind?: ProprUiOrderKind;
      createdOrders: readonly ProprOrder[];
      reduceOnly?: boolean;
      closePosition?: boolean;
      positionId?: string | null;
      symbol?: string;
      quantity?: number;
      markPrice?: number;
      estimatedPnl?: number;
    }
  | {
      kind: "order_cancelled";
      accountId: string;
      orderId: string;
      cancelledOrder?: ProprOrder | null;
      symbol?: string;
    };

function isActiveProprOrderStatus(status?: string | null): boolean {
  const s = String(status || "").toLowerCase();
  return s === "open" || s === "pending" || s === "partially_filled";
}

export function emitProprOrdersChanged(detail?: ProprOrdersMutationDetail): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(PROPR_ORDERS_CHANGED_EVENT, { detail }));
}

/**
 * Synchronously patches the client Propr snapshot from a completed POST/PUT/DELETE response
 * so UI tables, TP/SL labels, Open Orders, and chart overlays update in the same frame (0ms delay),
 * before the background snapshot reconciliation finishes.
 */
export function applyProprMutationToSnapshot(
  snapshot: ProprPortfolioSnapshot,
  detail: ProprOrdersMutationDetail,
  liveMarks?: Record<string, number>,
): ProprPortfolioSnapshot {
  if (!snapshot.configured || !snapshot.selectedAccount) return snapshot;
  if (snapshot.selectedAccountId && detail.accountId && snapshot.selectedAccountId !== detail.accountId) {
    return snapshot;
  }

  let nextOpenOrders = snapshot.openOrders;
  let nextOpenPositions = snapshot.openPositions;

  if (detail.kind === "tpsl_updated") {
    const cancelledSet = new Set(detail.cancelledOrderIds);
    const activeCreated = detail.createdOrders
      .filter((ord) => isActiveProprOrderStatus(ord.status))
      .map((ord) => ({
        ...ord,
        positionId: ord.positionId ?? detail.positionId,
      }));
    const createdIds = new Set(activeCreated.map((o) => o.orderId));

    nextOpenOrders = [
      ...activeCreated,
      ...snapshot.openOrders.filter(
        (ord) => !cancelledSet.has(ord.orderId) && !createdIds.has(ord.orderId),
      ),
    ];
  } else if (detail.kind === "orders_created") {
    const activeCreated = detail.createdOrders
      .filter((ord) => isActiveProprOrderStatus(ord.status))
      .map((ord) => ({
        ...ord,
        positionId: ord.positionId ?? detail.positionId ?? null,
      }));
    const createdIds = new Set(activeCreated.map((o) => o.orderId));
    nextOpenOrders = [
      ...activeCreated,
      ...snapshot.openOrders.filter((ord) => !createdIds.has(ord.orderId)),
    ];

    const closedByMarket =
      Boolean(detail.closePosition && detail.positionId) &&
      detail.createdOrders.some((ord) => String(ord.status || "").toLowerCase() === "filled");
    if (closedByMarket && detail.positionId) {
      nextOpenPositions = snapshot.openPositions.filter(
        (pos) => pos.positionId !== detail.positionId,
      );
      nextOpenOrders = nextOpenOrders.filter((ord) => ord.positionId !== detail.positionId);
    }
  } else if (detail.kind === "order_cancelled") {
    const cancelledGroupId =
      detail.cancelledOrder &&
      !detail.cancelledOrder.reduceOnly &&
      detail.cancelledOrder.orderGroupId
        ? detail.cancelledOrder.orderGroupId
        : null;

    nextOpenOrders = snapshot.openOrders.filter((ord) => {
      if (ord.orderId === detail.orderId) return false;
      if (
        cancelledGroupId &&
        ord.orderGroupId === cancelledGroupId &&
        String(ord.status || "").toLowerCase() === "pending"
      ) {
        return false;
      }
      return true;
    });
  }

  const mergedMarks = liveMarks ? { ...snapshot.marks, ...liveMarks } : snapshot.marks;
  const derived = deriveProprLiveMetrics({
    account: snapshot.selectedAccount,
    positions: nextOpenPositions,
    dailyMetrics: snapshot.dailyMetrics,
    marks: mergedMarks,
  });

  return {
    ...snapshot,
    openOrders: nextOpenOrders,
    openPositions: nextOpenPositions,
    derivedPositions: derived.positions,
    derivedRisk: derived.risk,
    marks: mergedMarks,
  };
}
