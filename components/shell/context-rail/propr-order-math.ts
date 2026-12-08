import { computeBreachPrice } from "@/lib/propr/metrics";
import type {
  ProprDerivedAccountRisk,
  ProprOrderSide,
  ProprPositionSide,
} from "@/lib/propr/types";

export type SizeDenomination = "quote" | "base";
export type OffsetUnit = "percent" | "usd";
export type RrRewardUnit = "usd" | "rr";

/**
 * Sanitizes a decimal numeric input string, stripping all non-numeric characters
 * (blocking letters, `e`/`E`, signs) and preserving at most one decimal separator.
 */
export function sanitizeDecimalInput(raw: string, maxDecimals?: number): string {
  const normalized = raw.replace(/,/g, ".").replace(/[^0-9.]/g, "");
  if (!normalized) return "";
  const dotIdx = normalized.indexOf(".");
  if (dotIdx === -1) {
    return normalized;
  }
  const intPart = normalized.slice(0, dotIdx) || "0";
  let fracPart = normalized.slice(dotIdx + 1).replace(/\./g, "");
  if (typeof maxDecimals === "number" && maxDecimals >= 0) {
    fracPart = fracPart.slice(0, maxDecimals);
  }
  return `${intPart}.${fracPart}`;
}

/**
 * Sanitizes an integer numeric input string (strips non-digits and optionally clamps to max).
 */
export function sanitizeIntegerInput(raw: string, max?: number): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (typeof max === "number" && Number.isFinite(max)) {
    const n = Number(digits);
    if (n > max) return String(Math.floor(max));
  }
  return digits;
}

export interface PartialTpSlRow {
  id: string;
  triggerPrice: string;
  qtyBase: string;
}

export function roundToStep(value: number, step: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (!Number.isFinite(step) || step <= 0) return value;
  const decimals = Math.max(0, (String(step).split(".")[1] ?? "").length);
  const rounded = Math.floor((value + 1e-12) / step) * step;
  return Number(rounded.toFixed(Math.min(decimals + 2, 8)));
}

export function computeOrderSizing(params: {
  rawAmount: number;
  denomination: SizeDenomination;
  refPrice: number;
  availableBalance: number;
  leverage: number;
  qtyStep: number;
}) {
  const { rawAmount, denomination, refPrice, availableBalance, leverage, qtyStep } = params;
  const safeLev = Math.max(1, Number.isFinite(leverage) ? leverage : 1);
  const safeAvail = Math.max(0, Number.isFinite(availableBalance) ? availableBalance : 0);
  const buyingPowerUsd = safeAvail * safeLev;
  const safePrice = Number.isFinite(refPrice) && refPrice > 0 ? refPrice : 0;

  let quantityBase = 0;
  let orderValueUsd = 0;

  if (Number.isFinite(rawAmount) && rawAmount > 0 && safePrice > 0) {
    if (denomination === "quote") {
      orderValueUsd = rawAmount;
      quantityBase = roundToStep(rawAmount / safePrice, qtyStep);
    } else {
      quantityBase = roundToStep(rawAmount, qtyStep);
      orderValueUsd = quantityBase * safePrice;
    }
  }

  const marginRequiredUsd = orderValueUsd > 0 ? orderValueUsd / safeLev : 0;
  const utilizationPct =
    buyingPowerUsd > 0 ? Math.min(100, Math.max(0, (orderValueUsd / buyingPowerUsd) * 100)) : 0;

  return {
    buyingPowerUsd,
    quantityBase,
    orderValueUsd,
    marginRequiredUsd,
    utilizationPct,
  };
}

/**
 * Estimates the breach price if the proposed order fills at `refPrice`
 * against the tighter of daily loss limit and max drawdown limit.
 */
export function computeOrderEstimatedBreachPrice(params: {
  derivedRisk: ProprDerivedAccountRisk | null;
  refPrice: number;
  quantityBase: number;
  side: ProprOrderSide;
}): number | null {
  const { derivedRisk, refPrice, quantityBase, side } = params;
  if (!derivedRisk || refPrice <= 0 || quantityBase <= 0) return null;
  const positionSide: ProprPositionSide = side === "buy" ? "long" : "short";
  const equityLimit =
    derivedRisk.maxDailyLossPercent > 0
      ? Math.max(derivedRisk.dailyLimit, derivedRisk.ddLimit)
      : derivedRisk.ddLimit;

  return computeBreachPrice(
    equityLimit,
    derivedRisk.equity,
    refPrice,
    quantityBase,
    positionSide,
  );
}

