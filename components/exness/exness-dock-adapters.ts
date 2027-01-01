import type {
  ExnessDeal,
  ExnessOrder,
  ExnessPosition,
  ExnessSnapshot,
  ExnessTick,
} from "@/lib/exness/types";
import type {
  Mt5AccountSummary,
  Mt5HistoryTrade,
  Mt5PendingOrder,
  Mt5Position,
} from "@/lib/mt5/types";
import { exnessPnl, numOr } from "./exness-calc";

type RawPosition = ExnessPosition & {
  raw?: {
    direction?: string;
    create_time?: string;
    commission?: string;
    swap?: string;
  };
};

type RawDeal = ExnessDeal & {
  raw?: {
    deal?: {
      deal_id?: string;
      type?: string;
      instrument?: string;
      side?: string;
      direction?: string;
      volume?: string;
      price?: string;
      open_price?: string;
      profit?: { amount?: string; currency?: string } | string;
      commission?: string;
      swap?: string;
      comment?: string;
      create_time?: string;
    };
    event_time?: string;
  };
};

export function exnessPositionSide(pos: RawPosition): "BUY" | "SELL" {
  const s = (pos.side || pos.raw?.direction || "").toUpperCase();
  return s === "BUY" ? "BUY" : "SELL";
}

export function adaptExnessAccount(snap?: ExnessSnapshot | null): Mt5AccountSummary | undefined {
  if (!snap?.configured || !snap.accountState) return undefined;
  const acct = snap.account;
  const st = snap.accountState;
  const bal = numOr(st.balance, 0);
  const eq = numOr(st.equity, 0);
  const used = numOr(st.usedMargin, 0);
  const lev = numOr(st.leverage || acct?.leverage, 0);
  const acctId = acct?.accountId || snap.config.accountId;
  return {
    login: Number.parseInt(acctId, 10) || 0,
    name: acct?.accountType || "Exness",
    broker: `Exness #${acctId}`,
    server: "exness-api",
    currency: acct?.currency || "USD",
    balance: bal,
    equity: eq,
    margin: used,
    freeMargin: Math.max(0, eq - used),
    marginLevel: used > 0 ? (eq / used) * 100 : 0,
    floatingProfit: eq - bal,
    leverage: lev,
    isLive: Boolean(acct && !acct.isDemo && !snap.offline),
    lastUpdated: st.updatedAtMs
      ? new Date(st.updatedAtMs).toISOString()
      : new Date().toISOString(),
  };
}

export function adaptExnessPositions(
  snap?: ExnessSnapshot | null,
  liveTick?: ExnessTick | null,
  liveTicks?: Record<string, ExnessTick>,
): Mt5Position[] {
  const list = (snap?.positions ?? []) as RawPosition[];
  const currency = snap?.account?.currency || "USD";
  const allTicks = { ...(snap?.ticks ?? {}), ...(liveTicks ?? {}) };

  return list.map((pos) => {
    const inst = pos.instrument.toUpperCase();
    const side = exnessPositionSide(pos);
    const openPrice = numOr(pos.openPrice, 0);
    const volume = numOr(pos.volume, 0);
    const cond =
      snap?.positionConditions?.[inst] ??
      (snap?.conditions?.instrument?.toUpperCase() === inst ? snap.conditions : undefined);
    const tick =
      allTicks[inst] ??
      (liveTick && liveTick.instrument.toUpperCase() === inst
        ? liveTick
        : snap?.tick && snap.tick.instrument.toUpperCase() === inst
          ? snap.tick
          : null);
    const currentPrice = tick ? (side === "BUY" ? tick.bid : tick.ask) : openPrice;
    const computedPnl =
      pos.profit != null && pos.profit !== ""
        ? numOr(pos.profit, 0)
        : tick && openPrice > 0 && volume > 0 && cond
          ? exnessPnl(
              cond,
              openPrice,
              currentPrice,
              volume,
              side === "BUY" ? "buy" : "sell",
              currency,
              allTicks,
            ) ?? 0
          : 0;
    const openTime =
      pos.openTime || pos.raw?.create_time || new Date().toISOString();

    return {
      ticket: Number.parseInt(pos.positionId, 10) || 0,
      symbol: pos.instrument,
      type: side,
      volume,
      openPrice,
      currentPrice,
      sl: pos.stopLossPrice ? numOr(pos.stopLossPrice, 0) : 0,
      tp: pos.takeProfitPrice ? numOr(pos.takeProfitPrice, 0) : 0,
      profit: computedPnl,
      swap: pos.swap ? numOr(pos.swap, 0) : numOr(pos.raw?.swap, 0),
      commission: pos.commission ? numOr(pos.commission, 0) : numOr(pos.raw?.commission, 0),
      openTime,
      comment: `exness:${pos.positionId}`,
    };
  });
}

