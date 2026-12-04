import type { OhlcBar } from "@/lib/forex/analyze";
import { TIMEFRAME_MS } from "@/lib/forex/candle-aggregator";
import { classifyBacktestSession } from "@/lib/signals/price-action-backtester";
import type { AlgoHtfTimeframe, AlgoSessionBucket } from "./types";

export interface FvgZoneSnapshot {
  top: number;
  bottom: number;
  mid: number;
  heightAtr: number;
  createdAt: number;
}

export interface ObZoneSnapshot {
  top: number;
  bottom: number;
  createdAt: number;
}

export interface AlgoFeatureCache {
  bars: OhlcBar[];
  length: number;
  atr14: Float64Array;
  atrRatio: Float64Array;
  lastSwingHigh: Float64Array;
  lastSwingLow: Float64Array;
  prevSwingHigh: Float64Array;
  prevSwingLow: Float64Array;
  dealingRangePos: Float64Array; // 0 = at swing low (discount), 1 = at swing high (premium)
  ltfBias: Int8Array; // 1 = bull, -1 = bear, 0 = neutral
  htfBias: Int8Array; // 1 = bull, -1 = bear, 0 = neutral
  barsSinceBos: Int32Array;
  lastBosDir: Int8Array;
  barsSinceChoch: Int32Array;
  lastChochDir: Int8Array;
  bullEngulf: Uint8Array;
  bearEngulf: Uint8Array;
  pinbarBullRatio: Float64Array;
  pinbarBearRatio: Float64Array;
  bodyAtrRatio: Float64Array;
  sessions: AlgoSessionBucket[];
  bullFvgAtBar: Array<FvgZoneSnapshot | null>;
  bearFvgAtBar: Array<FvgZoneSnapshot | null>;
  bullObAtBar: Array<ObZoneSnapshot | null>;
  bearObAtBar: Array<ObZoneSnapshot | null>;
  windowExtremaCache: Map<number, { priorHigh: Float64Array; priorLow: Float64Array }>;
}

const SWING_LEFT = 3;
const SWING_RIGHT = 2;
const MAX_ZONE_AGE_BARS = 60;

/**
 * Computes prior N-bar high/low strictly excluding bar `i` (uses `[i - lookback, i - 1]`).
 * Cached per lookback on the feature cache for O(1) discovery sweeps.
 */
export function getPriorWindowExtrema(
  cache: AlgoFeatureCache,
  lookback: number,
): { priorHigh: Float64Array; priorLow: Float64Array } {
  const safeLookback = Math.max(2, Math.min(120, Math.floor(lookback)));
  const existing = cache.windowExtremaCache.get(safeLookback);
  if (existing) return existing;

  const n = cache.length;
  const priorHigh = new Float64Array(n);
  const priorLow = new Float64Array(n);
  const bars = cache.bars;

  for (let i = 0; i < n; i++) {
    if (i === 0) {
      priorHigh[i] = bars[0]!.high;
      priorLow[i] = bars[0]!.low;
      continue;
    }
    const start = Math.max(0, i - safeLookback);
    let hi = -Infinity;
    let lo = Infinity;
    for (let k = start; k < i; k++) {
      const b = bars[k]!;
      if (b.high > hi) hi = b.high;
      if (b.low < lo) lo = b.low;
    }
    priorHigh[i] = hi;
    priorLow[i] = lo;
  }

  const entry = { priorHigh, priorLow };
  cache.windowExtremaCache.set(safeLookback, entry);
  return entry;
}

/**
 * Computes strictly causal structural bias (+1 bull, -1 bear, 0 neutral) for any bar series.
 */
