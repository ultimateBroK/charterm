import type { Mt5AccountSummary } from "./types";
import { callRustJsonFree, getChartermCore } from "@/lib/forex/native-core";
import type {
  TradingOverviewData,
  CumulativePnlPoint,
  DailyPnlPoint,
  SessionPerformance,
  WeekdayDistribution,
  HourlyEdgePoint,
  RDistributionBucket,
  DurationBucketStat,
  DirectionSideStats,
  QuantEdgeMetrics,
  SymbolDeepDive,
} from "./analytics-types";
import {
  type Mt5HistoryTradeWithAliases, type Mt5PositionWithAliases,
  DEFAULT_BASE_PAIRS, commissionOf, overviewBalance, parseTradeTimeMs, round2, swapOf,
} from "./overview-input";

const OVERVIEW_TRADE_STRIDE = 14;

interface RustOverviewRaw {
  error?: string;
  netPnl: number;
  netPnlChangePercent: number;
  avgRealizedRr: number;
  winRatePercent: number;
  winRateChangePercent: number;
  winsCount: number;
  lossesCount: number;
  beCount: number;
  profitFactor: number;
  currentPnl: number;
  peakPnl: number;
  troughPnl: number;
  bestDayDate?: string;
  worstDayDate?: string;
  daysCount: number;
  totalCommissions: number;
  totalSwap: number;
  totalVolume: number;
  avgWin: number;
  avgLoss: number;
  avgWinningDay: number;
  avgLosingDay: number;
  weeklyBest: number;
  weeklyWorst: number;
  monthlyBest: number;
  monthlyWorst: number;
  bestTrade: number;
  worstTrade: number;
  maxWinStreak: number;
  maxLossStreak: number;
  avgWinStreak: number;
  avgLossStreak: number;
  maxWinningDays: number;
  maxLosingDays: number;
  avgWinDuration: string;
  avgLossDuration: string;
  profitableWeekdaysCount: number;
  overlapPercent: number;
  cumulativePoints: CumulativePnlPoint[];
  dailyPoints: DailyPnlPoint[];
  sparklineDates: string[];
  weeklyDistribution: WeekdayDistribution[];
  sessions: SessionPerformance[];
  recentTrades: Array<{
    id: number;
    closeDate: string;
    symIdx: number;
    pnl: number;
    type: "BUY" | "SELL";
    volume: number;
    duration: string;
    rMultiple: number | null;
  }>;
  hourlyEdge: HourlyEdgePoint[];
  estimatedFromAvgLoss: boolean;
  rBuckets: RDistributionBucket[];
  above2rCount: number;
  belowMinus1rCount: number;
  durationBuckets: DurationBucketStat[];
  longSide: DirectionSideStats;
  shortSide: DirectionSideStats;
  quantMetrics: QuantEdgeMetrics;
  pairStats: Array<{
    symIdx: number;
    pnl: number;
    trades: number;
    wins: number;
    winRate: number;
    profitPercent: number;
  }>;
  leadSymIdx?: number;
  diveLongCount: number;
  diveShortCount: number;
  diveLongPnl: number;
  diveShortPnl: number;
  feeDragPct: number;
  lotBuckets: SymbolDeepDive["lotBuckets"];
  exitMix: SymbolDeepDive["exitMix"];
}

