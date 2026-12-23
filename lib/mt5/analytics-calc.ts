import type { Mt5HistoryTrade, Mt5Position, Mt5AccountSummary } from "./types";
import { callRustJsonFree, getChartermCore } from "@/lib/forex/native-core";
import type {
  TradingOverviewData,
  CumulativePnlPoint,
  DailyPnlPoint,
  RecentTradeItem,
  SessionPerformance,
  WeekdayDistribution,
  HourlyEdgePoint,
  RDistributionBucket,
  DurationBucketStat,
  DirectionSideStats,
  QuantEdgeMetrics,
  SymbolDeepDive,
} from "./analytics-types";
import { DEFAULT_MOCK_OVERVIEW, EMPTY_OVERVIEW } from "./analytics-mock";

const round2 = (n: number) => parseFloat(n.toFixed(2));
const OVERVIEW_TRADE_STRIDE = 14;
const DEFAULT_BASE_PAIRS = [
  "XAUUSD",
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "AUDUSD",
  "USDCAD",
  "USDCHF",
  "NZDUSD",
  "EURGBP",
];

function fastParseMt5DateMs(dateStr: string | number | undefined, serverOffsetHours: number): number {
  if (typeof dateStr === "number") {
    return dateStr < 1e11 ? dateStr * 1000 : dateStr;
  }
  if (!dateStr) return 0;
  const trimmed = String(dateStr).trim();
  if (!trimmed) return 0;

  if (/^\d{9,13}$/.test(trimmed)) {
    const val = Number(trimmed);
    return val < 1e11 ? val * 1000 : val;
  }

  if (trimmed.endsWith("Z") || /[+-]\d{2}:?\d{2}$/.test(trimmed)) {
    const parsed = Date.parse(trimmed);
    if (!isNaN(parsed)) return parsed;
  }

  const match = trimmed.match(/^(\d{4})[./-](\d{2})[./-](\d{2})[\sT](\d{2}):(\d{2}):(\d{2})/);
  if (match) {
    const [, y, m, d, hh, mm, ss] = match;
    const utcMs = Date.UTC(+y, +m - 1, +d, +hh, +mm, +ss);
    return utcMs - serverOffsetHours * 3600 * 1000;
  }

  const parsed = Date.parse(trimmed);
  return isNaN(parsed) ? 0 : parsed;
}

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

type Mt5HistoryTradeWithAliases = Mt5HistoryTrade & { storage?: number; fee?: number };
type Mt5PositionWithAliases = Mt5Position & { storage?: number; fee?: number };