export function computeCausalStructureBias(bars: OhlcBar[]): Int8Array {
  const n = bars.length;
  const biasOut = new Int8Array(n);
  if (n === 0) return biasOut;

  let swingHigh = bars[0]!.high;
  let swingLow = bars[0]!.low;
  let prevSwingHigh = swingHigh;
  let prevSwingLow = swingLow;
  let currentBias: -1 | 0 | 1 = 0;

  for (let i = 0; i < n; i++) {
    const p = i - SWING_RIGHT;
    if (p >= SWING_LEFT && p + SWING_RIGHT <= i) {
      const pivotBar = bars[p]!;
      let isHigh = true;
      let isLow = true;
      for (let k = p - SWING_LEFT; k <= p + SWING_RIGHT; k++) {
        if (k === p) continue;
        const cmp = bars[k]!;
        if (cmp.high >= pivotBar.high) isHigh = false;
        if (cmp.low <= pivotBar.low) isLow = false;
      }
      if (isHigh) {
        prevSwingHigh = swingHigh;
        swingHigh = pivotBar.high;
      }
      if (isLow) {
        prevSwingLow = swingLow;
        swingLow = pivotBar.low;
      }
    }

    const close = bars[i]!.close;
    if (close > swingHigh) {
      currentBias = 1;
    } else if (close < swingLow) {
      currentBias = -1;
    } else if (swingHigh > prevSwingHigh && swingLow > prevSwingLow) {
      currentBias = 1;
    } else if (swingHigh < prevSwingHigh && swingLow < prevSwingLow) {
      currentBias = -1;
    }
    biasOut[i] = currentBias;
  }

  return biasOut;
}

/**
 * Maps HTF causal bias onto LTF bars without lookahead:
 * only HTF bars whose close time (`htf.timestamp + htfStepMs`) <= `ltf.timestamp` are visible.
 */
function alignHtfBiasCausal(
  ltfBars: OhlcBar[],
  htfBars: OhlcBar[] | undefined,
  htfTimeframe: AlgoHtfTimeframe,
): Int8Array {
  const out = new Int8Array(ltfBars.length);
  if (!htfBars || htfBars.length === 0 || htfTimeframe === "none") {
    return out;
  }

  const htfStepMs = TIMEFRAME_MS[htfTimeframe] ?? 60 * 60 * 1000;
  const htfBiasSeries = computeCausalStructureBias(htfBars);

  let htfPtr = -1;
  for (let i = 0; i < ltfBars.length; i++) {
    const ltfTs = ltfBars[i]!.timestamp;
    while (
      htfPtr + 1 < htfBars.length &&
      htfBars[htfPtr + 1]!.timestamp + htfStepMs <= ltfTs
    ) {
      htfPtr++;
    }
    out[i] = htfPtr >= 0 ? htfBiasSeries[htfPtr]! : 0;
  }

  return out;
}

/**
 * Precomputes all Pure Price Action & SMC features in a single causal pass.
 * Guaranteed zero lookahead: features at index `i` depend strictly on bars `[0..i]`.
 */
