import type { OhlcBar } from "../analyze";
import { callRustJsonFree, getChartermCore, packBarsToFloat64 } from "../native-core";

export type SupportResistanceLevel = {
  price: number;
  kind: "support" | "resistance";
  touches: number;
  zoneHigh?: number;
  zoneLow?: number;
  index?: number;
  pattern?: "r1" | "r2" | "s1" | "s2";
  isFlip?: boolean;
  isMajorSwing?: boolean;
  hasStrongWick?: boolean;
  departureAtr?: number;
  sliceThroughCount?: number;
  chopped?: boolean;
};

export type SupportResistanceResult = {
  supports: number[];
  resistances: number[];
  method: "aio_pattern" | "swing_cluster";
  swingLength: number;
  levels: SupportResistanceLevel[];
};

export type SrReactionMetrics = {
  reactionCount: number;
  oppositeCount: number;
  isFlip: boolean;
  hasStrongWick: boolean;
  maxWickRatio: number;
  departureAtr: number;
  sliceThroughCount: number;
  recencyBars: number;
  firstReactionIndex: number;
  chopped: boolean;
};

export function computeLocalAtr(bars: OhlcBar[], period = 14): number {
  const n = bars.length;
  if (n < 2) return 0;
  const start = Math.max(1, n - period * 3);
  const trs: number[] = [];
  for (let i = start; i < n; i++) {
    const cur = bars[i]!;
    const prev = bars[i - 1]!;
    const tr = Math.max(
      cur.high - cur.low,
      Math.abs(cur.high - prev.close),
      Math.abs(cur.low - prev.close),
    );
    if (Number.isFinite(tr) && tr > 0) trs.push(tr);
  }
  if (trs.length === 0) return 0;
  const slice = trs.slice(-period);
  return slice.reduce((sum, v) => sum + v, 0) / slice.length;
}

/**
 * Audits real OHLC price reactions around a candidate S/R band:
 * counts cooldown-separated rejections, wick absorption, departure impulse (ATR),
 * S/R polarity flips, and mid-range chop slice-throughs.
 */
