"use client";

import type { Toolkit } from "@assistant-ui/react";

import { CandlestickChart } from "@/components/charts/candlestick-chart";
import { ForexSnapshot } from "@/components/forex/forex-snapshot";
import { Chart } from "@/components/tool-ui/chart";
import { safeParseSerializableChart } from "@/components/tool-ui/chart/schema";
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

function isSnapshot(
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
  sma: number;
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

function ChartFromResult({ result }: { result: unknown }) {
  const chartPayload =
    result && typeof result === "object" && "chart" in result
      ? (result as { chart: unknown }).chart
      : result;

  const snapshotRaw =
    result && typeof result === "object" && "snapshot" in result
      ? (result as { snapshot: unknown }).snapshot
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

  if (!chartNode && !snap) {
    return (
      <div className="my-2 rounded-xl border border-border bg-muted/50 px-4 py-3 text-xs text-muted-foreground">
        Không parse được forex chart/snapshot
      </div>
    );
  }

  return (
    <div className="my-2 flex w-full max-w-2xl flex-col gap-2">
      {snap ? <ForexSnapshot {...snap} /> : null}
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
  args?: { symbol?: string; timeframe?: string; fromDate?: string };
}) {
  if (status?.type === "running" || result == null) {
    const hint = [
      args?.symbol?.toUpperCase(),
      args?.timeframe?.toUpperCase(),
      args?.fromDate,
    ]
      .filter(Boolean)
      .join(" · ");
    return (
      <LoadingRow
        label={`Đang lấy ${hint || "forex"} (Dukascopy)…`}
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
