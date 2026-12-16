import type { SuiteBar } from "../types";
import { getBarTime } from "../types";
import {
  computeAtr,
  computeHighest,
  computeLowest,
  f_supersmoother,
} from "../filters/supersmoother";
import { computeTwinTrendVolatility } from "../volatility/twin-trend";

export type TrendSignalEngine =
  | "twin_trend"
  | "chandelier"
  | "chandelier_pro"
  | "supertrend"
  | "range_filter";

export type TrendSignalSource = "close" | "hl2" | "hlc3";
export type TrendSlCalcMode = "trail_atr" | "swing" | "atr_mult";
export type TrendSlTrailMode = "dynamic_trail" | "step_lock" | "be_tp1" | "fixed";
export type TrendSlExitMode = "wick" | "close";
export type TrendExecMode = "reverse" | "wait_exit";
export type TrendTp3Action = "exit_full" | "trailing_runner" | "lock_tp1";
export type TrendCredibilityTier = "excellent" | "profitable" | "underperforming";

export type TrendSignalsOptions = {
  engine?: TrendSignalEngine;
  sensitivity?: number;
  atrLen?: number;
  source?: TrendSignalSource;
  smoothFilter?: boolean;
  smoothLen?: number;
  confirmBars?: number;
  trendBiasLen?: number;
  reentryPullback?: boolean;
  slCalcMode?: TrendSlCalcMode;
  slLookback?: number;
  slAtrMult?: number;
  slTrailMode?: TrendSlTrailMode;
  slExitMode?: TrendSlExitMode;
  enableBe?: boolean;
  enableTrailTp2?: boolean;
  tradeExecMode?: TrendExecMode;
  tp3Action?: TrendTp3Action;
  tp1Mult?: number;
  tp2Mult?: number;
  tp3Mult?: number;
};

export const DEFAULT_TREND_SIGNALS_OPTIONS: Required<TrendSignalsOptions> = {
  engine: "twin_trend",
  sensitivity: 3.0,
  atrLen: 10,
  source: "close",
  smoothFilter: false,
  smoothLen: 3,
  confirmBars: 1,
  trendBiasLen: 0,
  reentryPullback: false,
  slCalcMode: "trail_atr",
  slLookback: 5,
  slAtrMult: 1.5,
  slTrailMode: "dynamic_trail",
  slExitMode: "wick",
  enableBe: false,
  enableTrailTp2: true,
  tradeExecMode: "reverse",
  tp3Action: "exit_full",
  tp1Mult: 1.0,
  tp2Mult: 2.0,
  tp3Mult: 3.0,
};

export type TrendSignalMarkerKind =
  | "buy"
  | "sell"
  | "tp1"
  | "tp2"
  | "tp3"
  | "be"
  | "sl"
  | "rev_exit";

export type TrendSignalEvent = {
  barIndex: number;
  time: number;
  price: number;
  kind: TrendSignalMarkerKind;
  isLong: boolean;
  isReentry?: boolean;
  entryPrice?: number;
  slPrice?: number;
  tp1Price?: number;
  tp2Price?: number;
  tp3Price?: number;
  realizedR?: number;
};

export type TrendSignalTrade = {
  id: string;
  isActive: boolean;
  isLong: boolean;
  isReentry?: boolean;
  entryBar: number;
  entryTime: number;
  exitBar: number | null;
  exitTime: number | null;
  exitPrice: number | null;
  exitReason: "tp3" | "be" | "sl" | "reverse" | "open";
  entryPrice: number;
  initSlPrice: number;
  slPrice: number;
  tp1Price: number;
  tp2Price: number;
  tp3Price: number;
  tp1Hit: boolean;
  tp2Hit: boolean;
  tp3Hit: boolean;
  slHit: boolean;
  beHit: boolean;
  pineR: number;
  splitR: number;
};

export type TrendSignalCredibilityStats = {
  totalSignals: number;
  tp1Hits: number;
  tp2Hits: number;
  tp3Hits: number;
  beExits: number;
  slHits: number;
  winRatePct: number;
  tp2RatePct: number;
  tp3RatePct: number;
  beRatePct: number;
  slRatePct: number;
  netR: number;
  credibility: TrendCredibilityTier;
  splitNetR: number;
  splitProfitFactor: number;
  splitMaxDrawdownR: number;
};

export type TrendSignalsProResult = {
  engine: TrendSignalEngine;
  signalDirs: (1 | -1)[];
  trailStops: number[];
  atrValues: number[];
  events: TrendSignalEvent[];
  trades: TrendSignalTrade[];
  currentTrade: TrendSignalTrade | null;
  stats: TrendSignalCredibilityStats;
};

