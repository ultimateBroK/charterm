/**
 * Classic TA pack: RSI, MACD, ADX (trend strength), ATR (volatility), Bollinger Bands.
 * Built on trading-signals; series aligned to bar indices for chart overlays/panes.
 */
import {
  ADX,
  ATR,
  BollingerBands,
  EMA,
  MACD,
  RSI,
} from "trading-signals";

import type { OhlcBar } from "../analyze";

import { computeDivergences, type DivergencePack } from "./divergence";
import { computeVwapPack, type VwapPack } from "./vwap";

export type RsiPack = {
  period: number;
  value: number | null;
  zone: "overbought" | "oversold" | "neutral" | "insufficient";
  series: Array<{ index: number; value: number }>;
  warnings: string[];
};

export type MacdPack = {
  fast: number;
  slow: number;
  signalPeriod: number;
  macd: number | null;
  signal: number | null;
  histogram: number | null;
  cross: "bullish" | "bearish" | "none" | "insufficient";
  series: Array<{
    index: number;
    macd?: number;
    signal?: number;
    histogram?: number;
  }>;
  warnings: string[];
};

export type AdxPack = {
  period: number;
  adx: number | null;
  plusDi: number | null;
  minusDi: number | null;
  /** Strength of trend regardless of direction */
  strength: "weak" | "moderate" | "strong" | "very_strong" | "insufficient";
  /** Direction from +DI vs -DI when ADX is meaningful */
  bias: "bullish" | "bearish" | "neutral" | "insufficient";
  series: Array<{
    index: number;
    adx?: number;
    plusDi?: number;
    minusDi?: number;
  }>;
  warnings: string[];
};

export type AtrPack = {
  period: number;
  value: number | null;
  /** ATR as % of last close — comparable across pairs */
  pct: number | null;
  series: Array<{ index: number; value: number }>;
  warnings: string[];
};

export type BollingerPack = {
  period: number;
  mult: number;
  upper: number | null;
  middle: number | null;
  lower: number | null;
  /** (close - lower) / (upper - lower), 0–1; null if band collapsed */
  percentB: number | null;
  bandwidth: number | null;
  position: "above_upper" | "below_lower" | "inside" | "insufficient";
  series: Array<{
    index: number;
    upper?: number;
    middle?: number;
    lower?: number;
  }>;
  warnings: string[];
};

export type ClassicIndicatorPack = {
  rsi: RsiPack;
  macd: MacdPack;
  adx: AdxPack;
  atr: AtrPack;
  bollinger: BollingerPack;
  divergence: DivergencePack;
  vwap: VwapPack;
};


function round(n: number | null | undefined, decimals: number): number | null {
  if (n == null || !Number.isFinite(n)) return null;
  return Number(n.toFixed(decimals));
}

function lastOf<T>(arr: T[]): T | undefined {
  return arr.length ? arr[arr.length - 1] : undefined;
}

function adxStrength(
  adx: number | null,
): AdxPack["strength"] {
  if (adx == null) return "insufficient";
  if (adx < 20) return "weak";
  if (adx < 25) return "moderate";
  if (adx < 50) return "strong";
  return "very_strong";
}

/**
 * Compute RSI(14), MACD(12,26,9), ADX(14), ATR(14), BB(20,2) from OHLC.
 */