const NON_TRADE_DEAL_TYPES = new Set([
  "balance",
  "credit",
  "open",
  "correction",
  "bonus",
  "rebate",
  "dividend",
  "charge",
]);

export function adaptExnessDeals(deals: ExnessDeal[]): Mt5HistoryTrade[] {
  return (deals as RawDeal[])
    .filter((d) => {
      const inner = d.raw?.deal;
      const dealType = (d.dealType || inner?.type || "").toLowerCase();
      const inst = d.instrument || inner?.instrument;
      if (!inst) return false;
      if (NON_TRADE_DEAL_TYPES.has(dealType)) return false;
      return true;
    })
    .map((d) => {
      const inner = d.raw?.deal;
      const dealId = d.dealId || inner?.deal_id || "";
      const dealType = (d.dealType || inner?.type || "").toLowerCase();
      const rawProfit =
        d.profit ??
        (typeof inner?.profit === "object" ? inner?.profit?.amount : inner?.profit);
      const sideRaw = (d.side || inner?.side || inner?.direction || "").toUpperCase();
      const price = numOr(d.price ?? inner?.price ?? inner?.open_price, 0);
      const time = d.time || inner?.create_time || d.raw?.event_time || new Date().toISOString();

      return {
        ticket: Number.parseInt(dealId, 10) || 0,
        symbol: d.instrument || inner?.instrument || dealType.toUpperCase() || "DEAL",
        type: sideRaw === "SELL" ? ("SELL" as const) : ("BUY" as const),
        volume: numOr(d.volume ?? inner?.volume, 0),
        openPrice: price,
        closePrice: price,
        profit: numOr(rawProfit, 0),
        swap: numOr(d.swap ?? inner?.swap, 0),
        commission: numOr(d.commission ?? inner?.commission, 0),
        openTime: time,
        closeTime: time,
        comment: inner?.comment || dealType || undefined,
      };
    });
}

type RawOrder = ExnessOrder & {
  raw?: {
    order?: {
      order_id?: string;
      instrument?: string;
      side?: string;
      direction?: string;
      order_type?: string;
      type?: string;
      state?: string;
      status?: string;
      volume?: string;
      price?: string;
      stop_loss_price?: string;
      take_profit_price?: string;
      position_id?: string;
      create_time?: string;
    };
    direction?: string;
    order_type?: string;
    type?: string;
    state?: string;
    create_time?: string;
  };
};

export function adaptExnessPendingOrders(orders?: ExnessOrder[] | null): Mt5PendingOrder[] {
  return ((orders ?? []) as RawOrder[])
    .map((o) => {
      const inner = o.raw?.order;
      const id = o.orderId || inner?.order_id || "";
      const symbol = o.instrument || inner?.instrument || "";
      const sideRaw = (o.side || inner?.side || inner?.direction || o.raw?.direction || "").toUpperCase();
      const rawType = (o.orderType || inner?.order_type || inner?.type || o.raw?.order_type || o.raw?.type || "limit").toLowerCase();
      const orderType: Mt5PendingOrder["orderType"] = rawType.includes("stop")
        ? rawType.includes("limit")
          ? "stop_limit"
          : "stop_market"
        : "limit";
      const price = numOr(o.price || inner?.price, 0);
      const volume = numOr(o.volume || inner?.volume, 0);
      const sl = o.stopLossPrice || inner?.stop_loss_price;
      const tp = o.takeProfitPrice || inner?.take_profit_price;
      return {
        id,
        symbol,
        side: sideRaw === "SELL" ? ("SELL" as const) : ("BUY" as const),
        orderType,
        volume,
        price,
        sl: sl ? numOr(sl, 0) : undefined,
        tp: tp ? numOr(tp, 0) : undefined,
        status: o.status || inner?.state || inner?.status || o.raw?.state,
        createdAt: o.openTime || inner?.create_time || o.raw?.create_time || undefined,
        positionId: o.positionId ?? inner?.position_id ?? null,
      };
    })
    .filter((o) => Boolean(o.id && o.symbol && o.price > 0));
}