function computeEma(values: number[], length: number): number[] {
  const n = values.length;
  if (n === 0) return [];
  const len = Math.max(1, Math.round(length));
  const alpha = 2.0 / (len + 1);
  const out = new Array<number>(n);
  let prev = values[0] ?? 0;
  out[0] = prev;
  for (let i = 1; i < n; i++) {
    const v = values[i] ?? prev;
    prev = alpha * v + (1 - alpha) * prev;
    out[i] = prev;
  }
  return out;
}

function computeTrueRange(candles: SuiteBar[]): number[] {
  const n = candles.length;
  const tr = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    const c = candles[i]!;
    if (i === 0) {
      tr[i] = Math.max(0, c.high - c.low);
    } else {
      const prevClose = candles[i - 1]!.close;
      tr[i] = Math.max(
        c.high - c.low,
        Math.abs(c.high - prevClose),
        Math.abs(c.low - prevClose),
      );
    }
  }
  return tr;
}

function resolveRawSource(candles: SuiteBar[], source: TrendSignalSource): number[] {
  const n = candles.length;
  const out = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    const c = candles[i]!;
    if (source === "hl2") {
      out[i] = (c.high + c.low) / 2;
    } else if (source === "hlc3") {
      out[i] = (c.high + c.low + c.close) / 3;
    } else {
      out[i] = c.close;
    }
  }
  return out;
}

type EngineSeries = {
  signalDirs: (1 | -1)[];
  trailStops: number[];
  atrValues: number[];
  effectiveSlDist: number[];
};

function computeEngineSeries(
  candles: SuiteBar[],
  opts: Required<TrendSignalsOptions>,
): EngineSeries {
  const n = candles.length;
  if (n === 0) {
    return { signalDirs: [], trailStops: [], atrValues: [], effectiveSlDist: [] };
  }

  if (opts.engine === "twin_trend") {
    const tt = computeTwinTrendVolatility(candles, {
      atrLen: opts.atrLen,
      sensitivity: opts.sensitivity,
      source: opts.source,
      smoothFilter: opts.smoothFilter,
      smoothLen: opts.smoothLen,
    });
    const effectiveSlDist = tt.atrValues.map((a) => a * opts.sensitivity);
    return {
      signalDirs: tt.signalDirs,
      trailStops: tt.trailStops,
      atrValues: tt.atrValues,
      effectiveSlDist,
    };
  }

  const rawSrc = resolveRawSource(candles, opts.source);
  const sigSrc = opts.smoothFilter
    ? f_supersmoother(rawSrc, Math.max(1, opts.smoothLen))
    : rawSrc;

  const baseAtrLen = Math.max(1, opts.atrLen);
  const effectiveAtrLen = opts.engine === "chandelier" ? 1 : baseAtrLen;
  const sigAtr = computeAtr(candles, effectiveAtrLen);
  const effectiveSlDist = new Array<number>(n);
  const signalDirs = new Array<1 | -1>(n);
  const trailStops = new Array<number>(n);

  if (opts.engine === "chandelier" || opts.engine === "chandelier_pro") {
    const highs = candles.map((c) => c.high);
    const lows = candles.map((c) => c.low);
    const hSeries = computeHighest(highs, effectiveAtrLen);
    const lSeries = computeLowest(lows, effectiveAtrLen);
    const isPro = opts.engine === "chandelier_pro";

    let longStop = hSeries[0]! - sigAtr[0]! * opts.sensitivity;
    let shortStop = lSeries[0]! + sigAtr[0]! * opts.sensitivity;
    let dir: 1 | -1 = 1;

    for (let i = 0; i < n; i++) {
      const dev = sigAtr[i]! * opts.sensitivity;
      effectiveSlDist[i] = dev;
      const longRaw = hSeries[i]! - dev;
      const shortRaw = lSeries[i]! + dev;
      const longPrev = longStop;
      const shortPrev = shortStop;
      const prevSrc = i > 0 ? sigSrc[i - 1]! : sigSrc[i]!;

      longStop = prevSrc > longPrev ? Math.max(longRaw, longPrev) : longRaw;
      shortStop = prevSrc < shortPrev ? Math.min(shortRaw, shortPrev) : shortRaw;

      const buffer = isPro ? sigAtr[i]! * 0.2 : 0;
      if (sigSrc[i]! > shortPrev + buffer) {
        dir = 1;
      } else if (sigSrc[i]! < longPrev - buffer) {
        dir = -1;
      }

      signalDirs[i] = dir;
      trailStops[i] = dir === 1 ? longStop : shortStop;
    }

    return { signalDirs, trailStops, atrValues: sigAtr, effectiveSlDist };
  }

  if (opts.engine === "supertrend") {
    let trailUp = 0;
    let trailDn = 0;
    let dir: 1 | -1 | 0 = 0;

    for (let i = 0; i < n; i++) {
      const dev = sigAtr[i]! * opts.sensitivity;
      effectiveSlDist[i] = dev;
      const curUp = sigSrc[i]! - dev;
      const curDn = sigSrc[i]! + dev;

      if (dir === 1) {
        trailUp = Math.max(curUp, trailUp);
        if (sigSrc[i]! < trailUp) {
          dir = -1;
          trailDn = curDn;
        }
      } else if (dir === -1) {
        trailDn = Math.min(curDn, trailDn);
        if (sigSrc[i]! > trailDn) {
          dir = 1;
          trailUp = curUp;
        }
      } else {
        dir = sigSrc[i]! >= candles[i]!.open ? 1 : -1;
        trailUp = curUp;
        trailDn = curDn;
      }

      signalDirs[i] = dir;
      trailStops[i] = dir === 1 ? trailUp : trailDn;
    }

    return { signalDirs, trailStops, atrValues: sigAtr, effectiveSlDist };
  }

  // Range Filter Pro (indi.pine lines 1078-1095)
  const wPer = Math.max(1, baseAtrLen * 2 - 1);
  const tr = computeTrueRange(candles);
  const avTr = computeEma(tr, baseAtrLen);
  const smRngRaw = computeEma(avTr, wPer);

  let rfFilt = sigSrc[0]!;
  let rfDir: 1 | -1 = 1;
  let prevUpBand = rfFilt + smRngRaw[0]! * opts.sensitivity;
  let prevDnBand = rfFilt - smRngRaw[0]! * opts.sensitivity;

  for (let i = 0; i < n; i++) {
    const smRng = smRngRaw[i]! * opts.sensitivity;
    effectiveSlDist[i] = smRng;
    const prevFilt = i > 0 ? rfFilt : sigSrc[i]!;

    if (sigSrc[i]! > prevFilt) {
      rfFilt = sigSrc[i]! - smRng < prevFilt ? prevFilt : sigSrc[i]! - smRng;
    } else {
      rfFilt = sigSrc[i]! + smRng > prevFilt ? prevFilt : sigSrc[i]! + smRng;
    }

    const upBand = rfFilt + smRng;
    const dnBand = rfFilt - smRng;

    if (sigSrc[i]! > rfFilt && sigSrc[i]! > prevUpBand) {
      rfDir = 1;
    } else if (sigSrc[i]! < rfFilt && sigSrc[i]! < prevDnBand) {
      rfDir = -1;
    }

    prevUpBand = upBand;
    prevDnBand = dnBand;

    signalDirs[i] = rfDir;
    trailStops[i] = rfDir === 1 ? dnBand : upBand;
  }

  return { signalDirs, trailStops, atrValues: sigAtr, effectiveSlDist };
}