export function computeClassicPack(
  bars: OhlcBar[],
  options?: {
    decimals?: number;
    rsiPeriod?: number;
    macdFast?: number;
    macdSlow?: number;
    macdSignal?: number;
    adxPeriod?: number;
    atrPeriod?: number;
    bbPeriod?: number;
    bbMult?: number;
    seriesStep?: number;
  },
): ClassicIndicatorPack {
  const decimals = options?.decimals ?? 5;
  const rsiPeriod = options?.rsiPeriod ?? 14;
  const macdFast = options?.macdFast ?? 12;
  const macdSlow = options?.macdSlow ?? 26;
  const macdSignal = options?.macdSignal ?? 9;
  const adxPeriod = options?.adxPeriod ?? 14;
  const atrPeriod = options?.atrPeriod ?? 14;
  const bbPeriod = options?.bbPeriod ?? 20;
  const bbMult = options?.bbMult ?? 2;
  const seriesStep = options?.seriesStep ?? 1;

  const closes = bars.map((b) => b.close);
  const n = bars.length;

  // --- RSI ---
  const rsiInd = new RSI(rsiPeriod);
  const rsiSeriesRaw: Array<number | null> = [];
  const rsiWarnings: string[] = [];
  if (n < rsiPeriod + 1) {
    rsiWarnings.push(`Cần ≥${rsiPeriod + 1} nến cho RSI${rsiPeriod} (có ${n}).`);
  }
  for (const c of closes) {
    rsiInd.add(c);
    if (rsiInd.isStable) {
      try {
        rsiSeriesRaw.push(Number(rsiInd.getResult()));
      } catch {
        rsiSeriesRaw.push(null);
      }
    } else {
      rsiSeriesRaw.push(null);
    }
  }
  const rsiValue = round(
    [...rsiSeriesRaw].reverse().find((v) => v != null) ?? null,
    2,
  );
  let rsiZone: RsiPack["zone"] = "insufficient";
  if (rsiValue != null) {
    if (rsiValue >= 70) rsiZone = "overbought";
    else if (rsiValue <= 30) rsiZone = "oversold";
    else rsiZone = "neutral";
  }
  const rsiSeries: RsiPack["series"] = [];
  for (let i = 0; i < n; i++) {
    if (i % seriesStep !== 0 && i !== n - 1) continue;
    const v = rsiSeriesRaw[i];
    if (v != null && Number.isFinite(v)) {
      rsiSeries.push({ index: i, value: Number(v.toFixed(2)) });
    }
  }

  // --- MACD ---
  const macdInd = new MACD(
    new EMA(macdFast),
    new EMA(macdSlow),
    new EMA(macdSignal),
  );
  const macdRaw: Array<{
    macd: number;
    signal: number;
    histogram: number;
  } | null> = [];
  const macdWarnings: string[] = [];
  const macdMin = macdSlow + macdSignal;
  if (n < macdMin) {
    macdWarnings.push(
      `Cần ≥${macdMin} nến cho MACD(${macdFast},${macdSlow},${macdSignal}) (có ${n}).`,
    );
  }
  for (const c of closes) {
    const r = macdInd.add(c);
    if (r && Number.isFinite(r.macd)) {
      macdRaw.push({
        macd: r.macd,
        signal: r.signal,
        histogram: r.histogram,
      });
    } else {
      macdRaw.push(null);
    }
  }
  // Find last two stable points for cross detection
  const macdStableIdx: number[] = [];
  for (let i = 0; i < macdRaw.length; i++) {
    if (macdRaw[i]) macdStableIdx.push(i);
  }
  const lastMacd = lastOf(macdStableIdx.map((i) => macdRaw[i]!));
  const prevMacd =
    macdStableIdx.length >= 2
      ? macdRaw[macdStableIdx[macdStableIdx.length - 2]!]!
      : null;
  let macdCross: MacdPack["cross"] = "insufficient";
  if (lastMacd && prevMacd) {
    const prevDiff = prevMacd.macd - prevMacd.signal;
    const currDiff = lastMacd.macd - lastMacd.signal;
    if (prevDiff <= 0 && currDiff > 0) macdCross = "bullish";
    else if (prevDiff >= 0 && currDiff < 0) macdCross = "bearish";
    else macdCross = "none";
  } else if (lastMacd) {
    macdCross = "none";
  }
  const macdSeries: MacdPack["series"] = [];
  for (let i = 0; i < n; i++) {
    if (i % seriesStep !== 0 && i !== n - 1) continue;
    const r = macdRaw[i];
    if (!r) continue;
    macdSeries.push({
      index: i,
      macd: round(r.macd, decimals + 1) ?? undefined,
      signal: round(r.signal, decimals + 1) ?? undefined,
      histogram: round(r.histogram, decimals + 1) ?? undefined,
    });
  }

  // --- ADX ---
  const adxInd = new ADX(adxPeriod);
  const adxRaw: Array<{
    adx: number;
    plusDi: number | null;
    minusDi: number | null;
  } | null> = [];
  const adxWarnings: string[] = [];
  if (n < adxPeriod * 2) {
    adxWarnings.push(
      `Cần ≥${adxPeriod * 2} nến cho ADX${adxPeriod} (có ${n}).`,
    );
  }
  for (const b of bars) {
    const r = adxInd.add({
      high: b.high,
      low: b.low,
      close: b.close,
    });
    if (r != null && Number.isFinite(r)) {
      const pdi = adxInd.pdi;
      const mdi = adxInd.mdi;
      adxRaw.push({
        adx: r,
        plusDi: typeof pdi === "number" && Number.isFinite(pdi) ? pdi : null,
        minusDi: typeof mdi === "number" && Number.isFinite(mdi) ? mdi : null,
      });
    } else {
      adxRaw.push(null);
    }
  }
  const lastAdxRow = [...adxRaw].reverse().find((v) => v != null) ?? null;
  const adxVal = round(lastAdxRow?.adx ?? null, 2);
  const plusDi = round(lastAdxRow?.plusDi ?? null, 2);
  const minusDi = round(lastAdxRow?.minusDi ?? null, 2);
  const strength = adxStrength(adxVal);
  let adxBias: AdxPack["bias"] = "insufficient";
  if (adxVal != null && plusDi != null && minusDi != null) {
    if (adxVal < 20) adxBias = "neutral";
    else if (plusDi > minusDi) adxBias = "bullish";
    else if (minusDi > plusDi) adxBias = "bearish";
    else adxBias = "neutral";
  }
  const adxSeries: AdxPack["series"] = [];
  for (let i = 0; i < n; i++) {
    if (i % seriesStep !== 0 && i !== n - 1) continue;
    const r = adxRaw[i];
    if (!r) continue;
    adxSeries.push({
      index: i,
      adx: round(r.adx, 2) ?? undefined,
      plusDi: round(r.plusDi, 2) ?? undefined,
      minusDi: round(r.minusDi, 2) ?? undefined,
    });
  }

  // --- ATR ---
  const atrInd = new ATR(atrPeriod);
  const atrRaw: Array<number | null> = [];
  const atrWarnings: string[] = [];
  if (n < atrPeriod + 1) {
    atrWarnings.push(`Cần ≥${atrPeriod + 1} nến cho ATR${atrPeriod} (có ${n}).`);
  }
  for (const b of bars) {
    const r = atrInd.add({
      high: b.high,
      low: b.low,
      close: b.close,
    });
    if (r != null && Number.isFinite(r)) atrRaw.push(r);
    else atrRaw.push(null);
  }
  const atrValue = round(
    [...atrRaw].reverse().find((v) => v != null) ?? null,
    decimals,
  );
  const lastClose = n ? closes[n - 1]! : null;
  const atrPct =
    atrValue != null && lastClose != null && lastClose !== 0
      ? Number(((atrValue / lastClose) * 100).toFixed(3))
      : null;
  const atrSeries: AtrPack["series"] = [];
  for (let i = 0; i < n; i++) {
    if (i % seriesStep !== 0 && i !== n - 1) continue;
    const v = atrRaw[i];
    if (v != null && Number.isFinite(v)) {
      atrSeries.push({ index: i, value: Number(v.toFixed(decimals)) });
    }
  }

  // --- Bollinger ---
  const bbInd = new BollingerBands(bbPeriod, bbMult);
  const bbRaw: Array<{
    upper: number;
    middle: number;
    lower: number;
  } | null> = [];
  const bbWarnings: string[] = [];
  if (n < bbPeriod) {
    bbWarnings.push(`Cần ≥${bbPeriod} nến cho BB(${bbPeriod}) (có ${n}).`);
  }
  for (const c of closes) {
    const r = bbInd.add(c);
    if (r && Number.isFinite(r.upper)) {
      bbRaw.push(r);
    } else {
      bbRaw.push(null);
    }
  }
  const lastBb = [...bbRaw].reverse().find((v) => v != null) ?? null;
  const bbUpper = round(lastBb?.upper ?? null, decimals);
  const bbMiddle = round(lastBb?.middle ?? null, decimals);
  const bbLower = round(lastBb?.lower ?? null, decimals);
  let percentB: number | null = null;
  let bandwidth: number | null = null;
  let bbPos: BollingerPack["position"] = "insufficient";
  if (
    lastClose != null &&
    bbUpper != null &&
    bbLower != null &&
    bbMiddle != null
  ) {
    const width = bbUpper - bbLower;
    if (width > 0) {
      percentB = Number(((lastClose - bbLower) / width).toFixed(3));
      bandwidth = Number(((width / bbMiddle) * 100).toFixed(3));
      if (lastClose > bbUpper) bbPos = "above_upper";
      else if (lastClose < bbLower) bbPos = "below_lower";
      else bbPos = "inside";
    }
  }
  const bbSeries: BollingerPack["series"] = [];
  for (let i = 0; i < n; i++) {
    if (i % seriesStep !== 0 && i !== n - 1) continue;
    const r = bbRaw[i];
    if (!r) continue;
    bbSeries.push({
      index: i,
      upper: round(r.upper, decimals) ?? undefined,
      middle: round(r.middle, decimals) ?? undefined,
      lower: round(r.lower, decimals) ?? undefined,
    });
  }

  return {
    rsi: {
      period: rsiPeriod,
      value: rsiValue,
      zone: rsiZone,
      series: rsiSeries,
      warnings: rsiWarnings,
    },
    macd: {
      fast: macdFast,
      slow: macdSlow,
      signalPeriod: macdSignal,
      macd: round(lastMacd?.macd ?? null, decimals + 1),
      signal: round(lastMacd?.signal ?? null, decimals + 1),
      histogram: round(lastMacd?.histogram ?? null, decimals + 1),
      cross: macdCross,
      series: macdSeries,
      warnings: macdWarnings,
    },
    adx: {
      period: adxPeriod,
      adx: adxVal,
      plusDi,
      minusDi,
      strength,
      bias: adxBias,
      series: adxSeries,
      warnings: adxWarnings,
    },
    atr: {
      period: atrPeriod,
      value: atrValue,
      pct: atrPct,
      series: atrSeries,
      warnings: atrWarnings,
    },
    bollinger: {
      period: bbPeriod,
      mult: bbMult,
      upper: bbUpper,
      middle: bbMiddle,
      lower: bbLower,
      percentB,
      bandwidth,
      position: bbPos,
      series: bbSeries,
      warnings: bbWarnings,
    },
    divergence: computeDivergences(bars, rsiSeries, macdSeries),
    vwap: computeVwapPack(bars, { decimals, seriesStep }),
  };
}
