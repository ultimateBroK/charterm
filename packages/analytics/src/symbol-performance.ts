import type { SymbolDeepDive, AnalyticsTrade } from "./overview-types";
import { round2 } from "./round";

export function symbolPerformance(ordered: readonly AnalyticsTrade[], leadSymbol: string,
  leadPercent: number, activeSymbolsCount: number, grossProfit: number, totalCommissions: number, totalSwap: number) {
  // Symbol deep dive (used when 1-2 symbols dominate / replace flat radar)
  const primaryTrades = ordered.filter((t) => t.symbol === leadSymbol);
  const diveTrades = primaryTrades.length > 0 ? primaryTrades : ordered;
  let longCount = 0;
  let shortCount = 0;
  let longPnl = 0;
  let shortPnl = 0;
  const distinctLots = new Map<string, { trades: number; wins: number; netPnl: number }>();
  const lotBandAgg = [
    { label: "≤0.05L", match: (v: number) => v <= 0.05, trades: 0, wins: 0, netPnl: 0 },
    { label: "0.06–0.20L", match: (v: number) => v > 0.05 && v <= 0.2, trades: 0, wins: 0, netPnl: 0 },
    { label: "0.21–0.50L", match: (v: number) => v > 0.2 && v <= 0.5, trades: 0, wins: 0, netPnl: 0 },
    { label: ">0.50L", match: (v: number) => v > 0.5, trades: 0, wins: 0, netPnl: 0 },
  ];
  const exitAgg = {
    tp: { label: "TP Hit", count: 0, netPnl: 0 },
    sl: { label: "SL Hit", count: 0, netPnl: 0 },
    manualWin: { label: "Manual Win", count: 0, netPnl: 0 },
    manualLoss: { label: "Manual Loss", count: 0, netPnl: 0 },
  };
  for (const dt of diveTrades) {
    const p = dt.netPnl;
    if (dt.type === "BUY") {
      longCount++;
      longPnl += p;
    } else {
      shortCount++;
      shortPnl += p;
    }
    const lotVal = Number(dt.volume) || 0;
    const lotKey = `${lotVal.toFixed(2)}L`;
    const dLot = distinctLots.get(lotKey) ?? { trades: 0, wins: 0, netPnl: 0 };
    dLot.trades++;
    dLot.netPnl += p;
    if (p > 0.01) dLot.wins++;
    distinctLots.set(lotKey, dLot);

    const band = lotBandAgg.find((b) => b.match(lotVal));
    if (band) {
      band.trades++;
      band.netPnl += p;
      if (p > 0.01) band.wins++;
    }

    const tpHit =
      dt.tp && dt.tp > 0 && Math.abs(dt.closePrice - dt.tp) <= Math.max(0.0005, Math.abs(dt.tp - dt.openPrice) * 0.08);
    const slHit =
      dt.sl && dt.sl > 0 && Math.abs(dt.closePrice - dt.sl) <= Math.max(0.0005, Math.abs(dt.openPrice - dt.sl) * 0.08);
    if (tpHit) {
      exitAgg.tp.count++;
      exitAgg.tp.netPnl += p;
    } else if (slHit) {
      exitAgg.sl.count++;
      exitAgg.sl.netPnl += p;
    } else if (p >= 0) {
      exitAgg.manualWin.count++;
      exitAgg.manualWin.netPnl += p;
    } else {
      exitAgg.manualLoss.count++;
      exitAgg.manualLoss.netPnl += p;
    }
  }
  const lotBuckets =
    distinctLots.size <= 4
      ? [...distinctLots.entries()]
          .sort((a, b) => b[1].trades - a[1].trades)
          .map(([label, a]) => ({
            label,
            trades: a.trades,
            winRate: a.trades > 0 ? round2((a.wins / a.trades) * 100) : 0,
            netPnl: round2(a.netPnl),
          }))
      : lotBandAgg
          .filter((b) => b.trades > 0)
          .map((b) => ({
            label: b.label,
            trades: b.trades,
            winRate: b.trades > 0 ? round2((b.wins / b.trades) * 100) : 0,
            netPnl: round2(b.netPnl),
          }));
  const diveTotal = diveTrades.length || 1;
  const exitMix = [exitAgg.tp, exitAgg.sl, exitAgg.manualWin, exitAgg.manualLoss]
    .filter((e) => e.count > 0)
    .map((e) => ({
      label: e.label,
      count: e.count,
      pct: round2((e.count / diveTotal) * 100),
      netPnl: round2(e.netPnl),
    }));
  const symbolDeepDive: SymbolDeepDive = {
    activeSymbolsCount,
    primarySymbol: leadSymbol,
    sharePct: leadPercent,
    longCount,
    shortCount,
    longPnl: round2(longPnl),
    shortPnl: round2(shortPnl),
    feeDragPct: grossProfit > 0 ? round2((Math.abs(totalCommissions + totalSwap) / grossProfit) * 100) : 0,
    lotBuckets,
    exitMix,
  };
  return symbolDeepDive;
}
