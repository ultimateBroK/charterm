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
  displacement?: boolean;
  hasFvg?: boolean;
  qualityScore?: number;
};

export type SmcOrderBlocksResult = {
  bullObs: SmcBlock[];
  bearObs: SmcBlock[];
  bullBbs: SmcBlock[];
  bearBbs: SmcBlock[];
};

type InternalSmcBlock = SmcBlock & {
  createdBar: number;
};

function resolveSmcSwingLen(options?: { swingLen?: number; timeframe?: string }): number {
  if (typeof options?.swingLen === "number" && Number.isFinite(options.swingLen)) {
    return Math.max(2, Math.round(options.swingLen));
  }
  const tf = options?.timeframe?.toLowerCase().trim() ?? "";
  if (tf === "m1" || tf === "m2" || tf === "m3" || tf === "m5" || tf === "m10" || tf === "m15") {
    return 3;
  }
  if (tf === "m30" || tf === "m45" || tf === "h1") {
    return 4;
  }
  return 5;
}

function computeAtrSeries(candles: SuiteBar[], period = 14): number[] {
  const n = candles.length;
  const out = new Array<number>(n).fill(0);
  if (n === 0) return out;
  let rolling = candles[0]!.high - candles[0]!.low;
  out[0] = rolling;
  for (let i = 1; i < n; i++) {
    const c = candles[i]!;
    const prevClose = candles[i - 1]!.close;
    const tr = Math.max(c.high - c.low, Math.abs(c.high - prevClose), Math.abs(c.low - prevClose));
    if (i < period) {
      rolling = (rolling * i + tr) / (i + 1);
    } else {
      rolling = (rolling * (period - 1) + tr) / period;
    }
    out[i] = rolling;
  }
  return out;
}

function selectOpposingObIndex(
  candles: SuiteBar[],
  searchStart: number,
  breakBar: number,
  direction: "bull" | "bear",
  atr: number,
): number {
  const endIdx = breakBar - 1;
  if (endIdx < searchStart) return Math.max(0, endIdx);

  if (direction === "bull") {
    let lowIdx = endIdx;
    let lowestLow = candles[endIdx]!.low;
    for (let k = endIdx; k >= searchStart; k--) {
      if (candles[k]!.low < lowestLow) {
        lowestLow = candles[k]!.low;
        lowIdx = k;
      }
    }
    const lowBar = candles[lowIdx]!;
    if (lowBar.close < lowBar.open) return lowIdx;
    if (lowIdx - 1 >= searchStart) {
      const prevBar = candles[lowIdx - 1]!;
      if (prevBar.close < prevBar.open) return lowIdx - 1;
    }
    for (let k = endIdx; k > lowIdx; k--) {
      const bar = candles[k]!;
      if (bar.close < bar.open && (atr <= 0 || bar.low <= lowestLow + atr * 0.9)) {
        return k;
      }
    }
    for (let k = lowIdx - 1; k >= searchStart; k--) {
      const bar = candles[k]!;
      if (bar.close < bar.open) return k;
    }
    return lowIdx;
  }

  let highIdx = endIdx;
  let highestHigh = candles[endIdx]!.high;
  for (let k = endIdx; k >= searchStart; k--) {
    if (candles[k]!.high > highestHigh) {
      highestHigh = candles[k]!.high;
      highIdx = k;
    }
  }
  const highBar = candles[highIdx]!;
  if (highBar.close > highBar.open) return highIdx;
  if (highIdx - 1 >= searchStart) {
    const prevBar = candles[highIdx - 1]!;
    if (prevBar.close > prevBar.open) return highIdx - 1;
  }
  for (let k = endIdx; k > highIdx; k--) {
    const bar = candles[k]!;
    if (bar.close > bar.open && (atr <= 0 || bar.high >= highestHigh - atr * 0.9)) {
      return k;
    }
  }
  for (let k = highIdx - 1; k >= searchStart; k--) {
    const bar = candles[k]!;
    if (bar.close > bar.open) return k;
  }
  return highIdx;
}

