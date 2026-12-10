import type {
  ProprAccountSummary,
  ProprDailyMetrics,
  ProprDerivedAccountRisk,
  ProprDerivedPositionMetrics,
  ProprPosition,
} from "./types";

/** Propr official maintenance-margin rate (0.5%) */
export const PROPR_MAINTENANCE_MARGIN_RATE = 0.005;
export const PROPR_TAKER_FEE_RATE = 0.00045;
export const PROPR_MAKER_FEE_RATE = 0.00015;

export function toFiniteNumber(value: string | number | null | undefined, fallback = 0): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : fallback;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

/**
 * Resolves live USD notional value of an open position from quantity and mark/entry price,
 * falling back to a stored notional string when live price is unavailable.
 */
export function resolveProprPositionValue(params: {
  quantity: number;
  markPrice?: number;
  entryPrice?: number;
  fallbackNotional?: string | number | null;
}): number {
  const qty = Math.abs(Number.isFinite(params.quantity) ? params.quantity : 0);
  const price =
    params.markPrice && Number.isFinite(params.markPrice) && params.markPrice > 0
      ? params.markPrice
      : params.entryPrice && Number.isFinite(params.entryPrice) && params.entryPrice > 0
        ? params.entryPrice
        : 0;
  const live = qty * price;
  if (Number.isFinite(live) && live > 0) return live;
  const fallback = Math.abs(toFiniteNumber(params.fallbackNotional, 0));
  return Number.isFinite(fallback) ? fallback : 0;
}

/**
 * Normalizes a Propr text field that may arrive either as a plain string or as a localized map
 * (`{ de, en, es, fr, it, ja, pt, zh }`) when upstream receives `Accept-Language: *` or an unsupported locale.
 */
export function resolveProprLocalizedText(value: unknown, fallback = ""): string {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : fallback;
  }
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const record = value as Record<string, unknown>;
    for (const preferred of ["en", "vi"]) {
      const candidate = record[preferred];
      if (typeof candidate === "string" && candidate.trim().length > 0) {
        return candidate.trim();
      }
    }
    for (const candidate of Object.values(record)) {
      if (typeof candidate === "string" && candidate.trim().length > 0) {
        return candidate.trim();
      }
    }
  }
  return fallback;
}

/**
 * Filters raw positions returned by Propr REST API to genuinely open positions.
 * Handles the documented pitfall where a closed position may still carry status "open" with quantity "0".
 */
export function filterOpenProprPositions(positions: readonly ProprPosition[]): ProprPosition[] {
  return positions.filter((p) => {
    const qty = Math.abs(toFiniteNumber(p.quantity, 0));
    return p.status === "open" && qty > 0;
  });
}

/**
 * Computes the mark price at which account equity would breach `equityLimit`
 * assuming a single position moves linearly with mark price.
 */
export function computeBreachPrice(
  equityLimit: number,
  equity: number,
  mark: number,
  quantity: number,
  positionSide: "long" | "short",
): number | null {
  const absQty = Math.abs(quantity);
  if (!Number.isFinite(equityLimit) || !Number.isFinite(equity) || !Number.isFinite(mark) || absQty <= 0) {
    return null;
  }
  const buffer = equity - equityLimit;
  if (buffer <= 0) return null;
  const offset = buffer / absQty;
  const sign = positionSide === "long" ? 1 : -1;
  const price = sign === 1 ? mark - offset : mark + offset;
  return price > 0 ? price : 0;
}

/**
 * Implements Propr's exact official client-side live derivation formulas:
 * - Per-position uPnL, notional, ROE, maintenance margin, isolated & cross liquidation prices
 * - Account rollup: equity, crossWallet, availableBalance, marginRatio
 * - Prop rules: static/trailing max drawdown, daily loss base (startingBalance + startingIsolatedPositionMargin),
 *   profit target progress, and per-position breach prices.
 */
