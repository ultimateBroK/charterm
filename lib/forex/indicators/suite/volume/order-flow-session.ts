import type { SuiteBar } from "../types";
import { getBarTime, getVnDayKey, getVnWeekKey } from "../types";

export type OrderFlowSession = {
  dateKey: string;
  poc: number;
  vah: number;
  val: number;
  startTime: number;
  endTime: number;
  totalVolume: number;
};

export type VirginPoc = {
  price: number;
  startTime: number;
  endTime: number;
  mitigated: boolean;
  mitigatedTime?: number;
};

export type OrderFlowResult = {
  currentSession: OrderFlowSession | null;
  historySessions: OrderFlowSession[];
  vpocs: VirginPoc[];
};

/**
 * Port of Order Flow Engine with Volume Profile 24 bins & Value Area calculation
 * (indicator.pine lines 464-574)
 */
export function computeOrderFlowSession(
  candles: SuiteBar[],
  options?: { anchor?: "Daily" | "Weekly"; vaPct?: number; maxVpoc?: number },
): OrderFlowResult {
  const n = candles.length;
  if (n === 0) {
    return { currentSession: null, historySessions: [], vpocs: [] };
  }

  const anchor = options?.anchor ?? "Daily";
  const vaRatio = (options?.vaPct ?? 70.0) / 100.0;
  const maxVpoc = options?.maxVpoc ?? 10;

  const historySessions: OrderFlowSession[] = [];
  const vpocs: VirginPoc[] = [];

  function calcVpLevels(
    highs: number[],
    lows: number[],
    closes: number[],
    vols: number[],
  ) {
    const count = highs.length;
    if (count === 0) return null;
    let sMin = lows[0]!;
    let sMax = highs[0]!;
    for (let i = 1; i < count; i++) {
      if (lows[i]! < sMin) sMin = lows[i]!;
      if (highs[i]! > sMax) sMax = highs[i]!;
    }
    const sRng = sMax - sMin;
    const nBins = 24;
    if (sRng <= 0) return null;

    const binSz = sRng / nBins;
    const binsV = new Array<number>(nBins).fill(0);

    for (let b = 0; b < count; b++) {
      const tp = (highs[b]! + lows[b]! + closes[b]!) / 3.0;
      const bIdx = Math.min(
        Math.max(Math.floor((tp - sMin) / binSz), 0),
        nBins - 1,
      );
      binsV[bIdx] += vols[b]!;
    }

    let maxBinV = -1;
    let pocIdx = 0;
    let totV = 0;
    for (let i = 0; i < nBins; i++) {
      totV += binsV[i]!;
      if (binsV[i]! > maxBinV) {
        maxBinV = binsV[i]!;
        pocIdx = i;
      }
    }

    const pPoc = sMin + (pocIdx + 0.5) * binSz;
    const targetV = totV * vaRatio;
    let collectedV = binsV[pocIdx]!;
    let upI = pocIdx;
    let dnI = pocIdx;

    for (let step = 0; step < nBins; step++) {
      if (collectedV >= targetV || (upI >= nBins - 1 && dnI <= 0)) {
        break;
      }
      const nextUpV = upI < nBins - 1 ? binsV[upI + 1]! : 0.0;
      const nextDnV = dnI > 0 ? binsV[dnI - 1]! : 0.0;
      if (nextUpV >= nextDnV && upI < nBins - 1) {
        upI += 1;
        collectedV += nextUpV;
      } else if (dnI > 0) {
        dnI -= 1;
        collectedV += nextDnV;
      } else if (upI < nBins - 1) {
        upI += 1;
        collectedV += nextUpV;
      }
    }

    const pVah = sMin + (upI + 1.0) * binSz;
    const pVal = sMin + dnI * binSz;

    return { poc: pPoc, vah: pVah, val: pVal, totV };
  }

  let sessHighs: number[] = [];
  let sessLows: number[] = [];
  let sessCloses: number[] = [];
  let sessVols: number[] = [];
  let sessStartTime = getBarTime(candles[0]!);
  let sessDateKey =
    anchor === "Weekly"
      ? getVnWeekKey(sessStartTime)
      : getVnDayKey(sessStartTime);

  for (let i = 0; i < n; i++) {
    const c = candles[i]!;
    const t = getBarTime(c);
    const prevT = i > 0 ? getBarTime(candles[i - 1]!) : t;

    const curKey = anchor === "Weekly" ? getVnWeekKey(t) : getVnDayKey(t);
    const prevKey = anchor === "Weekly" ? getVnWeekKey(prevT) : getVnDayKey(prevT);
    const isReset = curKey !== prevKey;

    if (isReset && i > 0) {
      if (sessHighs.length > 0) {
        const prevLevels = calcVpLevels(
          sessHighs,
          sessLows,
          sessCloses,
          sessVols,
        );
        if (prevLevels) {
          historySessions.push({
            dateKey: sessDateKey,
            poc: Number(prevLevels.poc.toFixed(5)),
            vah: Number(prevLevels.vah.toFixed(5)),
            val: Number(prevLevels.val.toFixed(5)),
            startTime: sessStartTime,
            endTime: t,
            totalVolume: Number(prevLevels.totV.toFixed(2)),
          });

          vpocs.push({
            price: Number(prevLevels.poc.toFixed(5)),
            startTime: sessStartTime,
            endTime: t,
            mitigated: false,
          });
          if (vpocs.length > maxVpoc) {
            vpocs.shift();
          }
        }
      }
      sessHighs = [];
      sessLows = [];
      sessCloses = [];
      sessVols = [];
      sessStartTime = t;
      sessDateKey = curKey;
    }

    sessHighs.push(c.high);
    sessLows.push(c.low);
    sessCloses.push(c.close);
    sessVols.push(c.volume && c.volume > 0 ? c.volume : 1.0);

    // Check vPOC mitigation
    for (const v of vpocs) {
      if (!v.mitigated) {
        if (c.low <= v.price && c.high >= v.price) {
          v.mitigated = true;
          v.mitigatedTime = t;
          v.endTime = t;
        } else {
          v.endTime = t;
        }
      }
    }
  }

  const curLevels = calcVpLevels(sessHighs, sessLows, sessCloses, sessVols);
  const currentSession: OrderFlowSession | null = curLevels
    ? {
        dateKey: sessDateKey,
        poc: Number(curLevels.poc.toFixed(5)),
        vah: Number(curLevels.vah.toFixed(5)),
        val: Number(curLevels.val.toFixed(5)),
        startTime: sessStartTime,
        endTime: getBarTime(candles[n - 1]!),
        totalVolume: Number(curLevels.totV.toFixed(2)),
      }
    : null;

  return { currentSession, historySessions, vpocs };
}
