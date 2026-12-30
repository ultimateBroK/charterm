export interface ReplayBar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

export type ReplayOrderKind = "market" | "limit" | "stop";
export type ReplaySide = "buy" | "sell";

export interface ReplayPendingOrder {
  id: number;
  symbol: string;
  side: ReplaySide;
  kind: Exclude<ReplayOrderKind, "market">;
  lots: number;
  price: number;
  sl: number | null;
  tp: number | null;
  placedAt: number;
}

export interface ReplayPosition {
  id: number;
  symbol: string;
  side: ReplaySide;
  lots: number;
  entry: number;
  sl: number | null;
  tp: number | null;
  openedAt: number;
}

export interface ReplayClosedTrade extends ReplayPosition {
  exit: number;
  closedAt: number;
  reason: "manual" | "SL" | "TP";
  pnlUsd: number;
}

export interface ReplayPaperState {
  initialUsd: number;
  nextId: number;
  lastBarTime: number | null;
  contractSize: number;
  /** Settlement-to-USD multiplier (e.g. 1 for USD-quoted, ~0.0063 for USDJPY). */
  fx: number;
  pending: ReplayPendingOrder[];
  positions: ReplayPosition[];
  history: ReplayClosedTrade[];
}

export function createReplayState(
  initialUsd = 10_000,
  contractSize = 100,
  fx = 1,
): ReplayPaperState {
  return {
    initialUsd: Math.max(1, initialUsd),
    nextId: 1,
    lastBarTime: null,
    contractSize: Math.max(1, contractSize),
    fx: Number.isFinite(fx) && fx > 0 ? fx : 1,
    pending: [],
    positions: [],
    history: [],
  };
}

export function validateReplayProtection(
  side: ReplaySide,
  entry: number,
  sl: number | null,
  tp: number | null,
): "sl" | "tp" | null {
  if (!Number.isFinite(entry) || entry <= 0) return null;
  const dir = side === "buy" ? 1 : -1;
  if (sl !== null) {
    if (!Number.isFinite(sl) || sl <= 0 || (entry - sl) * dir <= 0) return "sl";
  }
  if (tp !== null) {
    if (!Number.isFinite(tp) || tp <= 0 || (tp - entry) * dir <= 0) return "tp";
  }
  return null;
}

function calcPnl(
  side: ReplaySide,
  entry: number,
  exit: number,
  lots: number,
  contractSize: number,
  fx = 1,
): number {
  const dir = side === "buy" ? 1 : -1;
  const safeFx = Number.isFinite(fx) && fx > 0 ? fx : 1;
  return Number(((exit - entry) * dir * lots * contractSize * safeFx).toFixed(2));
}

export function placeReplayOrder(
  state: ReplayPaperState,
  input: {
    symbol: string;
    side: ReplaySide;
    kind: ReplayOrderKind;
    lots: number;
    price: number;
    sl?: number | null;
    tp?: number | null;
    time: number;
  },
): ReplayPaperState {
  if (!Number.isFinite(input.lots) || input.lots <= 0 || !Number.isFinite(input.price) || input.price <= 0) {
    return state;
  }
  const id = state.nextId;
  const sl = input.sl !== undefined && input.sl !== null && Number.isFinite(input.sl) && input.sl > 0 ? input.sl : null;
  const tp = input.tp !== undefined && input.tp !== null && Number.isFinite(input.tp) && input.tp > 0 ? input.tp : null;
  if (validateReplayProtection(input.side, input.price, sl, tp)) {
    return state;
  }

  if (input.kind === "market") {
    return {
      ...state,
      nextId: id + 1,
      positions: [
        ...state.positions,
        {
          id,
          symbol: input.symbol,
          side: input.side,
          lots: input.lots,
          entry: input.price,
          sl,
          tp,
          openedAt: input.time,
        },
      ],
    };
  }

  return {
    ...state,
    nextId: id + 1,
    pending: [
      ...state.pending,
      {
        id,
        symbol: input.symbol,
        side: input.side,
        kind: input.kind,
        lots: input.lots,
        price: input.price,
        sl,
        tp,
        placedAt: input.time,
      },
    ],
  };
}

