"use client";

import React from "react";
import { CandlestickChart } from "@/components/charts/candlestick-chart";
import { ForexSnapshot } from "./panels/forex-snapshot";
import { LevelsPanel } from "./panels/levels-panel";
import { ToolReveal } from "./panels/tool-motion";
import { Chart } from "@/components/tool-ui/chart";
import { safeParseSerializableChart } from "@/components/tool-ui/chart/schema";
import { ChatLoadingIndicator } from "@/components/assistant-ui/activity-indicator";
import { cn } from "@/lib/utils";

export function LoadingRow({
  label,
  showIndicator = true,
}: {
  label: string;
  showIndicator?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 text-xs text-muted-foreground",
        showIndicator ? "my-1.5 py-1" : "pl-7 py-0.5",
      )}
    >
      {showIndicator ? <ChatLoadingIndicator /> : null}
      <span className="[overflow-wrap:anywhere]">{label}</span>
    </div>
  );
}

export function ErrorCard({ message }: { message: string }) {
  return (
    <div className="my-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
      {message}
    </div>
  );
}

export function isCandleChart(
  value: unknown,
): value is {
  kind: "candle";
  id: string;
  title: string;
  description: string;
  data: Array<{
    t: string;
    open: number;
    high: number;
    low: number;
    close: number;
    isUp: boolean;
  }>;
} {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { kind?: string }).kind === "candle" &&
    Array.isArray((value as { data?: unknown }).data)
  );
}

export function isSnapshot(
  value: unknown,
): value is {
  kind: "forex_snapshot";
  symbol: string;
  label: string;
  timeframe: string;
  from: string;
  to: string;
  bars: number;
  last: number;
  changePct: number;
  rangePct: number;
  volatilityPct: number;
  trend: "up" | "down" | "sideways";
  decimals: number;
  cached?: boolean;
} {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { kind?: string }).kind === "forex_snapshot"
  );
}

export type LevelsPanelPropsPivot = {
  method: string;
  pivot: number;
  r1: number;
  r2: number;
  r3: number;
  s1: number;
  s2: number;
  s3: number;
  basis?: { high: number; low: number; close: number; period: string };
};

function cleanChartDescription(desc?: string): string | undefined {
  if (!desc) return undefined;
  const trimmed = desc.trim();
  if (!trimmed) return undefined;
  // Strip raw machine-formatted modelBrief strings persisted in older tool results.
  if (/\blast=|\bchg=|\bATR\(\d+\)=|\bSwing=|\bR=\[|\bS=\[/.test(trimmed)) return undefined;
  return trimmed;
}

export function ChartFromResult({ result }: { result: unknown }) {
  const resObj = result && typeof result === "object" ? (result as Record<string, unknown>) : null;
  const chartPayload =
    resObj && "chart" in resObj ? resObj.chart : result;

  const snapshotRaw = resObj && "snapshot" in resObj ? resObj.snapshot : null;
  const levelsRaw = resObj && "levels" in resObj ? resObj.levels : null;
  const atrRaw = resObj && "atr" in resObj ? resObj.atr : null;
  const paRaw =
    resObj && "priceAction" in resObj && resObj.priceAction && typeof resObj.priceAction === "object"
      ? (resObj.priceAction as {
          swingBias?: string;
          swingPattern?: string;
          relativeAtr?: number;
          closeThird?: string;
          isDisplacement?: boolean;
        })
      : null;

  const snap = isSnapshot(snapshotRaw) ? snapshotRaw : null;
  const levels =
    levelsRaw &&
    typeof levelsRaw === "object" &&
    (levelsRaw as { kind?: string }).kind === "forex_levels"
      ? (levelsRaw as {
          pivot?: LevelsPanelPropsPivot;
          supports?: number[];
          resistances?: number[];
          atr?: { value: number | null; pct?: number | null; period?: number };
        })
      : null;
  const resolvedAtr =
    levels?.atr ??
    (atrRaw && typeof atrRaw === "object"
      ? (atrRaw as { value: number | null; pct?: number | null; period?: number })
      : null);

  const chartLevels = [
    ...(levels?.resistances?.slice(0, 2).map((price, idx) => ({
      price,
      label: `R${idx + 1}`,
      color: "var(--bear, #ef4444)",
      dashed: true,
    })) ?? []),
    ...(levels?.supports?.slice(0, 2).map((price, idx) => ({
      price,
      label: `S${idx + 1}`,
      color: "var(--bull, #10b981)",
      dashed: true,
    })) ?? []),
  ];

  let chartNode: React.ReactNode = null;

  if (isCandleChart(chartPayload)) {
    const cleanDesc = cleanChartDescription(chartPayload.description);
    chartNode = (
      <CandlestickChart
        id={chartPayload.id}
        title={cleanDesc ? chartPayload.title : undefined}
        description={cleanDesc}
        data={chartPayload.data}
        decimals={snap?.decimals}
        levels={chartLevels.length > 0 ? chartLevels : undefined}
        variant="bare"
        headerMode="minimal"
        yAxisSide="right"
        maxDisplayBars={56}
        height={240}
      />
    );
  } else {
    const chart = safeParseSerializableChart(chartPayload);
    if (chart) {
      chartNode = <Chart {...chart} />;
    }
  }

  if (!chartNode && !snap && !levels) {
    return (
      <div className="my-2 rounded-xl border border-border bg-muted/50 px-4 py-3 text-xs text-muted-foreground">
        Không parse được forex chart/snapshot
      </div>
    );
  }

  const paBias = paRaw?.swingBias?.toUpperCase();

  return (
    <ToolReveal className="flex w-full max-w-(--thread-max-width) flex-col gap-2.5">
      {snap ? <ForexSnapshot {...snap} hideMeta /> : null}
      {paRaw?.swingBias ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border/50 pb-2 text-[11px]">
          <span className="text-micro font-medium text-muted-foreground">Swing</span>
          <span
            className={cn(
              "font-mono font-semibold",
              paBias === "BULLISH" ? "text-bull" : paBias === "BEARISH" ? "text-bear" : "text-muted-foreground",
            )}
          >
            {paRaw.swingBias} {paRaw.swingPattern ? `(${paRaw.swingPattern})` : ""}
          </span>
          {paRaw.relativeAtr != null ? (
            <span className="font-mono text-muted-foreground tabular-nums">
              {paRaw.relativeAtr.toFixed(1)}× ATR
            </span>
          ) : null}
          {paRaw.isDisplacement ? (
            <span className="text-micro font-semibold text-primary">Displacement</span>
          ) : null}
        </div>
      ) : null}
      {levels || resolvedAtr ? (
        <LevelsPanel
          pivot={levels?.pivot}
          supports={levels?.supports}
          resistances={levels?.resistances}
          atr={resolvedAtr}
          decimals={snap?.decimals ?? 5}
        />
      ) : null}
      {chartNode}
    </ToolReveal>
  );
}