export function deriveProprLiveMetrics(params: {
  account: ProprAccountSummary;
  positions: readonly ProprPosition[];
  dailyMetrics: ProprDailyMetrics | null;
  marks?: Record<string, number>;
}): {
  positions: ProprDerivedPositionMetrics[];
  risk: ProprDerivedAccountRisk;
} {
  const { account, dailyMetrics, marks = {} } = params;
  const MMR = PROPR_MAINTENANCE_MARGIN_RATE;
  const openRaw = filterOpenProprPositions(params.positions);

  // First pass: per-position mark, uPnL, notional, ROE, maintMargin, isolated liq
  const interim = openRaw.map((p) => {
    const sign = p.positionSide === "long" ? 1 : -1;
    const entryPrice = toFiniteNumber(p.entryPrice);
    const restMark = toFiniteNumber(p.markPrice, entryPrice);
    const liveMark =
      marks[p.asset] ??
      marks[p.base] ??
      (Number.isFinite(restMark) && restMark > 0 ? restMark : entryPrice);
    const qty = Math.abs(toFiniteNumber(p.quantity));
    const leverage = Math.max(1, toFiniteNumber(p.leverage, 1));
    const marginUsed = toFiniteNumber(p.marginUsed);
    const unrealizedPnl = sign * qty * (liveMark - entryPrice);
    const notionalValue = qty * liveMark;
    const roe = marginUsed > 0 ? unrealizedPnl / marginUsed : 0;
    const maintMargin = notionalValue * MMR;

    const inv = 1 / leverage;
    const isolatedLiq =
      sign === 1
        ? Math.max(entryPrice * (1 - inv + MMR), 0)
        : Math.max(entryPrice * (1 + inv - MMR), 0);

    return {
      raw: p,
      sign,
      entryPrice,
      breakEvenPrice: toFiniteNumber(p.breakEvenPrice, entryPrice),
      markPrice: liveMark,
      qty,
      leverage,
      marginUsed,
      unrealizedPnl,
      realizedPnl: toFiniteNumber(p.realizedPnl),
      notionalValue,
      roe,
      maintMargin,
      isolatedLiq,
      cumulativeTradingFees: toFiniteNumber(p.cumulativeTradingFees),
      cumulativeFunding: toFiniteNumber(p.cumulativeFunding),
    };
  });

  // Account rollup
  const totalUnrealizedPnl = interim.reduce((acc, p) => acc + p.unrealizedPnl, 0);
  const crossUnrealizedPnl = interim
    .filter((p) => p.raw.marginMode === "cross")
    .reduce((acc, p) => acc + p.unrealizedPnl, 0);
  const totalMaintMargin = interim.reduce((acc, p) => acc + p.maintMargin, 0);

  const balance = account.balance;
  const equity = balance + totalUnrealizedPnl + account.isolatedPositionMargin;
  const crossWallet = balance + crossUnrealizedPnl;
  const availableBalance = Math.max(
    0,
    crossWallet -
      account.crossPositionMargin -
      account.crossOrderMargin -
      account.isolatedOrderMargin,
  );
  const marginRatio = crossWallet <= 0 ? 1 : totalMaintMargin / crossWallet;

  // Prop firm loss limits & profit target
  const initialBalance = Math.max(1, account.initialBalance);
  const phaseStartingBalance = Math.max(1, account.phaseStartingBalance || initialBalance);
  const highWaterMark = Math.max(account.highWaterMark, equity);

  const ddAmount = (account.maxDrawdownPercent / 100) * initialBalance;
  const ddLimit =
    account.drawdownType === "trailing"
      ? Math.min(highWaterMark - ddAmount, initialBalance)
      : initialBalance - ddAmount;

  const dailyStartBalance = dailyMetrics
    ? toFiniteNumber(dailyMetrics.startingBalance, balance)
    : balance;
  const dailyStartIsoMargin = dailyMetrics
    ? toFiniteNumber(dailyMetrics.startingIsolatedPositionMargin, 0)
    : 0;
  const dailyLossBase = Math.max(1, dailyStartBalance + dailyStartIsoMargin);
  const dailyLimit =
    account.maxDailyLossPercent > 0
      ? dailyLossBase - (account.maxDailyLossPercent / 100) * dailyLossBase
      : 0;

  const ddRef = account.drawdownType === "trailing" ? highWaterMark : phaseStartingBalance;
  const drawdownUsedPct = (Math.max(ddRef - equity, 0) / phaseStartingBalance) * 100;
  const dailyLossUsedPct =
    account.maxDailyLossPercent > 0
      ? (Math.max(dailyLossBase - equity, 0) / dailyLossBase) * 100
      : 0;

  const profitTargetPct = ((equity - phaseStartingBalance) / phaseStartingBalance) * 100;
  const profitTargetEquity =
    account.profitTargetPercent != null && account.profitTargetPercent > 0
      ? phaseStartingBalance * (1 + account.profitTargetPercent / 100)
      : null;
  const profitRemainingUsd =
    profitTargetEquity != null ? Math.max(0, profitTargetEquity - equity) : null;

  const dailyBufferUsd = account.maxDailyLossPercent > 0 ? equity - dailyLimit : Number.POSITIVE_INFINITY;
  const ddBufferUsd = equity - ddLimit;

  const bindingLimit: "daily" | "drawdown" =
    account.maxDailyLossPercent > 0 && dailyBufferUsd <= ddBufferUsd ? "daily" : "drawdown";
  const bindingBufferUsd = bindingLimit === "daily" ? dailyBufferUsd : ddBufferUsd;

  const dailyUtilization =
    account.maxDailyLossPercent > 0 ? dailyLossUsedPct / account.maxDailyLossPercent : 0;
  const ddUtilization =
    account.maxDrawdownPercent > 0 ? drawdownUsedPct / account.maxDrawdownPercent : 0;
  const peakUtil = Math.max(dailyUtilization, ddUtilization);

  const statusTone: "safe" | "warn" | "danger" =
    bindingBufferUsd <= 0 || peakUtil >= 0.8
      ? "danger"
      : peakUtil >= 0.5
        ? "warn"
        : "safe";

  // Second pass: cross liquidation prices + breach prices
  const derivedPositions: ProprDerivedPositionMetrics[] = interim.map((item) => {
    let liquidationPrice = item.isolatedLiq;
    if (item.raw.marginMode === "cross" && item.qty > 0) {
      const otherMM = totalMaintMargin - item.maintMargin;
      const walletExclThis = crossWallet - item.unrealizedPnl;
      liquidationPrice =
        item.sign === 1
          ? Math.max(
              (item.entryPrice * item.qty + otherMM - walletExclThis) / (item.qty * (1 - MMR)),
              0,
            )
          : Math.max(
              (walletExclThis + item.entryPrice * item.qty - otherMM) / (item.qty * (1 + MMR)),
              0,
            );
    }

    const dailyBreachPrice =
      account.maxDailyLossPercent > 0
        ? computeBreachPrice(dailyLimit, equity, item.markPrice, item.qty, item.raw.positionSide)
        : null;
    const drawdownBreachPrice = computeBreachPrice(
      ddLimit,
      equity,
      item.markPrice,
      item.qty,
      item.raw.positionSide,
    );

    return {
      positionId: item.raw.positionId,
      asset: item.raw.asset,
      base: item.raw.base,
      quote: item.raw.quote,
      exchange: item.raw.exchange,
      positionSide: item.raw.positionSide,
      marginMode: item.raw.marginMode,
      leverage: item.leverage,
      quantity: item.qty,
      entryPrice: item.entryPrice,
      breakEvenPrice: item.breakEvenPrice,
      markPrice: item.markPrice,
      marginUsed: item.marginUsed,
      unrealizedPnl: item.unrealizedPnl,
      realizedPnl: item.realizedPnl,
      notionalValue: item.notionalValue,
      roe: item.roe,
      maintMargin: item.maintMargin,
      liquidationPrice,
      dailyBreachPrice,
      drawdownBreachPrice,
      cumulativeTradingFees: item.cumulativeTradingFees,
      cumulativeFunding: item.cumulativeFunding,
    };
  });

  return {
    positions: derivedPositions,
    risk: {
      balance,
      equity,
      crossWallet,
      availableBalance,
      totalUnrealizedPnl,
      crossUnrealizedPnl,
      totalMaintMargin,
      marginRatio,
      highWaterMark,
      initialBalance,
      phaseStartingBalance,
      dailyLossBase,
      dailyLimit,
      dailyBufferUsd: Number.isFinite(dailyBufferUsd) ? dailyBufferUsd : ddBufferUsd,
      dailyLossUsedPct,
      ddAmount,
      ddLimit,
      ddBufferUsd,
      drawdownUsedPct,
      drawdownType: account.drawdownType,
      maxDrawdownPercent: account.maxDrawdownPercent,
      maxDailyLossPercent: account.maxDailyLossPercent,
      profitTargetPercent: account.profitTargetPercent,
      profitTargetPct,
      profitTargetEquity,
      profitRemainingUsd,
      bindingLimit,
      bindingBufferUsd,
      statusTone,
    },
  };
}