export function closeReplayPosition(
  state: ReplayPaperState,
  id: number,
  exit: number,
  closedAt: number,
  reason: ReplayClosedTrade["reason"] = "manual",
): ReplayPaperState {
  const idx = state.positions.findIndex((p) => p.id === id);
  if (idx === -1 || !Number.isFinite(exit) || exit <= 0) return state;
  const pos = state.positions[idx]!;
  const closed: ReplayClosedTrade = {
    ...pos,
    exit,
    closedAt,
    reason,
    pnlUsd: calcPnl(pos.side, pos.entry, exit, pos.lots, state.contractSize, state.fx),
  };
  return {
    ...state,
    positions: [...state.positions.slice(0, idx), ...state.positions.slice(idx + 1)],
    history: [closed, ...state.history],
  };
}

export function cancelReplayOrder(state: ReplayPaperState, id: number): ReplayPaperState {
  return {
    ...state,
    pending: state.pending.filter((o) => o.id !== id),
  };
}

export function modifyReplaySlTp(
  state: ReplayPaperState,
  id: number,
  sl: number | null,
  tp: number | null,
): ReplayPaperState {
  return {
    ...state,
    positions: state.positions.map((p) => {
      if (p.id !== id) return p;
      if (validateReplayProtection(p.side, p.entry, sl, tp)) return p;
      return { ...p, sl, tp };
    }),
  };
}

/**
 * Matches pending orders and SL/TP targets strictly against the single active replay bar.
 * Conservative tie-break: if both SL and TP fall inside the same bar range, SL hits first.
 */
export function advanceReplayBar(state: ReplayPaperState, bar: ReplayBar): ReplayPaperState {
  if (state.lastBarTime !== null && bar.time <= state.lastBarTime) {
    return state;
  }

  let nextPositions = [...state.positions];
  const nextPending: ReplayPendingOrder[] = [];
  const nextHistory = [...state.history];

  // 1. Trigger eligible pending orders against bar [low, high]
  for (const ord of state.pending) {
    const buy = ord.side === "buy";
    const triggered =
      ord.kind === "limit"
        ? buy
          ? bar.low <= ord.price
          : bar.high >= ord.price
        : buy
          ? bar.high >= ord.price
          : bar.low <= ord.price;

    if (triggered) {
      nextPositions.push({
        id: ord.id,
        symbol: ord.symbol,
        side: ord.side,
        lots: ord.lots,
        entry: ord.price,
        sl: ord.sl,
        tp: ord.tp,
        openedAt: bar.time,
      });
    } else {
      nextPending.push(ord);
    }
  }

  // 2. Check SL/TP hits conservatively (SL checked before TP on ambiguous same-bar touches)
  const remainingPositions: ReplayPosition[] = [];
  for (const pos of nextPositions) {
    const buy = pos.side === "buy";
    const slHit =
      pos.sl !== null && (buy ? bar.low <= pos.sl : bar.high >= pos.sl);
    const tpHit =
      pos.tp !== null && (buy ? bar.high >= pos.tp : bar.low <= pos.tp);

    if (slHit) {
      nextHistory.unshift({
        ...pos,
        exit: pos.sl!,
        closedAt: bar.time,
        reason: "SL",
        pnlUsd: calcPnl(pos.side, pos.entry, pos.sl!, pos.lots, state.contractSize, state.fx),
      });
    } else if (tpHit) {
      nextHistory.unshift({
        ...pos,
        exit: pos.tp!,
        closedAt: bar.time,
        reason: "TP",
        pnlUsd: calcPnl(pos.side, pos.entry, pos.tp!, pos.lots, state.contractSize, state.fx),
      });
    } else {
      remainingPositions.push(pos);
    }
  }

  return {
    ...state,
    lastBarTime: bar.time,
    pending: nextPending,
    positions: remainingPositions,
    history: nextHistory,
  };
}

export function replayMetrics(state: ReplayPaperState, markPrice: number | null) {
  const realized = state.history.reduce((sum, h) => sum + h.pnlUsd, 0);
  const floating =
    markPrice && Number.isFinite(markPrice) && markPrice > 0
      ? state.positions.reduce(
          (sum, p) => sum + calcPnl(p.side, p.entry, markPrice, p.lots, state.contractSize, state.fx),
          0,
        )
      : 0;
  const balance = Number((state.initialUsd + realized).toFixed(2));
  const equity = Number((balance + floating).toFixed(2));
  const wins = state.history.filter((h) => h.pnlUsd > 0).length;
  const winRate = state.history.length > 0 ? (wins / state.history.length) * 100 : 0;
  return {
    balance,
    equity,
    realized: Number(realized.toFixed(2)),
    floating: Number(floating.toFixed(2)),
    winRate: Number(winRate.toFixed(1)),
  };
}