/**
 * Converts a TP/SL trigger price to % or $ offset relative to `entryPrice`.
 */
export function triggerToOffset(params: {
  kind: "tp" | "sl";
  side: ProprOrderSide;
  entryPrice: number;
  triggerPrice: number;
  quantityBase: number;
  unit: OffsetUnit;
}): number | null {
  const { kind, side, entryPrice, triggerPrice, quantityBase, unit } = params;
  if (entryPrice <= 0 || triggerPrice <= 0) return null;
  const isLong = side === "buy";
  const priceMove =
    kind === "tp"
      ? isLong
        ? triggerPrice - entryPrice
        : entryPrice - triggerPrice
      : isLong
        ? entryPrice - triggerPrice
        : triggerPrice - entryPrice;

  if (unit === "percent") {
    return (priceMove / entryPrice) * 100;
  }
  const qty = Math.max(0, quantityBase);
  return qty > 0 ? priceMove * qty : null;
}

/**
 * Converts a % or $ offset back into a TP/SL trigger price relative to `entryPrice`.
 */
export function offsetToTrigger(params: {
  kind: "tp" | "sl";
  side: ProprOrderSide;
  entryPrice: number;
  offsetValue: number;
  quantityBase: number;
  unit: OffsetUnit;
}): number | null {
  const { kind, side, entryPrice, offsetValue, quantityBase, unit } = params;
  if (entryPrice <= 0 || !Number.isFinite(offsetValue) || offsetValue <= 0) return null;
  const isLong = side === "buy";

  let deltaPrice = 0;
  if (unit === "percent") {
    deltaPrice = entryPrice * (offsetValue / 100);
  } else {
    if (quantityBase <= 0) return null;
    deltaPrice = offsetValue / quantityBase;
  }

  const trigger =
    kind === "tp"
      ? isLong
        ? entryPrice + deltaPrice
        : entryPrice - deltaPrice
      : isLong
        ? entryPrice - deltaPrice
        : entryPrice + deltaPrice;

  return trigger > 0 ? trigger : null;
}

/**
 * Re-synchronizes a Trigger/Offset input pair when entry reference price,
 * order side, or quantity changes (unless the user is actively typing in offset).
 */
export function syncTriggerOffsetPair(params: {
  kind: "tp" | "sl";
  side: ProprOrderSide;
  entryPrice: number;
  quantityBase: number;
  priceDecimals: number;
  triggerInput: string;
  offsetInput: string;
  offsetUnit: OffsetUnit;
  offsetFocused?: boolean;
  refOrSideChanged: boolean;
  qtyChanged: boolean;
}): { triggerInput: string; offsetInput: string } {
  const {
    kind,
    side,
    entryPrice,
    quantityBase,
    priceDecimals,
    triggerInput,
    offsetInput,
    offsetUnit,
    offsetFocused = false,
    refOrSideChanged,
    qtyChanged,
  } = params;

  if (offsetFocused) {
    return { triggerInput, offsetInput };
  }
  if (!refOrSideChanged && !(qtyChanged && offsetUnit === "usd")) {
    return { triggerInput, offsetInput };
  }

  if (triggerInput.trim() !== "") {
    const trigNum = Number(triggerInput);
    const nextOffset = triggerToOffset({
      kind,
      side,
      entryPrice,
      triggerPrice: trigNum,
      quantityBase,
      unit: offsetUnit,
    });
    return {
      triggerInput,
      offsetInput: nextOffset != null && nextOffset > 0 ? nextOffset.toFixed(2) : "",
    };
  }

  if (offsetInput.trim() !== "") {
    const offNum = Number(offsetInput);
    const nextTrigger = offsetToTrigger({
      kind,
      side,
      entryPrice,
      offsetValue: offNum,
      quantityBase,
      unit: offsetUnit,
    });
    if (nextTrigger != null && nextTrigger > 0) {
      return {
        triggerInput: nextTrigger.toFixed(priceDecimals),
        offsetInput,
      };
    }
  }

  return { triggerInput, offsetInput };
}

/**
 * Computes Risk/Reward mode trigger prices from dollar risk (SL) and reward (TP or R:R multiple).
 */
