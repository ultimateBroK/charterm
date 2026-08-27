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
} from "lucide-react";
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
import { EvilRadarChart } from "@/components/evilcharts/charts/recharts-radar-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";
import type { Mt5HistoryTrade, Mt5Position, Mt5AccountSummary } from "@/lib/mt5/types";
import { calculateTradingOverview } from "@/lib/mt5/analytics";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface TradingOverviewCardProps {
  history: Mt5HistoryTrade[];
  positions: Mt5Position[];
  account: Mt5AccountSummary;
  source?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Theme-aware chart palettes (light / dark) — synced with the desk design tokens
// ─────────────────────────────────────────────────────────────────────────────

const EMERALD = { light: ["#059669"], dark: ["#10b981"] }; // primary / profit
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

function renderRadarDot(
  dotProps: any,
  data: any[],
  mode: "none" | "best" | "worst" | "above_avg",
  defaultColor = "#06b6d4"
) {
  const { cx, cy, payload } = dotProps;
  if (!cx || !cy || !payload) return null;

  if (mode === "none") {
    return <circle cx={cx} cy={cy} r={3} fill={defaultColor} stroke="#000000" strokeWidth={1} />;
  }

  const validItems = data.filter((d) => typeof d.profitPercent === "number");
  if (validItems.length === 0) {
    return <circle cx={cx} cy={cy} r={3} fill={defaultColor} stroke="#000000" strokeWidth={1} />;
  }

  const tradedItems = validItems.filter((d) => (d.trades ?? 0) > 0);
  const itemsToEvaluate = tradedItems.length > 0 ? tradedItems : validItems;

  let shouldHighlight = false;

  if (mode === "best") {
    const maxVal = Math.max(...itemsToEvaluate.map((d) => d.profitPercent ?? 0));
    shouldHighlight = payload.profitPercent === maxVal && (itemsToEvaluate === validItems || (payload.trades ?? 0) > 0);
  } else if (mode === "worst") {
    const minVal = Math.min(...itemsToEvaluate.map((d) => d.profitPercent ?? 0));
    shouldHighlight = payload.profitPercent === minVal && (itemsToEvaluate === validItems || (payload.trades ?? 0) > 0);
  } else if (mode === "above_avg") {
    const total = itemsToEvaluate.reduce((acc, d) => acc + (d.profitPercent ?? 0), 0);
    const avg = total / itemsToEvaluate.length;
    shouldHighlight = (payload.profitPercent ?? 0) > avg && (itemsToEvaluate === validItems || (payload.trades ?? 0) > 0);
  }

  if (!shouldHighlight) {
    return <circle cx={cx} cy={cy} r={2.5} fill={defaultColor} opacity={0.3} />;
  }

  return (
    <g key={`dot-${cx}-${cy}`}>
      <circle cx={cx} cy={cy} r={7} fill="#ffffff" opacity={0.3} className="animate-pulse" />
      <circle cx={cx} cy={cy} r={5} fill="#ffffff" stroke="#000000" strokeWidth={1.5} className="shadow-lg" />
    </g>
  );
}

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
  "glass-surface backdrop-blur-xl border border-border/40 rounded-2xl p-5 shadow-xs transition-all duration-300 hover:glass-accent-ring hover:border-border/80 relative overflow-hidden";

function CustomCumulativeTooltip({ active, payload, label, showStdDev }: any) {
  if (!active || !payload || payload.length === 0) return null;

  const point = payload[0]?.payload;
  if (!point) return null;

  const fmt = (v: number | undefined) =>
    typeof v === "number" && !isNaN(v)
      ? v < 0
        ? `-$${Math.abs(v).toFixed(2)}`
        : `$${v.toFixed(2)}`
      : "$0.00";

  return (
    <div className="bg-[#0e0f12]/95 border border-border/80 rounded-xl p-3 shadow-2xl backdrop-blur-xl min-w-[190px] text-xs font-sans space-y-1.5 z-50">
      <div className="font-bold text-foreground pb-1 border-b border-border/40 text-xs">
        {label || point.date}
      </div>

      <div className="flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-xs bg-emerald-400 shrink-0" />
          <span className="text-muted-foreground font-medium">Cumulative P&L:</span>
        </div>
        <span className="font-mono font-bold text-foreground">{fmt(point.cumulativePnl)}</span>
      </div>

      {showStdDev && point.stdDevPlus2 !== undefined && (
        <div className="pt-1.5 border-t border-border/30 space-y-1 text-[11px]">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-xs bg-purple-400 shrink-0" />
              <span className="text-muted-foreground">+2σ:</span>
            </div>
            <span className="font-mono font-bold text-purple-300">{fmt(point.stdDevPlus2)}</span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-xs bg-purple-500/80 shrink-0" />
              <span className="text-muted-foreground">-2σ:</span>
            </div>
            <span className="font-mono font-bold text-purple-300">{fmt(point.stdDevMinus2)}</span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-xs bg-indigo-400 shrink-0" />
              <span className="text-muted-foreground">+1σ:</span>
            </div>
            <span className="font-mono font-bold text-indigo-300">{fmt(point.stdDevPlus1)}</span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-xs bg-indigo-500/80 shrink-0" />
              <span className="text-muted-foreground">-1σ:</span>
            </div>
            <span className="font-mono font-bold text-indigo-300">{fmt(point.stdDevMinus1)}</span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-xs bg-slate-300 shrink-0" />
              <span className="text-muted-foreground">Mean:</span>
            </div>
            <span className="font-mono font-bold text-slate-200">{fmt(point.stdDevMean)}</span>
          </div>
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
}: TradingOverviewCardProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const isMock = source === "demo" || (source !== "mt5-mcp" && account.login === 88492015);
  const data = React.useMemo(
    () => calculateTradingOverview(history, positions, account, 3, isMock),
    [history, positions, account, isMock]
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
    const rawPoints = filteredCumulative.points || [];
    if (rawPoints.length === 0) {
      return {
        points: [],
        monthDividers: [] as { date: string; label: string }[],
        regimeSegments: [],
        stdDevBands: { plus2: 0, plus1: 0, mean: 0, minus1: 0, minus2: 0 },
        regime: "Neutral",
        avgSharpe: 0,
        latestSharpe: 0,
        currentDrawdown: 0,
      };
    }

    let points = rawPoints.map((p) => ({ ...p }));

    // Expand points for Weekdays / Calendar if selected
    if (cumXAxisDays === "weekdays" || cumXAxisDays === "calendar") {
      const dateMap = new Map(rawPoints.map((p) => [p.fullDate || p.date, p]));
      const firstTs =
        rawPoints[0].ts ||
        (rawPoints[0].fullDate ? new Date(rawPoints[0].fullDate).getTime() : new Date(rawPoints[0].date).getTime());
      const lastTs =
        rawPoints[rawPoints.length - 1].ts ||
        (rawPoints[rawPoints.length - 1].fullDate
          ? new Date(rawPoints[rawPoints.length - 1].fullDate!).getTime()
          : new Date(rawPoints[rawPoints.length - 1].date).getTime());

      if (!isNaN(firstTs) && !isNaN(lastTs) && firstTs > 0 && lastTs > 0) {
        const firstDate = new Date(firstTs);
        const lastDate = new Date(lastTs);
        const filledPoints: typeof rawPoints = [];

        let curr = new Date(firstDate);
        let lastCumulative = rawPoints[0].cumulativePnl;

        while (curr <= lastDate) {
          const dateStr = curr.toISOString().split("T")[0];
          const dayOfWeek = curr.getUTCDay(); // 0: Sun, 6: Sat
          const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
          const shouldInclude = cumXAxisDays === "calendar" || !isWeekend;

          if (shouldInclude) {
            const existing = dateMap.get(dateStr);
            if (existing) {
              lastCumulative = existing.cumulativePnl;
              filledPoints.push({ ...existing, isPeak: !!existing.isPeak, isTrough: !!existing.isTrough });
            } else {
              const day = String(curr.getUTCDate()).padStart(2, "0");
              const month = String(curr.getUTCMonth() + 1).padStart(2, "0");
              filledPoints.push({
                date: `${day}/${month}`,
                fullDate: dateStr,
                ts: curr.getTime(),
                pnl: 0,
                cumulativePnl: lastCumulative,
                isPeak: false,
                isTrough: false,
              });
            }
          }
          curr.setUTCDate(curr.getUTCDate() + 1);
        }
        if (filledPoints.length > 0) {
          points = filledPoints;
        }
      }
    }

    const n = points.length;
    const cumulVals = points.map((p) => p.cumulativePnl);
    const pnlVals = points.map((p) => p.pnl || 0);

    // Linear Regression fit
    let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
    for (let i = 0; i < n; i++) {
      sumX += i;
      sumY += cumulVals[i];
      sumXY += i * cumulVals[i];
      sumX2 += i * i;
    }
    const denom = n * sumX2 - sumX * sumX;
    const slope = denom !== 0 ? (n * sumXY - sumX * sumY) / denom : 0;
    const intercept = n > 0 ? (sumY - slope * sumX) / n : 0;

    // Standard Deviation of Cumulative P&L
    const meanY = n > 0 ? sumY / n : 0;
    const varianceY = n > 0 ? cumulVals.reduce((acc, v) => acc + Math.pow(v - meanY, 2), 0) / n : 0;
    const stdDevY = Math.sqrt(varianceY);

    // Exponential Moving Average multipliers
    const k10 = 2 / (10 + 1);
    const k20 = 2 / (20 + 1);
    let prevEma10 = cumulVals[0] || 0;
    let prevEma20 = cumulVals[0] || 0;

    // Rolling Sharpe Ratio (30d lookback, annualized) with smooth trend calculation
    const rawSharpes: number[] = points.map((p, idx) => {
      const sharpeLookback = Math.max(0, idx - 29);
      const pnlSlice = pnlVals.slice(sharpeLookback, idx + 1);
      const avgPnl = pnlSlice.reduce((a, b) => a + b, 0) / pnlSlice.length;
      const sampleDivisor = pnlSlice.length > 1 ? pnlSlice.length - 1 : 1;
      const pnlVar = pnlSlice.reduce((acc, v) => acc + Math.pow(v - avgPnl, 2), 0) / sampleDivisor;
      const pnlStd = Math.sqrt(pnlVar);

      let s = pnlStd > 0.01 ? (avgPnl / pnlStd) * Math.sqrt(252) : (avgPnl >= 0 ? 1.0 : -1.0);
      return Math.max(-3.5, Math.min(3.5, s));
    });

    const smoothedSharpes = rawSharpes.map((s, idx) => {
      const start = Math.max(0, idx - 1);
      const end = Math.min(rawSharpes.length - 1, idx + 1);
      const slice = rawSharpes.slice(start, end + 1);
      return slice.reduce((a, b) => a + b, 0) / slice.length;
    });

    let runningPeak = -Infinity;
    const monthDividers: { date: string; label: string }[] = [];

    const enrichedPoints = points.map((p, idx) => {
      const val = p.cumulativePnl;

      // MA 7
      const ma7Slice = cumulVals.slice(Math.max(0, idx - 6), idx + 1);
      const ma7 = ma7Slice.reduce((a, b) => a + b, 0) / ma7Slice.length;

      // EMA 10 & 20
      const ema10 = idx === 0 ? val : val * k10 + prevEma10 * (1 - k10);
      prevEma10 = ema10;

      const ema20 = idx === 0 ? val : val * k20 + prevEma20 * (1 - k20);
      prevEma20 = ema20;

      // MA 30
      const ma30Slice = cumulVals.slice(Math.max(0, idx - 29), idx + 1);
      const ma30 = ma30Slice.reduce((a, b) => a + b, 0) / ma30Slice.length;

      // Bollinger Bands (20 period)
      const bbSlice = cumulVals.slice(Math.max(0, idx - 19), idx + 1);
      const bbSma = bbSlice.reduce((a, b) => a + b, 0) / bbSlice.length;
      const bbVar = bbSlice.reduce((acc, v) => acc + Math.pow(v - bbSma, 2), 0) / bbSlice.length;
      const bbStd = Math.sqrt(bbVar);
      const bollingerUpper = bbSma + 2 * bbStd;
      const bollingerLower = bbSma - 2 * bbStd;

      // Linear Regression line
      const linReg = slope * idx + intercept;

      // Std-Dev Bands (+2σ, +1σ, Mean, -1σ, -2σ)
      const stdDevUpper = meanY + 1 * stdDevY;
      const stdDevLower = meanY - 1 * stdDevY;
      const stdDevPlus2 = meanY + 2 * stdDevY;
      const stdDevPlus1 = meanY + 1 * stdDevY;
      const stdDevMean = meanY;
      const stdDevMinus1 = meanY - 1 * stdDevY;
      const stdDevMinus2 = meanY - 2 * stdDevY;

      // Drawdown (Peak to Trough underwater value)
      if (val > runningPeak) runningPeak = val;
      const drawdown = val - runningPeak;

      // Rolling Sharpe Ratio (smoothed 30d annualized)
      const rollingSharpe = smoothedSharpes[idx];

      // Month dividers detection with short month name (e.g. Aug)
      if (idx > 0) {
        const prevM = points[idx - 1].date.substring(0, 7);
        const currM = p.date.substring(0, 7);
        if (prevM !== currM) {
          const mDate = new Date(p.date);
          const mLabel = mDate.toLocaleString("en-US", { month: "short" });
          monthDividers.push({ date: p.date, label: mLabel });
        }
      }

      // Wide rectangular blocks for Daily P&L Bars overlay matching Image 1
      const dayPnl = p.pnl || 0;
      const dayPnlPos = dayPnl > 0 ? Math.max(50, Math.min(130, dayPnl * 2)) : 0;
      const dayPnlNeg = dayPnl < 0 ? -Math.max(50, Math.min(130, Math.abs(dayPnl * 2))) : 0;

      return {
        ...p,
        ma7,
        ema10,
        ema20,
        ma30,
        bollingerUpper,
        bollingerLower,
        linReg,
        stdDevUpper,
        stdDevLower,
        stdDevPlus2,
        stdDevPlus1,
        stdDevMean,
        stdDevMinus1,
        stdDevMinus2,
        drawdown,
        rollingSharpe,
        pnlPos: val >= 0 ? val : 0,
        pnlNeg: val < 0 ? val : 0,
        dayPnlPos,
        dayPnlNeg,
      };
    });

    // Regime segment calculation for background shading (Uptrend, Downtrend, Sideways)
    const window = Math.min(5, Math.max(2, Math.floor(enrichedPoints.length / 5)));
    const pointRegimes: { date: string; regime: "Uptrend" | "Downtrend" | "Sideways" }[] = [];

    for (let i = 0; i < enrichedPoints.length; i++) {
      const startIdx = Math.max(0, i - window + 1);
      const pnlStart = enrichedPoints[startIdx].cumulativePnl;
      const pnlEnd = enrichedPoints[i].cumulativePnl;
      const diff = pnlEnd - pnlStart;

      const windowSlice = enrichedPoints.slice(startIdx, i + 1).map((p) => p.cumulativePnl);
      const minVal = Math.min(...windowSlice);
      const maxVal = Math.max(...windowSlice);
      const range = maxVal - minVal;

      let r: "Uptrend" | "Downtrend" | "Sideways" = "Sideways";
      if (diff > 50 && range > 60) {
        r = "Uptrend";
      } else if (diff < -50 && range > 60) {
        r = "Downtrend";
      } else {
        r = "Sideways";
      }
      pointRegimes.push({ date: enrichedPoints[i].date, regime: r });
    }

    const regimeSegments: { startDate: string; endDate: string; regime: "Uptrend" | "Downtrend" | "Sideways" }[] = [];
    let currentSeg: { startDate: string; endDate: string; regime: "Uptrend" | "Downtrend" | "Sideways" } | null = null;

    for (const item of pointRegimes) {
      if (!currentSeg) {
        currentSeg = { startDate: item.date, endDate: item.date, regime: item.regime };
      } else if (currentSeg.regime === item.regime) {
        currentSeg.endDate = item.date;
      } else {
        regimeSegments.push(currentSeg);
        currentSeg = { startDate: item.date, endDate: item.date, regime: item.regime };
      }
    }
    if (currentSeg) {
      regimeSegments.push(currentSeg);
    }

    const lastPoint = enrichedPoints[enrichedPoints.length - 1];
    const regime = lastPoint ? lastPoint.ma7 >= lastPoint.ma30 ? "Bullish" : "Bearish" : "Neutral";

    const avgSharpe =
      enrichedPoints.length > 0
        ? enrichedPoints.reduce((acc, p) => acc + p.rollingSharpe, 0) / enrichedPoints.length
        : 0;

    const currentDrawdown = lastPoint ? lastPoint.drawdown : 0;

    const stdDevBands = {
      plus2: meanY + 2 * stdDevY,
      plus1: meanY + 1 * stdDevY,
      mean: meanY,
      minus1: meanY - 1 * stdDevY,
      minus2: meanY - 2 * stdDevY,
    };

    const latestSharpe =
      enrichedPoints.length > 0
        ? enrichedPoints[enrichedPoints.length - 1].rollingSharpe
        : 0;

    return {
      points: enrichedPoints,
      monthDividers,
      regimeSegments,
      stdDevBands,
      regime,
      avgSharpe,
      latestSharpe,
      currentDrawdown,
    };
  }, [filteredCumulative.points, cumXAxisDays]);

  // Dynamic Y-Axis Domain & Gradient Zero Offset calculation for active timeframe points
  const { cumYDomain, cumYTicks, zeroOffsetPercent } = React.useMemo(() => {
    const pts = computedCumulativeData.points || [];
    if (pts.length === 0) {
      return { cumYDomain: [-400, 600] as [number, number], cumYTicks: undefined, zeroOffsetPercent: 60 };
    }

    const vals = pts.map((p) => p.cumulativePnl);
    let minVal = Math.min(...vals);
    let maxVal = Math.max(...vals);

    if (minVal === maxVal) {
      minVal -= 100;
      maxVal += 100;
    }

    const diff = maxVal - minVal;
    const step = diff > 350 ? 100 : diff > 150 ? 50 : 25;
    const floorMin = Math.floor((minVal - step * 0.2) / step) * step;
    const ceilMax = Math.ceil((maxVal + step * 0.2) / step) * step;

    const ticks: number[] = [];
    for (let v = floorMin; v <= ceilMax; v += step) {
      ticks.push(v);
    }

    let zeroPerc = 50;
    if (ceilMax <= 0) {
      zeroPerc = 0;
    } else if (floorMin >= 0) {
      zeroPerc = 100;
    } else {
      zeroPerc = ((ceilMax - 0) / (ceilMax - floorMin)) * 100;
    }

    return {
      cumYDomain: [floorMin, ceilMax] as [number, number],
      cumYTicks: ticks,
      zeroOffsetPercent: zeroPerc,
    };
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
  const computedDailyPnlData = React.useMemo(() => {
    const rawPoints = data.dailyPnl.points || [];
    if (rawPoints.length === 0) {
      return { points: [], monthDividers: [], bestDayDate: null, worstDayDate: null, bestDayVal: 0, worstDayVal: 0 };
    }

    let points = rawPoints.map((p) => ({ ...p }));
    if (xAxisMode === "weekdays" || xAxisMode === "calendar") {
      const dateMap = new Map(rawPoints.map((p) => [p.date, p]));
      const firstFullDate = rawPoints[0]?.fullDate;
      const lastFullDate = rawPoints[rawPoints.length - 1]?.fullDate;
      const firstTs = rawPoints[0]?.ts || (firstFullDate ? new Date(firstFullDate).getTime() : 0);
      const lastTs = rawPoints[rawPoints.length - 1]?.ts || (lastFullDate ? new Date(lastFullDate).getTime() : 0);

      if (firstTs > 0 && lastTs > 0) {
        const filled: typeof rawPoints = [];
        const cur = new Date(firstTs);
        const endDate = new Date(lastTs);
        while (cur <= endDate) {
          const dayOfWeek = cur.getUTCDay();
          const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

          if (xAxisMode === "calendar" || (xAxisMode === "weekdays" && !isWeekend)) {
            const dateStr = cur.toLocaleDateString("en-US", { month: "short", day: "2-digit", timeZone: "UTC" });
            if (dateMap.has(dateStr)) {
              filled.push(dateMap.get(dateStr)!);
            } else {
              filled.push({ date: dateStr, pnl: 0, fullDate: cur.toISOString().slice(0, 10), ts: cur.getTime() });
            }
          }
          cur.setUTCDate(cur.getUTCDate() + 1);
        }
        if (filled.length > 0) points = filled;
      }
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
    <div className="space-y-4 text-foreground font-sans selection:bg-emerald-500/20">
      {/* ───────────────────────────────────────────────────────────────────────────
          SECTION 1: TOP 4 COMPACT KPI BENTO TILES
         ─────────────────────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
        {/* Card 1: Net P&L */}
        <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-3 sm:p-3.5 transition-all duration-200 hover:border-primary/40 flex flex-col justify-between group">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className={cn(
                  "size-6 rounded-md flex items-center justify-center shrink-0",
                  data.netPnL >= 0 ? "bg-emerald-500/15 text-emerald-400" : "bg-rose-500/15 text-rose-400"
                )}
              >
                <DollarSign className="size-4" />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
                Net P&L
              </span>
            </div>
            <span
              className={cn(
                "text-xs font-mono font-bold px-2 py-0.5 rounded shrink-0",
                data.netPnLChangePercent >= 0 ? "bg-emerald-500/15 text-emerald-400" : "bg-rose-500/15 text-rose-400"
              )}
            >
              {data.netPnLChangePercent >= 0 ? "+" : ""}{data.netPnLChangePercent.toFixed(2)}% ROI
            </span>
          </div>

          <div className="mt-2 flex items-baseline justify-between gap-2">
            <div
              className={cn(
                "text-2xl sm:text-3xl font-black font-mono tracking-tight tabular-nums",
                data.netPnL >= 0 ? "text-emerald-400" : "text-rose-400"
              )}
            >
              {data.netPnL >= 0 ? "$" : "-$"}
              {Math.abs(data.netPnL).toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </div>
            {/* Embedded Micro Sparkline */}
            <div className="h-8 w-24 shrink-0 overflow-hidden opacity-85 group-hover:opacity-100 transition-opacity">
              <EvilAreaChart
                data={data.sparklineData}
                config={data.netPnL >= 0 ? SPARK_CONFIG_PROFIT : SPARK_CONFIG_LOSS}
                className="h-8 w-full"
              >
                <EvilAreaChart.Area
                  dataKey="value"
                  variant="gradient"
                  strokeVariant="solid"
                  strokeWidth={1.5}
                  curveType="monotone"
                />
              </EvilAreaChart>
            </div>
          </div>

          <div className="mt-2.5 flex items-center justify-between text-xs border-t border-border/25 pt-2 text-muted-foreground font-mono">
            <span>Peak: <strong className="text-emerald-400 font-bold">{data.cumulativePnl?.peak < 0 ? `-$${Math.abs(data.cumulativePnl.peak).toFixed(2)}` : `$${(data.cumulativePnl?.peak ?? 0).toFixed(2)}`}</strong></span>
            <span>Trough: <strong className="text-rose-400 font-bold">{data.cumulativePnl?.trough < 0 ? `-$${Math.abs(data.cumulativePnl.trough).toFixed(2)}` : `$${(data.cumulativePnl?.trough ?? 0).toFixed(2)}`}</strong></span>
          </div>
        </div>

        {/* Card 2: Average Realized R:R */}
        <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-3 sm:p-3.5 transition-all duration-200 hover:border-cyan-500/40 flex flex-col justify-between group">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="size-6 rounded-md bg-cyan-500/15 text-cyan-400 flex items-center justify-center shrink-0">
                <Target className="size-4" />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
                Avg Realized R:R
              </span>
            </div>
            <span className="text-xs font-mono font-medium px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 shrink-0">
              Target {data.targetRR || 2}:1
            </span>
          </div>

          <div className="mt-2 flex items-baseline justify-between gap-2">
            <div className="text-2xl sm:text-3xl font-black font-mono tracking-tight text-foreground tabular-nums">
              {data.lossesCount === 0 && data.winsCount > 0 ? "Max" : `${(data.avgRealizedRR ?? 0).toFixed(2)}R`}
            </div>
            <div className="text-right">
              <span className="text-xs text-muted-foreground font-mono">
                Ratio: <strong className="text-cyan-400 font-bold">{data.lossesCount === 0 && data.winsCount > 0 ? "100%" : `${(((data.avgRealizedRR || 0) / (data.targetRR || 2)) * 100).toFixed(0)}%`}</strong>
              </span>
            </div>
          </div>

          <div className="mt-2.5 flex flex-col justify-center border-t border-border/25 pt-2">
            <div className="w-full bg-secondary/50 rounded-full h-1.5 overflow-hidden">
              <div
                className="h-full bg-cyan-400 rounded-full transition-all duration-300 shadow-[0_0_6px_rgba(6,182,212,0.5)]"
                style={{ width: `${Math.min(((data.avgRealizedRR || 0) / 5) * 100, 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Card 3: Win Rate */}
        <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-3 sm:p-3.5 transition-all duration-200 hover:border-purple-500/40 flex flex-col justify-between group">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="size-6 rounded-md bg-purple-500/15 text-purple-400 flex items-center justify-center shrink-0">
                <Percent className="size-4" />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
                Win Rate
              </span>
            </div>
            <span
              className={cn(
                "text-xs font-mono font-bold px-2 py-0.5 rounded shrink-0",
                (data.winRateChangePercent ?? 0) >= 0 ? "bg-purple-500/15 text-purple-300" : "bg-muted text-muted-foreground"
              )}
            >
              {(data.winRateChangePercent ?? 0) >= 0 ? "+" : ""}{(data.winRateChangePercent ?? 0).toFixed(1)}% vs wk
            </span>
          </div>

          <div className="mt-2 flex items-baseline justify-between gap-2">
            <div className="text-2xl sm:text-3xl font-black font-mono tracking-tight text-foreground tabular-nums">
              {(data.winRatePercent ?? 0).toFixed(1)}%
            </div>
            <div className="flex items-center gap-1 font-mono text-xs">
              <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-bold">{data.winsCount ?? 0}W</span>
              <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-400 font-bold">{data.lossesCount ?? 0}L</span>
              {(data.beCount ?? 0) > 0 && <span className="px-2 py-0.5 rounded bg-slate-500/15 text-slate-300 font-bold">{data.beCount}BE</span>}
            </div>
          </div>

          <div className="mt-2.5 flex flex-col justify-center border-t border-border/25 pt-2">
            <div className="w-full bg-secondary/50 rounded-full h-1.5 overflow-hidden flex">
              <div
                className="h-full bg-emerald-400 transition-all duration-300"
                style={{ width: `${(data.tradingActivity?.totalTrades ?? 0) > 0 ? ((data.winsCount ?? 0) / data.tradingActivity.totalTrades) * 100 : 0}%` }}
              />
              {(data.beCount ?? 0) > 0 && (
                <div
                  className="h-full bg-slate-400 transition-all duration-300"
                  style={{ width: `${(data.tradingActivity?.totalTrades ?? 0) > 0 ? ((data.beCount ?? 0) / data.tradingActivity.totalTrades) * 100 : 0}%` }}
                />
              )}
              <div
                className="h-full bg-rose-400 transition-all duration-300"
                style={{ width: `${(data.tradingActivity?.totalTrades ?? 0) > 0 ? ((data.lossesCount ?? 0) / data.tradingActivity.totalTrades) * 100 : 0}%` }}
              />
            </div>
          </div>
        </div>

        {/* Card 4: Profit Factor */}
        <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-3 sm:p-3.5 transition-all duration-200 hover:border-amber-500/40 flex flex-col justify-between group">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="size-6 rounded-md bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                <PieChart className="size-4" />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
                Profit Factor
              </span>
            </div>
            <span
              className={cn(
                "text-xs font-bold uppercase tracking-tight px-2 py-0.5 rounded shrink-0",
                (data.profitFactor ?? 0) >= 1.5 ? "bg-emerald-500/15 text-emerald-400" : (data.profitFactor ?? 0) >= 1.0 ? "bg-amber-500/15 text-amber-400" : "bg-rose-500/15 text-rose-400"
              )}
            >
              {(data.profitFactor ?? 0) >= 1.5 ? "EXCELLENT" : (data.profitFactor ?? 0) >= 1.0 ? "PROFITABLE" : "REDUCE RISK"}
            </span>
          </div>

          <div className="mt-2 flex items-baseline justify-between gap-2">
            <div
              className={cn(
                "text-2xl sm:text-3xl font-black font-mono tracking-tight tabular-nums",
                (data.profitFactor ?? 0) >= 1.0 ? "text-emerald-400" : "text-rose-400"
              )}
            >
              {(data.profitFactor ?? 0).toFixed(2)}
            </div>
            <div className="text-right text-xs text-muted-foreground font-mono">
              Total: <strong className="text-foreground font-bold">{data.tradingActivity?.totalTrades ?? (data.winsCount + data.lossesCount + data.beCount)}</strong> trades
            </div>
          </div>

          <div className="mt-2.5 flex items-center justify-between text-xs border-t border-border/25 pt-2 text-muted-foreground font-mono">
            <span>Avg Win: <strong className="text-emerald-400 font-bold">${(data.pnlStats?.avgWinningTrade ?? 0).toFixed(1)}</strong></span>
            <span>Avg Loss: <strong className="text-rose-400 font-bold">${(data.pnlStats?.avgLosingTrade ?? 0).toFixed(1)}</strong></span>
          </div>
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────────────────────
          SECTION 2: COMPACT WEEKLY DISTRIBUTION & SESSION MATRIX ROW
         ─────────────────────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-2.5">
        {/* Weekly Trade Distribution */}
        <div className="xl:col-span-7 glass-surface relative overflow-hidden rounded-xl border border-border/40 p-3.5 transition-all duration-200 hover:border-primary/40 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-border/25">
            <div className="flex items-center gap-2 min-w-0">
              <span className="size-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
              <span className="text-sm font-bold text-foreground truncate">
                {isVi ? "Phân Bổ Giao Dịch Tuần" : "Weekly Trade Distribution"}
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-xs font-mono shrink-0">
              <span className="px-2.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-bold border border-emerald-500/20">
                {data.winsCount} {isVi ? "Thắng" : "Wins"}
              </span>
              <span className="px-2.5 py-0.5 rounded bg-rose-500/10 text-rose-400 font-bold border border-rose-500/20">
                {data.lossesCount} {isVi ? "Thua" : "Losses"}
              </span>
            </div>
          </div>

          <div className="h-44 mt-2 relative z-10">
            <EvilBarChart
              data={data.weeklyDistribution}
              config={WEEKLY_CONFIG}
              className="h-44 w-full"
              barGap={4}
            >
              <EvilBarChart.XAxis dataKey="day" />
              <EvilBarChart.YAxis allowDecimals={false} />
              <EvilBarChart.Tooltip roundness="lg" />
              <EvilBarChart.Bar
                dataKey="wins"
                radius={3}
                isClickable
                barProps={{ maxBarSize: 24 }}
              />
              <EvilBarChart.Bar
                dataKey="losses"
                radius={3}
                isClickable
                barProps={{ maxBarSize: 24 }}
              />
            </EvilBarChart>
          </div>
        </div>

        {/* 4 Market Sessions Matrix */}
        <div className="xl:col-span-5 grid grid-cols-2 gap-2.5">
          {[
            { ...data.sessions.london, color: "emerald" },
            { ...data.sessions.newYork, color: "cyan" },
            { ...data.sessions.asia, color: "rose" },
            { ...data.sessions.outside, color: "purple" },
          ].map((sess) => {
            const isProfit = sess.type === "PROFIT";
            const isLoss = sess.type === "LOSS";

            return (
              <div
                key={sess.name}
                className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-3 transition-all duration-200 hover:border-primary/40 flex flex-col justify-between group"
              >
                <div className="flex items-center justify-between text-xs gap-1">
                  <div className="flex items-center gap-1.5 font-bold text-foreground truncate text-[13px]">
                    <span className="text-sm">{sess.flag}</span>
                    <span className="truncate">{sess.name}</span>
                  </div>
                  {sess.timeRangeUtc7 && (
                    <span className="text-[11px] text-emerald-400 font-mono font-bold shrink-0">
                      {sess.timeRangeUtc7}
                    </span>
                  )}
                </div>

                <div className="my-2 flex items-baseline justify-between gap-1">
                  <div
                    className={cn(
                      "text-lg sm:text-xl font-black font-mono tracking-tight flex items-center gap-0.5",
                      isProfit && "text-emerald-400",
                      isLoss && "text-rose-400",
                      !isProfit && !isLoss && "text-foreground"
                    )}
                  >
                    {isProfit && <TrendingUpIcon className="size-3.5" />}
                    {isLoss && <TrendingDownIcon className="size-3.5" />}
                    <span>
                      {sess.profitPercent > 0 ? "+" : ""}
                      {sess.profitPercent.toFixed(2)}%
                    </span>
                  </div>
                  <span
                    className={cn(
                      "text-[10px] font-bold uppercase px-2 py-0.5 rounded shrink-0",
                      isProfit && "text-emerald-400 bg-emerald-500/10 border border-emerald-500/20",
                      isLoss && "text-rose-400 bg-rose-500/10 border border-rose-500/20",
                      !isProfit && !isLoss && "text-muted-foreground bg-secondary/50"
                    )}
                  >
                    {sess.type}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs text-muted-foreground pt-2 border-t border-border/25 font-mono">
                  <span>{sess.trades} {isVi ? "lệnh" : "trades"}</span>
                  <span className="font-bold text-foreground">{sess.winRate.toFixed(1)}% Win</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────────────────────
          SECTION 3: DAILY NET CUMULATIVE P&L
         ─────────────────────────────────────────────────────────────────────────── */}
      <div className={cn(CARD, "relative overflow-hidden before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent")}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 relative z-10">
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-emerald-400 animate-pulse shadow-xs" />
            <h3 className="text-base font-bold text-foreground">Daily Net Cumulative P&L</h3>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 glass-inset p-1 rounded-xl">
              {(["All", "1Y", "1M", "1W", "1D"] as const).map((tf) => (
                <button
                  key={tf}
                  onClick={() => setTimeframe(tf)}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-xs font-semibold transition-all border cursor-pointer",
                    timeframe === tf
                      ? "glass-chip text-amber-300 border-amber-500/40 bg-amber-500/15 shadow-xs"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  {tf}
                </button>
              ))}
            </div>

            {/* Insights Dropdown Popover */}
            <Popover open={cumInsightsOpen} onOpenChange={setCumInsightsOpen}>
              <PopoverTrigger asChild>
                <button
                  className={cn(
                    "h-8 px-3 rounded-xl border border-border/50 bg-card/60 text-xs font-semibold flex items-center gap-1.5 hover:bg-muted/40 transition-all select-none cursor-pointer",
                    cumInsightsOpen && "border-amber-500/50 bg-amber-500/10 text-amber-400"
                  )}
                >
                  <span>Insights</span>
                  {cumInsightsOpen ? (
                    <ChevronUpIcon className="size-3.5" />
                  ) : (
                    <ChevronDownIcon className="size-3.5" />
                  )}
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="w-72 bg-[#121316]/95 border-border/60 backdrop-blur-xl p-4 rounded-2xl shadow-2xl space-y-4 text-xs select-none"
              >
                {/* TREND LINES */}
                <div>
                  <div className="text-[10px] font-bold text-muted-foreground/70 tracking-wider uppercase mb-2">
                    Trend Lines
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-[#a855f7]" />
                        <span className="font-medium text-foreground">MA 7</span>
                      </div>
                      <Switch size="sm" checked={cumShowMa7} onCheckedChange={setCumShowMa7} />
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-[#ec4899]" />
                        <span className="font-medium text-foreground">EMA 10</span>
                      </div>
                      <Switch size="sm" checked={cumShowEma10} onCheckedChange={setCumShowEma10} />
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-[#06b6d4]" />
                        <span className="font-medium text-foreground">EMA 20</span>
                      </div>
                      <Switch size="sm" checked={cumShowEma20} onCheckedChange={setCumShowEma20} />
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-[#f59e0b]" />
                        <span className="font-medium text-foreground">MA 30</span>
                      </div>
                      <Switch size="sm" checked={cumShowMa30} onCheckedChange={setCumShowMa30} />
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-indigo-400" />
                        <span className="font-medium text-foreground">Bollinger Bands</span>
                      </div>
                      <Switch
                        size="sm"
                        checked={cumShowBollingerBands}
                        onCheckedChange={setCumShowBollingerBands}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-teal-400" />
                        <span className="font-medium text-foreground">Linear Regression</span>
                      </div>
                      <Switch
                        size="sm"
                        checked={cumShowLinearReg}
                        onCheckedChange={setCumShowLinearReg}
                      />
                    </div>
                  </div>
                </div>

                {/* STATISTICAL */}
                <div className="pt-2 border-t border-border/40">
                  <div className="text-[10px] font-bold text-muted-foreground/70 tracking-wider uppercase mb-2">
                    Statistical
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-blue-400" />
                        <span className="font-medium text-foreground">Std-Dev Bands</span>
                      </div>
                      <Switch
                        size="sm"
                        checked={cumShowStdDevBands}
                        onCheckedChange={setCumShowStdDevBands}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-emerald-400" />
                        <span className="font-medium text-foreground">Market Regime</span>
                      </div>
                      <Switch
                        size="sm"
                        checked={cumShowMarketRegime}
                        onCheckedChange={setCumShowMarketRegime}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-amber-400" />
                        <span className="font-medium text-foreground">Rolling Sharpe</span>
                      </div>
                      <Switch
                        size="sm"
                        checked={cumShowRollingSharpe}
                        onCheckedChange={setCumShowRollingSharpe}
                      />
                    </div>
                  </div>
                </div>

                {/* VISUAL AIDS */}
                <div className="pt-2 border-t border-border/40">
                  <div className="text-[10px] font-bold text-muted-foreground/70 tracking-wider uppercase mb-2">
                    Visual Aids
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-emerald-500/80" />
                        <span className="font-medium text-foreground">Daily P&L Bars</span>
                      </div>
                      <Switch
                        size="sm"
                        checked={cumShowDailyPnlBars}
                        onCheckedChange={setCumShowDailyPnlBars}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-slate-400" />
                        <span className="font-medium text-foreground">Monthly Dividers</span>
                      </div>
                      <Switch
                        size="sm"
                        checked={cumShowMonthlyDividers}
                        onCheckedChange={setCumShowMonthlyDividers}
                      />
                    </div>
                  </div>
                </div>

                {/* VIEW MODE */}
                <div className="pt-2 border-t border-border/40">
                  <div className="text-[10px] font-bold text-muted-foreground/70 tracking-wider uppercase mb-2">
                    View Mode
                  </div>
                  <div className="grid grid-cols-3 gap-1 bg-card/80 p-1 rounded-xl border border-border/50 text-center">
                    {(["equity", "drawdown", "both"] as const).map((mode) => (
                      <button
                        key={mode}
                        onClick={() => setCumViewMode(mode)}
                        className={cn(
                          "py-1 rounded-lg text-xs capitalize transition-all font-semibold cursor-pointer",
                          cumViewMode === mode
                            ? "bg-amber-500/20 text-amber-400 border border-amber-500/30 shadow-xs"
                            : "text-muted-foreground hover:text-foreground border border-transparent"
                        )}
                      >
                        {mode === "equity" ? "Equity" : mode === "drawdown" ? "Drawdown" : "Both"}
                      </button>
                    ))}
                  </div>
                </div>

                {/* X-AXIS DAYS */}
                <div className="pt-2 border-t border-border/40">
                  <div className="text-[10px] font-bold text-muted-foreground/70 tracking-wider uppercase mb-2">
                    X-Axis Days
                  </div>
                  <div className="grid grid-cols-3 gap-1 bg-card/80 p-1 rounded-xl border border-border/50 text-center">
                    {(["trading", "weekdays", "calendar"] as const).map((days) => (
                      <button
                        key={days}
                        onClick={() => setCumXAxisDays(days)}
                        className={cn(
                          "py-1 rounded-lg text-xs capitalize transition-all font-semibold cursor-pointer",
                          cumXAxisDays === days
                            ? "bg-amber-500/20 text-amber-400 border border-amber-500/30 shadow-xs"
                            : "text-muted-foreground hover:text-foreground border border-transparent"
                        )}
                      >
                        {days === "trading"
                          ? "Trading"
                          : days === "weekdays"
                          ? "Weekdays"
                          : "Calendar"}
                      </button>
                    ))}
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </div>

        <div className="h-72 w-full relative">
          <EvilAreaChart
            data={computedCumulativeData.points}
            config={CUMULATIVE_CONFIG}
            className="h-72 w-full"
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
                <stop offset="0%" stopColor="#10b981" />
                <stop offset={`${zeroOffsetPercent}%`} stopColor="#10b981" />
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
                        ? "#10b981"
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
              const bestDotPoint = computedCumulativeData.points.find(
                (p) => p.date === filteredCumulative.bestDayDate
              );
              return (
                <ReferenceDot
                  x={filteredCumulative.bestDayDate}
                  y={bestDotPoint ? bestDotPoint.cumulativePnl : filteredCumulative.peak}
                  r={5}
                  fill="#10b981"
                  stroke="#047857"
                  strokeWidth={2}
                  label={{
                    value: "Best Day",
                    position: "top",
                    fill: "#10b981",
                    fontSize: 10,
                    fontWeight: "bold",
                  }}
                />
              );
            })()}
            {filteredCumulative.worstDayDate && (() => {
              const worstDotPoint = computedCumulativeData.points.find(
                (p) => p.date === filteredCumulative.worstDayDate
              );
              return (
                <ReferenceDot
                  x={filteredCumulative.worstDayDate}
                  y={worstDotPoint ? worstDotPoint.cumulativePnl : filteredCumulative.trough}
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
        <div className="flex flex-wrap items-center gap-3 pt-4 border-t glass-hairline text-xs relative z-10">
          <div className="flex items-center gap-1.5 glass-chip px-3 py-1.5 rounded-xl">
            <span className="text-muted-foreground">Current:</span>
            <span
              className={cn(
                "font-extrabold font-mono",
                filteredCumulative.current >= 0 ? "text-emerald-400" : "text-rose-400"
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
                filteredCumulative.period >= 0 ? "text-emerald-400" : "text-rose-400"
              )}
            >
              {filteredCumulative.period < 0
                ? `-$${Math.abs(filteredCumulative.period).toFixed(2)}`
                : `$${filteredCumulative.period.toFixed(2)}`}
            </span>
          </div>

          <div className="flex items-center gap-1.5 glass-chip px-3 py-1.5 rounded-xl">
            <span className="size-2 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(16,185,129,0.8)]" />
            <span className="text-muted-foreground">Peak:</span>
            <span className="font-extrabold font-mono text-foreground">
              {filteredCumulative.peak < 0
                ? `-$${Math.abs(filteredCumulative.peak).toFixed(2)}`
                : `$${filteredCumulative.peak.toFixed(2)}`}
            </span>
          </div>

          <div className="flex items-center gap-1.5 glass-chip px-3 py-1.5 rounded-xl">
            <span className="size-2 rounded-full bg-rose-400 shadow-[0_0_6px_rgba(244,63,94,0.8)]" />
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
                    ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                    : "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                )}
              >
                {computedCumulativeData.regime}
              </span>
            </div>
          )}

          {cumShowRollingSharpe && (
            <div className="flex items-center gap-1.5 glass-chip px-3 py-1.5 rounded-xl">
              <span className="text-muted-foreground">Rolling Sharpe:</span>
              <span className="font-extrabold font-mono text-amber-400">
                {computedCumulativeData.avgSharpe.toFixed(2)}
              </span>
            </div>
          )}
        </div>

        {/* Ambient Glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-48 bg-emerald-500/[0.08] rounded-full blur-3xl pointer-events-none" />

        {/* Sub-chart Panel: Rolling Sharpe (30d, annualized) matching Image 1 */}
        {cumShowRollingSharpe && (
          <div className="mt-4 pt-4 border-t border-border/40">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-medium text-muted-foreground">
                Rolling Sharpe (30d, annualized)
              </span>
              <span className="text-[10px] font-bold text-rose-500/80">Bad</span>
            </div>

            <div className="h-24 w-full relative">
              <EvilAreaChart
                data={computedCumulativeData.points}
                config={{
                  rollingSharpe: {
                    label: "Rolling Sharpe",
                    colors: { light: ["#10b981"], dark: ["#10b981"] },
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
                    <stop offset="0%" stopColor="#10b981" />
                    <stop offset="50%" stopColor="#10b981" />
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
                      fill={isNeg ? "#f43f5e" : "#10b981"}
                      stroke="#ffffff"
                      strokeWidth={1.5}
                      label={{
                        value: val < 0 ? val.toFixed(2) : `+${val.toFixed(2)}`,
                        position: "right",
                        fill: isNeg ? "#f43f5e" : "#10b981",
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

      {/* ───────────────────────────────────────────────────────────────────────────
          SECTION 4: 4 STAT SUMMARY CARDS
         ─────────────────────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Box 1: P&L Statistics */}
        <div className={cn(CARD, "relative overflow-hidden group hover:glass-accent-ring transition-all p-3.5 sm:p-4 before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-white/15 before:to-transparent")}>
          <div className="relative z-10">
            <h4 className="text-sm font-bold text-foreground mb-3.5 flex items-center gap-2">
              <span className="size-2 rounded-full bg-emerald-400 shadow-xs" />
              <span className="tracking-tight">P&L Statistics</span>
            </h4>
            <div className="space-y-1.5">
              <div className="flex justify-between items-center py-1 px-1.5 rounded-lg hover:bg-white/[0.04] transition-colors text-[13px]">
                <span className="text-muted-foreground font-medium">Avg Daily P&L</span>
                <span
                  className={cn(
                    "font-bold font-mono text-[13px] sm:text-sm tabular-nums",
                    data.pnlStats.avgDailyPnL < 0
                      ? "text-rose-400"
                      : data.pnlStats.avgDailyPnL > 0
                      ? "text-emerald-400"
                      : "text-muted-foreground"
                  )}
                >
                  {data.pnlStats.avgDailyPnL < 0
                    ? `-$${Math.abs(data.pnlStats.avgDailyPnL).toFixed(2)}`
                    : data.pnlStats.avgDailyPnL > 0
                    ? `+$${data.pnlStats.avgDailyPnL.toFixed(2)}`
                    : "$0.00"}
                </span>
              </div>
              <div className="flex justify-between items-center py-1 px-1.5 rounded-lg hover:bg-white/[0.04] transition-colors text-[13px]">
                <span className="text-muted-foreground font-medium">Avg Trade P&L</span>
                <span
                  className={cn(
                    "font-bold font-mono text-[13px] sm:text-sm tabular-nums",
                    data.pnlStats.avgTradePnL < 0
                      ? "text-rose-400"
                      : data.pnlStats.avgTradePnL > 0
                      ? "text-emerald-400"
                      : "text-muted-foreground"
                  )}
                >
                  {data.pnlStats.avgTradePnL < 0
                    ? `-$${Math.abs(data.pnlStats.avgTradePnL).toFixed(2)}`
                    : data.pnlStats.avgTradePnL > 0
                    ? `+$${data.pnlStats.avgTradePnL.toFixed(2)}`
                    : "$0.00"}
                </span>
              </div>
              <div className="flex justify-between items-center py-1 px-1.5 rounded-lg hover:bg-white/[0.04] transition-colors text-[13px]">
                <span className="text-muted-foreground font-medium">Avg Winning Trade</span>
                <span className="font-bold font-mono text-emerald-400 text-[13px] sm:text-sm tabular-nums">
                  +${data.pnlStats.avgWinningTrade.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between items-center py-1 px-1.5 rounded-lg hover:bg-white/[0.04] transition-colors text-[13px]">
                <span className="text-muted-foreground font-medium">Avg Losing Trade</span>
                <span className="font-bold font-mono text-rose-400 text-[13px] sm:text-sm tabular-nums">
                  -${Math.abs(data.pnlStats.avgLosingTrade).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between items-center py-1 px-1.5 rounded-lg hover:bg-white/[0.04] transition-colors text-[13px]">
                <span className="text-muted-foreground font-medium">Avg Winning Day</span>
                <span className="font-bold font-mono text-emerald-400 text-[13px] sm:text-sm tabular-nums">
                  +${data.pnlStats.avgWinningDay.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between items-center py-1 px-1.5 rounded-lg hover:bg-white/[0.04] transition-colors text-[13px]">
                <span className="text-muted-foreground font-medium">Avg Losing Day</span>
                <span className="font-bold font-mono text-rose-400 text-[13px] sm:text-sm tabular-nums">
                  -${Math.abs(data.pnlStats.avgLosingDay).toFixed(2)}
                </span>
              </div>
            </div>
          </div>
          <div className="absolute -bottom-6 -right-6 size-24 rounded-full bg-emerald-500/[0.08] blur-2xl pointer-events-none" />
        </div>

        {/* Box 2: Trading Activity */}
        <div className={cn(CARD, "relative overflow-hidden group hover:glass-accent-ring transition-all p-3.5 sm:p-4 before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-white/15 before:to-transparent")}>
          <div className="relative z-10">
            <h4 className="text-sm font-bold text-foreground mb-3.5 flex items-center gap-2">
              <span className="size-2 rounded-full bg-cyan-400 shadow-xs" />
              <span className="tracking-tight">Trading Activity</span>
            </h4>
            <div className="space-y-1.5">
              <div className="flex justify-between items-center py-1 px-1.5 rounded-lg hover:bg-white/[0.04] transition-colors text-[13px]">
                <span className="text-muted-foreground font-medium">Total Trades</span>
                <span className="font-bold font-mono text-foreground text-[13px] sm:text-sm tabular-nums">
                  {data.tradingActivity.totalTrades}
                </span>
              </div>
              <div className="flex justify-between items-center py-1 px-1.5 rounded-lg hover:bg-white/[0.04] transition-colors text-[13px]">
                <span className="text-muted-foreground font-medium">Winning Trades</span>
                <span className="font-bold font-mono text-emerald-400 text-[13px] sm:text-sm tabular-nums">
                  {data.tradingActivity.winningTrades}
                </span>
              </div>
              <div className="flex justify-between items-center py-1 px-1.5 rounded-lg hover:bg-white/[0.04] transition-colors text-[13px]">
                <span className="text-muted-foreground font-medium">Losing Trades</span>
                <span className="font-bold font-mono text-rose-400 text-[13px] sm:text-sm tabular-nums">
                  {data.tradingActivity.losingTrades}
                </span>
              </div>
              <div className="flex justify-between items-center py-1 px-1.5 rounded-lg hover:bg-white/[0.04] transition-colors text-[13px]">
                <span className="text-muted-foreground font-medium">Open Trades</span>
                <span className="font-bold font-mono text-foreground text-[13px] sm:text-sm tabular-nums">
                  {data.tradingActivity.openTrades}
                </span>
              </div>
              <div className="flex justify-between items-center py-1 px-1.5 rounded-lg hover:bg-white/[0.04] transition-colors text-[13px]">
                <span className="text-muted-foreground font-medium">Trading Days</span>
                <span className="font-bold font-mono text-foreground text-[13px] sm:text-sm tabular-nums">
                  {data.tradingActivity.tradingDays}
                </span>
              </div>
              <div className="flex justify-between items-center py-1 px-1.5 rounded-lg hover:bg-white/[0.04] transition-colors text-[13px]">
                <span className="text-muted-foreground font-medium">Avg Daily Volume</span>
                <span className="font-bold font-mono text-foreground text-[13px] sm:text-sm tabular-nums">
                  {data.tradingActivity.avgDailyVolume.toFixed(2)} <span className="text-muted-foreground text-xs font-sans">lots</span>
                </span>
              </div>
            </div>
          </div>
          <div className="absolute -bottom-6 -right-6 size-24 rounded-full bg-cyan-500/[0.08] blur-2xl pointer-events-none" />
        </div>

        {/* Box 3: Streaks & Patterns */}
        <div className={cn(CARD, "relative overflow-hidden group hover:glass-accent-ring transition-all p-3.5 sm:p-4 before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-white/15 before:to-transparent")}>
          <div className="relative z-10">
            <h4 className="text-sm font-bold text-foreground mb-3.5 flex items-center gap-2">
              <span className="size-2 rounded-full bg-purple-400 shadow-xs" />
              <span className="tracking-tight">Streaks & Patterns</span>
            </h4>
            <div className="space-y-1.5">
              <div className="flex justify-between items-center py-1 px-1.5 rounded-lg hover:bg-white/[0.04] transition-colors text-[13px]">
                <span className="text-muted-foreground font-medium">Max Win Streak</span>
                <span className="font-bold font-mono text-emerald-400 text-[13px] sm:text-sm tabular-nums">
                  {data.streaksAndPatterns.maxWinStreak}
                </span>
              </div>
              <div className="flex justify-between items-center py-1 px-1.5 rounded-lg hover:bg-white/[0.04] transition-colors text-[13px]">
                <span className="text-muted-foreground font-medium">Max Loss Streak</span>
                <span className="font-bold font-mono text-rose-400 text-[13px] sm:text-sm tabular-nums">
                  {data.streaksAndPatterns.maxLossStreak}
                </span>
              </div>
              <div className="flex justify-between items-center py-1 px-1.5 rounded-lg hover:bg-white/[0.04] transition-colors text-[13px]">
                <span className="text-muted-foreground font-medium">Max Winning Days</span>
                <span className="font-bold font-mono text-emerald-400 text-[13px] sm:text-sm tabular-nums">
                  {data.streaksAndPatterns.maxWinningDays}
                </span>
              </div>
              <div className="flex justify-between items-center py-1 px-1.5 rounded-lg hover:bg-white/[0.04] transition-colors text-[13px]">
                <span className="text-muted-foreground font-medium">Max Losing Days</span>
                <span className="font-bold font-mono text-rose-400 text-[13px] sm:text-sm tabular-nums">
                  {data.streaksAndPatterns.maxLosingDays}
                </span>
              </div>
            </div>
          </div>
          <div className="absolute -bottom-6 -right-6 size-24 rounded-full bg-purple-500/[0.08] blur-2xl pointer-events-none" />
        </div>

        {/* Box 4: Costs & Fees */}
        <div className={cn(CARD, "relative overflow-hidden group hover:glass-accent-ring transition-all p-3.5 sm:p-4 before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-white/15 before:to-transparent")}>
          <div className="relative z-10">
            <h4 className="text-sm font-bold text-foreground mb-3.5 flex items-center gap-2">
              <span className="size-2 rounded-full bg-amber-400 shadow-xs" />
              <span className="tracking-tight">Costs & Fees</span>
            </h4>
            <div className="space-y-1.5">
              <div className="flex justify-between items-center py-1 px-1.5 rounded-lg hover:bg-white/[0.04] transition-colors text-[13px]">
                <span className="text-muted-foreground font-medium">Total Commissions</span>
                <span className="font-bold font-mono text-rose-400 text-[13px] sm:text-sm tabular-nums">
                  -${Math.abs(data.costsAndFees.totalCommissions).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between items-center py-1 px-1.5 rounded-lg hover:bg-white/[0.04] transition-colors text-[13px]">
                <span className="text-muted-foreground font-medium">Total Swap</span>
                <span
                  className={cn(
                    "font-bold font-mono text-[13px] sm:text-sm tabular-nums",
                    (data.costsAndFees?.totalSwap ?? 0) < 0
                      ? "text-rose-400"
                      : (data.costsAndFees?.totalSwap ?? 0) > 0
                      ? "text-emerald-400"
                      : "text-foreground"
                  )}
                >
                  {(data.costsAndFees?.totalSwap ?? 0) < 0
                    ? `-$${Math.abs(data.costsAndFees?.totalSwap ?? 0).toFixed(2)}`
                    : (data.costsAndFees?.totalSwap ?? 0) > 0
                    ? `+$${(data.costsAndFees?.totalSwap ?? 0).toFixed(2)}`
                    : "$0.00"}
                </span>
              </div>
            </div>
          </div>
          <div className="absolute -bottom-6 -right-6 size-24 rounded-full bg-amber-500/[0.08] blur-2xl pointer-events-none" />
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────────────────────
          SECTION 5: NET DAILY P&L
         ─────────────────────────────────────────────────────────────────────────── */}
      <div className={cn(CARD, "relative overflow-hidden z-30 before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent")}>
        <div className="flex items-center justify-between mb-6 relative z-10">
          <div className="flex items-center gap-2 text-base font-bold text-foreground">
            <span className="size-2 rounded-full bg-emerald-400 animate-pulse shadow-xs" />
            <span>Net Daily P&L</span>
            <InfoIcon className="size-4 opacity-50 hover:opacity-100 transition-opacity" />
          </div>

          <div className="relative">
            <button
              onClick={() => setIsOverlayOpen(!isOverlayOpen)}
              className={cn(
                "h-8 px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-all duration-200 ease-out active:scale-95 hover:scale-[1.02] relative select-none glass-chip cursor-pointer",
                isOverlayOpen
                  ? "border-amber-500/50 bg-amber-500/15 text-amber-300 shadow-sm"
                  : "hover:bg-muted/40 text-foreground"
              )}
            >
              <span>Overlay</span>
              <ChevronDownIcon className={cn("size-3.5 transition-transform duration-200 ease-out", isOverlayOpen && "rotate-180")} />
              {(showMa7 || showMa30 || showLinearReg || showMonthlyDividers) && (
                <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-amber-400 shadow-[0_0_6px_rgba(245,158,11,0.8)]" />
              )}
            </button>

            {/* Overlay Dropdown Popover */}
            {isOverlayOpen && (
              <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-border/70 bg-card/95 backdrop-blur-2xl p-4 shadow-2xl z-50 text-xs space-y-4 animate-in fade-in-0 zoom-in-95 origin-top-right duration-200 ease-out">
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
                  <div className="space-y-1.5">
                    {(
                      [
                        { id: "trading", label: "Trading Days Only", desc: "Only days with trades" },
                        { id: "weekdays", label: "Weekdays (Mon–Fri)", desc: "Fills quiet weekdays with $0" },
                        { id: "calendar", label: "Calendar Days (Mon–Sun)", desc: "Every day incl. weekends" },
                      ] as const
                    ).map((mode) => (
                      <div
                        key={mode.id}
                        onClick={() => setXAxisMode(mode.id)}
                        className={cn(
                          "flex items-start gap-2.5 p-2 rounded-xl cursor-pointer transition-all border select-none",
                          xAxisMode === mode.id
                            ? "bg-amber-500/15 border-amber-500/40 text-amber-400"
                            : "border-transparent hover:bg-muted/50 text-foreground"
                        )}
                      >
                        <input
                          type="radio"
                          name="xAxisMode"
                          checked={xAxisMode === mode.id}
                          onChange={() => setXAxisMode(mode.id)}
                          className="mt-0.5 accent-amber-500 cursor-pointer pointer-events-none"
                        />
                        <div>
                          <div className="font-semibold text-xs text-foreground">
                            {mode.label}
                          </div>
                          <div className="text-[10px] text-muted-foreground">{mode.desc}</div>
                        </div>
                      </div>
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
            <EvilComposedChart.YAxis tickFormatter={(val) => (val < 0 ? `-$${Math.abs(val)}` : `$${val}`)} />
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

        <div className="mt-4 p-3 rounded-xl glass-inset border-amber-500/30 bg-amber-500/10 text-xs text-amber-300 font-medium flex items-center justify-between relative z-10">
          <div className="flex items-center gap-2">
            <span className="size-1.5 rounded-full bg-amber-400 animate-ping" />
            <span>
              Need 20+ days for: <span className="font-bold">• 30-Day MA</span> (Have {data.dailyPnl.daysCount} days)
            </span>
          </div>
        </div>

        {/* Ambient Glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 size-48 rounded-full bg-emerald-500/[0.08] blur-3xl pointer-events-none" />
      </div>

      {/* ───────────────────────────────────────────────────────────────────────────
          SECTION 6: PERFORMANCE OVERVIEW MATRIX
         ─────────────────────────────────────────────────────────────────────────── */}
      <div className={cn(CARD, "relative overflow-hidden before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent")}>
        <div className="flex items-center gap-2 mb-6 relative z-10">
          <span className="size-2 rounded-full bg-purple-400 animate-pulse shadow-xs" />
          <h3 className="text-base font-bold text-foreground">Performance Overview</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 relative z-10">
          {/* Col 1 */}
          <div className="space-y-4 glass-inset p-4 rounded-2xl">
            <div>
              <span className="text-xs text-muted-foreground font-medium">Average Trade</span>
              <div className="flex justify-between items-baseline mt-1">
                <span className="text-xl font-extrabold font-mono text-emerald-400">
                  +${(data.performanceOverview.avgTradeWin ?? 0).toFixed(2)}
                </span>
                <span className="text-xl font-extrabold font-mono text-rose-400">
                  {data.performanceOverview.avgTradeLoss < 0
                    ? `-$${Math.abs(data.performanceOverview.avgTradeLoss).toFixed(2)}`
                    : `$0.00`}
                </span>
              </div>
              <div className="flex justify-between text-[10px] text-muted-foreground mt-0.5">
                <span>Win</span>
                <span>Loss</span>
              </div>
            </div>

            <div className="pt-3 border-t glass-hairline">
              <span className="text-xs text-muted-foreground font-medium">Best/Worst Trade</span>
              <div className="flex justify-between items-baseline mt-1">
                <span className="text-xl font-extrabold font-mono text-emerald-400">
                  {data.performanceOverview.bestTrade >= 0
                    ? `+$${data.performanceOverview.bestTrade.toFixed(2)}`
                    : `-$${Math.abs(data.performanceOverview.bestTrade).toFixed(2)}`}
                </span>
                <span className="text-xl font-extrabold font-mono text-rose-400">
                  {data.performanceOverview.worstTrade < 0
                    ? `-$${Math.abs(data.performanceOverview.worstTrade).toFixed(2)}`
                    : `$${data.performanceOverview.worstTrade.toFixed(2)}`}
                </span>
              </div>
              <div className="flex justify-between text-[10px] text-muted-foreground mt-0.5">
                <span>Best</span>
                <span>Worst</span>
              </div>
            </div>
          </div>

          {/* Col 2 */}
          <div className="space-y-4 glass-inset p-4 rounded-2xl">
            <div>
              <span className="text-xs text-muted-foreground font-medium">Weekly Performance</span>
              <div className="flex justify-between items-baseline mt-1">
                <span
                  className={cn(
                    "text-xl font-extrabold font-mono",
                    data.performanceOverview.weeklyBest >= 0 ? "text-emerald-400" : "text-rose-400"
                  )}
                >
                  {data.performanceOverview.weeklyBest >= 0
                    ? `+$${data.performanceOverview.weeklyBest.toFixed(2)}`
                    : `-$${Math.abs(data.performanceOverview.weeklyBest).toFixed(2)}`}
                </span>
                <span
                  className={cn(
                    "text-xl font-extrabold font-mono",
                    data.performanceOverview.weeklyWorst >= 0 ? "text-emerald-400" : "text-rose-400"
                  )}
                >
                  {data.performanceOverview.weeklyWorst >= 0
                    ? `+$${data.performanceOverview.weeklyWorst.toFixed(2)}`
                    : `-$${Math.abs(data.performanceOverview.weeklyWorst).toFixed(2)}`}
                </span>
              </div>
              <div className="flex justify-between text-[10px] text-muted-foreground mt-0.5">
                <span>Best</span>
                <span>Worst</span>
              </div>
            </div>

            <div className="pt-3 border-t glass-hairline">
              <span className="text-xs text-muted-foreground font-medium">Monthly Performance</span>
              <div className="flex justify-between items-baseline mt-1">
                <span
                  className={cn(
                    "text-xl font-extrabold font-mono",
                    data.performanceOverview.monthlyBest >= 0 ? "text-emerald-400" : "text-rose-400"
                  )}
                >
                  {data.performanceOverview.monthlyBest >= 0
                    ? `+$${data.performanceOverview.monthlyBest.toFixed(2)}`
                    : `-$${Math.abs(data.performanceOverview.monthlyBest).toFixed(2)}`}
                </span>
                <span
                  className={cn(
                    "text-xl font-extrabold font-mono",
                    data.performanceOverview.monthlyWorst >= 0 ? "text-emerald-400" : "text-rose-400"
                  )}
                >
                  {data.performanceOverview.monthlyWorst >= 0
                    ? `+$${data.performanceOverview.monthlyWorst.toFixed(2)}`
                    : `-$${Math.abs(data.performanceOverview.monthlyWorst).toFixed(2)}`}
                </span>
              </div>
              <div className="flex justify-between text-[10px] text-muted-foreground mt-0.5">
                <span>Best</span>
                <span>Worst</span>
              </div>
            </div>
          </div>

          {/* Col 3 */}
          <div className="space-y-4 glass-inset p-4 rounded-2xl">
            <div>
              <span className="text-xs text-muted-foreground font-medium">Average Streak</span>
              <div className="flex justify-between items-baseline mt-1">
                <span className="text-xl font-extrabold font-mono text-emerald-400">
                  {data.performanceOverview.avgStreakWin}
                </span>
                <span className="text-xl font-extrabold font-mono text-rose-400">
                  {data.performanceOverview.avgStreakLoss}
                </span>
              </div>
              <div className="flex justify-between text-[10px] text-muted-foreground mt-0.5">
                <span>Win</span>
                <span>Loss</span>
              </div>
            </div>

            <div className="pt-3 border-t glass-hairline">
              <span className="text-xs text-muted-foreground font-medium">Max Streak</span>
              <div className="flex justify-between items-baseline mt-1">
                <span className="text-xl font-extrabold font-mono text-emerald-400">
                  {data.performanceOverview.maxStreakWin}
                </span>
                <span className="text-xl font-extrabold font-mono text-rose-400">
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

        {/* Ambient Glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 size-48 rounded-full bg-purple-500/[0.08] blur-3xl pointer-events-none" />
      </div>

      {/* ───────────────────────────────────────────────────────────────────────────
          SECTION 7: LONG/SHORT TRADES & RECENT TRADES
         ─────────────────────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Long/Short Card */}
        <div className={cn("lg:col-span-8", CARD, "relative overflow-hidden before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent")}>
          <div className="flex items-center justify-between mb-6 relative z-10">
            <div className="flex items-center gap-2 text-base font-bold text-foreground">
              <span className="size-2 rounded-full bg-cyan-400 animate-pulse shadow-xs" />
              <span>Long/Short Trades</span>
              <InfoIcon className="size-4 opacity-50 hover:opacity-100 transition-opacity" />
            </div>

            <div className="flex items-center gap-1 glass-inset p-1 rounded-xl">
              {(["All", "Long", "Short"] as const).map((dir) => (
                <button
                  key={dir}
                  onClick={() => setDirectionFilter(dir)}
                  className={cn(
                    "px-3 py-1 rounded-lg text-xs font-semibold transition-all border cursor-pointer",
                    directionFilter === dir
                      ? "glass-chip text-amber-300 border-amber-500/40 bg-amber-500/15 shadow-xs"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  {dir}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center relative z-10">
            {/* Donut Gauge Arc */}
            <div className="md:col-span-4 flex flex-col items-center justify-center">
              <span className="text-xs text-muted-foreground font-medium">Total Trades</span>
              <div className="text-3xl font-black font-mono text-foreground mt-1 mb-2">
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
              <div className="space-y-3 glass-inset p-3.5 rounded-2xl">
                <div className="flex items-center gap-2 font-bold text-emerald-400 border-l-2 border-emerald-400 pl-2">
                  <span>Win Statistics</span>
                </div>
                <div className="space-y-2 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total Winners</span>
                    <span className="font-bold font-mono text-foreground">{computedLongShortStats.win.totalWinners}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Best Win</span>
                    <span className="font-bold font-mono text-emerald-400">
                      {computedLongShortStats.win.bestWin > 0 ? `$${computedLongShortStats.win.bestWin}` : "-"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Average Win</span>
                    <span className="font-bold font-mono text-emerald-400">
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
              <div className="space-y-3 glass-inset p-3.5 rounded-2xl">
                <div className="flex items-center gap-2 font-bold text-rose-400 border-l-2 border-rose-400 pl-2">
                  <span>Loss Statistics</span>
                </div>
                <div className="space-y-2 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total Losers</span>
                    <span className="font-bold font-mono text-foreground">{computedLongShortStats.loss.totalLosers}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Worst Loss</span>
                    <span className="font-bold font-mono text-rose-400">
                      {computedLongShortStats.loss.worstLoss < 0 ? `-$${Math.abs(computedLongShortStats.loss.worstLoss)}` : "-"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Average Loss</span>
                    <span className="font-bold font-mono text-rose-400">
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
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 size-48 rounded-full bg-cyan-500/[0.08] blur-3xl pointer-events-none" />
        </div>

        {/* Recent Trades / Open Trades Card */}
        <div className={cn("lg:col-span-4", CARD, "flex flex-col justify-between relative overflow-hidden before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent")}>
          <div className="relative z-10">
            <div className="flex items-center gap-1 glass-inset p-1 rounded-xl w-fit mb-4">
              <button
                onClick={() => setTradesTab("recent")}
                className={cn(
                  "px-3 py-1 rounded-lg text-xs font-semibold transition-all border cursor-pointer",
                  tradesTab === "recent"
                    ? "glass-chip text-amber-300 border-amber-500/40 bg-amber-500/15 shadow-xs"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                Recent Trades
              </button>
              <button
                onClick={() => setTradesTab("open")}
                className={cn(
                  "px-3 py-1 rounded-lg text-xs font-semibold transition-all border cursor-pointer",
                  tradesTab === "open"
                    ? "glass-chip text-amber-300 border-amber-500/40 bg-amber-500/15 shadow-xs"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                Open Trades
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-muted-foreground border-b glass-hairline pb-2">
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
                      <tr key={t.id} className="hover:bg-white/[0.03] transition-colors">
                        <td className="py-2.5 font-mono text-[11px] text-muted-foreground">{t.date}</td>
                        <td className="py-2.5 font-semibold text-foreground">{t.symbol}</td>
                        <td
                          className={cn(
                            "py-2.5 text-right font-mono font-bold",
                            t.pnl > 0 ? "text-emerald-400" : t.pnl < 0 ? "text-rose-400" : "text-muted-foreground"
                          )}
                        >
                          {t.pnl > 0 ? "+" : ""}${t.pnl.toFixed(2)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Ambient Glow */}
          <div className="absolute -bottom-6 -right-6 size-24 rounded-full bg-amber-500/[0.08] blur-2xl pointer-events-none" />
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────────────────────
          SECTION 8: 3 RADAR CHART CARDS ROW
         ─────────────────────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Radar 1: WEEKDAY */}
        <div className={cn(CARD, "flex flex-col justify-between relative overflow-hidden group before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent")}>
          {/* Ambient Theme Radial Glow */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-32 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10">
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-foreground uppercase tracking-wider">
                <span className="size-2 rounded-full bg-cyan-400 animate-pulse shadow-xs" />
                <span>WEEKDAY</span>
                <InfoIcon className="size-3.5 opacity-50 hover:opacity-100 transition-opacity" />
              </div>
              <div className="flex items-center gap-2">
                {/* Independent Stats Button */}
                <button
                  onClick={() => setShowWeekdayStats((prev) => !prev)}
                  className={cn(
                    "glass-chip px-2.5 py-1 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 transition-all duration-200 ease-out active:scale-95 hover:scale-[1.02] select-none cursor-pointer",
                    showWeekdayStats
                      ? "bg-amber-500/15 border-amber-500/30 text-amber-400 shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <LayoutGrid className="size-3.5" />
                  <span>Stats</span>
                </button>

                {/* Independent Highlight Mode Dropdown */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      className={cn(
                        "glass-chip px-2.5 py-1 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 transition-all duration-200 ease-out active:scale-95 hover:scale-[1.02] select-none cursor-pointer",
                        weekdayHighlightMode !== "none"
                          ? "bg-amber-500/15 border-amber-500/30 text-amber-400 shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {weekdayHighlightMode === "none" && <Ban className="size-3.5" />}
                      {weekdayHighlightMode === "best" && <Star className="size-3.5 text-amber-400" />}
                      {weekdayHighlightMode === "worst" && <ArrowDown className="size-3.5 text-rose-400" />}
                      {weekdayHighlightMode === "above_avg" && <BarChart2 className="size-3.5 text-emerald-400" />}
                      <span>
                        {weekdayHighlightMode === "none"
                          ? "None"
                          : weekdayHighlightMode === "best"
                          ? "Best"
                          : weekdayHighlightMode === "worst"
                          ? "Worst"
                          : "Above avg"}
                      </span>
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-36">
                    <DropdownMenuItem
                      onClick={() => setWeekdayHighlightMode("none")}
                      className="flex items-center justify-between py-1.5 px-2 text-xs rounded-lg cursor-pointer hover:bg-muted/30"
                    >
                      <div className="flex items-center gap-2">
                        <Ban className={cn("size-3.5 transition-colors", weekdayHighlightMode === "none" ? "text-amber-400" : "text-muted-foreground")} />
                        <span className={cn("transition-colors", weekdayHighlightMode === "none" ? "text-amber-400 font-semibold" : "text-foreground")}>None</span>
                      </div>
                      {weekdayHighlightMode === "none" && <Check className="size-3.5 text-amber-400" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setWeekdayHighlightMode("best")}
                      className="flex items-center justify-between py-1.5 px-2 text-xs rounded-lg cursor-pointer hover:bg-muted/30"
                    >
                      <div className="flex items-center gap-2">
                        <Star className={cn("size-3.5 transition-colors", weekdayHighlightMode === "best" ? "text-amber-400" : "text-muted-foreground")} />
                        <span className={cn("transition-colors", weekdayHighlightMode === "best" ? "text-amber-400 font-semibold" : "text-foreground")}>Best</span>
                      </div>
                      {weekdayHighlightMode === "best" && <Check className="size-3.5 text-amber-400" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setWeekdayHighlightMode("worst")}
                      className="flex items-center justify-between py-1.5 px-2 text-xs rounded-lg cursor-pointer hover:bg-muted/30"
                    >
                      <div className="flex items-center gap-2">
                        <ArrowDown className={cn("size-3.5 transition-colors", weekdayHighlightMode === "worst" ? "text-amber-400" : "text-muted-foreground")} />
                        <span className={cn("transition-colors", weekdayHighlightMode === "worst" ? "text-amber-400 font-semibold" : "text-foreground")}>Worst</span>
                      </div>
                      {weekdayHighlightMode === "worst" && <Check className="size-3.5 text-amber-400" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setWeekdayHighlightMode("above_avg")}
                      className="flex items-center justify-between py-1.5 px-2 text-xs rounded-lg cursor-pointer hover:bg-muted/30"
                    >
                      <div className="flex items-center gap-2">
                        <BarChart2 className={cn("size-3.5 transition-colors", weekdayHighlightMode === "above_avg" ? "text-amber-400" : "text-muted-foreground")} />
                        <span className={cn("transition-colors", weekdayHighlightMode === "above_avg" ? "text-amber-400 font-semibold" : "text-foreground")}>Above avg</span>
                      </div>
                      {weekdayHighlightMode === "above_avg" && <Check className="size-3.5 text-amber-400" />}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
            <p className="text-xs font-semibold text-emerald-400">{data.radars.weekday.subtitle}</p>

            <div className="h-64 sm:h-72 my-2 flex items-center justify-center">
              <EvilRadarChart
                data={data.radars.weekday.data}
                config={RADAR_WEEKDAY_CONFIG}
                chartProps={{
                  outerRadius: "68%",
                  margin: { top: 12, right: 24, bottom: 12, left: 24 },
                }}
                className="h-64 sm:h-72 w-full"
              >
                <EvilRadarChart.PolarGrid gridType="polygon" strokeOpacity={0.25} strokeDasharray="3 3" />
                <EvilRadarChart.PolarAngleAxis
                  dataKey="label"
                  tick={({ payload, x, y, textAnchor }: any) => {
                    const val = String(payload?.value || "");
                    const short = val.length > 3 ? val.slice(0, 3) : val;
                    return (
                      <text
                        x={x}
                        y={y}
                        textAnchor={textAnchor}
                        fontSize={11}
                        className="fill-muted-foreground font-semibold text-[11px]"
                      >
                        {short}
                      </text>
                    );
                  }}
                />
                <EvilRadarChart.PolarRadiusAxis tick={false} axisLine={false} domain={[0, "auto"]} />
                <EvilRadarChart.Tooltip
                  roundness="lg"
                  formatter={(value: any, name: any, item: any) => {
                    const payload = item?.payload || {};
                    const pct = typeof payload.profitPercent === "number" ? payload.profitPercent : (typeof value === "number" ? value : 0);
                    const trades = payload.trades ?? 0;
                    const isPos = pct >= 0;
                    return (
                      <div className="flex flex-col items-center justify-center p-1 text-center select-none min-w-24">
                        <div className={cn("text-base font-extrabold my-0.5", isPos ? "text-emerald-400" : "text-rose-400")}>
                          {isPos ? "+" : ""}{pct.toFixed(2)}%
                        </div>
                        <div className="text-xs text-muted-foreground">{trades} trades</div>
                      </div>
                    );
                  }}
                />
                <EvilRadarChart.Radar
                  dataKey="value"
                  variant="filled"
                  fillOpacity={0.25}
                  isGlowing
                  isClickable
                  radarProps={{
                    isAnimationActive: false,
                    dot: (dotProps: any) => renderRadarDot(dotProps, data.radars.weekday.data, weekdayHighlightMode, "#06b6d4"),
                  }}
                >
                  <EvilRadarChart.Dot variant="colored-border" />
                  <EvilRadarChart.ActiveDot variant="default" />
                </EvilRadarChart.Radar>
              </EvilRadarChart>
            </div>
          </div>

          {showWeekdayStats && (
            <div className="grid grid-cols-2 gap-2 pt-3 border-t glass-hairline relative z-10 animate-in fade-in-0 slide-in-from-top-1 duration-200 ease-out">
              <div className="glass-inset p-2 rounded-xl text-center">
                <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider block">BEST</span>
                {data.radars.weekday.bestDay ? (
                  <div className="mt-0.5">
                    <div className="font-extrabold font-mono text-[12px] text-emerald-400">
                      {data.radars.weekday.bestDay} {(data.radars.weekday.bestPercent ?? 0) >= 0 ? "+" : ""}{(data.radars.weekday.bestPercent ?? 0).toFixed(2)}%
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">
                      {data.radars.weekday.bestTrades} trades
                    </div>
                  </div>
                ) : (
                  <div className="font-bold text-[11px] text-emerald-400 mt-0.5">{data.radars.weekday.best}</div>
                )}
              </div>
              <div className="glass-inset p-2 rounded-xl text-center">
                <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider block">WORST</span>
                {data.radars.weekday.worstDay ? (
                  <div className="mt-0.5">
                    <div className="font-extrabold font-mono text-[12px] text-rose-400">
                      {data.radars.weekday.worstDay} {(data.radars.weekday.worstPercent ?? 0).toFixed(2)}%
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">
                      {data.radars.weekday.worstTrades} trades
                    </div>
                  </div>
                ) : (
                  <div className="font-bold text-[11px] text-rose-400 mt-0.5">{data.radars.weekday.worst}</div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Radar 2: SESSION PROFIT */}
        <div className={cn(CARD, "flex flex-col justify-between relative overflow-hidden group before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent")}>
          {/* Ambient Theme Radial Glow */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-32 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10">
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-foreground uppercase tracking-wider">
                <span className="size-2 rounded-full bg-amber-400 animate-pulse shadow-xs" />
                <span>SESSION PROFIT</span>
                <InfoIcon className="size-3.5 opacity-50 hover:opacity-100 transition-opacity" />
              </div>
              <div className="flex items-center gap-2">
                {/* Independent Stats Button */}
                <button
                  onClick={() => setShowSessionStats((prev) => !prev)}
                  className={cn(
                    "glass-chip px-2.5 py-1 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 transition-all duration-200 ease-out active:scale-95 hover:scale-[1.02] select-none cursor-pointer",
                    showSessionStats
                      ? "bg-amber-500/15 border-amber-500/30 text-amber-400 shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <LayoutGrid className="size-3.5" />
                  <span>Stats</span>
                </button>

                {/* Independent Highlight Mode Dropdown */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      className={cn(
                        "glass-chip px-2.5 py-1 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 transition-all duration-200 ease-out active:scale-95 hover:scale-[1.02] select-none cursor-pointer",
                        sessionHighlightMode !== "none"
                          ? "bg-amber-500/15 border-amber-500/30 text-amber-400 shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {sessionHighlightMode === "none" && <Ban className="size-3.5 text-muted-foreground" />}
                      {sessionHighlightMode === "best" && <Star className="size-3.5 text-amber-400" />}
                      {sessionHighlightMode === "worst" && <ArrowDown className="size-3.5 text-amber-400" />}
                      {sessionHighlightMode === "above_avg" && <BarChart2 className="size-3.5 text-amber-400" />}
                      <span>
                        {sessionHighlightMode === "none"
                          ? "None"
                          : sessionHighlightMode === "best"
                          ? "Best"
                          : sessionHighlightMode === "worst"
                          ? "Worst"
                          : "Above avg"}
                      </span>
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-36">
                    <DropdownMenuItem
                      onClick={() => setSessionHighlightMode("none")}
                      className="flex items-center justify-between py-1.5 px-2 text-xs rounded-lg cursor-pointer hover:bg-muted/30"
                    >
                      <div className="flex items-center gap-2">
                        <Ban className={cn("size-3.5 transition-colors", sessionHighlightMode === "none" ? "text-amber-400" : "text-muted-foreground")} />
                        <span className={cn("transition-colors", sessionHighlightMode === "none" ? "text-amber-400 font-semibold" : "text-foreground")}>None</span>
                      </div>
                      {sessionHighlightMode === "none" && <Check className="size-3.5 text-amber-400" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setSessionHighlightMode("best")}
                      className="flex items-center justify-between py-1.5 px-2 text-xs rounded-lg cursor-pointer hover:bg-muted/30"
                    >
                      <div className="flex items-center gap-2">
                        <Star className={cn("size-3.5 transition-colors", sessionHighlightMode === "best" ? "text-amber-400" : "text-muted-foreground")} />
                        <span className={cn("transition-colors", sessionHighlightMode === "best" ? "text-amber-400 font-semibold" : "text-foreground")}>Best</span>
                      </div>
                      {sessionHighlightMode === "best" && <Check className="size-3.5 text-amber-400" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setSessionHighlightMode("worst")}
                      className="flex items-center justify-between py-1.5 px-2 text-xs rounded-lg cursor-pointer hover:bg-muted/30"
                    >
                      <div className="flex items-center gap-2">
                        <ArrowDown className={cn("size-3.5 transition-colors", sessionHighlightMode === "worst" ? "text-amber-400" : "text-muted-foreground")} />
                        <span className={cn("transition-colors", sessionHighlightMode === "worst" ? "text-amber-400 font-semibold" : "text-foreground")}>Worst</span>
                      </div>
                      {sessionHighlightMode === "worst" && <Check className="size-3.5 text-amber-400" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setSessionHighlightMode("above_avg")}
                      className="flex items-center justify-between py-1.5 px-2 text-xs rounded-lg cursor-pointer hover:bg-muted/30"
                    >
                      <div className="flex items-center gap-2">
                        <BarChart2 className={cn("size-3.5 transition-colors", sessionHighlightMode === "above_avg" ? "text-amber-400" : "text-muted-foreground")} />
                        <span className={cn("transition-colors", sessionHighlightMode === "above_avg" ? "text-amber-400 font-semibold" : "text-foreground")}>Above avg</span>
                      </div>
                      {sessionHighlightMode === "above_avg" && <Check className="size-3.5 text-amber-400" />}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
            <p className="text-xs font-medium">
              <span className="font-extrabold text-amber-400">{data.radars.session.overlapPercent ?? 30}%</span>{" "}
              <span className="text-muted-foreground">London/NY overlap</span>
            </p>

            <div className="h-64 sm:h-72 my-2 flex items-center justify-center">
              <EvilRadarChart
                data={data.radars.session.data}
                config={RADAR_SESSION_CONFIG}
                chartProps={{
                  outerRadius: "68%",
                  margin: { top: 12, right: 24, bottom: 12, left: 24 },
                }}
                className="h-64 sm:h-72 w-full"
              >
                <EvilRadarChart.PolarGrid gridType="polygon" strokeOpacity={0.25} strokeDasharray="3 3" />
                <EvilRadarChart.PolarAngleAxis
                  dataKey="label"
                  tick={({ payload, x, y, textAnchor }: any) => {
                    let text = String(payload?.value || "");
                    if (text === "London/NY Overlap" || text.includes("Overlap") || text.includes("London/NY")) text = "LDN/NY";
                    else if (text === "New York") text = "NY";
                    return (
                      <text
                        x={x}
                        y={y}
                        textAnchor={textAnchor}
                        fontSize={11}
                        className="fill-muted-foreground font-semibold text-[11px]"
                      >
                        {text}
                      </text>
                    );
                  }}
                />
                <EvilRadarChart.PolarRadiusAxis tick={false} axisLine={false} domain={[0, "auto"]} />
                <EvilRadarChart.Tooltip
                  roundness="lg"
                  formatter={(value: any, name: any, item: any) => {
                    const payload = item?.payload || {};
                    const pct = typeof payload.profitPercent === "number" ? payload.profitPercent : (typeof value === "number" ? value : 0);
                    const trades = payload.trades ?? 0;
                    const isPos = pct >= 0;
                    return (
                      <div className="flex flex-col items-center justify-center p-1 text-center select-none min-w-24">
                        <div className={cn("text-base font-extrabold my-0.5", isPos ? "text-emerald-400" : "text-rose-400")}>
                          {isPos ? "+" : ""}{pct.toFixed(2)}%
                        </div>
                        <div className="text-xs text-muted-foreground">{trades} trades</div>
                      </div>
                    );
                  }}
                />
                <EvilRadarChart.Radar
                  dataKey="value"
                  variant="filled"
                  fillOpacity={0.25}
                  isGlowing
                  isClickable
                  radarProps={{
                    isAnimationActive: false,
                    dot: (dotProps: any) => renderRadarDot(dotProps, data.radars.session.data, sessionHighlightMode, "#f59e0b"),
                  }}
                >
                  <EvilRadarChart.Dot variant="colored-border" />
                  <EvilRadarChart.ActiveDot variant="default" />
                </EvilRadarChart.Radar>
              </EvilRadarChart>
            </div>
          </div>

          {showSessionStats && (
            <div className="grid grid-cols-2 gap-2 pt-3 border-t glass-hairline relative z-10 animate-in fade-in-0 slide-in-from-top-1 duration-200 ease-out">
              <div className="glass-inset p-2 rounded-xl text-center">
                <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider block">BEST</span>
                {data.radars.session.bestSession ? (
                  <div className="mt-0.5">
                    <div className="font-extrabold font-mono text-[12px] text-emerald-400">
                      {data.radars.session.bestSession} {(data.radars.session.bestPercent ?? 0) >= 0 ? "+" : ""}{(data.radars.session.bestPercent ?? 0).toFixed(2)}%
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">
                      {data.radars.session.bestTrades} trades
                    </div>
                  </div>
                ) : (
                  <div className="font-bold text-[11px] text-emerald-400 mt-0.5">{data.radars.session.best}</div>
                )}
              </div>
              <div className="glass-inset p-2 rounded-xl text-center">
                <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider block">WORST</span>
                {data.radars.session.worstSession ? (
                  <div className="mt-0.5">
                    <div className="font-extrabold font-mono text-[12px] text-rose-400">
                      {data.radars.session.worstSession} {(data.radars.session.worstPercent ?? 0).toFixed(2)}%
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">
                      {data.radars.session.worstTrades} trades
                    </div>
                  </div>
                ) : (
                  <div className="font-bold text-[11px] text-rose-400 mt-0.5">{data.radars.session.worst}</div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Radar 3: PAIRS */}
        <div className={cn(CARD, "flex flex-col justify-between relative overflow-hidden group before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent")}>
          {/* Ambient Theme Radial Glow */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-32 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10">
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-foreground uppercase tracking-wider">
                <span className="size-2 rounded-full bg-purple-400 animate-pulse shadow-xs" />
                <span>PAIRS</span>
                <InfoIcon className="size-3.5 opacity-50 hover:opacity-100 transition-opacity" />
              </div>
              <div className="flex items-center gap-2">
                {/* Independent Stats Button */}
                <button
                  onClick={() => setShowPairsStats((prev) => !prev)}
                  className={cn(
                    "glass-chip px-2.5 py-1 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 transition-all duration-200 ease-out active:scale-95 hover:scale-[1.02] select-none cursor-pointer",
                    showPairsStats
                      ? "bg-amber-500/15 border-amber-500/30 text-amber-400 shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <LayoutGrid className="size-3.5" />
                  <span>Stats</span>
                </button>

                {/* Independent Highlight Mode Dropdown */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      className={cn(
                        "glass-chip px-2.5 py-1 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 transition-all duration-200 ease-out active:scale-95 hover:scale-[1.02] select-none cursor-pointer",
                        pairsHighlightMode !== "none"
                          ? "bg-amber-500/15 border-amber-500/30 text-amber-400 shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {pairsHighlightMode === "none" && <Ban className="size-3.5 text-muted-foreground" />}
                      {pairsHighlightMode === "best" && <Star className="size-3.5 text-amber-400" />}
                      {pairsHighlightMode === "worst" && <ArrowDown className="size-3.5 text-amber-400" />}
                      {pairsHighlightMode === "above_avg" && <BarChart2 className="size-3.5 text-amber-400" />}
                      <span>
                        {pairsHighlightMode === "none"
                          ? "None"
                          : pairsHighlightMode === "best"
                          ? "Best"
                          : pairsHighlightMode === "worst"
                          ? "Worst"
                          : "Above avg"}
                      </span>
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-36">
                    <DropdownMenuItem
                      onClick={() => setPairsHighlightMode("none")}
                      className="flex items-center justify-between py-1.5 px-2 text-xs rounded-lg cursor-pointer hover:bg-muted/30"
                    >
                      <div className="flex items-center gap-2">
                        <Ban className={cn("size-3.5 transition-colors", pairsHighlightMode === "none" ? "text-amber-400" : "text-muted-foreground")} />
                        <span className={cn("transition-colors", pairsHighlightMode === "none" ? "text-amber-400 font-semibold" : "text-foreground")}>None</span>
                      </div>
                      {pairsHighlightMode === "none" && <Check className="size-3.5 text-amber-400" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setPairsHighlightMode("best")}
                      className="flex items-center justify-between py-1.5 px-2 text-xs rounded-lg cursor-pointer hover:bg-muted/30"
                    >
                      <div className="flex items-center gap-2">
                        <Star className={cn("size-3.5 transition-colors", pairsHighlightMode === "best" ? "text-amber-400" : "text-muted-foreground")} />
                        <span className={cn("transition-colors", pairsHighlightMode === "best" ? "text-amber-400 font-semibold" : "text-foreground")}>Best</span>
                      </div>
                      {pairsHighlightMode === "best" && <Check className="size-3.5 text-amber-400" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setPairsHighlightMode("worst")}
                      className="flex items-center justify-between py-1.5 px-2 text-xs rounded-lg cursor-pointer hover:bg-muted/30"
                    >
                      <div className="flex items-center gap-2">
                        <ArrowDown className={cn("size-3.5 transition-colors", pairsHighlightMode === "worst" ? "text-amber-400" : "text-muted-foreground")} />
                        <span className={cn("transition-colors", pairsHighlightMode === "worst" ? "text-amber-400 font-semibold" : "text-foreground")}>Worst</span>
                      </div>
                      {pairsHighlightMode === "worst" && <Check className="size-3.5 text-amber-400" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setPairsHighlightMode("above_avg")}
                      className="flex items-center justify-between py-1.5 px-2 text-xs rounded-lg cursor-pointer hover:bg-muted/30"
                    >
                      <div className="flex items-center gap-2">
                        <BarChart2 className={cn("size-3.5 transition-colors", pairsHighlightMode === "above_avg" ? "text-amber-400" : "text-muted-foreground")} />
                        <span className={cn("transition-colors", pairsHighlightMode === "above_avg" ? "text-amber-400 font-semibold" : "text-foreground")}>Above avg</span>
                      </div>
                      {pairsHighlightMode === "above_avg" && <Check className="size-3.5 text-amber-400" />}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
            <p className="text-xs font-medium">
              <span className="font-extrabold text-purple-400">{data.radars.pairs.leadSymbol ?? "EURUSD"}</span>{" "}
              <span className="text-muted-foreground">leads with {data.radars.pairs.leadPercent ?? 0}%</span>
            </p>

            <div className="h-64 sm:h-72 my-2 flex items-center justify-center">
              <EvilRadarChart
                data={data.radars.pairs.data}
                config={RADAR_PAIRS_CONFIG}
                chartProps={{
                  outerRadius: "68%",
                  margin: { top: 12, right: 24, bottom: 12, left: 24 },
                }}
                className="h-64 sm:h-72 w-full"
              >
                <EvilRadarChart.PolarGrid gridType="polygon" strokeOpacity={0.25} strokeDasharray="3 3" />
                <EvilRadarChart.PolarAngleAxis
                  dataKey="label"
                  tick={({ payload, x, y, textAnchor }: any) => {
                    let text = String(payload?.value || "");
                    text = text.replace(/[._]([a-zA-Z0-9]+)$/, "");
                    return (
                      <text
                        x={x}
                        y={y}
                        textAnchor={textAnchor}
                        fontSize={11}
                        className="fill-muted-foreground font-semibold text-[11px]"
                      >
                        {text}
                      </text>
                    );
                  }}
                />
                <EvilRadarChart.PolarRadiusAxis tick={false} axisLine={false} domain={[0, "auto"]} />
                <EvilRadarChart.Tooltip
                  roundness="lg"
                  formatter={(value: any, name: any, item: any) => {
                    const payload = item?.payload || {};
                    const pct = typeof payload.profitPercent === "number" ? payload.profitPercent : (typeof value === "number" ? value : 0);
                    const trades = payload.trades ?? 0;
                    const isPos = pct >= 0;
                    return (
                      <div className="flex flex-col items-center justify-center p-1 text-center select-none min-w-24">
                        <div className={cn("text-base font-extrabold my-0.5", isPos ? "text-emerald-400" : "text-rose-400")}>
                          {isPos ? "+" : ""}{pct.toFixed(2)}%
                        </div>
                        <div className="text-xs text-muted-foreground">{trades} trades</div>
                      </div>
                    );
                  }}
                />
                <EvilRadarChart.Radar
                  dataKey="value"
                  variant="filled"
                  fillOpacity={0.25}
                  isGlowing
                  isClickable
                  radarProps={{
                    isAnimationActive: false,
                    dot: (dotProps: any) => renderRadarDot(dotProps, data.radars.pairs.data, pairsHighlightMode, "#a855f7"),
                  }}
                >
                  <EvilRadarChart.Dot variant="colored-border" />
                  <EvilRadarChart.ActiveDot variant="default" />
                </EvilRadarChart.Radar>
              </EvilRadarChart>
            </div>
          </div>

          {showPairsStats && (
            <div className="grid grid-cols-2 gap-2 pt-3 border-t glass-hairline relative z-10 animate-in fade-in-0 slide-in-from-top-1 duration-200 ease-out">
              <div className="glass-inset p-2 rounded-xl text-center">
                <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider block">BEST</span>
                {data.radars.pairs.bestPair ? (
                  <div className="mt-0.5">
                    <div className="font-extrabold font-mono text-[12px] text-emerald-400">
                      {data.radars.pairs.bestPair} {(data.radars.pairs.bestPercent ?? 0) >= 0 ? "+" : ""}{(data.radars.pairs.bestPercent ?? 0).toFixed(2)}%
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">
                      {data.radars.pairs.bestTrades} trades
                    </div>
                  </div>
                ) : (
                  <div className="font-bold text-[11px] text-emerald-400 mt-0.5">{data.radars.pairs.best}</div>
                )}
              </div>
              <div className="glass-inset p-2 rounded-xl text-center">
                <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider block">WORST</span>
                {data.radars.pairs.worstPair ? (
                  <div className="mt-0.5">
                    <div className="font-extrabold font-mono text-[12px] text-rose-400">
                      {data.radars.pairs.worstPair} {(data.radars.pairs.worstPercent ?? 0) > 0 ? "+" : ""}{(data.radars.pairs.worstPercent ?? 0).toFixed(2)}%
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">
                      {data.radars.pairs.worstTrades} trades
                    </div>
                  </div>
                ) : (
                  <div className="font-bold text-[11px] text-rose-400 mt-0.5">{data.radars.pairs.worst}</div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
