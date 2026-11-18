import type { SuiteBar } from "../types";
import { getBarTime } from "../types";

export type SmcBlock = {
  top: number;
  bottom: number;
  mid: number;
  startTime: number;
  endTime: number;
  isBull: boolean;
  isBreaker: boolean;
  mitigated: boolean;
};

export type SmcOrderBlocksResult = {
  bullObs: SmcBlock[];
  bearObs: SmcBlock[];
  bullBbs: SmcBlock[];
  bearBbs: SmcBlock[];
};

/**
 * Port of SMC Order Blocks & Breaker Blocks Engine (indicator.pine lines 576-765)
 */
export function computeSmcOrderBlocks(
  candles: SuiteBar[],
  options?: { swingLen?: number; maxCount?: number },
): SmcOrderBlocksResult {
  const n = candles.length;
  if (n === 0) {
    return { bullObs: [], bearObs: [], bullBbs: [], bearBbs: [] };
  }

  const swingLen = Math.max(2, options?.swingLen ?? 5);
  const maxCount = Math.max(1, options?.maxCount ?? 3);

  const bullObs: SmcBlock[] = [];
  const bearObs: SmcBlock[] = [];
  const bullBbs: SmcBlock[] = [];
  const bearBbs: SmcBlock[] = [];

  let lastSh: number | null = null;
  let lastShBar: number | null = null;
  let lastSl: number | null = null;
  let lastSlBar: number | null = null;
  let shBroken = false;
  let slBroken = false;

  for (let i = 0; i < n; i++) {
    const c = candles[i]!;
    const curTime = getBarTime(c);

    // Pivot detection
    if (i >= swingLen * 2) {
      const pIdx = i - swingLen;
      const pH = candles[pIdx]!.high;
      const pL = candles[pIdx]!.low;

      let isHigh = true;
      let isLow = true;
      for (let j = pIdx - swingLen; j <= pIdx + swingLen; j++) {
        if (j !== pIdx) {
          if (candles[j]!.high >= pH) isHigh = false;
          if (candles[j]!.low <= pL) isLow = false;
        }
      }

      if (isHigh) {
        lastSh = pH;
        lastShBar = pIdx;
        shBroken = false;
      }
      if (isLow) {
        lastSl = pL;
        lastSlBar = pIdx;
        slBroken = false;
      }
    }

    // Bullish OB creation on break of swing high
    if (lastSh != null && !shBroken && c.close > lastSh) {
      shBroken = true;
      const lookback = Math.min(Math.max(1, i - (lastShBar ?? i)), 30);
      let lowestP = c.low;
      let lowestOff = 0;
      for (let k = 0; k <= lookback && i - k >= 0; k++) {
        if (candles[i - k]!.low < lowestP) {
          lowestP = candles[i - k]!.low;
          lowestOff = k;
        }
      }
      const obCandle = candles[i - lowestOff]!;
      const obTop = Math.max(obCandle.open, obCandle.close, obCandle.high);
      const obBot = Math.min(obCandle.open, obCandle.close, obCandle.low);
      const mid = (obTop + obBot) / 2;

      bullObs.push({
        top: Number(obTop.toFixed(5)),
        bottom: Number(obBot.toFixed(5)),
        mid: Number(mid.toFixed(5)),
        startTime: getBarTime(obCandle),
        endTime: curTime,
        isBull: true,
        isBreaker: false,
        mitigated: false,
      });
      if (bullObs.length > maxCount) bullObs.shift();
    }

    // Bearish OB creation on break of swing low
    if (lastSl != null && !slBroken && c.close < lastSl) {
      slBroken = true;
      const lookback = Math.min(Math.max(1, i - (lastSlBar ?? i)), 30);
      let highestP = c.high;
      let highestOff = 0;
      for (let k = 0; k <= lookback && i - k >= 0; k++) {
        if (candles[i - k]!.high > highestP) {
          highestP = candles[i - k]!.high;
          highestOff = k;
        }
      }
      const obCandle = candles[i - highestOff]!;
      const obTop = Math.max(obCandle.open, obCandle.close, obCandle.high);
      const obBot = Math.min(obCandle.open, obCandle.close, obCandle.low);
      const mid = (obTop + obBot) / 2;

      bearObs.push({
        top: Number(obTop.toFixed(5)),
        bottom: Number(obBot.toFixed(5)),
        mid: Number(mid.toFixed(5)),
        startTime: getBarTime(obCandle),
        endTime: curTime,
        isBull: false,
        isBreaker: false,
        mitigated: false,
      });
      if (bearObs.length > maxCount) bearObs.shift();
    }

    // Handle lifecycle & conversion to Breakers
    for (let idx = bullObs.length - 1; idx >= 0; idx--) {
      const ob = bullObs[idx]!;
      if (!ob.mitigated) {
        if (c.close < ob.bottom) {
          ob.mitigated = true;
          // Converts to Bearish Breaker (-BB)
          bearBbs.push({
            top: ob.top,
            bottom: ob.bottom,
            mid: ob.mid,
            startTime: ob.startTime,
            endTime: curTime,
            isBull: false,
            isBreaker: true,
            mitigated: false,
          });
          if (bearBbs.length > maxCount) bearBbs.shift();
          bullObs.splice(idx, 1);
        } else {
          ob.endTime = curTime;
        }
      }
    }

    for (let idx = bearObs.length - 1; idx >= 0; idx--) {
      const ob = bearObs[idx]!;
      if (!ob.mitigated) {
        if (c.close > ob.top) {
          ob.mitigated = true;
          // Converts to Bullish Breaker (+BB)
          bullBbs.push({
            top: ob.top,
            bottom: ob.bottom,
            mid: ob.mid,
            startTime: ob.startTime,
            endTime: curTime,
            isBull: true,
            isBreaker: true,
            mitigated: false,
          });
          if (bullBbs.length > maxCount) bullBbs.shift();
          bearObs.splice(idx, 1);
        } else {
          ob.endTime = curTime;
        }
      }
    }

    // Breakers invalidation
    for (let idx = bullBbs.length - 1; idx >= 0; idx--) {
      const bb = bullBbs[idx]!;
      if (c.close < bb.bottom) {
        bullBbs.splice(idx, 1);
      } else {
        bb.endTime = curTime;
      }
    }

    for (let idx = bearBbs.length - 1; idx >= 0; idx--) {
      const bb = bearBbs[idx]!;
      if (c.close > bb.top) {
        bearBbs.splice(idx, 1);
      } else {
        bb.endTime = curTime;
      }
    }
  }

  return { bullObs, bearObs, bullBbs, bearBbs };
}