function computeSplitRealizedR(trade: TrendSignalTrade, finalExitPrice: number): number {
  const initRisk = Math.abs(trade.entryPrice - trade.initSlPrice);
  if (initRisk <= 0) return 0;

  const sign = trade.isLong ? 1 : -1;
  const rAt = (px: number) => (sign * (px - trade.entryPrice)) / initRisk;

  let partsRealized = 0;
  let remainingWeight = 1.0;

  if (trade.tp1Hit) {
    partsRealized += (1 / 3) * rAt(trade.tp1Price);
    remainingWeight -= 1 / 3;
  }
  if (trade.tp2Hit) {
    partsRealized += (1 / 3) * rAt(trade.tp2Price);
    remainingWeight -= 1 / 3;
  }
  if (trade.tp3Hit && trade.exitReason === "tp3") {
    partsRealized += remainingWeight * rAt(trade.tp3Price);
    remainingWeight = 0;
  }
  if (remainingWeight > 1e-9) {
    partsRealized += remainingWeight * rAt(finalExitPrice);
  }
  return partsRealized;
}

/**
 * Pure TypeScript port of Trend Signals Pro + Risk/Reward Plan + Signal Credibility Stats
 * from `indi.pine` (sections 9, 10, 11).
 *
 * Strictly causal bar-by-bar execution (zero lookahead).
 */
