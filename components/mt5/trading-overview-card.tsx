"use client";

import React, { useCallback, useId, useMemo, useState } from "react";
import {
  InfoIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  TrendingUpIcon,
  LayoutGrid,
  BarChart2,
  CalendarIcon,
  Target,
  ArrowRightIcon,
  LayersIcon,
  HistoryIcon,
  FlameIcon,
  CoinsIcon,
} from "lucide-react";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { formatCurrency } from "@/lib/mt5/format";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { motion, useReducedMotion } from "motion/react";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { Switch } from "@/components/panelui/switch";
import { ReferenceLine, ReferenceDot, ReferenceArea, Tooltip, Line, Area, Bar } from "recharts";
import { EvilAreaChart } from "@/components/evilcharts/charts/recharts-area-chart";
import { EvilComposedChart } from "@/components/evilcharts/charts/recharts-composed-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";
import type { Mt5HistoryTrade, Mt5Position, Mt5AccountSummary } from "@/lib/mt5/types";
import { formatProprQuantity, formatTradeVolume, isProprAccount } from "@/lib/propr/volume-unit";
import { calculateTradingOverview } from "@/lib/mt5/analytics";
import { calculateAccountAgeFromTrades } from "@/lib/mt5/risk-calc";
import { useOptionalPortfolioMt5Data } from "@/lib/mt5/use-mt5-portfolio-data";
import { TradingCalendarCard } from "./trading-calendar-card";
import { TradingRadarCards } from "./trading-radar-cards";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { FROSTED_TOOLTIP_SURFACE } from "@/components/panelui/frosted-surface";
import {
  calculateCumulativeAnalytics,
  calculateCumulativeYAxis,
  resolveChartDotLabelProps,
} from "@/lib/mt5/cumulative-analytics";
import {
  calculateDailyPnlAnalytics,
  formatShortUtcDate,
  parseCalendarDateMs,
} from "@/lib/mt5/daily-analytics";
import {
  OverviewKpiBento,
  OverviewDistributionMatrix,
  PnlRiskStrip,
  QuantEdgeStrip,
  DirectionAndDurationPanel,
} from "./trading-overview";

export type OverviewLens = "summary" | "charts" | "calendar" | "performance" | "radars";

interface TradingOverviewCardProps {
  history: Mt5HistoryTrade[];
  positions: Mt5Position[];
  account: Mt5AccountSummary;
  source?: string;
  onNavigateTab?: (tab: "overview" | "positions" | "history" | "rules" | "calendar" | "integrations") => void;
  activeLens?: OverviewLens;
  onLensChange?: (lens: OverviewLens) => void;
  hideLensBarOnDesktop?: boolean;
  hideLensBar?: boolean;
  className?: string;
}
// Theme-aware chart palettes (light / dark) — synced with the desk design tokens

const EMERALD = { light: ["#03624c"], dark: ["#00df81"] }; // primary / profit (Pinterest Bangladesh Green / Caribbean Green)
const ROSE = { light: ["#e11d48"], dark: ["#f43f5e"] }; // loss
const AMBER = { light: ["#d97706"], dark: ["#f59e0b"] }; // overview-tab accent
const PURPLE = { light: ["#9333ea"], dark: ["#a855f7"] }; // integrations accent
const CYAN = { light: ["#0891b2"], dark: ["#06b6d4"] }; // weekday radar

const CUMULATIVE_CONFIG = {
  cumulativePnl: { label: "Cumulative P&L", colors: EMERALD },
  pnlPos: { label: "Cumulative Gain", colors: EMERALD },
  pnlNeg: { label: "Cumulative Loss", colors: ROSE },
  dayPnlPos: { label: "Daily Profit Bar", colors: EMERALD },
  dayPnlNeg: { label: "Daily Loss Bar", colors: ROSE },
} satisfies ChartConfig;

// Shared card surface — the desk glass pattern (see account-summary-cards)
const CARD =
  "bg-card border border-border rounded-xl p-2.5 sm:p-3 shadow-xs transition-[border-color,box-shadow] duration-200 hover:ring-1 hover:ring-primary/35 hover:border-primary/45 relative overflow-hidden";

const CUMULATIVE_CHART_MARGIN = { margin: { top: 22, right: 24, left: 4, bottom: 6 } };
const CUMULATIVE_X_PADDING = { left: 10, right: 16 };
const DAILY_CHART_MARGIN = { margin: { top: 24, right: 20, left: 4, bottom: 10 } };
const DAILY_X_PADDING = { left: 8, right: 12 };
const DAILY_Y_DOMAIN: [(min: number) => number, (max: number) => number] = [
  (min) => Math.min(0, Math.floor(min * 1.18)),
  (max) => Math.max(0, Math.ceil(max * 1.18)),
];
const ROLLING_SHARPE_CONFIG = {
  rollingSharpe: {
    label: "Rolling Sharpe",
    colors: { light: ["#03624c"], dark: ["#00df81"] },
  },
} satisfies ChartConfig;
const CURRENCY_FORMAT_2DP: Intl.NumberFormatOptions = {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
};

