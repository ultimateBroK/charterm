import type { OhlcBar } from "../analyze";
import { callRustJsonFree, getChartermCore, packIctSmcBars } from "../native-core";
import { detectBosChoch } from "./bos-choch";
import { detectFvg } from "./fvg";
import { detectLiquidity, identifyDrawOnLiquidity } from "./liquidity";
import { detectOrderBlocks } from "./order-block";
import {
  computePremiumDiscount,
  type PremiumDiscountResult,
} from "./premium-discount";
import { detectSwings } from "./swing";
import type { LiquidityPool } from "./liquidity";
import type { DrawOnLiquidity, SmcAnalysis } from "./types";

export type SmcAnalysisExtended = SmcAnalysis & {
  liquidity: LiquidityPool[];
  premiumDiscount: PremiumDiscountResult | null;
  extremes?: { low: number; high: number };
  drawOnLiquidity?: {
    bsl?: DrawOnLiquidity;
    ssl?: DrawOnLiquidity;
  };
};

/**
 * Full SMC / ICT structure pack from OHLC bars.
 * Dispatches to native Rust FFI (`charterm_ict_smc_binary`) when running under
 * Bun with `libcharterm_core` loaded, falling back transparently to `analyzeSmcTs`.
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
  const core = getChartermCore();
  if (core && bars.length > 0) {
    try {
      const swingLength = Math.max(1, Math.trunc(options?.swingLength ?? 5));
      const decimals = Math.min(10, Math.max(0, Math.trunc(options?.decimals ?? 5)));
      const closeBreak = options?.closeBreak ?? true;
      const includeLiquidity = options?.includeLiquidity ?? true;
      const includePremiumDiscount = options?.includePremiumDiscount ?? true;
      const fvgClose = options?.fvgMitigationMethod === "close";
      const flags =
        (closeBreak ? 1 : 0) |
        (includeLiquidity ? 2 : 0) |
        (includePremiumDiscount ? 4 : 0) |
        (fvgClose ? 8 : 0);

      const packed = packIctSmcBars(bars);
      return callRustJsonFree<SmcAnalysisExtended & { error?: string }>(
        core.ffi,
        core.symbols.charterm_free_string,
        () =>
          core.symbols.charterm_ict_smc_binary(
            core.ffi.ptr(packed),
            BigInt(bars.length),
            BigInt(swingLength),
            decimals,
            flags,
          ),
      );
    } catch {
      // Fall back silently to pure TypeScript analyzeSmcTs
    }
  }
  return analyzeSmcTs(bars, options);
}

/**
 * Pure TypeScript reference implementation of ICT/SMC structure analysis.
 */
export function analyzeSmcTs(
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

  const supports: number[] = [];
  const resistances: number[] = [];

  // 1. Order Block supports & resistances
  for (const o of activeObs) {
    if (o.direction === "bull" && o.bottom < last) {
      supports.push(o.bottom);
      supports.push(o.meanThreshold);
    }
    if (o.direction === "bear" && o.top > last) {
      resistances.push(o.top);
      resistances.push(o.meanThreshold);
    }
  }

  // 2. FVG supports & resistances (including Inversion FVGs)
  for (const z of fvg) {
    if (!z.mitigated) {
      if (z.direction === "bull" && z.bottom < last) {
        supports.push(z.bottom);
        supports.push(z.ce);
      }
      if (z.direction === "bear" && z.top > last) {
        resistances.push(z.top);
        resistances.push(z.ce);
      }
    } else if (z.inversion) {
      // Inversion FVG flips polarity
      if (z.direction === "bear" && z.top < last) {
        supports.push(z.top);
      }
      if (z.direction === "bull" && z.bottom > last) {
        resistances.push(z.bottom);
      }
    }
  }

  // 3. Liquidity pools: BSL (above last) = resistance target; SSL (below last) = support target
  for (const liq of liquidity.filter((l) => !l.swept)) {
    if (liq.side === "sell_side" && liq.level < last) supports.push(liq.level);
    if (liq.side === "buy_side" && liq.level > last) resistances.push(liq.level);
  }

  supports.sort((a, b) => b - a);
  resistances.sort((a, b) => a - b);

  // 4. Draw on Liquidity (DOL)
  const drawOnLiquidity = identifyDrawOnLiquidity(last, liquidity, decimals);

  return {
    swings: swings.slice(-20),
    structure,
    fvg,
    orderBlocks,
    nearestLevels: {
      support: supports[0],
      resistance: resistances[0],
    },
    drawOnLiquidity,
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
  const lastStruct = a.structure[0];
  const activeFvg = a.fvg.filter((f) => !f.mitigated).slice(0, 3);
  const activeOb = a.orderBlocks
    .filter((o) => o.status === "active" || o.status === "breaker")
    .slice(0, 4);
  const unsweptLiq = a.liquidity.filter((l) => !l.swept).slice(0, 4);
  const pd = a.premiumDiscount;
  const dol = a.drawOnLiquidity;

  const parts = [
    `${symbol} ${timeframe.toUpperCase()} SMC`,
    options?.last != null ? `last=${options.last}` : null,
    a.extremes ? `EXTREMES[Low=${a.extremes.low},High=${a.extremes.high}]` : null,
    `swings=${a.swings.length} bars=${a.bars}`,
    lastStruct
      ? `${lastStruct.type.toUpperCase()} ${lastStruct.direction} @${lastStruct.level}${lastStruct.displacement ? " [DISPLACEMENT]" : ""}`
      : "structure=none",
    `FVG_active=${activeFvg.length}`,
    activeFvg
      .map((f) => `${f.direction}[${f.bottom}-${f.top} CE=${f.ce}]`)
      .join(",") || null,
    `OB=${activeOb.length}`,
    activeOb
      .map((o) => `${o.direction}/${o.status}[${o.bottom}-${o.top} MT=${o.meanThreshold}]`)
      .join(",") || null,
    unsweptLiq.length
      ? `Liq=${unsweptLiq.map((l) => `${l.side === "buy_side" ? "BSL" : "SSL"}@${l.level}`).join(",")}`
      : null,
    dol?.bsl || dol?.ssl
      ? `DOL=[${dol.bsl ? `BSL:${dol.bsl.level}` : ""}${dol.bsl && dol.ssl ? " | " : ""}${dol.ssl ? `SSL:${dol.ssl.level}` : ""}]`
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

