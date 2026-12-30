import type { RDistributionBucket, AnalyticsTrade } from "./overview-types";
import { round2 } from "./round";

export function calculateRDistribution(ordered: readonly AnalyticsTrade[], avgLoss: number) {
  // R-Multiple distribution
  const slTradeCount = ordered.filter((t) => t.sl && t.sl > 0 && Math.abs(t.openPrice - t.sl) > 1e-9).length;
  const estimatedFromAvgLoss = slTradeCount < ordered.length * 0.5;
  const rDefs: Array<{ bucket: string; tone: "loss" | "neutral" | "win"; match: (r: number) => boolean }> = [
    { bucket: "<-2R", tone: "loss", match: (r) => r < -2.0 },
    { bucket: "-2..-1R", tone: "loss", match: (r) => r >= -2.0 && r < -1.0 },
    { bucket: "-1..0R", tone: "loss", match: (r) => r >= -1.0 && r <= -0.05 },
    { bucket: "BE", tone: "neutral", match: (r) => Math.abs(r) < 0.05 },
    { bucket: "0..1R", tone: "win", match: (r) => r >= 0.05 && r < 1.0 },
    { bucket: "1..2R", tone: "win", match: (r) => r >= 1.0 && r < 2.0 },
    { bucket: ">=2R", tone: "win", match: (r) => r >= 2.0 },
  ];
  const rCounts = rDefs.map((d) => ({ bucket: d.bucket, count: 0, netPnl: 0, tone: d.tone }));
  ordered.forEach((t) => {
    const p = t.netPnl;
    let r = 0;
    if (!estimatedFromAvgLoss && t.sl && t.sl > 0 && Math.abs(t.openPrice - t.sl) > 1e-9) {
      const dist = Math.abs(t.openPrice - t.sl);
      const move = t.type === "BUY" ? t.closePrice - t.openPrice : t.openPrice - t.closePrice;
      r = move / dist;
    } else if (Math.abs(avgLoss) > 0.01) {
      r = p / Math.abs(avgLoss);
    } else {
      r = p > 0.01 ? 1 : p < -0.01 ? -1 : 0;
    }
    const idx = rDefs.findIndex((d) => d.match(r));
    if (idx >= 0) {
      rCounts[idx]!.count++;
      rCounts[idx]!.netPnl = round2(rCounts[idx]!.netPnl + p);
    }
  });
  const rDistribution = {
    estimatedFromAvgLoss,
    buckets: rCounts as RDistributionBucket[],
    above2RCount: rCounts[6].count,
    belowMinus1RCount: rCounts[0].count + rCounts[1].count,
  };
  return rDistribution;
}
