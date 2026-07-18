"use client";

import type { Toolkit } from "@assistant-ui/react";

import { CandlestickChart } from "@/components/charts/candlestick-chart";
import { Chart } from "@/components/tool-ui/chart";
import { safeParseSerializableChart } from "@/components/tool-ui/chart/schema";
import { StatsDisplay } from "@/components/tool-ui/stats-display";
import { safeParseSerializableStatsDisplay } from "@/components/tool-ui/stats-display/schema";
import { DotMatrixLoader } from "@/components/loaders/dot-matrix";

function LoadingRow({ label }: { label: string }) {
  return (
    <div className="my-2 flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-background/60 px-4 py-3 text-sm text-muted-foreground">
      <DotMatrixLoader className="size-7 shrink-0 text-emerald-400" label={label} />
      <span>{label}</span>
    </div>
  );
}

function isCandleChart(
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

function ChartFromResult({ result }: { result: unknown }) {
  const chartPayload =
    result && typeof result === "object" && "chart" in result
      ? (result as { chart: unknown }).chart
      : result;

  const stats =
    result && typeof result === "object" && "stats" in result
      ? safeParseSerializableStatsDisplay((result as { stats: unknown }).stats)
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

  if (!chartNode && !stats) {
    return (
      <div className="my-2 rounded-xl border border-border bg-muted/50 px-4 py-3 text-xs text-muted-foreground">
        Không parse được forex chart/stats payload
      </div>
    );
  }

  return (
    <div className="my-2 flex w-full max-w-2xl flex-col gap-3">
      {stats ? <StatsDisplay {...stats} /> : null}
      {chartNode}
    </div>
  );
}

function ForexAnalyzeRender({
  result,
  status,
  args,
}: {
  result?: unknown;
  status?: { type: string };
  args?: { symbol?: string };
}) {
  if (status?.type === "running" || result == null) {
    return (
      <LoadingRow
        label={`Đang phân tích ${args?.symbol?.toUpperCase() ?? "forex"} (Dukascopy)…`}
      />
    );
  }

  if (
    typeof result === "object" &&
    result !== null &&
    "error" in result &&
    typeof (result as { error: unknown }).error === "string"
  ) {
    return (
      <div className="my-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
        {(result as { error: string }).error}
      </div>
    );
  }

  return <ChartFromResult result={result} />;
}

function ForexCompareRender({
  result,
  status,
}: {
  result?: unknown;
  status?: { type: string };
}) {
  if (status?.type === "running" || result == null) {
    return <LoadingRow label="Đang so sánh các cặp forex…" />;
  }

  if (
    typeof result === "object" &&
    result !== null &&
    "error" in result &&
    typeof (result as { error: unknown }).error === "string"
  ) {
    return (
      <div className="my-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
        {(result as { error: string }).error}
      </div>
    );
  }

  return <ChartFromResult result={result} />;
}

export const forexToolkit: Toolkit = {
  analyze_forex: {
    type: "backend",
    display: "standalone",
    render: ForexAnalyzeRender,
  },
  compare_forex: {
    type: "backend",
    display: "standalone",
    render: ForexCompareRender,
  },
};