export function evaluateSrZoneReactions(
  bars: OhlcBar[],
  zoneLow: number,
  zoneHigh: number,
  kind: "support" | "resistance",
  atrRef?: number,
  originIndex?: number,
): SrReactionMetrics {
  const n = bars.length;
  const safeOrigin = originIndex ?? 0;
  if (n < 5) {
    return {
      reactionCount: 0,
      oppositeCount: 0,
      isFlip: false,
      hasStrongWick: false,
      maxWickRatio: 0,
      departureAtr: 0,
      sliceThroughCount: 0,
      recencyBars: 0,
      firstReactionIndex: safeOrigin,
      chopped: false,
    };
  }

  const lo = Math.min(zoneLow, zoneHigh);
  const hi = Math.max(zoneLow, zoneHigh);
  const lastClose = bars[n - 1]?.close || 1;
  const localAtr = computeLocalAtr(bars);
  const atr =
    typeof atrRef === "number" && Number.isFinite(atrRef) && atrRef > 0
      ? atrRef
      : localAtr > 0
        ? localAtr
        : Math.max((hi - lo) * 1.5, lastClose * 0.001);

  const touchTol = atr * 0.16;
  const breakPad = atr * 0.18;
  const cooldown = 4;
  const startIdx = Math.max(0, n - 320);

  let sliceThroughCount = 0;
  let lastSliceIdx = -1;
  let lastResIdx = -cooldown;
  let lastSupIdx = -cooldown;

  let resCount = 0;
  let supCount = 0;
  let resStrongWick = false;
  let supStrongWick = false;
  let resMaxWickRatio = 0;
  let supMaxWickRatio = 0;
  let resMaxDep = 0;
  let supMaxDep = 0;
  let firstResIdx = -1;
  let firstSupIdx = -1;
  let lastResReactIdx = -1;
  let lastSupReactIdx = -1;

  for (let i = startIdx; i < n; i++) {
    const b = bars[i]!;
    const prevClose = i > startIdx ? bars[i - 1]!.close : b.open;
    const crossedUp =
      (prevClose < lo - breakPad || b.open < lo - breakPad * 0.5) &&
      b.close > hi + breakPad;
    const crossedDown =
      (prevClose > hi + breakPad || b.open > hi + breakPad * 0.5) &&
      b.close < lo - breakPad;
    if (crossedUp || crossedDown) {
      sliceThroughCount += 1;
      lastSliceIdx = i;
    }

    const barRange = b.high - b.low;

    // Resistance test (price approaches from below or wicks into zone and holds below)
    if (
      b.high >= lo - touchTol &&
      b.low <= hi + touchTol &&
      b.close <= hi + breakPad &&
      i - lastResIdx >= cooldown
    ) {
      const upperWick = b.high - Math.max(b.open, b.close);
      const wickRatio = barRange > 0 ? upperWick / barRange : 0;
      const isWickReject =
        barRange > 0 &&
        wickRatio >= 0.35 &&
        upperWick >= atr * 0.25 &&
        b.close <= hi + touchTol * 0.5;
      let maxDrop = 0;
      const pivotTop = Math.min(b.high, hi);
      const endK = Math.min(n - 1, i + 14);
      for (let k = i + 1; k <= endK; k++) {
        const fk = bars[k]!;
        if (fk.close > hi + breakPad) break;
        const drop = (pivotTop - fk.low) / atr;
        if (drop > maxDrop) maxDrop = drop;
      }
      if (maxDrop >= 0.65 || isWickReject) {
        lastResIdx = i;
        resCount += 1;
        if (isWickReject) resStrongWick = true;
        if (wickRatio > resMaxWickRatio) resMaxWickRatio = wickRatio;
        if (maxDrop > resMaxDep) resMaxDep = maxDrop;
        if (firstResIdx === -1) firstResIdx = i;
        lastResReactIdx = i;
      }
    }

    // Support test (price approaches from above or wicks into zone and holds above)
    if (
      b.low <= hi + touchTol &&
      b.high >= lo - touchTol &&
      b.close >= lo - breakPad &&
      i - lastSupIdx >= cooldown
    ) {
      const lowerWick = Math.min(b.open, b.close) - b.low;
      const wickRatio = barRange > 0 ? lowerWick / barRange : 0;
      const isWickReject =
        barRange > 0 &&
        wickRatio >= 0.35 &&
        lowerWick >= atr * 0.25 &&
        b.close >= lo - touchTol * 0.5;
      let maxRally = 0;
      const pivotBot = Math.max(b.low, lo);
      const endK = Math.min(n - 1, i + 14);
      for (let k = i + 1; k <= endK; k++) {
        const fk = bars[k]!;
        if (fk.close < lo - breakPad) break;
        const rally = (fk.high - pivotBot) / atr;
        if (rally > maxRally) maxRally = rally;
      }
      if (maxRally >= 0.65 || isWickReject) {
        lastSupIdx = i;
        supCount += 1;
        if (isWickReject) supStrongWick = true;
        if (wickRatio > supMaxWickRatio) supMaxWickRatio = wickRatio;
        if (maxRally > supMaxDep) supMaxDep = maxRally;
        if (firstSupIdx === -1) firstSupIdx = i;
        lastSupReactIdx = i;
      }
    }
  }

  const reactionCount = kind === "resistance" ? resCount : supCount;
  const oppositeCount = kind === "resistance" ? supCount : resCount;
  const hasStrongWick = kind === "resistance" ? resStrongWick : supStrongWick;
  const maxWickRatio = Number(
    (kind === "resistance" ? resMaxWickRatio : supMaxWickRatio).toFixed(3),
  );
  const departureAtr = Number(
    (kind === "resistance" ? resMaxDep : supMaxDep).toFixed(2),
  );
  const lastActiveIdx = kind === "resistance" ? lastResReactIdx : lastSupReactIdx;
  const lastOppIdx = kind === "resistance" ? lastSupReactIdx : lastResReactIdx;
  const firstActiveIdx = kind === "resistance" ? firstResIdx : firstSupIdx;
  const firstOppIdx = kind === "resistance" ? firstSupIdx : firstResIdx;

  const isFlip =
    oppositeCount >= 1 &&
    (reactionCount >= 1 ||
      (lastSliceIdx > lastOppIdx && sliceThroughCount <= 2));
  const firstReactionIndex =
    firstActiveIdx >= 0
      ? firstActiveIdx
      : firstOppIdx >= 0
        ? firstOppIdx
        : safeOrigin;
  const recencyBars =
    lastActiveIdx >= 0
      ? n - 1 - lastActiveIdx
      : n - 1 - Math.max(0, Math.min(n - 1, safeOrigin));
  const chopped =
    (sliceThroughCount >= 3 && reactionCount <= sliceThroughCount) ||
    (sliceThroughCount >= 2 && reactionCount === 0 && !isFlip);

  return {
    reactionCount,
    oppositeCount,
    isFlip,
    hasStrongWick,
    maxWickRatio,
    departureAtr,
    sliceThroughCount,
    recencyBars,
    firstReactionIndex,
    chopped,
  };
}

