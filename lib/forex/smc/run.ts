import type { OhlcBar } from "../analyze";
import { detectBosChoch } from "./bos-choch";
import { detectFvg } from "./fvg";
import { detectLiquidity } from "./liquidity";
import { detectOrderBlocks } from "./order-block";
import {
  computePremiumDiscount,
  type PremiumDiscountResult,
} from "./premium-discount";
import { detectSwings } from "./swing";
import type { LiquidityPool } from "./liquidity";
import type { SmcAnalysis } from "./types";

export type SmcAnalysisExtended = SmcAnalysis & {
  liquidity: LiquidityPool[];
  premiumDiscount: PremiumDiscountResult | null;
  extremes?: { low: number; high: number };
};

/**
 * Full SMC / ICT structure pack from OHLC bars.
 */
export function analyzeSmc(
  bars: OhlcBar[],
  options?: {
    swingLength?: number;
    decimals?: number;
    closeBreak?: boolean;
    includeLiquidity?: boolean;
    includePremiumDiscount?: boolean;
    fvgMitigationMethod?: "wick" | "close";
  },
): SmcAnalysisExtended {
  const swingLength = options?.swingLength ?? 5;
  const decimals = options?.decimals ?? 5;
  const includeLiquidity = options?.includeLiquidity ?? true;
  const includePremiumDiscount = options?.includePremiumDiscount ?? true;

  let highestHigh = bars.length ? bars[0]!.high : 0;
  let lowestLow = bars.length ? bars[0]!.low : 0;
  for (const b of bars) {
    if (b.high > highestHigh) highestHigh = b.high;
    if (b.low < lowestLow) lowestLow = b.low;
  }

  const swings = detectSwings(bars, swingLength);
  const structure = detectBosChoch(bars, swings, {
    closeBreak: options?.closeBreak,
    decimals,
  });
  const fvg = detectFvg(bars, { decimals, mitigationMethod: options?.fvgMitigationMethod });
  const orderBlocks = detectOrderBlocks(bars, swings, { decimals });
  const liquidity = includeLiquidity
    ? detectLiquidity(bars, swings, { decimals })
    : [];
  const premiumDiscount = includePremiumDiscount
    ? computePremiumDiscount(bars, swings, { decimals })
    : null;

  const last = bars.length ? bars[bars.length - 1]!.close : 0;
  const activeObs = orderBlocks.filter((o) => o.status !== "invalidated");
  const supports = activeObs
    .filter((o) => o.direction === "bull")
    .map((o) => o.bottom)
    .filter((p) => p < last)
    .sort((a, b) => b - a);
  const resistances = activeObs
    .filter((o) => o.direction === "bear")
    .map((o) => o.top)
    .filter((p) => p > last)
    .sort((a, b) => a - b);

  for (const z of fvg.filter((f) => !f.mitigated)) {
    if (z.direction === "bull" && z.bottom < last) supports.push(z.bottom);
    if (z.direction === "bear" && z.top > last) resistances.push(z.top);
  }
  for (const liq of liquidity.filter((l) => !l.swept)) {
    if (liq.side === "buy_side" && liq.level < last) supports.push(liq.level);
    if (liq.side === "sell_side" && liq.level > last) resistances.push(liq.level);
  }
  supports.sort((a, b) => b - a);
  resistances.sort((a, b) => a - b);

  return {
    swings: swings.slice(-20),
    structure,
    fvg,
    orderBlocks,
    nearestLevels: {
      support: supports[0],
      resistance: resistances[0],
    },
    swingLength,
    bars: bars.length,
    liquidity,
    premiumDiscount,
    extremes: { low: lowestLow, high: highestHigh },
  };
}

export function smcModelBrief(
  a: SmcAnalysisExtended,
  symbol: string,
  timeframe: string,
  options?: { last?: number },
): string {
  const lastBos = a.structure[0];
  const activeFvg = a.fvg.filter((f) => !f.mitigated).slice(0, 3);
  const activeOb = a.orderBlocks
    .filter((o) => o.status === "active" || o.status === "breaker")
    .slice(0, 4);
  const liq = a.liquidity.filter((l) => !l.swept).slice(0, 3);
  const pd = a.premiumDiscount;
  const parts = [
    `${symbol} ${timeframe.toUpperCase()} SMC`,
    options?.last != null ? `last=${options.last}` : null,
    a.extremes ? `EXTREMES[Low=${a.extremes.low},High=${a.extremes.high}]` : null,
    `swings=${a.swings.length} bars=${a.bars}`,
    lastBos
      ? `${lastBos.type.toUpperCase()} ${lastBos.direction} @${lastBos.level}`
      : "structure=none",
    `FVG_active=${activeFvg.length}`,
    activeFvg
      .map((f) => `${f.direction}[${f.bottom}-${f.top}]`)
      .join(",") || null,
    `OB=${activeOb.length}`,
    activeOb
      .map((o) => `${o.direction}/${o.status}[${o.bottom}-${o.top}]`)
      .join(",") || null,
    liq.length
      ? `Liq=${liq.map((l) => `${l.side}@${l.level}`).join(",")}`
      : null,
    pd
      ? `PD=${pd.zone} impulse=${pd.impulse} pos=${pd.position} EQ=${pd.equilibrium} H=${pd.dealingRangeHigh} L=${pd.dealingRangeLow} OTE618=${pd.levels.ote618} OTE705=${pd.levels.ote705} OTE79=${pd.levels.ote79}`
      : null,
    a.nearestLevels.support != null ? `nearS=${a.nearestLevels.support}` : null,
    a.nearestLevels.resistance != null
      ? `nearR=${a.nearestLevels.resistance}`
      : null,
  ];
  return parts.filter(Boolean).join(" | ");
}
