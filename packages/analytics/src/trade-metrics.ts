import type { AnalyticsTrade } from "./overview-types";

export function tradeMetrics(ordered: readonly AnalyticsTrade[]) {
  // Basic aggregates
  let netPnL = 0;
  let grossProfit = 0;
  let grossLoss = 0;
  let winsCount = 0;
  let lossesCount = 0;
  let beCount = 0;
  let totalCommissions = 0;
  let totalSwap = 0;
  let totalVolume = 0;
  let bestWin = 0;
  let worstLoss = 0;

  const pnlSeq: number[] = [];
  for (const trade of ordered) {
    const pnl = trade.netPnl;
    pnlSeq.push(pnl);
    netPnL += pnl;
    totalCommissions += trade.commission;
    totalSwap += trade.swap;
    totalVolume += Number(trade.volume) || 0;

    if (pnl > 0.01) {
      winsCount++;
      grossProfit += pnl;
      if (pnl > bestWin) bestWin = pnl;
    } else if (pnl < -0.01) {
      lossesCount++;
      grossLoss += Math.abs(pnl);
      if (pnl < worstLoss) worstLoss = pnl;
    } else {
      beCount++;
    }
  }

  const totalTrades = ordered.length;
  const winRatePercent = totalTrades > 0 ? (winsCount / totalTrades) * 100 : 0;
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 99 : 1.0;
  const avgWin = winsCount > 0 ? grossProfit / winsCount : 0;
  const avgLoss = lossesCount > 0 ? -grossLoss / lossesCount : 0;
  const avgRealizedRR = Math.abs(avgLoss) > 0 ? avgWin / Math.abs(avgLoss) : (winsCount > 0 ? 99 : 0);
  return { netPnL, grossProfit, grossLoss, winsCount, lossesCount, beCount,
    totalCommissions, totalSwap, totalVolume, bestWin, worstLoss, pnlSeq,
    totalTrades, winRatePercent, profitFactor, avgWin, avgLoss, avgRealizedRR };
}