/**
 * Local swing: high is highest in ±swingLength window.
 * Kept for fallback / tests; primary method is AIO pattern (below).
 */
export function findSwingPoints(
  bars: OhlcBar[],
  swingLength: number,
): Array<{ index: number; type: "high" | "low"; level: number }> {
  const out: Array<{ index: number; type: "high" | "low"; level: number }> = [];
  const n = bars.length;
  if (n < swingLength * 2 + 1) return out;

  for (let i = swingLength; i < n - swingLength; i++) {
    const bar = bars[i]!;
    let isHigh = true;
    let isLow = true;
    for (let j = i - swingLength; j <= i + swingLength; j++) {
      if (j === i) continue;
      if (bars[j]!.high >= bar.high) isHigh = false;
      if (bars[j]!.low <= bar.low) isLow = false;
    }
    if (isHigh) out.push({ index: i, type: "high", level: bar.high });
    else if (isLow) out.push({ index: i, type: "low", level: bar.low });
  }
  return out;
}

type SwingClusterInput = {
  level: number;
  bandLow: number;
  bandHigh: number;
  index: number;
  isMajor: boolean;
};

type SwingClusterOutput = {
  price: number;
  touches: number;
  zoneLow: number;
  zoneHigh: number;
  firstIndex: number;
  isMajorSwing: boolean;
};

function clusterLevels(
  points: SwingClusterInput[],
  threshold: number,
  side: "high" | "low",
  maxBandWidth: number,
): SwingClusterOutput[] {
  if (points.length === 0) return [];
  const sorted = [...points].sort((a, b) => a.level - b.level);
  const clusters: Array<{
    sum: number;
    count: number;
    anchor: number;
    minBandLow: number;
    maxBandHigh: number;
    firstIndex: number;
    isMajorSwing: boolean;
  }> = [];

  for (const pt of sorted) {
    const last = clusters[clusters.length - 1];
    if (
      last &&
      Math.abs(pt.level - last.sum / last.count) <= threshold &&
      Math.abs(pt.level - last.anchor) <= threshold * 1.6
    ) {
      last.sum += pt.level;
      last.count += 1;
      if (pt.bandLow < last.minBandLow) last.minBandLow = pt.bandLow;
      if (pt.bandHigh > last.maxBandHigh) last.maxBandHigh = pt.bandHigh;
      if (pt.index < last.firstIndex) last.firstIndex = pt.index;
      if (pt.isMajor) last.isMajorSwing = true;
    } else {
      clusters.push({
        sum: pt.level,
        count: 1,
        anchor: pt.level,
        minBandLow: pt.bandLow,
        maxBandHigh: pt.bandHigh,
        firstIndex: pt.index,
        isMajorSwing: pt.isMajor,
      });
    }
  }

  return clusters
    .map((c) => {
      const zoneHigh =
        side === "high"
          ? c.maxBandHigh
          : Math.min(c.maxBandHigh, c.minBandLow + maxBandWidth);
      const zoneLow =
        side === "low"
          ? c.minBandLow
          : Math.max(c.minBandLow, c.maxBandHigh - maxBandWidth);
      return {
        price: c.sum / c.count,
        touches: c.count,
        zoneLow: Math.min(zoneLow, zoneHigh),
        zoneHigh: Math.max(zoneLow, zoneHigh),
        firstIndex: c.firstIndex,
        isMajorSwing: c.isMajorSwing,
      };
    })
    .sort((a, b) => b.touches - a.touches);
}

/**
 * Pine `sr_f_no_recent(cond, bars)` ≈ sum(cond over last `lookback` bars
 * ending at `endInclusive`) === 0.
 */
