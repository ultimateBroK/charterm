"use client";

import type { Toolkit } from "@assistant-ui/react";

import { Chart } from "@/components/tool-ui/chart";
import { safeParseSerializableChart } from "@/components/tool-ui/chart/schema";
import { StatsDisplay } from "@/components/tool-ui/stats-display";
import { safeParseSerializableStatsDisplay } from "@/components/tool-ui/stats-display/schema";
import { DotMatrixLoader } from "@/components/loaders/dot-matrix";

function LoadingRow({ label }: { label: string }) {
  return (
    <div className="my-2 flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-black/50 px-4 py-3 text-sm text-emerald-100/80">
      <DotMatrixLoader className="size-7 shrink-0 text-emerald-400" label={label} />
      <span>{label}</span>
    </div>
  );
}

function ChartFromResult({ result }: { result: unknown }) {
  // analyze_forex returns { chart, stats, ... }; compare returns { chart }
  const chartPayload =
    result &&
    typeof result === "object" &&
    "chart" in result
      ? (result as { chart: unknown }).chart
      : result;

  const chart = safeParseSerializableChart(chartPayload);
  const stats =
    result && typeof result === "object" && "stats" in result
      ? safeParseSerializableStatsDisplay((result as { stats: unknown }).stats)
      : null;

  if (!chart && !stats) {
    return (
      <div className="my-2 rounded-xl border border-border bg-muted/50 px-4 py-3 text-xs text-muted-foreground">
        Không parse được forex chart/stats payload
      </div>
    );
  }

  return (
    <div className="my-2 flex w-full max-w-2xl flex-col gap-3">
      {stats ? <StatsDisplay {...stats} /> : null}
      {chart ? <Chart {...chart} /> : null}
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
        label={`Đang phân tích ${args?.symbol?.toUpperCase() ?? "forex"} qua Dukascopy…`}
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
