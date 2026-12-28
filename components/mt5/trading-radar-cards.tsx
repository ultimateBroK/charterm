"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  InfoIcon,
  LayoutGrid,
  Ban,
  Star,
  ArrowDown,
  BarChart2,
  CrosshairIcon,
} from "lucide-react";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Card } from "@/components/panelui/card";
import { Frame } from "@/components/panelui/frame";
import { Menu } from "@/components/panelui/menu";
import { Progress } from "@/components/panelui/progress";
import { RadarChart, type RadarChartColor, type RadarChartDatum } from "@/components/panelui/radar-chart";
import { CollapsibleContent } from "@/components/panelui/collapsible-motion";
import type { RadarPoint, TradingOverviewData } from "@/lib/mt5/analytics-types";
import { cn } from "@/lib/utils";

type HighlightMode = "none" | "best" | "worst" | "above_avg";
type ThirdCardMode = "pairs" | "hold" | "hours";

export interface TradingRadarCardsProps {
  radars: TradingOverviewData["radars"];
  overviewData?: TradingOverviewData;
  isPropr?: boolean;
  isVi?: boolean;
  className?: string;
}

interface NormalizedRadarRow extends RadarChartDatum {
  axis: string;
  value: number;
  highlight: number | null;
  profitPercent: number;
  pnl: number;
  trades: number;
  winRate?: number;
}

export function computeRadarDomain(rows: readonly NormalizedRadarRow[]): [number, number] {
  const vals = rows.map((r) => (Number.isFinite(r.value) ? r.value : 0));
  if (vals.length === 0) return [0, 1];
  const minVal = Math.min(...vals);
  const maxVal = Math.max(...vals);
  if (minVal < 0) {
    const maxAbs = Math.max(Math.abs(minVal), Math.abs(maxVal), 0.01);
    const pad = maxAbs * 1.12;
    return [-pad, pad];
  }
  const top = maxVal <= 0 ? 1 : maxVal * 1.08;
  return [0, top];
}

function buildRadarRows(
  rawData: RadarPoint[],
  mode: HighlightMode,
  shortLabelFn: (raw: string) => string,
): NormalizedRadarRow[] {
  const validItems = rawData.filter((d) => typeof d.profitPercent === "number");
  const tradedItems = validItems.filter((d) => (d.trades ?? 0) > 0);
  const evalItems = tradedItems.length > 0 ? tradedItems : validItems;

  const maxVal = evalItems.length ? Math.max(...evalItems.map((d) => d.profitPercent ?? 0)) : 0;
  const minVal = evalItems.length ? Math.min(...evalItems.map((d) => d.profitPercent ?? 0)) : 0;
  const avgVal = evalItems.length
    ? evalItems.reduce((acc, d) => acc + (d.profitPercent ?? 0), 0) / evalItems.length
    : 0;

  return rawData.map((d) => {
    const pct = typeof d.profitPercent === "number" ? d.profitPercent : 0;
    const val = typeof d.value === "number" ? d.value : 0;
    const isEval = evalItems === validItems || (d.trades ?? 0) > 0;
    let isHighlighted = false;
    if (mode === "best" && isEval) isHighlighted = pct === maxVal;
    else if (mode === "worst" && isEval) isHighlighted = pct === minVal;
    else if (mode === "above_avg" && isEval) isHighlighted = pct > avgVal;

    return {
      axis: shortLabelFn(String(d.label ?? "")),
      value: val,
      highlight: isHighlighted ? val : null,
      profitPercent: pct,
      pnl: Number(d.pnl ?? 0),
      trades: Number(d.trades ?? 0),
      winRate: typeof d.winRate === "number" ? d.winRate : undefined,
    };
  });
}

function shortenWeekday(raw: string): string {
  return raw.length > 3 ? raw.slice(0, 3) : raw;
}