function noRecentIn(
  flags: boolean[],
  endInclusive: number,
  lookback: number,
): boolean {
  const start = Math.max(0, endInclusive - lookback + 1);
  for (let j = start; j <= endInclusive; j++) {
    if (flags[j]) return false;
  }
  return true;
}

export type AioZone = {
  index: number;
  kind: "support" | "resistance";
  pattern: "r1" | "r2" | "s1" | "s2";
  zoneHigh: number;
  zoneLow: number;
  crossLevel: number;
};

/**
 * AIO Pine S/R pattern detector (indi-pine/1.pine § S/R Detection).
 *
 * Resistance r1:  high < low[2]−range[2]  AND  |body[1]| > 2·range[2]
 * Resistance r2:  high < minL[3,4]−range  AND  |close[1]−open[2]| > 2·range
 * Support s1:     low  > high[2]−range[2] AND  |body[1]| > 2·range[2]
 * Support s2:     low  > maxH[3,4]+range  AND  |close[1]−open[2]| > 2·range
 *
 * Type-2 de-duped over 4 bars; type-1 suppressed when any type-2 in last 4.
 * Zone box = base candle/zone H–L (Pine box top/bot).
 */
export function detectAioSrZones(bars: OhlcBar[]): AioZone[] {
  const n = bars.length;
  if (n < 5) return [];

  const r2Flags: boolean[] = new Array(n).fill(false);
  const s2Flags: boolean[] = new Array(n).fill(false);
  const zones: AioZone[] = [];

  for (let i = 4; i < n; i++) {
    const b0 = bars[i]!;
    const b1 = bars[i - 1]!;
    const b2 = bars[i - 2]!;
    const b3 = bars[i - 3]!;
    const b4 = bars[i - 4]!;

    const range2 = b2.high - b2.low;
    const body1 = Math.abs(b1.close - b1.open);
    const maxH34 = Math.max(b3.high, b4.high);
    const minL34 = Math.min(b3.low, b4.low);
    const range34 = maxH34 - minL34;
    const bodyOpen2 = Math.abs(b1.close - b2.open);

    // --- Resistance ---
    const rawR2 =
      range34 > 0 &&
      b0.high < minL34 - range34 &&
      bodyOpen2 > range34 * 2;
    // no recent r2 on prior bars only (Pine: no_rec on res_r2[1])
    const r2 = rawR2 && (i === 0 || noRecentIn(r2Flags, i - 1, 4));
    r2Flags[i] = r2;

    const rawR1 =
      range2 > 0 && b0.high < b2.low - range2 && body1 > range2 * 2;
    // no r2 in last 4 including current
    const r1 = rawR1 && noRecentIn(r2Flags, i, 4);

    // --- Support ---
    const rawS2 =
      range34 > 0 &&
      b0.low > maxH34 + range34 &&
      bodyOpen2 > range34 * 2;
    const s2 = rawS2 && (i === 0 || noRecentIn(s2Flags, i - 1, 4));
    s2Flags[i] = s2;

    // Pine literal: low > high[2] - (high[2]-low[2]) ≡ low > low[2]
    const rawS1 =
      range2 > 0 && b0.low > b2.high - range2 && body1 > range2 * 2;
    const s1 = rawS1 && noRecentIn(s2Flags, i, 4);

    if (r1) {
      zones.push({
        index: i,
        kind: "resistance",
        pattern: "r1",
        zoneHigh: b2.high,
        zoneLow: b2.low,
        crossLevel: b2.high,
      });
    }
    if (r2) {
      zones.push({
        index: i,
        kind: "resistance",
        pattern: "r2",
        zoneHigh: maxH34,
        zoneLow: minL34,
        crossLevel: maxH34,
      });
    }
    if (s1) {
      zones.push({
        index: i,
        kind: "support",
        pattern: "s1",
        zoneHigh: b2.high,
        zoneLow: b2.low,
        crossLevel: b2.low,
      });
    }
    if (s2) {
      zones.push({
        index: i,
        kind: "support",
        pattern: "s2",
        zoneHigh: maxH34,
        zoneLow: minL34,
        crossLevel: minL34,
      });
    }
  }

  return zones;
}

