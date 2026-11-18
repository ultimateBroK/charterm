import type { SuiteBar } from "../types";
import {
  f_supersmoother,
  computeAtr,
  computeHighest,
  computeLowest,
} from "../filters/supersmoother";

export type TwinTrendOptions = {
  atrLen?: number;
  sensitivity?: number;
  source?: "close" | "hl2" | "hlc3";
  smoothFilter?: boolean;
  smoothLen?: number;
};

export type TwinTrendResult = {
  signalDirs: (1 | -1)[];
  trailStops: number[];
  macroLs: number[];
  macroSs: number[];
  fastLs: number[];
  fastSs: number[];
  atrValues: number[];
};

/**
 * Port of Twin Trend Volatility Engine (indicator.pine lines 1128-1186)
 * Combines Fast ATR band and Macro ATR band (x2 period, x1.5 mult)
 * to suppress false reversals in large trends.
 */
export function computeTwinTrendVolatility(
  candles: SuiteBar[],
  options?: TwinTrendOptions,
): TwinTrendResult {
  const n = candles.length;
  if (n === 0) {
    return {
      signalDirs: [],
      trailStops: [],
      macroLs: [],
      macroSs: [],
      fastLs: [],
      fastSs: [],
      atrValues: [],
    };
  }

  const atrLen = Math.max(1, options?.atrLen ?? 10);
  const sensitivity = options?.sensitivity ?? 3.0;
  const sourceOpt = options?.source ?? "close";
  const smoothFilter = options?.smoothFilter ?? false;
  const smoothLen = Math.max(1, options?.smoothLen ?? 3);

  // Raw source series
  const rawSrc = new Array<number>(n);
  const highs = new Array<number>(n);
  const lows = new Array<number>(n);

  for (let i = 0; i < n; i++) {
    const c = candles[i]!;
    highs[i] = c.high;
    lows[i] = c.low;
    if (sourceOpt === "hl2") {
      rawSrc[i] = (c.high + c.low) / 2;
    } else if (sourceOpt === "hlc3") {
      rawSrc[i] = (c.high + c.low + c.close) / 3;
    } else {
      rawSrc[i] = c.close;
    }
  }

  const sigSrcVal = smoothFilter
    ? f_supersmoother(rawSrc, smoothLen)
    : rawSrc;

  // ATR fast & macro
  const fastAtr = computeAtr(candles, atrLen);
  const macroLen = Math.max(2, atrLen * 2);
  const macroAtr = computeAtr(candles, macroLen);
  const macroMult = sensitivity * 1.5;

  const fastH = computeHighest(highs, atrLen);
  const fastL = computeLowest(lows, atrLen);
  const macroH = computeHighest(highs, macroLen);
  const macroL = computeLowest(lows, macroLen);

  const signalDirs = new Array<1 | -1>(n);
  const trailStops = new Array<number>(n);
  const macroLs = new Array<number>(n);
  const macroSs = new Array<number>(n);
  const fastLs = new Array<number>(n);
  const fastSs = new Array<number>(n);

  let ttFastLs = fastH[0]! - fastAtr[0]! * sensitivity;
  let ttFastSs = fastL[0]! + fastAtr[0]! * sensitivity;
  let ttFastDir: 1 | -1 = 1;

  let ttMacroLs = macroH[0]! - macroAtr[0]! * macroMult;
  let ttMacroSs = macroL[0]! + macroAtr[0]! * macroMult;
  let ttMacroDir: 1 | -1 = 1;

  let ttDir: 1 | -1 = 1;

  for (let i = 0; i < n; i++) {
    const sigDev = fastAtr[i]! * sensitivity;
    const mDev = macroAtr[i]! * macroMult;

    const fastLsRaw = fastH[i]! - sigDev;
    const fastSsRaw = fastL[i]! + sigDev;
    const macroLsRaw = macroH[i]! - mDev;
    const macroSsRaw = macroL[i]! + mDev;

    const prevFastLs = ttFastLs;
    const prevFastSs = ttFastSs;
    const prevMacroLs = ttMacroLs;
    const prevMacroSs = ttMacroSs;

    const prevSrc = i > 0 ? sigSrcVal[i - 1]! : sigSrcVal[i]!;

    // Update Fast stops
    ttFastLs = prevSrc > prevFastLs ? Math.max(fastLsRaw, prevFastLs) : fastLsRaw;
    ttFastSs = prevSrc < prevFastSs ? Math.min(fastSsRaw, prevFastSs) : fastSsRaw;

    if (sigSrcVal[i]! > prevFastSs) {
      ttFastDir = 1;
    } else if (sigSrcVal[i]! < prevFastLs) {
      ttFastDir = -1;
    }

    // Update Macro stops
    ttMacroLs = prevSrc > prevMacroLs ? Math.max(macroLsRaw, prevMacroLs) : macroLsRaw;
    ttMacroSs = prevSrc < prevMacroSs ? Math.min(macroSsRaw, prevMacroSs) : macroSsRaw;

    if (sigSrcVal[i]! > prevMacroSs) {
      ttMacroDir = 1;
    } else if (sigSrcVal[i]! < prevMacroLs) {
      ttMacroDir = -1;
    }

    // Twin trend consensus rule
    if (ttMacroDir === 1 && ttFastDir === 1) {
      ttDir = 1;
    } else if (ttMacroDir === -1 && ttFastDir === -1) {
      ttDir = -1;
    }

    signalDirs[i] = ttDir;
    trailStops[i] = ttDir === 1 ? ttMacroLs : ttMacroSs;
    macroLs[i] = ttMacroLs;
    macroSs[i] = ttMacroSs;
    fastLs[i] = ttFastLs;
    fastSs[i] = ttFastSs;
  }

  return {
    signalDirs,
    trailStops,
    macroLs,
    macroSs,
    fastLs,
    fastSs,
    atrValues: fastAtr,
  };
}