export function computeTrendSignalsPro(
  candles: SuiteBar[],
  options?: TrendSignalsOptions,
): TrendSignalsProResult {
  const opts: Required<TrendSignalsOptions> = {
    ...DEFAULT_TREND_SIGNALS_OPTIONS,
    ...options,
  };
  const n = candles.length;
  if (n === 0) {
    return {
      engine: opts.engine,
      signalDirs: [],
      trailStops: [],
      atrValues: [],
      events: [],
      trades: [],
      currentTrade: null,
      stats: {
        totalSignals: 0,
        tp1Hits: 0,
        tp2Hits: 0,
        tp3Hits: 0,
        beExits: 0,
        slHits: 0,
        winRatePct: 0,
        tp2RatePct: 0,
        tp3RatePct: 0,
        beRatePct: 0,
        slRatePct: 0,
        netR: 0,
        credibility: "underperforming",
        splitNetR: 0,
        splitProfitFactor: 0,
        splitMaxDrawdownR: 0,
      },
    };
  }

  const {
    signalDirs: rawSignalDirs,
    trailStops,
    atrValues,
    effectiveSlDist,
  } = computeEngineSeries(candles, opts);

  const confirmBars = Math.max(1, Math.min(5, Math.round(opts.confirmBars)));
  const signalDirs = new Array<1 | -1>(n);
  if (confirmBars <= 1) {
    for (let i = 0; i < n; i++) signalDirs[i] = rawSignalDirs[i]!;
  } else {
    let confirmedDir: 1 | -1 = rawSignalDirs[0]!;
    let pendingDir: 1 | -1 | null = null;
    let pendingCount = 0;
    for (let i = 0; i < n; i++) {
      const rDir = rawSignalDirs[i]!;
      if (rDir === confirmedDir) {
        pendingDir = null;
        pendingCount = 0;
      } else if (rDir === pendingDir) {
        pendingCount += 1;
        if (pendingCount >= confirmBars) {
          confirmedDir = rDir;
          pendingDir = null;
          pendingCount = 0;
        }
      } else {
        pendingDir = rDir;
        pendingCount = 1;
      }
      signalDirs[i] = confirmedDir;
    }
  }

  const closes = candles.map((c) => c.close);
  const biasEma = opts.trendBiasLen > 0 ? computeEma(closes, opts.trendBiasLen) : null;
  const pullbackEma = opts.reentryPullback ? computeEma(closes, 21) : null;

  const highs = candles.map((c) => c.high);
  const lows = candles.map((c) => c.low);
  const swingLowSeries = computeLowest(lows, Math.max(2, opts.slLookback));
  const swingHighSeries = computeHighest(highs, Math.max(2, opts.slLookback));

  let statTotal = 0;
  let statTp1 = 0;
  let statTp2 = 0;
  let statTp3 = 0;
  let statBe = 0;
  let statSl = 0;
  let statNetR = 0;

  let curTrade: TrendSignalTrade | null = null;
  let lastExitBar = -100;
  let pullbackArmed = false;
  const trades: TrendSignalTrade[] = [];
  const events: TrendSignalEvent[] = [];

  for (let i = 0; i < n; i++) {
    const bar = candles[i]!;
    const barTime = getBarTime(bar);
    const sigDir = signalDirs[i]!;
    const prevSigDir = i > 0 ? signalDirs[i - 1]! : sigDir;
    const activeTrailStop = trailStops[i]!;
    const sigAtr = atrValues[i]!;
    const effDist = effectiveSlDist[i]!;

    if (sigDir !== prevSigDir) {
      pullbackArmed = false;
    }

    const prevTradeActive = curTrade?.isActive ?? false;
    const canOpenByExec = opts.tradeExecMode === "reverse" || !prevTradeActive;

    const macroAllowBuy = !biasEma || bar.close >= biasEma[i]!;
    const macroAllowSell = !biasEma || bar.close <= biasEma[i]!;

    const rawBuy = i > 0 && sigDir === 1 && prevSigDir === -1;
    const rawSell = i > 0 && sigDir === -1 && prevSigDir === 1;

    let reentryBuy = false;
    let reentrySell = false;
    if (
      opts.reentryPullback &&
      pullbackEma &&
      i >= 3 &&
      !prevTradeActive &&
      sigDir === prevSigDir &&
      i - lastExitBar >= 2
    ) {
      const emaVal = pullbackEma[i]!;
      const emaPrev = pullbackEma[i - 2]!;
      const prevBar = candles[i - 1]!;
      if (sigDir === 1) {
        if (bar.low <= emaVal) pullbackArmed = true;
        if (
          pullbackArmed &&
          macroAllowBuy &&
          bar.close > emaVal &&
          bar.close > bar.open &&
          bar.close > prevBar.high &&
          emaVal >= emaPrev
        ) {
          reentryBuy = true;
        }
      } else {
        if (bar.high >= emaVal) pullbackArmed = true;
        if (
          pullbackArmed &&
          macroAllowSell &&
          bar.close < emaVal &&
          bar.close < bar.open &&
          bar.close < prevBar.low &&
          emaVal <= emaPrev
        ) {
          reentrySell = true;
        }
      }
    }

    const proBuy = (rawBuy && canOpenByExec && macroAllowBuy) || reentryBuy;
    const proSell = (rawSell && canOpenByExec && macroAllowSell) || reentrySell;

    // Close opposing active trade on raw trend flip even if macro filter prevents opening counter-trend
    if (!proBuy && rawBuy && curTrade && curTrade.isActive && !curTrade.isLong && opts.tradeExecMode === "reverse") {
      const revExitPrice = bar.close;
      const initRisk = Math.abs(curTrade.initSlPrice - curTrade.entryPrice);
      const realizedR = initRisk > 0 ? (curTrade.entryPrice - revExitPrice) / initRisk : 0;
      if (!curTrade.tp1Hit && !curTrade.slHit && !curTrade.beHit) {
        if (realizedR < 0) statSl += 1;
        statNetR += realizedR;
        curTrade.pineR += realizedR;
      }
      curTrade.isActive = false;
      curTrade.exitBar = i;
      curTrade.exitTime = barTime;
      curTrade.exitPrice = revExitPrice;
      curTrade.exitReason = "reverse";
      curTrade.splitR = computeSplitRealizedR(curTrade, revExitPrice);
      lastExitBar = i;
    } else if (!proSell && rawSell && curTrade && curTrade.isActive && curTrade.isLong && opts.tradeExecMode === "reverse") {
      const revExitPrice = bar.close;
      const initRisk = Math.abs(curTrade.entryPrice - curTrade.initSlPrice);
      const realizedR = initRisk > 0 ? (revExitPrice - curTrade.entryPrice) / initRisk : 0;
      if (!curTrade.tp1Hit && !curTrade.slHit && !curTrade.beHit) {
        if (realizedR < 0) statSl += 1;
        statNetR += realizedR;
        curTrade.pineR += realizedR;
      }
      curTrade.isActive = false;
      curTrade.exitBar = i;
      curTrade.exitTime = barTime;
      curTrade.exitPrice = revExitPrice;
      curTrade.exitReason = "reverse";
      curTrade.splitR = computeSplitRealizedR(curTrade, revExitPrice);
      lastExitBar = i;
    }

    if (proBuy) {
      if (curTrade && curTrade.isActive && !curTrade.isLong) {
        const revExitPrice = bar.close;
        const initRisk = Math.abs(curTrade.initSlPrice - curTrade.entryPrice);
        const realizedR = initRisk > 0 ? (curTrade.entryPrice - revExitPrice) / initRisk : 0;

        if (!curTrade.tp1Hit && !curTrade.slHit && !curTrade.beHit) {
          if (realizedR < 0) statSl += 1;
          statNetR += realizedR;
          curTrade.pineR += realizedR;
        }
        curTrade.isActive = false;
        curTrade.exitBar = i;
        curTrade.exitTime = barTime;
        curTrade.exitPrice = revExitPrice;
        curTrade.exitReason = "reverse";
        curTrade.splitR = computeSplitRealizedR(curTrade, revExitPrice);

        events.push({
          barIndex: i,
          time: barTime,
          price: bar.high,
          kind: "rev_exit",
          isLong: false,
          realizedR,
        });
      } else if (
        curTrade &&
        curTrade.isActive &&
        !curTrade.tp1Hit &&
        !curTrade.slHit &&
        !curTrade.beHit
      ) {
        statSl += 1;
        statNetR -= 1.0;
        curTrade.pineR -= 1.0;
        curTrade.isActive = false;
        curTrade.exitBar = i;
        curTrade.exitTime = barTime;
        curTrade.exitPrice = bar.close;
        curTrade.exitReason = "reverse";
        curTrade.splitR = computeSplitRealizedR(curTrade, bar.close);
      }

      const entryP = bar.close;
      let slP =
        opts.slCalcMode === "trail_atr"
          ? entryP - effDist
          : opts.slCalcMode === "atr_mult"
            ? entryP - (sigAtr || 1) * opts.slAtrMult
            : Math.min(bar.low, swingLowSeries[i]!) - (sigAtr || 0) * 0.1;
      if (slP >= entryP || !Number.isFinite(slP)) {
        slP = entryP - (effDist > 0 ? effDist : (sigAtr || entryP * 0.005) * 1.5);
      }
      const risk = Math.max(1e-8, entryP - slP);
      const tp1P = entryP + risk * opts.tp1Mult;
      const tp2P = entryP + risk * opts.tp2Mult;
      const tp3P = entryP + risk * opts.tp3Mult;

      pullbackArmed = false;
      curTrade = {
        id: `tsp-${i}-buy-${barTime}`,
        isActive: true,
        isLong: true,
        isReentry: reentryBuy || undefined,
        entryBar: i,
        entryTime: barTime,
        exitBar: null,
        exitTime: null,
        exitPrice: null,
        exitReason: "open",
        entryPrice: entryP,
        initSlPrice: slP,
        slPrice: slP,
        tp1Price: tp1P,
        tp2Price: tp2P,
        tp3Price: tp3P,
        tp1Hit: false,
        tp2Hit: false,
        tp3Hit: false,
        slHit: false,
        beHit: false,
        pineR: 0,
        splitR: 0,
      };
      trades.push(curTrade);
      statTotal += 1;
      events.push({
        barIndex: i,
        time: barTime,
        price: bar.low,
        kind: "buy",
        isLong: true,
        isReentry: reentryBuy || undefined,
        entryPrice: entryP,
        slPrice: slP,
        tp1Price: tp1P,
        tp2Price: tp2P,
        tp3Price: tp3P,
      });
    } else if (proSell) {
      if (curTrade && curTrade.isActive && curTrade.isLong) {
        const revExitPrice = bar.close;
        const initRisk = Math.abs(curTrade.entryPrice - curTrade.initSlPrice);
        const realizedR = initRisk > 0 ? (revExitPrice - curTrade.entryPrice) / initRisk : 0;

        if (!curTrade.tp1Hit && !curTrade.slHit && !curTrade.beHit) {
          if (realizedR < 0) statSl += 1;
          statNetR += realizedR;
          curTrade.pineR += realizedR;
        }
        curTrade.isActive = false;
        curTrade.exitBar = i;
        curTrade.exitTime = barTime;
        curTrade.exitPrice = revExitPrice;
        curTrade.exitReason = "reverse";
        curTrade.splitR = computeSplitRealizedR(curTrade, revExitPrice);

        events.push({
          barIndex: i,
          time: barTime,
          price: bar.low,
          kind: "rev_exit",
          isLong: true,
          realizedR,
        });
      } else if (
        curTrade &&
        curTrade.isActive &&
        !curTrade.tp1Hit &&
        !curTrade.slHit &&
        !curTrade.beHit
      ) {
        statSl += 1;
        statNetR -= 1.0;
        curTrade.pineR -= 1.0;
        curTrade.isActive = false;
        curTrade.exitBar = i;
        curTrade.exitTime = barTime;
        curTrade.exitPrice = bar.close;
        curTrade.exitReason = "reverse";
        curTrade.splitR = computeSplitRealizedR(curTrade, bar.close);
      }

      const entryP = bar.close;
      let slP =
        opts.slCalcMode === "trail_atr"
          ? entryP + effDist
          : opts.slCalcMode === "atr_mult"
            ? entryP + (sigAtr || 1) * opts.slAtrMult
            : Math.max(bar.high, swingHighSeries[i]!) + (sigAtr || 0) * 0.1;
      if (slP <= entryP || !Number.isFinite(slP)) {
        slP = entryP + (effDist > 0 ? effDist : (sigAtr || entryP * 0.005) * 1.5);
      }
      const risk = Math.max(1e-8, slP - entryP);
      const tp1P = entryP - risk * opts.tp1Mult;
      const tp2P = entryP - risk * opts.tp2Mult;
      const tp3P = entryP - risk * opts.tp3Mult;

      pullbackArmed = false;
      curTrade = {
        id: `tsp-${i}-sell-${barTime}`,
        isActive: true,
        isLong: false,
        isReentry: reentrySell || undefined,
        entryBar: i,
        entryTime: barTime,
        exitBar: null,
        exitTime: null,
        exitPrice: null,
        exitReason: "open",
        entryPrice: entryP,
        initSlPrice: slP,
        slPrice: slP,
        tp1Price: tp1P,
        tp2Price: tp2P,
        tp3Price: tp3P,
        tp1Hit: false,
        tp2Hit: false,
        tp3Hit: false,
        slHit: false,
        beHit: false,
        pineR: 0,
        splitR: 0,
      };
      trades.push(curTrade);
      statTotal += 1;
      events.push({
        barIndex: i,
        time: barTime,
        price: bar.high,
        kind: "sell",
        isLong: false,
        isReentry: reentrySell || undefined,
        entryPrice: entryP,
        slPrice: slP,
        tp1Price: tp1P,
        tp2Price: tp2P,
        tp3Price: tp3P,
      });
    } else if (curTrade && curTrade.isActive) {
      if (curTrade.isLong) {
        if (!curTrade.tp1Hit && bar.high >= curTrade.tp1Price) {
          curTrade.tp1Hit = true;
          statTp1 += 1;
          statNetR += opts.tp1Mult;
          curTrade.pineR += opts.tp1Mult;
          if (opts.enableBe && opts.slTrailMode !== "fixed") {
            curTrade.slPrice = curTrade.entryPrice;
          }
          events.push({
            barIndex: i,
            time: barTime,
            price: bar.high,
            kind: "tp1",
            isLong: true,
            realizedR: opts.tp1Mult,
          });
        }

        if (!curTrade.tp2Hit && bar.high >= curTrade.tp2Price) {
          curTrade.tp2Hit = true;
          statTp2 += 1;
          const deltaR = opts.tp2Mult - opts.tp1Mult;
          statNetR += deltaR;
          curTrade.pineR += deltaR;
          if (opts.slTrailMode === "step_lock" && opts.enableTrailTp2) {
            curTrade.slPrice = curTrade.tp1Price;
          }
          events.push({
            barIndex: i,
            time: barTime,
            price: bar.high,
            kind: "tp2",
            isLong: true,
            realizedR: opts.tp2Mult,
          });
        }

        if (!curTrade.tp3Hit && bar.high >= curTrade.tp3Price) {
          curTrade.tp3Hit = true;
          statTp3 += 1;
          const deltaR = opts.tp3Mult - opts.tp2Mult;
          statNetR += deltaR;
          curTrade.pineR += deltaR;
          if (opts.tp3Action === "exit_full") {
            curTrade.isActive = false;
            curTrade.exitBar = i;
            curTrade.exitTime = barTime;
            curTrade.exitPrice = curTrade.tp3Price;
            curTrade.exitReason = "tp3";
            curTrade.splitR = computeSplitRealizedR(curTrade, curTrade.tp3Price);
            lastExitBar = i;
          } else if (
            opts.tp3Action === "trailing_runner" &&
            Number.isFinite(activeTrailStop) &&
            sigDir === 1
          ) {
            curTrade.slPrice = Math.max(curTrade.slPrice, activeTrailStop);
          }
          events.push({
            barIndex: i,
            time: barTime,
            price: bar.high,
            kind: "tp3",
            isLong: true,
            realizedR: opts.tp3Mult,
          });
        }

        if (
          curTrade.isActive &&
          curTrade.tp3Hit &&
          (opts.slTrailMode === "dynamic_trail" || opts.tp3Action === "trailing_runner") &&
          Number.isFinite(activeTrailStop) &&
          sigDir === 1
        ) {
          curTrade.slPrice = Math.max(curTrade.slPrice, activeTrailStop);
        }

        const longSlCond =
          opts.slExitMode === "close"
            ? bar.close <= curTrade.slPrice
            : bar.low <= curTrade.slPrice;

        if (curTrade.isActive && !curTrade.slHit && !curTrade.beHit && longSlCond) {
          if (curTrade.tp1Hit) {
            curTrade.beHit = true;
            curTrade.isActive = false;
            curTrade.exitBar = i;
            curTrade.exitTime = barTime;
            curTrade.exitPrice = curTrade.slPrice;
            curTrade.exitReason = "be";
            curTrade.splitR = computeSplitRealizedR(curTrade, curTrade.slPrice);
            lastExitBar = i;
            statBe += 1;
            events.push({
              barIndex: i,
              time: barTime,
              price: bar.low,
              kind: "be",
              isLong: true,
              realizedR: 0,
            });
          } else {
            curTrade.slHit = true;
            curTrade.isActive = false;
            curTrade.exitBar = i;
            curTrade.exitTime = barTime;
            curTrade.exitPrice = curTrade.slPrice;
            curTrade.exitReason = "sl";
            curTrade.pineR -= 1.0;
            curTrade.splitR = computeSplitRealizedR(curTrade, curTrade.slPrice);
            lastExitBar = i;
            statSl += 1;
            statNetR -= 1.0;
            events.push({
              barIndex: i,
              time: barTime,
              price: bar.low,
              kind: "sl",
              isLong: true,
              realizedR: -1.0,
            });
          }
        }
      } else {
        if (!curTrade.tp1Hit && bar.low <= curTrade.tp1Price) {
          curTrade.tp1Hit = true;
          statTp1 += 1;
          statNetR += opts.tp1Mult;
          curTrade.pineR += opts.tp1Mult;
          if (opts.enableBe && opts.slTrailMode !== "fixed") {
            curTrade.slPrice = curTrade.entryPrice;
          }
          events.push({
            barIndex: i,
            time: barTime,
            price: bar.low,
            kind: "tp1",
            isLong: false,
            realizedR: opts.tp1Mult,
          });
        }

        if (!curTrade.tp2Hit && bar.low <= curTrade.tp2Price) {
          curTrade.tp2Hit = true;
          statTp2 += 1;
          const deltaR = opts.tp2Mult - opts.tp1Mult;
          statNetR += deltaR;
          curTrade.pineR += deltaR;
          if (opts.slTrailMode === "step_lock" && opts.enableTrailTp2) {
            curTrade.slPrice = curTrade.tp1Price;
          }
          events.push({
            barIndex: i,
            time: barTime,
            price: bar.low,
            kind: "tp2",
            isLong: false,
            realizedR: opts.tp2Mult,
          });
        }

        if (!curTrade.tp3Hit && bar.low <= curTrade.tp3Price) {
          curTrade.tp3Hit = true;
          statTp3 += 1;
          const deltaR = opts.tp3Mult - opts.tp2Mult;
          statNetR += deltaR;
          curTrade.pineR += deltaR;
          if (opts.tp3Action === "exit_full") {
            curTrade.isActive = false;
            curTrade.exitBar = i;
            curTrade.exitTime = barTime;
            curTrade.exitPrice = curTrade.tp3Price;
            curTrade.exitReason = "tp3";
            curTrade.splitR = computeSplitRealizedR(curTrade, curTrade.tp3Price);
            lastExitBar = i;
          } else if (
            opts.tp3Action === "trailing_runner" &&
            Number.isFinite(activeTrailStop) &&
            sigDir === -1
          ) {
            curTrade.slPrice = Math.min(curTrade.slPrice, activeTrailStop);
          }
          events.push({
            barIndex: i,
            time: barTime,
            price: bar.low,
            kind: "tp3",
            isLong: false,
            realizedR: opts.tp3Mult,
          });
        }

        if (
          curTrade.isActive &&
          curTrade.tp3Hit &&
          (opts.slTrailMode === "dynamic_trail" || opts.tp3Action === "trailing_runner") &&
          Number.isFinite(activeTrailStop) &&
          sigDir === -1
        ) {
          curTrade.slPrice = Math.min(curTrade.slPrice, activeTrailStop);
        }

        const shortSlCond =
          opts.slExitMode === "close"
            ? bar.close >= curTrade.slPrice
            : bar.high >= curTrade.slPrice;

        if (curTrade.isActive && !curTrade.slHit && !curTrade.beHit && shortSlCond) {
          if (curTrade.tp1Hit) {
            curTrade.beHit = true;
            curTrade.isActive = false;
            curTrade.exitBar = i;
            curTrade.exitTime = barTime;
            curTrade.exitPrice = curTrade.slPrice;
            curTrade.exitReason = "be";
            curTrade.splitR = computeSplitRealizedR(curTrade, curTrade.slPrice);
            lastExitBar = i;
            statBe += 1;
            events.push({
              barIndex: i,
              time: barTime,
              price: bar.high,
              kind: "be",
              isLong: false,
              realizedR: 0,
            });
          } else {
            curTrade.slHit = true;
            curTrade.isActive = false;
            curTrade.exitBar = i;
            curTrade.exitTime = barTime;
            curTrade.exitPrice = curTrade.slPrice;
            curTrade.exitReason = "sl";
            curTrade.pineR -= 1.0;
            curTrade.splitR = computeSplitRealizedR(curTrade, curTrade.slPrice);
            lastExitBar = i;
            statSl += 1;
            statNetR -= 1.0;
            events.push({
              barIndex: i,
              time: barTime,
              price: bar.high,
              kind: "sl",
              isLong: false,
              realizedR: -1.0,
            });
          }
        }
      }
    }
  }

  const winRate = statTotal > 0 ? (statTp1 / statTotal) * 100 : 0;
  const tp2Rate = statTotal > 0 ? (statTp2 / statTotal) * 100 : 0;
  const tp3Rate = statTotal > 0 ? (statTp3 / statTotal) * 100 : 0;
  const beRate = statTotal > 0 ? (statBe / statTotal) * 100 : 0;
  const slRate = statTotal > 0 ? (statSl / statTotal) * 100 : 0;

  const isHighPerf =
    (statNetR >= 30.0 && winRate >= 40.0) || (winRate >= 60.0 && statNetR > 0);
  const isModPerf = statNetR > 0.0 || winRate >= 45.0;
  const credibility: TrendCredibilityTier = isHighPerf
    ? "excellent"
    : isModPerf
      ? "profitable"
      : "underperforming";

  // Realistic 1/3-1/3-1/3 split exit telemetry across closed trades
  let splitNetR = 0;
  let splitGrossWin = 0;
  let splitGrossLoss = 0;
  let splitPeak = 0;
  let splitMaxDd = 0;
  for (const t of trades) {
    if (t.isActive) continue;
    splitNetR += t.splitR;
    if (t.splitR >= 0) splitGrossWin += t.splitR;
    else splitGrossLoss += Math.abs(t.splitR);
    if (splitNetR > splitPeak) splitPeak = splitNetR;
    const dd = splitPeak - splitNetR;
    if (dd > splitMaxDd) splitMaxDd = dd;
  }
  const splitPf =
    splitGrossLoss > 0 ? splitGrossWin / splitGrossLoss : splitGrossWin > 0 ? 9.99 : 0;

  return {
    engine: opts.engine,
    signalDirs,
    trailStops,
    atrValues,
    events,
    trades,
    currentTrade: curTrade,
    stats: {
      totalSignals: statTotal,
      tp1Hits: statTp1,
      tp2Hits: statTp2,
      tp3Hits: statTp3,
      beExits: statBe,
      slHits: statSl,
      winRatePct: Number(winRate.toFixed(1)),
      tp2RatePct: Number(tp2Rate.toFixed(1)),
      tp3RatePct: Number(tp3Rate.toFixed(1)),
      beRatePct: Number(beRate.toFixed(1)),
      slRatePct: Number(slRate.toFixed(1)),
      netR: Number(statNetR.toFixed(1)),
      credibility,
      splitNetR: Number(splitNetR.toFixed(2)),
      splitProfitFactor: Number(splitPf.toFixed(2)),
      splitMaxDrawdownR: Number(splitMaxDd.toFixed(2)),
    },
  };
}