function shortenSession(raw: string): string {
  if (raw === "London/NY Overlap" || raw.includes("Overlap") || raw.includes("London/NY")) return "LDN/NY";
  if (raw === "New York") return "NY";
  return raw;
}

function shortenPair(raw: string): string {
  return raw.replace(/[._]([a-zA-Z0-9]+)$/, "");
}

function HighlightMenu({
  mode,
  onChange,
}: {
  mode: HighlightMode;
  onChange: (next: HighlightMode) => void;
}) {
  const options: Array<{ id: HighlightMode; label: string; Icon: typeof Ban; iconClass: string }> = [
    { id: "none", label: "None", Icon: Ban, iconClass: "text-muted-foreground" },
    { id: "best", label: "Best", Icon: Star, iconClass: "text-warn" },
    { id: "worst", label: "Worst", Icon: ArrowDown, iconClass: "text-bear" },
    { id: "above_avg", label: "Above avg", Icon: BarChart2, iconClass: "text-bull" },
  ];
  const active = options.find((o) => o.id === mode) ?? options[0]!;
  const ActiveIcon = active.Icon;

  return (
    <Menu>
      <Menu.Trigger
        render={
          <Button
            variant="outline"
            size="xs"
            className={cn(
              "text-micro font-semibold gap-1.5",
              mode !== "none"
                ? "bg-warn/15 border-warn/30 text-warn hover:not-disabled:bg-warn/20 hover:not-disabled:text-warn"
                : "text-muted-foreground",
            )}
          />
        }
      >
        <ActiveIcon className={cn("size-3.5", mode !== "none" ? "text-warn" : "text-muted-foreground")} />
        <span>{active.label}</span>
      </Menu.Trigger>
      <Menu.Content align="end" className="min-w-40">
        <Menu.RadioGroup
          value={mode}
          onValueChange={(value) => onChange(value as HighlightMode)}
        >
          {options.map((opt) => {
            const OptIcon = opt.Icon;
            return (
              <Menu.RadioItem key={opt.id} value={opt.id} closeOnClick>
                <OptIcon className={opt.iconClass} />
                <span>{opt.label}</span>
              </Menu.RadioItem>
            );
          })}
        </Menu.RadioGroup>
      </Menu.Content>
    </Menu>
  );
}

function RankedBreakdownList({ rows }: { rows: NormalizedRadarRow[] }) {
  const ranked = useMemo(() => {
    const active = rows.filter((r) => r.trades > 0);
    const source = active.length > 0 ? active : rows;
    return [...source].sort((a, b) => Math.abs(b.profitPercent) - Math.abs(a.profitPercent) || b.trades - a.trades).slice(0, 5);
  }, [rows]);

  const maxAbs = Math.max(0.01, ...ranked.map((r) => Math.abs(r.profitPercent)));

  return (
    <div className="space-y-1 pt-1.5 border-t border-border/50 shrink-0">
      {ranked.map((r) => {
        const barWidth = r.trades > 0 ? Math.max(8, Math.round((Math.abs(r.profitPercent) / maxAbs) * 100)) : 0;
        const isPos = r.profitPercent >= 0;
        return (
          <div
            key={r.axis}
            className="grid grid-cols-12 items-center gap-1.5 text-micro font-mono tabular-nums py-0.5"
          >
            <span className="col-span-3 font-semibold text-foreground truncate">{r.axis}</span>
            <div className="col-span-3 h-1.5 rounded-full bg-muted/60 overflow-hidden">
              {r.trades > 0 && (
                <div
                  className={cn("h-full rounded-full", isPos ? "bg-bull" : "bg-bear")}
                  style={{ width: `${barWidth}%` }}
                />
              )}
            </div>
            <span className="col-span-3 text-right text-muted-foreground text-micro">
              {r.trades}T{typeof r.winRate === "number" && r.trades > 0 ? `·${r.winRate.toFixed(0)}%` : ""}
            </span>
            <span
              className={cn(
                "col-span-3 text-right font-bold",
                r.profitPercent > 0 ? "text-bull" : r.profitPercent < 0 ? "text-bear" : "text-muted-foreground",
              )}
            >
              {r.profitPercent >= 0 ? "+" : ""}
              {r.profitPercent.toFixed(2)}%
            </span>
          </div>
        );
      })}
    </div>
  );
}