function CustomCumulativeTooltip({ active, payload, label, showStdDev }: any) {
  if (!active || !payload || payload.length === 0) return null;

  const point = payload[0]?.payload;
  if (!point) return null;

  const fmt = (v: number | undefined) => formatCurrency(v);

  const isPos = (point.cumulativePnl ?? 0) >= 0;

  return (
    <div className={cn("rounded-xl p-3 min-w-[190px] text-xs font-sans space-y-1.5 z-50", FROSTED_TOOLTIP_SURFACE)}>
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
    <div className={cn("rounded-xl p-3 min-w-[180px] text-xs font-sans space-y-1.5 z-50", FROSTED_TOOLTIP_SURFACE)}>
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
  activeLens,
  onLensChange,
  hideLensBarOnDesktop = false,
  hideLensBar = false,
  className,
}: TradingOverviewCardProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const shouldReduceMotion = useReducedMotion();
  const svgChartId = useId().replace(/:/g, "");
  const cumClipId = `cumEquityWipeClip-${svgChartId}`;
  const cumGradId = `cumSignGrad-${svgChartId}`;
  const cumStemTextureId = `cumStemTexture-${svgChartId}`;
  const cumStemMaskId = `cumStemMask-${svgChartId}`;
  const cumStemFillId = `cumStemFill-${svgChartId}`;
  const sharpeClipId = `sharpeWipeClip-${svgChartId}`;
  const sharpeGradId = `sharpeLineGrad-${svgChartId}`;

  const isMock = source === "demo" || (source !== "mt5-mcp" && account.login === 88492015);
  const isPropr = isProprAccount(account, source);
  const openPositionsCount = positions.length;
  const openPositionsCostSig = useMemo(() => {
    if (history.length > 0 || positions.length === 0) return "0";
    let swap = 0;
    let comm = 0;
    for (const p of positions) {
      swap += Number(p.swap) || 0;
      comm += Number(p.commission) || 0;
    }
    return `${positions.length}:${swap.toFixed(2)}:${comm.toFixed(2)}`;
  }, [history.length, positions]);
  const accountBaseLogin = account.login;
  const accountBaseName = account.name;
  const accountBaseInitial = account.initialBalance;
  const accountBaseBalance = account.balance;

  // Recompute overview analytics only when closed history, base capital, or open-position count/fees change —
  // avoids tearing & Recharts re-renders on every 0.5s floating equity/price tick.
  const data = React.useMemo(
    () =>
      calculateTradingOverview(
        history,
        positions,
        {
          ...account,
          login: accountBaseLogin,
          name: accountBaseName,
          initialBalance: accountBaseInitial,
          balance: accountBaseBalance,
        },
        3,
        isMock,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      history,
      openPositionsCount,
      openPositionsCostSig,
      accountBaseLogin,
      accountBaseName,
      accountBaseInitial,
      accountBaseBalance,
      isMock,
    ],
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [history, openPositionsCount],
  );
  const sharedPortfolio = useOptionalPortfolioMt5Data();
  const [internalLens, setInternalLens] = useState<OverviewLens>("summary");
  const overviewLens = activeLens ?? internalLens;
  const setOverviewLens = onLensChange ?? setInternalLens;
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
      const cutoffTs = latestTs - 24 * 60 * 60 * 1000;
      const filtered = points.filter((p) => parseTs(p) >= cutoffTs);
      activePoints = filtered.length >= 2 ? filtered : points.slice(-Math.min(points.length, 3));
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

  // Dynamic Net Daily P&L calculation based on Overlay settings and X-Axis mode
  const computedDailyPnlData = React.useMemo(
    () => calculateDailyPnlAnalytics(data.dailyPnl.points, xAxisMode),
    [data.dailyPnl.points, xAxisMode]
  );

  const dailyAxisLabelMap = React.useMemo(
    () => new Map(computedDailyPnlData.points.map((p) => [p.axisKey, p.date])),
    [computedDailyPnlData.points]
  );

  const formatCumYAxisTick = useCallback(
    (val: number) => (val < 0 ? `-$${Math.abs(val).toFixed(2)}` : `$${val.toFixed(2)}`),
    [],
  );
  const formatDailyXAxisTick = useCallback(
    (val: string | number) => dailyAxisLabelMap.get(String(val)) ?? String(val),
    [dailyAxisLabelMap],
  );
  const formatDailyYAxisTick = useCallback(
    (val: number) => (val < 0 ? `-$${Math.abs(val)}` : `$${val}`),
    [],
  );
  const formatSharpeTooltip = useCallback(
    (val: unknown) => [Number(val).toFixed(2), "Rolling Sharpe"] as [string, string],
    [],
  );

  const cumAnimKey = `${timeframe}-${cumViewMode}-${cumXAxisDays}`;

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
    { id: "calendar" as const, label: isVi ? "Lịch P&L" : "Calendar", icon: CalendarIcon },
    { id: "performance" as const, label: isVi ? "Hiệu suất & Chuỗi" : "Performance", icon: BarChart2 },
    { id: "radars" as const, label: isVi ? "Radar phân tích" : "Radars", icon: Target },
  ];

  return (
    <div className={cn("flex flex-col gap-1.5 min-w-0 lg:min-h-0 lg:overflow-hidden text-foreground font-sans selection:bg-bull/20", className)}>
      {/* Viewport-locked Overview Lens Bar — slim level-3 strip distinct from parent MT5 tabs */}
      {!hideLensBar && (
        <div
          className={cn(
            "shrink-0 flex flex-wrap items-center justify-between gap-2 px-1 py-0.5",
            hideLensBarOnDesktop && "xl:hidden"
          )}
        >
        <div
          role="group"
          aria-label={isVi ? "Chế độ xem tổng quan" : "Overview lenses"}
          className="flex flex-wrap items-center gap-1 w-full sm:w-auto"
        >
          {overviewLenses.map((lens) => {
            const LensIcon = lens.icon;
            const active = overviewLens === lens.id;
            return (
              <Button
                key={lens.id}
                type="button"
                variant="ghost"
                size="xs"
                aria-pressed={active}
                onClick={() => setOverviewLens(lens.id)}
                className={cn(
                  "h-7 pointer-coarse:min-h-9 sm:pointer-coarse:min-h-7 gap-1.5 px-2.5 text-xs rounded-lg border transition-colors shrink-0 touch-manipulation",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75 focus-visible:ring-offset-1 focus-visible:ring-offset-background",
                  active
                    ? "border-primary/40 bg-primary/15 text-primary font-semibold shadow-xs hover:not-disabled:bg-primary/20 hover:not-disabled:text-primary"
                    : "border-transparent text-muted-foreground font-medium hover:not-disabled:text-foreground hover:not-disabled:bg-muted/50"
                )}
              >
                <LensIcon className="size-3.5 shrink-0" />
                <span>{lens.label}</span>
              </Button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0 text-xs font-sans tabular-nums">
          {positions.length > 0 && onNavigateTab && (
            <Button
              variant="outline"
              size="xs"
              onClick={() => onNavigateTab("positions")}
              className="text-xs font-semibold gap-1.5"
            >
              <LayersIcon className="size-3.5 text-bull" />
              <span>{positions.length} {isVi ? "vị thế mở" : "open"}</span>
              <ArrowRightIcon className="size-3 text-muted-foreground" />
            </Button>
          )}
          <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-muted/40 border border-border/60 text-muted-foreground">
            <span><strong className="font-mono text-foreground/90">{data.tradingActivity.totalTrades}</strong> {isVi ? "lệnh" : "trades"}</span>
            <span className="opacity-45">·</span>
            <span>PF <strong className="font-mono text-foreground/90">{data.profitFactor.toFixed(2)}</strong></span>
          </span>
        </div>
      </div>
      )}

      <div className="flex flex-col gap-2 min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-y-auto scrollbar-thin pr-0.5">
      {overviewLens === "summary" && (
        <div className="flex flex-col gap-2 lg:flex-1 lg:min-h-0">
          {/* Section 1: Top 4 compact KPI bento tiles */}
          <OverviewKpiBento data={data} className="shrink-0" />

          {/* Section 2: Compact weekly distribution & session matrix row */}
          <OverviewDistributionMatrix data={data} isVi={isVi} className="lg:flex-1 lg:min-h-0" />
        </div>
      )}

      {overviewLens === "charts" && (
      <div className="flex flex-col gap-2 lg:flex-1 lg:min-h-0">
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-2 items-stretch lg:flex-[1.35] lg:min-h-0">
      {/* Section 3: Daily net cumulative P&L */}
      <div className={cn(CARD, "p-2.5 flex flex-col min-h-[260px] lg:min-h-0 lg:h-full relative overflow-hidden")}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-1.5 relative z-10 shrink-0">
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-bull" />
            <h3 className="text-base font-bold text-foreground">Daily Net Cumulative P&L</h3>
          </div>

          <div className="flex items-center gap-2">
            <ButtonGroup aria-label="Timeframe">
              {(["All", "1Y", "1M", "1W", "1D"] as const).map((tf) => (
                <Button
                  key={tf}
                  variant="ghost"
                  size="xs"
                  aria-pressed={timeframe === tf}
                  onClick={() => setTimeframe(tf)}
                  className="h-7 px-2.5 text-xs font-semibold"
                >
                  {tf}
                </Button>
              ))}
            </ButtonGroup>

            {/* Insights Dropdown Popover */}
            <Popover open={cumInsightsOpen} onOpenChange={setCumInsightsOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className={cn(
                    "px-3 text-xs font-semibold gap-1.5",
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
                className="w-[min(460px,calc(100vw-2rem))] max-h-[calc(100dvh-6rem)] overflow-y-auto scrollbar-thin p-3 rounded-2xl text-xs select-none"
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
                  <div className="space-y-1.5 bg-muted/50 border border-border p-2.5 rounded-xl">
                    <div className="text-[10px] font-bold text-muted-foreground tracking-wider uppercase mb-1.5">
                      Trend Lines &amp; Bands
                    </div>
                    <div className="flex items-center justify-between py-0.5">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-[#a855f7]" />
                        <span className="font-medium text-foreground">MA 7</span>
                      </div>
                      <Switch size="sm" label="MA 7" checked={cumShowMa7} onCheckedChange={setCumShowMa7} />
                    </div>
                    <div className="flex items-center justify-between py-0.5">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-[#ec4899]" />
                        <span className="font-medium text-foreground">EMA 10</span>
                      </div>
                      <Switch size="sm" label="EMA 10" checked={cumShowEma10} onCheckedChange={setCumShowEma10} />
                    </div>
                    <div className="flex items-center justify-between py-0.5">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-[#06b6d4]" />
                        <span className="font-medium text-foreground">EMA 20</span>
                      </div>
                      <Switch size="sm" label="EMA 20" checked={cumShowEma20} onCheckedChange={setCumShowEma20} />
                    </div>
                    <div className="flex items-center justify-between py-0.5">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-[#f59e0b]" />
                        <span className="font-medium text-foreground">MA 30</span>
                      </div>
                      <Switch size="sm" label="MA 30" checked={cumShowMa30} onCheckedChange={setCumShowMa30} />
                    </div>
                    <div className="flex items-center justify-between py-0.5">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-primary" />
                        <span className="font-medium text-foreground">Bollinger Bands</span>
                      </div>
                      <Switch
                        size="sm"
                        label="Bollinger Bands"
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
                        label="Linear Regression"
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
                        label="Std-Dev Bands"
                        checked={cumShowStdDevBands}
                        onCheckedChange={setCumShowStdDevBands}
                      />
                    </div>
                  </div>

                  {/* Right Column: Analytics, Visuals, View & Axis */}
                  <div className="flex flex-col justify-between gap-2.5">
                    <div className="space-y-1.5 bg-muted/50 border border-border p-2.5 rounded-xl">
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
                          label="Market Regime"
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
                          label="Rolling Sharpe"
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
                          label="Daily P&L Bars"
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
                          label="Monthly Dividers"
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
                        <ButtonGroup aria-label="View Mode" className="w-full *:flex-1">
                          {(["equity", "drawdown", "both"] as const).map((mode) => (
                            <Button
                              key={mode}
                              variant="ghost"
                              size="xs"
                              aria-pressed={cumViewMode === mode}
                              onClick={() => setCumViewMode(mode)}
                              className="h-7 text-[11px] capitalize font-semibold"
                            >
                              {mode === "equity" ? "Equity" : mode === "drawdown" ? "Drawdown" : "Both"}
                            </Button>
                          ))}
                        </ButtonGroup>
                      </div>

                      <div>
                        <div className="text-[10px] font-bold text-muted-foreground tracking-wider uppercase mb-1">
                          X-Axis Days
                        </div>
                        <ButtonGroup aria-label="X-Axis Days" className="w-full *:flex-1">
                          {(["trading", "weekdays", "calendar"] as const).map((days) => (
                            <Button
                              key={days}
                              variant="ghost"
                              size="xs"
                              aria-pressed={cumXAxisDays === days}
                              onClick={() => setCumXAxisDays(days)}
                              className="h-7 text-[11px] capitalize font-semibold"
                            >
                              {days === "trading"
                                ? "Trading"
                                : days === "weekdays"
                                ? "Weekdays"
                                : "Calendar"}
                            </Button>
                          ))}
                        </ButtonGroup>
                      </div>
                    </div>
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </div>

        <div className="h-56 lg:h-auto lg:flex-1 lg:min-h-[150px] w-full relative">
          <EvilAreaChart
            data={computedCumulativeData.points}
            config={CUMULATIVE_CONFIG}
            className="h-56 lg:h-full w-full aspect-auto"
            chartProps={CUMULATIVE_CHART_MARGIN}
          >
            <EvilAreaChart.XAxis dataKey="date" padding={CUMULATIVE_X_PADDING} />
            <EvilAreaChart.YAxis
              domain={cumYDomain}
              ticks={cumYTicks}
              tickFormatter={formatCumYAxisTick}
            />
            <Tooltip content={<CustomCumulativeTooltip showStdDev={cumShowStdDevBands} />} />

            <defs>
              <clipPath id={cumClipId} clipPathUnits="objectBoundingBox">
                {shouldReduceMotion ? (
                  <rect x="0" y="0" width="1" height="1" />
                ) : (
                  <motion.rect
                    key={cumAnimKey}
                    x="0"
                    y="0"
                    height="1"
                    initial={{ width: 0 }}
                    animate={{ width: 1 }}
                    transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
                  />
                )}
              </clipPath>

              <linearGradient id={cumGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#00df81" />
                <stop offset={`${zeroOffsetPercent}%`} stopColor="#00df81" />
                <stop offset={`${zeroOffsetPercent + 0.1}%`} stopColor="#f43f5e" />
                <stop offset="100%" stopColor="#f43f5e" />
              </linearGradient>

              {/* Vertical CRT Stem Fill Pattern */}
              <pattern
                id={cumStemTextureId}
                patternUnits="userSpaceOnUse"
                width="4"
                height="4"
              >
                <line x1="2" y1="0" x2="2" y2="4" stroke="#ffffff" strokeWidth="1.2" />
              </pattern>

              <mask id={cumStemMaskId}>
                <rect width="100%" height="100%" fill={`url(#${cumStemTextureId})`} fillOpacity="0.35" />
              </mask>

              <pattern id={cumStemFillId} patternUnits="userSpaceOnUse" width="100%" height="100%">
                <rect width="100%" height="100%" fill={`url(#${cumGradId})`} mask={`url(#${cumStemMaskId})`} />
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
                  style={{ clipPath: `url(#${cumClipId})` }}
                />
                <Line
                  type="monotone"
                  dataKey="bollingerLower"
                  stroke="#818cf8"
                  strokeDasharray="3 3"
                  strokeWidth={1.2}
                  dot={false}
                  isAnimationActive={false}
                  style={{ clipPath: `url(#${cumClipId})` }}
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
                stroke={`url(#${cumGradId})`}
                strokeWidth={2.5}
                fill={`url(#${cumStemFillId})`}
                baseValue={0}
                isAnimationActive={false}
                style={{ clipPath: `url(#${cumClipId})` }}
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
                style={{ clipPath: `url(#${cumClipId})` }}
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
                style={{ clipPath: `url(#${cumClipId})` }}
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
                style={{ clipPath: `url(#${cumClipId})` }}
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
                style={{ clipPath: `url(#${cumClipId})` }}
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
                style={{ clipPath: `url(#${cumClipId})` }}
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
                style={{ clipPath: `url(#${cumClipId})` }}
              />
            )}

            {/* Monthly Dividers matching Image 1 */}
            {cumShowMonthlyDividers &&
              computedCumulativeData.monthDividers.map((divider) => {
                const divIdx = computedCumulativeData.points.findIndex(
                  (p) => p.date === divider.date,
                );
                const totalPts = computedCumulativeData.points.length;
                const divAnchor =
                  totalPts > 1 && divIdx >= 0
                    ? divIdx / (totalPts - 1) >= 0.88
                      ? "end"
                      : divIdx / (totalPts - 1) <= 0.12
                        ? "start"
                        : "middle"
                    : "middle";
                return (
                  <ReferenceLine
                    key={`month-${divider.date}`}
                    x={divider.date}
                    stroke="rgba(255, 255, 255, 0.25)"
                    strokeDasharray="3 3"
                    label={{
                      value: divider.label,
                      position: "top",
                      dy: -4,
                      textAnchor: divAnchor,
                      fill: "#9ca3af",
                      fontSize: 10,
                      fontWeight: "bold",
                    }}
                  />
                );
              })}

            <ReferenceLine
              y={0}
              stroke="rgba(255, 255, 255, 0.25)"
              strokeDasharray="3 3"
              label={{ value: "Breakeven", position: "insideTopLeft", dy: -2, fill: "#6b7280", fontSize: 10 }}
            />

            {(() => {
              const pts = computedCumulativeData.points;
              const total = pts.length;
              if (total === 0) return null;
              const [yMin, yMax] = cumYDomain;

              const bestIdx = filteredCumulative.bestDayDate
                ? (() => {
                    const matched = pts.findIndex((p) => {
                      if (p.date === filteredCumulative.bestDayDate) return true;
                      const ms = parseCalendarDateMs(p);
                      return ms !== null && formatShortUtcDate(ms) === filteredCumulative.bestDayDate;
                    });
                    return matched >= 0 ? matched : pts.findIndex((p) => p.isPeak);
                  })()
                : -1;
              const bestDotPoint = bestIdx >= 0 ? pts[bestIdx] : null;

              const worstIdx = filteredCumulative.worstDayDate
                ? (() => {
                    const matched = pts.findIndex((p) => {
                      if (p.date === filteredCumulative.worstDayDate) return true;
                      const ms = parseCalendarDateMs(p);
                      return ms !== null && formatShortUtcDate(ms) === filteredCumulative.worstDayDate;
                    });
                    return matched >= 0 ? matched : pts.findIndex((p) => p.isTrough);
                  })()
                : -1;
              const worstDotPoint = worstIdx >= 0 ? pts[worstIdx] : null;

              const lastIdx = total - 1;
              const lastP = pts[lastIdx];
              const isNearTrough =
                Boolean(lastP) && Math.abs(lastP.cumulativePnl - filteredCumulative.trough) < 15;
              const showLowBadge =
                Boolean(lastP) &&
                isNearTrough &&
                lastP.date !== filteredCumulative.worstDayDate &&
                worstIdx !== lastIdx;

              return (
                <>
                  {bestDotPoint && (
                    <ReferenceDot
                      x={bestDotPoint.date}
                      y={bestDotPoint.cumulativePnl}
                      r={5}
                      fill="#00df81"
                      stroke="#03624c"
                      strokeWidth={2}
                      label={resolveChartDotLabelProps({
                        value: "Best Day",
                        index: bestIdx,
                        total,
                        y: bestDotPoint.cumulativePnl,
                        yMin,
                        yMax,
                        preferredPosition: "top",
                        fill: "#00df81",
                      })}
                    />
                  )}
                  {worstDotPoint && (
                    <ReferenceDot
                      x={worstDotPoint.date}
                      y={worstDotPoint.cumulativePnl}
                      r={5}
                      fill="#f43f5e"
                      stroke="#be123c"
                      strokeWidth={2}
                      label={resolveChartDotLabelProps({
                        value: "Worst Day",
                        index: worstIdx,
                        total,
                        y: worstDotPoint.cumulativePnl,
                        yMin,
                        yMax,
                        preferredPosition: "bottom",
                        fill: "#f43f5e",
                      })}
                    />
                  )}
                  {showLowBadge && lastP && (
                    <ReferenceDot
                      x={lastP.date}
                      y={lastP.cumulativePnl}
                      r={5}
                      fill="#f43f5e"
                      stroke="#be123c"
                      strokeWidth={2}
                      label={resolveChartDotLabelProps({
                        value: "▼ Low",
                        index: lastIdx,
                        total,
                        y: lastP.cumulativePnl,
                        yMin,
                        yMax,
                        preferredPosition: "bottom",
                        fill: "#f43f5e",
                      })}
                    />
                  )}
                </>
              );
            })()}
          </EvilAreaChart>
        </div>

        {/* Bottom Metrics Bar */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-border text-xs relative z-10 shrink-0">
          <div className="flex items-center gap-1.5 bg-muted/60 border border-border px-2.5 py-1 rounded-lg">
            <span className="text-muted-foreground">Current:</span>
            <span
              className={cn(
                "font-extrabold font-mono",
                filteredCumulative.current >= 0 ? "text-bull" : "text-bear"
              )}
            >
              <RollingNumber
                value={filteredCumulative.current}
                format={CURRENCY_FORMAT_2DP}
                duration={280}
              />
            </span>
          </div>

          <div className="flex items-center gap-1.5 bg-muted/60 border border-border px-2.5 py-1 rounded-lg">
            <span className="text-muted-foreground">Period:</span>
            <span
              className={cn(
                "font-extrabold font-mono",
                filteredCumulative.period >= 0 ? "text-bull" : "text-bear"
              )}
            >
              <RollingNumber
                value={filteredCumulative.period}
                format={CURRENCY_FORMAT_2DP}
                duration={280}
              />
            </span>
          </div>

          <div className="flex items-center gap-1.5 bg-muted/60 border border-border px-2.5 py-1 rounded-lg">
            <span className="size-2 rounded-full bg-bull shadow-[0_0_6px_rgba(16,185,129,0.8)]" />
            <span className="text-muted-foreground">Peak:</span>
            <span className="font-extrabold font-mono text-foreground">
              <RollingNumber
                value={filteredCumulative.peak}
                format={CURRENCY_FORMAT_2DP}
                duration={280}
              />
            </span>
          </div>

          <div className="flex items-center gap-1.5 bg-muted/60 border border-border px-2.5 py-1 rounded-lg">
            <span className="size-2 rounded-full bg-bear shadow-[0_0_6px_rgba(244,63,94,0.8)]" />
            <span className="text-muted-foreground">Trough:</span>
            <span className="font-extrabold font-mono text-foreground">
              <RollingNumber
                value={filteredCumulative.trough}
                format={CURRENCY_FORMAT_2DP}
                duration={280}
              />
            </span>
          </div>

          {cumShowMarketRegime && (
            <div className="flex items-center gap-1.5 bg-muted/60 border border-border px-2.5 py-1 rounded-lg">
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
            <div className="flex items-center gap-1.5 bg-muted/60 border border-border px-2.5 py-1 rounded-lg">
              <span className="text-muted-foreground">Rolling Sharpe:</span>
              <span className="font-extrabold font-mono text-warn">
                {computedCumulativeData.avgSharpe.toFixed(2)}
              </span>
            </div>
          )}
        </div>

        {/* Ambient Glow (pure radial gradient, zero GPU blur pass) */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-48 rounded-full bg-[radial-gradient(closest-side,rgba(0,223,129,0.08),transparent)] pointer-events-none" />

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
                config={ROLLING_SHARPE_CONFIG}
                className="h-24 w-full"
              >
                <EvilAreaChart.XAxis dataKey="date" />
                <EvilAreaChart.YAxis domain={[-3.5, 3.5]} ticks={[-3, 0, 3]} />
                <EvilAreaChart.Tooltip
                  roundness="lg"
                  formatter={formatSharpeTooltip}
                />
                <ReferenceLine
                  y={0}
                  stroke="rgba(255, 255, 255, 0.25)"
                  strokeDasharray="3 3"
                />

                <defs>
                  <clipPath id={sharpeClipId} clipPathUnits="objectBoundingBox">
                    {shouldReduceMotion ? (
                      <rect x="0" y="0" width="1" height="1" />
                    ) : (
                      <motion.rect
                        key={cumAnimKey}
                        x="0"
                        y="0"
                        height="1"
                        initial={{ width: 0 }}
                        animate={{ width: 1 }}
                        transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
                      />
                    )}
                  </clipPath>
                  <linearGradient id={sharpeGradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#00df81" />
                    <stop offset="50%" stopColor="#00df81" />
                    <stop offset="50.1%" stopColor="#f43f5e" />
                    <stop offset="100%" stopColor="#f43f5e" />
                  </linearGradient>
                </defs>

                <Line
                  type="monotone"
                  dataKey="rollingSharpe"
                  stroke={`url(#${sharpeGradId})`}
                  strokeWidth={1.8}
                  dot={false}
                  isAnimationActive={false}
                  style={{ clipPath: `url(#${sharpeClipId})` }}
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
      <div className={cn(CARD, "p-2.5 flex flex-col min-h-[260px] lg:min-h-0 lg:h-full relative overflow-hidden z-30 before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent")}>
        <div className="flex items-center justify-between mb-1.5 relative z-10 shrink-0 gap-2">
          <div className="flex items-center gap-2 text-base font-bold text-foreground min-w-0">
            <span className="size-2 rounded-full bg-bull shadow-xs shrink-0" />
            <span className="truncate">Net Daily P&L</span>
            <InfoIcon className="size-4 opacity-50 hover:opacity-100 transition-opacity shrink-0" />
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {showMa30 && computedDailyPnlData.points.length < 30 && (
              <span
                title={`Need 30 days for 30-Day MA (Have ${computedDailyPnlData.points.length} days)`}
                className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-warn/30 bg-warn/10 text-[11px] font-mono text-warn"
              >
                <span className="size-1.5 rounded-full bg-warn" />
                <span>30D MA: {computedDailyPnlData.points.length}/30d</span>
              </span>
            )}

          {/* Overlay Dropdown Popover (Radix Portal prevents overflow-hidden/bottom clipping) */}
          <Popover open={isOverlayOpen} onOpenChange={setIsOverlayOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className={cn(
                  "px-3 text-xs font-semibold gap-1.5",
                  isOverlayOpen && "border-warn/50 bg-warn/15 text-warn hover:not-disabled:bg-warn/20 hover:not-disabled:text-warn"
                )}
              >
                <span>Overlay</span>
                <ChevronDownIcon className={cn("size-3.5 transition-transform duration-200 ease-out", isOverlayOpen && "rotate-180")} />
                {(showMa7 || showMa30 || showLinearReg || showMonthlyDividers) && (
                  <span className="size-1.5 rounded-full bg-warn" />
                )}
              </Button>
            </PopoverTrigger>

            <PopoverContent
              align="end"
              sideOffset={8}
              collisionPadding={12}
              className="w-[min(450px,calc(100vw-2rem))] max-h-[calc(100dvh-6rem)] overflow-y-auto scrollbar-thin p-3 rounded-2xl text-xs select-none"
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
                <div className="space-y-1.5 bg-muted/50 border border-border p-2.5 rounded-xl">
                  <div className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase mb-1.5">
                    Averages &amp; Signals
                  </div>
                  <div className="flex items-center justify-between py-0.5">
                    <div className="flex items-center gap-2">
                      <span className="size-2 rounded-full bg-primary" />
                      <span className="font-medium text-foreground">7-Day MA</span>
                    </div>
                    <Switch size="sm" label="7-Day MA" checked={showMa7} onCheckedChange={setShowMa7} />
                  </div>
                  <div className="flex items-center justify-between py-0.5">
                    <div className="flex items-center gap-2">
                      <span className="size-2 rounded-full bg-warn" />
                      <span className="font-medium text-foreground">30-Day MA</span>
                    </div>
                    <Switch size="sm" label="30-Day MA" checked={showMa30} onCheckedChange={setShowMa30} />
                  </div>
                  <div className="flex items-center justify-between py-0.5">
                    <div className="flex items-center gap-2">
                      <span className="size-2 rounded-full bg-info" />
                      <span className="font-medium text-foreground">Linear Regression</span>
                    </div>
                    <Switch size="sm" label="Linear Regression" checked={showLinearReg} onCheckedChange={setShowLinearReg} />
                  </div>
                  <div className="flex items-center justify-between py-0.5">
                    <div className="flex items-center gap-2">
                      <span className="size-2 rounded-full bg-info" />
                      <span className="font-medium text-foreground">Expected Range</span>
                    </div>
                    <Switch size="sm" label="Expected Range" checked={showExpectedRange} onCheckedChange={setShowExpectedRange} />
                  </div>
                  <div className="flex items-center justify-between py-0.5">
                    <div className="flex items-center gap-2">
                      <span className="size-2 rounded-full bg-warn" />
                      <span className="font-medium text-foreground">Outliers</span>
                    </div>
                    <Switch size="sm" label="Outliers" checked={showOutliers} onCheckedChange={setShowOutliers} />
                  </div>
                  <div className="flex items-center justify-between py-0.5">
                    <div className="flex items-center gap-2">
                      <span className="size-2 rounded-full bg-muted-foreground" />
                      <span className="font-medium text-foreground">Monthly Dividers</span>
                    </div>
                    <Switch size="sm" label="Monthly Dividers" checked={showMonthlyDividers} onCheckedChange={setShowMonthlyDividers} />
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
                        <Button
                          key={mode.id}
                          variant={active ? "secondary" : "outline"}
                          fullWidth
                          onClick={() => setXAxisMode(mode.id)}
                          className={cn(
                            "h-auto items-start justify-start gap-2 p-2 text-left whitespace-normal",
                            active && "bg-warn/15 border border-warn/40 text-warn hover:not-disabled:bg-warn/20"
                          )}
                        >
                          <span
                            className={cn(
                              "mt-1 size-2 rounded-full shrink-0",
                              active ? "bg-warn" : "bg-muted-foreground/40"
                            )}
                          />
                          <div className="min-w-0">
                            <div className={cn("font-semibold text-[11px]", active ? "text-warn" : "text-foreground")}>
                              {mode.label}
                            </div>
                            <div className="text-[10px] text-muted-foreground leading-tight">{mode.desc}</div>
                          </div>
                        </Button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </PopoverContent>
          </Popover>
          </div>
        </div>

        <div className="h-56 lg:h-auto lg:flex-1 lg:min-h-[150px] w-full">
          <EvilComposedChart
            data={computedDailyPnlData.points}
            config={DYNAMIC_DAILY_CONFIG}
            className="h-56 lg:h-full w-full aspect-auto"
            chartProps={DAILY_CHART_MARGIN}
          >
            <EvilComposedChart.XAxis
              dataKey="axisKey"
              padding={DAILY_X_PADDING}
              tickFormatter={formatDailyXAxisTick}
            />
            <EvilComposedChart.YAxis
              domain={DAILY_Y_DOMAIN}
              tickFormatter={formatDailyYAxisTick}
            />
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
              computedDailyPnlData.monthDividers.map((div) => {
                const divIdx = computedDailyPnlData.points.findIndex(
                  (p) => p.axisKey === div.axisKey,
                );
                const totalPts = computedDailyPnlData.points.length;
                const divAnchor =
                  totalPts > 1 && divIdx >= 0
                    ? divIdx / (totalPts - 1) >= 0.88
                      ? "end"
                      : divIdx / (totalPts - 1) <= 0.12
                        ? "start"
                        : "middle"
                    : "middle";
                return (
                  <ReferenceLine
                    key={div.key}
                    x={div.axisKey}
                    strokeDasharray="3 3"
                    stroke="#4b5563"
                    label={{
                      value: div.monthLabel,
                      position: "top",
                      dy: -4,
                      textAnchor: divAnchor,
                      fill: "#9ca3af",
                      fontSize: 10,
                    }}
                  />
                );
              })}
            {(() => {
              const pts = computedDailyPnlData.points;
              const total = pts.length;
              if (total === 0) return null;
              let yMin = 0;
              let yMax = 0;
              for (const p of pts) {
                const v = Number(p.pnl ?? 0);
                if (v < yMin) yMin = v;
                if (v > yMax) yMax = v;
              }
              yMin = Math.floor(yMin * 1.18);
              yMax = Math.ceil(yMax * 1.18);

              const bestIdx = computedDailyPnlData.bestDayKey
                ? pts.findIndex((p) => p.axisKey === computedDailyPnlData.bestDayKey)
                : -1;
              const worstIdx = computedDailyPnlData.worstDayKey
                ? pts.findIndex((p) => p.axisKey === computedDailyPnlData.worstDayKey)
                : -1;

              return (
                <>
                  {computedDailyPnlData.bestDayKey && (
                    <ReferenceDot
                      x={computedDailyPnlData.bestDayKey}
                      y={computedDailyPnlData.bestDayVal}
                      r={5}
                      fill="#00df81"
                      stroke="#03624c"
                      strokeWidth={2}
                      label={resolveChartDotLabelProps({
                        value: "Best Day",
                        index: bestIdx,
                        total,
                        y: computedDailyPnlData.bestDayVal,
                        yMin,
                        yMax,
                        preferredPosition: "top",
                        fill: "#00df81",
                      })}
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
                      label={resolveChartDotLabelProps({
                        value: "Worst Day",
                        index: worstIdx,
                        total,
                        y: computedDailyPnlData.worstDayVal,
                        yMin,
                        yMax,
                        preferredPosition: "bottom",
                        fill: "#f43f5e",
                      })}
                    />
                  )}
                </>
              );
            })()}
          </EvilComposedChart>
        </div>

        {/* Ambient Glow (pure radial gradient, zero GPU blur pass) */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 size-56 rounded-full bg-[radial-gradient(closest-side,rgba(0,223,129,0.08),transparent)] pointer-events-none" />
      </div>
      </div>

      {/* Bottom Risk & R-Multiple Strip */}
      <PnlRiskStrip
        cumulativePoints={computedCumulativeData.points}
        quantMetrics={data.quantMetrics}
        rDistribution={data.rDistribution}
        isVi={isVi}
        className="lg:flex-1 lg:min-h-[175px]"
      />
      </div>
      )}

      {overviewLens === "calendar" && (
        <TradingCalendarCard account={account} history={history} className="lg:flex-1 lg:min-h-0" />
      )}

      {overviewLens === "performance" && (
      <div className="flex flex-col gap-2 lg:flex-1 lg:min-h-0">
      {/* Section 5: Institutional performance & expectancy bento matrix */}
      <div className={cn(CARD, "shrink-0 p-2 sm:p-2.5 relative overflow-hidden before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent")}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5 relative z-10">
          <div className="flex items-center gap-2 min-w-0">
            <span className="size-2 rounded-full bg-primary shadow-xs shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-foreground tracking-tight">
                Institutional Performance & Expectancy Matrix
              </h3>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="bg-muted/60 border border-border px-2 py-0.5 rounded-lg text-[11px] font-mono text-muted-foreground font-semibold">
              {data.tradingActivity.totalTrades} {isVi ? "lệnh đóng" : "trades"} · {data.tradingActivity.tradingDays} {isVi ? "ngày gd" : "days"}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2 relative z-10">
          {/* Bento Block 1: Profit & Expectancy */}
          <div className="space-y-1 bg-muted/50 border border-border p-2 rounded-xl flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-bull border-l-2 border-bull pl-2 mb-1">
                <TrendingUpIcon className="size-3.5" />
                <span>{isVi ? "Lợi Nhuận & Expectancy" : "Profit & Expectancy"}</span>
              </div>
              <div className="space-y-0.5 text-[11px] leading-tight">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">{isVi ? "Profit Factor" : "Profit Factor"}</span>
                  <span
                    className={cn(
                      "font-bold font-mono text-xs tabular-nums",
                      data.profitFactor >= 1.5 ? "text-bull" : data.profitFactor >= 1.0 ? "text-warn" : "text-bear"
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
            <div className="pt-1 border-t border-border flex items-center justify-between text-[11px] text-muted-foreground font-mono">
              <span>{isVi ? "Lãi tb mỗi lệnh:" : "Avg Trade P&L:"}</span>
              <span className={cn("font-bold tabular-nums", data.pnlStats.avgTradePnL >= 0 ? "text-bull" : "text-bear")}>
                {data.pnlStats.avgTradePnL >= 0 ? "+" : ""}${data.pnlStats.avgTradePnL.toFixed(2)}
              </span>
            </div>
          </div>

          {/* Bento Block 2: Win / Loss Dynamics */}
          <div className="space-y-1 bg-muted/50 border border-border p-2 rounded-xl flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-info border-l-2 border-info pl-2 mb-1">
                <Target className="size-3.5" />
                <span>{isVi ? "Động Học Thắng / Thua" : "Win / Loss Dynamics"}</span>
              </div>
              <div className="space-y-0.5 text-[11px] leading-tight">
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
            <div className="pt-1 border-t border-border flex items-center justify-between text-[11px] text-muted-foreground font-mono">
              <span>{isVi ? "Phân bổ lệnh:" : "Trade split:"}</span>
              <span><strong className="text-bull">{data.winsCount}W</strong> · <strong className="text-bear">{data.lossesCount}L</strong> · {data.beCount || 0}BE</span>
            </div>
          </div>

          {/* Bento Block 3: Streaks & Records */}
          <div className="space-y-1 bg-muted/50 border border-border p-2 rounded-xl flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-primary border-l-2 border-primary pl-2 mb-1">
                <FlameIcon className="size-3.5" />
                <span>{isVi ? "Chuỗi Lệnh & Kỷ Lục" : "Streaks & Records"}</span>
              </div>
              <div className="space-y-0.5 text-[11px] leading-tight">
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
            <div className="pt-1 border-t border-border flex items-center justify-between text-[11px] text-muted-foreground font-mono">
              <span>{isVi ? "Tuần tốt/xấu nhất:" : "Best/Worst Week:"}</span>
              <span><strong className="text-bull">+${data.performanceOverview.weeklyBest.toFixed(0)}</strong> / <strong className="text-bear">-${Math.abs(data.performanceOverview.weeklyWorst).toFixed(0)}</strong></span>
            </div>
          </div>

          {/* Bento Block 4: Volume & Costs */}
          <div className="space-y-1 bg-muted/50 border border-border p-2 rounded-xl flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-warn border-l-2 border-warn pl-2 mb-1">
                <CoinsIcon className="size-3.5" />
                <span>{isVi ? "Khối Lượng & Chi Phí" : "Volume & Fees"}</span>
              </div>
              <div className="space-y-0.5 text-[11px] leading-tight">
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
                    {isPropr ? formatProprQuantity(data.tradingActivity.avgDailyVolume) : data.tradingActivity.avgDailyVolume.toFixed(2)}{" "}
                    <span className="text-[11px] font-normal text-muted-foreground">
                      {isPropr ? "units" : "lots"}
                    </span>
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
            <div className="pt-1 border-t border-border flex items-center justify-between text-[11px] text-muted-foreground font-mono">
              <span>{isVi ? "Tuổi tài khoản:" : "Account Age:"}</span>
              <span className="font-bold text-foreground">
                {accountAge.accountAgeDays > 0 ? `${accountAge.accountAgeDays} ${isVi ? "ngày" : "days"}` : (isVi ? "Chưa vào lệnh" : "No trades")}
              </span>
            </div>
          </div>
        </div>

        {/* Quant Edge Strip */}
        <QuantEdgeStrip quant={data.quantMetrics} isVi={isVi} />

        {/* Ambient Glow (pure radial gradient, zero GPU blur pass) */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 size-56 rounded-full bg-[radial-gradient(closest-side,rgba(var(--primary-rgb,16,185,129),0.08),transparent)] pointer-events-none" />
      </div>

      {/* Section 6: Long/short & hold-time edge + Execution & Positions Hub */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 items-stretch lg:flex-1 lg:min-h-0">
        <div className="lg:col-span-7 min-w-0 lg:h-full">
          <DirectionAndDurationPanel
            directionFilter={directionFilter}
            onDirectionChange={setDirectionFilter}
            computedLongShortStats={computedLongShortStats}
            directionComparison={data.directionComparison}
            durationBuckets={data.durationBuckets}
            isVi={isVi}
            cardClassName={cn(CARD, "lg:h-full lg:min-h-0 p-2.5")}
          />
        </div>

        {/* Fast Execution & Order Distribution Hub */}
        <div className={cn("lg:col-span-5", CARD, "p-2.5 flex flex-col gap-1.5 max-h-[460px] lg:max-h-none lg:h-full lg:min-h-0 relative overflow-hidden before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent")}>
          {/* Header */}
          <div className="relative z-10 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-foreground min-w-0">
              <span className="size-2 rounded-full bg-warn shadow-xs shrink-0" />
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

          {/* Open Positions Snapshot OR Pre-Trade Readiness when Flat */}
          {positions.length > 0 ? (
            <div className="relative z-10 shrink-0 bg-muted/50 border border-border px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <LayersIcon className="size-3.5 text-primary shrink-0" />
                <div className="min-w-0 truncate">
                  <span className="font-medium text-foreground">
                    {positions.length} {isVi ? "lệnh mở" : "open"}
                  </span>
                  <span className="text-muted-foreground mx-1.5">·</span>
                  <span
                    className={cn(
                      "font-mono font-bold tabular-nums",
                      (account.floatingProfit || 0) >= 0 ? "text-bull" : "text-bear"
                    )}
                  >
                    {(account.floatingProfit || 0) >= 0 ? "+" : ""}${Number(account.floatingProfit || 0).toFixed(2)}
                  </span>
                </div>
              </div>
              {onNavigateTab && (
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => onNavigateTab("positions")}
                  className="h-6 px-2 text-[11px] font-semibold gap-1"
                >
                  <span>{isVi ? "Quản lý" : "Manage"}</span>
                  <ArrowRightIcon className="size-3 text-bull" />
                </Button>
              )}
            </div>
          ) : (
            <div className="relative z-10 shrink-0 grid grid-cols-2 gap-1.5 bg-muted/40 border border-border p-2 rounded-xl text-[11px] font-mono tabular-nums">
              <div className="flex items-center justify-between px-1.5 py-1 rounded-md bg-background/40">
                <span className="font-sans text-muted-foreground text-[10px]">
                  {isVi ? "Đệm ngày" : "Daily Buffer"}
                </span>
                <span className="font-bold text-bull">
                  {sharedPortfolio?.risk?.daily
                    ? `$${sharedPortfolio.risk.daily.bufferRemaining.toFixed(0)} (${sharedPortfolio.risk.daily.remainingInR.toFixed(1)}R)`
                    : `$${Number(account.freeMargin || account.balance || 0).toFixed(0)}`}
                </span>
              </div>
              <div className="flex items-center justify-between px-1.5 py-1 rounded-md bg-background/40">
                <span className="font-sans text-muted-foreground text-[10px]">
                  {isVi ? "Nhịp lệnh" : "Trades Today"}
                </span>
                <span className="font-bold text-foreground">
                  {data.quantMetrics ? `${data.quantMetrics.tradesToday} / ${data.quantMetrics.avgTradesPerDay.toFixed(1)}d` : "0"}
                </span>
              </div>
              <div className="flex items-center justify-between px-1.5 py-1 rounded-md bg-background/40">
                <span className="font-sans text-muted-foreground text-[10px]">
                  {isVi ? "Kỷ luật" : "Discipline"}
                </span>
                <span className="font-bold text-foreground">
                  {sharedPortfolio?.biasReport
                    ? `${sharedPortfolio.biasReport.biasMetrics.overallDisciplineScore}/100`
                    : data.quantMetrics?.currentStreakType !== "flat"
                      ? `${data.quantMetrics?.currentStreakCount}${data.quantMetrics?.currentStreakType === "win" ? "W" : "L"} strk`
                      : "Ready"}
                </span>
              </div>
              <div className="flex items-center justify-between px-1.5 py-1 rounded-md bg-background/40">
                <span className="font-sans text-muted-foreground text-[10px]">
                  {isVi ? "Tâm lý" : "Revenge"}
                </span>
                <span
                  className={cn(
                    "font-bold",
                    (sharedPortfolio?.biasReport?.biasMetrics.revenge.incidentCount ?? 0) > 0
                      ? "text-warn"
                      : "text-bull"
                  )}
                >
                  {sharedPortfolio?.biasReport
                    ? sharedPortfolio.biasReport.biasMetrics.revenge.incidentCount > 0
                      ? `${sharedPortfolio.biasReport.biasMetrics.revenge.incidentCount} alerts`
                      : "Clean"
                    : "100% Cash"}
                </span>
              </div>
            </div>
          )}

          {/* Scrollable Recent Executions Feed */}
          <div className="relative z-10 flex-1 min-h-0 flex flex-col bg-muted/50 border border-border p-2.5 rounded-xl gap-1.5">
            <div className="flex items-center justify-between gap-2 text-xs shrink-0">
              <span className="text-muted-foreground font-medium flex items-center gap-1.5">
                <HistoryIcon className="size-3.5 text-info" />
                {isVi ? "Lệnh đóng gần nhất" : "Recent Executions"}
              </span>
              <div className="flex items-center gap-1.5">
                {data.quantMetrics && data.quantMetrics.recentForm.length > 0 && (
                  <div className="flex items-center gap-0.5" title="Last 10 trades form">
                    {data.quantMetrics.recentForm.map((f, idx) => (
                      <span
                        key={idx}
                        className={cn(
                          "size-2 rounded-xs",
                          f === "W" ? "bg-bull" : f === "L" ? "bg-bear" : "bg-muted-foreground/50"
                        )}
                      />
                    ))}
                  </div>
                )}
                <span className="text-[10px] text-muted-foreground font-mono">
                  {data.recentTrades.length}
                </span>
              </div>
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
                    className="flex items-center justify-between gap-2 py-1 px-2 rounded-lg bg-background/40 hover:bg-white/[0.04] transition-colors text-xs font-mono"
                  >
                    <div className="flex items-center gap-1.5 min-w-0 truncate">
                      <span
                        className={cn(
                          "px-1 py-0.5 rounded text-[9px] font-bold shrink-0",
                          t.type === "BUY" ? "bg-bull/15 text-bull" : "bg-bear/15 text-bear"
                        )}
                      >
                        {t.type}
                      </span>
                      <span className="font-bold text-foreground truncate">{t.symbol}</span>
                      {typeof t.volume === "number" && t.volume > 0 && (
                        <span className="text-[10px] text-muted-foreground shrink-0">
                          {formatTradeVolume(t.volume, t.symbol, isPropr, "L")}
                        </span>
                      )}
                      {t.duration && t.duration !== "—" && (
                        <span className="text-[10px] text-muted-foreground/80 hidden sm:inline shrink-0">
                          {t.duration}
                        </span>
                      )}
                      <span className="text-[10px] text-muted-foreground/75 shrink-0">{t.closeDate}</span>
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
              size="xs"
              fullWidth
              onClick={() => onNavigateTab("history")}
              className="relative z-10 text-xs font-semibold gap-1.5 shrink-0"
            >
              <span>{isVi ? "Xem toàn bộ lịch sử lệnh & Biểu đồ tăng trưởng" : "View full history & growth chart"}</span>
              <ArrowRightIcon className="size-3 text-primary" />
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
      <TradingRadarCards radars={stableRadars} overviewData={data} isVi={isVi} className="lg:flex-1 lg:min-h-0" />
      )}
      </div>
    </div>
  );
}
