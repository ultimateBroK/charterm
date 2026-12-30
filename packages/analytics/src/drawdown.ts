import type { CumulativePnlPoint } from "./overview-types";
import { round2 } from "./round";

export function drawdownStats(cumulativePoints: readonly CumulativePnlPoint[], currentPnl: number) {
  let runPeak = 0;
  let maxDdUsd = 0;
  let curRecovery = 0;
  let longestRecoveryTrades = 0;
  for (const pt of cumulativePoints) {
    if (pt.cumulativePnl >= runPeak) {
      runPeak = pt.cumulativePnl;
      curRecovery = 0;
    } else {
      curRecovery++;
      if (curRecovery > longestRecoveryTrades) longestRecoveryTrades = curRecovery;
      const dd = pt.cumulativePnl - runPeak;
      if (dd < maxDdUsd) maxDdUsd = dd;
    }
  }
  const currentDrawdownUsd = round2(Math.min(0, currentPnl - runPeak));
  return { maxDdUsd, currentDrawdownUsd, longestRecoveryTrades };
}