function RadarCardPanel({
  title,
  dotColorClass,
  seriesColor,
  subtitle,
  headerExtra,
  customBody,
  rows,
  mode,
  onModeChange,
  showStats,
  onToggleStats,
  bestLabel,
  bestPercent,
  bestTrades,
  bestFallback,
  worstLabel,
  worstPercent,
  worstTrades,
  worstFallback,
}: {
  title: string;
  dotColorClass: string;
  seriesColor: RadarChartColor;
  subtitle: React.ReactNode;
  headerExtra?: React.ReactNode;
  customBody?: React.ReactNode;
  rows: NormalizedRadarRow[];
  mode: HighlightMode;
  onModeChange: (next: HighlightMode) => void;
  showStats: boolean;
  onToggleStats: () => void;
  bestLabel?: string;
  bestPercent?: number;
  bestTrades?: number;
  bestFallback?: string;
  worstLabel?: string;
  worstPercent?: number;
  worstTrades?: number;
  worstFallback?: string;
}) {
  const radarWrapRef = useRef<HTMLDivElement>(null);
  const [radarSize, setRadarSize] = useState<number>(176);
  const radarDomain = useMemo(() => computeRadarDomain(rows), [rows]);

  useEffect(() => {
    const node = radarWrapRef.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      const w = node.clientWidth;
      const h = node.clientHeight;
      if (w <= 0 || h <= 0) return;
      const raw = Math.floor(Math.min(w - 96, h - 24));
      const next = Math.max(140, Math.min(310, raw));
      setRadarSize((prev) => (Math.abs(prev - next) >= 6 ? next : prev));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(node);
    return () => ro.disconnect();
  }, []);

  return (
    <Frame variant="band" className="rounded-2xl lg:h-full lg:min-h-0 flex flex-col justify-between">
      <Frame.Header className="px-3 py-1.5 flex flex-wrap justify-between gap-1.5 shrink-0">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground min-w-0">
          <span className={cn("size-2 rounded-full shrink-0", dotColorClass)} />
          <Frame.Title className="text-xs font-semibold text-foreground whitespace-normal">
            {title}
          </Frame.Title>
          <InfoIcon className="size-3.5 opacity-50 shrink-0" />
        </div>
        <Frame.Action className="flex items-center gap-1.5 flex-wrap">
          {headerExtra}
          {!customBody && (
            <>
              <Button
                variant="outline"
                size="xs"
                aria-expanded={showStats}
                onClick={onToggleStats}
                className={cn(
                  "text-micro font-semibold gap-1 transition-[color,background-color,border-color] duration-150",
                  showStats
                    ? "bg-warn/15 border-warn/30 text-warn hover:not-disabled:bg-warn/20 hover:not-disabled:text-warn"
                    : "text-muted-foreground",
                )}
              >
                <LayoutGrid className="size-3" />
                <span>Stats</span>
              </Button>
              <HighlightMenu mode={mode} onChange={onModeChange} />
            </>
          )}
        </Frame.Action>
      </Frame.Header>

      <Frame.Panel className="rounded-xl p-2.5 sm:p-3 flex-1 min-h-0 flex flex-col justify-between gap-2">
        <div className="shrink-0">{subtitle}</div>

        {customBody ? (
          customBody
        ) : (
          <>
            <div
              ref={radarWrapRef}
              className="my-0.5 flex-1 min-h-[140px] w-full flex items-center justify-center overflow-hidden"
            >
              {rows.length >= 3 ? (
                <RadarChart
                  data={rows}
                  axisKey="axis"
                  size={radarSize}
                  domain={radarDomain}
                  label={`${title} performance radar`}
                >
                  <RadarChart.Grid rings={4} />
                  <RadarChart.Axis fontSize={10} />
                  <RadarChart.Series
                    dataKey="value"
                    name="Profit"
                    color={seriesColor}
                    fillOpacity={0.22}
                    showDots={mode === "none"}
                  />
                  {mode !== "none" && (
                    <RadarChart.Series
                      dataKey="highlight"
                      name={mode === "best" ? "Best" : mode === "worst" ? "Worst" : "Above avg"}
                      color="warning"
                      fillOpacity={0}
                      strokeWidth={0}
                      showDots
                    />
                  )}
                  <RadarChart.Tooltip
                    formatValue={(v, key) => {
                      if (key === "highlight") return `${v.toFixed(1)}`;
                      const matched = rows.find((r) => r.value === v);
                      return matched
                        ? `${matched.profitPercent >= 0 ? "+" : ""}${matched.profitPercent.toFixed(2)}% (${matched.trades}t)`
                        : `${v.toFixed(1)}`;
                    }}
                  />
                </RadarChart>
              ) : (
                <span className="text-xs text-muted-foreground">Insufficient data</span>
              )}
            </div>

            <RankedBreakdownList rows={rows} />
          </>
        )}

        <CollapsibleContent open={showStats} className="shrink-0" innerClassName="grid grid-cols-2 gap-2 pt-2 border-t border-border/60">
            <Card size="sm" className="p-2 rounded-xl text-center shadow-none gap-0.5">
              <Badge variant="success" size="sm" className="mx-auto font-bold">
                BEST
              </Badge>
              {bestLabel ? (
                <div className="mt-1">
                  <div className="font-extrabold font-mono text-caption text-bull">
                    {bestLabel} {(bestPercent ?? 0) >= 0 ? "+" : ""}
                    {(bestPercent ?? 0).toFixed(2)}%
                  </div>
                  <div className="text-micro text-muted-foreground">{bestTrades ?? 0} trades</div>
                </div>
              ) : (
                <div className="font-bold text-micro text-bull mt-1">{bestFallback ?? "—"}</div>
              )}
            </Card>
            <Card size="sm" className="p-2 rounded-xl text-center shadow-none gap-0.5">
              <Badge variant="destructive" size="sm" className="mx-auto font-bold">
                WORST
              </Badge>
              {worstLabel ? (
                <div className="mt-1">
                  <div className="font-extrabold font-mono text-caption text-bear">
                    {worstLabel} {(worstPercent ?? 0).toFixed(2)}%
                  </div>
                  <div className="text-micro text-muted-foreground">{worstTrades ?? 0} trades</div>
                </div>
              ) : (
                <div className="font-bold text-micro text-bear mt-1">{worstFallback ?? "—"}</div>
              )}
            </Card>
        </CollapsibleContent>
      </Frame.Panel>
    </Frame>
  );
}

