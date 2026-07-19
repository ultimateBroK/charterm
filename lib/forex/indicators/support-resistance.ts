import type { OhlcBar } from "../analyze";

export type SupportResistanceResult = {
  supports: number[];
  resistances: number[];
  method: "swing_cluster";
  swingLength: number;
  levels: Array<{
    price: number;
    kind: "support" | "resistance";
    touches: number;
  }>;
};

/**
 * Local swing: high is highest in ±swingLength window (exclusive of needing future bars
 * for the last incomplete swings we only mark confirmed pivots with full window).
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
 * Support/Resistance via swing highs/lows + price clustering.
 */
export function computeSupportResistance(
  bars: OhlcBar[],
  options?: {
    swingLength?: number;
    decimals?: number;
    maxLevels?: number;
    /** Cluster threshold as fraction of price (default 0.0008 = 0.08%) */
    clusterPct?: number;
  },
): SupportResistanceResult {
  const swingLength = options?.swingLength ?? 5;
  const decimals = options?.decimals ?? 5;
  const maxLevels = options?.maxLevels ?? 3;
  const clusterPct = options?.clusterPct ?? 0.0008;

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

/** Default swing length by timeframe label */
export function defaultSwingLength(timeframe: string): number {
  switch (timeframe) {
    case "m5":
      return 12;
    case "m15":
    case "m30":
      return 8;
    case "h1":
      return 10;
    case "h4":
      return 8;
    case "d1":
      return 5;
    default:
      return 8;
  }
}