function resolveObBounds(obCandle: SuiteBar, atr: number): { top: number; bottom: number; mid: number } {
  const wickTop = obCandle.high;
  const wickBot = obCandle.low;
  const bodyTop = Math.max(obCandle.open, obCandle.close);
  const bodyBot = Math.min(obCandle.open, obCandle.close);
  const meanThreshold = (obCandle.open + obCandle.close) / 2;
  const fullSpan = wickTop - wickBot;
  const bodySpan = bodyTop - bodyBot;

  if (atr > 0 && fullSpan > atr * 1.8 && bodySpan >= atr * 0.2) {
    return {
      top: bodyTop,
      bottom: bodyBot,
      mid: meanThreshold,
    };
  }
  return {
    top: wickTop,
    bottom: wickBot,
    mid: bodySpan > 0 ? meanThreshold : (wickTop + wickBot) / 2,
  };
}

function hasDuplicateSameZone(list: InternalSmcBlock[], startTime: number, top: number, bottom: number): boolean {
  const newSpan = Math.max(1e-9, top - bottom);
  return list.some((existing) => {
    if (existing.startTime === startTime) return true;
    const overlap = Math.min(existing.top, top) - Math.max(existing.bottom, bottom);
    if (overlap <= 0) return false;
    const minSpan = Math.min(Math.max(1e-9, existing.top - existing.bottom), newSpan);
    return overlap / minSpan >= 0.6;
  });
}

function hasBreakFvgCausal(
  candles: SuiteBar[],
  breakIdx: number,
  direction: "bull" | "bear",
  atr: number,
): boolean {
  const minGap = atr > 0 ? atr * 0.2 : 0;
  for (let k = Math.max(2, breakIdx - 1); k <= breakIdx; k++) {
    const p = candles[k - 2]!;
    const m = candles[k - 1]!;
    const n = candles[k]!;
    if (direction === "bull" && m.close > m.open && n.low - p.high > minGap) return true;
    if (direction === "bear" && m.close < m.open && p.low - n.high > minGap) return true;
  }
  return false;
}

function stripInternal(blocks: InternalSmcBlock[]): SmcBlock[] {
  return blocks.map(({ createdBar: _ignored, ...rest }) => rest);
}

/**
 * Institutional SMC Order Blocks (+OB/-OB) & Breaker Blocks (+BB/-BB) Engine:
 * - Anchors OBs strictly to the opposing candle preceding the break of swing structure
 * - Uses 50% body Mean Threshold (MT) and refines oversized spike candles via ATR(14)
 * - Tracks mitigation on MT touch without losing active support/resistance before violation
 * - Converts recently broken OBs cleanly into Breakers anchored at the violation candle
 */