export function computeRiskRewardTriggers(params: {
  side: ProprOrderSide;
  entryPrice: number;
  quantityBase: number;
  riskUsd: number;
  rewardInput: number;
  rewardUnit: RrRewardUnit;
}): {
  slTrigger: number | null;
  tpTrigger: number | null;
  slLossUsd: number | null;
  tpGainUsd: number | null;
} {
  const { side, entryPrice, quantityBase, riskUsd, rewardInput, rewardUnit } = params;
  if (entryPrice <= 0 || quantityBase <= 0) {
    return { slTrigger: null, tpTrigger: null, slLossUsd: null, tpGainUsd: null };
  }

  const isLong = side === "buy";
  const validRisk = Number.isFinite(riskUsd) && riskUsd > 0 ? riskUsd : 0;
  const rewardUsd =
    Number.isFinite(rewardInput) && rewardInput > 0
      ? rewardUnit === "rr"
        ? validRisk * rewardInput
        : rewardInput
      : 0;

  let slTrigger: number | null = null;
  if (validRisk > 0) {
    const slDelta = validRisk / quantityBase;
    const candidate = isLong ? entryPrice - slDelta : entryPrice + slDelta;
    slTrigger = candidate > 0 ? candidate : null;
  }

  let tpTrigger: number | null = null;
  if (rewardUsd > 0) {
    const tpDelta = rewardUsd / quantityBase;
    const candidate = isLong ? entryPrice + tpDelta : entryPrice - tpDelta;
    tpTrigger = candidate > 0 ? candidate : null;
  }

  return {
    slTrigger,
    tpTrigger,
    slLossUsd: validRisk > 0 ? validRisk : null,
    tpGainUsd: rewardUsd > 0 ? rewardUsd : null,
  };
}

/**
 * Estimates the exact Pass Price (profit target equity reached) and Breach Price
 * (tighter of dailyLimit vs max drawdown reached) for an already-open position.
 */
export function computePositionPassAndBreachPrices(params: {
  side: ProprOrderSide;
  entryPrice: number;
  quantityBase: number;
  equity: number;
  positionUnrealizedPnl: number;
  dailyLimit: number;
  ddLimit: number;
  profitTargetEquity: number | null;
}): {
  estimatedPassPrice: number | null;
  estimatedBreachPrice: number | null;
} {
  const {
    side,
    entryPrice,
    quantityBase,
    equity,
    positionUnrealizedPnl,
    dailyLimit,
    ddLimit,
    profitTargetEquity,
  } = params;
  if (entryPrice <= 0 || quantityBase <= 0) {
    return { estimatedPassPrice: null, estimatedBreachPrice: null };
  }

  const isLong = side === "buy";
  const equityExcludingPos = equity - positionUnrealizedPnl;

  let estimatedPassPrice: number | null = null;
  if (profitTargetEquity != null && Number.isFinite(profitTargetEquity)) {
    const neededUsd = profitTargetEquity - equityExcludingPos;
    const candidate = isLong
      ? entryPrice + neededUsd / quantityBase
      : entryPrice - neededUsd / quantityBase;
    if (Number.isFinite(candidate) && candidate > 0) {
      estimatedPassPrice = candidate;
    }
  }

  const tighterBreachEquity = Math.max(dailyLimit, ddLimit);
  let estimatedBreachPrice: number | null = null;
  if (Number.isFinite(tighterBreachEquity) && tighterBreachEquity > 0) {
    const roomUsd = equityExcludingPos - tighterBreachEquity;
    const candidate = isLong
      ? entryPrice - roomUsd / quantityBase
      : entryPrice + roomUsd / quantityBase;
    if (Number.isFinite(candidate) && candidate > 0) {
      estimatedBreachPrice = candidate;
    }
  }

  return { estimatedPassPrice, estimatedBreachPrice };
}

/**
 * Computes estimated PnL (USD) and signed distance (%) for a TP/SL trigger price.
 */
export function computeTpSlEstimatedPnl(params: {
  side: ProprOrderSide;
  entryPrice: number;
  triggerPrice: number;
  quantityBase: number;
}): { estPnl: number; distancePct: number } | null {
  const { side, entryPrice, triggerPrice, quantityBase } = params;
  if (
    !Number.isFinite(entryPrice) ||
    entryPrice <= 0 ||
    !Number.isFinite(triggerPrice) ||
    triggerPrice <= 0 ||
    !Number.isFinite(quantityBase) ||
    quantityBase <= 0
  ) {
    return null;
  }
  const priceMove = side === "buy" ? triggerPrice - entryPrice : entryPrice - triggerPrice;
  return {
    estPnl: priceMove * quantityBase,
    distancePct: (priceMove / entryPrice) * 100,
  };
}
