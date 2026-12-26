"use client";

import React, { useId, useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ToggleChevron } from "@/components/panelui/collapsible-motion";
import { ReferenceLine, ReferenceDot, ReferenceArea, Tooltip, Line, Area, Bar } from "recharts";
import { EvilAreaChart } from "@/components/evilcharts/charts/recharts-area-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/panelui/popover";
import { Switch } from "@/components/panelui/switch";
import {
  calculateCumulativeAnalytics,
  calculateCumulativeYAxis,
  resolveChartDotLabelProps,
} from "@/lib/mt5/cumulative-analytics";
import { formatShortUtcDate, parseCalendarDateMs } from "@/lib/mt5/daily-analytics";
import type { TradingOverviewData } from "@/lib/mt5/analytics";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Frame } from "@/components/panelui/frame";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { formatCurrency } from "@/lib/mt5/format";
import { cn } from "@/lib/utils";
import { FROSTED_TOOLTIP_SURFACE } from "@/components/panelui/frosted-surface";

const HERO_CHART_MARGIN = { margin: { top: 20, right: 20, left: 4, bottom: 6 } };
const HERO_X_PADDING = { left: 10, right: 16 };

const EMERALD = { light: ["#03624c"], dark: ["#00df81"] };
const ROSE = { light: ["#e11d48"], dark: ["#f43f5e"] };

const CUMULATIVE_CONFIG = {
  cumulativePnl: { label: "Cumulative P&L", colors: EMERALD },
  pnlPos: { label: "Cumulative Gain", colors: EMERALD },
  pnlNeg: { label: "Cumulative Loss", colors: ROSE },
  dayPnlPos: { label: "Daily Profit Bar", colors: EMERALD },
  dayPnlNeg: { label: "Daily Loss Bar", colors: ROSE },
} satisfies ChartConfig;

interface CumulativeTooltipPayloadItem {
  payload?: {
    date?: string;
    cumulativePnl?: number;
    stdDevPlus2?: number;
    stdDevMinus2?: number;
    stdDevPlus1?: number;
    stdDevMinus1?: number;
    stdDevMean?: number;
  };
}

