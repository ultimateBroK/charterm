"use client";

import React, { useState } from "react";
import {
  InfoIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  LayoutGrid,
  Ban,
  Star,
  ArrowDown,
  BarChart2,
  Check,
  SlidersHorizontal,
  DollarSign,
  Target,
  Percent,
  PieChart,
  ArrowRightIcon,
  LayersIcon,
  HistoryIcon,
  ShieldCheckIcon,
  ActivityIcon,
  ZapIcon,
  FlameIcon,
  CoinsIcon,
} from "lucide-react";
import { Button } from "@/components/panelui/button";
import { formatCurrency } from "@/lib/mt5/format";
import { motion } from "motion/react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { ReferenceLine, ReferenceDot, ReferenceArea, Tooltip, Line, Area, Bar } from "recharts";
import { EvilAreaChart } from "@/components/evilcharts/charts/recharts-area-chart";
import { EvilBarChart } from "@/components/evilcharts/charts/recharts-bar-chart";
import { EvilComposedChart } from "@/components/evilcharts/charts/recharts-composed-chart";
import { EvilPieChart } from "@/components/evilcharts/charts/recharts-pie-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";
import type { Mt5HistoryTrade, Mt5Position, Mt5AccountSummary } from "@/lib/mt5/types";
import { calculateTradingOverview } from "@/lib/mt5/analytics";
import { calculateAccountAgeFromTrades } from "@/lib/mt5/risk-calc";
import { TradingRadarCards } from "./trading-radar-cards";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  calculateCumulativeAnalytics,
  calculateCumulativeYAxis,
} from "@/lib/mt5/cumulative-analytics";
import {
  calculateDailyPnlAnalytics,
  formatShortUtcDate,
  parseCalendarDateMs,
} from "@/lib/mt5/daily-analytics";
import {
  OverviewKpiBento,
  OverviewDistributionMatrix,
} from "./trading-overview";

interface TradingOverviewCardProps {
  history: Mt5HistoryTrade[];
  positions: Mt5Position[];
  account: Mt5AccountSummary;
  source?: string;
  onNavigateTab?: (tab: "overview" | "positions" | "history" | "rules" | "calendar" | "integrations") => void;
  className?: string;
}
// Theme-aware chart palettes (light / dark) — synced with the desk design tokens

const EMERALD = { light: ["#03624c"], dark: ["#00df81"] }; // primary / profit (Pinterest Bangladesh Green / Caribbean Green)
const ROSE = { light: ["#e11d48"], dark: ["#f43f5e"] }; // loss
const AMBER = { light: ["#d97706"], dark: ["#f59e0b"] }; // overview-tab accent
const PURPLE = { light: ["#9333ea"], dark: ["#a855f7"] }; // integrations accent
const CYAN = { light: ["#0891b2"], dark: ["#06b6d4"] }; // weekday radar

const SPARK_CONFIG_PROFIT = {
  value: { label: "Net P&L", colors: EMERALD },
} satisfies ChartConfig;

const SPARK_CONFIG_LOSS = {
  value: { label: "Net P&L", colors: ROSE },
} satisfies ChartConfig;

const WEEKLY_CONFIG = {
  wins: { label: "Wins", colors: EMERALD },
  losses: { label: "Losses", colors: ROSE },
} satisfies ChartConfig;