function tryNativeTradingOverview(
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
    packed[base + 1] = fastParseMt5DateMs(t.openTime, serverOffsetHours);
    packed[base + 2] = fastParseMt5DateMs(t.closeTime, serverOffsetHours);
    packed[base + 3] = t.profit || 0;
    packed[base + 4] = Number(t.swap) || Number(t.storage) || 0;
    packed[base + 5] = Number(t.commission) || Number(t.fee) || 0;
    packed[base + 6] = Number(t.volume) || 0;
    packed[base + 7] = t.openPrice || 0;
    packed[base + 8] = t.closePrice || 0;
    packed[base + 9] = t.sl || 0;
    packed[base + 10] = t.tp || 0;
    packed[base + 11] = t.type === "BUY" ? 1 : 0;
    packed[base + 12] = symIdx;
    packed[base + 13] = i;
  }

  const rawBase = Math.abs(account.initialBalance || account.balance || 100000);
  const baseBalance = Number.isFinite(rawBase) && rawBase > 0 ? rawBase : 100000;
  const openPosCommission = (positions || []).reduce(
    (acc, p) => acc + (Number(p.commission) || Number(p.fee) || 0),
    0,
  );
  const openPosSwap = (positions || []).reduce(
    (acc, p) => acc + (Number(p.swap) || Number(p.storage) || 0),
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

/**
 * Calculates complete trading overview analytics from raw MT5 history and positions.
 */
export function calculateTradingOverview(
  history: Mt5HistoryTradeWithAliases[],
  positions: Mt5PositionWithAliases[],
  account: Mt5AccountSummary,
  serverOffsetHours = 3,
  isMock?: boolean
): TradingOverviewData {
  const trades = (history ?? []).slice();

  const isDemoMock =
    isMock !== undefined
      ? isMock
      : account.login === 88492015 || account.name === "Prop Firm Demo Account";

  if (trades.length === 0) {
    if (isDemoMock) {
      return DEFAULT_MOCK_OVERVIEW;
    }
    return {
      ...EMPTY_OVERVIEW,
      tradingActivity: {
        ...EMPTY_OVERVIEW.tradingActivity,
        openTrades: (positions || []).length,
      },
    };
  }

  const nativeOverview = tryNativeTradingOverview(trades, positions, account, serverOffsetHours);
  if (nativeOverview) {
    return nativeOverview;
  }

  // ── helpers ──────────────────────────────────────────────────────────────
  const parseDateMs = (dateStr: string | number): number => {
    if (typeof dateStr === "number") {
      return dateStr < 1e11 ? dateStr * 1000 : dateStr;
    }
    if (!dateStr) return 0;
    const trimmed = String(dateStr).trim();
    if (!trimmed) return 0;

    if (/^\d{9,13}$/.test(trimmed)) {
      const val = Number(trimmed);
      return val < 1e11 ? val * 1000 : val;
    }

    if (trimmed.endsWith("Z") || /[+-]\d{2}:?\d{2}$/.test(trimmed)) {
      const parsed = new Date(trimmed).getTime();
      if (!isNaN(parsed)) return parsed;
    }

    const match = trimmed.match(/^(\d{4})[./-](\d{2})[./-](\d{2})[\sT](\d{2}):(\d{2}):(\d{2})/);
    if (match) {
      const [, y, m, d, hh, mm, ss] = match;
      const utcMs = Date.UTC(+y, +m - 1, +d, +hh, +mm, +ss);
      return utcMs - serverOffsetHours * 3600 * 1000;
    }

    const parsed = new Date(trimmed).getTime();
    return isNaN(parsed) ? 0 : parsed;
  };

  const tradePnl = (t: Mt5HistoryTrade) =>
    (t.profit || 0) + (t.swap || 0) + (t.commission || 0);
  const closeTime = (t: Mt5HistoryTrade) => parseDateMs(t.closeTime);
  const serverTimeMs = (ts: number) => ts + serverOffsetHours * 3600 * 1000;
  const dayKey = (ts: number) => new Date(serverTimeMs(ts)).toISOString().slice(0, 10);
  const dayShort = (ts: number) =>
    new Date(serverTimeMs(ts)).toLocaleDateString("en-US", { month: "short", day: "2-digit", timeZone: "UTC" });
  const weekdayName = (ts: number) => {
    const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    return WEEKDAYS[new Date(serverTimeMs(ts)).getUTCDay()];
  };
  const fmtDuration = (ms: number) => {
    if (!ms || ms <= 0) return "—";
    const h = Math.floor(ms / 3_600_000);
    const m = Math.round((ms % 3_600_000) / 60_000);
    return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
  };

  // Sort oldest → newest once; streaks & cumulative need a stable sequence.
  const ordered = trades
    .filter((t) => t.closeTime)
    .sort((a, b) => closeTime(a) - closeTime(b));

  if (ordered.length === 0) {
    if (isDemoMock) {
      return DEFAULT_MOCK_OVERVIEW;
    }
    const openPositionsSwap = (positions || []).reduce(
      (acc, p) => acc + (Number(p.swap) || Number(p.storage) || 0),
      0
    );
    const openPositionsCommissions = (positions || []).reduce(
      (acc, p) => acc + (Number(p.commission) || Number(p.fee) || 0),
      0
    );
    return {
      ...EMPTY_OVERVIEW,
      tradingActivity: {
        ...EMPTY_OVERVIEW.tradingActivity,
        openTrades: (positions || []).length,
      },
      costsAndFees: {
        totalCommissions: round2(openPositionsCommissions),
        totalSwap: round2(openPositionsSwap),
      },
    };
  }

  // ── basic aggregates ─────────────────────────────────────────────────────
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
    const pnl = tradePnl(trade);
    pnlSeq.push(pnl);
    netPnL += pnl;
    totalCommissions += Number(trade.commission) || Number(trade.fee) || 0;
    totalSwap += Number(trade.swap) || Number(trade.storage) || 0;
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

  // ── daily buckets ──
  const byDay = new Map<string, { ts: number; pnl: number }>();
  ordered.forEach((t, i) => {
    const key = dayKey(closeTime(t));
    const bucket = byDay.get(key) ?? { ts: closeTime(t), pnl: 0 };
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

    const ts = closeTime(t);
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

  // ── daily P&L (per-day bars + 7-day MA) ─────────────────────────────────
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

  // ── weekday distribution ─────────────────────────────────────────────────
  const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const weekdayAgg = new Map<string, { wins: number; losses: number; be: number; pnl: number; trades: number }>();
  WEEKDAYS.forEach((d) => weekdayAgg.set(d, { wins: 0, losses: 0, be: 0, pnl: 0, trades: 0 }));
  for (const trade of ordered) {
    const pnl = tradePnl(trade);
    const agg = weekdayAgg.get(weekdayName(closeTime(trade)))!;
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

  // ── sessions (UTC hours) ─────────────────────────────────────────────────
  type SessionKey = "london" | "newYork" | "asia" | "outside";
  const SESSION_META: Record<SessionKey, { name: string; timeRange: string; timeRangeUtc7: string; flag: string }> = {
    london: { name: "London", timeRange: "7 AM – 1 PM UTC", timeRangeUtc7: "14:00 – 20:00 (UTC+7)", flag: "🇬🇧" },
    newYork: { name: "New York", timeRange: "1 PM – 10 PM UTC", timeRangeUtc7: "20:00 – 05:00 (UTC+7)", flag: "🇺🇸" },
    asia: { name: "Asia", timeRange: "12 AM – 6 AM UTC", timeRangeUtc7: "07:00 – 13:00 (UTC+7)", flag: "🇯🇵" },
    outside: { name: "Outside", timeRange: "Other", timeRangeUtc7: "Khác", flag: "🌐" },
  };
  const sessionOf = (ts: number): SessionKey => {
    const h = new Date(ts).getUTCHours();
    if (h < 7) return "asia";
    if (h < 13) return "london";
    if (h < 22) return "newYork";
    return "outside";
  };
  const sessionAgg = new Map<
    SessionKey,
    { pnl: number; grossProfit: number; grossLoss: number; trades: number; wins: number; losses: number; durationsMs: number[] }
  >(
    (Object.keys(SESSION_META) as SessionKey[]).map((k) => [
      k,
      { pnl: 0, grossProfit: 0, grossLoss: 0, trades: 0, wins: 0, losses: 0, durationsMs: [] },
    ]),
  );
  for (const trade of ordered) {
    const pnl = tradePnl(trade);
    const agg = sessionAgg.get(sessionOf(closeTime(trade)))!;
    agg.pnl += pnl;
    agg.trades++;
    if (pnl > 0.01) {
      agg.wins++;
      agg.grossProfit += pnl;
    } else if (pnl < -0.01) {
      agg.losses++;
      agg.grossLoss += Math.abs(pnl);
    }
    const openMs = parseDateMs(trade.openTime || 0);
    const closeMs = closeTime(trade);
    if (openMs > 0 && closeMs > openMs) {
      agg.durationsMs.push(closeMs - openMs);
    }
  }
  const rawBase = Math.abs(account.initialBalance || account.balance || 100000);
  const baseBalance = Number.isFinite(rawBase) && rawBase > 0 ? rawBase : 100000;
  const buildSession = (key: SessionKey): SessionPerformance => {
    const a = sessionAgg.get(key)!;
    const profitPercent = (a.pnl / baseBalance) * 100;
    const avgDurMs = a.durationsMs.length
      ? a.durationsMs.reduce((s, d) => s + d, 0) / a.durationsMs.length
      : 0;
    const pf = a.grossLoss > 0 ? round2(a.grossProfit / a.grossLoss) : a.grossProfit > 0 ? 99 : 0;
    return {
      ...SESSION_META[key],
      profitPercent: round2(profitPercent),
      trades: a.trades,
      winRate: a.trades > 0 ? (a.wins / a.trades) * 100 : 0,
      type: profitPercent > 0.005 ? "PROFIT" : profitPercent < -0.005 ? "LOSS" : "BREAKEVEN",
      netPnl: round2(a.pnl),
      wins: a.wins,
      losses: a.losses,
      profitFactor: pf,
      expectancy: a.trades > 0 ? round2(a.pnl / a.trades) : 0,
      avgDuration: avgDurMs > 0 ? fmtDuration(avgDurMs) : "—",
    };
  };
  const sessions = {
    london: buildSession("london"),
    newYork: buildSession("newYork"),
    asia: buildSession("asia"),
    outside: buildSession("outside"),
  };

  // ── streaks (trade sequence) ─────────────────────────────────────────────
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

  // ── day streaks ────────────────────────────────────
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

  // ── P&L statistics ───────────────────────────────────────────────────────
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

  // ── trading activity ─────────────────────────────────────────────────────
  const tradingActivity = {
    totalTrades,
    winningTrades: winsCount,
    losingTrades: lossesCount,
    openTrades: positions?.length ?? 0,
    tradingDays: daysCount,
    avgDailyVolume: round2(daysCount > 0 ? totalVolume / daysCount : 0),
  };

  // ── performance overview ─────────────────────────────────────────────────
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
    const ts = closeTime(t);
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

  // ── long / short stats ───────────────────────────────────────────────────
  const winTrades = ordered.filter((t) => tradePnl(t) > 0.01);
  const lossTrades = ordered.filter((t) => tradePnl(t) < -0.01);
  const avgDuration = (arr: Mt5HistoryTrade[]) => {
    if (!arr.length) return "—";
    const validTrades = arr.filter((t) => {
      const open = parseDateMs(t.openTime || 0);
      const close = parseDateMs(t.closeTime);
      return open > 0 && close > open;
    });
    if (!validTrades.length) return "—";
    const totalMs = validTrades.reduce((s, t) => {
      const open = parseDateMs(t.openTime || 0);
      const close = parseDateMs(t.closeTime);
      return s + (close - open);
    }, 0);
    return fmtDuration(totalMs / validTrades.length);
  };
  const winPnlSeq = winTrades.map(tradePnl);
  const lossPnlSeq = lossTrades.map((t) => -tradePnl(t));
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

  // ── recent trades (last 15 with volume, duration & R-multiple) ───────────
  const computeTradeR = (t: Mt5HistoryTrade, pnl: number): number | null => {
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
      const ts = closeTime(h);
      const d = new Date(ts);
      const dd = String(d.getUTCDate()).padStart(2, "0");
      const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
      const yy = String(d.getUTCFullYear()).slice(-2);
      const openMs = parseDateMs(h.openTime || 0);
      const dur = openMs > 0 && ts > openMs ? fmtDuration(ts - openMs) : "—";
      const pnl = round2(tradePnl(h));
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

  // ── radars: trade counts per group ─────────────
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

  const DEFAULT_BASE_PAIRS = [
    "XAUUSD",
    "EURUSD",
    "GBPUSD",
    "USDJPY",
    "AUDUSD",
    "USDCAD",
    "USDCHF",
    "NZDUSD",
    "EURGBP",
  ];

  const pairAgg = new Map<string, { pnl: number; trades: number; wins: number }>();
  for (const trade of ordered) {
    const pnl = tradePnl(trade);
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
  for (const defSymbol of DEFAULT_BASE_PAIRS) {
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
    date: dayShort(closeTime(ordered[i])),
    value: p.cumulativePnl,
  }));

  const calcNetPnLPercent = round2((netPnL / baseBalance) * 100);

  // ── weekly win rate delta ────────────────────────────────────────────────
  const MS_PER_DAY = 86_400_000;
  const latestCloseTs = closeTime(ordered[ordered.length - 1]);
  const wrOfTrades = (arr: Mt5HistoryTrade[]) =>
    arr.length > 0 ? (arr.filter((t) => tradePnl(t) > 0.01).length / arr.length) * 100 : 0;
  const recent7d = ordered.filter((t) => closeTime(t) > latestCloseTs - 7 * MS_PER_DAY);
  const prev7d = ordered.filter((t) => {
    const ts = closeTime(t);
    return ts > latestCloseTs - 14 * MS_PER_DAY && ts <= latestCloseTs - 7 * MS_PER_DAY;
  });
  let winRateChangePercent = 0;
  if (recent7d.length >= 1 && prev7d.length >= 1) {
    winRateChangePercent = round2(wrOfTrades(recent7d) - wrOfTrades(prev7d));
  } else if (ordered.length >= 6) {
    const mid = Math.floor(ordered.length / 2);
    winRateChangePercent = round2(wrOfTrades(ordered.slice(mid)) - wrOfTrades(ordered.slice(0, mid)));
  }

  // ── 24h hourly edge (UTC+7) ──────────────────────────────────────────────
  const hourlyBuckets = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: `${String(hour).padStart(2, "0")}:00`,
    trades: 0,
    wins: 0,
    losses: 0,
    netPnl: 0,
  }));
  ordered.forEach((t, i) => {
    const hUtc7 = (new Date(closeTime(t)).getUTCHours() + 7) % 24;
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

  // ── R-Multiple distribution ──────────────────────────────────────────────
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
  let above2RCount = 0;
  let belowMinus1RCount = 0;
  ordered.forEach((t, i) => {
    const p = pnlSeq[i];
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
    if (r >= 2.0) above2RCount++;
    if (r < -1.1) belowMinus1RCount++;
    const idx = rDefs.findIndex((d) => d.match(r));
    if (idx >= 0) {
      rCounts[idx]!.count++;
      rCounts[idx]!.netPnl = round2(rCounts[idx]!.netPnl + p);
    }
  });
  const rDistribution = {
    estimatedFromAvgLoss,
    buckets: rCounts as RDistributionBucket[],
    above2RCount,
    belowMinus1RCount,
  };

  // ── Holding duration buckets ─────────────────────────────────────────────
  const durDefs = [
    { key: "lt15m", label: "< 15m", min: 0, max: 15 },
    { key: "15m_1h", label: "15m – 1h", min: 15, max: 60 },
    { key: "1h_4h", label: "1h – 4h", min: 60, max: 240 },
    { key: "4h_1d", label: "4h – 1d", min: 240, max: 1440 },
    { key: "gt1d", label: "> 1d", min: 1440, max: Infinity },
  ];
  const durAgg = durDefs.map((d) => ({ ...d, trades: 0, wins: 0, losses: 0, netPnl: 0, gp: 0, gl: 0 }));
  ordered.forEach((t, i) => {
    const openMs = parseDateMs(t.openTime || 0);
    const closeMs = closeTime(t);
    if (openMs <= 0 || closeMs <= openMs) return;
    const mins = (closeMs - openMs) / 60_000;
    const b = durAgg.find((d) => mins >= d.min && mins < d.max);
    if (!b) return;
    const p = pnlSeq[i];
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

  // ── Long vs Short side comparison ────────────────────────────────────────
  const buildSideStats = (sideTrades: Mt5HistoryTrade[]): DirectionSideStats => {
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
      const p = tradePnl(st);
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

  // ── Quant Edge Metrics (DD, Sharpe, Sortino, SQN, Kelly, Z-Score, Pace) ──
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

  const todayKey = dayKey(Date.now());
  const tradesToday = ordered.filter((t) => dayKey(closeTime(t)) === todayKey).length;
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

  // ── Symbol Deep Dive (used when 1-2 symbols dominate / replace flat radar) ──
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
    const p = tradePnl(dt);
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
    activeSymbolsCount: activePairs.length,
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
      totalCommissions: round2(
        totalCommissions +
          (positions || []).reduce(
            (acc, p) => acc + (Number(p.commission) || Number(p.fee) || 0),
            0
          )
      ),
      totalSwap: round2(
        totalSwap +
          (positions || []).reduce(
            (acc, p) => acc + (Number(p.swap) || Number(p.storage) || 0),
            0
          )
      ),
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
