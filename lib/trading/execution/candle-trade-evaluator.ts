import { getPipMetrics } from "@/lib/common/formatting";

export interface TradeCandleBar {
  timestamp?: number | string;
  open?: number;
  high: number;
  low: number;
  close?: number;
}

export interface TradeEvaluationParams {
  type: "buy" | "sell";
  entryPrice?: number;
  sl?: number;
  tp?: number;
  bars: TradeCandleBar[];
  symbol?: string;
  entryTime?: number | string;
  decimals?: number;
  /** If true, hit price will be the exact SL/TP level instead of candle extreme */
  exactHitPrice?: boolean;
  /** If both TP and SL hit in the same bar, resolve toward the closer level to entry */
  resolveAmbiguityByCloser?: boolean;
}

export interface TradeEvaluationResult {
  status: "TP_HIT" | "SL_HIT" | "OPEN";
  hitPrice?: number;
  hitTime?: string;
  hitBarIndex?: number;
  pipsGained?: number;
  currentPrice: number;
  highestHigh: number;
  lowestLow: number;
  distanceToTpPips?: number;
  distanceToSlPips?: number;
  maxFavorableExcursionPips?: number;
  maxAdverseExcursionPips?: number;
}

/**
 * Pure domain evaluator for trade execution against candle history.
 */
export function evaluateTradeAgainstCandles(
  params: TradeEvaluationParams,
): TradeEvaluationResult | null {
  const { bars, type, sl, tp, entryPrice, symbol, entryTime, decimals = 2 } = params;
  if (!bars || bars.length === 0) return null;

  const lastBar = bars[bars.length - 1]!;
  const currentPrice = lastBar.close ?? lastBar.high;

  let relevantBars = bars;
  if (entryTime) {
    const entryTs =
      typeof entryTime === "number" ? entryTime : new Date(entryTime).getTime();
    if (!isNaN(entryTs)) {
      const filtered = bars.filter((b) => {
        const bTs = typeof b.timestamp === "number" ? b.timestamp : b.timestamp ? new Date(b.timestamp).getTime() : 0;
        return bTs >= entryTs;
      });
      if (filtered.length > 0) {
        relevantBars = filtered;
      }
    }
  }

  const highestHigh = Math.max(...relevantBars.map((b) => b.high));
  const lowestLow = Math.min(...relevantBars.map((b) => b.low));

  const pipsMultiplier = symbol
    ? getPipMetrics(symbol).pipMultiplier
    : decimals === 3 || decimals === 5
      ? 10000
      : decimals === 1
        ? 10
        : 100;

  let status: "TP_HIT" | "SL_HIT" | "OPEN" = "OPEN";
  let hitPrice: number | undefined;
  let hitTime: string | undefined;
  let hitBarIndex: number | undefined;

  for (let i = 0; i < relevantBars.length; i++) {
    const bar = relevantBars[i]!;
    const formatTime = () => {
      if (!bar.timestamp) return undefined;
      return typeof bar.timestamp === "number"
        ? new Date(bar.timestamp).toISOString()
        : String(bar.timestamp);
    };

    if (type === "sell") {
      const isSlHit = sl != null && bar.high >= sl;
      const isTpHit = tp != null && bar.low <= tp;

      if (isSlHit && isTpHit) {
        // Both hit in the same bar
        let hitSlFirst = true;
        if (params.resolveAmbiguityByCloser && entryPrice != null && sl != null && tp != null) {
          const distSl = Math.abs(sl - entryPrice);
          const distTp = Math.abs(entryPrice - tp);
          hitSlFirst = distSl <= distTp;
        }
        if (hitSlFirst) {
          status = "SL_HIT";
          hitPrice = params.exactHitPrice ? sl : bar.high;
        } else {
          status = "TP_HIT";
          hitPrice = params.exactHitPrice ? tp : bar.low;
        }
        hitBarIndex = i;
        hitTime = formatTime();
        break;
      } else if (isSlHit) {
        status = "SL_HIT";
        hitPrice = params.exactHitPrice ? sl : bar.high;
        hitBarIndex = i;
        hitTime = formatTime();
        break;
      } else if (isTpHit) {
        status = "TP_HIT";
        hitPrice = params.exactHitPrice ? tp : bar.low;
        hitBarIndex = i;
        hitTime = formatTime();
        break;
      }
    } else {
      // type === "buy"
      const isSlHit = sl != null && bar.low <= sl;
      const isTpHit = tp != null && bar.high >= tp;

      if (isSlHit && isTpHit) {
        // Both hit in the same bar
        let hitSlFirst = true;
        if (params.resolveAmbiguityByCloser && entryPrice != null && sl != null && tp != null) {
          const distSl = Math.abs(entryPrice - sl);
          const distTp = Math.abs(tp - entryPrice);
          hitSlFirst = distSl <= distTp;
        }
        if (hitSlFirst) {
          status = "SL_HIT";
          hitPrice = params.exactHitPrice ? sl : bar.low;
        } else {
          status = "TP_HIT";
          hitPrice = params.exactHitPrice ? tp : bar.high;
        }
        hitBarIndex = i;
        hitTime = formatTime();
        break;
      } else if (isSlHit) {
        status = "SL_HIT";
        hitPrice = params.exactHitPrice ? sl : bar.low;
        hitBarIndex = i;
        hitTime = formatTime();
        break;
      } else if (isTpHit) {
        status = "TP_HIT";
        hitPrice = params.exactHitPrice ? tp : bar.high;
        hitBarIndex = i;
        hitTime = formatTime();
        break;
      }
    }
  }

  let pipsGained: number | undefined;
  let maxFavorableExcursionPips: number | undefined;
  let maxAdverseExcursionPips: number | undefined;

  if (entryPrice != null) {
    const endPrice = hitPrice ?? currentPrice;
    const pDiff = type === "buy" ? endPrice - entryPrice : entryPrice - endPrice;
    pipsGained = Math.round(pDiff * pipsMultiplier * 10) / 10;

    const mfeDiff = type === "buy" ? highestHigh - entryPrice : entryPrice - lowestLow;
    maxFavorableExcursionPips = Math.max(0, Math.round(mfeDiff * pipsMultiplier * 10) / 10);

    const maeDiff = type === "buy" ? entryPrice - lowestLow : highestHigh - entryPrice;
    maxAdverseExcursionPips = Math.max(0, Math.round(maeDiff * pipsMultiplier * 10) / 10);
  }

  let distanceToTpPips: number | undefined;
  if (tp != null) {
    const tpDiff = type === "buy" ? tp - currentPrice : currentPrice - tp;
    distanceToTpPips = Math.round(tpDiff * pipsMultiplier * 10) / 10;
  }

  let distanceToSlPips: number | undefined;
  if (sl != null) {
    const slDiff = type === "buy" ? currentPrice - sl : sl - currentPrice;
    distanceToSlPips = Math.round(slDiff * pipsMultiplier * 10) / 10;
  }

  return {
    status,
    hitPrice,
    hitTime,
    hitBarIndex,
    pipsGained,
    currentPrice,
    highestHigh,
    lowestLow,
    distanceToTpPips,
    distanceToSlPips,
    maxFavorableExcursionPips,
    maxAdverseExcursionPips,
  };
}