/** Unmitigated if close has not crossed the zone edge after confirmation. */
export function isZoneActive(
  zone: AioZone,
  bars: OhlcBar[],
  lastIndex?: number,
): boolean {
  const end = lastIndex ?? bars.length - 1;
  for (let i = zone.index + 1; i <= end; i++) {
    const c = bars[i]!.close;
    if (zone.kind === "resistance" && c > zone.crossLevel) return false;
    if (zone.kind === "support" && c < zone.crossLevel) return false;
  }
  return true;
}

function computeAioSupportResistance(
  bars: OhlcBar[],
  options: {
    decimals: number;
    maxLevels: number;
    activeOnly?: boolean;
  },
): SupportResistanceResult {
  const { decimals, maxLevels } = options;
  const activeOnly = options.activeOnly ?? true;
  const round = (n: number) => Number(n.toFixed(decimals));
  const last = bars.length ? bars[bars.length - 1]!.close : 0;
  const atr = computeLocalAtr(bars);
  const maxBand = atr > 0 ? atr * 1.15 : Infinity;

  let zones = detectAioSrZones(bars);
  if (activeOnly) {
    zones = zones.filter((z) => isZoneActive(z, bars));
  }

  const auditAndRank = (kind: "support" | "resistance") => {
    const filtered = zones
      .filter((z) => z.kind === kind)
      .filter((z) =>
        kind === "resistance"
          ? z.zoneHigh >= last * 0.998
          : z.zoneLow <= last * 1.002,
      )
      .map((z) => {
        const span = z.zoneHigh - z.zoneLow;
        const zoneHigh =
          kind === "resistance" || span <= maxBand
            ? z.zoneHigh
            : z.zoneLow + maxBand;
        const zoneLow =
          kind === "support" || span <= maxBand
            ? z.zoneLow
            : z.zoneHigh - maxBand;
        const metrics =
          bars.length >= 15
            ? evaluateSrZoneReactions(bars, zoneLow, zoneHigh, kind, atr, z.index)
            : null;
        const price = kind === "resistance" ? zoneHigh : zoneLow;
        const distAtr =
          atr > 0 ? Math.abs(price - last) / atr : Math.abs(price - last);
        const rankScore = metrics
          ? metrics.reactionCount * 22 +
            (metrics.isFlip ? 16 : 0) +
            (metrics.hasStrongWick ? 10 : 0) +
            Math.min(18, metrics.departureAtr * 5) -
            metrics.sliceThroughCount * 8 -
            distAtr * 1.2
          : z.index;
        return { z, zoneLow, zoneHigh, price, metrics, rankScore };
      })
      .filter((item) => !(item.metrics?.chopped && (last < item.zoneLow || last > item.zoneHigh)));

    // Keep highest-reaction focal zones up to maxLevels, then sort nearest-first
    return filtered
      .sort((a, b) => b.rankScore - a.rankScore)
      .slice(0, maxLevels)
      .sort((a, b) =>
        kind === "resistance" ? a.price - b.price : b.price - a.price,
      );
  };

  const resistances = auditAndRank("resistance");
  const supports = auditAndRank("support");

  const toLevel = (
    item: ReturnType<typeof auditAndRank>[number],
    kind: "support" | "resistance",
  ): SupportResistanceLevel => ({
    price: round(item.price),
    kind,
    touches: Math.max(1, item.metrics?.reactionCount ?? 1),
    zoneHigh: round(item.zoneHigh),
    zoneLow: round(item.zoneLow),
    index: item.metrics ? item.metrics.firstReactionIndex : item.z.index,
    pattern: item.z.pattern,
    ...(item.metrics
      ? {
          isFlip: item.metrics.isFlip,
          hasStrongWick: item.metrics.hasStrongWick,
          departureAtr: item.metrics.departureAtr,
          sliceThroughCount: item.metrics.sliceThroughCount,
          chopped: item.metrics.chopped,
        }
      : {}),
  });

  const levels: SupportResistanceLevel[] = [
    ...supports.map((s) => toLevel(s, "support")),
    ...resistances.map((r) => toLevel(r, "resistance")),
  ];

  return {
    supports: supports.map((s) => round(s.price)),
    resistances: resistances.map((r) => round(r.price)),
    method: "aio_pattern",
    swingLength: 0,
    levels,
  };
}

