import { fmtDuration } from "./format";
import type { WeekdayDistribution, CumulativePnlPoint, RecentTradeItem, HourlyEdgePoint, DirectionSideStats, QuantEdgeMetrics, TradingOverviewData, AnalyticsTrade, DailyPnlPoint } from "./overview-types";
import { round2 } from "./round";
import { tradeMetrics } from "./trade-metrics";
import { sessionPerformance } from "./session-performance";
import { drawdownStats } from "./drawdown";
import { calculateRDistribution } from "./r-distribution";
import { durationBucketsFor } from "./duration-analysis";
import { symbolPerformance } from "./symbol-performance";
import { MS_PER_DAY } from "./calendar";

export interface OverviewOptions {
  baseBalance: number;
  serverOffsetHours?: number;
  basePairs?: readonly string[];
  openTrades?: number;
  openCommission?: number;
  openSwap?: number;
  nowMs?: number;
}

/** Returns null for an empty history so the host can choose its empty state. */
export function calculateTradeOverview(trades: readonly AnalyticsTrade[], {
  baseBalance, serverOffsetHours = 0, basePairs = [], openTrades = 0,
  openCommission = 0, openSwap = 0, nowMs = Date.now(),
}: OverviewOptions): TradingOverviewData | null {
  if (!trades.length) return null;
  const ordered = [...trades].sort((a, b) => a.closeTime - b.closeTime);
  const { netPnL, grossProfit, grossLoss, winsCount, lossesCount, beCount,
    totalCommissions, totalSwap, totalVolume, bestWin, worstLoss, pnlSeq,
    totalTrades, winRatePercent, profitFactor, avgWin, avgLoss, avgRealizedRR } = tradeMetrics(ordered);
  const serverTimeMs = (ts: number) => ts + serverOffsetHours * 3600 * 1000;
  const dayKey = (ts: number) => new Date(serverTimeMs(ts)).toISOString().slice(0, 10);
  const dayShort = (ts: number) =>
    new Date(serverTimeMs(ts)).toLocaleDateString("en-US", { month: "short", day: "2-digit", timeZone: "UTC" });
  const weekdayName = (ts: number) => {
    const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    return WEEKDAYS[new Date(serverTimeMs(ts)).getUTCDay()];
  };

  // Daily buckets
  const byDay = new Map<string, { ts: number; pnl: number }>();
  ordered.forEach((t, i) => {
    const key = dayKey(t.closeTime);
    const bucket = byDay.get(key) ?? { ts: t.closeTime, pnl: 0 };
    bucket.pnl += pnlSeq[i];
    byDay.set(key, bucket);
  });
  const dayBuckets = [...byDay.entries()]
    .sort((a, b) => a[1].ts - b[1].ts)
    .map(([key, b]) => ({ key, ...b }));

  // Cumulative series (trade-by-trade for exact equity curve)
  let running = 0;
  const cumulativePoints: CumulativePnlPoint[] = ordered.map((t, i) => {
    const pnl = pnlSeq[i];
    running += pnl;

    const ts = t.closeTime;
    let dateStr = dayKey(ts);
    if (ts > 0) {
      const d = new Date(serverTimeMs(ts));
      const day = String(d.getUTCDate()).padStart(2, "0");
      const month = String(d.getUTCMonth() + 1).padStart(2, "0");
      const hours = String(d.getUTCHours()).padStart(2, "0");
      const mins = String(d.getUTCMinutes()).padStart(2, "0");
      dateStr = `${day}/${month} ${hours}:${mins}`;
    }

    return {
      date: dateStr,
      fullDate: dayKey(ts),
      ts,
      pnl: round2(pnl),
      cumulativePnl: round2(running),
    };
  });

  // Mark global peak / trough on the cumulative curve
  let peakVal = -Infinity;
  let troughVal = Infinity;
  let peakIdx = -1;
  let troughIdx = -1;
  cumulativePoints.forEach((p, i) => {
    if (p.cumulativePnl > peakVal) {
      peakVal = p.cumulativePnl;
      peakIdx = i;
    }
    if (p.cumulativePnl < troughVal) {
      troughVal = p.cumulativePnl;
      troughIdx = i;
    }
  });
  if (peakIdx >= 0) cumulativePoints[peakIdx].isPeak = true;
  if (troughIdx >= 0) cumulativePoints[troughIdx].isTrough = true;
  const currentPnl = cumulativePoints.length
    ? cumulativePoints[cumulativePoints.length - 1].cumulativePnl
    : 0;
  const peakPnl = cumulativePoints.length ? peakVal : 0;
  const troughPnl = cumulativePoints.length ? troughVal : 0;

  // Daily P&L (per-day bars and 7-day MA)
  const dailyPoints: DailyPnlPoint[] = dayBuckets.map((d) => ({
    date: dayShort(d.ts),
    fullDate: d.key,
    ts: d.ts,
    pnl: round2(d.pnl),
  }));
  dailyPoints.forEach((p, i) => {
    const window = dailyPoints.slice(Math.max(0, i - 6), i + 1);
    p.ma7 = round2(window.reduce((s, w) => s + w.pnl, 0) / window.length);
  });
  let bestDayIdx = -1;
  let worstDayIdx = -1;
  let bestDayVal = -Infinity;
  let worstDayVal = Infinity;
  dailyPoints.forEach((p, i) => {
    if (p.pnl > bestDayVal) {
      bestDayVal = p.pnl;
      bestDayIdx = i;
    }
    if (p.pnl < worstDayVal) {
      worstDayVal = p.pnl;
      worstDayIdx = i;
    }
  });
  if (bestDayIdx >= 0) dailyPoints[bestDayIdx].isBest = true;
  if (worstDayIdx >= 0) dailyPoints[worstDayIdx].isWorst = true;
  const daysCount = dayBuckets.length;

  // Weekday distribution
  const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const weekdayAgg = new Map<string, { wins: number; losses: number; be: number; pnl: number; trades: number }>();
  WEEKDAYS.forEach((d) => weekdayAgg.set(d, { wins: 0, losses: 0, be: 0, pnl: 0, trades: 0 }));
  for (const trade of ordered) {
    const pnl = trade.netPnl;
    const agg = weekdayAgg.get(weekdayName(trade.closeTime))!;
    agg.trades++;
    agg.pnl += pnl;
    if (pnl > 0.01) agg.wins++;
    else if (pnl < -0.01) agg.losses++;
    else agg.be++;
  }
  const weeklyDistribution: WeekdayDistribution[] = WEEKDAYS.map((day) => {
    const a = weekdayAgg.get(day)!;
    return {
      day,
      wins: a.wins,
      losses: a.losses,
      be: a.be,
      pnl: round2(a.pnl),
      trades: a.trades,
      winRate: a.trades > 0 ? round2((a.wins / a.trades) * 100) : 0,
      expectancy: a.trades > 0 ? round2(a.pnl / a.trades) : 0,
    };
  });

  const { sessions, sessionAgg, SESSION_META } = sessionPerformance(ordered, baseBalance);
  type SessionKey = keyof typeof SESSION_META;
  // Streaks (trade sequence)
  const streakStats = (seq: number[]) => {
    let maxWin = 0;
    let maxLoss = 0;
    let curWin = 0;
    let curLoss = 0;
    const winStreaks: number[] = [];
    const lossStreaks: number[] = [];
    for (const p of seq) {
      if (p > 0.01) {
        if (curLoss > 0) {
          lossStreaks.push(curLoss);
          curLoss = 0;
        }
        curWin++;
        maxWin = Math.max(maxWin, curWin);
      } else if (p < -0.01) {
        if (curWin > 0) {
          winStreaks.push(curWin);
          curWin = 0;
        }
        curLoss++;
        maxLoss = Math.max(maxLoss, curLoss);
      } else {
        if (curWin > 0) winStreaks.push(curWin);
        if (curLoss > 0) lossStreaks.push(curLoss);
        curWin = 0;
        curLoss = 0;
      }
    }
    if (curWin > 0) winStreaks.push(curWin);
    if (curLoss > 0) lossStreaks.push(curLoss);
    const avg = (arr: number[]) =>
      arr.length ? arr.reduce((s, n) => s + n, 0) / arr.length : 0;
    return {
      maxWinStreak: maxWin,
      maxLossStreak: maxLoss,
      avgWinStreak: avg(winStreaks),
      avgLossStreak: avg(lossStreaks),
    };
  };
  const streaks = streakStats(pnlSeq);

  // Day streaks
  const dayStreakStats = (dayPnl: number[]) => {
    let maxWinning = 0;
    let maxLosing = 0;
    let curW = 0;
    let curL = 0;
    for (const p of dayPnl) {
      if (p > 0.01) {
        curW++;
        curL = 0;
        maxWinning = Math.max(maxWinning, curW);
      } else if (p < -0.01) {
        curL++;
        curW = 0;
        maxLosing = Math.max(maxLosing, curL);
      } else {
        curW = 0;
        curL = 0;
      }
    }
    return { maxWinningDays: maxWinning, maxLosingDays: maxLosing };
  };
  const dayStreaks = dayStreakStats(dayBuckets.map((d) => d.pnl));

  // P&L statistics
  const winningDays = dayBuckets.filter((d) => d.pnl > 0.01);
  const losingDays = dayBuckets.filter((d) => d.pnl < -0.01);
  const sum = (arr: number[]) => arr.reduce((s, n) => s + n, 0);
  const avgOf = (arr: number[]) => (arr.length ? sum(arr) / arr.length : 0);
  const pnlStats = {
    avgDailyPnL: round2(daysCount > 0 ? netPnL / daysCount : 0),
    avgTradePnL: round2(totalTrades > 0 ? netPnL / totalTrades : 0),
    avgWinningTrade: round2(avgWin),
    avgLosingTrade: round2(avgLoss),
    avgWinningDay: round2(avgOf(winningDays.map((d) => d.pnl))),
    avgLosingDay: round2(avgOf(losingDays.map((d) => d.pnl))),
  };

  // Trading activity
  const tradingActivity = {
    totalTrades,
    winningTrades: winsCount,
    losingTrades: lossesCount,
    openTrades: openTrades,
    tradingDays: daysCount,
    avgDailyVolume: round2(daysCount > 0 ? totalVolume / daysCount : 0),
  };

  // Performance overview
  const weekKey = (ts: number) => {
    const d = new Date(ts);
    const start = new Date(d);
    start.setUTCDate(d.getUTCDate() - d.getUTCDay());
    return start.toISOString().slice(0, 10);
  };
  const monthKey = (ts: number) => new Date(ts).toISOString().slice(0, 7);

  const byWeek = new Map<string, number>();
  const byMonth = new Map<string, number>();
  ordered.forEach((t, i) => {
    const ts = t.closeTime;
    const p = pnlSeq[i];
    const wK = weekKey(ts);
    const mK = monthKey(ts);
    byWeek.set(wK, (byWeek.get(wK) ?? 0) + p);
    byMonth.set(mK, (byMonth.get(mK) ?? 0) + p);
  });
  const weeklyPnLs = [...byWeek.values()];
  const monthlyPnLs = [...byMonth.values()];

  const performanceOverview = {
    avgTradeWin: round2(avgWin),
    avgTradeLoss: round2(avgLoss),
    weeklyBest: round2(weeklyPnLs.length ? Math.max(...weeklyPnLs) : 0),
    weeklyWorst: round2(weeklyPnLs.length ? Math.min(...weeklyPnLs) : 0),
    avgStreakWin: round2(streaks.avgWinStreak),
    avgStreakLoss: round2(streaks.avgLossStreak),
    bestTrade: round2(bestWin),
    worstTrade: round2(worstLoss),
    monthlyBest: round2(monthlyPnLs.length ? Math.max(...monthlyPnLs) : 0),
    monthlyWorst: round2(monthlyPnLs.length ? Math.min(...monthlyPnLs) : 0),
    maxStreakWin: streaks.maxWinStreak,
    maxStreakLoss: streaks.maxLossStreak,
  };

  // Long / short stats
  const winTrades = ordered.filter((t) => t.netPnl > 0.01);
  const lossTrades = ordered.filter((t) => t.netPnl < -0.01);
  const avgDuration = (arr: AnalyticsTrade[]) => {
    if (!arr.length) return "—";
    const validTrades = arr.filter((t) => {
      const open = t.openTime;
      const close = t.closeTime;
      return open > 0 && close > open;
    });
    if (!validTrades.length) return "—";
    const totalMs = validTrades.reduce((s, t) => {
      const open = t.openTime;
      const close = t.closeTime;
      return s + (close - open);
    }, 0);
    return fmtDuration(totalMs / validTrades.length);
  };
  const winPnlSeq = winTrades.map(t => t.netPnl);
  const lossPnlSeq = lossTrades.map((t) => -t.netPnl);
  const longShortStats = {
    totalTrades,
    win: {
      totalWinners: winTrades.length,
      bestWin: round2(Math.max(...winPnlSeq, 0)),
      avgWin: round2(avgOf(winPnlSeq)),
      avgWinDuration: avgDuration(winTrades),
      avgWinStreak: round2(streaks.avgWinStreak),
      maxWinStreak: streaks.maxWinStreak,
    },
    loss: {
      totalLosers: lossTrades.length,
      worstLoss: round2(-Math.max(...lossPnlSeq, 0)),
      avgLoss: round2(-avgOf(lossPnlSeq)),
      avgLossDuration: avgDuration(lossTrades),
      avgLossStreak: round2(streaks.avgLossStreak),
      maxLossStreak: streaks.maxLossStreak,
    },
  };

  // Recent trades (last 15 with volume, duration, and R-multiple)
  const computeTradeR = (t: AnalyticsTrade, pnl: number): number | null => {
    if (t.sl && t.sl > 0 && Math.abs(t.openPrice - t.sl) > 1e-9) {
      const slDist = Math.abs(t.openPrice - t.sl);
      const move = t.type === "BUY" ? t.closePrice - t.openPrice : t.openPrice - t.closePrice;
      return round2(move / slDist);
    }
    if (Math.abs(avgLoss) > 0.01) {
      return round2(pnl / Math.abs(avgLoss));
    }
    return null;
  };

  const recentTrades: RecentTradeItem[] = ordered
    .slice(-15)
    .reverse()
    .map((h) => {
      const ts = h.closeTime;
      const d = new Date(ts);
      const dd = String(d.getUTCDate()).padStart(2, "0");
      const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
      const yy = String(d.getUTCFullYear()).slice(-2);
      const openMs = h.openTime;
      const dur = openMs > 0 && ts > openMs ? fmtDuration(ts - openMs) : "—";
      const pnl = round2(h.netPnl);
      return {
        id: h.ticket,
        closeDate: `${dd}/${mm}/${yy}`,
        symbol: h.symbol,
        pnl,
        type: h.type,
        volume: round2(Number(h.volume) || 0),
        duration: dur,
        rMultiple: computeTradeR(h, pnl),
      };
    });

  // Radars: trade counts per group
  const weekdayRadarData = WEEKDAYS.map((day) => {
    const a = weekdayAgg.get(day)!;
    const profitPercent = round2((a.pnl / baseBalance) * 100);
    return {
      label: day,
      value: profitPercent,
      profitPercent,
      pnl: round2(a.pnl),
      trades: a.trades,
      winRate: a.trades > 0 ? round2((a.wins / a.trades) * 100) : 0,
    };
  });
  const activeWeekdays = [...weekdayAgg.entries()]
    .filter(([, a]) => a.trades > 0)
    .sort((a, b) => b[1].pnl - a[1].pnl);
  const weekdayBest = activeWeekdays.length > 0 ? activeWeekdays[0] : null;
  const weekdayWorst =
    activeWeekdays.length > 1 && activeWeekdays[activeWeekdays.length - 1][1].pnl < activeWeekdays[0][1].pnl
      ? activeWeekdays[activeWeekdays.length - 1]
      : null;

  const sessionRadarData = (Object.keys(SESSION_META) as SessionKey[]).map((k) => {
    const a = sessionAgg.get(k)!;
    const profitPercent = round2((a.pnl / baseBalance) * 100);
    return {
      label: SESSION_META[k].name,
      value: profitPercent,
      profitPercent,
      pnl: round2(a.pnl),
      trades: a.trades,
      winRate: a.trades > 0 ? round2((a.wins / a.trades) * 100) : 0,
    };
  });
  const activeSessions = (Object.keys(SESSION_META) as SessionKey[])
    .map((k) => ({
      key: k,
      ...SESSION_META[k],
      pnl: sessionAgg.get(k)!.pnl,
      trades: sessionAgg.get(k)!.trades,
    }))
    .filter((s) => s.trades > 0)
    .sort((a, b) => b.pnl - a.pnl);
  const sessionBest = activeSessions.length > 0 ? activeSessions[0] : null;
  const sessionWorst =
    activeSessions.length > 1 && activeSessions[activeSessions.length - 1].pnl < activeSessions[0].pnl
      ? activeSessions[activeSessions.length - 1]
      : null;

  const normalizeSymbol = (s: string) => {
    return s.replace(/[._]([a-zA-Z0-9]+)$/, "").toUpperCase();
  };

  const pairAgg = new Map<string, { pnl: number; trades: number; wins: number }>();
  for (const trade of ordered) {
    const pnl = trade.netPnl;
    const agg = pairAgg.get(trade.symbol) ?? { pnl: 0, trades: 0, wins: 0 };
    agg.pnl += pnl;
    agg.trades++;
    if (pnl > 0.01) agg.wins++;
    pairAgg.set(trade.symbol, agg);
  }

  const actualPairs = [...pairAgg.entries()].map(([symbol, a]) => ({
    label: symbol,
    pnl: a.pnl,
    trades: a.trades,
    winRate: a.trades > 0 ? round2((a.wins / a.trades) * 100) : 0,
    profitPercent: round2((a.pnl / baseBalance) * 100),
  }));

  const sortedActualPairs = [...actualPairs].sort(
    (a, b) => b.trades - a.trades || Math.abs(b.pnl) - Math.abs(a.pnl)
  );

  const topPairs = sortedActualPairs.slice(0, 5);
  const usedBaseSymbols = new Set(topPairs.map((p) => normalizeSymbol(p.label)));

  const finalPairsList = [...topPairs];
  for (const defSymbol of basePairs) {
    if (finalPairsList.length >= 5) break;
    const baseDef = normalizeSymbol(defSymbol);
    if (!usedBaseSymbols.has(baseDef)) {
      usedBaseSymbols.add(baseDef);
      finalPairsList.push({
        label: defSymbol,
        pnl: 0,
        trades: 0,
        winRate: 0,
        profitPercent: 0,
      });
    }
  }

  const pairsRadarData = finalPairsList.map((p) => ({
    label: p.label,
    value: p.profitPercent,
    profitPercent: p.profitPercent,
    pnl: round2(p.pnl),
    trades: p.trades,
    winRate: p.winRate,
  }));

  const activePairs = actualPairs.filter((p) => p.trades > 0).sort((a, b) => b.pnl - a.pnl);
  const pairsBestItem = activePairs.length > 0 ? activePairs[0] : null;
  const pairsWorstItem =
    activePairs.length > 1 && activePairs[activePairs.length - 1].pnl < activePairs[0].pnl
      ? activePairs[activePairs.length - 1]
      : (activePairs.length === 1 && activePairs[0].pnl < 0 ? activePairs[0] : null);

  const leadPair = activePairs.length > 0 ? [...activePairs].sort((a, b) => b.trades - a.trades)[0] : null;
  const leadSymbol = leadPair ? leadPair.label : (pairsBestItem ? pairsBestItem.label : "EURUSD");
  const leadPercent = totalTrades > 0 && leadPair ? round2((leadPair.trades / totalTrades) * 100) : 0;

  const profitableWeekdaysCount = [...weekdayAgg.values()].filter((a) => a.pnl > 0.01).length;
  const londonTrades = sessionAgg.get("london")?.trades ?? 0;
  const nyTrades = sessionAgg.get("newYork")?.trades ?? 0;
  const overlapPercent = totalTrades > 0 ? round2(((londonTrades + nyTrades) / totalTrades) * 100) : 30;

  const radars = {
    weekday: {
      subtitle: `${profitableWeekdaysCount}/7 profitable days`,
      data: weekdayRadarData,
      best: weekdayBest ? `${weekdayBest[0]} ${weekdayBest[1].pnl >= 0 ? "+" : ""}${round2((weekdayBest[1].pnl / baseBalance) * 100)}%` : "None",
      bestPnl: weekdayBest ? weekdayBest[1].pnl : undefined,
      bestTrades: weekdayBest ? weekdayBest[1].trades : 0,
      bestDay: weekdayBest ? weekdayBest[0] : undefined,
      bestPercent: weekdayBest ? round2((weekdayBest[1].pnl / baseBalance) * 100) : 0,
      worst: weekdayWorst ? `${weekdayWorst[0]} ${round2((weekdayWorst[1].pnl / baseBalance) * 100)}%` : "None",
      worstPnl: weekdayWorst ? weekdayWorst[1].pnl : undefined,
      worstTrades: weekdayWorst ? weekdayWorst[1].trades : 0,
      worstDay: weekdayWorst ? weekdayWorst[0] : undefined,
      worstPercent: weekdayWorst ? round2((weekdayWorst[1].pnl / baseBalance) * 100) : 0,
    },
    session: {
      subtitle: `${overlapPercent}% London/NY overlap`,
      overlapPercent,
      data: sessionRadarData,
      best: sessionBest ? `${sessionBest.name} ${sessionBest.pnl >= 0 ? "+" : ""}${round2((sessionBest.pnl / baseBalance) * 100)}%` : "None",
      bestPnl: sessionBest ? sessionBest.pnl : undefined,
      bestSession: sessionBest ? sessionBest.name : undefined,
      bestPercent: sessionBest ? round2((sessionBest.pnl / baseBalance) * 100) : 0,
      bestTrades: sessionBest ? sessionBest.trades : 0,
      worst: sessionWorst ? `${sessionWorst.name} ${round2((sessionWorst.pnl / baseBalance) * 100)}%` : "None",
      worstPnl: sessionWorst ? sessionWorst.pnl : undefined,
      worstSession: sessionWorst ? sessionWorst.name : undefined,
      worstPercent: sessionWorst ? round2((sessionWorst.pnl / baseBalance) * 100) : 0,
      worstTrades: sessionWorst ? sessionWorst.trades : 0,
    },
    pairs: {
      subtitle: `${leadSymbol} leads with ${leadPercent}%`,
      leadSymbol,
      leadPercent,
      data: pairsRadarData,
      best: pairsBestItem ? `${pairsBestItem.label} ${pairsBestItem.pnl >= 0 ? "+" : ""}${pairsBestItem.profitPercent}%` : "None",
      bestPnl: pairsBestItem ? pairsBestItem.pnl : undefined,
      bestPair: pairsBestItem ? pairsBestItem.label : undefined,
      bestPercent: pairsBestItem ? pairsBestItem.profitPercent : 0,
      bestTrades: pairsBestItem ? pairsBestItem.trades : 0,
      worst: pairsWorstItem ? `${pairsWorstItem.label} ${pairsWorstItem.pnl >= 0 ? "+" : ""}${pairsWorstItem.profitPercent}%` : "None",
      worstPnl: pairsWorstItem ? pairsWorstItem.pnl : undefined,
      worstPair: pairsWorstItem ? pairsWorstItem.label : undefined,
      worstPercent: pairsWorstItem ? pairsWorstItem.profitPercent : 0,
      worstTrades: pairsWorstItem ? pairsWorstItem.trades : 0,
    },
  };

  const sparklineData = cumulativePoints.map((p, i) => ({
    date: dayShort(ordered[i].closeTime),
    value: p.cumulativePnl,
  }));

  const calcNetPnLPercent = round2((netPnL / baseBalance) * 100);

  // Weekly win rate delta
  const latestCloseTs = ordered[ordered.length - 1].closeTime;
  const wrOfTrades = (arr: AnalyticsTrade[]) =>
    arr.length > 0 ? (arr.filter((t) => t.netPnl > 0.01).length / arr.length) * 100 : 0;
  const recent7d = ordered.filter((t) => t.closeTime > latestCloseTs - 7 * MS_PER_DAY);
  const prev7d = ordered.filter((t) => {
    const ts = t.closeTime;
    return ts > latestCloseTs - 14 * MS_PER_DAY && ts <= latestCloseTs - 7 * MS_PER_DAY;
  });
  let winRateChangePercent = 0;
  if (recent7d.length >= 1 && prev7d.length >= 1) {
    winRateChangePercent = round2(wrOfTrades(recent7d) - wrOfTrades(prev7d));
  } else if (ordered.length >= 6) {
    const mid = Math.floor(ordered.length / 2);
    winRateChangePercent = round2(wrOfTrades(ordered.slice(mid)) - wrOfTrades(ordered.slice(0, mid)));
  }

  // 24h hourly edge (UTC+7)
  const hourlyBuckets = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: `${String(hour).padStart(2, "0")}:00`,
    trades: 0,
    wins: 0,
    losses: 0,
    netPnl: 0,
  }));
  ordered.forEach((t, i) => {
    const hUtc7 = (new Date(t.closeTime).getUTCHours() + 7) % 24;
    const b = hourlyBuckets[hUtc7]!;
    const p = pnlSeq[i];
    b.trades++;
    b.netPnl += p;
    if (p > 0.01) b.wins++;
    else if (p < -0.01) b.losses++;
  });
  const hourlyEdge: HourlyEdgePoint[] = hourlyBuckets.map((b) => ({
    hour: b.hour,
    label: b.label,
    trades: b.trades,
    wins: b.wins,
    losses: b.losses,
    netPnl: round2(b.netPnl),
    winRate: b.trades > 0 ? round2((b.wins / b.trades) * 100) : 0,
    expectancy: b.trades > 0 ? round2(b.netPnl / b.trades) : 0,
  }));

  const rDistribution = calculateRDistribution(ordered, avgLoss);
  const durationBuckets = durationBucketsFor(ordered);
  // Long vs short side comparison
  const buildSideStats = (sideTrades: AnalyticsTrade[]): DirectionSideStats => {
    const count = sideTrades.length;
    if (count === 0) {
      return {
        trades: 0,
        sharePct: 0,
        wins: 0,
        losses: 0,
        winRate: 0,
        netPnl: 0,
        profitFactor: 0,
        avgRR: 0,
        expectancy: 0,
        avgDuration: "—",
        bestTrade: 0,
        worstTrade: 0,
      };
    }
    let sNet = 0;
    let sGp = 0;
    let sGl = 0;
    let sWins = 0;
    let sLosses = 0;
    let sBest = -Infinity;
    let sWorst = Infinity;
    for (const st of sideTrades) {
      const p = st.netPnl;
      sNet += p;
      if (p > sBest) sBest = p;
      if (p < sWorst) sWorst = p;
      if (p > 0.01) {
        sWins++;
        sGp += p;
      } else if (p < -0.01) {
        sLosses++;
        sGl += Math.abs(p);
      }
    }
    const sAvgWin = sWins > 0 ? sGp / sWins : 0;
    const sAvgLoss = sLosses > 0 ? sGl / sLosses : 0;
    return {
      trades: count,
      sharePct: totalTrades > 0 ? round2((count / totalTrades) * 100) : 0,
      wins: sWins,
      losses: sLosses,
      winRate: round2((sWins / count) * 100),
      netPnl: round2(sNet),
      profitFactor: sGl > 0 ? round2(sGp / sGl) : sGp > 0 ? 99 : 0,
      avgRR: sAvgLoss > 0 ? round2(sAvgWin / sAvgLoss) : sWins > 0 ? 99 : 0,
      expectancy: round2(sNet / count),
      avgDuration: avgDuration(sideTrades),
      bestTrade: round2(sBest === -Infinity ? 0 : sBest),
      worstTrade: round2(sWorst === Infinity ? 0 : sWorst),
    };
  };
  const directionComparison = {
    long: buildSideStats(ordered.filter((t) => t.type === "BUY")),
    short: buildSideStats(ordered.filter((t) => t.type === "SELL")),
  };

  // Quant edge metrics (DD, Sharpe, Sortino, SQN, Kelly, Z-Score, Pace)
  const { maxDdUsd, currentDrawdownUsd, longestRecoveryTrades } = drawdownStats(cumulativePoints, currentPnl);
  const dailyPnls = dayBuckets.map((d) => d.pnl);
  const clampMetric = (v: number) => round2(Math.max(-9.99, Math.min(9.99, v)));
  let sharpe = 0;
  let sortino = 0;
  if (dailyPnls.length >= 2) {
    const meanD = sum(dailyPnls) / dailyPnls.length;
    const varD = dailyPnls.reduce((acc, v) => acc + Math.pow(v - meanD, 2), 0) / (dailyPnls.length - 1);
    const stdD = Math.sqrt(varD);
    if (stdD > 0.01) sharpe = clampMetric((meanD / stdD) * Math.sqrt(252));
    const downSquares = dailyPnls.filter((v) => v < 0).map((v) => v * v);
    const downDev = downSquares.length > 0 ? Math.sqrt(sum(downSquares) / dailyPnls.length) : 0;
    if (downDev > 0.01) sortino = clampMetric((meanD / downDev) * Math.sqrt(252));
    else if (meanD > 0) sortino = 9.99;
  }
  let sqn = 0;
  if (pnlSeq.length >= 2) {
    const meanT = netPnL / pnlSeq.length;
    const varT = pnlSeq.reduce((acc, v) => acc + Math.pow(v - meanT, 2), 0) / (pnlSeq.length - 1);
    const stdT = Math.sqrt(varT);
    if (stdT > 0.01) sqn = clampMetric((Math.sqrt(Math.min(pnlSeq.length, 100)) * meanT) / stdT);
  }
  const wrFrac = totalTrades > 0 ? winsCount / totalTrades : 0;
  const kellyRaw = avgRealizedRR > 0 ? wrFrac - (1 - wrFrac) / avgRealizedRR : 0;
  const halfKellyPct = round2(Math.max(0, Math.min(25, (kellyRaw / 2) * 100)));

  // Wald-Wolfowitz runs Z-score over binary W/L sequence
  const wlSeq = pnlSeq.filter((p) => Math.abs(p) > 0.01).map((p) => (p > 0 ? 1 : 0));
  let zScore = 0;
  if (wlSeq.length >= 4) {
    const nW = wlSeq.filter((v) => v === 1).length;
    const nL = wlSeq.length - nW;
    if (nW > 0 && nL > 0) {
      let runs = 1;
      for (let i = 1; i < wlSeq.length; i++) {
        if (wlSeq[i] !== wlSeq[i - 1]) runs++;
      }
      const nTot = wlSeq.length;
      const twoNL = 2 * nW * nL;
      const expRuns = twoNL / nTot + 1;
      const varRuns = (twoNL * (twoNL - nTot)) / (nTot * nTot * (nTot - 1));
      if (varRuns > 0) zScore = round2((runs - expRuns) / Math.sqrt(varRuns));
    }
  }

  let currentStreakType: "win" | "loss" | "flat" = "flat";
  let currentStreakCount = 0;
  for (let i = pnlSeq.length - 1; i >= 0; i--) {
    const p = pnlSeq[i];
    if (Math.abs(p) <= 0.01) {
      if (currentStreakCount === 0) continue;
      break;
    }
    const t: "win" | "loss" = p > 0 ? "win" : "loss";
    if (currentStreakType === "flat") {
      currentStreakType = t;
      currentStreakCount = 1;
    } else if (currentStreakType === t) {
      currentStreakCount++;
    } else {
      break;
    }
  }

  const todayKey = dayKey(nowMs);
  const tradesToday = ordered.filter((t) => dayKey(t.closeTime) === todayKey).length;
  const recentForm = pnlSeq.slice(-10).map((p) => (p > 0.01 ? "W" : p < -0.01 ? "L" : "BE")) as Array<
    "W" | "L" | "BE"
  >;
  const quantMetrics: QuantEdgeMetrics = {
    maxDrawdownUsd: round2(maxDdUsd),
    maxDrawdownPct: round2((maxDdUsd / baseBalance) * 100),
    currentDrawdownUsd,
    currentDrawdownPct: round2((currentDrawdownUsd / baseBalance) * 100),
    longestRecoveryTrades,
    sharpe,
    sortino,
    sqn,
    halfKellyPct,
    zScore,
    consistencyBestDayPct: netPnL > 0 && bestDayVal > 0 ? round2((bestDayVal / netPnL) * 100) : 0,
    tradesToday,
    avgTradesPerDay: daysCount > 0 ? round2(totalTrades / daysCount) : 0,
    currentStreakType,
    currentStreakCount,
    recentForm,
  };

  const symbolDeepDive = symbolPerformance(ordered, leadSymbol, leadPercent, activePairs.length,
    grossProfit, totalCommissions, totalSwap);

  return {
    netPnL: round2(netPnL),
    netPnLChangePercent: calcNetPnLPercent,
    sparklineData: sparklineData.length > 0 ? sparklineData : [{ date: "Day 1", value: 0 }],
    avgRealizedRR: round2(avgRealizedRR),
    targetRR: 2.0,
    winRatePercent: round2(winRatePercent),
    winRateChangePercent,
    winsCount,
    lossesCount,
    beCount,
    profitFactor: round2(profitFactor),
    weeklyDistribution,
    sessions,
    cumulativePnl: {
      points: cumulativePoints,
      current: round2(currentPnl),
      period: round2(netPnL),
      peak: round2(peakPnl),
      trough: round2(troughPnl),
      bestDayDate: dailyPoints[bestDayIdx]?.date,
      worstDayDate: dailyPoints[worstDayIdx]?.date,
    },
    pnlStats,
    tradingActivity,
    streaksAndPatterns: {
      maxWinStreak: streaks.maxWinStreak,
      maxLossStreak: streaks.maxLossStreak,
      maxWinningDays: dayStreaks.maxWinningDays,
      maxLosingDays: dayStreaks.maxLosingDays,
    },
    costsAndFees: {
      totalCommissions: round2(totalCommissions + openCommission),
      totalSwap: round2(totalSwap + openSwap),
    },
    dailyPnl: {
      points: dailyPoints,
      bestDayDate: dailyPoints[bestDayIdx]?.date,
      worstDayDate: dailyPoints[worstDayIdx]?.date,
      daysCount,
    },
    performanceOverview,
    longShortStats,
    recentTrades,
    radars,
    hourlyEdge,
    rDistribution,
    durationBuckets,
    directionComparison,
    quantMetrics,
    symbolDeepDive,
  };
}