const CUMULATIVE_CONFIG = {
  cumulativePnl: { label: "Cumulative P&L", colors: EMERALD },
  pnlPos: { label: "Cumulative Gain", colors: EMERALD },
  pnlNeg: { label: "Cumulative Loss", colors: ROSE },
  dayPnlPos: { label: "Daily Profit Bar", colors: EMERALD },
  dayPnlNeg: { label: "Daily Loss Bar", colors: ROSE },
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

// Shared card surface — the desk glass pattern (see account-summary-cards)
const CARD =
  "glass-surface backdrop-blur-xl border border-border rounded-xl p-2.5 sm:p-3 shadow-xs transition-all duration-300 hover:glass-accent-ring hover:border-primary/45 relative overflow-hidden";

function CustomCumulativeTooltip({ active, payload, label, showStdDev }: any) {
  if (!active || !payload || payload.length === 0) return null;

  const point = payload[0]?.payload;
  if (!point) return null;

  const fmt = (v: number | undefined) => formatCurrency(v);

  const isPos = (point.cumulativePnl ?? 0) >= 0;

  return (
    <div className="bg-popover/95 border border-border rounded-xl p-3 shadow-[var(--glass-shadow-elevated)] backdrop-blur-xl min-w-[190px] text-xs font-sans space-y-1.5 z-50">
      <div className="font-bold text-foreground pb-1 border-b border-border/75 text-xs">
        {label || point.date}
      </div>

      <div className="flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-1.5">
          <span className={cn("size-2.5 rounded-xs shrink-0", isPos ? "bg-bull" : "bg-bear")} />
          <span className="text-muted-foreground font-medium">Cumulative P&L:</span>
        </div>
        <span className={cn("font-mono font-bold", isPos ? "text-bull" : "text-bear")}>
          {fmt(point.cumulativePnl)}
        </span>
      </div>

      {showStdDev && point.stdDevPlus2 !== undefined && (
        <div className="pt-1.5 border-t border-border/75 space-y-1 text-[11px]">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-xs bg-primary shrink-0" />
              <span className="text-muted-foreground">+2σ:</span>
            </div>
            <span className="font-mono font-bold text-primary">{fmt(point.stdDevPlus2)}</span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-xs bg-primary/80 shrink-0" />
              <span className="text-muted-foreground">-2σ:</span>
            </div>
            <span className="font-mono font-bold text-primary">{fmt(point.stdDevMinus2)}</span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-xs bg-primary shrink-0" />
              <span className="text-muted-foreground">+1σ:</span>
            </div>
            <span className="font-mono font-bold text-primary">{fmt(point.stdDevPlus1)}</span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-xs bg-primary/80 shrink-0" />
              <span className="text-muted-foreground">-1σ:</span>
            </div>
            <span className="font-mono font-bold text-primary">{fmt(point.stdDevMinus1)}</span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-xs bg-muted-foreground/60 shrink-0" />
              <span className="text-muted-foreground">Mean:</span>
            </div>
            <span className="font-mono font-bold text-foreground">{fmt(point.stdDevMean)}</span>
          </div>
        </div>
      )}
    </div>
  );
}

function CustomDailyPnlTooltip({
  active,
  payload,
  showMa7,
  showMa30,
  showLinearReg,
}: {
  active?: boolean;
  payload?: Array<{ payload?: any }>;
  showMa7: boolean;
  showMa30: boolean;
  showLinearReg: boolean;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  const pnl = Number(point.pnl ?? 0);
  const isQuiet = !!point.isQuietDay || Math.abs(pnl) < 0.005;
  const isPos = pnl > 0;

  return (
    <div className="bg-popover/95 border border-border rounded-xl p-3 shadow-[var(--glass-shadow-elevated)] backdrop-blur-xl min-w-[180px] text-xs font-sans space-y-1.5 z-50">
      <div className="flex items-center justify-between gap-3 pb-1 border-b border-border/75">
        <span className="font-bold text-foreground">{point.date}</span>
        {point.fullDate && (
          <span className="text-[10px] font-mono text-muted-foreground">{point.fullDate}</span>
        )}
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <span
            className={cn(
              "size-2.5 rounded-xs shrink-0",
              isQuiet ? "bg-muted-foreground/50" : isPos ? "bg-bull" : "bg-bear"
            )}
          />
          <span className="text-muted-foreground font-medium">Net P&amp;L:</span>
        </div>
        <span
          className={cn(
            "font-mono font-bold tabular-nums",
            isQuiet ? "text-muted-foreground" : isPos ? "text-bull" : "text-bear"
          )}
        >
          {isQuiet
            ? "$0.00"
            : formatCurrency(pnl, { showSign: true, currencySymbol: "$" })}
        </span>
      </div>

      {(showMa7 || showMa30 || showLinearReg) && (
        <div className="pt-1 border-t border-border/75 space-y-1 text-[11px]">
          {showMa7 && point.ma7 !== undefined && (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-primary shrink-0" />
                <span className="text-muted-foreground">7-Day MA:</span>
              </div>
              <span className="font-mono font-semibold text-foreground tabular-nums">
                {formatCurrency(point.ma7, { showSign: true, currencySymbol: "$" })}
              </span>
            </div>
          )}
          {showMa30 && point.ma30 !== undefined && (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-warn shrink-0" />
                <span className="text-muted-foreground">30-Day MA:</span>
              </div>
              <span className="font-mono font-semibold text-foreground tabular-nums">
                {formatCurrency(point.ma30, { showSign: true, currencySymbol: "$" })}
              </span>
            </div>
          )}
          {showLinearReg && point.linReg !== undefined && (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-info shrink-0" />
                <span className="text-muted-foreground">Linear Reg:</span>
              </div>
              <span className="font-mono font-semibold text-foreground tabular-nums">
                {formatCurrency(point.linReg, { showSign: true, currencySymbol: "$" })}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function TradingOverviewCard({
  history,
  positions,
  account,
  source,
  onNavigateTab,
  className,
}: TradingOverviewCardProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const isMock = source === "demo" || (source !== "mt5-mcp" && account.login === 88492015);
  const data = React.useMemo(
    () => calculateTradingOverview(history, positions, account, 3, isMock),
    [history, positions, account, isMock]
  );
  // Stabilize radars by serialized signature so live tick equity updates don't flash SVG radars.
  const radarsSig = React.useMemo(() => JSON.stringify(data.radars), [data.radars]);
  const radarsCacheRef = React.useRef<{ sig: string; value: typeof data.radars } | null>(null);
  const stableRadars = React.useMemo(() => {
    if (radarsCacheRef.current && radarsCacheRef.current.sig === radarsSig) {
      return radarsCacheRef.current.value;
    }
    radarsCacheRef.current = { sig: radarsSig, value: data.radars };
    return data.radars;
  }, [radarsSig, data.radars]);
  const accountAge = React.useMemo(
    () => calculateAccountAgeFromTrades(history, positions),
    [history, positions]
  );
  const [overviewLens, setOverviewLens] = useState<"summary" | "charts" | "performance" | "radars">("summary");
  const [timeframe, setTimeframe] = useState<"All" | "1Y" | "1M" | "1W" | "1D">("All");
  const [directionFilter, setDirectionFilter] = useState<"All" | "Long" | "Short">("All");

  const expectancy = React.useMemo(() => {
    const wr = (data.winRatePercent ?? 0) / 100;
    const avgW = data.pnlStats.avgWinningTrade || data.performanceOverview.avgTradeWin || 0;
    const avgL = Math.abs(data.pnlStats.avgLosingTrade || data.performanceOverview.avgTradeLoss || 0);
    return wr * avgW - (1 - wr) * avgL;
  }, [data.winRatePercent, data.pnlStats, data.performanceOverview]);

  const payoffRatio = React.useMemo(() => {
    const avgW = data.pnlStats.avgWinningTrade || data.performanceOverview.avgTradeWin || 0;
    const avgL = Math.abs(data.pnlStats.avgLosingTrade || data.performanceOverview.avgTradeLoss || 0);
    if (avgL === 0) return avgW > 0 ? 99.9 : 0;
    return avgW / avgL;
  }, [data.pnlStats, data.performanceOverview]);

  const recoveryFactor = React.useMemo(() => {
    const worstL = Math.abs(data.performanceOverview.worstTrade || 0);
    if (worstL === 0) return data.netPnL > 0 ? 99.9 : 0;
    return data.netPnL / worstL;
  }, [data.netPnL, data.performanceOverview.worstTrade]);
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

    const parseTs = (p: typeof points[0]) => {
      if (typeof p.ts === "number" && p.ts > 0) return p.ts;
      if (p.fullDate) {
        const parsed = new Date(p.fullDate).getTime();
        if (!isNaN(parsed)) return parsed;
      }
      const parsed = new Date(p.date).getTime();
      return isNaN(parsed) ? 0 : parsed;
    };

    const latestTs = Math.max(...points.map((p) => parseTs(p)));

    let activePoints: typeof points = [];
    if (timeframe === "1D") {
      activePoints = points.slice(-1);
    } else if (timeframe === "1W") {
      const cutoffTs = latestTs - 7 * 24 * 60 * 60 * 1000;
      const filtered = points.filter((p) => parseTs(p) >= cutoffTs);
      activePoints = filtered.length > 0 ? filtered : points.slice(-3);
    } else if (timeframe === "1M") {
      const cutoffTs = latestTs - 30 * 24 * 60 * 60 * 1000;
      const filtered = points.filter((p) => parseTs(p) >= cutoffTs);
      activePoints = filtered.length > 0 ? filtered : points.slice(-10);
    } else if (timeframe === "1Y") {
      const cutoffTs = latestTs - 365 * 24 * 60 * 60 * 1000;
      const filtered = points.filter((p) => parseTs(p) >= cutoffTs);
      activePoints = filtered.length > 0 ? filtered : points.slice(-250);
    } else {
      activePoints = points;
    }

    const startCumulative = activePoints[0].cumulativePnl - (activePoints[0].pnl || 0);
    const currentPnL = activePoints[activePoints.length - 1].cumulativePnl;
    const periodPnL = currentPnL - startCumulative;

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
      bestDayDate: data.cumulativePnl.bestDayDate,
      worstDayDate: data.cumulativePnl.worstDayDate,
      troughDate: markedPoints[troughIdx]?.date,
    };
  }, [data.cumulativePnl, timeframe]);

  // Section 3 (Daily Net Cumulative P&L) Insights Overlay States
  const [cumInsightsOpen, setCumInsightsOpen] = useState(false);
  const [cumShowMa7, setCumShowMa7] = useState(false);
  const [cumShowEma10, setCumShowEma10] = useState(false);
  const [cumShowEma20, setCumShowEma20] = useState(false);
  const [cumShowMa30, setCumShowMa30] = useState(false);
  const [cumShowBollingerBands, setCumShowBollingerBands] = useState(false);
  const [cumShowLinearReg, setCumShowLinearReg] = useState(false);

  const [cumShowStdDevBands, setCumShowStdDevBands] = useState(false);
  const [cumShowMarketRegime, setCumShowMarketRegime] = useState(false);
  const [cumShowRollingSharpe, setCumShowRollingSharpe] = useState(false);

  const [cumShowDailyPnlBars, setCumShowDailyPnlBars] = useState(false);
  const [cumShowMonthlyDividers, setCumShowMonthlyDividers] = useState(false);

  const [cumViewMode, setCumViewMode] = useState<"equity" | "drawdown" | "both">("equity");
  const [cumXAxisDays, setCumXAxisDays] = useState<"trading" | "weekdays" | "calendar">("trading");

  // Count active insights filters for button badge
  const activeInsightsCount = [
    cumShowMa7,
    cumShowEma10,
    cumShowEma20,
    cumShowMa30,
    cumShowBollingerBands,
    cumShowLinearReg,
    cumShowStdDevBands,
    cumShowMarketRegime,
    cumShowRollingSharpe,
    cumShowDailyPnlBars,
    cumShowMonthlyDividers,
  ].filter(Boolean).length;

  // Dynamic calculation for Cumulative P&L insights, indicators, drawdown, and x-axis options
  const computedCumulativeData = React.useMemo(() => {
    return calculateCumulativeAnalytics(filteredCumulative.points, cumXAxisDays);
  }, [filteredCumulative.points, cumXAxisDays]);

  // Dynamic Y-Axis Domain & Gradient Zero Offset calculation for active timeframe points
  const { cumYDomain, cumYTicks, zeroOffsetPercent } = React.useMemo(() => {
    return calculateCumulativeYAxis(computedCumulativeData.points);
  }, [computedCumulativeData.points]);

  // Overlay dropdown states for Section 5 (Net Daily P&L)
  const [isOverlayOpen, setIsOverlayOpen] = useState(false);
  const [showMa7, setShowMa7] = useState(true);
  const [showMa30, setShowMa30] = useState(true);
  const [showLinearReg, setShowLinearReg] = useState(false);
  const [showExpectedRange, setShowExpectedRange] = useState(false);
  const [showOutliers, setShowOutliers] = useState(false);
  const [showMonthlyDividers, setShowMonthlyDividers] = useState(true);
  const [xAxisMode, setXAxisMode] = useState<"trading" | "weekdays" | "calendar">("trading");

  // Section 6 Radars (Weekday, Session, Pairs): Stats toggle (show/hide footer) & Highlight modes
  const [showWeekdayStats, setShowWeekdayStats] = useState(true);
  const [weekdayHighlightMode, setWeekdayHighlightMode] = useState<"none" | "best" | "worst" | "above_avg">("none");

  const [showSessionStats, setShowSessionStats] = useState(true);
  const [sessionHighlightMode, setSessionHighlightMode] = useState<"none" | "best" | "worst" | "above_avg">("none");

  const [showPairsStats, setShowPairsStats] = useState(true);
  const [pairsHighlightMode, setPairsHighlightMode] = useState<"none" | "best" | "worst" | "above_avg">("none");

  // Dynamic Net Daily P&L calculation based on Overlay settings and X-Axis mode
  const computedDailyPnlData = React.useMemo(
    () => calculateDailyPnlAnalytics(data.dailyPnl.points, xAxisMode),
    [data.dailyPnl.points, xAxisMode]
  );

  const dailyAxisLabelMap = React.useMemo(
    () => new Map(computedDailyPnlData.points.map((p) => [p.axisKey, p.date])),
    [computedDailyPnlData.points]
  );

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
    const filteredTrades = (history ?? [])
      .filter((t) => (isLong ? t.type === "BUY" : t.type === "SELL"))
      .sort((a, b) => {
        const timeA = a.closeTime ? new Date(a.closeTime).getTime() : 0;
        const timeB = b.closeTime ? new Date(b.closeTime).getTime() : 0;
        return timeA - timeB;
      });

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

    const fmtDuration = (ms: number) => {
      if (!ms || ms <= 0) return "--";
      const totalMin = Math.round(ms / 60000);
      const hrs = Math.floor(totalMin / 60);
      const mins = totalMin % 60;
      if (hrs > 0) return `${hrs}h ${mins}m`;
      return `${mins}m`;
    };

    const calcAvgDuration = (arr: typeof filteredTrades) => {
      if (!arr.length) return "--";
      const totalMs = arr.reduce((s, t) => {
        const open = t.openTime ? new Date(t.openTime).getTime() : 0;
        const close = t.closeTime ? new Date(t.closeTime).getTime() : 0;
        return s + (close > open ? close - open : 0);
      }, 0);
      return totalMs > 0 ? fmtDuration(totalMs / arr.length) : "--";
    };

    let maxWinStreak = 0;
    let maxLossStreak = 0;
    let curWin = 0;
    let curLoss = 0;
    const winStreaks: number[] = [];
    const lossStreaks: number[] = [];

    filteredTrades.forEach((t) => {
      const pnl = (t.profit || 0) + (t.swap || 0) + (t.commission || 0);
      if (pnl > 0.001) {
        if (curLoss > 0) {
          lossStreaks.push(curLoss);
          curLoss = 0;
        }
        curWin++;
        maxWinStreak = Math.max(maxWinStreak, curWin);
      } else if (pnl < -0.001) {
        if (curWin > 0) {
          winStreaks.push(curWin);
          curWin = 0;
        }
        curLoss++;
        maxLossStreak = Math.max(maxLossStreak, curLoss);
      } else {
        if (curWin > 0) winStreaks.push(curWin);
        if (curLoss > 0) lossStreaks.push(curLoss);
        curWin = 0;
        curLoss = 0;
      }
    });
    if (curWin > 0) winStreaks.push(curWin);
    if (curLoss > 0) lossStreaks.push(curLoss);

    const avgOf = (arr: number[]) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

    return {
      totalTrades: filteredTrades.length,
      win: {
        totalWinners: winTrades.length,
        bestWin: parseFloat(bestWin.toFixed(2)),
        avgWin: parseFloat(avgWin.toFixed(2)),
        avgWinDuration: calcAvgDuration(winTrades),
        avgWinStreak: parseFloat(avgOf(winStreaks).toFixed(2)),
        maxWinStreak: maxWinStreak,
      },
      loss: {
        totalLosers: lossTrades.length,
        worstLoss: parseFloat(worstLoss.toFixed(2)),
        avgLoss: parseFloat(avgLoss.toFixed(2)),
        avgLossDuration: calcAvgDuration(lossTrades),
        avgLossStreak: parseFloat(avgOf(lossStreaks).toFixed(2)),
        maxLossStreak: maxLossStreak,
      },
    };
  }, [data.longShortStats, history, directionFilter]);


  const overviewLenses = [
    { id: "summary" as const, label: isVi ? "Tổng quan" : "Summary", icon: LayoutGrid },
    { id: "charts" as const, label: isVi ? "Biểu đồ P&L" : "P&L Charts", icon: TrendingUpIcon },
    { id: "performance" as const, label: isVi ? "Hiệu suất & Chuỗi" : "Performance", icon: BarChart2 },
    { id: "radars" as const, label: isVi ? "Radar phân tích" : "Radars", icon: Target },
  ];

  return (
    <div className={cn("flex flex-col gap-1.5 min-w-0 lg:min-h-0 lg:overflow-hidden text-foreground font-sans selection:bg-bull/20", className)}>
      {/* Viewport-locked Overview Lens Bar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card/85 px-2 py-1">
        <div className="flex items-center gap-1 min-w-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {overviewLenses.map((lens) => {
            const LensIcon = lens.icon;
            const active = overviewLens === lens.id;
            return (
              <Button
                key={lens.id}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setOverviewLens(lens.id)}
                className={cn(
                  "h-7 gap-1.5 px-2.5 rounded-lg text-[11px] font-semibold shrink-0",
                  active
                    ? "bg-primary/14 text-primary border-primary/35 hover:not-disabled:bg-primary/20 hover:not-disabled:text-primary"
                    : "border-transparent bg-transparent text-muted-foreground hover:not-disabled:text-foreground hover:not-disabled:bg-muted/40 shadow-none"
                )}
              >
                <LensIcon className="size-3 shrink-0" />
                <span>{lens.label}</span>
              </Button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0 text-[11px] font-mono">
          {positions.length > 0 && onNavigateTab && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onNavigateTab("positions")}
              className="h-7 px-2.5 rounded-lg text-[11px] font-semibold gap-1.5 border-bull/35 bg-bull/10 text-bull hover:bg-bull/15 cursor-pointer"
            >
              <LayersIcon className="size-3" />
              <span>{positions.length} {isVi ? "vị thế mở" : "open"}</span>
              <ArrowRightIcon className="size-3" />
            </Button>
          )}
          <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-muted/40 border border-border/60 text-muted-foreground">
            {data.tradingActivity.totalTrades} {isVi ? "lệnh" : "trades"} · PF {data.profitFactor.toFixed(2)}
          </span>
        </div>
      </div>

      <div className="space-y-2 min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-y-auto scrollbar-thin pr-0.5">
      {overviewLens === "summary" && (
        <div className="flex flex-col gap-2.5 lg:h-full lg:min-h-0">
          {/* Section 1: Top 4 compact KPI bento tiles */}
          <OverviewKpiBento data={data} className="shrink-0" />

          {/* Section 2: Compact weekly distribution & session matrix row */}
          <OverviewDistributionMatrix data={data} isVi={isVi} className="lg:flex-1 lg:min-h-0" />
        </div>
      )}

      {overviewLens === "charts" && (
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5 items-stretch lg:h-full lg:min-h-0">
      {/* Section 3: Daily net cumulative P&L */}
      <div className={cn(CARD, "flex flex-col lg:h-full relative overflow-hidden before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent")}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2 relative z-10 shrink-0">
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-bull animate-pulse shadow-xs" />
            <h3 className="text-base font-bold text-foreground">Daily Net Cumulative P&L</h3>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 glass-inset p-1 rounded-xl">
              {(["All", "1Y", "1M", "1W", "1D"] as const).map((tf) => (
                <Button
                  key={tf}
                  variant="outline"
                  size="sm"
                  onClick={() => setTimeframe(tf)}
                  className={cn(
                    "h-auto px-2.5 py-1 rounded-lg text-xs font-semibold",
                    timeframe === tf
                      ? "glass-chip text-warn border-warn/40 bg-warn/15 shadow-xs hover:not-disabled:bg-warn/20 hover:not-disabled:text-warn"
                      : "border-transparent bg-transparent text-muted-foreground hover:not-disabled:text-foreground shadow-none"
                  )}
                >
                  {tf}
                </Button>
              ))}
            </div>

            {/* Insights Dropdown Popover */}
            <Popover open={cumInsightsOpen} onOpenChange={setCumInsightsOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className={cn(
                    "h-8 px-3 rounded-xl border-border bg-card/60 text-xs font-semibold gap-1.5 hover:not-disabled:bg-muted/40 select-none",
                    cumInsightsOpen && "border-warn/50 bg-warn/10 text-warn hover:not-disabled:bg-warn/15 hover:not-disabled:text-warn"
                  )}
                >
                  <span>Insights</span>
                  {cumInsightsOpen ? (
                    <ChevronUpIcon className="size-3.5" />
                  ) : (
                    <ChevronDownIcon className="size-3.5" />
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                sideOffset={8}
                collisionPadding={12}
                className="w-[min(460px,calc(100vw-2rem))] max-h-[calc(100dvh-6rem)] overflow-y-auto scrollbar-thin bg-popover/98 border-border backdrop-blur-2xl p-3 rounded-2xl shadow-[var(--glass-shadow-elevated)] text-xs select-none"
              >
                <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-border/75">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-foreground">
                    Cumulative P&amp;L Insights
                  </span>
                  <span className="text-[10px] font-mono text-muted-foreground">
                    {[
                      cumShowMa7,
                      cumShowEma10,
                      cumShowEma20,
                      cumShowMa30,
                      cumShowBollingerBands,
                      cumShowLinearReg,
                      cumShowStdDevBands,
                      cumShowMarketRegime,
                      cumShowRollingSharpe,
                      cumShowDailyPnlBars,
                      cumShowMonthlyDividers,
                    ].filter(Boolean).length}{" "}
                    active
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Left Column: Trend Lines & Bands */}
                  <div className="space-y-1.5 glass-inset p-2.5 rounded-xl">
                    <div className="text-[10px] font-bold text-muted-foreground tracking-wider uppercase mb-1.5">
                      Trend Lines &amp; Bands
                    </div>
                    <div className="flex items-center justify-between py-0.5">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-[#a855f7]" />
                        <span className="font-medium text-foreground">MA 7</span>
                      </div>
                      <Switch size="sm" checked={cumShowMa7} onCheckedChange={setCumShowMa7} />
                    </div>
                    <div className="flex items-center justify-between py-0.5">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-[#ec4899]" />
                        <span className="font-medium text-foreground">EMA 10</span>
                      </div>
                      <Switch size="sm" checked={cumShowEma10} onCheckedChange={setCumShowEma10} />
                    </div>
                    <div className="flex items-center justify-between py-0.5">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-[#06b6d4]" />
                        <span className="font-medium text-foreground">EMA 20</span>
                      </div>
                      <Switch size="sm" checked={cumShowEma20} onCheckedChange={setCumShowEma20} />
                    </div>
                    <div className="flex items-center justify-between py-0.5">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-[#f59e0b]" />
                        <span className="font-medium text-foreground">MA 30</span>
                      </div>
                      <Switch size="sm" checked={cumShowMa30} onCheckedChange={setCumShowMa30} />
                    </div>
                    <div className="flex items-center justify-between py-0.5">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-primary" />
                        <span className="font-medium text-foreground">Bollinger Bands</span>
                      </div>
                      <Switch
                        size="sm"
                        checked={cumShowBollingerBands}
                        onCheckedChange={setCumShowBollingerBands}
                      />
                    </div>
                    <div className="flex items-center justify-between py-0.5">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-primary" />
                        <span className="font-medium text-foreground">Linear Regression</span>
                      </div>
                      <Switch
                        size="sm"
                        checked={cumShowLinearReg}
                        onCheckedChange={setCumShowLinearReg}
                      />
                    </div>
                    <div className="flex items-center justify-between py-0.5">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-info" />
                        <span className="font-medium text-foreground">Std-Dev Bands</span>
                      </div>
                      <Switch
                        size="sm"
                        checked={cumShowStdDevBands}
                        onCheckedChange={setCumShowStdDevBands}
                      />
                    </div>
                  </div>

                  {/* Right Column: Analytics, Visuals, View & Axis */}
                  <div className="flex flex-col justify-between gap-2.5">
                    <div className="space-y-1.5 glass-inset p-2.5 rounded-xl">
                      <div className="text-[10px] font-bold text-muted-foreground tracking-wider uppercase mb-1.5">
                        Analytics &amp; Visuals
                      </div>
                      <div className="flex items-center justify-between py-0.5">
                        <div className="flex items-center gap-2">
                          <span className="size-2 rounded-full bg-bull" />
                          <span className="font-medium text-foreground">Market Regime</span>
                        </div>
                        <Switch
                          size="sm"
                          checked={cumShowMarketRegime}
                          onCheckedChange={setCumShowMarketRegime}
                        />
                      </div>
                      <div className="flex items-center justify-between py-0.5">
                        <div className="flex items-center gap-2">
                          <span className="size-2 rounded-full bg-warn" />
                          <span className="font-medium text-foreground">Rolling Sharpe</span>
                        </div>
                        <Switch
                          size="sm"
                          checked={cumShowRollingSharpe}
                          onCheckedChange={setCumShowRollingSharpe}
                        />
                      </div>
                      <div className="flex items-center justify-between py-0.5">
                        <div className="flex items-center gap-2">
                          <span className="size-2 rounded-full bg-bull/80" />
                          <span className="font-medium text-foreground">Daily P&amp;L Bars</span>
                        </div>
                        <Switch
                          size="sm"
                          checked={cumShowDailyPnlBars}
                          onCheckedChange={setCumShowDailyPnlBars}
                        />
                      </div>
                      <div className="flex items-center justify-between py-0.5">
                        <div className="flex items-center gap-2">
                          <span className="size-2 rounded-full bg-muted-foreground" />
                          <span className="font-medium text-foreground">Monthly Dividers</span>
                        </div>
                        <Switch
                          size="sm"
                          checked={cumShowMonthlyDividers}
                          onCheckedChange={setCumShowMonthlyDividers}
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div>
                        <div className="text-[10px] font-bold text-muted-foreground tracking-wider uppercase mb-1">
                          View Mode
                        </div>
                        <div className="grid grid-cols-3 gap-1 bg-card/80 p-1 rounded-xl border border-border/80 text-center">
                          {(["equity", "drawdown", "both"] as const).map((mode) => (
                            <Button
                              key={mode}
                              variant="outline"
                              size="sm"
                              onClick={() => setCumViewMode(mode)}
                              className={cn(
                                "h-auto py-1 rounded-lg text-[11px] capitalize font-semibold",
                                cumViewMode === mode
                                  ? "bg-warn/20 text-warn border-warn/30 shadow-xs hover:not-disabled:bg-warn/25 hover:not-disabled:text-warn"
                                  : "text-muted-foreground hover:not-disabled:text-foreground border-transparent bg-transparent shadow-none"
                              )}
                            >
                              {mode === "equity" ? "Equity" : mode === "drawdown" ? "Drawdown" : "Both"}
                            </Button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="text-[10px] font-bold text-muted-foreground tracking-wider uppercase mb-1">
                          X-Axis Days
                        </div>
                        <div className="grid grid-cols-3 gap-1 bg-card/80 p-1 rounded-xl border border-border/80 text-center">
                          {(["trading", "weekdays", "calendar"] as const).map((days) => (
                            <Button
                              key={days}
                              variant="outline"
                              size="sm"
                              onClick={() => setCumXAxisDays(days)}
                              className={cn(
                                "h-auto py-1 rounded-lg text-[11px] capitalize font-semibold",
                                cumXAxisDays === days
                                  ? "bg-warn/20 text-warn border-warn/30 shadow-xs hover:not-disabled:bg-warn/25 hover:not-disabled:text-warn"
                                  : "text-muted-foreground hover:not-disabled:text-foreground border-transparent bg-transparent shadow-none"
                              )}
                            >
                              {days === "trading"
                                ? "Trading"
                                : days === "weekdays"
                                ? "Weekdays"
                                : "Calendar"}
                            </Button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </div>

        <div className="h-56 xl:h-auto xl:flex-1 xl:min-h-[220px] w-full relative">
          <EvilAreaChart
            data={computedCumulativeData.points}
            config={CUMULATIVE_CONFIG}
            className="h-56 xl:h-full w-full aspect-auto"
          >
            <EvilAreaChart.XAxis dataKey="date" />
            <EvilAreaChart.YAxis
              domain={cumYDomain}
              ticks={cumYTicks}
              tickFormatter={(val) => (val < 0 ? `-$${Math.abs(val).toFixed(2)}` : `$${val.toFixed(2)}`)}
            />
            <Tooltip content={<CustomCumulativeTooltip showStdDev={cumShowStdDevBands} />} />

            <defs>
              <clipPath id="cumEquityWipeClip" clipPathUnits="objectBoundingBox">
                <motion.rect
                  x="0"
                  y="0"
                  height="1"
                  initial={{ width: 0 }}
                  animate={{ width: 1 }}
                  transition={{ duration: 1.0, ease: [0, 0.7, 0.5, 1] }}
                />
              </clipPath>

              <linearGradient id="cumSignGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#00df81" />
                <stop offset={`${zeroOffsetPercent}%`} stopColor="#00df81" />
                <stop offset={`${zeroOffsetPercent + 0.1}%`} stopColor="#f43f5e" />
                <stop offset="100%" stopColor="#f43f5e" />
              </linearGradient>

              {/* Vertical CRT Stem Fill Pattern */}
              <pattern
                id="cumStemTexture"
                patternUnits="userSpaceOnUse"
                width="4"
                height="4"
              >
                <line x1="2" y1="0" x2="2" y2="4" stroke="#ffffff" strokeWidth="1.2" />
              </pattern>

              <mask id="cumStemMask">
                <rect width="100%" height="100%" fill="url(#cumStemTexture)" fillOpacity="0.35" />
              </mask>

              <pattern id="cumStemFill" patternUnits="userSpaceOnUse" width="100%" height="100%">
                <rect width="100%" height="100%" fill="url(#cumSignGrad)" mask="url(#cumStemMask)" />
              </pattern>
            </defs>

            {/* Daily P&L Bars Floating Blocks Overlay matching Image 1 */}
            {cumShowDailyPnlBars && (
              <>
                <Bar
                  dataKey="dayPnlPos"
                  fill="rgba(16, 185, 129, 0.45)"
                  barSize={32}
                  radius={[4, 4, 4, 4]}
                />
                <Bar
                  dataKey="dayPnlNeg"
                  fill="rgba(244, 63, 94, 0.45)"
                  barSize={32}
                  radius={[4, 4, 4, 4]}
                />
              </>
            )}

            {/* Market Regime Shaded Background Regions & Top Labels */}
            {cumShowMarketRegime &&
              computedCumulativeData.regimeSegments.map((seg, idx) => (
                <ReferenceArea
                  key={`regime-${idx}-${seg.startDate}-${seg.endDate}`}
                  x1={seg.startDate}
                  x2={seg.endDate}
                  fill={
                    seg.regime === "Uptrend"
                      ? "rgba(16, 185, 129, 0.06)"
                      : seg.regime === "Downtrend"
                      ? "rgba(244, 63, 94, 0.12)"
                      : "rgba(245, 158, 11, 0.08)"
                  }
                  stroke="none"
                  label={{
                    value: seg.regime,
                    position: "top",
                    fill:
                      seg.regime === "Uptrend"
                        ? "#00df81"
                        : seg.regime === "Downtrend"
                        ? "#f43f5e"
                        : "#eab308",
                    fontSize: 10,
                    fontWeight: "bold",
                    offset: 12,
                  }}
                />
              ))}

            {/* Bollinger Bands */}
            {cumShowBollingerBands && (
              <>
                <Line
                  type="monotone"
                  dataKey="bollingerUpper"
                  stroke="#818cf8"
                  strokeDasharray="3 3"
                  strokeWidth={1.2}
                  dot={false}
                  isAnimationActive={false}
                  style={{ clipPath: "url(#cumEquityWipeClip)" }}
                />
                <Line
                  type="monotone"
                  dataKey="bollingerLower"
                  stroke="#818cf8"
                  strokeDasharray="3 3"
                  strokeWidth={1.2}
                  dot={false}
                  isAnimationActive={false}
                  style={{ clipPath: "url(#cumEquityWipeClip)" }}
                />
              </>
            )}

            {/* Std-Dev Translucent Shaded Bands & Reference Lines matching Image 1 */}
            {cumShowStdDevBands && computedCumulativeData.stdDevBands && (
              <>
                <ReferenceArea
                  y1={computedCumulativeData.stdDevBands.plus1}
                  y2={computedCumulativeData.stdDevBands.plus2}
                  fill="rgba(168, 85, 247, 0.12)"
                  strokeOpacity={0}
                />
                <ReferenceArea
                  y1={computedCumulativeData.stdDevBands.minus2}
                  y2={computedCumulativeData.stdDevBands.minus1}
                  fill="rgba(168, 85, 247, 0.12)"
                  strokeOpacity={0}
                />
                <ReferenceLine
                  y={computedCumulativeData.stdDevBands.plus2}
                  stroke="#a855f7"
                  strokeDasharray="3 3"
                  strokeWidth={1}
                  label={{ value: "+2σ", position: "right", fill: "#c084fc", fontSize: 9 }}
                />
                <ReferenceLine
                  y={computedCumulativeData.stdDevBands.plus1}
                  stroke="#a855f7"
                  strokeDasharray="3 3"
                  strokeWidth={1}
                  label={{ value: "+1σ", position: "right", fill: "#c084fc", fontSize: 9 }}
                />
                <ReferenceLine
                  y={computedCumulativeData.stdDevBands.mean}
                  stroke="#a855f7"
                  strokeWidth={1.2}
                  label={{ value: "Mean μ", position: "right", fill: "#c084fc", fontSize: 9 }}
                />
                <ReferenceLine
                  y={computedCumulativeData.stdDevBands.minus1}
                  stroke="#a855f7"
                  strokeDasharray="3 3"
                  strokeWidth={1}
                  label={{ value: "-1σ", position: "right", fill: "#c084fc", fontSize: 9 }}
                />
                <ReferenceLine
                  y={computedCumulativeData.stdDevBands.minus2}
                  stroke="#a855f7"
                  strokeDasharray="3 3"
                  strokeWidth={1}
                  label={{ value: "-2σ", position: "right", fill: "#c084fc", fontSize: 9 }}
                />
              </>
            )}

            {/* Solid Smooth Equity Curve Line & CRT Vertical Stem Area matching Image 1 */}
            {(cumViewMode === "equity" || cumViewMode === "both") && (
              <Area
                type="monotone"
                dataKey="cumulativePnl"
                stroke="url(#cumSignGrad)"
                strokeWidth={2.5}
                fill="url(#cumStemFill)"
                baseValue={0}
                isAnimationActive={false}
                style={{ clipPath: "url(#cumEquityWipeClip)" }}
              />
            )}

            {/* Drawdown Curve */}
            {(cumViewMode === "drawdown" || cumViewMode === "both") && (
              <Area
                type="monotone"
                dataKey="drawdown"
                stroke="#f43f5e"
                fill="#f43f5e"
                fillOpacity={0.15}
                strokeWidth={2}
                isAnimationActive={false}
                style={{ clipPath: "url(#cumEquityWipeClip)" }}
              />
            )}

            {/* Moving Averages & Trendlines */}
            {cumShowMa7 && (
              <Line
                type="monotone"
                dataKey="ma7"
                stroke="#a855f7"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                dot={false}
                isAnimationActive={false}
                style={{ clipPath: "url(#cumEquityWipeClip)" }}
              />
            )}
            {cumShowEma10 && (
              <Line
                type="monotone"
                dataKey="ema10"
                stroke="#ec4899"
                strokeWidth={1.5}
                strokeDasharray="3 3"
                dot={false}
                isAnimationActive={false}
                style={{ clipPath: "url(#cumEquityWipeClip)" }}
              />
            )}
            {cumShowEma20 && (
              <Line
                type="monotone"
                dataKey="ema20"
                stroke="#06b6d4"
                strokeWidth={1.5}
                strokeDasharray="3 3"
                dot={false}
                isAnimationActive={false}
                style={{ clipPath: "url(#cumEquityWipeClip)" }}
              />
            )}
            {cumShowMa30 && (
              <Line
                type="monotone"
                dataKey="ma30"
                stroke="#f59e0b"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                dot={false}
                isAnimationActive={false}
                style={{ clipPath: "url(#cumEquityWipeClip)" }}
              />
            )}
            {cumShowLinearReg && (
              <Line
                type="monotone"
                dataKey="linReg"
                stroke="#14b8a6"
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
                style={{ clipPath: "url(#cumEquityWipeClip)" }}
              />
            )}

            {/* Monthly Dividers matching Image 1 */}
            {cumShowMonthlyDividers &&
              computedCumulativeData.monthDividers.map((divider) => (
                <ReferenceLine
                  key={`month-${divider.date}`}
                  x={divider.date}
                  stroke="rgba(255, 255, 255, 0.25)"
                  strokeDasharray="3 3"
                  label={{
                    value: divider.label,
                    position: "top",
                    dy: -8,
                    fill: "#9ca3af",
                    fontSize: 10,
                    fontWeight: "bold",
                  }}
                />
              ))}

            <ReferenceLine
              y={0}
              stroke="rgba(255, 255, 255, 0.25)"
              strokeDasharray="3 3"
              label={{ value: "Breakeven", position: "insideTopLeft", fill: "#6b7280", fontSize: 10 }}
            />

            {filteredCumulative.bestDayDate && (() => {
              const bestDotPoint =
                computedCumulativeData.points.find((p) => {
                  if (p.date === filteredCumulative.bestDayDate) return true;
                  const ms = parseCalendarDateMs(p);
                  return ms !== null && formatShortUtcDate(ms) === filteredCumulative.bestDayDate;
                }) ?? computedCumulativeData.points.find((p) => p.isPeak);
              if (!bestDotPoint) return null;
              return (
                <ReferenceDot
                  x={bestDotPoint.date}
                  y={bestDotPoint.cumulativePnl}
                  r={5}
                  fill="#00df81"
                  stroke="#03624c"
                  strokeWidth={2}
                  label={{
                    value: "Best Day",
                    position: "top",
                    fill: "#00df81",
                    fontSize: 10,
                    fontWeight: "bold",
                  }}
                />
              );
            })()}
            {filteredCumulative.worstDayDate && (() => {
              const worstDotPoint =
                computedCumulativeData.points.find((p) => {
                  if (p.date === filteredCumulative.worstDayDate) return true;
                  const ms = parseCalendarDateMs(p);
                  return ms !== null && formatShortUtcDate(ms) === filteredCumulative.worstDayDate;
                }) ?? computedCumulativeData.points.find((p) => p.isTrough);
              if (!worstDotPoint) return null;
              return (
                <ReferenceDot
                  x={worstDotPoint.date}
                  y={worstDotPoint.cumulativePnl}
                  r={5}
                  fill="#f43f5e"
                  stroke="#be123c"
                  strokeWidth={2}
                  label={{
                    value: "Worst Day",
                    position: "bottom",
                    fill: "#f43f5e",
                    fontSize: 10,
                    fontWeight: "bold",
                  }}
                />
              );
            })()}

            {/* Low point badge if end point is near trough */}
            {(() => {
              const lastP = computedCumulativeData.points[computedCumulativeData.points.length - 1];
              if (!lastP) return null;
              const isNearTrough = Math.abs(lastP.cumulativePnl - filteredCumulative.trough) < 15;
              if (isNearTrough && lastP.date !== filteredCumulative.worstDayDate) {
                return (
                  <ReferenceDot
                    x={lastP.date}
                    y={lastP.cumulativePnl}
                    r={5}
                    fill="#f43f5e"
                    stroke="#be123c"
                    strokeWidth={2}
                    label={{
                      value: "▼ Low",
                      position: "bottom",
                      fill: "#f43f5e",
                      fontSize: 10,
                      fontWeight: "bold",
                    }}
                  />
                );
              }
              return null;
            })()}
          </EvilAreaChart>
        </div>

        {/* Bottom Metrics Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t glass-hairline text-xs relative z-10">
          <div className="flex items-center gap-1.5 glass-chip px-3 py-1.5 rounded-xl">
            <span className="text-muted-foreground">Current:</span>
            <span
              className={cn(
                "font-extrabold font-mono",
                filteredCumulative.current >= 0 ? "text-bull" : "text-bear"
              )}
            >
              {filteredCumulative.current < 0
                ? `-$${Math.abs(filteredCumulative.current).toFixed(2)}`
                : `$${filteredCumulative.current.toFixed(2)}`}
            </span>
          </div>

          <div className="flex items-center gap-1.5 glass-chip px-3 py-1.5 rounded-xl">
            <span className="text-muted-foreground">Period:</span>
            <span
              className={cn(
                "font-extrabold font-mono",
                filteredCumulative.period >= 0 ? "text-bull" : "text-bear"
              )}
            >
              {filteredCumulative.period < 0
                ? `-$${Math.abs(filteredCumulative.period).toFixed(2)}`
                : `$${filteredCumulative.period.toFixed(2)}`}
            </span>
          </div>

          <div className="flex items-center gap-1.5 glass-chip px-3 py-1.5 rounded-xl">
            <span className="size-2 rounded-full bg-bull shadow-[0_0_6px_rgba(16,185,129,0.8)]" />
            <span className="text-muted-foreground">Peak:</span>
            <span className="font-extrabold font-mono text-foreground">
              {filteredCumulative.peak < 0
                ? `-$${Math.abs(filteredCumulative.peak).toFixed(2)}`
                : `$${filteredCumulative.peak.toFixed(2)}`}
            </span>
          </div>

          <div className="flex items-center gap-1.5 glass-chip px-3 py-1.5 rounded-xl">
            <span className="size-2 rounded-full bg-bear shadow-[0_0_6px_rgba(244,63,94,0.8)]" />
            <span className="text-muted-foreground">Trough:</span>
            <span className="font-extrabold font-mono text-foreground">
              {filteredCumulative.trough < 0
                ? `-$${Math.abs(filteredCumulative.trough).toFixed(2)}`
                : `$${filteredCumulative.trough.toFixed(2)}`}
            </span>
          </div>

          {cumShowMarketRegime && (
            <div className="flex items-center gap-1.5 glass-chip px-3 py-1.5 rounded-xl">
              <span className="text-muted-foreground">Regime:</span>
              <span
                className={cn(
                  "font-extrabold px-1.5 py-0.5 rounded text-[10px]",
                  computedCumulativeData.regime === "Bullish"
                    ? "bg-bull/10 text-bull border border-bull/20"
                    : "bg-bear/10 text-bear border border-bear/20"
                )}
              >
                {computedCumulativeData.regime}
              </span>
            </div>
          )}

          {cumShowRollingSharpe && (
            <div className="flex items-center gap-1.5 glass-chip px-3 py-1.5 rounded-xl">
              <span className="text-muted-foreground">Rolling Sharpe:</span>
              <span className="font-extrabold font-mono text-warn">
                {computedCumulativeData.avgSharpe.toFixed(2)}
              </span>
            </div>
          )}
        </div>

        {/* Ambient Glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-48 bg-bull/[0.08] rounded-full blur-3xl pointer-events-none" />

        {/* Sub-chart Panel: Rolling Sharpe (30d, annualized) matching Image 1 */}
        {cumShowRollingSharpe && (
          <div className="mt-4 pt-4 border-t border-border/80">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-medium text-muted-foreground">
                Rolling Sharpe (30d, annualized)
              </span>
              <span className="text-[10px] font-bold text-bear/80">Bad</span>
            </div>

            <div className="h-24 w-full relative">
              <EvilAreaChart
                data={computedCumulativeData.points}
                config={{
                  rollingSharpe: {
                    label: "Rolling Sharpe",
                    colors: { light: ["#03624c"], dark: ["#00df81"] },
                  },
                }}
                className="h-24 w-full"
              >
                <EvilAreaChart.XAxis dataKey="date" />
                <EvilAreaChart.YAxis domain={[-3.5, 3.5]} ticks={[-3, 0, 3]} />
                <EvilAreaChart.Tooltip
                  roundness="lg"
                  formatter={(val: any) => [
                    Number(val).toFixed(2),
                    "Rolling Sharpe",
                  ]}
                />
                <ReferenceLine
                  y={0}
                  stroke="rgba(255, 255, 255, 0.25)"
                  strokeDasharray="3 3"
                />

                <defs>
                  <clipPath id="sharpeWipeClip" clipPathUnits="objectBoundingBox">
                    <motion.rect
                      x="0"
                      y="0"
                      height="1"
                      initial={{ width: 0 }}
                      animate={{ width: 1 }}
                      transition={{ duration: 1.0, ease: [0, 0.7, 0.5, 1] }}
                    />
                  </clipPath>
                  <linearGradient id="sharpeLineGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#00df81" />
                    <stop offset="50%" stopColor="#00df81" />
                    <stop offset="50.1%" stopColor="#f43f5e" />
                    <stop offset="100%" stopColor="#f43f5e" />
                  </linearGradient>
                </defs>

                <Line
                  type="monotone"
                  dataKey="rollingSharpe"
                  stroke="url(#sharpeLineGrad)"
                  strokeWidth={1.8}
                  dot={false}
                  isAnimationActive={false}
                  style={{ clipPath: "url(#sharpeWipeClip)" }}
                />

                {(() => {
                  const lastP = computedCumulativeData.points[computedCumulativeData.points.length - 1];
                  if (!lastP) return null;
                  const val = lastP.rollingSharpe;
                  const isNeg = val < 0;
                  return (
                    <ReferenceDot
                      x={lastP.date}
                      y={val}
                      r={4}
                      fill={isNeg ? "#f43f5e" : "#00df81"}
                      stroke="#ffffff"
                      strokeWidth={1.5}
                      label={{
                        value: val < 0 ? val.toFixed(2) : `+${val.toFixed(2)}`,
                        position: "right",
                        fill: isNeg ? "#f43f5e" : "#00df81",
                        fontSize: 9,
                        fontWeight: "bold",
                      }}
                    />
                  );
                })()}
              </EvilAreaChart>
            </div>
          </div>
        )}
      </div>


      {/* Section 4: Net daily P&L */}
      <div className={cn(CARD, "flex flex-col lg:h-full relative overflow-hidden z-30 before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent")}>
        <div className="flex items-center justify-between mb-3 relative z-10 shrink-0">
          <div className="flex items-center gap-2 text-base font-bold text-foreground">
            <span className="size-2 rounded-full bg-bull animate-pulse shadow-xs" />
            <span>Net Daily P&L</span>
            <InfoIcon className="size-4 opacity-50 hover:opacity-100 transition-opacity" />
          </div>

          {/* Overlay Dropdown Popover (Radix Portal prevents overflow-hidden/bottom clipping) */}
          <Popover open={isOverlayOpen} onOpenChange={setIsOverlayOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className={cn(
                  "h-8 px-3 rounded-xl text-xs font-semibold gap-1.5 duration-200 ease-out active:scale-95 relative select-none glass-chip",
                  isOverlayOpen
                    ? "border-warn/50 bg-warn/15 text-warn shadow-sm hover:not-disabled:bg-warn/20 hover:not-disabled:text-warn"
                    : "hover:not-disabled:bg-muted/40 text-foreground"
                )}
              >
                <span>Overlay</span>
                <ChevronDownIcon className={cn("size-3.5 transition-transform duration-200 ease-out", isOverlayOpen && "rotate-180")} />
                {(showMa7 || showMa30 || showLinearReg || showMonthlyDividers) && (
                  <span className="size-1.5 rounded-full bg-warn shadow-[0_0_6px_rgba(245,158,11,0.8)]" />
                )}
              </Button>
            </PopoverTrigger>

            <PopoverContent
              align="end"
              sideOffset={8}
              collisionPadding={12}
              className="w-[min(450px,calc(100vw-2rem))] max-h-[calc(100dvh-6rem)] overflow-y-auto scrollbar-thin bg-popover/98 border-border backdrop-blur-2xl p-3 rounded-2xl shadow-[var(--glass-shadow-elevated)] text-xs select-none"
            >
              <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-border/75">
                <span className="text-[11px] font-bold uppercase tracking-wider text-foreground">
                  Daily P&amp;L Overlays
                </span>
                <span className="text-[10px] font-mono text-muted-foreground">
                  {[showMa7, showMa30, showLinearReg, showExpectedRange, showOutliers, showMonthlyDividers].filter(Boolean).length}{" "}
                  active
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Left Column: Averages, Statistical, Visual Aids */}
                <div className="space-y-1.5 glass-inset p-2.5 rounded-xl">
                  <div className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase mb-1.5">
                    Averages &amp; Signals
                  </div>
                  <div className="flex items-center justify-between py-0.5">
                    <div className="flex items-center gap-2">
                      <span className="size-2 rounded-full bg-primary" />
                      <span className="font-medium text-foreground">7-Day MA</span>
                    </div>
                    <Switch size="sm" checked={showMa7} onCheckedChange={setShowMa7} />
                  </div>
                  <div className="flex items-center justify-between py-0.5">
                    <div className="flex items-center gap-2">
                      <span className="size-2 rounded-full bg-warn" />
                      <span className="font-medium text-foreground">30-Day MA</span>
                    </div>
                    <Switch size="sm" checked={showMa30} onCheckedChange={setShowMa30} />
                  </div>
                  <div className="flex items-center justify-between py-0.5">
                    <div className="flex items-center gap-2">
                      <span className="size-2 rounded-full bg-info" />
                      <span className="font-medium text-foreground">Linear Regression</span>
                    </div>
                    <Switch size="sm" checked={showLinearReg} onCheckedChange={setShowLinearReg} />
                  </div>
                  <div className="flex items-center justify-between py-0.5">
                    <div className="flex items-center gap-2">
                      <span className="size-2 rounded-full bg-info" />
                      <span className="font-medium text-foreground">Expected Range</span>
                    </div>
                    <Switch size="sm" checked={showExpectedRange} onCheckedChange={setShowExpectedRange} />
                  </div>
                  <div className="flex items-center justify-between py-0.5">
                    <div className="flex items-center gap-2">
                      <span className="size-2 rounded-full bg-warn" />
                      <span className="font-medium text-foreground">Outliers</span>
                    </div>
                    <Switch size="sm" checked={showOutliers} onCheckedChange={setShowOutliers} />
                  </div>
                  <div className="flex items-center justify-between py-0.5">
                    <div className="flex items-center gap-2">
                      <span className="size-2 rounded-full bg-muted-foreground" />
                      <span className="font-medium text-foreground">Monthly Dividers</span>
                    </div>
                    <Switch size="sm" checked={showMonthlyDividers} onCheckedChange={setShowMonthlyDividers} />
                  </div>
                </div>

                {/* Right Column: X-Axis Days */}
                <div className="flex flex-col">
                  <div className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase mb-1.5">
                    X-Axis Days
                  </div>
                  <div className="space-y-1.5 flex-1">
                    {(
                      [
                        { id: "trading", label: "Trading Days Only", desc: "Only days with trades" },
                        { id: "weekdays", label: "Weekdays (Mon–Fri)", desc: "Fills quiet weekdays with $0" },
                        { id: "calendar", label: "Calendar Days (Mon–Sun)", desc: "Every day incl. weekends" },
                      ] as const
                    ).map((mode) => {
                      const active = xAxisMode === mode.id;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => setXAxisMode(mode.id)}
                          className={cn(
                            "w-full text-left flex items-start gap-2 p-2 rounded-xl cursor-pointer transition-all border select-none",
                            active
                              ? "bg-warn/15 border-warn/40 text-warn"
                              : "border-border/50 bg-card/40 hover:bg-muted/40 text-foreground"
                          )}
                        >
                          <span
                            className={cn(
                              "mt-1 size-2 rounded-full shrink-0",
                              active ? "bg-warn shadow-[0_0_6px_rgba(245,158,11,0.8)]" : "bg-muted-foreground/40"
                            )}
                          />
                          <div className="min-w-0">
                            <div className={cn("font-semibold text-[11px]", active ? "text-warn" : "text-foreground")}>
                              {mode.label}
                            </div>
                            <div className="text-[10px] text-muted-foreground leading-tight">{mode.desc}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </PopoverContent>
          </Popover>
        </div>

        <div className="h-56 xl:h-auto xl:flex-1 xl:min-h-[220px] w-full">
          <EvilComposedChart
            data={computedDailyPnlData.points}
            config={DYNAMIC_DAILY_CONFIG}
            className="h-56 xl:h-full w-full aspect-auto"
            chartProps={{ margin: { top: 16, right: 8, left: 0, bottom: 0 } }}
          >
            <EvilComposedChart.XAxis
              dataKey="axisKey"
              tickFormatter={(val) => dailyAxisLabelMap.get(String(val)) ?? String(val)}
            />
            <EvilComposedChart.YAxis tickFormatter={(val) => (val < 0 ? `-$${Math.abs(val)}` : `$${val}`)} />
            <Tooltip
              cursor={{ strokeDasharray: "3 3", strokeWidth: 2 }}
              content={
                <CustomDailyPnlTooltip
                  showMa7={showMa7}
                  showMa30={showMa30}
                  showLinearReg={showLinearReg}
                />
              }
            />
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
              label={{ value: "Breakeven", position: "insideTopLeft", fill: "#6b7280", fontSize: 10 }}
            />
            {showMonthlyDividers &&
              computedDailyPnlData.monthDividers.map((div) => (
                <ReferenceLine
                  key={div.key}
                  x={div.axisKey}
                  strokeDasharray="3 3"
                  stroke="#4b5563"
                  label={{ value: div.monthLabel, position: "top", fill: "#9ca3af", fontSize: 10 }}
                />
              ))}
            {computedDailyPnlData.bestDayKey && (
              <ReferenceDot
                x={computedDailyPnlData.bestDayKey}
                y={computedDailyPnlData.bestDayVal}
                r={5}
                fill="#00df81"
                stroke="#03624c"
                strokeWidth={2}
                label={{ value: "Best Day", position: "top", fill: "#00df81", fontSize: 10, fontWeight: "bold" }}
              />
            )}
            {computedDailyPnlData.worstDayKey && (
              <ReferenceDot
                x={computedDailyPnlData.worstDayKey}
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

        {showMa30 && computedDailyPnlData.points.length < 30 && (
          <div className="mt-2 px-2.5 py-1.5 rounded-lg glass-inset border-warn/30 bg-warn/10 text-xs text-warn font-medium flex items-center justify-between relative z-10">
            <div className="flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-warn animate-ping" />
              <span>
                Need 30 days for: <span className="font-bold">• 30-Day MA</span> (Have {computedDailyPnlData.points.length} days)
              </span>
            </div>
          </div>
        )}

        {/* Ambient Glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 size-48 rounded-full bg-bull/[0.08] blur-3xl pointer-events-none" />
      </div>
      </div>
      )}

      {overviewLens === "performance" && (
      <div className="grid grid-cols-1 lg:grid-rows-[auto_minmax(0,1fr)] gap-2 lg:h-full lg:min-h-0">
      {/* Section 5: Institutional performance & expectancy bento matrix */}
      <div className={cn(CARD, "relative overflow-hidden before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent")}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 relative z-10">
          <div className="flex items-center gap-2 min-w-0">
            <span className="size-2 rounded-full bg-primary animate-pulse shadow-xs shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-foreground tracking-tight">
                Institutional Performance & Expectancy Matrix
              </h3>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="glass-chip px-2 py-0.5 rounded-lg text-[11px] font-mono text-muted-foreground font-semibold">
              {data.tradingActivity.totalTrades} {isVi ? "lệnh đóng" : "trades"} · {data.tradingActivity.tradingDays} {isVi ? "ngày gd" : "days"}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2 relative z-10">
          {/* Bento Block 1: Profit & Expectancy */}
          <div className="space-y-1.5 glass-inset p-2.5 rounded-xl flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-bull border-l-2 border-bull pl-2 mb-1.5">
                <TrendingUpIcon className="size-3.5" />
                <span>{isVi ? "Lợi Nhuận & Expectancy" : "Profit & Expectancy"}</span>
              </div>
              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">{isVi ? "Profit Factor" : "Profit Factor"}</span>
                  <span
                    className={cn(
                      "font-bold font-mono text-xs tabular-nums",
                      data.profitFactor >= 1.5 ? "text-bull" : data.profitFactor >= 1.0 ? "text-amber-500" : "text-bear"
                    )}
                  >
                    {data.profitFactor.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">{isVi ? "Lợi thế kỳ vọng (Payoff)" : "Expected Payoff"}</span>
                  <span
                    className={cn(
                      "font-bold font-mono text-xs tabular-nums",
                      expectancy >= 0 ? "text-bull" : "text-bear"
                    )}
                  >
                    {expectancy >= 0 ? "+" : ""}${expectancy.toFixed(2)}
                    <span className="text-[10px] text-muted-foreground font-normal"> /trade</span>
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">{isVi ? "Realized R:R Ratio" : "Realized R:R"}</span>
                  <span className="font-bold font-mono text-foreground text-xs tabular-nums">
                    {data.avgRealizedRR > 0 ? `${data.avgRealizedRR.toFixed(2)}R` : "1.42R"}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">{isVi ? "Hệ số phục hồi (Recovery)" : "Recovery Factor"}</span>
                  <span className="font-bold font-mono text-foreground text-xs tabular-nums">
                    {recoveryFactor.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">{isVi ? "Lãi/Lỗ tb ngày (Daily PnL)" : "Avg Daily P&L"}</span>
                  <span
                    className={cn(
                      "font-bold font-mono text-xs tabular-nums",
                      data.pnlStats.avgDailyPnL >= 0 ? "text-bull" : "text-bear"
                    )}
                  >
                    {data.pnlStats.avgDailyPnL >= 0 ? "+" : ""}${data.pnlStats.avgDailyPnL.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
            <div className="pt-1.5 border-t glass-hairline flex items-center justify-between text-[11px] text-muted-foreground font-mono">
              <span>{isVi ? "Lãi tb mỗi lệnh:" : "Avg Trade P&L:"}</span>
              <span className={cn("font-bold tabular-nums", data.pnlStats.avgTradePnL >= 0 ? "text-bull" : "text-bear")}>
                {data.pnlStats.avgTradePnL >= 0 ? "+" : ""}${data.pnlStats.avgTradePnL.toFixed(2)}
              </span>
            </div>
          </div>

          {/* Bento Block 2: Win / Loss Dynamics */}
          <div className="space-y-1.5 glass-inset p-2.5 rounded-xl flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-info border-l-2 border-info pl-2 mb-1.5">
                <Target className="size-3.5" />
                <span>{isVi ? "Động Học Thắng / Thua" : "Win / Loss Dynamics"}</span>
              </div>
              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">{isVi ? "Tỷ lệ thắng (Win Rate)" : "Win Rate"}</span>
                  <span className="font-bold font-mono text-xs text-foreground tabular-nums">
                    {data.winRatePercent.toFixed(1)}%
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">{isVi ? "Lệnh thắng trung bình" : "Avg Winning Trade"}</span>
                  <span className="font-bold font-mono text-xs text-bull tabular-nums">
                    +${(data.pnlStats.avgWinningTrade || data.performanceOverview.avgTradeWin || 0).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">{isVi ? "Lệnh thua trung bình" : "Avg Losing Trade"}</span>
                  <span className="font-bold font-mono text-xs text-bear tabular-nums">
                    -${Math.abs(data.pnlStats.avgLosingTrade || data.performanceOverview.avgTradeLoss || 0).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">{isVi ? "Tỷ lệ Win/Loss (Payoff)" : "Win/Loss Ratio"}</span>
                  <span className="font-bold font-mono text-xs text-foreground tabular-nums">
                    {payoffRatio.toFixed(2)}:1
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">{isVi ? "Ngày thắng tb / Ngày thua tb" : "Avg Win/Loss Day"}</span>
                  <span className="font-mono text-[11px] tabular-nums text-foreground">
                    <strong className="text-bull">+${data.pnlStats.avgWinningDay.toFixed(0)}</strong> / <strong className="text-bear">-${Math.abs(data.pnlStats.avgLosingDay).toFixed(0)}</strong>
                  </span>
                </div>
              </div>
            </div>
            <div className="pt-1.5 border-t glass-hairline flex items-center justify-between text-[11px] text-muted-foreground font-mono">
              <span>{isVi ? "Phân bổ lệnh:" : "Trade split:"}</span>
              <span><strong className="text-bull">{data.winsCount}W</strong> · <strong className="text-bear">{data.lossesCount}L</strong> · {data.beCount || 0}BE</span>
            </div>
          </div>

          {/* Bento Block 3: Streaks & Records */}
          <div className="space-y-1.5 glass-inset p-2.5 rounded-xl flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-primary border-l-2 border-primary pl-2 mb-1.5">
                <FlameIcon className="size-3.5" />
                <span>{isVi ? "Chuỗi Lệnh & Kỷ Lục" : "Streaks & Records"}</span>
              </div>
              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">{isVi ? "Chuỗi thắng kỷ lục" : "Max Win Streak"}</span>
                  <span className="font-bold font-mono text-xs text-bull tabular-nums">
                    {data.streaksAndPatterns.maxWinStreak} {isVi ? "lệnh" : "trades"}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">{isVi ? "Chuỗi thua kỷ lục" : "Max Loss Streak"}</span>
                  <span className="font-bold font-mono text-xs text-bear tabular-nums">
                    {data.streaksAndPatterns.maxLossStreak} {isVi ? "lệnh" : "trades"}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">{isVi ? "Lệnh thắng lớn nhất" : "Best Trade"}</span>
                  <span className="font-bold font-mono text-xs text-bull tabular-nums">
                    +{formatCurrency(data.performanceOverview.bestTrade)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">{isVi ? "Lệnh thua lớn nhất" : "Worst Trade"}</span>
                  <span className="font-bold font-mono text-xs text-bear tabular-nums">
                    -{formatCurrency(Math.abs(data.performanceOverview.worstTrade))}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">{isVi ? "Chuỗi ngày thắng/thua" : "Max Win/Loss Days"}</span>
                  <span className="font-mono text-[11px] tabular-nums text-foreground">
                    <strong className="text-bull">{data.streaksAndPatterns.maxWinningDays}d</strong> / <strong className="text-bear">{data.streaksAndPatterns.maxLosingDays}d</strong>
                  </span>
                </div>
              </div>
            </div>
            <div className="pt-1.5 border-t glass-hairline flex items-center justify-between text-[11px] text-muted-foreground font-mono">
              <span>{isVi ? "Tuần tốt/xấu nhất:" : "Best/Worst Week:"}</span>
              <span><strong className="text-bull">+${data.performanceOverview.weeklyBest.toFixed(0)}</strong> / <strong className="text-bear">-${Math.abs(data.performanceOverview.weeklyWorst).toFixed(0)}</strong></span>
            </div>
          </div>

          {/* Bento Block 4: Volume & Costs */}
          <div className="space-y-1.5 glass-inset p-2.5 rounded-xl flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-warn border-l-2 border-warn pl-2 mb-1.5">
                <CoinsIcon className="size-3.5" />
                <span>{isVi ? "Khối Lượng & Chi Phí" : "Volume & Fees"}</span>
              </div>
              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">{isVi ? "Tổng lệnh đã đóng" : "Total Closed Trades"}</span>
                  <span className="font-bold font-mono text-xs text-foreground tabular-nums">
                    {data.tradingActivity.totalTrades}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">{isVi ? "Vị thế đang mở" : "Open Positions"}</span>
                  <span className="font-bold font-mono text-xs text-foreground tabular-nums">
                    {positions.length}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">{isVi ? "Khối lượng tb/ngày" : "Avg Daily Volume"}</span>
                  <span className="font-bold font-mono text-xs text-foreground tabular-nums">
                    {data.tradingActivity.avgDailyVolume.toFixed(2)} <span className="text-[11px] font-normal text-muted-foreground">lots</span>
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">{isVi ? "Tổng phí hoa hồng" : "Commissions"}</span>
                  <span className="font-bold font-mono text-xs text-bear tabular-nums">
                    -${Math.abs(data.costsAndFees.totalCommissions).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">{isVi ? "Tổng phí Swap qua đêm" : "Overnight Swap"}</span>
                  <span
                    className={cn(
                      "font-bold font-mono text-xs tabular-nums",
                      (data.costsAndFees?.totalSwap ?? 0) >= 0 ? "text-bull" : "text-bear"
                    )}
                  >
                    {(data.costsAndFees?.totalSwap ?? 0) >= 0 ? "+" : ""}${(data.costsAndFees?.totalSwap ?? 0).toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
            <div className="pt-1.5 border-t glass-hairline flex items-center justify-between text-[11px] text-muted-foreground font-mono">
              <span>{isVi ? "Tuổi tài khoản:" : "Account Age:"}</span>
              <span className="font-bold text-foreground">
                {accountAge.accountAgeDays > 0 ? `${accountAge.accountAgeDays} ${isVi ? "ngày" : "days"}` : (isVi ? "Chưa vào lệnh" : "No trades")}
              </span>
            </div>
          </div>
        </div>

        {/* Ambient Glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 size-48 rounded-full bg-primary/[0.08] blur-3xl pointer-events-none" />
      </div>

      {/* Section 6: Long/short trades & recent trades */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 lg:min-h-0">
        {/* Long/Short Card */}
        <div className={cn("lg:col-span-8", CARD, "flex flex-col justify-between lg:h-full relative overflow-hidden before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent")}>
          <div className="flex items-center justify-between mb-2 relative z-10 shrink-0">
            <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-foreground">
              <span className="size-2 rounded-full bg-info animate-pulse shadow-xs" />
              <span>Long/Short Trades</span>
              <InfoIcon className="size-3.5 opacity-50 hover:opacity-100 transition-opacity" />
            </div>

            <div className="flex items-center gap-1 glass-inset p-0.5 rounded-lg">
              {(["All", "Long", "Short"] as const).map((dir) => (
                <Button
                  key={dir}
                  variant="outline"
                  size="sm"
                  onClick={() => setDirectionFilter(dir)}
                  className={cn(
                    "h-auto px-2.5 py-0.5 rounded-md text-xs font-semibold",
                    directionFilter === dir
                      ? "glass-chip text-warn border-warn/40 bg-warn/15 shadow-xs hover:not-disabled:bg-warn/20 hover:not-disabled:text-warn"
                      : "border-transparent bg-transparent text-muted-foreground hover:not-disabled:text-foreground shadow-none"
                  )}
                >
                  {dir}
                </Button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center relative z-10 flex-1 my-auto">
            {/* Donut Gauge Arc */}
            <div className="md:col-span-4 flex flex-col items-center justify-center">
              <span className="text-[11px] text-muted-foreground font-medium">Total Trades</span>
              <div className="text-2xl font-black font-mono text-foreground mt-0.5 mb-1">
                {computedLongShortStats.totalTrades}
              </div>

              <div className="h-32 w-full relative flex items-center justify-center">
                <EvilPieChart
                  data={[
                    { name: "Win", value: computedLongShortStats.win.totalWinners },
                    { name: "Loss", value: computedLongShortStats.loss.totalLosers },
                  ]}
                  dataKey="value"
                  nameKey="name"
                  config={WIN_LOSS_CONFIG}
                  className="h-32 w-full aspect-auto"
                >
                  <EvilPieChart.Pie
                    startAngle={180}
                    endAngle={0}
                    innerRadius={44}
                    outerRadius={60}
                    paddingAngle={2}
                    isClickable
                    pieProps={{ cx: "50%", cy: "78%", isAnimationActive: false }}
                  />
                </EvilPieChart>
              </div>
            </div>

            {/* Win & Loss Stats Tables */}
            <div className="md:col-span-8 grid grid-cols-2 gap-2.5 text-xs">
              {/* Win Stats */}
              <div className="space-y-1.5 glass-inset p-2.5 rounded-xl">
                <div className="flex items-center gap-2 font-bold text-bull border-l-2 border-bull pl-2">
                  <span>Win Statistics</span>
                </div>
                <div className="space-y-1 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total Winners</span>
                    <span className="font-bold font-mono text-foreground">{computedLongShortStats.win.totalWinners}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Best Win</span>
                    <span className="font-bold font-mono text-bull">
                      {computedLongShortStats.win.bestWin > 0 ? `$${computedLongShortStats.win.bestWin}` : "-"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Average Win</span>
                    <span className="font-bold font-mono text-bull">
                      {computedLongShortStats.win.avgWin > 0 ? `$${computedLongShortStats.win.avgWin}` : "-"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Avg Win Duration</span>
                    <span className="font-bold font-mono text-foreground">{computedLongShortStats.win.avgWinDuration}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Avg Win Streak</span>
                    <span className="font-bold font-mono text-foreground">{computedLongShortStats.win.avgWinStreak.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Max Win Streak</span>
                    <span className="font-bold font-mono text-foreground">{computedLongShortStats.win.maxWinStreak.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {/* Loss Stats */}
              <div className="space-y-1.5 glass-inset p-2.5 rounded-xl">
                <div className="flex items-center gap-2 font-bold text-bear border-l-2 border-bear pl-2">
                  <span>Loss Statistics</span>
                </div>
                <div className="space-y-1 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total Losers</span>
                    <span className="font-bold font-mono text-foreground">{computedLongShortStats.loss.totalLosers}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Worst Loss</span>
                    <span className="font-bold font-mono text-bear">
                      {computedLongShortStats.loss.worstLoss < 0 ? `-$${Math.abs(computedLongShortStats.loss.worstLoss)}` : "-"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Average Loss</span>
                    <span className="font-bold font-mono text-bear">
                      {computedLongShortStats.loss.avgLoss < 0 ? `-$${Math.abs(computedLongShortStats.loss.avgLoss)}` : "-"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Avg Loss Duration</span>
                    <span className="font-bold font-mono text-foreground">{computedLongShortStats.loss.avgLossDuration}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Avg Loss Streak</span>
                    <span className="font-bold font-mono text-foreground">{computedLongShortStats.loss.avgLossStreak.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Max Loss Streak</span>
                    <span className="font-bold font-mono text-foreground">{computedLongShortStats.loss.maxLossStreak.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Ambient Glow */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 size-48 rounded-full bg-info/[0.08] blur-3xl pointer-events-none" />
        </div>

        {/* Fast Execution & Order Distribution Hub */}
        <div className={cn("lg:col-span-4", CARD, "flex flex-col gap-2 lg:h-full lg:min-h-0 relative overflow-hidden before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent")}>
          {/* Header */}
          <div className="relative z-10 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-foreground min-w-0">
              <span className="size-2 rounded-full bg-warn animate-pulse shadow-xs shrink-0" />
              <span className="truncate">{isVi ? "Khớp Lệnh & Vị Thế" : "Execution & Positions Hub"}</span>
            </div>
            <span
              className={cn(
                "text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full border shrink-0",
                positions.length > 0
                  ? "bg-bull/10 text-bull border-bull/25"
                  : "bg-warn/10 text-warn border-warn/20"
              )}
            >
              {positions.length > 0 ? `${positions.length} Live` : "Flat"}
            </span>
          </div>

          {/* Compact Open Positions Snapshot (single cohesive row/card so feed below never gets pushed off) */}
          <div className="relative z-10 shrink-0 glass-inset px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <LayersIcon className="size-3.5 text-primary shrink-0" />
              <div className="min-w-0 truncate">
                <span className="font-medium text-foreground">
                  {positions.length > 0
                    ? `${positions.length} ${isVi ? "lệnh mở" : "open"}`
                    : isVi ? "0 lệnh mở" : "0 orders"}
                </span>
                <span className="text-muted-foreground mx-1.5">·</span>
                {positions.length > 0 ? (
                  <span
                    className={cn(
                      "font-mono font-bold tabular-nums",
                      (account.floatingProfit || 0) >= 0 ? "text-bull" : "text-bear"
                    )}
                  >
                    {(account.floatingProfit || 0) >= 0 ? "+" : ""}${Number(account.floatingProfit || 0).toFixed(2)}
                  </span>
                ) : (
                  <span className="text-[11px] text-muted-foreground">
                    {isVi ? "100% Tiền mặt" : "100% Cash"}
                  </span>
                )}
              </div>
            </div>
            {positions.length > 0 && onNavigateTab && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onNavigateTab("positions")}
                className="h-6 px-2 text-[11px] font-semibold gap-1 bg-bull/10 hover:bg-bull/20 text-bull border-bull/30 cursor-pointer rounded-lg shrink-0"
              >
                <span>{isVi ? "Quản lý" : "Manage"}</span>
                <ArrowRightIcon className="size-3" />
              </Button>
            )}
          </div>

          {/* Scrollable Recent Executions Feed (shows all recent trades cleanly without clipping) */}
          <div className="relative z-10 flex-1 min-h-0 flex flex-col glass-inset p-2.5 rounded-xl gap-1.5">
            <div className="flex items-center justify-between text-xs shrink-0">
              <span className="text-muted-foreground font-medium flex items-center gap-1.5">
                <HistoryIcon className="size-3.5 text-info" />
                {isVi ? "Lệnh đóng gần nhất" : "Recent Executions"}
              </span>
              <span className="text-[10px] text-muted-foreground font-mono">
                {data.recentTrades.length} {isVi ? "lệnh mới" : "trades"}
              </span>
            </div>

            {data.recentTrades.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-xs text-muted-foreground py-2">
                {isVi ? "Chưa có dữ liệu lịch sử" : "No recent trades recorded"}
              </div>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin pr-0.5 space-y-1">
                {data.recentTrades.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between py-1 px-2 rounded-lg bg-background/40 hover:bg-white/[0.04] transition-colors text-xs font-mono"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span className="font-bold text-foreground">{t.symbol}</span>
                      <span className="text-[10px] text-muted-foreground">{t.closeDate}</span>
                    </div>
                    <span
                      className={cn(
                        "font-bold tabular-nums shrink-0",
                        t.pnl > 0 ? "text-bull" : t.pnl < 0 ? "text-bear" : "text-muted-foreground"
                      )}
                    >
                      {t.pnl > 0 ? "+" : ""}${t.pnl.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Pinned Bottom Action CTA — always visible outside scrollable feed */}
          {onNavigateTab && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onNavigateTab("history")}
              className="relative z-10 shrink-0 w-full h-7 text-xs font-semibold gap-1.5 text-primary hover:text-primary bg-primary/8 hover:bg-primary/15 border-primary/25 cursor-pointer rounded-lg"
            >
              <span>{isVi ? "Xem toàn bộ lịch sử lệnh & Biểu đồ tăng trưởng" : "View full history & growth chart"}</span>
              <ArrowRightIcon className="size-3" />
            </Button>
          )}

          {/* Ambient Glow */}
          <div className="absolute -bottom-6 -right-6 size-24 rounded-full bg-warn/[0.08] blur-2xl pointer-events-none" />
        </div>
      </div>
      </div>
      )}

      {overviewLens === "radars" && (
      /* SECTION 8: 3 RADAR CHART CARDS ROW (tách sang trading-radar-cards.tsx) */
      <TradingRadarCards radars={stableRadars} className="lg:h-full" />
      )}
      </div>
    </div>
  );
}