export function computeSmcOrderBlocks(
  candles: SuiteBar[],
  options?: { swingLen?: number; maxCount?: number; timeframe?: string },
): SmcOrderBlocksResult {
  const n = candles.length;
  if (n === 0) {
    return { bullObs: [], bearObs: [], bullBbs: [], bearBbs: [] };
  }

  const swingLen = resolveSmcSwingLen(options);
  const maxCount = Math.max(1, options?.maxCount ?? 6);
  const maxFlipBars = 100;
  const maxBreakerAgeBars = 240;
  const atrSeries = computeAtrSeries(candles, 14);

  const bullObs: InternalSmcBlock[] = [];
  const bearObs: InternalSmcBlock[] = [];
  const bullBbs: InternalSmcBlock[] = [];
  const bearBbs: InternalSmcBlock[] = [];

  let lastSh: number | null = null;
  let lastShBar: number | null = null;
  let lastSl: number | null = null;
  let lastSlBar: number | null = null;
  let shBroken = false;
  let slBroken = false;

  for (let i = 0; i < n; i++) {
    const c = candles[i]!;
    const curTime = getBarTime(c);
    const atr = atrSeries[i] ?? 0;

    // 1. Update lifecycle of existing OBs and Breakers before creating new ones on bar i
    for (let idx = bullObs.length - 1; idx >= 0; idx--) {
      const ob = bullObs[idx]!;
      if (c.close < ob.bottom) {
        if (i - ob.createdBar <= maxFlipBars && !hasDuplicateSameZone(bearBbs, curTime, ob.top, ob.bottom)) {
          bearBbs.push({
            top: ob.top,
            bottom: ob.bottom,
            mid: ob.mid,
            startTime: curTime,
            endTime: curTime,
            isBull: false,
            isBreaker: true,
            mitigated: false,
            createdBar: i,
          });
          if (bearBbs.length > maxCount) bearBbs.shift();
        }
        bullObs.splice(idx, 1);
      } else {
        ob.endTime = curTime;
        if (!ob.mitigated && c.low <= ob.mid) {
          ob.mitigated = true;
          if (typeof ob.qualityScore === "number") {
            ob.qualityScore = Math.max(0, ob.qualityScore - 20);
          }
        }
      }
    }

    for (let idx = bearObs.length - 1; idx >= 0; idx--) {
      const ob = bearObs[idx]!;
      if (c.close > ob.top) {
        if (i - ob.createdBar <= maxFlipBars && !hasDuplicateSameZone(bullBbs, curTime, ob.top, ob.bottom)) {
          bullBbs.push({
            top: ob.top,
            bottom: ob.bottom,
            mid: ob.mid,
            startTime: curTime,
            endTime: curTime,
            isBull: true,
            isBreaker: true,
            mitigated: false,
            createdBar: i,
          });
          if (bullBbs.length > maxCount) bullBbs.shift();
        }
        bearObs.splice(idx, 1);
      } else {
        ob.endTime = curTime;
        if (!ob.mitigated && c.high >= ob.mid) {
          ob.mitigated = true;
          if (typeof ob.qualityScore === "number") {
            ob.qualityScore = Math.max(0, ob.qualityScore - 20);
          }
        }
      }
    }

    for (let idx = bullBbs.length - 1; idx >= 0; idx--) {
      const bb = bullBbs[idx]!;
      if (c.close < bb.bottom || i - bb.createdBar > maxBreakerAgeBars) {
        bullBbs.splice(idx, 1);
      } else {
        bb.endTime = curTime;
        if (!bb.mitigated && c.low <= bb.mid) {
          bb.mitigated = true;
        }
      }
    }

    for (let idx = bearBbs.length - 1; idx >= 0; idx--) {
      const bb = bearBbs[idx]!;
      if (c.close > bb.top || i - bb.createdBar > maxBreakerAgeBars) {
        bearBbs.splice(idx, 1);
      } else {
        bb.endTime = curTime;
        if (!bb.mitigated && c.high >= bb.mid) {
          bb.mitigated = true;
        }
      }
    }

    // 2. Confirmed swing pivot detection
    if (i >= swingLen * 2) {
      const pIdx = i - swingLen;
      const pH = candles[pIdx]!.high;
      const pL = candles[pIdx]!.low;

      let isHigh = true;
      let isLow = true;
      for (let j = pIdx - swingLen; j < pIdx; j++) {
        if (candles[j]!.high >= pH) isHigh = false;
        if (candles[j]!.low <= pL) isLow = false;
      }
      for (let j = pIdx + 1; j <= pIdx + swingLen; j++) {
        if (candles[j]!.high > pH) isHigh = false;
        if (candles[j]!.low < pL) isLow = false;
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

    // 3. Bullish OB creation on close above confirmed swing high
    if (lastSh != null && !shBroken && c.close > lastSh && i > 0) {
      shBroken = true;
      const searchStart = Math.max(0, lastShBar ?? Math.max(0, i - 40), i - 45);
      const obIdx = selectOpposingObIndex(candles, searchStart, i, "bull", atr);
      const obCandle = candles[obIdx]!;
      const obStartTime = getBarTime(obCandle);
      const { top, bottom, mid } = resolveObBounds(obCandle, atrSeries[obIdx] ?? atr);
      const roundedTop = Number(top.toFixed(5));
      const roundedBot = Number(bottom.toFixed(5));
      const roundedMid = Number(mid.toFixed(5));
      const obHeight = roundedTop - roundedBot;
      const skipMicroOb = atr > 0 && i >= 14 && obHeight < atr * 0.15;

      if (!skipMicroOb && roundedTop > roundedBot && !hasDuplicateSameZone(bullObs, obStartTime, roundedTop, roundedBot)) {
        const brkRange = c.high - c.low;
        const brkBodyRatio = brkRange > 0 ? Math.abs(c.close - c.open) / brkRange : 0;
        const displacement = atr > 0 ? brkRange >= atr * 1.0 && brkBodyRatio >= 0.5 : brkBodyRatio >= 0.6;
        const hasFvg = hasBreakFvgCausal(candles, i, "bull", atr);
        const heightAtr = atr > 0 ? obHeight / atr : 0.5;
        const qualityScore =
          (displacement ? 35 : 0) +
          (hasFvg ? 30 : 0) +
          20 +
          (heightAtr >= 0.2 && heightAtr <= 2.0 ? 15 : 0);

        bullObs.push({
          top: roundedTop,
          bottom: roundedBot,
          mid: roundedMid,
          startTime: obStartTime,
          endTime: curTime,
          isBull: true,
          isBreaker: false,
          mitigated: false,
          displacement,
          hasFvg,
          qualityScore,
          createdBar: i,
        });
        if (bullObs.length > maxCount) bullObs.shift();
      }
    }

    // 4. Bearish OB creation on close below confirmed swing low
    if (lastSl != null && !slBroken && c.close < lastSl && i > 0) {
      slBroken = true;
      const searchStart = Math.max(0, lastSlBar ?? Math.max(0, i - 40), i - 45);
      const obIdx = selectOpposingObIndex(candles, searchStart, i, "bear", atr);
      const obCandle = candles[obIdx]!;
      const obStartTime = getBarTime(obCandle);
      const { top, bottom, mid } = resolveObBounds(obCandle, atrSeries[obIdx] ?? atr);
      const roundedTop = Number(top.toFixed(5));
      const roundedBot = Number(bottom.toFixed(5));
      const roundedMid = Number(mid.toFixed(5));
      const obHeight = roundedTop - roundedBot;
      const skipMicroOb = atr > 0 && i >= 14 && obHeight < atr * 0.15;

      if (!skipMicroOb && roundedTop > roundedBot && !hasDuplicateSameZone(bearObs, obStartTime, roundedTop, roundedBot)) {
        const brkRange = c.high - c.low;
        const brkBodyRatio = brkRange > 0 ? Math.abs(c.close - c.open) / brkRange : 0;
        const displacement = atr > 0 ? brkRange >= atr * 1.0 && brkBodyRatio >= 0.5 : brkBodyRatio >= 0.6;
        const hasFvg = hasBreakFvgCausal(candles, i, "bear", atr);
        const heightAtr = atr > 0 ? obHeight / atr : 0.5;
        const qualityScore =
          (displacement ? 35 : 0) +
          (hasFvg ? 30 : 0) +
          20 +
          (heightAtr >= 0.2 && heightAtr <= 2.0 ? 15 : 0);

        bearObs.push({
          top: roundedTop,
          bottom: roundedBot,
          mid: roundedMid,
          startTime: obStartTime,
          endTime: curTime,
          isBull: false,
          isBreaker: false,
          mitigated: false,
          displacement,
          hasFvg,
          qualityScore,
          createdBar: i,
        });
        if (bearObs.length > maxCount) bearObs.shift();
      }
    }
  }

  return {
    bullObs: stripInternal(bullObs),
    bearObs: stripInternal(bearObs),
    bullBbs: stripInternal(bullBbs),
    bearBbs: stripInternal(bearBbs),
  };
}
