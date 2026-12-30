import type { DurationBucketStat, AnalyticsTrade } from "./overview-types";
import { round2 } from "./round";

export function durationBucketsFor(ordered: readonly AnalyticsTrade[]) {
  // Holding duration buckets
  const durDefs = [
    { key: "lt15m", label: "< 15m", min: 0, max: 15 },
    { key: "15m_1h", label: "15m – 1h", min: 15, max: 60 },
    { key: "1h_4h", label: "1h – 4h", min: 60, max: 240 },
    { key: "4h_1d", label: "4h – 1d", min: 240, max: 1440 },
    { key: "gt1d", label: "> 1d", min: 1440, max: Infinity },
  ];
  const durAgg = durDefs.map((d) => ({ ...d, trades: 0, wins: 0, losses: 0, netPnl: 0, gp: 0, gl: 0 }));
  ordered.forEach((t) => {
    const openMs = t.openTime;
    const closeMs = t.closeTime;
    if (openMs <= 0 || closeMs <= openMs) return;
    const mins = (closeMs - openMs) / 60_000;
    const b = durAgg.find((d) => mins >= d.min && mins < d.max);
    if (!b) return;
    const p = t.netPnl;
    b.trades++;
    b.netPnl += p;
    if (p > 0.01) {
      b.wins++;
      b.gp += p;
    } else if (p < -0.01) {
      b.losses++;
      b.gl += Math.abs(p);
    }
  });
  const durationBuckets: DurationBucketStat[] = durAgg.map((b) => ({
    key: b.key,
    label: b.label,
    trades: b.trades,
    wins: b.wins,
    losses: b.losses,
    winRate: b.trades > 0 ? round2((b.wins / b.trades) * 100) : 0,
    netPnl: round2(b.netPnl),
    expectancy: b.trades > 0 ? round2(b.netPnl / b.trades) : 0,
    profitFactor: b.gl > 0 ? round2(b.gp / b.gl) : b.gp > 0 ? 99 : 0,
  }));
  return durationBuckets;
}
