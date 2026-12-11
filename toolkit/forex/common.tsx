"use client";

import React from "react";
import { CandlestickChart } from "@/components/charts/candlestick-chart";
import { ForexSnapshot } from "./panels/forex-snapshot";
import { LevelsPanel } from "./panels/levels-panel";
import { Chart } from "@/components/tool-ui/chart";
import { safeParseSerializableChart } from "@/components/tool-ui/chart/schema";
import { DotMatrixLoader } from "@/components/panelui/dot-matrix";
import { FROSTED_CARD_SURFACE } from "@/components/panelui/frosted-surface";
import { cn } from "@/lib/utils";

export function LoadingRow({ label }: { label: string }) {
  return (
    <div className={cn("my-2 flex items-center gap-3 rounded-xl px-4 py-3 text-sm text-muted-foreground", FROSTED_CARD_SURFACE)}>
      <DotMatrixLoader
        pattern="stream"
        className="size-7 shrink-0 text-primary"
        label={label}
      />
      <span>{label}</span>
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

export function ChartFromResult({ result }: { result: unknown }) {
  const chartPayload =
    result && typeof result === "object" && "chart" in result
      ? (result as { chart: unknown }).chart
      : result;

  const snapshotRaw =
    result && typeof result === "object" && "snapshot" in result
      ? (result as { snapshot: unknown }).snapshot
      : null;

  const levelsRaw =
    result && typeof result === "object" && "levels" in result
      ? (result as { levels: unknown }).levels
      : null;

  let chartNode: React.ReactNode = null;

  if (isCandleChart(chartPayload)) {
    chartNode = (
      <CandlestickChart
        id={chartPayload.id}
        title={chartPayload.title}
        description={chartPayload.description}
        data={chartPayload.data}
      />
    );
  } else {
    const chart = safeParseSerializableChart(chartPayload);
    if (chart) {
      chartNode = <Chart {...chart} />;
    }
  }

  const snap = isSnapshot(snapshotRaw) ? snapshotRaw : null;
  const levels =
    levelsRaw &&
    typeof levelsRaw === "object" &&
    (levelsRaw as { kind?: string }).kind === "forex_levels"
      ? (levelsRaw as {
          pivot?: LevelsPanelPropsPivot;
          supports?: number[];
          resistances?: number[];
        })
      : null;

  if (!chartNode && !snap && !levels) {
    return (
      <div className="my-2 rounded-xl border border-border bg-muted/50 px-4 py-3 text-xs text-muted-foreground">
        Không parse được forex chart/snapshot
      </div>
    );
  }

  return (
    <div className="my-2 flex w-full max-w-(--thread-max-width) flex-col gap-2">
      {snap ? <ForexSnapshot {...snap} /> : null}
      {levels ? (
        <LevelsPanel
          pivot={levels.pivot}
          supports={levels.supports}
          resistances={levels.resistances}
          decimals={snap?.decimals ?? 5}
        />
      ) : null}
      {chartNode}
    </div>
  );
}