function computeSwingClusterSr(
  bars: OhlcBar[],
  options: {
    swingLength: number;
    decimals: number;
    maxLevels: number;
    clusterPct: number;
  },
): SupportResistanceResult {
  const { swingLength, decimals, maxLevels, clusterPct } = options;
  const n = bars.length;
  const last = n ? bars[n - 1]!.close : 0;
  const atr = computeLocalAtr(bars);
  const threshold =
    atr > 0
      ? Math.max(atr * 0.55, last * clusterPct * 0.5, (last || 1) * 0.0001)
      : Math.max(last * clusterPct, (last || 1) * 0.0001);
  const maxBandWidth = atr > 0 ? atr * 0.9 : Math.max(threshold * 1.4, (last || 1) * 0.001);
  const singleBarMaxBand = atr > 0 ? atr * 0.65 : maxBandWidth;
  const minBand = atr > 0 ? atr * 0.16 : Math.max((last || 1) * 0.0004, 1e-6);

  const swings = findSwingPoints(bars, swingLength);
  const majorLen = Math.max(swingLength + 4, Math.round(swingLength * 1.6));
  const majorSwings =
    n >= majorLen * 2 + 1 ? findSwingPoints(bars, majorLen) : [];
  const majorKeySet = new Set(majorSwings.map((s) => `${s.type}:${s.index}`));

  const toClusterInput = (s: {
    index: number;
    type: "high" | "low";
    level: number;
  }): SwingClusterInput => {
    const b = bars[s.index]!;
    const isMajor = majorKeySet.has(`${s.type}:${s.index}`);
    if (s.type === "high") {
      const bodyTop = Math.max(b.open, b.close);
      const bandHigh = b.high;
      const bandLow = Math.min(
        bandHigh - minBand,
        Math.max(bodyTop, bandHigh - singleBarMaxBand),
      );
      return {
        level: s.level,
        bandLow: Math.max(0, bandLow),
        bandHigh,
        index: s.index,
        isMajor,
      };
    }
    const bodyBot = Math.min(b.open, b.close);
    const bandLow = b.low;
    const bandHigh = Math.max(
      bandLow + minBand,
      Math.min(bodyBot, bandLow + singleBarMaxBand),
    );
    return {
      level: s.level,
      bandLow,
      bandHigh,
      index: s.index,
      isMajor,
    };
  };

  const highs = swings.filter((s) => s.type === "high").map(toClusterInput);
  const lows = swings.filter((s) => s.type === "low").map(toClusterInput);

  const highClusters = clusterLevels(highs, threshold, "high", maxBandWidth);
  const lowClusters = clusterLevels(lows, threshold, "low", maxBandWidth);

  const auditSwingCandidates = (kind: "support" | "resistance") => {
    const primary = kind === "resistance" ? highClusters : lowClusters;
    const flippedSource = kind === "resistance" ? lowClusters : highClusters;
    const retestPad = atr > 0 ? atr * 0.25 : last * 0.001;

    const candidates: Array<{
      cluster: SwingClusterOutput;
      fromOpposite: boolean;
    }> = [];

    for (const c of primary) {
      const validSide =
        kind === "resistance"
          ? c.zoneHigh >= last - retestPad
          : c.zoneLow <= last + retestPad;
      if (validSide) candidates.push({ cluster: c, fromOpposite: false });
    }

    // Include true Polarity Flips (broken swing highs acting as support, or broken lows acting as resistance)
    for (const c of flippedSource) {
      const validFlipSide =
        kind === "resistance"
          ? c.zoneLow > last + retestPad * 0.6
          : c.zoneHigh < last - retestPad * 0.6;
      if (validFlipSide) candidates.push({ cluster: c, fromOpposite: true });
    }

    const audited = candidates
      .map(({ cluster, fromOpposite }) => {
        const metrics =
          n >= 15
            ? evaluateSrZoneReactions(
                bars,
                cluster.zoneLow,
                cluster.zoneHigh,
                kind,
                atr,
                cluster.firstIndex,
              )
            : null;
        if (metrics?.chopped && (last < cluster.zoneLow || last > cluster.zoneHigh)) {
          return null;
        }
        if (
          fromOpposite &&
          metrics &&
          !metrics.isFlip &&
          metrics.reactionCount < 1
        ) {
          return null;
        }
        const effectiveTouches = Math.max(
          cluster.touches,
          metrics?.reactionCount ?? cluster.touches,
        );
        const distAtr =
          atr > 0
            ? Math.abs(cluster.price - last) / atr
            : Math.abs(cluster.price - last);
        const reactionScore =
          effectiveTouches * 18 +
          (metrics?.isFlip ? 14 : 0) +
          (cluster.isMajorSwing ? 10 : 0) +
          (metrics?.hasStrongWick ? 8 : 0) +
          Math.min(18, (metrics?.departureAtr ?? 0) * 5) -
          (metrics?.sliceThroughCount ?? 0) * 6 -
          distAtr * 1.2;

        return {
          cluster,
          metrics,
          effectiveTouches,
          reactionScore,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    // Deduplicate overlapping clusters on same side keeping highest reactionScore
    audited.sort((a, b) => b.reactionScore - a.reactionScore);
    const deduped: typeof audited = [];
    const minGap = atr > 0 ? atr * 0.75 : threshold;
    for (const item of audited) {
      const overlaps = deduped.some(
        (ex) =>
          Math.abs(ex.cluster.price - item.cluster.price) <= minGap ||
          (item.cluster.zoneLow <= ex.cluster.zoneHigh &&
            item.cluster.zoneHigh >= ex.cluster.zoneLow),
      );
      if (!overlaps) deduped.push(item);
      if (deduped.length >= maxLevels) break;
    }

    // Return nearest-first so supports[0] / resistances[0] remain closest key levels
    return deduped.sort((a, b) =>
      kind === "resistance"
        ? a.cluster.price - b.cluster.price
        : b.cluster.price - a.cluster.price,
    );
  };

  const resClusters = auditSwingCandidates("resistance");
  const supClusters = auditSwingCandidates("support");

  const round = (n: number) => Number(n.toFixed(decimals));

  const toLevel = (
    item: ReturnType<typeof auditSwingCandidates>[number],
    kind: "support" | "resistance",
  ): SupportResistanceLevel => ({
    price: round(item.cluster.price),
    kind,
    touches: item.effectiveTouches,
    zoneLow: round(item.cluster.zoneLow),
    zoneHigh: round(item.cluster.zoneHigh),
    index: item.metrics
      ? item.metrics.firstReactionIndex
      : item.cluster.firstIndex,
    isMajorSwing: item.cluster.isMajorSwing,
    ...(item.metrics
      ? {
          isFlip: item.metrics.isFlip,
          hasStrongWick: item.metrics.hasStrongWick,
          departureAtr: item.metrics.departureAtr,
          sliceThroughCount: item.metrics.sliceThroughCount,
          chopped: item.metrics.chopped,
        }
      : {}),
  });

  const levels: SupportResistanceLevel[] = [
    ...supClusters.map((c) => toLevel(c, "support")),
    ...resClusters.map((c) => toLevel(c, "resistance")),
  ];

  return {
    supports: supClusters.map((c) => round(c.cluster.price)),
    resistances: resClusters.map((c) => round(c.cluster.price)),
    method: "swing_cluster",
    swingLength,
    levels,
  };
}

type SupportResistanceOptions = {
  swingLength?: number;
  decimals?: number;
  maxLevels?: number;
  clusterPct?: number;
  method?: "aio_pattern" | "swing_cluster";
};

function normalizeSupportResistanceOptions(options?: SupportResistanceOptions) {
  const rawSwing = options?.swingLength;
  const rawDecimals = options?.decimals;
  const rawMax = options?.maxLevels;
  const rawCluster = options?.clusterPct;
  return {
    swingLength:
      typeof rawSwing === "number" && Number.isFinite(rawSwing)
        ? Math.min(0xffff_ffff, Math.max(1, Math.trunc(rawSwing)))
        : 5,
    decimals:
      typeof rawDecimals === "number" && Number.isFinite(rawDecimals)
        ? Math.min(10, Math.max(0, Math.trunc(rawDecimals)))
        : 5,
    maxLevels:
      typeof rawMax === "number" && Number.isFinite(rawMax)
        ? Math.min(0xffff_ffff, Math.max(1, Math.trunc(rawMax)))
        : 3,
    clusterPct:
      typeof rawCluster === "number" && Number.isFinite(rawCluster) && rawCluster > 0
        ? rawCluster
        : 0.0008,
    method: options?.method === "swing_cluster" ? ("swing_cluster" as const) : ("aio_pattern" as const),
  };
}

/**
 * Support/Resistance — combines AIO institutional breakouts with focal swing-cluster
 * reaction/flip zones, falling back to pure swing clustering when no AIO zones exist.
 * Dispatches to native Rust FFI (`charterm_support_resistance_binary`) under Bun,
 * falling back transparently to `computeSupportResistanceTs`.
 */
export function computeSupportResistance(
  bars: OhlcBar[],
  options?: SupportResistanceOptions,
): SupportResistanceResult {
  const core = getChartermCore();
  if (core && bars.length > 0) {
    try {
      const norm = normalizeSupportResistanceOptions(options);
      const packed = packBarsToFloat64(bars);
      return callRustJsonFree<SupportResistanceResult & { error?: string }>(
        core.ffi,
        core.symbols.charterm_free_string,
        () =>
          core.symbols.charterm_support_resistance_binary(
            core.ffi.ptr(packed),
            BigInt(bars.length),
            BigInt(norm.swingLength),
            norm.decimals,
            BigInt(norm.maxLevels),
            norm.clusterPct,
            norm.method === "swing_cluster" ? 1 : 0,
          ),
      );
    } catch {
      // Fall back silently to pure TypeScript implementation
    }
  }
  return computeSupportResistanceTs(bars, options);
}

/**
 * Pure TypeScript reference implementation of Support/Resistance detection.
 */
export function computeSupportResistanceTs(
  bars: OhlcBar[],
  options?: SupportResistanceOptions,
): SupportResistanceResult {
  const { swingLength, decimals, maxLevels, clusterPct, method } =
    normalizeSupportResistanceOptions(options);

  if (method === "swing_cluster") {
    return computeSwingClusterSr(bars, {
      swingLength,
      decimals,
      maxLevels,
      clusterPct,
    });
  }

  const aio = computeAioSupportResistance(bars, { decimals, maxLevels });
  if (aio.supports.length === 0 && aio.resistances.length === 0) {
    return computeSwingClusterSr(bars, {
      swingLength,
      decimals,
      maxLevels,
      clusterPct,
    });
  }

  // Supplement sparse sides with high-reaction swing-cluster focal levels
  if (aio.supports.length < maxLevels || aio.resistances.length < maxLevels) {
    const swing = computeSwingClusterSr(bars, {
      swingLength,
      decimals,
      maxLevels,
      clusterPct,
    });
    const atr = computeLocalAtr(bars);
    const last = bars.length ? bars[bars.length - 1]!.close : 0;
    const dupTol = atr > 0 ? atr * 0.75 : Math.max(last * clusterPct, 1e-6);

    const mergeSide = (kind: "support" | "resistance") => {
      const base = aio.levels.filter((l) => l.kind === kind);
      const extras = swing.levels.filter(
        (l) =>
          l.kind === kind &&
          !base.some((b) => Math.abs(b.price - l.price) <= dupTol),
      );
      return [...base, ...extras]
        .slice(0, maxLevels)
        .sort((a, b) =>
          kind === "resistance" ? a.price - b.price : b.price - a.price,
        );
    };

    const mergedSup = mergeSide("support");
    const mergedRes = mergeSide("resistance");
    return {
      supports: mergedSup.map((l) => l.price),
      resistances: mergedRes.map((l) => l.price),
      method: "aio_pattern",
      swingLength,
      levels: [...mergedSup, ...mergedRes],
    };
  }

  return aio;
}

/** Default swing length by timeframe (legacy swing_cluster / fallback). */
export function defaultSwingLength(timeframe: string): number {
  switch (timeframe) {
    case "m1":
    case "m2":
    case "m3":
    case "m5":
      return 12;
    case "m10":
    case "m15":
    case "m30":
    case "m45":
      return 8;
    case "h1":
    case "h2":
    case "h3":
      return 10;
    case "h4":
    case "h8":
    case "h12":
      return 8;
    case "d1":
    case "w1":
    case "mn":
      return 5;
    default:
      return 8;
  }
}
