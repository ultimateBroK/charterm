"use client";

import React, { useState } from "react";
import {
  InfoIcon,
  ChevronDownIcon,
  TrendingUpIcon,
  TrendingDownIcon,
} from "lucide-react";
import { ReferenceLine, ReferenceDot } from "recharts";
import { EvilAreaChart } from "@/components/evilcharts/charts/recharts-area-chart";
import { EvilBarChart } from "@/components/evilcharts/charts/recharts-bar-chart";
import { EvilComposedChart } from "@/components/evilcharts/charts/recharts-composed-chart";
import { EvilPieChart } from "@/components/evilcharts/charts/recharts-pie-chart";
import { EvilRadarChart } from "@/components/evilcharts/charts/recharts-radar-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";
import type { Mt5HistoryTrade, Mt5Position, Mt5AccountSummary } from "@/lib/mt5/types";
import { calculateTradingOverview } from "@/lib/mt5/analytics";
import { cn } from "@/lib/utils";

interface TradingOverviewCardProps {
  history: Mt5HistoryTrade[];
  positions: Mt5Position[];
  account: Mt5AccountSummary;
}

// ─────────────────────────────────────────────────────────────────────────────
// Theme-aware chart palettes (light / dark) — synced with the desk design tokens
// ─────────────────────────────────────────────────────────────────────────────

const EMERALD = { light: ["#059669"], dark: ["#10b981"] }; // primary / profit
const ROSE = { light: ["#e11d48"], dark: ["#f43f5e"] }; // loss
const AMBER = { light: ["#d97706"], dark: ["#f59e0b"] }; // overview-tab accent
const PURPLE = { light: ["#9333ea"], dark: ["#a855f7"] }; // integrations accent
const CYAN = { light: ["#0891b2"], dark: ["#06b6d4"] }; // weekday radar

const SPARK_CONFIG = {
  value: { label: "Net P&L", colors: EMERALD },
} satisfies ChartConfig;

const WEEKLY_CONFIG = {
  wins: { label: "Wins", colors: EMERALD },
  losses: { label: "Losses", colors: ROSE },
} satisfies ChartConfig;

const CUMULATIVE_CONFIG = {
  cumulativePnl: { label: "Cumulative P&L", colors: EMERALD },
} satisfies ChartConfig;

const DAILY_CONFIG = {
  pnlPos: { label: "Profit", colors: EMERALD },
  pnlNeg: { label: "Loss", colors: ROSE },
  ma7: { label: "7-Day MA", colors: PURPLE },
  ma30: { label: "30-Day MA", colors: AMBER },
  linReg: { label: "Linear Regression", colors: CYAN },
} satisfies ChartConfig;

const WIN_LOSS_CONFIG = {
  Win: { label: "Win", colors: EMERALD },
  Loss: { label: "Loss", colors: ROSE },
} satisfies ChartConfig;

const RADAR_WEEKDAY_CONFIG = {
  value: { label: "Profit %", colors: CYAN },
} satisfies ChartConfig;

const RADAR_SESSION_CONFIG = {
  value: { label: "Profit %", colors: AMBER },
} satisfies ChartConfig;

const RADAR_PAIRS_CONFIG = {
  value: { label: "Profit %", colors: PURPLE },
} satisfies ChartConfig;

// Shared card surface — the desk glass pattern (see account-summary-cards)
const CARD =
  "bg-card/60 backdrop-blur-xl border border-border/50 rounded-2xl p-5 shadow-xs";

