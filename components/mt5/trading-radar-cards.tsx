"use client";

import React, { useMemo, useState } from "react";
import {
  InfoIcon,
  LayoutGrid,
  Ban,
  Star,
  ArrowDown,
  BarChart2,
  Check,
} from "lucide-react";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Card } from "@/components/panelui/card";
import { Frame } from "@/components/panelui/frame";
import { Menu } from "@/components/panelui/menu";
import { RadarChart, type RadarChartColor, type RadarChartDatum } from "@/components/panelui/radar-chart";
import { cn } from "@/lib/utils";

type HighlightMode = "none" | "best" | "worst" | "above_avg";

export interface TradingRadarCardsProps {
  radars: any;
  className?: string;
}

interface NormalizedRadarRow extends RadarChartDatum {
  axis: string;
  value: number;
  highlight: number | null;
  profitPercent: number;
  trades: number;
}

function buildRadarRows(
  rawData: any[],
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
      trades: Number(d.trades ?? 0),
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
              "text-[11px] font-semibold gap-1.5",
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
      <Menu.Content align="end" className="w-36">
        {options.map((opt) => {
          const OptIcon = opt.Icon;
          const selected = mode === opt.id;
          return (
            <Menu.Item
              key={opt.id}
              onClick={() => onChange(opt.id)}
              className="flex items-center justify-between py-1.5 px-2 text-xs rounded-lg cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <OptIcon className={cn("size-3.5", selected ? "text-warn" : opt.iconClass)} />
                <span className={cn(selected ? "text-warn font-semibold" : "text-foreground")}>{opt.label}</span>
              </div>
              {selected && <Check className="size-3.5 text-warn" />}
            </Menu.Item>
          );
        })}
      </Menu.Content>
    </Menu>
  );
}

function RadarCardPanel({
  title,
  dotColorClass,
  seriesColor,
  subtitle,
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
  return (
    <Frame variant="band" className="rounded-2xl lg:h-full justify-between">
      <Frame.Header className="px-3 py-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-foreground uppercase tracking-wider min-w-0">
          <span className={cn("size-2 rounded-full shrink-0", dotColorClass)} />
          <Frame.Title className="text-xs font-bold text-foreground uppercase tracking-wider truncate">
            {title}
          </Frame.Title>
          <InfoIcon className="size-3.5 opacity-50 shrink-0" />
        </div>
        <Frame.Action className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="xs"
            onClick={onToggleStats}
            className={cn(
              "text-[11px] font-semibold gap-1.5",
              showStats
                ? "bg-warn/15 border-warn/30 text-warn hover:not-disabled:bg-warn/20 hover:not-disabled:text-warn"
                : "text-muted-foreground",
            )}
          >
            <LayoutGrid className="size-3.5" />
            <span>Stats</span>
          </Button>
          <HighlightMenu mode={mode} onChange={onModeChange} />
        </Frame.Action>
      </Frame.Header>

      <Frame.Panel className="rounded-xl p-3 flex-1 justify-between gap-2">
        <div>{subtitle}</div>

        <div className="my-1 flex items-center justify-center min-h-[210px]">
          {rows.length >= 3 ? (
            <RadarChart
              data={rows}
              axisKey="axis"
              size={170}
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

        {showStats && (
          <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-border/60">
            <Card size="sm" className="bg-muted/40 p-2 rounded-xl text-center shadow-none gap-0.5">
              <Badge variant="success" size="sm" className="mx-auto uppercase font-bold tracking-wider">
                BEST
              </Badge>
              {bestLabel ? (
                <div className="mt-1">
                  <div className="font-extrabold font-mono text-[12px] text-bull">
                    {bestLabel} {(bestPercent ?? 0) >= 0 ? "+" : ""}
                    {(bestPercent ?? 0).toFixed(2)}%
                  </div>
                  <div className="text-[11px] text-muted-foreground">{bestTrades ?? 0} trades</div>
                </div>
              ) : (
                <div className="font-bold text-[11px] text-bull mt-1">{bestFallback ?? "—"}</div>
              )}
            </Card>
            <Card size="sm" className="bg-muted/40 p-2 rounded-xl text-center shadow-none gap-0.5">
              <Badge variant="destructive" size="sm" className="mx-auto uppercase font-bold tracking-wider">
                WORST
              </Badge>
              {worstLabel ? (
                <div className="mt-1">
                  <div className="font-extrabold font-mono text-[12px] text-bear">
                    {worstLabel} {(worstPercent ?? 0).toFixed(2)}%
                  </div>
                  <div className="text-[11px] text-muted-foreground">{worstTrades ?? 0} trades</div>
                </div>
              ) : (
                <div className="font-bold text-[11px] text-bear mt-1">{worstFallback ?? "—"}</div>
              )}
            </Card>
          </div>
        )}
      </Frame.Panel>
    </Frame>
  );
}

export const TradingRadarCards = React.memo(function TradingRadarCards({
  radars,
  className,
}: TradingRadarCardsProps) {
  const [showWeekdayStats, setShowWeekdayStats] = useState(true);
  const [weekdayHighlightMode, setWeekdayHighlightMode] = useState<HighlightMode>("none");

  const [showSessionStats, setShowSessionStats] = useState(true);
  const [sessionHighlightMode, setSessionHighlightMode] = useState<HighlightMode>("none");

  const [showPairsStats, setShowPairsStats] = useState(true);
  const [pairsHighlightMode, setPairsHighlightMode] = useState<HighlightMode>("none");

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

  return (
    <div className={cn("grid grid-cols-1 md:grid-cols-3 gap-2.5", className)}>
      <RadarCardPanel
        title="WEEKDAY"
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
        title="SESSION PROFIT"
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
        title="PAIRS"
        dotColorClass="bg-primary"
        seriesColor="primary"
        subtitle={
          <p className="text-xs font-medium">
            <span className="font-extrabold text-primary">{radars.pairs.leadSymbol ?? "EURUSD"}</span>{" "}
            <span className="text-muted-foreground">leads with {radars.pairs.leadPercent ?? 0}%</span>
          </p>
        }
        rows={pairsRows}
        mode={pairsHighlightMode}
        onModeChange={setPairsHighlightMode}
        showStats={showPairsStats}
        onToggleStats={() => setShowPairsStats((prev) => !prev)}
        bestLabel={radars.pairs.bestPair}
        bestPercent={radars.pairs.bestPercent}
        bestTrades={radars.pairs.bestTrades}
        bestFallback={radars.pairs.best}
        worstLabel={radars.pairs.worstPair}
        worstPercent={radars.pairs.worstPercent}
        worstTrades={radars.pairs.worstTrades}
        worstFallback={radars.pairs.worst}
      />
    </div>
  );
});