export function precomputeAlgoFeatures(
  ltfBars: OhlcBar[],
  htfBars?: OhlcBar[],
  htfTimeframe: AlgoHtfTimeframe = "h1",
): AlgoFeatureCache {
  const n = ltfBars.length;
  const atr14 = new Float64Array(n);
  const atrRatio = new Float64Array(n);
  const lastSwingHigh = new Float64Array(n);
  const lastSwingLow = new Float64Array(n);
  const prevSwingHigh = new Float64Array(n);
  const prevSwingLow = new Float64Array(n);
  const dealingRangePos = new Float64Array(n);
  const ltfBias = new Int8Array(n);
  const barsSinceBos = new Int32Array(n);
  const lastBosDir = new Int8Array(n);
  const barsSinceChoch = new Int32Array(n);
  const lastChochDir = new Int8Array(n);
  const bullEngulf = new Uint8Array(n);
  const bearEngulf = new Uint8Array(n);
  const pinbarBullRatio = new Float64Array(n);
  const pinbarBearRatio = new Float64Array(n);
  const bodyAtrRatio = new Float64Array(n);
  const sessions: AlgoSessionBucket[] = new Array(n);
  const bullFvgAtBar: Array<FvgZoneSnapshot | null> = new Array(n).fill(null);
  const bearFvgAtBar: Array<FvgZoneSnapshot | null> = new Array(n).fill(null);
  const bullObAtBar: Array<ObZoneSnapshot | null> = new Array(n).fill(null);
  const bearObAtBar: Array<ObZoneSnapshot | null> = new Array(n).fill(null);

  if (n === 0) {
    return {
      bars: ltfBars,
      length: 0,
      atr14,
      atrRatio,
      lastSwingHigh,
      lastSwingLow,
      prevSwingHigh,
      prevSwingLow,
      dealingRangePos,
      ltfBias,
      htfBias: new Int8Array(0),
      barsSinceBos,
      lastBosDir,
      barsSinceChoch,
      lastChochDir,
      bullEngulf,
      bearEngulf,
      pinbarBullRatio,
      pinbarBearRatio,
      bodyAtrRatio,
      sessions,
      bullFvgAtBar,
      bearFvgAtBar,
      bullObAtBar,
      bearObAtBar,
      windowExtremaCache: new Map(),
    };
  }

  // Rolling state
  let trSum = 0;
  const trHistory: number[] = [];
  const atrWindow50: number[] = [];

  let curSwingHigh = ltfBars[0]!.high;
  let curSwingLow = ltfBars[0]!.low;
  let curPrevHigh = curSwingHigh;
  let curPrevLow = curSwingLow;
  let bias: -1 | 0 | 1 = 0;
  let lastBrokenHigh = -Infinity;
  let lastBrokenLow = Infinity;

  let sinceBos = 9999;
  let bosDir: -1 | 0 | 1 = 0;
  let sinceChoch = 9999;
  let chochDir: -1 | 0 | 1 = 0;

  let activeBullFvgs: FvgZoneSnapshot[] = [];
  let activeBearFvgs: FvgZoneSnapshot[] = [];
  let activeBullObs: ObZoneSnapshot[] = [];
  let activeBearObs: ObZoneSnapshot[] = [];

  // Pending zones created on bar `k` close -> available from bar `k + 1`
  let pendingBullFvg: FvgZoneSnapshot | null = null;
  let pendingBearFvg: FvgZoneSnapshot | null = null;
  let pendingBullOb: ObZoneSnapshot | null = null;
  let pendingBearOb: ObZoneSnapshot | null = null;

  for (let i = 0; i < n; i++) {
    const bar = ltfBars[i]!;
    const prev = i > 0 ? ltfBars[i - 1]! : bar;

    // Activate zones confirmed at close of bar i - 1
    if (pendingBullFvg) {
      activeBullFvgs.push(pendingBullFvg);
      pendingBullFvg = null;
    }
    if (pendingBearFvg) {
      activeBearFvgs.push(pendingBearFvg);
      pendingBearFvg = null;
    }
    if (pendingBullOb) {
      activeBullObs.push(pendingBullOb);
      pendingBullOb = null;
    }
    if (pendingBearOb) {
      activeBearObs.push(pendingBearOb);
      pendingBearOb = null;
    }

    // 1. Causal ATR(14) & ATR ratio vs 50-bar rolling median
    const tr =
      i === 0
        ? bar.high - bar.low
        : Math.max(
            bar.high - bar.low,
            Math.abs(bar.high - prev.close),
            Math.abs(bar.low - prev.close),
          );
    trHistory.push(tr);
    trSum += tr;
    if (trHistory.length > 14) {
      trSum -= trHistory.shift()!;
    }
    const atrVal = Math.max(1e-9, trSum / trHistory.length);
    atr14[i] = atrVal;

    atrWindow50.push(atrVal);
    if (atrWindow50.length > 50) atrWindow50.shift();
    const sortedAtr = [...atrWindow50].sort((a, b) => a - b);
    const medianAtr = sortedAtr[Math.floor(sortedAtr.length / 2)] ?? atrVal;
    atrRatio[i] = medianAtr > 0 ? atrVal / medianAtr : 1;

    // 2. Session bucket
    sessions[i] = classifyBacktestSession(bar.timestamp);

    // 3. Causal Swing High / Swing Low (confirmed only after SWING_RIGHT bars close)
    const p = i - SWING_RIGHT;
    if (p >= SWING_LEFT) {
      const pivotBar = ltfBars[p]!;
      let isHigh = true;
      let isLow = true;
      for (let k = p - SWING_LEFT; k <= p + SWING_RIGHT; k++) {
        if (k === p) continue;
        const cmp = ltfBars[k]!;
        if (cmp.high >= pivotBar.high) isHigh = false;
        if (cmp.low <= pivotBar.low) isLow = false;
      }
      if (isHigh) {
        curPrevHigh = curSwingHigh;
        curSwingHigh = pivotBar.high;
      }
      if (isLow) {
        curPrevLow = curSwingLow;
        curSwingLow = pivotBar.low;
      }
    }

    lastSwingHigh[i] = curSwingHigh;
    lastSwingLow[i] = curSwingLow;
    prevSwingHigh[i] = curPrevHigh;
    prevSwingLow[i] = curPrevLow;
    const rangeSpan = curSwingHigh - curSwingLow;
    dealingRangePos[i] =
      rangeSpan > 1e-9
        ? Math.max(0, Math.min(1, (bar.close - curSwingLow) / rangeSpan))
        : 0.5;

    // 4. Snapshot active zones available DURING bar `i` (before mitigating/expiring at bar `i` close)
    // Pick the nearest relevant unmitigated zone
    let bestBullFvg: FvgZoneSnapshot | null = null;
    for (let z = activeBullFvgs.length - 1; z >= 0; z--) {
      const fvg = activeBullFvgs[z]!;
      if (i - fvg.createdAt <= MAX_ZONE_AGE_BARS) {
        bestBullFvg = fvg;
        break;
      }
    }
    bullFvgAtBar[i] = bestBullFvg;

    let bestBearFvg: FvgZoneSnapshot | null = null;
    for (let z = activeBearFvgs.length - 1; z >= 0; z--) {
      const fvg = activeBearFvgs[z]!;
      if (i - fvg.createdAt <= MAX_ZONE_AGE_BARS) {
        bestBearFvg = fvg;
        break;
      }
    }
    bearFvgAtBar[i] = bestBearFvg;

    let bestBullOb: ObZoneSnapshot | null = null;
    for (let z = activeBullObs.length - 1; z >= 0; z--) {
      const ob = activeBullObs[z]!;
      if (i - ob.createdAt <= MAX_ZONE_AGE_BARS) {
        bestBullOb = ob;
        break;
      }
    }
    bullObAtBar[i] = bestBullOb;

    let bestBearOb: ObZoneSnapshot | null = null;
    for (let z = activeBearObs.length - 1; z >= 0; z--) {
      const ob = activeBearObs[z]!;
      if (i - ob.createdAt <= MAX_ZONE_AGE_BARS) {
        bestBearOb = ob;
        break;
      }
    }
    bearObAtBar[i] = bestBearOb;

    // 5. Mitigate zones that were invalidated by bar `i` close
    activeBullFvgs = activeBullFvgs.filter(
      (f) => i - f.createdAt < MAX_ZONE_AGE_BARS && bar.close >= f.bottom,
    );
    activeBearFvgs = activeBearFvgs.filter(
      (f) => i - f.createdAt < MAX_ZONE_AGE_BARS && bar.close <= f.top,
    );
    activeBullObs = activeBullObs.filter(
      (ob) => i - ob.createdAt < MAX_ZONE_AGE_BARS && bar.close >= ob.bottom,
    );
    activeBearObs = activeBearObs.filter(
      (ob) => i - ob.createdAt < MAX_ZONE_AGE_BARS && bar.close <= ob.top,
    );

    // 6. Causal BOS / CHoCH + Order Block detection at bar `i` close
    sinceBos++;
    sinceChoch++;

    const brokeUp = bar.close > curSwingHigh && curSwingHigh !== lastBrokenHigh;
    const brokeDown = bar.close < curSwingLow && curSwingLow !== lastBrokenLow;

    if (brokeUp) {
      lastBrokenHigh = curSwingHigh;
      if (bias === -1) {
        sinceChoch = 0;
        chochDir = 1;
      } else {
        sinceBos = 0;
        bosDir = 1;
      }
      bias = 1;

      // Capture last bearish candle in [i-6..i-1] as Bullish Order Block for subsequent bars
      for (let k = i - 1; k >= Math.max(0, i - 6); k--) {
        const cand = ltfBars[k]!;
        if (cand.close < cand.open) {
          pendingBullOb = { top: cand.high, bottom: cand.low, createdAt: i };
          break;
        }
      }
    } else if (brokeDown) {
      lastBrokenLow = curSwingLow;
      if (bias === 1) {
        sinceChoch = 0;
        chochDir = -1;
      } else {
        sinceBos = 0;
        bosDir = -1;
      }
      bias = -1;

      // Capture last bullish candle in [i-6..i-1] as Bearish Order Block for subsequent bars
      for (let k = i - 1; k >= Math.max(0, i - 6); k--) {
        const cand = ltfBars[k]!;
        if (cand.close > cand.open) {
          pendingBearOb = { top: cand.high, bottom: cand.low, createdAt: i };
          break;
        }
      }
    }

    ltfBias[i] = bias;
    barsSinceBos[i] = sinceBos;
    lastBosDir[i] = bosDir;
    barsSinceChoch[i] = sinceChoch;
    lastChochDir[i] = chochDir;

    // 7. Causal 3-bar FVG detection [i-2, i-1, i] -> pending for bar i + 1
    if (i >= 2) {
      const b0 = ltfBars[i - 2]!;
      const b2 = bar;
      if (b2.low > b0.high) {
        const gap = b2.low - b0.high;
        pendingBullFvg = {
          top: b2.low,
          bottom: b0.high,
          mid: (b2.low + b0.high) / 2,
          heightAtr: gap / atrVal,
          createdAt: i,
        };
      } else if (b2.high < b0.low) {
        const gap = b0.low - b2.high;
        pendingBearFvg = {
          top: b0.low,
          bottom: b2.high,
          mid: (b0.low + b2.high) / 2,
          heightAtr: gap / atrVal,
          createdAt: i,
        };
      }
    }

    // 8. Pure Price Action Candle Geometries
    const body = Math.abs(bar.close - bar.open);
    const safeBody = Math.max(body, atrVal * 0.05);
    const upperWick = bar.high - Math.max(bar.open, bar.close);
    const lowerWick = Math.min(bar.open, bar.close) - bar.low;
    bodyAtrRatio[i] = body / atrVal;

    pinbarBullRatio[i] = bar.close >= bar.open || lowerWick > upperWick * 1.5 ? lowerWick / safeBody : 0;
    pinbarBearRatio[i] = bar.close <= bar.open || upperWick > lowerWick * 1.5 ? upperWick / safeBody : 0;

    if (i > 0) {
      const prevBear = prev.close < prev.open;
      const prevBull = prev.close > prev.open;
      if (prevBear && bar.close > bar.open && bar.close >= prev.open && bar.open <= prev.close && body >= atrVal * 0.35) {
        bullEngulf[i] = 1;
      }
      if (prevBull && bar.close < bar.open && bar.close <= prev.open && bar.open >= prev.close && body >= atrVal * 0.35) {
        bearEngulf[i] = 1;
      }
    }
  }

  const htfBias = alignHtfBiasCausal(ltfBars, htfBars, htfTimeframe);

  return {
    bars: ltfBars,
    length: n,
    atr14,
    atrRatio,
    lastSwingHigh,
    lastSwingLow,
    prevSwingHigh,
    prevSwingLow,
    dealingRangePos,
    ltfBias,
    htfBias,
    barsSinceBos,
    lastBosDir,
    barsSinceChoch,
    lastChochDir,
    bullEngulf,
    bearEngulf,
    pinbarBullRatio,
    pinbarBearRatio,
    bodyAtrRatio,
    sessions,
    bullFvgAtBar,
    bearFvgAtBar,
    bullObAtBar,
    bearObAtBar,
    windowExtremaCache: new Map(),
  };
}