export const TradingRadarCards = React.memo(function TradingRadarCards({
  radars,
  overviewData,
  isPropr = false,
  isVi = false,
  className,
}: TradingRadarCardsProps) {
  const [showWeekdayStats, setShowWeekdayStats] = useState(true);
  const [weekdayHighlightMode, setWeekdayHighlightMode] = useState<HighlightMode>("none");

  const [showSessionStats, setShowSessionStats] = useState(true);
  const [sessionHighlightMode, setSessionHighlightMode] = useState<HighlightMode>("none");

  const [showPairsStats, setShowPairsStats] = useState(true);
  const [pairsHighlightMode, setPairsHighlightMode] = useState<HighlightMode>("none");
  const [thirdTab, setThirdTab] = useState<ThirdCardMode>("pairs");

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setShowWeekdayStats(false);
      setShowSessionStats(false);
      setShowPairsStats(false);
    }
  }, []);

  const weekdayRows = useMemo(
    () => buildRadarRows(radars.weekday.data ?? [], weekdayHighlightMode, shortenWeekday),
    [radars.weekday.data, weekdayHighlightMode],
  );
  const sessionRows = useMemo(
    () => buildRadarRows(radars.session.data ?? [], sessionHighlightMode, shortenSession),
    [radars.session.data, sessionHighlightMode],
  );
  const pairsRows = useMemo(
    () => buildRadarRows(radars.pairs.data ?? [], pairsHighlightMode, shortenPair),
    [radars.pairs.data, pairsHighlightMode],
  );

  const holdRows = useMemo(() => {
    const buckets = overviewData?.durationBuckets ?? [];
    const totalPnl = Math.abs(overviewData?.netPnL ?? 0) || 1;
    const raw = buckets.map((b) => ({
      label: b.label.replace(/\s+/g, ""),
      value: Number(((b.netPnl / Math.max(100, totalPnl)) * 100).toFixed(2)),
      profitPercent: Number(((b.netPnl / Math.max(100, totalPnl)) * 100).toFixed(2)),
      pnl: b.netPnl,
      trades: b.trades,
      winRate: b.winRate,
    }));
    return buildRadarRows(raw, pairsHighlightMode, (s) => s);
  }, [overviewData?.durationBuckets, overviewData?.netPnL, pairsHighlightMode]);

  const hourBlockRows = useMemo(() => {
    const hourly = overviewData?.hourlyEdge ?? [];
    const blocks = [
      { label: "00–04", hours: [0, 1, 2, 3] },
      { label: "04–08", hours: [4, 5, 6, 7] },
      { label: "08–12", hours: [8, 9, 10, 11] },
      { label: "12–16", hours: [12, 13, 14, 15] },
      { label: "16–20", hours: [16, 17, 18, 19] },
      { label: "20–24", hours: [20, 21, 22, 23] },
    ];
    const base = Math.max(100, Math.abs(overviewData?.netPnL ?? 0));
    const raw = blocks.map((blk) => {
      const items = hourly.filter((h) => blk.hours.includes(h.hour));
      const trades = items.reduce((s, h) => s + h.trades, 0);
      const wins = items.reduce((s, h) => s + h.wins, 0);
      const netPnl = items.reduce((s, h) => s + h.netPnl, 0);
      const pct = Number(((netPnl / base) * 100).toFixed(2));
      return {
        label: blk.label,
        value: pct,
        profitPercent: pct,
        pnl: netPnl,
        trades,
        winRate: trades > 0 ? Number(((wins / trades) * 100).toFixed(1)) : 0,
      };
    });
    return buildRadarRows(raw, pairsHighlightMode, (s) => s);
  }, [overviewData?.hourlyEdge, overviewData?.netPnL, pairsHighlightMode]);

  const deepDive = overviewData?.symbolDeepDive;
  const showSingleSymbolDeepDive =
    thirdTab === "pairs" && Boolean(deepDive && deepDive.activeSymbolsCount > 0 && deepDive.activeSymbolsCount < 3);

  const thirdRows = thirdTab === "hold" ? holdRows : thirdTab === "hours" ? hourBlockRows : pairsRows;
  const thirdBest = useMemo(() => {
    const active = thirdRows.filter((r) => r.trades > 0);
    if (!active.length) return null;
    return [...active].sort((a, b) => b.profitPercent - a.profitPercent)[0] ?? null;
  }, [thirdRows]);
  const thirdWorst = useMemo(() => {
    const active = thirdRows.filter((r) => r.trades > 0);
    if (active.length < 2) return null;
    const sorted = [...active].sort((a, b) => a.profitPercent - b.profitPercent);
    return sorted[0] && sorted[0].profitPercent < (thirdBest?.profitPercent ?? 0) ? sorted[0] : null;
  }, [thirdRows, thirdBest]);

  const singleSymbolBody = showSingleSymbolDeepDive && deepDive ? (() => {
    const dirTotal = Math.max(1, deepDive.longCount + deepDive.shortCount);
    const longShare = (deepDive.longCount / dirTotal) * 100;
    const shortShare = (deepDive.shortCount / dirTotal) * 100;
    const maxLotTrades = Math.max(1, ...deepDive.lotBuckets.map((lb) => lb.trades));
    const bestLot = deepDive.lotBuckets.length >= 2
      ? deepDive.lotBuckets.reduce((best, lb) => (lb.netPnl > best.netPnl ? lb : best), deepDive.lotBuckets[0]!)
      : null;
    const worstLot = deepDive.lotBuckets.length >= 2
      ? deepDive.lotBuckets.reduce((worst, lb) => (lb.netPnl < worst.netPnl ? lb : worst), deepDive.lotBuckets[0]!)
      : null;
    const formatSizeLabel = (raw: string) =>
      isPropr ? raw.replace(/L$/i, "") : raw;
    const totalFees = Math.abs(overviewData?.costsAndFees?.totalCommissions ?? 0);
    return (
      <div className="py-0.5 flex-1 min-h-0 flex flex-col justify-between gap-2">
        <div className="flex-1 min-h-0 flex flex-col gap-2">
        <div className="rounded-xl bg-primary/[0.06] border border-primary/25 p-2 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <CrosshairIcon className="size-4 text-primary shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-bold font-mono text-foreground truncate">
                {deepDive.primarySymbol}
              </div>
              <div className="text-micro text-muted-foreground">
                {isVi
                  ? `Tập trung ${deepDive.sharePct.toFixed(0)}% khối lượng`
                  : `${deepDive.sharePct.toFixed(0)}% concentration · Single-Symbol Deep Dive`}
              </div>
            </div>
          </div>
          <Badge variant="secondary" size="sm" className="font-mono shrink-0">
            Fee {deepDive.feeDragPct.toFixed(1)}%
          </Badge>
        </div>

        {/* Long vs Short Split */}
        <div className="space-y-1 bg-muted/30 border border-border/50 rounded-xl p-2 shrink-0">
          <div className="flex items-center justify-between text-micro font-mono">
            <span className="text-bull font-bold">
              BUY {deepDive.longCount} ({deepDive.longPnl >= 0 ? "+" : "-"}${Math.abs(deepDive.longPnl).toFixed(0)})
            </span>
            <span className="text-info font-bold">
              SELL {deepDive.shortCount} ({deepDive.shortPnl >= 0 ? "+" : "-"}${Math.abs(deepDive.shortPnl).toFixed(0)})
            </span>
          </div>
          <Progress
            size="xs"
            aria-label="Symbol Buy vs Sell"
            segments={[
              { value: longShare, color: "success", label: "Buy" },
              { value: shortShare, color: "info", label: "Sell" },
            ]}
          />
        </div>

        {/* Sizing Breakdown — stretches evenly to fill card height with zero void */}
        {deepDive.lotBuckets.length > 0 && (
          <div className="flex-1 min-h-0 flex flex-col gap-1.5 bg-muted/30 border border-border/50 rounded-xl p-2.5">
            <div className="flex items-center justify-between text-micro shrink-0">
              <span className="font-bold text-muted-foreground">
                {isPropr
                  ? (isVi ? "Phân Bổ Khối Lượng" : "Size Breakdown")
                  : (isVi ? "Phân Bổ Lot Size" : "Lot Size Breakdown")}
              </span>
              {totalFees > 0 && (
                <span className="font-mono text-muted-foreground">
                  {isVi ? "Phí" : "Fees"} <strong className="text-bear">-${totalFees.toFixed(2)}</strong>
                </span>
              )}
            </div>
            <div className="flex-1 min-h-0 flex flex-col justify-evenly gap-1">
              {deepDive.lotBuckets.map((lb) => {
                const sharePct = Math.max(8, Math.round((lb.trades / maxLotTrades) * 100));
                return (
                  <div key={lb.label} className="grid grid-cols-12 items-center gap-1.5 text-micro font-mono tabular-nums py-0.5">
                    <span className="col-span-3 font-semibold text-foreground truncate">
                      {formatSizeLabel(lb.label)}
                    </span>
                    <div className="col-span-3 h-1.5 rounded-full bg-muted/60 overflow-hidden">
                      <div
                        className={cn("h-full rounded-full", lb.netPnl >= 0 ? "bg-bull" : "bg-bear")}
                        style={{ width: `${sharePct}%` }}
                      />
                    </div>
                    <span className="col-span-3 text-right text-muted-foreground text-micro">
                      {lb.trades}T·{lb.winRate.toFixed(0)}%
                    </span>
                    <span className={cn("col-span-3 text-right font-bold", lb.netPnl >= 0 ? "text-bull" : "text-bear")}>
                      {lb.netPnl >= 0 ? "+" : "-"}${Math.abs(lb.netPnl).toFixed(1)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Sizing Edge Summary (real best vs worst bucket only) */}
        {bestLot && worstLot && bestLot.label !== worstLot.label && (
          <div className="grid grid-cols-2 gap-1.5 text-micro font-mono">
            <div className="rounded-lg bg-bull/[0.06] border border-bull/25 px-2 py-1.5 flex items-center justify-between gap-1">
              <span className="text-muted-foreground font-sans">{isVi ? "Size hiệu quả" : "Best size"}</span>
              <span className="font-bold text-bull truncate">
                {formatSizeLabel(bestLot.label)} ({bestLot.netPnl >= 0 ? "+" : "-"}${Math.abs(bestLot.netPnl).toFixed(0)})
              </span>
            </div>
            <div className="rounded-lg bg-bear/[0.06] border border-bear/25 px-2 py-1.5 flex items-center justify-between gap-1">
              <span className="text-muted-foreground font-sans">{isVi ? "Size yếu nhất" : "Weak size"}</span>
              <span className="font-bold text-bear truncate">
                {formatSizeLabel(worstLot.label)} ({worstLot.netPnl >= 0 ? "+" : "-"}${Math.abs(worstLot.netPnl).toFixed(0)})
              </span>
            </div>
          </div>
        )}
        </div>

        {/* Exit Mix — structured 2-column telemetry grid */}
        {deepDive.exitMix.length > 0 && (
          <div className="grid grid-cols-2 gap-1.5 shrink-0">
            {deepDive.exitMix.map((em) => (
              <div
                key={em.label}
                className="px-2 py-1.5 rounded-lg bg-muted/40 border border-border/60 flex items-center justify-between gap-1 text-micro font-mono text-foreground/90"
              >
                <span className="truncate text-muted-foreground">{em.label}</span>
                <span className="shrink-0 font-bold">
                  {em.count} <span className="text-micro font-normal text-muted-foreground">({em.pct.toFixed(0)}%)</span>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  })() : undefined;

  return (
    <div className={cn("grid grid-cols-1 md:grid-cols-3 gap-2 items-stretch", className)}>
      <RadarCardPanel
        title={isVi ? "Theo ngày" : "Weekday"}
        dotColorClass="bg-info"
        seriesColor="info"
        subtitle={<p className="text-xs font-semibold text-bull">{radars.weekday.subtitle}</p>}
        rows={weekdayRows}
        mode={weekdayHighlightMode}
        onModeChange={setWeekdayHighlightMode}
        showStats={showWeekdayStats}
        onToggleStats={() => setShowWeekdayStats((prev) => !prev)}
        bestLabel={radars.weekday.bestDay}
        bestPercent={radars.weekday.bestPercent}
        bestTrades={radars.weekday.bestTrades}
        bestFallback={radars.weekday.best}
        worstLabel={radars.weekday.worstDay}
        worstPercent={radars.weekday.worstPercent}
        worstTrades={radars.weekday.worstTrades}
        worstFallback={radars.weekday.worst}
      />

      <RadarCardPanel
        title={isVi ? "Lợi nhuận theo phiên" : "Session profit"}
        dotColorClass="bg-warn"
        seriesColor="warning"
        subtitle={
          <p className="text-xs font-medium">
            <span className="font-extrabold text-warn">{radars.session.overlapPercent ?? 30}%</span>{" "}
            <span className="text-muted-foreground">London/NY overlap</span>
          </p>
        }
        rows={sessionRows}
        mode={sessionHighlightMode}
        onModeChange={setSessionHighlightMode}
        showStats={showSessionStats}
        onToggleStats={() => setShowSessionStats((prev) => !prev)}
        bestLabel={radars.session.bestSession}
        bestPercent={radars.session.bestPercent}
        bestTrades={radars.session.bestTrades}
        bestFallback={radars.session.best}
        worstLabel={radars.session.worstSession}
        worstPercent={radars.session.worstPercent}
        worstTrades={radars.session.worstTrades}
        worstFallback={radars.session.worst}
      />

      <RadarCardPanel
        title={thirdTab === "hold" ? "HOLD TIME" : thirdTab === "hours" ? "HOURS (UTC+7)" : "PAIRS"}
        dotColorClass="bg-primary"
        seriesColor="primary"
        headerExtra={
          overviewData ? (
            <ButtonGroup aria-label="Third radar dimension">
              {(
                [
                  { id: "pairs", label: "Pairs" },
                  { id: "hold", label: "Hold" },
                  { id: "hours", label: "Hours" },
                ] as const
              ).map((opt) => (
                <Button
                  key={opt.id}
                  variant="ghost"
                  size="xs"
                  aria-pressed={thirdTab === opt.id}
                  onClick={() => setThirdTab(opt.id)}
                  className="h-6 px-1.5 text-micro font-semibold"
                >
                  {opt.label}
                </Button>
              ))}
            </ButtonGroup>
          ) : undefined
        }
        customBody={singleSymbolBody}
        subtitle={
          thirdTab === "hold" ? (
            <p className="text-xs font-medium text-muted-foreground">
              {isVi ? "Hiệu suất theo thời gian giữ lệnh" : "Profitability by holding duration"}
            </p>
          ) : thirdTab === "hours" ? (
            <p className="text-xs font-medium text-muted-foreground">
              {isVi ? "Hiệu suất theo khung 4 giờ (UTC+7)" : "4-hour execution blocks (UTC+7)"}
            </p>
          ) : (
            <p className="text-xs font-medium">
              <span className="font-extrabold text-primary">{radars.pairs.leadSymbol ?? "EURUSD"}</span>{" "}
              <span className="text-muted-foreground">leads with {radars.pairs.leadPercent ?? 0}%</span>
            </p>
          )
        }
        rows={thirdRows}
        mode={pairsHighlightMode}
        onModeChange={setPairsHighlightMode}
        showStats={showPairsStats}
        onToggleStats={() => setShowPairsStats((prev) => !prev)}
        bestLabel={thirdTab === "pairs" ? radars.pairs.bestPair : thirdBest?.axis}
        bestPercent={thirdTab === "pairs" ? radars.pairs.bestPercent : thirdBest?.profitPercent}
        bestTrades={thirdTab === "pairs" ? radars.pairs.bestTrades : thirdBest?.trades}
        bestFallback={thirdTab === "pairs" ? radars.pairs.best : "None"}
        worstLabel={thirdTab === "pairs" ? radars.pairs.worstPair : thirdWorst?.axis}
        worstPercent={thirdTab === "pairs" ? radars.pairs.worstPercent : thirdWorst?.profitPercent}
        worstTrades={thirdTab === "pairs" ? radars.pairs.worstTrades : thirdWorst?.trades}
        worstFallback={thirdTab === "pairs" ? radars.pairs.worst : "None"}
      />
    </div>
  );
});