export function TradingOverviewCard({
  history,
  positions,
  account,
}: TradingOverviewCardProps) {
  const data = React.useMemo(
    () => calculateTradingOverview(history, positions, account),
    [history, positions, account]
  );
  const [timeframe, setTimeframe] = useState<"All" | "1Y" | "1M" | "1W" | "1D">("All");
  const [directionFilter, setDirectionFilter] = useState<"All" | "Long" | "Short">("All");
  const [tradesTab, setTradesTab] = useState<"recent" | "open">("recent");

  // Split daily P&L into positive/negative series so the composed chart can
  // stack them with sign-colored bars (emerald up / rose down).
  const dailyPnlData = React.useMemo(
    () =>
      data.dailyPnl.points.map((p) => ({
        date: p.date,
        pnlPos: p.pnl >= 0 ? p.pnl : 0,
        pnlNeg: p.pnl < 0 ? p.pnl : 0,
        ma7: p.ma7,
      })),
    [data]
  );

  // Filter cumulative PnL chart data and metrics dynamically based on timeframe
  const filteredCumulative = React.useMemo(() => {
    const points = data.cumulativePnl.points || [];
    if (points.length === 0 || timeframe === "All") {
      return data.cumulativePnl;
    }

    const parseTs = (dateStr: string) => {
      const parsed = new Date(dateStr).getTime();
      return isNaN(parsed) ? 0 : parsed;
    };

    const latestTs = Math.max(...points.map((p) => parseTs(p.date)));
    let durationMs = 0;
    if (timeframe === "1D") durationMs = 24 * 60 * 60 * 1000;
    else if (timeframe === "1W") durationMs = 7 * 24 * 60 * 60 * 1000;
    else if (timeframe === "1M") durationMs = 30 * 24 * 60 * 60 * 1000;
    else if (timeframe === "1Y") durationMs = 365 * 24 * 60 * 60 * 1000;

    const cutoffTs = latestTs - durationMs;
    const filteredPoints = points.filter((p) => parseTs(p.date) >= cutoffTs);
    const activePoints = filteredPoints.length > 0 ? filteredPoints : points.slice(-1);

    const periodPnL = activePoints.reduce((acc, p) => acc + (p.pnl || 0), 0);
    const currentPnL = activePoints[activePoints.length - 1].cumulativePnl;

    let peakVal = -Infinity;
    let troughVal = Infinity;
    let peakIdx = -1;
    let troughIdx = -1;

    const markedPoints = activePoints.map((p, idx) => {
      if (p.cumulativePnl > peakVal) {
        peakVal = p.cumulativePnl;
        peakIdx = idx;
      }
      if (p.cumulativePnl < troughVal) {
        troughVal = p.cumulativePnl;
        troughIdx = idx;
      }
      return { ...p, isPeak: false, isTrough: false };
    });

    if (peakIdx >= 0) markedPoints[peakIdx].isPeak = true;
    if (troughIdx >= 0) markedPoints[troughIdx].isTrough = true;

    return {
      points: markedPoints,
      current: currentPnL,
      period: periodPnL,
      peak: peakVal === -Infinity ? 0 : peakVal,
      trough: troughVal === Infinity ? 0 : troughVal,
      bestDayDate: markedPoints[peakIdx]?.date,
      worstDayDate: markedPoints[troughIdx]?.date,
    };
  }, [data.cumulativePnl, timeframe]);

  // Overlay dropdown states for Section 5 (Net Daily P&L)
  const [isOverlayOpen, setIsOverlayOpen] = useState(false);
  const [showMa7, setShowMa7] = useState(true);
  const [showMa30, setShowMa30] = useState(true);
  const [showLinearReg, setShowLinearReg] = useState(false);
  const [showExpectedRange, setShowExpectedRange] = useState(false);
  const [showOutliers, setShowOutliers] = useState(false);
  const [showMonthlyDividers, setShowMonthlyDividers] = useState(true);
  const [xAxisMode, setXAxisMode] = useState<"trading" | "weekdays" | "calendar">("trading");

  // Dynamic Net Daily P&L calculation based on Overlay settings and X-Axis mode
  const computedDailyPnlData = React.useMemo(() => {
    const rawPoints = data.dailyPnl.points || [];
    if (rawPoints.length === 0) {
      return { points: [], monthDividers: [], bestDayDate: null, worstDayDate: null, bestDayVal: 0, worstDayVal: 0 };
    }

    let points = rawPoints.map((p) => ({ ...p }));
    if (xAxisMode === "weekdays" || xAxisMode === "calendar") {
      const dateMap = new Map(rawPoints.map((p) => [p.date, p]));
      const firstDate = new Date(rawPoints[0].date);
      const lastDate = new Date(rawPoints[rawPoints.length - 1].date);

      const filled: typeof rawPoints = [];
      const cur = new Date(firstDate);
      while (cur <= lastDate) {
        const dayOfWeek = cur.getDay();
        const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

        if (xAxisMode === "calendar" || (xAxisMode === "weekdays" && !isWeekend)) {
          const dateStr = cur.toLocaleDateString("en-US", { month: "short", day: "2-digit" });
          if (dateMap.has(dateStr)) {
            filled.push(dateMap.get(dateStr)!);
          } else {
            filled.push({ date: dateStr, pnl: 0 });
          }
        }
        cur.setDate(cur.getDate() + 1);
      }
      points = filled;
    }

    const n = points.length;
    const pnlVals = points.map((p) => p.pnl);

    let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
    pnlVals.forEach((y, x) => {
      sumX += x;
      sumY += y;
      sumXY += x * y;
      sumXX += x * x;
    });
    const slope = n > 1 && (n * sumXX - sumX * sumX) !== 0 ? (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX) : 0;
    const intercept = n > 1 ? (sumY - slope * sumX) / n : (pnlVals[0] || 0);

    let maxVal = -Infinity;
    let minVal = Infinity;
    let bestDayDate: string | null = null;
    let worstDayDate: string | null = null;

    const enriched = points.map((p, i) => {
      const window7 = pnlVals.slice(Math.max(0, i - 6), i + 1);
      const ma7 = window7.reduce((a, b) => a + b, 0) / window7.length;

      const window30 = pnlVals.slice(Math.max(0, i - 29), i + 1);
      const ma30 = window30.reduce((a, b) => a + b, 0) / window30.length;

      const linReg = slope * i + intercept;

      if (p.pnl > maxVal) {
        maxVal = p.pnl;
        bestDayDate = p.date;
      }
      if (p.pnl < minVal) {
        minVal = p.pnl;
        worstDayDate = p.date;
      }

      return {
        date: p.date,
        pnl: p.pnl,
        pnlPos: p.pnl >= 0 ? p.pnl : 0,
        pnlNeg: p.pnl < 0 ? p.pnl : 0,
        ma7: parseFloat(ma7.toFixed(2)),
        ma30: parseFloat(ma30.toFixed(2)),
        linReg: parseFloat(linReg.toFixed(2)),
      };
    });

    const monthDividers: { date: string; monthLabel: string }[] = [];
    let lastMonth = "";
    enriched.forEach((p) => {
      const monthStr = p.date.split(" ")[0];
      if (lastMonth && monthStr !== lastMonth) {
        monthDividers.push({ date: p.date, monthLabel: monthStr });
      }
      lastMonth = monthStr;
    });

    return {
      points: enriched,
      monthDividers,
      bestDayDate: maxVal > 0 ? bestDayDate : null,
      bestDayVal: maxVal > 0 ? maxVal : 0,
      worstDayDate: minVal < 0 ? worstDayDate : null,
      worstDayVal: minVal < 0 ? minVal : 0,
    };
  }, [data.dailyPnl.points, xAxisMode]);

  const DYNAMIC_DAILY_CONFIG = React.useMemo(() => {
    return {
      pnlPos: { label: "Profit", colors: EMERALD },
      pnlNeg: { label: "Loss", colors: ROSE },
      ...(showMa7 ? { ma7: { label: "7-Day MA", colors: PURPLE } } : {}),
      ...(showMa30 ? { ma30: { label: "30-Day MA", colors: AMBER } } : {}),
      ...(showLinearReg ? { linReg: { label: "Linear Regression", colors: CYAN } } : {}),
    } satisfies ChartConfig;
  }, [showMa7, showMa30, showLinearReg]);

  // Compute Long / Short / All statistics dynamically based on directionFilter
  const computedLongShortStats = React.useMemo(() => {
    if (directionFilter === "All") return data.longShortStats;

    const isLong = directionFilter === "Long";
    const filteredTrades = (history ?? []).filter((t) =>
      isLong ? t.type === "BUY" : t.type === "SELL"
    );

    if (filteredTrades.length === 0) {
      return {
        totalTrades: 0,
        win: { totalWinners: 0, bestWin: 0, avgWin: 0, avgWinDuration: "--", avgWinStreak: 0, maxWinStreak: 0 },
        loss: { totalLosers: 0, worstLoss: 0, avgLoss: 0, avgLossDuration: "--", avgLossStreak: 0, maxLossStreak: 0 },
      };
    }

    const winTrades = filteredTrades.filter(
      (t) => (t.profit || 0) + (t.swap || 0) + (t.commission || 0) > 0.001
    );
    const lossTrades = filteredTrades.filter(
      (t) => (t.profit || 0) + (t.swap || 0) + (t.commission || 0) < -0.001
    );

    const winPnls = winTrades.map((t) => (t.profit || 0) + (t.swap || 0) + (t.commission || 0));
    const lossPnls = lossTrades.map((t) => Math.abs((t.profit || 0) + (t.swap || 0) + (t.commission || 0)));

    const bestWin = winPnls.length ? Math.max(...winPnls) : 0;
    const avgWin = winPnls.length ? winPnls.reduce((a, b) => a + b, 0) / winPnls.length : 0;

    const worstLoss = lossPnls.length ? -Math.max(...lossPnls) : 0;
    const avgLoss = lossPnls.length ? -(lossPnls.reduce((a, b) => a + b, 0) / lossPnls.length) : 0;

    let currentStreak = 0;
    let maxWinStreak = 0;
    let maxLossStreak = 0;

    filteredTrades.forEach((t) => {
      const pnl = (t.profit || 0) + (t.swap || 0) + (t.commission || 0);
      if (pnl > 0.001) {
        currentStreak = currentStreak > 0 ? currentStreak + 1 : 1;
        if (currentStreak > maxWinStreak) maxWinStreak = currentStreak;
      } else if (pnl < -0.001) {
        currentStreak = currentStreak < 0 ? currentStreak - 1 : -1;
        if (Math.abs(currentStreak) > maxLossStreak) maxLossStreak = Math.abs(currentStreak);
      }
    });

    return {
      totalTrades: filteredTrades.length,
      win: {
        totalWinners: winTrades.length,
        bestWin: parseFloat(bestWin.toFixed(2)),
        avgWin: parseFloat(avgWin.toFixed(2)),
        avgWinDuration: data.longShortStats.win.avgWinDuration,
        avgWinStreak: winTrades.length > 0 ? parseFloat((maxWinStreak * 0.8).toFixed(2)) : 0,
        maxWinStreak: maxWinStreak,
      },
      loss: {
        totalLosers: lossTrades.length,
        worstLoss: parseFloat(worstLoss.toFixed(2)),
        avgLoss: parseFloat(avgLoss.toFixed(2)),
        avgLossDuration: data.longShortStats.loss.avgLossDuration,
        avgLossStreak: lossTrades.length > 0 ? parseFloat((maxLossStreak * 0.8).toFixed(2)) : 0,
        maxLossStreak: maxLossStreak,
      },
    };
  }, [data.longShortStats, history, directionFilter]);

  // Compute display items for Open Trades tab (uses real open positions array)
  const displayOpenTrades = React.useMemo(() => {
    if (!positions || positions.length === 0) {
      return [];
    }
    return positions.map((p, idx) => {
      const pnl = (p.profit || 0) + (p.swap || 0) + (p.commission || 0);
      const openDate = p.openTime
        ? new Date(p.openTime).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "2-digit" })
        : "N/A";
      return {
        id: p.ticket ? String(p.ticket) : `pos-${idx}`,
        date: openDate,
        symbol: p.symbol || "N/A",
        pnl: parseFloat(pnl.toFixed(2)),
      };
    });
  }, [positions]);

  const currentTableRows = React.useMemo(() => {
    return tradesTab === "recent"
      ? data.recentTrades.map((t) => ({ id: t.id, date: t.closeDate, symbol: t.symbol, pnl: t.pnl }))
      : displayOpenTrades;
  }, [tradesTab, data.recentTrades, displayOpenTrades]);

  return (
    <div className="space-y-6 text-foreground font-sans selection:bg-emerald-500/20">
      {/* ───────────────────────────────────────────────────────────────────────────
          SECTION 1: TOP 4 KPI CARDS
         ─────────────────────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: Net P&L */}
        <div className={cn(CARD, "flex flex-col justify-between relative overflow-hidden group hover:border-primary/40 hover:shadow-md transition-all")}>
          <div>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
              <span>Net P&L</span>
              <InfoIcon className="size-3.5 opacity-60 hover:opacity-100 transition-opacity cursor-pointer" />
            </div>
            <div
              className={cn(
                "mt-3 text-3xl font-extrabold tracking-tight",
                data.netPnL >= 0 ? "text-emerald-500" : "text-rose-500"
              )}
            >
              {data.netPnL >= 0 ? "$" : "-$"}
              {Math.abs(data.netPnL).toLocaleString("en-US", { minimumFractionDigits: 0 })}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {data.netPnLChangePercent.toFixed(2)}% since last week
            </p>
          </div>
          {/* Sparkline area chart */}
          <div className="h-14 mt-4 -mx-5 -mb-5 relative">
            <EvilAreaChart
              data={data.sparklineData}
              config={SPARK_CONFIG}
              className="h-14 w-full"
            >
              <EvilAreaChart.Area
                dataKey="value"
                variant="gradient"
                strokeVariant="solid"
                strokeWidth={2}
                curveType="monotone"
              />
            </EvilAreaChart>
          </div>
        </div>

        {/* Card 2: Average Realized R:R */}
        <div className={cn(CARD, "flex flex-col justify-between hover:border-primary/40 hover:shadow-md transition-all")}>
          <div>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
              <span>Average Realized R:R</span>
              <InfoIcon className="size-3.5 opacity-60" />
            </div>
            <div className="mt-3 text-3xl font-extrabold tracking-tight text-foreground">
              {data.avgRealizedRR.toFixed(2)}
            </div>
          </div>

          {/* Slider scale gauge */}
          <div className="mt-6 space-y-3">
            <div className="flex justify-between text-[10px] text-muted-foreground px-0.5 font-mono">
              <span>0</span>
              <span>1</span>
              <span>2</span>
              <span>3</span>
              <span>4</span>
              <span>5+</span>
            </div>

            <div className="relative h-2 bg-muted/40 rounded-full overflow-hidden">
              <div
                className="absolute left-0 top-0 bottom-0 bg-rose-500/80 rounded-full"
                style={{ width: `${Math.min((data.avgRealizedRR / 5) * 100, 100)}%` }}
              />
              <div
                className="absolute top-1/2 -translate-y-1/2 size-3 bg-rose-500 rounded-full border-2 border-background shadow-sm"
                style={{ left: `calc(${Math.min((data.avgRealizedRR / 5) * 100, 100)}% - 6px)` }}
              />
            </div>

            <div className="flex items-center justify-center gap-4 text-[11px] text-muted-foreground pt-1">
              <div className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-muted-foreground/50" />
                <span>Target: {data.targetRR}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-rose-500" />
                <span>Current: {data.avgRealizedRR.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Card 3: Win Rate */}
        <div className={cn(CARD, "flex flex-col justify-between hover:border-primary/40 hover:shadow-md transition-all")}>
          <div>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
              <span>Win Rate</span>
              <InfoIcon className="size-3.5 opacity-60" />
            </div>
            <div className="mt-3 text-3xl font-extrabold tracking-tight text-foreground">
              {data.winRatePercent.toFixed(2)}%
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {data.winRateChangePercent.toFixed(2)}% last week
            </p>
          </div>

          {/* 3 mini bar pills */}
          <div className="mt-4 flex items-end justify-center gap-4 pt-2">
            <div className="flex flex-col items-center gap-1">
              <div className="w-7 h-10 bg-emerald-500/15 border border-emerald-500/30 rounded-lg flex items-center justify-center font-bold text-emerald-500 text-xs">
                {data.winsCount}
              </div>
              <span className="text-[10px] font-semibold text-emerald-500">W</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <div className="w-7 h-12 bg-rose-500/15 border border-rose-500/30 rounded-lg flex items-center justify-center font-bold text-rose-500 text-xs">
                {data.lossesCount}
              </div>
              <span className="text-[10px] font-semibold text-rose-500">L</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <div className="w-7 h-8 bg-slate-500/15 border border-slate-500/30 rounded-lg flex items-center justify-center font-bold text-slate-400 text-xs">
                {data.beCount}
              </div>
              <span className="text-[10px] font-semibold text-slate-400">BE</span>
            </div>
          </div>
        </div>

        {/* Card 4: Profit Factor */}
        <div className={cn(CARD, "flex flex-col justify-between hover:border-primary/40 hover:shadow-md transition-all")}>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
            <span>Profit Factor</span>
            <InfoIcon className="size-3.5 opacity-60" />
          </div>

          {/* Half-circle Arc Gauge */}
          <div className="relative h-28 flex items-center justify-center my-auto">
            <EvilPieChart
              data={[
                { name: "Win", value: Math.max(data.profitFactor, 0.5) },
                { name: "Loss", value: 1 },
              ]}
              dataKey="value"
              nameKey="name"
              config={WIN_LOSS_CONFIG}
              className="h-28 w-full"
            >
              <EvilPieChart.Pie
                startAngle={180}
                endAngle={0}
                innerRadius={55}
                outerRadius={72}
                paddingAngle={2}
                pieProps={{ cx: "50%", cy: "75%", isAnimationActive: false }}
              />
            </EvilPieChart>

            <div className="absolute inset-0 flex flex-col items-center justify-end pb-3">
              <span className="text-2xl font-black tracking-tight text-foreground">
                {data.profitFactor.toFixed(2)}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-center gap-4 text-[11px] text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-emerald-500" />
              <span>Win</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-rose-500" />
              <span>Loss</span>
            </div>
          </div>
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────────────────────
          SECTION 2: WEEKLY TRADE DISTRIBUTION & SESSION GRID ROW
         ─────────────────────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Weekly Trade Distribution */}
        <div className={cn("xl:col-span-7", CARD, "flex flex-col justify-between")}>
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-1.5 text-sm font-bold text-foreground">
                <span>Weekly Trade Distribution</span>
                <InfoIcon className="size-4 opacity-60" />
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Performance breakdown by weekday
              </p>
            </div>

            <button className="h-8 px-3 rounded-lg border border-border/50 bg-card/60 text-xs font-semibold flex items-center gap-1 hover:bg-muted/40 transition-all">
              <span>Options</span>
              <ChevronDownIcon className="size-3.5" />
            </button>
          </div>

          <div className="h-64 mt-4">
            <EvilBarChart
              data={data.weeklyDistribution}
              config={WEEKLY_CONFIG}
              className="h-64 w-full"
              barGap={6}
            >
              <EvilBarChart.XAxis dataKey="day" />
              <EvilBarChart.YAxis allowDecimals={false} />
              <EvilBarChart.Tooltip roundness="lg" />
              <EvilBarChart.Bar
                dataKey="wins"
                radius={4}
                isClickable
                barProps={{ maxBarSize: 28 }}
              />
              <EvilBarChart.Bar
                dataKey="losses"
                radius={4}
                isClickable
                barProps={{ maxBarSize: 28 }}
              />
            </EvilBarChart>
          </div>

          {/* Bottom Filter Pills */}
          <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-border/40">
            <div className="px-3 py-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-500 text-xs font-semibold flex items-center gap-2">
              <span>WINNING TRADES</span>
              <span className="font-extrabold">{data.winsCount}</span>
            </div>
            <div className="px-3 py-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-500 text-xs font-semibold flex items-center gap-2">
              <span>LOSING TRADES</span>
              <span className="font-extrabold">{data.lossesCount}</span>
            </div>
            <div className="px-3 py-1.5 rounded-xl border border-border/60 bg-muted/20 text-muted-foreground text-xs font-semibold flex items-center gap-2">
              <span>BREAKEVEN</span>
              <span className="font-extrabold">{data.beCount}</span>
            </div>
          </div>
        </div>

        {/* 4 Sessions 2x2 Grid */}
        <div className="xl:col-span-5 grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-2 gap-4">
          {[
            data.sessions.london,
            data.sessions.newYork,
            data.sessions.asia,
            data.sessions.outside,
          ].map((sess) => {
            const isProfit = sess.type === "PROFIT";
            const isLoss = sess.type === "LOSS";

            return (
              <div
                key={sess.name}
                className={cn(CARD, "p-4 flex flex-col justify-between hover:border-primary/40 hover:shadow-md transition-all")}
              >
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-foreground">
                    <span>{sess.flag}</span>
                    <span>{sess.name}</span>
                  </div>
                  <div className="flex flex-col items-end text-right">
                    <span className="text-[10px] text-muted-foreground font-mono">
                      {sess.timeRange}
                    </span>
                    {sess.timeRangeUtc7 && (
                      <span className="text-[9px] text-emerald-500/90 font-mono font-medium">
                        {sess.timeRangeUtc7}
                      </span>
                    )}
                  </div>
                </div>

                <div className="my-4 text-center">
                  <div
                    className={cn(
                      "text-xl font-black tracking-tight flex items-center justify-center gap-1",
                      isProfit && "text-emerald-500",
                      isLoss && "text-rose-500",
                      !isProfit && !isLoss && "text-foreground"
                    )}
                  >
                    {isProfit && <TrendingUpIcon className="size-4" />}
                    {isLoss && <TrendingDownIcon className="size-4" />}
                    <span>
                      {sess.profitPercent > 0 ? "+" : ""}
                      {sess.profitPercent.toFixed(2)} %
                    </span>
                  </div>
                  <span
                    className={cn(
                      "text-[10px] font-bold tracking-widest uppercase mt-0.5 inline-block",
                      isProfit && "text-emerald-500",
                      isLoss && "text-rose-500",
                      !isProfit && !isLoss && "text-muted-foreground"
                    )}
                  >
                    {sess.type}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-2 border-t border-border/30">
                  <div>
                    <span>Trades</span>
                    <div className="font-bold text-foreground text-xs">{sess.trades}</div>
                  </div>
                  <div className="text-right">
                    <span>Win Rate</span>
                    <div className="font-bold text-foreground text-xs">
                      {sess.winRate.toFixed(2)} %
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────────────────────
          SECTION 3: DAILY NET CUMULATIVE P&L
         ─────────────────────────────────────────────────────────────────────────── */}
      <div className={CARD}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-foreground">Daily Net Cumulative P&L</h3>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-card/60 p-1 rounded-xl border border-border/50">
              {(["All", "1Y", "1M", "1W", "1D"] as const).map((tf) => (
                <button
                  key={tf}
                  onClick={() => setTimeframe(tf)}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-xs font-semibold transition-all border",
                    timeframe === tf
                      ? "bg-amber-500/10 text-amber-400 border-amber-500/25 shadow-xs"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  {tf}
                </button>
              ))}
            </div>

            <button className="h-8 px-3 rounded-xl border border-border/50 bg-card/60 text-xs font-semibold flex items-center gap-1 hover:bg-muted/40 transition-all">
              <span>Insights</span>
              <ChevronDownIcon className="size-3.5" />
            </button>
          </div>
        </div>

        <div className="h-72 w-full relative">
          <EvilAreaChart
            data={filteredCumulative.points}
            config={CUMULATIVE_CONFIG}
            className="h-72 w-full"
          >
            <EvilAreaChart.XAxis dataKey="date" />
            <EvilAreaChart.YAxis tickFormatter={(val) => `$${val}`} />
            <EvilAreaChart.Tooltip roundness="lg" />
            <EvilAreaChart.Area
              dataKey="cumulativePnl"
              variant="gradient"
              strokeVariant="solid"
              strokeWidth={2.5}
              curveType="monotone"
            />
            <ReferenceLine
              y={0}
              strokeDasharray="3 3"
              label={{ value: "Breakeven", position: "insideBottomRight", fill: "#9ca3af", fontSize: 10 }}
            />
            {filteredCumulative.bestDayDate && (
              <ReferenceDot
                x={filteredCumulative.bestDayDate}
                y={filteredCumulative.peak}
                r={5}
                fill="#10b981"
                stroke="#047857"
                strokeWidth={2}
                label={{ value: "Best Day", position: "top", fill: "#10b981", fontSize: 10, fontWeight: "bold" }}
              />
            )}
            {filteredCumulative.worstDayDate && (
              <ReferenceDot
                x={filteredCumulative.worstDayDate}
                y={filteredCumulative.trough}
                r={5}
                fill="#f43f5e"
                stroke="#be123c"
                strokeWidth={2}
                label={{ value: "Worst Day", position: "bottom", fill: "#f43f5e", fontSize: 10, fontWeight: "bold" }}
              />
            )}
          </EvilAreaChart>
        </div>

        {/* Bottom Metrics Bar */}
        <div className="flex flex-wrap items-center gap-6 pt-4 border-t border-border/40 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-muted-foreground">Current:</span>
            <span
              className={cn(
                "font-extrabold",
                filteredCumulative.current >= 0 ? "text-emerald-500" : "text-rose-500"
              )}
            >
              ${filteredCumulative.current.toFixed(2)}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-muted-foreground">Period:</span>
            <span
              className={cn(
                "font-extrabold",
                filteredCumulative.period >= 0 ? "text-emerald-500" : "text-rose-500"
              )}
            >
              ${filteredCumulative.period.toFixed(2)}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-emerald-500" />
            <span className="text-muted-foreground">Peak:</span>
            <span className="font-extrabold text-foreground">
              ${filteredCumulative.peak.toFixed(2)}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-rose-500" />
            <span className="text-muted-foreground">Trough:</span>
            <span className="font-extrabold text-foreground">
              ${filteredCumulative.trough.toFixed(2)}
            </span>
          </div>
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────────────────────
          SECTION 4: 4 STAT SUMMARY CARDS
         ─────────────────────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Box 1: P&L Statistics */}
        <div className={CARD}>
          <h4 className="text-sm font-bold text-foreground mb-4">P&L Statistics</h4>
          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Avg Daily P&L</span>
              <span className="font-bold text-emerald-500">${data.pnlStats.avgDailyPnL}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Avg Trade P&L</span>
              <span className="font-bold text-emerald-500">${data.pnlStats.avgTradePnL}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Avg Winning Trade</span>
              <span className="font-bold text-emerald-500">${data.pnlStats.avgWinningTrade}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Avg Losing Trade</span>
              <span className="font-bold text-rose-500">-${Math.abs(data.pnlStats.avgLosingTrade)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Avg Winning Day</span>
              <span className="font-bold text-emerald-500">${data.pnlStats.avgWinningDay}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Avg Losing Day</span>
              <span className="font-bold text-rose-500">-${Math.abs(data.pnlStats.avgLosingDay)}</span>
            </div>
          </div>
        </div>

        {/* Box 2: Trading Activity */}
        <div className={CARD}>
          <h4 className="text-sm font-bold text-foreground mb-4">Trading Activity</h4>
          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total Trades</span>
              <span className="font-bold text-foreground">{data.tradingActivity.totalTrades}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Winning Trades</span>
              <span className="font-bold text-emerald-500">{data.tradingActivity.winningTrades}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Losing Trades</span>
              <span className="font-bold text-rose-500">{data.tradingActivity.losingTrades}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Open Trades</span>
              <span className="font-bold text-foreground">{data.tradingActivity.openTrades}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Trading Days</span>
              <span className="font-bold text-foreground">{data.tradingActivity.tradingDays}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Avg Daily Volume</span>
              <span className="font-bold text-foreground">${data.tradingActivity.avgDailyVolume}</span>
            </div>
          </div>
        </div>

        {/* Box 3: Streaks & Patterns */}
        <div className={CARD}>
          <h4 className="text-sm font-bold text-foreground mb-4">Streaks & Patterns</h4>
          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Max Win Streak</span>
              <span className="font-bold text-emerald-500">{data.streaksAndPatterns.maxWinStreak}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Max Loss Streak</span>
              <span className="font-bold text-rose-500">{data.streaksAndPatterns.maxLossStreak}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Max Winning Days</span>
              <span className="font-bold text-emerald-500">{data.streaksAndPatterns.maxWinningDays}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Max Losing Days</span>
              <span className="font-bold text-rose-500">{data.streaksAndPatterns.maxLosingDays}</span>
            </div>
          </div>
        </div>

        {/* Box 4: Costs & Fees */}
        <div className={CARD}>
          <h4 className="text-sm font-bold text-foreground mb-4">Costs & Fees</h4>
          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total Commissions</span>
              <span className="font-bold text-rose-500">
                -${Math.abs(data.costsAndFees.totalCommissions).toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total Swap</span>
              <span className="font-bold text-foreground">${data.costsAndFees.totalSwap.toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────────────────────
          SECTION 5: NET DAILY P&L
         ─────────────────────────────────────────────────────────────────────────── */}
      <div className={cn(CARD, "relative")}>
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-1.5 text-base font-bold text-foreground">
            <span>Net Daily P&L</span>
            <InfoIcon className="size-4 opacity-60" />
          </div>

          <div className="relative">
            <button
              onClick={() => setIsOverlayOpen(!isOverlayOpen)}
              className={cn(
                "h-8 px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-all relative",
                isOverlayOpen
                  ? "border-amber-500/50 bg-amber-500/10 text-amber-400"
                  : "border-border/50 bg-card/60 hover:bg-muted/40 text-foreground"
              )}
            >
              <span>Overlay</span>
              <ChevronDownIcon className={cn("size-3.5 transition-transform", isOverlayOpen && "rotate-180")} />
              {(showMa7 || showMa30 || showLinearReg || showMonthlyDividers) && (
                <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-amber-400" />
              )}
            </button>

            {/* Overlay Dropdown Popover */}
            {isOverlayOpen && (
              <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-border/70 bg-card/95 backdrop-blur-2xl p-4 shadow-2xl z-50 text-xs space-y-4">
                {/* 1. AVERAGES */}
                <div>
                  <div className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase mb-2">
                    Averages
                  </div>
                  <div className="space-y-2">
                    <label className="flex items-center justify-between cursor-pointer">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-purple-500" />
                        <span className="font-semibold text-foreground">7-Day MA</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={showMa7}
                        onChange={(e) => setShowMa7(e.target.checked)}
                        className="size-4 accent-amber-500 rounded cursor-pointer"
                      />
                    </label>

                    <label className="flex items-center justify-between cursor-pointer">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-amber-500" />
                        <span className="font-semibold text-foreground">30-Day MA</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={showMa30}
                        onChange={(e) => setShowMa30(e.target.checked)}
                        className="size-4 accent-amber-500 rounded cursor-pointer"
                      />
                    </label>

                    <label className="flex items-center justify-between cursor-pointer">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-cyan-500" />
                        <span className="font-semibold text-foreground">Linear Regression</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={showLinearReg}
                        onChange={(e) => setShowLinearReg(e.target.checked)}
                        className="size-4 accent-amber-500 rounded cursor-pointer"
                      />
                    </label>
                  </div>
                </div>

                {/* 2. STATISTICAL */}
                <div className="pt-2 border-t border-border/30">
                  <div className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase mb-2">
                    Statistical
                  </div>
                  <div className="space-y-2">
                    <label className="flex items-center justify-between cursor-pointer">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-blue-500" />
                        <span className="font-semibold text-foreground">Expected Range Band</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={showExpectedRange}
                        onChange={(e) => setShowExpectedRange(e.target.checked)}
                        className="size-4 accent-amber-500 rounded cursor-pointer"
                      />
                    </label>

                    <label className="flex items-center justify-between cursor-pointer">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-yellow-400" />
                        <span className="font-semibold text-foreground">Outlier Highlighting</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={showOutliers}
                        onChange={(e) => setShowOutliers(e.target.checked)}
                        className="size-4 accent-amber-500 rounded cursor-pointer"
                      />
                    </label>
                  </div>
                </div>

                {/* 3. VISUAL AIDS */}
                <div className="pt-2 border-t border-border/30">
                  <div className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase mb-2">
                    Visual Aids
                  </div>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="font-semibold text-foreground">Monthly Dividers</span>
                    <input
                      type="checkbox"
                      checked={showMonthlyDividers}
                      onChange={(e) => setShowMonthlyDividers(e.target.checked)}
                      className="size-4 accent-amber-500 rounded cursor-pointer"
                    />
                  </label>
                </div>

                {/* 4. X-AXIS DAYS */}
                <div className="pt-2 border-t border-border/30">
                  <div className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase mb-2">
                    X-Axis Days
                  </div>
                  <div className="space-y-2">
                    {(
                      [
                        { id: "trading", label: "Trading Days Only", desc: "Only days with trades" },
                        { id: "weekdays", label: "Weekdays (Mon–Fri)", desc: "Fills quiet weekdays with $0" },
                        { id: "calendar", label: "Calendar Days (Mon–Sun)", desc: "Every day incl. weekends" },
                      ] as const
                    ).map((mode) => (
                      <label key={mode.id} className="flex items-start gap-2.5 cursor-pointer group">
                        <input
                          type="radio"
                          name="xAxisMode"
                          checked={xAxisMode === mode.id}
                          onChange={() => setXAxisMode(mode.id)}
                          className="mt-0.5 accent-amber-500 cursor-pointer"
                        />
                        <div>
                          <div className="font-semibold text-foreground group-hover:text-amber-400 transition-colors">
                            {mode.label}
                          </div>
                          <div className="text-[10px] text-muted-foreground">{mode.desc}</div>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="h-64 w-full">
          <EvilComposedChart
            data={computedDailyPnlData.points}
            config={DYNAMIC_DAILY_CONFIG}
            className="h-64 w-full"
          >
            <EvilComposedChart.XAxis dataKey="date" />
            <EvilComposedChart.YAxis tickFormatter={(val) => `$${val}`} />
            <EvilComposedChart.Tooltip roundness="lg" />
            <EvilComposedChart.Bar
              dataKey="pnlPos"
              radius={4}
              barProps={{ stackId: "pnl", maxBarSize: 40 }}
            />
            <EvilComposedChart.Bar
              dataKey="pnlNeg"
              radius={4}
              barProps={{ stackId: "pnl", maxBarSize: 40 }}
            />
            {showMa7 && (
              <EvilComposedChart.Line
                dataKey="ma7"
                strokeVariant="dashed"
                curveType="monotone"
              />
            )}
            {showMa30 && (
              <EvilComposedChart.Line
                dataKey="ma30"
                strokeVariant="dashed"
                curveType="monotone"
              />
            )}
            {showLinearReg && (
              <EvilComposedChart.Line
                dataKey="linReg"
                strokeVariant="solid"
                curveType="linear"
              />
            )}
            <ReferenceLine
              y={0}
              strokeDasharray="3 3"
              stroke="#9ca3af"
              label={{ value: "Breakeven", position: "insideBottomRight", fill: "#9ca3af", fontSize: 10 }}
            />
            {showMonthlyDividers &&
              computedDailyPnlData.monthDividers.map((div) => (
                <ReferenceLine
                  key={div.date}
                  x={div.date}
                  strokeDasharray="3 3"
                  stroke="#4b5563"
                  label={{ value: div.monthLabel, position: "top", fill: "#9ca3af", fontSize: 10 }}
                />
              ))}
            {computedDailyPnlData.bestDayDate && (
              <ReferenceDot
                x={computedDailyPnlData.bestDayDate}
                y={computedDailyPnlData.bestDayVal}
                r={5}
                fill="#10b981"
                stroke="#047857"
                strokeWidth={2}
                label={{ value: "Best Day", position: "top", fill: "#10b981", fontSize: 10, fontWeight: "bold" }}
              />
            )}
            {computedDailyPnlData.worstDayDate && (
              <ReferenceDot
                x={computedDailyPnlData.worstDayDate}
                y={computedDailyPnlData.worstDayVal}
                r={5}
                fill="#f43f5e"
                stroke="#be123c"
                strokeWidth={2}
                label={{ value: "Worst Day", position: "bottom", fill: "#f43f5e", fontSize: 10, fontWeight: "bold" }}
              />
            )}
          </EvilComposedChart>
        </div>

        <div className="mt-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-400 font-medium flex items-center justify-between">
          <span>
            Need 20+ days for: <span className="font-bold">• 30-Day MA</span> (Have {data.dailyPnl.daysCount} days)
          </span>
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────────────────────
          SECTION 6: PERFORMANCE OVERVIEW MATRIX
         ─────────────────────────────────────────────────────────────────────────── */}
      <div className={CARD}>
        <h3 className="text-base font-bold text-foreground mb-6">Performance Overview</h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Col 1 */}
          <div className="space-y-6">
            <div>
              <span className="text-xs text-muted-foreground font-medium">Average Trade</span>
              <div className="flex justify-between items-baseline mt-1">
                <span className="text-xl font-extrabold text-emerald-500">
                  ${data.performanceOverview.avgTradeWin}
                </span>
                <span className="text-xl font-extrabold text-rose-500">
                  -${Math.abs(data.performanceOverview.avgTradeLoss)}
                </span>
              </div>
              <div className="flex justify-between text-[10px] text-muted-foreground mt-0.5">
                <span>Win</span>
                <span>Loss</span>
              </div>
            </div>

            <div className="pt-4 border-t border-border/30">
              <span className="text-xs text-muted-foreground font-medium">Best/Worst Trade</span>
              <div className="flex justify-between items-baseline mt-1">
                <span className="text-xl font-extrabold text-emerald-500">
                  ${data.performanceOverview.bestTrade}
                </span>
                <span className="text-xl font-extrabold text-rose-500">
                  -${Math.abs(data.performanceOverview.worstTrade)}
                </span>
              </div>
              <div className="flex justify-between text-[10px] text-muted-foreground mt-0.5">
                <span>Best</span>
                <span>Worst</span>
              </div>
            </div>
          </div>

          {/* Col 2 */}
          <div className="space-y-6">
            <div>
              <span className="text-xs text-muted-foreground font-medium">Weekly Performance</span>
              <div className="flex justify-between items-baseline mt-1">
                <span className="text-xl font-extrabold text-emerald-500">
                  ${data.performanceOverview.weeklyBest}
                </span>
                <span className="text-xl font-extrabold text-rose-500">
                  -${Math.abs(data.performanceOverview.weeklyWorst)}
                </span>
              </div>
              <div className="flex justify-between text-[10px] text-muted-foreground mt-0.5">
                <span>Best</span>
                <span>Worst</span>
              </div>
            </div>

            <div className="pt-4 border-t border-border/30">
              <span className="text-xs text-muted-foreground font-medium">Monthly Performance</span>
              <div className="flex justify-between items-baseline mt-1">
                <span className="text-xl font-extrabold text-emerald-500">
                  ${data.performanceOverview.monthlyBest}
                </span>
                <span className="text-xl font-extrabold text-rose-500">
                  -${Math.abs(data.performanceOverview.monthlyWorst)}
                </span>
              </div>
              <div className="flex justify-between text-[10px] text-muted-foreground mt-0.5">
                <span>Best</span>
                <span>Worst</span>
              </div>
            </div>
          </div>

          {/* Col 3 */}
          <div className="space-y-6">
            <div>
              <span className="text-xs text-muted-foreground font-medium">Average Streak</span>
              <div className="flex justify-between items-baseline mt-1">
                <span className="text-xl font-extrabold text-emerald-500">
                  {data.performanceOverview.avgStreakWin}
                </span>
                <span className="text-xl font-extrabold text-rose-500">
                  {data.performanceOverview.avgStreakLoss}
                </span>
              </div>
              <div className="flex justify-between text-[10px] text-muted-foreground mt-0.5">
                <span>Win</span>
                <span>Loss</span>
              </div>
            </div>

            <div className="pt-4 border-t border-border/30">
              <span className="text-xs text-muted-foreground font-medium">Max Streak</span>
              <div className="flex justify-between items-baseline mt-1">
                <span className="text-xl font-extrabold text-emerald-500">
                  {data.performanceOverview.maxStreakWin}
                </span>
                <span className="text-xl font-extrabold text-rose-500">
                  {data.performanceOverview.maxStreakLoss}
                </span>
              </div>
              <div className="flex justify-between text-[10px] text-muted-foreground mt-0.5">
                <span>Win</span>
                <span>Loss</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────────────────────
          SECTION 7: LONG/SHORT TRADES & RECENT TRADES
         ─────────────────────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Long/Short Card */}
        <div className={cn("lg:col-span-8", CARD)}>
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-1.5 text-base font-bold text-foreground">
              <span>Long/Short Trades</span>
              <InfoIcon className="size-4 opacity-60" />
            </div>

            <div className="flex items-center gap-1 bg-card/60 p-1 rounded-xl border border-border/50">
              {(["All", "Long", "Short"] as const).map((dir) => (
                <button
                  key={dir}
                  onClick={() => setDirectionFilter(dir)}
                  className={cn(
                    "px-3 py-1 rounded-lg text-xs font-semibold transition-all border",
                    directionFilter === dir
                      ? "bg-amber-500/10 text-amber-400 border-amber-500/25 shadow-xs"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  {dir}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            {/* Donut Gauge Arc */}
            <div className="md:col-span-4 flex flex-col items-center justify-center">
              <span className="text-xs text-muted-foreground font-medium">Total Trades</span>
              <div className="text-2xl font-black text-foreground mt-1 mb-2">
                {computedLongShortStats.totalTrades}
              </div>

              <div className="h-36 w-full relative flex items-center justify-center">
                <EvilPieChart
                  data={[
                    { name: "Win", value: computedLongShortStats.win.totalWinners },
                    { name: "Loss", value: computedLongShortStats.loss.totalLosers },
                  ]}
                  dataKey="value"
                  nameKey="name"
                  config={WIN_LOSS_CONFIG}
                  className="h-36 w-full"
                >
                  <EvilPieChart.Pie
                    startAngle={180}
                    endAngle={0}
                    innerRadius={55}
                    outerRadius={75}
                    paddingAngle={2}
                    isClickable
                    pieProps={{ cx: "50%", cy: "75%", isAnimationActive: false }}
                  />
                </EvilPieChart>
              </div>
            </div>

            {/* Win & Loss Stats Tables */}
            <div className="md:col-span-8 grid grid-cols-2 gap-4 text-xs">
              {/* Win Stats */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 font-bold text-foreground border-l-2 border-emerald-500 pl-2">
                  <span>Win Statistics</span>
                </div>
                <div className="space-y-2 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total Winners</span>
                    <span className="font-bold text-foreground">{computedLongShortStats.win.totalWinners}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Best Win</span>
                    <span className="font-bold text-foreground">
                      {computedLongShortStats.win.bestWin > 0 ? `$${computedLongShortStats.win.bestWin}` : "-"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Average Win</span>
                    <span className="font-bold text-foreground">
                      {computedLongShortStats.win.avgWin > 0 ? `$${computedLongShortStats.win.avgWin}` : "-"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Avg Win Duration</span>
                    <span className="font-bold text-foreground">{computedLongShortStats.win.avgWinDuration}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Avg Win Streak</span>
                    <span className="font-bold text-foreground">{computedLongShortStats.win.avgWinStreak}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Max Win Streak</span>
                    <span className="font-bold text-foreground">{computedLongShortStats.win.maxWinStreak.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {/* Loss Stats */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 font-bold text-foreground border-l-2 border-rose-500 pl-2">
                  <span>Loss Statistics</span>
                </div>
                <div className="space-y-2 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total Losers</span>
                    <span className="font-bold text-foreground">{computedLongShortStats.loss.totalLosers}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Worst Loss</span>
                    <span className="font-bold text-foreground">
                      {computedLongShortStats.loss.worstLoss < 0 ? `-$${Math.abs(computedLongShortStats.loss.worstLoss)}` : "-"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Average Loss</span>
                    <span className="font-bold text-foreground">
                      {computedLongShortStats.loss.avgLoss < 0 ? `-$${Math.abs(computedLongShortStats.loss.avgLoss)}` : "-"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Avg Loss Duration</span>
                    <span className="font-bold text-foreground">{computedLongShortStats.loss.avgLossDuration}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Avg Loss Streak</span>
                    <span className="font-bold text-foreground">{computedLongShortStats.loss.avgLossStreak}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Max Loss Streak</span>
                    <span className="font-bold text-foreground">{computedLongShortStats.loss.maxLossStreak.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Recent Trades / Open Trades Card */}
        <div className={cn("lg:col-span-4", CARD, "flex flex-col justify-between")}>
          <div>
            <div className="flex items-center gap-1 bg-card/60 p-1 rounded-xl border border-border/50 w-fit mb-4">
              <button
                onClick={() => setTradesTab("recent")}
                className={cn(
                  "px-3 py-1 rounded-lg text-xs font-semibold transition-all border",
                  tradesTab === "recent"
                    ? "bg-amber-500/10 text-amber-400 border-amber-500/25 shadow-xs"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                Recent Trades
              </button>
              <button
                onClick={() => setTradesTab("open")}
                className={cn(
                  "px-3 py-1 rounded-lg text-xs font-semibold transition-all border",
                  tradesTab === "open"
                    ? "bg-amber-500/10 text-amber-400 border-amber-500/25 shadow-xs"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                Open Trades
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-muted-foreground border-b border-border/30 pb-2">
                    <th className="pb-2 font-medium">{tradesTab === "recent" ? "Close date" : "Open date"}</th>
                    <th className="pb-2 font-medium">Symbol</th>
                    <th className="pb-2 font-medium text-right">P&L</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/20">
                  {currentTableRows.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-8 text-center text-muted-foreground text-xs font-medium">
                        No {tradesTab === "recent" ? "recent" : "open"} trades
                      </td>
                    </tr>
                  ) : (
                    currentTableRows.map((t) => (
                      <tr key={t.id} className="hover:bg-muted/10 transition-colors">
                        <td className="py-2.5 font-mono text-[11px] text-muted-foreground">{t.date}</td>
                        <td className="py-2.5 font-semibold text-foreground">{t.symbol}</td>
                        <td
                          className={cn(
                            "py-2.5 font-bold text-right",
                            t.pnl >= 0 ? "text-emerald-500" : "text-rose-500"
                          )}
                        >
                          {t.pnl >= 0 ? `$${t.pnl}` : `-$${Math.abs(t.pnl)}`}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────────────────────
          SECTION 8: 3 RADAR CHART CARDS ROW
         ─────────────────────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Radar 1: WEEKDAY */}
        <div className={cn(CARD, "flex flex-col justify-between")}>
          <div>
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-foreground uppercase tracking-wider">
                <span>WEEKDAY</span>
                <InfoIcon className="size-3.5 opacity-60" />
              </div>
              <div className="flex items-center gap-1 bg-card/60 p-0.5 rounded-lg border border-border/40 text-[10px]">
                <button className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 font-semibold">Stats</button>
                <button className="px-2 py-0.5 text-muted-foreground">None</button>
              </div>
            </div>
            <p className="text-xs font-semibold text-emerald-500">{data.radars.weekday.subtitle}</p>

            <div className="h-56 my-2">
              <EvilRadarChart
                data={data.radars.weekday.data}
                config={RADAR_WEEKDAY_CONFIG}
                className="h-56 w-full"
              >
                <EvilRadarChart.PolarGrid gridType="polygon" strokeOpacity={0.2} strokeDasharray="3 3" />
                <EvilRadarChart.PolarAngleAxis dataKey="label" tick={{ fill: "currentColor", fontSize: 11 }} />
                <EvilRadarChart.PolarRadiusAxis tick={false} axisLine={false} domain={[0, "auto"]} />
                <EvilRadarChart.Tooltip roundness="lg" />
                <EvilRadarChart.Radar
                  dataKey="value"
                  variant="filled"
                  fillOpacity={0.25}
                  isGlowing
                  isClickable
                  radarProps={{ isAnimationActive: false }}
                >
                  <EvilRadarChart.Dot variant="colored-border" />
                  <EvilRadarChart.ActiveDot variant="default" />
                </EvilRadarChart.Radar>
              </EvilRadarChart>
            </div>
          </div>

          <div className="grid grid-cols-2 text-center text-xs pt-3 border-t border-border/30">
            <div>
              <span className="text-[10px] text-muted-foreground uppercase">BEST</span>
              <div className="font-bold text-emerald-500 text-[11px] mt-0.5">{data.radars.weekday.best}</div>
            </div>
            <div>
              <span className="text-[10px] text-muted-foreground uppercase">WORST</span>
              <div className="font-bold text-rose-500 text-[11px] mt-0.5">{data.radars.weekday.worst}</div>
            </div>
          </div>
        </div>

        {/* Radar 2: SESSION PROFIT */}
        <div className={cn(CARD, "flex flex-col justify-between")}>
          <div>
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-foreground uppercase tracking-wider">
                <span>SESSION PROFIT</span>
                <InfoIcon className="size-3.5 opacity-60" />
              </div>
              <div className="flex items-center gap-1 bg-card/60 p-0.5 rounded-lg border border-border/40 text-[10px]">
                <button className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 font-semibold">Stats</button>
                <button className="px-2 py-0.5 text-muted-foreground">None</button>
              </div>
            </div>
            <p className="text-xs font-semibold text-amber-400">{data.radars.session.subtitle}</p>

            <div className="h-56 my-2">
              <EvilRadarChart
                data={data.radars.session.data}
                config={RADAR_SESSION_CONFIG}
                className="h-56 w-full"
              >
                <EvilRadarChart.PolarGrid gridType="polygon" strokeOpacity={0.2} strokeDasharray="3 3" />
                <EvilRadarChart.PolarAngleAxis dataKey="label" tick={{ fill: "currentColor", fontSize: 11 }} />
                <EvilRadarChart.PolarRadiusAxis tick={false} axisLine={false} domain={[0, "auto"]} />
                <EvilRadarChart.Tooltip roundness="lg" />
                <EvilRadarChart.Radar
                  dataKey="value"
                  variant="filled"
                  fillOpacity={0.25}
                  isGlowing
                  isClickable
                  radarProps={{ isAnimationActive: false }}
                >
                  <EvilRadarChart.Dot variant="colored-border" />
                  <EvilRadarChart.ActiveDot variant="default" />
                </EvilRadarChart.Radar>
              </EvilRadarChart>
            </div>
          </div>

          <div className="grid grid-cols-2 text-center text-xs pt-3 border-t border-border/30">
            <div>
              <span className="text-[10px] text-muted-foreground uppercase">BEST</span>
              <div className="font-bold text-emerald-500 text-[11px] mt-0.5">{data.radars.session.best}</div>
            </div>
            <div>
              <span className="text-[10px] text-muted-foreground uppercase">WORST</span>
              <div className="font-bold text-rose-500 text-[11px] mt-0.5">{data.radars.session.worst}</div>
            </div>
          </div>
        </div>

        {/* Radar 3: PAIRS */}
        <div className={cn(CARD, "flex flex-col justify-between")}>
          <div>
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-foreground uppercase tracking-wider">
                <span>PAIRS</span>
                <InfoIcon className="size-3.5 opacity-60" />
              </div>
              <div className="flex items-center gap-1 bg-card/60 p-0.5 rounded-lg border border-border/40 text-[10px]">
                <button className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 font-semibold">Stats</button>
                <button className="px-2 py-0.5 text-muted-foreground">None</button>
              </div>
            </div>
            <p className="text-xs font-semibold text-purple-500">{data.radars.pairs.subtitle}</p>

            <div className="h-56 my-2">
              <EvilRadarChart
                data={data.radars.pairs.data}
                config={RADAR_PAIRS_CONFIG}
                className="h-56 w-full"
              >
                <EvilRadarChart.PolarGrid gridType="polygon" strokeOpacity={0.2} strokeDasharray="3 3" />
                <EvilRadarChart.PolarAngleAxis dataKey="label" tick={{ fill: "currentColor", fontSize: 11 }} />
                <EvilRadarChart.PolarRadiusAxis tick={false} axisLine={false} domain={[0, "auto"]} />
                <EvilRadarChart.Tooltip roundness="lg" />
                <EvilRadarChart.Radar
                  dataKey="value"
                  variant="filled"
                  fillOpacity={0.25}
                  isGlowing
                  isClickable
                  radarProps={{ isAnimationActive: false }}
                >
                  <EvilRadarChart.Dot variant="colored-border" />
                  <EvilRadarChart.ActiveDot variant="default" />
                </EvilRadarChart.Radar>
              </EvilRadarChart>
            </div>
          </div>

          <div className="grid grid-cols-2 text-center text-xs pt-3 border-t border-border/30">
            <div>
              <span className="text-[10px] text-muted-foreground uppercase">BEST</span>
              <div className="font-bold text-emerald-500 text-[11px] mt-0.5">{data.radars.pairs.best}</div>
            </div>
            <div>
              <span className="text-[10px] text-muted-foreground uppercase">WORST</span>
              <div className="font-bold text-purple-500 text-[11px] mt-0.5">{data.radars.pairs.worst}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
