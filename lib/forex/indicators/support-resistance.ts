import type { OhlcBar } from "../analyze";

export type SupportResistanceResult = {
  supports: number[];
  resistances: number[];
  method: "aio_pattern" | "swing_cluster";
  swingLength: number;
  levels: Array<{
    price: number;
    kind: "support" | "resistance";
    touches: number;
    zoneHigh?: number;
    zoneLow?: number;
    index?: number;
    pattern?: "r1" | "r2" | "s1" | "s2";
  }>;
};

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

function clusterLevels(
  levels: number[],
  threshold: number,
): Array<{ price: number; touches: number }> {
  if (levels.length === 0) return [];
  const sorted = [...levels].sort((a, b) => a - b);
  const clusters: Array<{ sum: number; count: number }> = [];

  for (const lvl of sorted) {
    const last = clusters[clusters.length - 1];
    if (last && Math.abs(lvl - last.sum / last.count) <= threshold) {
      last.sum += lvl;
      last.count += 1;
    } else {
      clusters.push({ sum: lvl, count: 1 });
    }
  }

  return clusters
    .map((c) => ({ price: c.sum / c.count, touches: c.count }))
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

  let zones = detectAioSrZones(bars);
  if (activeOnly) {
    zones = zones.filter((z) => isZoneActive(z, bars));
  }

  const resistances = zones
    .filter((z) => z.kind === "resistance")
    .slice()
    .reverse()
    .filter((z) => z.zoneHigh >= last * 0.998)
    .slice(0, maxLevels);

  const supports = zones
    .filter((z) => z.kind === "support")
    .slice()
    .reverse()
    .filter((z) => z.zoneLow <= last * 1.002)
    .slice(0, maxLevels);

  const levels = [
    ...supports.map((z) => ({
      price: round(z.zoneLow),
      kind: "support" as const,
      touches: 1,
      zoneHigh: round(z.zoneHigh),
      zoneLow: round(z.zoneLow),
      index: z.index,
      pattern: z.pattern,
    })),
    ...resistances.map((z) => ({
      price: round(z.zoneHigh),
      kind: "resistance" as const,
      touches: 1,
      zoneHigh: round(z.zoneHigh),
      zoneLow: round(z.zoneLow),
      index: z.index,
      pattern: z.pattern,
    })),
  ];

  return {
    supports: supports.map((z) => round(z.zoneLow)),
    resistances: resistances.map((z) => round(z.zoneHigh)),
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
  const last = bars.length ? bars[bars.length - 1]!.close : 0;
  const threshold = Math.max(last * clusterPct, (last || 1) * 0.0001);

  const swings = findSwingPoints(bars, swingLength);
  const highs = swings.filter((s) => s.type === "high").map((s) => s.level);
  const lows = swings.filter((s) => s.type === "low").map((s) => s.level);

  const resClusters = clusterLevels(highs, threshold)
    .filter((c) => c.price > last)
    .sort((a, b) => a.price - b.price)
    .slice(0, maxLevels);

  const supClusters = clusterLevels(lows, threshold)
    .filter((c) => c.price < last)
    .sort((a, b) => b.price - a.price)
    .slice(0, maxLevels);

  const round = (n: number) => Number(n.toFixed(decimals));

  const levels = [
    ...supClusters.map((c) => ({
      price: round(c.price),
      kind: "support" as const,
      touches: c.touches,
    })),
    ...resClusters.map((c) => ({
      price: round(c.price),
      kind: "resistance" as const,
      touches: c.touches,
    })),
  ];

  return {
    supports: supClusters.map((c) => round(c.price)),
    resistances: resClusters.map((c) => round(c.price)),
    method: "swing_cluster",
    swingLength,
    levels,
  };
}

/**
 * Support/Resistance — default method matches AIO Pine pattern boxes.
 * Falls back to swing clustering when no pattern zones found.
 */
export function computeSupportResistance(
  bars: OhlcBar[],
  options?: {
    swingLength?: number;
    decimals?: number;
    maxLevels?: number;
    clusterPct?: number;
    method?: "aio_pattern" | "swing_cluster";
  },
): SupportResistanceResult {
  const swingLength = options?.swingLength ?? 5;
  const decimals = options?.decimals ?? 5;
  const maxLevels = options?.maxLevels ?? 3;
  const clusterPct = options?.clusterPct ?? 0.0008;
  const method = options?.method ?? "aio_pattern";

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
