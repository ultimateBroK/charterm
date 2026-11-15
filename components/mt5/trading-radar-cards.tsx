"use client";

import React, { useState } from "react";
import {
  InfoIcon,
  LayoutGrid,
  Ban,
  Star,
  ArrowDown,
  BarChart2,
  Check,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { EvilRadarChart } from "@/components/evilcharts/charts/recharts-radar-chart";
import { Button } from "@/components/panelui/button";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";
import { cn } from "@/lib/utils";

const CYAN = { light: ["#0891b2"], dark: ["#06b6d4"] };
const AMBER = { light: ["#d97706"], dark: ["#f59e0b"] };
const PURPLE = { light: ["#9333ea"], dark: ["#a855f7"] };

const RADAR_WEEKDAY_CONFIG = {
  value: { label: "Profit %", colors: CYAN },
} satisfies ChartConfig;

const RADAR_SESSION_CONFIG = {
  value: { label: "Profit %", colors: AMBER },
} satisfies ChartConfig;

const RADAR_PAIRS_CONFIG = {
  value: { label: "Profit %", colors: PURPLE },
} satisfies ChartConfig;

const CARD =
  "glass-surface backdrop-blur-xl border border-border rounded-xl p-3 shadow-xs transition-all duration-300 hover:glass-accent-ring hover:border-primary/45 relative overflow-hidden";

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

export interface TradingRadarCardsProps {
  radars: any;
  className?: string;
}

export function TradingRadarCards({ radars, className }: TradingRadarCardsProps) {
  const [showWeekdayStats, setShowWeekdayStats] = useState(true);
  const [weekdayHighlightMode, setWeekdayHighlightMode] = useState<"none" | "best" | "worst" | "above_avg">("none");

  const [showSessionStats, setShowSessionStats] = useState(true);
  const [sessionHighlightMode, setSessionHighlightMode] = useState<"none" | "best" | "worst" | "above_avg">("none");

  const [showPairsStats, setShowPairsStats] = useState(true);
  const [pairsHighlightMode, setPairsHighlightMode] = useState<"none" | "best" | "worst" | "above_avg">("none");

  const data = { radars };

  return (
<div className={cn("grid grid-cols-1 md:grid-cols-3 gap-2.5", className)}>
        {/* Radar 1: WEEKDAY */}
        <div className={cn(CARD, "flex flex-col justify-between lg:h-full relative overflow-hidden group before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent")}>
          {/* Ambient Theme Radial Glow */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-32 bg-info/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-foreground uppercase tracking-wider">
                <span className="size-2 rounded-full bg-info animate-pulse shadow-xs" />
                <span>WEEKDAY</span>
                <InfoIcon className="size-3.5 opacity-50 hover:opacity-100 transition-opacity" />
              </div>
              <div className="flex items-center gap-2">
                {/* Independent Stats Button */}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowWeekdayStats((prev) => !prev)}
                  className={cn(
                    "glass-chip h-auto px-2.5 py-1 rounded-xl text-[11px] font-semibold gap-1.5 duration-200 ease-out active:scale-95 hover:scale-[1.02] select-none",
                    showWeekdayStats
                      ? "bg-warn/15 border-warn/30 text-warn shadow-xs hover:not-disabled:bg-warn/20 hover:not-disabled:text-warn"
                      : "text-muted-foreground hover:not-disabled:text-foreground"
                  )}
                >
                  <LayoutGrid className="size-3.5" />
                  <span>Stats</span>
                </Button>

                {/* Independent Highlight Mode Dropdown */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className={cn(
                        "glass-chip h-auto px-2.5 py-1 rounded-xl text-[11px] font-semibold gap-1.5 duration-200 ease-out active:scale-95 hover:scale-[1.02] select-none",
                        weekdayHighlightMode !== "none"
                          ? "bg-warn/15 border-warn/30 text-warn shadow-xs hover:not-disabled:bg-warn/20 hover:not-disabled:text-warn"
                          : "text-muted-foreground hover:not-disabled:text-foreground"
                      )}
                    >
                      {weekdayHighlightMode === "none" && <Ban className="size-3.5" />}
                      {weekdayHighlightMode === "best" && <Star className="size-3.5 text-warn" />}
                      {weekdayHighlightMode === "worst" && <ArrowDown className="size-3.5 text-bear" />}
                      {weekdayHighlightMode === "above_avg" && <BarChart2 className="size-3.5 text-bull" />}
                      <span>
                        {weekdayHighlightMode === "none"
                          ? "None"
                          : weekdayHighlightMode === "best"
                          ? "Best"
                          : weekdayHighlightMode === "worst"
                          ? "Worst"
                          : "Above avg"}
                      </span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-36">
                    <DropdownMenuItem
                      onClick={() => setWeekdayHighlightMode("none")}
                      className="flex items-center justify-between py-1.5 px-2 text-xs rounded-lg cursor-pointer hover:bg-muted/30"
                    >
                      <div className="flex items-center gap-2">
                        <Ban className={cn("size-3.5 transition-colors", weekdayHighlightMode === "none" ? "text-warn" : "text-muted-foreground")} />
                        <span className={cn("transition-colors", weekdayHighlightMode === "none" ? "text-warn font-semibold" : "text-foreground")}>None</span>
                      </div>
                      {weekdayHighlightMode === "none" && <Check className="size-3.5 text-warn" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setWeekdayHighlightMode("best")}
                      className="flex items-center justify-between py-1.5 px-2 text-xs rounded-lg cursor-pointer hover:bg-muted/30"
                    >
                      <div className="flex items-center gap-2">
                        <Star className={cn("size-3.5 transition-colors", weekdayHighlightMode === "best" ? "text-warn" : "text-muted-foreground")} />
                        <span className={cn("transition-colors", weekdayHighlightMode === "best" ? "text-warn font-semibold" : "text-foreground")}>Best</span>
                      </div>
                      {weekdayHighlightMode === "best" && <Check className="size-3.5 text-warn" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setWeekdayHighlightMode("worst")}
                      className="flex items-center justify-between py-1.5 px-2 text-xs rounded-lg cursor-pointer hover:bg-muted/30"
                    >
                      <div className="flex items-center gap-2">
                        <ArrowDown className={cn("size-3.5 transition-colors", weekdayHighlightMode === "worst" ? "text-warn" : "text-muted-foreground")} />
                        <span className={cn("transition-colors", weekdayHighlightMode === "worst" ? "text-warn font-semibold" : "text-foreground")}>Worst</span>
                      </div>
                      {weekdayHighlightMode === "worst" && <Check className="size-3.5 text-warn" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setWeekdayHighlightMode("above_avg")}
                      className="flex items-center justify-between py-1.5 px-2 text-xs rounded-lg cursor-pointer hover:bg-muted/30"
                    >
                      <div className="flex items-center gap-2">
                        <BarChart2 className={cn("size-3.5 transition-colors", weekdayHighlightMode === "above_avg" ? "text-warn" : "text-muted-foreground")} />
                        <span className={cn("transition-colors", weekdayHighlightMode === "above_avg" ? "text-warn font-semibold" : "text-foreground")}>Above avg</span>
                      </div>
                      {weekdayHighlightMode === "above_avg" && <Check className="size-3.5 text-warn" />}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
            <p className="text-xs font-semibold text-bull">{data.radars.weekday.subtitle}</p>

            <div className="h-56 sm:h-60 lg:h-auto lg:flex-1 lg:min-h-[220px] my-1 flex items-center justify-center">
              <EvilRadarChart
                data={data.radars.weekday.data}
                config={RADAR_WEEKDAY_CONFIG}
                chartProps={{
                  outerRadius: "68%",
                  margin: { top: 12, right: 24, bottom: 12, left: 24 },
                }}
                className="h-56 sm:h-60 lg:h-full w-full aspect-auto"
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
                        <div className={cn("text-base font-extrabold my-0.5", isPos ? "text-bull" : "text-bear")}>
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
                <span className="text-[11px] text-muted-foreground uppercase font-bold tracking-wider block">BEST</span>
                {data.radars.weekday.bestDay ? (
                  <div className="mt-0.5">
                    <div className="font-extrabold font-mono text-[12px] text-bull">
                      {data.radars.weekday.bestDay} {(data.radars.weekday.bestPercent ?? 0) >= 0 ? "+" : ""}{(data.radars.weekday.bestPercent ?? 0).toFixed(2)}%
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {data.radars.weekday.bestTrades} trades
                    </div>
                  </div>
                ) : (
                  <div className="font-bold text-[11px] text-bull mt-0.5">{data.radars.weekday.best}</div>
                )}
              </div>
              <div className="glass-inset p-2 rounded-xl text-center">
                <span className="text-[11px] text-muted-foreground uppercase font-bold tracking-wider block">WORST</span>
                {data.radars.weekday.worstDay ? (
                  <div className="mt-0.5">
                    <div className="font-extrabold font-mono text-[12px] text-bear">
                      {data.radars.weekday.worstDay} {(data.radars.weekday.worstPercent ?? 0).toFixed(2)}%
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {data.radars.weekday.worstTrades} trades
                    </div>
                  </div>
                ) : (
                  <div className="font-bold text-[11px] text-bear mt-0.5">{data.radars.weekday.worst}</div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Radar 2: SESSION PROFIT */}
        <div className={cn(CARD, "flex flex-col justify-between lg:h-full relative overflow-hidden group before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent")}>
          {/* Ambient Theme Radial Glow */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-32 bg-warn/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-foreground uppercase tracking-wider">
                <span className="size-2 rounded-full bg-warn animate-pulse shadow-xs" />
                <span>SESSION PROFIT</span>
                <InfoIcon className="size-3.5 opacity-50 hover:opacity-100 transition-opacity" />
              </div>
              <div className="flex items-center gap-2">
                {/* Independent Stats Button */}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowSessionStats((prev) => !prev)}
                  className={cn(
                    "glass-chip h-auto px-2.5 py-1 rounded-xl text-[11px] font-semibold gap-1.5 duration-200 ease-out active:scale-95 hover:scale-[1.02] select-none",
                    showSessionStats
                      ? "bg-warn/15 border-warn/30 text-warn shadow-xs hover:not-disabled:bg-warn/20 hover:not-disabled:text-warn"
                      : "text-muted-foreground hover:not-disabled:text-foreground"
                  )}
                >
                  <LayoutGrid className="size-3.5" />
                  <span>Stats</span>
                </Button>

                {/* Independent Highlight Mode Dropdown */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className={cn(
                        "glass-chip h-auto px-2.5 py-1 rounded-xl text-[11px] font-semibold gap-1.5 duration-200 ease-out active:scale-95 hover:scale-[1.02] select-none",
                        sessionHighlightMode !== "none"
                          ? "bg-warn/15 border-warn/30 text-warn shadow-xs hover:not-disabled:bg-warn/20 hover:not-disabled:text-warn"
                          : "text-muted-foreground hover:not-disabled:text-foreground"
                      )}
                    >
                      {sessionHighlightMode === "none" && <Ban className="size-3.5 text-muted-foreground" />}
                      {sessionHighlightMode === "best" && <Star className="size-3.5 text-warn" />}
                      {sessionHighlightMode === "worst" && <ArrowDown className="size-3.5 text-warn" />}
                      {sessionHighlightMode === "above_avg" && <BarChart2 className="size-3.5 text-warn" />}
                      <span>
                        {sessionHighlightMode === "none"
                          ? "None"
                          : sessionHighlightMode === "best"
                          ? "Best"
                          : sessionHighlightMode === "worst"
                          ? "Worst"
                          : "Above avg"}
                      </span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-36">
                    <DropdownMenuItem
                      onClick={() => setSessionHighlightMode("none")}
                      className="flex items-center justify-between py-1.5 px-2 text-xs rounded-lg cursor-pointer hover:bg-muted/30"
                    >
                      <div className="flex items-center gap-2">
                        <Ban className={cn("size-3.5 transition-colors", sessionHighlightMode === "none" ? "text-warn" : "text-muted-foreground")} />
                        <span className={cn("transition-colors", sessionHighlightMode === "none" ? "text-warn font-semibold" : "text-foreground")}>None</span>
                      </div>
                      {sessionHighlightMode === "none" && <Check className="size-3.5 text-warn" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setSessionHighlightMode("best")}
                      className="flex items-center justify-between py-1.5 px-2 text-xs rounded-lg cursor-pointer hover:bg-muted/30"
                    >
                      <div className="flex items-center gap-2">
                        <Star className={cn("size-3.5 transition-colors", sessionHighlightMode === "best" ? "text-warn" : "text-muted-foreground")} />
                        <span className={cn("transition-colors", sessionHighlightMode === "best" ? "text-warn font-semibold" : "text-foreground")}>Best</span>
                      </div>
                      {sessionHighlightMode === "best" && <Check className="size-3.5 text-warn" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setSessionHighlightMode("worst")}
                      className="flex items-center justify-between py-1.5 px-2 text-xs rounded-lg cursor-pointer hover:bg-muted/30"
                    >
                      <div className="flex items-center gap-2">
                        <ArrowDown className={cn("size-3.5 transition-colors", sessionHighlightMode === "worst" ? "text-warn" : "text-muted-foreground")} />
                        <span className={cn("transition-colors", sessionHighlightMode === "worst" ? "text-warn font-semibold" : "text-foreground")}>Worst</span>
                      </div>
                      {sessionHighlightMode === "worst" && <Check className="size-3.5 text-warn" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setSessionHighlightMode("above_avg")}
                      className="flex items-center justify-between py-1.5 px-2 text-xs rounded-lg cursor-pointer hover:bg-muted/30"
                    >
                      <div className="flex items-center gap-2">
                        <BarChart2 className={cn("size-3.5 transition-colors", sessionHighlightMode === "above_avg" ? "text-warn" : "text-muted-foreground")} />
                        <span className={cn("transition-colors", sessionHighlightMode === "above_avg" ? "text-warn font-semibold" : "text-foreground")}>Above avg</span>
                      </div>
                      {sessionHighlightMode === "above_avg" && <Check className="size-3.5 text-warn" />}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
            <p className="text-xs font-medium">
              <span className="font-extrabold text-warn">{data.radars.session.overlapPercent ?? 30}%</span>{" "}
              <span className="text-muted-foreground">London/NY overlap</span>
            </p>

            <div className="h-56 sm:h-60 lg:h-auto lg:flex-1 lg:min-h-[220px] my-1 flex items-center justify-center">
              <EvilRadarChart
                data={data.radars.session.data}
                config={RADAR_SESSION_CONFIG}
                chartProps={{
                  outerRadius: "68%",
                  margin: { top: 12, right: 24, bottom: 12, left: 24 },
                }}
                className="h-56 sm:h-60 lg:h-full w-full aspect-auto"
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
                        <div className={cn("text-base font-extrabold my-0.5", isPos ? "text-bull" : "text-bear")}>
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
                <span className="text-[11px] text-muted-foreground uppercase font-bold tracking-wider block">BEST</span>
                {data.radars.session.bestSession ? (
                  <div className="mt-0.5">
                    <div className="font-extrabold font-mono text-[12px] text-bull">
                      {data.radars.session.bestSession} {(data.radars.session.bestPercent ?? 0) >= 0 ? "+" : ""}{(data.radars.session.bestPercent ?? 0).toFixed(2)}%
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {data.radars.session.bestTrades} trades
                    </div>
                  </div>
                ) : (
                  <div className="font-bold text-[11px] text-bull mt-0.5">{data.radars.session.best}</div>
                )}
              </div>
              <div className="glass-inset p-2 rounded-xl text-center">
                <span className="text-[11px] text-muted-foreground uppercase font-bold tracking-wider block">WORST</span>
                {data.radars.session.worstSession ? (
                  <div className="mt-0.5">
                    <div className="font-extrabold font-mono text-[12px] text-bear">
                      {data.radars.session.worstSession} {(data.radars.session.worstPercent ?? 0).toFixed(2)}%
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {data.radars.session.worstTrades} trades
                    </div>
                  </div>
                ) : (
                  <div className="font-bold text-[11px] text-bear mt-0.5">{data.radars.session.worst}</div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Radar 3: PAIRS */}
        <div className={cn(CARD, "flex flex-col justify-between lg:h-full relative overflow-hidden group before:absolute before:inset-x-0 before:top-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent")}>
          {/* Ambient Theme Radial Glow */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-32 bg-primary/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-foreground uppercase tracking-wider">
                <span className="size-2 rounded-full bg-primary animate-pulse shadow-xs" />
                <span>PAIRS</span>
                <InfoIcon className="size-3.5 opacity-50 hover:opacity-100 transition-opacity" />
              </div>
              <div className="flex items-center gap-2">
                {/* Independent Stats Button */}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowPairsStats((prev) => !prev)}
                  className={cn(
                    "glass-chip h-auto px-2.5 py-1 rounded-xl text-[11px] font-semibold gap-1.5 duration-200 ease-out active:scale-95 hover:scale-[1.02] select-none",
                    showPairsStats
                      ? "bg-warn/15 border-warn/30 text-warn shadow-xs hover:not-disabled:bg-warn/20 hover:not-disabled:text-warn"
                      : "text-muted-foreground hover:not-disabled:text-foreground"
                  )}
                >
                  <LayoutGrid className="size-3.5" />
                  <span>Stats</span>
                </Button>

                {/* Independent Highlight Mode Dropdown */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className={cn(
                        "glass-chip h-auto px-2.5 py-1 rounded-xl text-[11px] font-semibold gap-1.5 duration-200 ease-out active:scale-95 hover:scale-[1.02] select-none",
                        pairsHighlightMode !== "none"
                          ? "bg-warn/15 border-warn/30 text-warn shadow-xs hover:not-disabled:bg-warn/20 hover:not-disabled:text-warn"
                          : "text-muted-foreground hover:not-disabled:text-foreground"
                      )}
                    >
                      {pairsHighlightMode === "none" && <Ban className="size-3.5 text-muted-foreground" />}
                      {pairsHighlightMode === "best" && <Star className="size-3.5 text-warn" />}
                      {pairsHighlightMode === "worst" && <ArrowDown className="size-3.5 text-warn" />}
                      {pairsHighlightMode === "above_avg" && <BarChart2 className="size-3.5 text-warn" />}
                      <span>
                        {pairsHighlightMode === "none"
                          ? "None"
                          : pairsHighlightMode === "best"
                          ? "Best"
                          : pairsHighlightMode === "worst"
                          ? "Worst"
                          : "Above avg"}
                      </span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-36">
                    <DropdownMenuItem
                      onClick={() => setPairsHighlightMode("none")}
                      className="flex items-center justify-between py-1.5 px-2 text-xs rounded-lg cursor-pointer hover:bg-muted/30"
                    >
                      <div className="flex items-center gap-2">
                        <Ban className={cn("size-3.5 transition-colors", pairsHighlightMode === "none" ? "text-warn" : "text-muted-foreground")} />
                        <span className={cn("transition-colors", pairsHighlightMode === "none" ? "text-warn font-semibold" : "text-foreground")}>None</span>
                      </div>
                      {pairsHighlightMode === "none" && <Check className="size-3.5 text-warn" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setPairsHighlightMode("best")}
                      className="flex items-center justify-between py-1.5 px-2 text-xs rounded-lg cursor-pointer hover:bg-muted/30"
                    >
                      <div className="flex items-center gap-2">
                        <Star className={cn("size-3.5 transition-colors", pairsHighlightMode === "best" ? "text-warn" : "text-muted-foreground")} />
                        <span className={cn("transition-colors", pairsHighlightMode === "best" ? "text-warn font-semibold" : "text-foreground")}>Best</span>
                      </div>
                      {pairsHighlightMode === "best" && <Check className="size-3.5 text-warn" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setPairsHighlightMode("worst")}
                      className="flex items-center justify-between py-1.5 px-2 text-xs rounded-lg cursor-pointer hover:bg-muted/30"
                    >
                      <div className="flex items-center gap-2">
                        <ArrowDown className={cn("size-3.5 transition-colors", pairsHighlightMode === "worst" ? "text-warn" : "text-muted-foreground")} />
                        <span className={cn("transition-colors", pairsHighlightMode === "worst" ? "text-warn font-semibold" : "text-foreground")}>Worst</span>
                      </div>
                      {pairsHighlightMode === "worst" && <Check className="size-3.5 text-warn" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setPairsHighlightMode("above_avg")}
                      className="flex items-center justify-between py-1.5 px-2 text-xs rounded-lg cursor-pointer hover:bg-muted/30"
                    >
                      <div className="flex items-center gap-2">
                        <BarChart2 className={cn("size-3.5 transition-colors", pairsHighlightMode === "above_avg" ? "text-warn" : "text-muted-foreground")} />
                        <span className={cn("transition-colors", pairsHighlightMode === "above_avg" ? "text-warn font-semibold" : "text-foreground")}>Above avg</span>
                      </div>
                      {pairsHighlightMode === "above_avg" && <Check className="size-3.5 text-warn" />}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
            <p className="text-xs font-medium">
              <span className="font-extrabold text-primary">{data.radars.pairs.leadSymbol ?? "EURUSD"}</span>{" "}
              <span className="text-muted-foreground">leads with {data.radars.pairs.leadPercent ?? 0}%</span>
            </p>

            <div className="h-56 sm:h-60 lg:h-auto lg:flex-1 lg:min-h-[220px] my-1 flex items-center justify-center">
              <EvilRadarChart
                data={data.radars.pairs.data}
                config={RADAR_PAIRS_CONFIG}
                chartProps={{
                  outerRadius: "68%",
                  margin: { top: 12, right: 24, bottom: 12, left: 24 },
                }}
                className="h-56 sm:h-60 lg:h-full w-full aspect-auto"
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
                        <div className={cn("text-base font-extrabold my-0.5", isPos ? "text-bull" : "text-bear")}>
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
                <span className="text-[11px] text-muted-foreground uppercase font-bold tracking-wider block">BEST</span>
                {data.radars.pairs.bestPair ? (
                  <div className="mt-0.5">
                    <div className="font-extrabold font-mono text-[12px] text-bull">
                      {data.radars.pairs.bestPair} {(data.radars.pairs.bestPercent ?? 0) >= 0 ? "+" : ""}{(data.radars.pairs.bestPercent ?? 0).toFixed(2)}%
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {data.radars.pairs.bestTrades} trades
                    </div>
                  </div>
                ) : (
                  <div className="font-bold text-[11px] text-bull mt-0.5">{data.radars.pairs.best}</div>
                )}
              </div>
              <div className="glass-inset p-2 rounded-xl text-center">
                <span className="text-[11px] text-muted-foreground uppercase font-bold tracking-wider block">WORST</span>
                {data.radars.pairs.worstPair ? (
                  <div className="mt-0.5">
                    <div className="font-extrabold font-mono text-[12px] text-bear">
                      {data.radars.pairs.worstPair} {(data.radars.pairs.worstPercent ?? 0) > 0 ? "+" : ""}{(data.radars.pairs.worstPercent ?? 0).toFixed(2)}%
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {data.radars.pairs.worstTrades} trades
                    </div>
                  </div>
                ) : (
                  <div className="font-bold text-[11px] text-bear mt-0.5">{data.radars.pairs.worst}</div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
  );
}