export function tryNativeTradingOverview(
  trades: Mt5HistoryTradeWithAliases[],
  positions: Mt5PositionWithAliases[],
  account: Mt5AccountSummary,
  serverOffsetHours: number,
): TradingOverviewData | null {
  if (typeof process !== "undefined" && process.env?.CHARTERM_FORCE_TS === "1") {
    return null;
  }
  const core = getChartermCore();
  if (!core?.symbols.charterm_trade_overview_binary) {
    return null;
  }

  const closed = trades.filter((t) => t.closeTime);
  if (closed.length === 0) {
    return null;
  }

  const symbolMap = new Map<string, number>();
  const symbolNames: string[] = [];
  const packed = new Float64Array(closed.length * OVERVIEW_TRADE_STRIDE);

  for (let i = 0; i < closed.length; i++) {
    const t = closed[i]!;
    let symIdx = symbolMap.get(t.symbol);
    if (symIdx === undefined) {
      symIdx = symbolNames.length;
      symbolMap.set(t.symbol, symIdx);
      symbolNames.push(t.symbol);
    }
    const base = i * OVERVIEW_TRADE_STRIDE;
    packed[base] = t.ticket;
    packed[base + 1] = parseTradeTimeMs(t.openTime, serverOffsetHours);
    packed[base + 2] = parseTradeTimeMs(t.closeTime, serverOffsetHours);
    packed[base + 3] = t.profit || 0;
    packed[base + 4] = swapOf(t);
    packed[base + 5] = commissionOf(t);
    packed[base + 6] = Number(t.volume) || 0;
    packed[base + 7] = t.openPrice || 0;
    packed[base + 8] = t.closePrice || 0;
    packed[base + 9] = t.sl || 0;
    packed[base + 10] = t.tp || 0;
    packed[base + 11] = t.type === "BUY" ? 1 : 0;
    packed[base + 12] = symIdx;
    packed[base + 13] = i;
  }

  const baseBalance = overviewBalance(account);
  const openPosCommission = (positions || []).reduce(
    (acc, p) => acc + commissionOf(p),
    0,
  );
  const openPosSwap = (positions || []).reduce(
    (acc, p) => acc + swapOf(p),
    0,
  );

  let raw: RustOverviewRaw;
  try {
    raw = callRustJsonFree<RustOverviewRaw>(
      core.ffi,
      core.symbols.charterm_free_string,
      () =>
        core.symbols.charterm_trade_overview_binary(
          core.ffi.ptr(packed),
          BigInt(closed.length),
          baseBalance,
          serverOffsetHours,
          Date.now(),
          openPosCommission,
          openPosSwap,
        ),
    );
  } catch (err) {
    console.warn("[OverviewAnalytics] Native Rust fallback:", err);
    return null;
  }

  const totalTrades = closed.length;
  const daysCount = raw.daysCount;
  const netPnL = raw.netPnl;

  const weekdayRadarData = raw.weeklyDistribution.map((w) => {
    const wPnl = w.pnl ?? 0;
    const profitPercent = round2((wPnl / baseBalance) * 100);
    return {
      label: w.day,
      value: profitPercent,
      profitPercent,
      pnl: wPnl,
      trades: w.trades,
      winRate: w.winRate,
    };
  });
  const activeWeekdays = raw.weeklyDistribution
    .filter((w) => (w.trades ?? 0) > 0)
    .sort((a, b) => (b.pnl ?? 0) - (a.pnl ?? 0));
  const weekdayBest = activeWeekdays.length > 0 ? activeWeekdays[0]! : null;
  const weekdayWorst =
    activeWeekdays.length > 1 &&
    (activeWeekdays[activeWeekdays.length - 1]!.pnl ?? 0) < (activeWeekdays[0]!.pnl ?? 0)
      ? activeWeekdays[activeWeekdays.length - 1]!
      : null;

  const [londonSess, newYorkSess, asiaSess, outsideSess] = raw.sessions as [
    SessionPerformance,
    SessionPerformance,
    SessionPerformance,
    SessionPerformance,
  ];
  const sessionRadarData = raw.sessions.map((s) => ({
    label: s.name,
    value: s.profitPercent,
    profitPercent: s.profitPercent,
    pnl: s.netPnl ?? 0,
    trades: s.trades,
    winRate: round2(s.winRate),
  }));
  const activeSessions = raw.sessions
    .filter((s) => s.trades > 0)
    .sort((a, b) => (b.netPnl ?? 0) - (a.netPnl ?? 0));
  const sessionBest = activeSessions.length > 0 ? activeSessions[0]! : null;
  const sessionWorst =
    activeSessions.length > 1 &&
    (activeSessions[activeSessions.length - 1]!.netPnl ?? 0) < (activeSessions[0]!.netPnl ?? 0)
      ? activeSessions[activeSessions.length - 1]!
      : null;

  const normalizeSym = (s: string) => s.replace(/[._]([a-zA-Z0-9]+)$/, "").toUpperCase();
  const actualPairs = raw.pairStats.map((p) => ({
    label: symbolNames[p.symIdx] ?? "UNKNOWN",
    pnl: p.pnl,
    trades: p.trades,
    winRate: p.winRate,
    profitPercent: p.profitPercent,
  }));
  const sortedActualPairs = [...actualPairs].sort(
    (a, b) => b.trades - a.trades || Math.abs(b.pnl) - Math.abs(a.pnl),
  );
  const finalPairs = sortedActualPairs.slice(0, 5);
  const usedBase = new Set(finalPairs.map((p) => normalizeSym(p.label)));
  for (const defSym of DEFAULT_BASE_PAIRS) {
    if (finalPairs.length >= 5) break;
    const baseDef = normalizeSym(defSym);
    if (!usedBase.has(baseDef)) {
      usedBase.add(baseDef);
      finalPairs.push({ label: defSym, pnl: 0, trades: 0, winRate: 0, profitPercent: 0 });
    }
  }
  const pairsRadarData = finalPairs.map((p) => ({
    label: p.label,
    value: p.profitPercent,
    profitPercent: p.profitPercent,
    pnl: round2(p.pnl),
    trades: p.trades,
    winRate: p.winRate,
  }));
  const activePairs = actualPairs.filter((p) => p.trades > 0).sort((a, b) => b.pnl - a.pnl);
  const pairsBestItem = activePairs.length > 0 ? activePairs[0]! : null;
  const pairsWorstItem =
    activePairs.length > 1 && activePairs[activePairs.length - 1]!.pnl < activePairs[0]!.pnl
      ? activePairs[activePairs.length - 1]!
      : activePairs.length === 1 && activePairs[0]!.pnl < 0
      ? activePairs[0]!
      : null;
  const leadSymbol =
    raw.leadSymIdx !== undefined && raw.leadSymIdx !== null
      ? (symbolNames[raw.leadSymIdx] ?? "EURUSD")
      : pairsBestItem?.label ?? "EURUSD";
  const leadPairStat = actualPairs.find((p) => p.label === leadSymbol);
  const leadPercent =
    totalTrades > 0 && leadPairStat ? round2((leadPairStat.trades / totalTrades) * 100) : 0;

  return {
    netPnL: netPnL,
    netPnLChangePercent: raw.netPnlChangePercent,
    sparklineData:
      raw.cumulativePoints.length > 0
        ? raw.cumulativePoints.map((p, i) => ({
            date: raw.sparklineDates[i] ?? p.fullDate,
            value: p.cumulativePnl,
          }))
        : [{ date: "Day 1", value: 0 }],
    avgRealizedRR: raw.avgRealizedRr,
    targetRR: 2.0,
    winRatePercent: raw.winRatePercent,
    winRateChangePercent: raw.winRateChangePercent,
    winsCount: raw.winsCount,
    lossesCount: raw.lossesCount,
    beCount: raw.beCount,
    profitFactor: raw.profitFactor,
    weeklyDistribution: raw.weeklyDistribution,
    sessions: {
      london: londonSess,
      newYork: newYorkSess,
      asia: asiaSess,
      outside: outsideSess,
    },
    cumulativePnl: {
      points: raw.cumulativePoints,
      current: raw.currentPnl,
      period: netPnL,
      peak: raw.peakPnl,
      trough: raw.troughPnl,
      bestDayDate: raw.bestDayDate,
      worstDayDate: raw.worstDayDate,
    },
    pnlStats: {
      avgDailyPnL: round2(daysCount > 0 ? netPnL / daysCount : 0),
      avgTradePnL: round2(totalTrades > 0 ? netPnL / totalTrades : 0),
      avgWinningTrade: raw.avgWin,
      avgLosingTrade: raw.avgLoss,
      avgWinningDay: raw.avgWinningDay,
      avgLosingDay: raw.avgLosingDay,
    },
    tradingActivity: {
      totalTrades,
      winningTrades: raw.winsCount,
      losingTrades: raw.lossesCount,
      openTrades: positions?.length ?? 0,
      tradingDays: daysCount,
      avgDailyVolume: round2(daysCount > 0 ? raw.totalVolume / daysCount : 0),
    },
    streaksAndPatterns: {
      maxWinStreak: raw.maxWinStreak,
      maxLossStreak: raw.maxLossStreak,
      maxWinningDays: raw.maxWinningDays,
      maxLosingDays: raw.maxLosingDays,
    },
    costsAndFees: {
      totalCommissions: raw.totalCommissions,
      totalSwap: raw.totalSwap,
    },
    dailyPnl: {
      points: raw.dailyPoints,
      bestDayDate: raw.bestDayDate,
      worstDayDate: raw.worstDayDate,
      daysCount,
    },
    performanceOverview: {
      avgTradeWin: raw.avgWin,
      avgTradeLoss: raw.avgLoss,
      weeklyBest: raw.weeklyBest,
      weeklyWorst: raw.weeklyWorst,
      avgStreakWin: raw.avgWinStreak,
      avgStreakLoss: raw.avgLossStreak,
      bestTrade: raw.bestTrade,
      worstTrade: raw.worstTrade,
      monthlyBest: raw.monthlyBest,
      monthlyWorst: raw.monthlyWorst,
      maxStreakWin: raw.maxWinStreak,
      maxStreakLoss: raw.maxLossStreak,
    },
    longShortStats: {
      totalTrades,
      win: {
        totalWinners: raw.winsCount,
        bestWin: raw.bestTrade,
        avgWin: raw.avgWin,
        avgWinDuration: raw.avgWinDuration,
        avgWinStreak: raw.avgWinStreak,
        maxWinStreak: raw.maxWinStreak,
      },
      loss: {
        totalLosers: raw.lossesCount,
        worstLoss: raw.worstTrade,
        avgLoss: raw.avgLoss,
        avgLossDuration: raw.avgLossDuration,
        avgLossStreak: raw.avgLossStreak,
        maxLossStreak: raw.maxLossStreak,
      },
    },
    recentTrades: raw.recentTrades.map((r) => ({
      id: r.id,
      closeDate: r.closeDate,
      symbol: symbolNames[r.symIdx] ?? "UNKNOWN",
      pnl: r.pnl,
      type: r.type,
      volume: r.volume,
      duration: r.duration,
      rMultiple: r.rMultiple,
    })),
    radars: {
      weekday: {
        subtitle: `${raw.profitableWeekdaysCount}/7 profitable days`,
        data: weekdayRadarData,
        best: weekdayBest ? `${weekdayBest.day} ${(weekdayBest.pnl ?? 0) >= 0 ? "+" : ""}${round2(((weekdayBest.pnl ?? 0) / baseBalance) * 100)}%` : "None",
        bestPnl: weekdayBest?.pnl,
        bestTrades: weekdayBest?.trades ?? 0,
        bestDay: weekdayBest?.day,
        bestPercent: weekdayBest ? round2(((weekdayBest.pnl ?? 0) / baseBalance) * 100) : 0,
        worst: weekdayWorst ? `${weekdayWorst.day} ${round2(((weekdayWorst.pnl ?? 0) / baseBalance) * 100)}%` : "None",
        worstPnl: weekdayWorst?.pnl,
        worstTrades: weekdayWorst?.trades ?? 0,
        worstDay: weekdayWorst?.day,
        worstPercent: weekdayWorst ? round2(((weekdayWorst.pnl ?? 0) / baseBalance) * 100) : 0,
      },
      session: {
        subtitle: `${raw.overlapPercent}% London/NY overlap`,
        overlapPercent: raw.overlapPercent,
        data: sessionRadarData,
        best: sessionBest ? `${sessionBest.name} ${(sessionBest.netPnl ?? 0) >= 0 ? "+" : ""}${round2(((sessionBest.netPnl ?? 0) / baseBalance) * 100)}%` : "None",
        bestPnl: sessionBest?.netPnl,
        bestSession: sessionBest?.name,
        bestPercent: sessionBest ? round2(((sessionBest.netPnl ?? 0) / baseBalance) * 100) : 0,
        bestTrades: sessionBest?.trades ?? 0,
        worst: sessionWorst ? `${sessionWorst.name} ${round2(((sessionWorst.netPnl ?? 0) / baseBalance) * 100)}%` : "None",
        worstPnl: sessionWorst?.netPnl,
        worstSession: sessionWorst?.name,
        worstPercent: sessionWorst ? round2(((sessionWorst.netPnl ?? 0) / baseBalance) * 100) : 0,
        worstTrades: sessionWorst?.trades ?? 0,
      },
      pairs: {
        subtitle: `${leadSymbol} leads with ${leadPercent}%`,
        leadSymbol,
        leadPercent,
        data: pairsRadarData,
        best: pairsBestItem ? `${pairsBestItem.label} ${pairsBestItem.pnl >= 0 ? "+" : ""}${pairsBestItem.profitPercent}%` : "None",
        bestPnl: pairsBestItem?.pnl,
        bestPair: pairsBestItem?.label,
        bestPercent: pairsBestItem?.profitPercent ?? 0,
        bestTrades: pairsBestItem?.trades ?? 0,
        worst: pairsWorstItem ? `${pairsWorstItem.label} ${pairsWorstItem.pnl >= 0 ? "+" : ""}${pairsWorstItem.profitPercent}%` : "None",
        worstPnl: pairsWorstItem?.pnl,
        worstPair: pairsWorstItem?.label,
        worstPercent: pairsWorstItem?.profitPercent ?? 0,
        worstTrades: pairsWorstItem?.trades ?? 0,
      },
    },
    hourlyEdge: raw.hourlyEdge,
    rDistribution: {
      estimatedFromAvgLoss: raw.estimatedFromAvgLoss,
      buckets: raw.rBuckets,
      above2RCount: raw.above2rCount,
      belowMinus1RCount: raw.belowMinus1rCount,
    },
    durationBuckets: raw.durationBuckets,
    directionComparison: {
      long: raw.longSide,
      short: raw.shortSide,
    },
    quantMetrics: raw.quantMetrics,
    symbolDeepDive: {
      activeSymbolsCount: activePairs.length,
      primarySymbol: leadSymbol,
      sharePct: leadPercent,
      longCount: raw.diveLongCount,
      shortCount: raw.diveShortCount,
      longPnl: raw.diveLongPnl,
      shortPnl: raw.diveShortPnl,
      feeDragPct: raw.feeDragPct,
      lotBuckets: raw.lotBuckets,
      exitMix: raw.exitMix,
    },
  };
}
