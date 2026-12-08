import type { RiskGuardConfig, RiskPhaseId, RiskPresetId } from "@/lib/mt5/risk-calc";
import type {
  Mt5AccountSummary,
  Mt5HistoryTrade,
  Mt5PendingOrder,
  Mt5Position,
} from "@/lib/mt5/types";
import { deriveProprLiveMetrics, resolveProprLocalizedText, toFiniteNumber } from "./metrics";
import { resolveProprAsset } from "./symbol-map";
import type {
  ProprAccountSummary,
  ProprOrder,
  ProprPortfolioSnapshot,
  ProprPosition,
  ProprTrade,
} from "./types";

/**
 * Deterministic positive 8-digit numeric ID from a Propr URN (accountId, positionId, tradeId).
 * Keeps ticket/login keys stable across reloads for journal entries, shadow audit, and risk storage.
 */
export function hashProprIdToNumber(rawId: string): number {
  let hash = 2166136261;
  for (let i = 0; i < rawId.length; i++) {
    hash ^= rawId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const unsigned = hash >>> 0;
  return 10_000_000 + (unsigned % 89_999_999);
}

/**
 * Maps a Propr/Hyperliquid asset identifier (e.g. `xyz:GOLD`, `BTC`) to Charterm's canonical symbol
 * (e.g. `XAUUSD`, `BTCUSD`) so charts, counterfactuals, and MT5 tables render consistently.
 */
export function toChartermDisplaySymbol(asset: string, base?: string): string {
  const meta = resolveProprAsset(asset);
  if (meta.chartermSymbol) return meta.chartermSymbol;
  const cleanBase = (base || meta.base || asset).toUpperCase().replace(/^XYZ:/, "");
  if (cleanBase.endsWith("USD")) return cleanBase;
  return `${cleanBase}USD`;
}

function findPositionSlTp(
  positionId: string,
  openOrders: readonly ProprOrder[],
): { sl: number; tp: number } {
  let sl = 0;
  let tp = 0;
  for (const order of openOrders) {
    if (order.positionId !== positionId) continue;
    const trigger = toFiniteNumber(order.triggerPrice ?? order.price, 0);
    if (trigger <= 0) continue;
    if (order.type === "stop_market" || order.type === "stop_limit") {
      sl = trigger;
    } else if (order.type === "take_profit_market" || order.type === "take_profit_limit") {
      tp = trigger;
    }
  }
  return { sl, tp };
}

function buildProprHistoryTrades(
  closedPositions: readonly ProprPosition[],
  trades: readonly ProprTrade[],
): Mt5HistoryTrade[] {
  const tradesByPosition = new Map<string, ProprTrade[]>();
  for (const t of trades) {
    if (!t.positionId) continue;
    const list = tradesByPosition.get(t.positionId) ?? [];
    list.push(t);
    tradesByPosition.set(t.positionId, list);
  }

  const result: Mt5HistoryTrade[] = [];
  const coveredPositionIds = new Set<string>();

  // 1. Reconstruct full round-trip trades from closed positions + their executions
  for (const pos of closedPositions) {
    coveredPositionIds.add(pos.positionId);
    const posTrades = (tradesByPosition.get(pos.positionId) ?? []).slice().sort((a, b) =>
      (a.executedAt || a.createdAt).localeCompare(b.executedAt || b.createdAt),
    );

    const openFill = posTrades.find((t) => t.type === "open") ?? posTrades[0];
    const closeFills = posTrades.filter(
      (t) => t.type === "close" || t.type === "reduce" || t.type === "liquidation" || t.type === "flip",
    );
    const lastCloseFill = closeFills[closeFills.length - 1] ?? posTrades[posTrades.length - 1];

    const totalCloseQty = closeFills.reduce((sum, t) => sum + Math.abs(toFiniteNumber(t.quantity, 0)), 0);
    const volume =
      totalCloseQty > 0
        ? totalCloseQty
        : Math.abs(toFiniteNumber(openFill?.quantity ?? pos.quantity, 0));

    const weightedClosePrice =
      totalCloseQty > 0
        ? closeFills.reduce(
            (sum, t) => sum + Math.abs(toFiniteNumber(t.quantity, 0)) * toFiniteNumber(t.price, 0),
            0,
          ) / totalCloseQty
        : toFiniteNumber(lastCloseFill?.price ?? pos.markPrice, toFiniteNumber(pos.entryPrice, 0));

    const entryPrice = toFiniteNumber(pos.entryPrice, toFiniteNumber(openFill?.price, 0));
    const realizedPnl = toFiniteNumber(pos.realizedPnl, 0);
    const totalFees = toFiniteNumber(
      pos.cumulativeTradingFees,
      posTrades.reduce((sum, t) => sum + Math.abs(toFiniteNumber(t.fee, 0)), 0),
    );
    const funding = toFiniteNumber(pos.cumulativeFunding, 0);

    const openTime = pos.createdAt ?? openFill?.executedAt ?? pos.closedAt ?? new Date().toISOString();
    const closeTime = pos.closedAt ?? lastCloseFill?.executedAt ?? pos.updatedAt ?? openTime;

    result.push({
      ticket: hashProprIdToNumber(pos.positionId),
      symbol: toChartermDisplaySymbol(pos.asset, pos.base),
      type: pos.positionSide === "long" ? "BUY" : "SELL",
      volume,
      openPrice: entryPrice,
      closePrice: weightedClosePrice,
      profit: realizedPnl,
      swap: -funding,
      commission: -Math.abs(totalFees),
      openTime,
      closeTime,
      comment: `Propr ${pos.marginMode.toUpperCase()} ${pos.leverage}x · ${pos.asset}${pos.closeReason ? ` (${pos.closeReason})` : ""}`,
    });
  }

  // 2. Include realized partial closes / reductions from trades whose position isn't in closedPositions
  for (const t of trades) {
    if (coveredPositionIds.has(t.positionId)) continue;
    if (t.type !== "reduce" && t.type !== "close" && t.type !== "liquidation" && t.type !== "flip") {
      continue;
    }
    const pnl = toFiniteNumber(t.realizedPnl, 0);
    const fee = Math.abs(toFiniteNumber(t.fee, 0));
    const closePrice = toFiniteNumber(t.price, 0);

    result.push({
      ticket: hashProprIdToNumber(t.tradeId),
      symbol: toChartermDisplaySymbol(t.asset, t.base),
      type: t.positionSide === "long" ? "BUY" : "SELL",
      volume: Math.abs(toFiniteNumber(t.quantity, 0)),
      openPrice: toFiniteNumber(t.markPriceAtOrder, closePrice),
      closePrice,
      profit: pnl,
      swap: 0,
      commission: -fee,
      openTime: t.createdAt,
      closeTime: t.executedAt || t.createdAt,
      comment: `Propr ${t.type.toUpperCase()} (${t.liquidityType}) · ${t.asset}`,
    });
  }

  return result.sort((a, b) => b.closeTime.localeCompare(a.closeTime));
}

/**
 * Resolves the closest official Propr Playbook modelId from a live Propr account summary.
 */
export function resolveProprModelId(account: ProprAccountSummary): string {
  const haystack = `${account.slug ?? ""} ${resolveProprLocalizedText(account.label)}`.toLowerCase();
  if (haystack.includes("turbo")) return "propr_turbo_1step";
  if (/\bpro\b/.test(haystack) && !haystack.includes("propr")) return "propr_pro_1step";
  if (
    haystack.includes("2-step") ||
    haystack.includes("2step") ||
    account.drawdownType === "trailing" ||
    account.maxDailyLossPercent >= 5
  ) {
    return "propr_classic_2step";
  }
  return "propr_classic_1step";
}

/**
 * Synthesizes an exact MT5-compatible RiskGuardConfig from a Propr Challenge or Funded account.
 */
export function buildProprRiskGuardConfig(account: ProprAccountSummary): RiskGuardConfig {
  const initialBalance = Math.max(1, account.initialBalance);
  const isFunded = account.kind !== "challenge";
  const safeLabel = resolveProprLocalizedText(account.label, "Propr");
  const safePhase = resolveProprLocalizedText(account.phaseName);
  const phaseLabel = safePhase ? ` · ${safePhase}` : "";
  const isPhase2 =
    !isFunded && /\b(phase\s*2|step\s*2|p2|verification|stage\s*2)\b/i.test(safePhase);
  const phase: RiskPhaseId = isFunded ? "funded" : isPhase2 ? "phase2" : "phase1";
  const preset: RiskPresetId = isFunded
    ? "propr_funded"
    : isPhase2
      ? "propr_p2"
      : "propr_p1";

  return {
    preset,
    firm: "propr",
    phase,
    modelId: resolveProprModelId(account),
    presetName: `Propr ${safeLabel}${phaseLabel}`,
    initialBalance,
    maxDailyLossPercent: account.maxDailyLossPercent,
    maxTotalLossPercent: account.maxDrawdownPercent,
    profitTargetPercent: account.profitTargetPercent ?? 0,
    minTradingDays: 0,
    oneRAmount: Math.max(10, Math.round(initialBalance * 0.005)),
    drawdownType: account.drawdownType === "trailing" ? "trailing_equity" : "static",
    useHighWaterMarkForDaily: false,
    activeAssetClass: "crypto",
  };
}

function isActiveOrderStatus(status?: string | null): boolean {
  const s = String(status || "").toLowerCase();
  return s === "open" || s === "pending" || s === "partially_filled";
}

function normalizePendingOrderType(rawType: string): Mt5PendingOrder["orderType"] {
  const t = String(rawType || "").toLowerCase();
  if (t === "stop_limit") return "stop_limit";
  if (t === "stop_market") return "stop_market";
  if (t === "take_profit_market") return "take_profit_market";
  if (t === "take_profit_limit") return "take_profit_limit";
  return "limit";
}

/**
 * Converts active Propr open/pending orders into chart-ready `Mt5PendingOrder` items,
 * pairing `orderGroupId`-linked pending SL/TP legs with their parent Limit entry order
 * while omitting conditional SL/TP legs already mapped onto open positions.
 */
export function adaptProprOpenOrders(
  openOrders: readonly ProprOrder[],
  openPositions: readonly ProprPosition[] = [],
): Mt5PendingOrder[] {
  if (!openOrders || openOrders.length === 0) return [];

  const activeOrders = openOrders.filter((o) => isActiveOrderStatus(o.status));
  if (activeOrders.length === 0) return [];

  const openPosIds = new Set(openPositions.map((p) => p.positionId));
  const entryByGroup = new Map<string, ProprOrder>();
  for (const ord of activeOrders) {
    if (
      !ord.reduceOnly &&
      ord.orderGroupId &&
      (ord.type === "limit" || ord.type === "stop_limit" || ord.type === "stop_market")
    ) {
      entryByGroup.set(ord.orderGroupId, ord);
    }
  }

  const groupSlTp = new Map<string, { sl: number; tp: number }>();
  for (const ord of activeOrders) {
    if (!ord.reduceOnly || ord.positionId || !ord.orderGroupId || !entryByGroup.has(ord.orderGroupId)) {
      continue;
    }
    const trigger = toFiniteNumber(ord.triggerPrice ?? ord.price, 0);
    if (trigger <= 0) continue;
    const entry = groupSlTp.get(ord.orderGroupId) ?? { sl: 0, tp: 0 };
    if (ord.type === "stop_market" || ord.type === "stop_limit") {
      entry.sl = trigger;
    } else if (ord.type === "take_profit_market" || ord.type === "take_profit_limit") {
      entry.tp = trigger;
    }
    groupSlTp.set(ord.orderGroupId, entry);
  }

  const result: Mt5PendingOrder[] = [];
  for (const ord of activeOrders) {
    const typeLower = String(ord.type || "").toLowerCase();
    const isLimitOrStopEntry =
      !ord.reduceOnly &&
      (typeLower === "limit" || typeLower === "stop_limit" || typeLower === "stop_market");
    const isReduceOnlyLimit = ord.reduceOnly && typeLower === "limit";
    const isUnattachedConditional =
      ord.reduceOnly &&
      !ord.positionId &&
      (!ord.orderGroupId || !entryByGroup.has(ord.orderGroupId)) &&
      (typeLower === "stop_market" ||
        typeLower === "stop_limit" ||
        typeLower === "take_profit_market" ||
        typeLower === "take_profit_limit") &&
      openPosIds.size === 0;

    if (!isLimitOrStopEntry && !isReduceOnlyLimit && !isUnattachedConditional) {
      continue;
    }

    const price = toFiniteNumber(
      typeLower === "limit" ? (ord.price ?? ord.triggerPrice) : (ord.triggerPrice ?? ord.price),
      0,
    );
    const volume = Math.abs(toFiniteNumber(ord.quantity, 0));
    if (price <= 0 || volume <= 0) continue;

    const filledVolume = Math.max(0, toFiniteNumber(ord.cumulativeQuantity, 0));
    const attached = ord.orderGroupId && isLimitOrStopEntry ? groupSlTp.get(ord.orderGroupId) : undefined;

    result.push({
      id: ord.orderId,
      symbol: toChartermDisplaySymbol(ord.asset, ord.base),
      side: ord.side === "buy" ? "BUY" : "SELL",
      orderType: normalizePendingOrderType(typeLower),
      volume,
      ...(filledVolume > 0 ? { filledVolume } : {}),
      price,
      ...(attached?.sl ? { sl: attached.sl } : {}),
      ...(attached?.tp ? { tp: attached.tp } : {}),
      ...(ord.reduceOnly ? { reduceOnly: true } : {}),
      ...(ord.timeInForce ? { timeInForce: ord.timeInForce } : {}),
      ...(ord.status ? { status: ord.status } : {}),
      ...(ord.createdAt ? { createdAt: ord.createdAt } : {}),
      ...(ord.positionId ? { positionId: ord.positionId } : {}),
      ...(ord.orderGroupId ? { orderGroupId: ord.orderGroupId } : {}),
    });
  }

  return result;
}

export interface AdaptedProprMt5Bundle {
  account: Mt5AccountSummary;
  positions: Mt5Position[];
  pendingOrders: Mt5PendingOrder[];
  history: Mt5HistoryTrade[];
  riskConfig: RiskGuardConfig;
  proprAccount: ProprAccountSummary;
}

/**
 * Adapts a live Propr snapshot (+ optional real-time WebSocket mark prices) into the unified
 * MT5 portfolio data model so AccountSpine, Mt5Dashboard, TradeJournal, RiskGuard, and ShadowAudit
 * work identically for Propr accounts in strictly read-only mode.
 */
export function adaptProprSnapshotToMt5(
  snapshot: ProprPortfolioSnapshot,
  liveMarks?: Record<string, number>,
): AdaptedProprMt5Bundle | null {
  const acc = snapshot.selectedAccount;
  if (!acc) return null;

  const mergedMarks = { ...snapshot.marks, ...(liveMarks ?? {}) };
  const derived = deriveProprLiveMetrics({
    account: acc,
    positions: snapshot.openPositions,
    dailyMetrics: snapshot.dailyMetrics,
    marks: mergedMarks,
  });

  const positions: Mt5Position[] = derived.positions.map((dp) => {
    const rawPos = snapshot.openPositions.find((p) => p.positionId === dp.positionId);
    const { sl, tp } = findPositionSlTp(dp.positionId, snapshot.openOrders);
    return {
      ticket: hashProprIdToNumber(dp.positionId),
      symbol: toChartermDisplaySymbol(dp.asset, dp.base),
      type: dp.positionSide === "long" ? "BUY" : "SELL",
      volume: dp.quantity,
      openPrice: dp.entryPrice,
      currentPrice: dp.markPrice,
      sl,
      tp,
      profit: dp.unrealizedPnl,
      swap: -dp.cumulativeFunding,
      commission: -Math.abs(dp.cumulativeTradingFees),
      openTime: rawPos?.createdAt ?? new Date(snapshot.fetchedAt).toISOString(),
      comment: `${dp.marginMode.toUpperCase()} ${dp.leverage}x · ${dp.asset}`,
    };
  });

  const pendingOrders = adaptProprOpenOrders(snapshot.openOrders, snapshot.openPositions);
  const history = buildProprHistoryTrades(snapshot.closedPositions, snapshot.trades);
  const margin = acc.crossPositionMargin + acc.isolatedPositionMargin;
  const equity = derived.risk.equity;
  const marginLevel = margin > 0 ? (equity / margin) * 100 : 0;
  const maxPosLev = derived.positions.reduce((m, p) => Math.max(m, p.leverage), 0);
  const totalRealizedProfit = acc.balance - acc.initialBalance;

  const safeLabel = resolveProprLocalizedText(acc.label, "Propr");
  const safePhase = resolveProprLocalizedText(acc.phaseName);
  const safeCurrency = resolveProprLocalizedText(acc.currency, "USDC");

  const account: Mt5AccountSummary = {
    login: hashProprIdToNumber(acc.accountId),
    name: `${safeLabel}${safePhase ? ` · ${safePhase}` : ""}`,
    broker: "Propr (Hyperliquid)",
    server: acc.kind === "challenge" ? "Propr-Challenge-Live" : "Propr-Funded-Live",
    currency: safeCurrency,
    balance: acc.balance,
    equity,
    margin,
    freeMargin: derived.risk.availableBalance,
    marginLevel,
    floatingProfit: derived.risk.totalUnrealizedPnl,
    leverage: maxPosLev > 0 ? maxPosLev : 10,
    isLive: true,
    initialBalance: acc.initialBalance,
    totalRealizedProfit,
    dailyStartingEquity: derived.risk.dailyLossBase,
    lastUpdated: new Date(snapshot.fetchedAt).toISOString(),
  };

  return {
    account,
    positions,
    pendingOrders,
    history,
    riskConfig: buildProprRiskGuardConfig(acc),
    proprAccount: acc,
  };
}