function CustomCumulativeTooltip({
  active,
  payload,
  label,
  showStdDev,
}: {
  active?: boolean;
  payload?: CumulativeTooltipPayloadItem[];
  label?: string;
  showStdDev?: boolean;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;
  const fmt = (v: number | undefined) => formatCurrency(v);
  const isPos = (point.cumulativePnl ?? 0) >= 0;

  return (
    <div className={cn("rounded-xl p-3 min-w-[190px] text-xs font-sans space-y-1.5 z-50", FROSTED_TOOLTIP_SURFACE)}>
      <div className="font-bold text-foreground pb-1 border-b border-border/40 text-xs">
        {label || point.date}
      </div>
      <div className="flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-1.5">
          <span className={cn("size-2.5 rounded-xs shrink-0", isPos ? "bg-bull" : "bg-bear")} />
          <span className="text-muted-foreground font-medium">Cumulative P&amp;L:</span>
        </div>
        <span className={cn("font-mono font-bold", isPos ? "text-bull" : "text-bear")}>
          {fmt(point.cumulativePnl)}
        </span>
      </div>

      {showStdDev && point.stdDevPlus2 !== undefined && (
        <div className="pt-1.5 border-t border-border/30 space-y-1 text-[11px]">
          <div className="flex items-center justify-between gap-3">
            <span className="text-muted-foreground">+2σ / -2σ:</span>
            <span className="font-mono font-bold text-primary">
              {fmt(point.stdDevPlus2)} / {fmt(point.stdDevMinus2)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-muted-foreground">+1σ / -1σ:</span>
            <span className="font-mono font-bold text-primary">
              {fmt(point.stdDevPlus1)} / {fmt(point.stdDevMinus1)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-muted-foreground">Mean:</span>
            <span className="font-mono font-bold text-foreground">{fmt(point.stdDevMean)}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export interface EquityHeroCardProps {
  data: TradingOverviewData;
  expectancy: number;
  isVi: boolean;
}

/**
 * Primary Hero card on the MT5 surface: Daily Net Cumulative P&L curve (>= 300px tall)
 * with timeframe chips, Insights overlay controls, and compact inline footer stats.
 */
export function EquityHeroCard({ data, expectancy, isVi }: EquityHeroCardProps) {
  const shouldReduceMotion = useReducedMotion();
  const svgChartId = useId().replace(/:/g, "");
  const cumClipId = `cumEquityWipeClip-${svgChartId}`;
  const cumGradId = `cumSignGrad-${svgChartId}`;
  const cumStemTextureId = `cumStemTexture-${svgChartId}`;
  const cumStemMaskId = `cumStemMask-${svgChartId}`;
  const cumStemFillId = `cumStemFill-${svgChartId}`;
  const [timeframe, setTimeframe] = useState<"All" | "1Y" | "1M" | "1W" | "1D">("All");
  const [cumInsightsOpen, setCumInsightsOpen] = useState(false);

  const [cumShowMa7, setCumShowMa7] = useState(false);
  const [cumShowEma10, setCumShowEma10] = useState(false);
  const [cumShowEma20, setCumShowEma20] = useState(false);
  const [cumShowMa30, setCumShowMa30] = useState(false);
  const [cumShowLinearReg, setCumShowLinearReg] = useState(false);
  const [cumShowStdDevBands, setCumShowStdDevBands] = useState(false);
  const [cumShowMarketRegime, setCumShowMarketRegime] = useState(false);
  const [cumShowRollingSharpe, setCumShowRollingSharpe] = useState(false);
  const [cumShowDailyPnlBars, setCumShowDailyPnlBars] = useState(false);
  const [cumShowMonthlyDividers, setCumShowMonthlyDividers] = useState(false);
  const [cumViewMode, setCumViewMode] = useState<"equity" | "drawdown" | "both">("equity");
  const [cumXAxisDays, setCumXAxisDays] = useState<"trading" | "weekdays" | "calendar">("trading");

  const activeInsightsCount = [
    cumShowMa7,
    cumShowEma10,
    cumShowEma20,
    cumShowMa30,
    cumShowLinearReg,
    cumShowStdDevBands,
    cumShowMarketRegime,
    cumShowRollingSharpe,
    cumShowDailyPnlBars,
    cumShowMonthlyDividers,
  ].filter(Boolean).length;

  const filteredCumulative = useMemo(() => {
    const points = data.cumulativePnl.points || [];
    if (points.length === 0 || timeframe === "All") {
      return data.cumulativePnl;
    }

    const parseTs = (p: (typeof points)[0]) => {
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
    };
  }, [data.cumulativePnl, timeframe]);

  const computedCumulativeData = useMemo(
    () => calculateCumulativeAnalytics(filteredCumulative.points, cumXAxisDays),
    [filteredCumulative.points, cumXAxisDays]
  );

  const { cumYDomain, cumYTicks, zeroOffsetPercent } = useMemo(
    () => calculateCumulativeYAxis(computedCumulativeData.points),
    [computedCumulativeData.points]
  );

  const maxDrawdownDollars = useMemo(() => {
    const drawdowns = computedCumulativeData.points.map((p) => Math.abs(p.drawdown || 0));
    return drawdowns.length > 0 ? Math.max(...drawdowns) : 0;
  }, [computedCumulativeData.points]);

  const fmtSigned = (v: number) =>
    formatCurrency(v, { showSign: true, currencySymbol: "$" });

  return (
    <Frame
      variant="band"
      render={<section />}
      aria-label={isVi ? "Đường vốn tích luỹ theo ngày" : "Daily Net Cumulative P&L"}
      className="rounded-2xl justify-between min-w-0"
    >
      {/* Header */}
      <Frame.Header className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
        <Frame.Title className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground min-w-0">
          {isVi ? "Đường vốn · P&L tích luỹ theo ngày" : "Equity Curve · Daily Net Cumulative P&L"}
        </Frame.Title>

        <Frame.Action className="flex items-center gap-1.5 flex-wrap max-w-full">
          <ButtonGroup aria-label="Timeframe">
            {(["1D", "1W", "1M", "1Y", "All"] as const).map((tf) => (
              <Button
                key={tf}
                type="button"
                variant="ghost"
                size="xs"
                aria-pressed={timeframe === tf}
                onClick={() => setTimeframe(tf)}
                className="h-8 sm:h-6 px-1.5 sm:px-2 text-[11px] font-mono font-semibold"
              >
                {tf}
              </Button>
            ))}
          </ButtonGroup>

          <Popover open={cumInsightsOpen} onOpenChange={setCumInsightsOpen}>
            <PopoverTrigger
              render={
                <Button
                  variant="outline"
                  size="xs"
                  className={cn(
                    "text-[11px] font-semibold gap-1",
                    (cumInsightsOpen || activeInsightsCount > 0) && "border-primary/40 text-primary hover:not-disabled:text-primary"
                  )}
                >
                  <span>Insights{activeInsightsCount > 0 ? ` (${activeInsightsCount})` : ""}</span>
                  <ToggleChevron open={cumInsightsOpen} className="size-3" />
                </Button>
              }
            />
            <PopoverContent
              align="end"
              className="w-72 p-4 rounded-xl space-y-3 text-xs select-none"
            >
              <div>
                <div className="text-[11px] font-bold text-muted-foreground tracking-wider uppercase mb-2">
                  Trend Lines
                </div>
                <div className="space-y-2">
                  {[
                    { label: "MA 7", checked: cumShowMa7, set: setCumShowMa7 },
                    { label: "EMA 10", checked: cumShowEma10, set: setCumShowEma10 },
                    { label: "EMA 20", checked: cumShowEma20, set: setCumShowEma20 },
                    { label: "MA 30", checked: cumShowMa30, set: setCumShowMa30 },
                    { label: "Linear Regression", checked: cumShowLinearReg, set: setCumShowLinearReg },
                  ].map((item) => (
                    <div key={item.label} className="flex items-center justify-between">
                      <span className="font-medium text-foreground">{item.label}</span>
                      <Switch size="sm" label={item.label} checked={item.checked} onCheckedChange={item.set} />
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-border/40">
                <div className="text-[11px] font-bold text-muted-foreground tracking-wider uppercase mb-2">
                  Statistical &amp; Visual
                </div>
                <div className="space-y-2">
                  {[
                    { label: "Std-Dev Bands", checked: cumShowStdDevBands, set: setCumShowStdDevBands },
                    { label: "Market Regime", checked: cumShowMarketRegime, set: setCumShowMarketRegime },
                    { label: "Rolling Sharpe", checked: cumShowRollingSharpe, set: setCumShowRollingSharpe },
                    { label: "Daily P&L Bars", checked: cumShowDailyPnlBars, set: setCumShowDailyPnlBars },
                    { label: "Monthly Dividers", checked: cumShowMonthlyDividers, set: setCumShowMonthlyDividers },
                  ].map((item) => (
                    <div key={item.label} className="flex items-center justify-between">
                      <span className="font-medium text-foreground">{item.label}</span>
                      <Switch size="sm" label={item.label} checked={item.checked} onCheckedChange={item.set} />
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-border/40">
                <div className="text-[11px] font-bold text-muted-foreground tracking-wider uppercase mb-1.5">
                  View Mode
                </div>
                <ButtonGroup aria-label="View Mode" className="w-full *:flex-1">
                  {(["equity", "drawdown", "both"] as const).map((mode) => (
                    <Button
                      key={mode}
                      type="button"
                      variant="ghost"
                      size="xs"
                      aria-pressed={cumViewMode === mode}
                      onClick={() => setCumViewMode(mode)}
                      className="h-7 text-[11px] capitalize font-semibold"
                    >
                      {mode}
                    </Button>
                  ))}
                </ButtonGroup>
              </div>

              <div className="pt-2 border-t border-border/40">
                <div className="text-[11px] font-bold text-muted-foreground tracking-wider uppercase mb-1.5">
                  X-Axis Days
                </div>
                <ButtonGroup aria-label="X-Axis Days" className="w-full *:flex-1">
                  {(["trading", "weekdays", "calendar"] as const).map((days) => (
                    <Button
                      key={days}
                      type="button"
                      variant="ghost"
                      size="xs"
                      aria-pressed={cumXAxisDays === days}
                      onClick={() => setCumXAxisDays(days)}
                      className="h-7 text-[11px] capitalize font-semibold"
                    >
                      {days}
                    </Button>
                  ))}
                </ButtonGroup>
              </div>
            </PopoverContent>
          </Popover>
        </Frame.Action>
      </Frame.Header>

      {/* Main Chart (>= 300px tall) */}
      <Frame.Panel className="rounded-xl px-2 pt-2">
        <div className="h-[300px] w-full relative">
          <EvilAreaChart
            data={computedCumulativeData.points}
            config={CUMULATIVE_CONFIG}
            className="h-[300px] w-full"
            chartProps={HERO_CHART_MARGIN}
          >
            <EvilAreaChart.XAxis dataKey="date" padding={HERO_X_PADDING} />
            <EvilAreaChart.YAxis
              domain={cumYDomain}
              ticks={cumYTicks}
              tickFormatter={(val) => (val < 0 ? `-$${Math.abs(val).toFixed(0)}` : `$${val.toFixed(0)}`)}
            />
            <Tooltip content={<CustomCumulativeTooltip showStdDev={cumShowStdDevBands} />} />

            <defs>
              <clipPath id={cumClipId} clipPathUnits="objectBoundingBox">
                {shouldReduceMotion ? (
                  <rect x="0" y="0" width="1" height="1" />
                ) : (
                  <motion.rect
                    key={`${timeframe}-${cumViewMode}-${cumXAxisDays}`}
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

              <pattern id={cumStemTextureId} patternUnits="userSpaceOnUse" width="4" height="4">
                <line x1="2" y1="0" x2="2" y2="4" stroke="#ffffff" strokeWidth="1.2" />
              </pattern>

              <mask id={cumStemMaskId}>
                <rect width="100%" height="100%" fill={`url(#${cumStemTextureId})`} fillOpacity="0.3" />
              </mask>

              <pattern id={cumStemFillId} patternUnits="userSpaceOnUse" width="100%" height="100%">
                <rect width="100%" height="100%" fill={`url(#${cumGradId})`} mask={`url(#${cumStemMaskId})`} />
              </pattern>
            </defs>

            {cumShowDailyPnlBars && (
              <>
                <Bar dataKey="dayPnlPos" fill="rgba(16, 185, 129, 0.45)" barSize={28} radius={[4, 4, 4, 4]} />
                <Bar dataKey="dayPnlNeg" fill="rgba(244, 63, 94, 0.45)" barSize={28} radius={[4, 4, 4, 4]} />
              </>
            )}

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
                />
              ))}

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
                <ReferenceLine y={computedCumulativeData.stdDevBands.mean} stroke="#a855f7" strokeWidth={1.2} />
              </>
            )}

            {(cumViewMode === "equity" || cumViewMode === "both") && (
              <Area
                type="monotone"
                dataKey="cumulativePnl"
                stroke={`url(#${cumGradId})`}
                strokeWidth={2}
                fill={`url(#${cumStemFillId})`}
                baseValue={0}
                isAnimationActive={false}
                style={{ clipPath: `url(#${cumClipId})` }}
              />
            )}

            {(cumViewMode === "drawdown" || cumViewMode === "both") && (
              <Area
                type="monotone"
                dataKey="drawdown"
                stroke="#f43f5e"
                fill="#f43f5e"
                fillOpacity={0.15}
                strokeWidth={1.8}
                isAnimationActive={false}
                style={{ clipPath: `url(#${cumClipId})` }}
              />
            )}

            {cumShowMa7 && (
              <Line type="monotone" dataKey="ma7" stroke="#a855f7" strokeWidth={1.4} strokeDasharray="4 4" dot={false} isAnimationActive={false} />
            )}
            {cumShowEma10 && (
              <Line type="monotone" dataKey="ema10" stroke="#ec4899" strokeWidth={1.4} strokeDasharray="3 3" dot={false} isAnimationActive={false} />
            )}
            {cumShowEma20 && (
              <Line type="monotone" dataKey="ema20" stroke="#06b6d4" strokeWidth={1.4} strokeDasharray="3 3" dot={false} isAnimationActive={false} />
            )}
            {cumShowMa30 && (
              <Line type="monotone" dataKey="ma30" stroke="#f59e0b" strokeWidth={1.4} strokeDasharray="4 4" dot={false} isAnimationActive={false} />
            )}
            {cumShowLinearReg && (
              <Line type="monotone" dataKey="linReg" stroke="#14b8a6" strokeWidth={1.8} dot={false} isAnimationActive={false} />
            )}

            {cumShowMonthlyDividers &&
              computedCumulativeData.monthDividers.map((divider) => (
                <ReferenceLine
                  key={`month-${divider.date}`}
                  x={divider.date}
                  stroke="rgba(255, 255, 255, 0.25)"
                  strokeDasharray="3 3"
                  label={{ value: divider.label, position: "top", fill: "#9ca3af", fontSize: 11 }}
                />
              ))}

            <ReferenceLine y={0} stroke="rgba(255, 255, 255, 0.2)" strokeDasharray="3 3" />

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
              const bestPt = bestIdx >= 0 ? pts[bestIdx] : null;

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
              const worstPt = worstIdx >= 0 ? pts[worstIdx] : null;

              return (
                <>
                  {bestPt && (
                    <ReferenceDot
                      x={bestPt.date}
                      y={bestPt.cumulativePnl}
                      r={4}
                      fill="#00df81"
                      stroke="#03624c"
                      strokeWidth={2}
                      label={resolveChartDotLabelProps({
                        value: "Best Day",
                        index: bestIdx,
                        total,
                        y: bestPt.cumulativePnl,
                        yMin,
                        yMax,
                        preferredPosition: "top",
                        fill: "#00df81",
                      })}
                    />
                  )}
                  {worstPt && (
                    <ReferenceDot
                      x={worstPt.date}
                      y={worstPt.cumulativePnl}
                      r={4}
                      fill="#f43f5e"
                      stroke="#be123c"
                      strokeWidth={2}
                      label={resolveChartDotLabelProps({
                        value: "Worst Day",
                        index: worstIdx,
                        total,
                        y: worstPt.cumulativePnl,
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

        {cumShowRollingSharpe && (
          <div className="mt-2 pt-2 border-t border-border/75">
            <div className="flex items-center justify-between mb-1 text-[11px] text-muted-foreground">
              <span>Rolling Sharpe (30d)</span>
              <span className="font-mono font-semibold text-foreground">
                <RollingNumber
                  value={computedCumulativeData.avgSharpe}
                  format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                  duration={320}
                />
              </span>
            </div>
            <div className="h-20 w-full">
              <EvilAreaChart
                data={computedCumulativeData.points}
                config={{ rollingSharpe: { label: "Rolling Sharpe", colors: EMERALD } }}
                className="h-20 w-full"
              >
                <EvilAreaChart.XAxis dataKey="date" />
                <EvilAreaChart.YAxis domain={[-3.5, 3.5]} ticks={[-3, 0, 3]} />
                <ReferenceLine y={0} stroke="rgba(255,255,255,0.2)" strokeDasharray="3 3" />
                <Line type="monotone" dataKey="rollingSharpe" stroke="#00df81" strokeWidth={1.6} dot={false} isAnimationActive={false} />
              </EvilAreaChart>
            </div>
          </div>
        )}
      </Frame.Panel>

      {/* Compact Inline Hero Footer */}
      <Frame.Footer className="flex items-center gap-4 flex-wrap px-3 py-2 text-[11px] text-muted-foreground">
        <span className="inline-flex items-baseline gap-1">
          <span>Peak</span>
          <strong className="font-mono text-foreground font-semibold">
            <RollingNumber
              value={filteredCumulative.peak}
              format={{ style: "currency", currency: "USD", signDisplay: "exceptZero", minimumFractionDigits: 2, maximumFractionDigits: 2 }}
              duration={380}
            />
          </strong>
        </span>
        <span className="inline-flex items-baseline gap-1">
          <span>Trough</span>
          <strong className="font-mono text-bear font-semibold">
            <RollingNumber
              value={filteredCumulative.trough}
              format={{ style: "currency", currency: "USD", signDisplay: "exceptZero", minimumFractionDigits: 2, maximumFractionDigits: 2 }}
              duration={380}
            />
          </strong>
        </span>
        <span className="inline-flex items-baseline gap-1">
          <span>Expectancy</span>
          <strong className={cn("font-mono font-semibold inline-flex items-baseline", expectancy >= 0 ? "text-bull" : "text-bear")}>
            <RollingNumber
              value={expectancy}
              format={{ style: "currency", currency: "USD", signDisplay: "exceptZero", minimumFractionDigits: 2, maximumFractionDigits: 2 }}
              duration={380}
            />
            /{isVi ? "lệnh" : "trade"}
          </strong>
        </span>
        <span className="inline-flex items-baseline gap-1">
          <span>Max DD</span>
          <strong className="font-mono text-bear font-semibold">
            <RollingNumber
              value={maxDrawdownDollars}
              format={{ style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }}
              duration={380}
            />
          </strong>
        </span>
      </Frame.Footer>
    </Frame>
  );
}
