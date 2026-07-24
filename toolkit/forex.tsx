"use client";

import type { Toolkit } from "@assistant-ui/react";

import { CandlestickChart } from "@/components/charts/candlestick-chart";
import { CalendarPanel } from "@/components/forex/calendar-panel";
import { CorrelationPanel } from "@/components/forex/correlation-panel";
import { ForexSnapshot } from "@/components/forex/forex-snapshot";
import { LevelsPanel } from "@/components/forex/levels-panel";
import { SessionPanel } from "@/components/forex/session-panel";
import { SmcPanel } from "@/components/forex/smc-panel";
import { Chart } from "@/components/tool-ui/chart";
import { safeParseSerializableChart } from "@/components/tool-ui/chart/schema";
import { DotMatrixLoader } from "@/components/loaders/dot-matrix";

function LoadingRow({ label }: { label: string }) {
  return (
    <div className="my-2 flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-background/60 px-4 py-3 text-sm text-muted-foreground">
      <DotMatrixLoader
        pattern="stream"
        className="size-7 shrink-0 text-emerald-400"
        label={label}
      />
      <span>{label}</span>
    </div>
  );
}

function ErrorCard({ message }: { message: string }) {
  return (
    <div className="my-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
      {message}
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
  ema21?: number | null;
  ema34?: number | null;
  ema89?: number | null;
  emaAlignment?: string;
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

type LevelsPanelPropsPivot = {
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
      <LoadingRow label={`Đang lấy ${hint || "forex"} (Gate TradFi)…`} />
    );
  }

  if (
    typeof result === "object" &&
    result !== null &&
    "error" in result &&
    typeof (result as { error: unknown }).error === "string"
  ) {
    return <ErrorCard message={(result as { error: string }).error} />;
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
    return <ErrorCard message={(result as { error: string }).error} />;
  }

  return <ChartFromResult result={result} />;
}

function EconomicCalendarRender({
  result,
  status,
}: {
  result?: unknown;
  status?: { type: string };
}) {
  if (status?.type === "running" || result == null) {
    return <LoadingRow label="Đang tải lịch kinh tế (Forex Factory)…" />;
  }
  if (
    typeof result === "object" &&
    result !== null &&
    "error" in result &&
    typeof (result as { error: unknown }).error === "string"
  ) {
    return <ErrorCard message={(result as { error: string }).error} />;
  }
  if (
    typeof result !== "object" ||
    result === null ||
    (result as { kind?: string }).kind !== "economic_calendar"
  ) {
    return (
      <div className="my-2 rounded-xl border border-border bg-muted/50 px-4 py-3 text-xs text-muted-foreground">
        Không parse được economic calendar
      </div>
    );
  }
  const r = result as {
    events: Array<{
      title: string;
      currency: string;
      at: string;
      impact: "high" | "medium" | "low" | "holiday" | "unknown";
      forecast?: string;
      previous?: string;
      actual?: string;
    }>;
    from?: string;
    to?: string;
    highImpactCount?: number;
    cached?: boolean;
  };
  return (
    <div className="my-2">
      <CalendarPanel
        variant="compact"
        events={r.events}
        from={r.from}
        to={r.to}
        highImpactCount={r.highImpactCount}
        cached={r.cached}
      />
    </div>
  );
}

function ForexSessionRender({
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
        label={`Đang phân tích phiên ${args?.symbol?.toUpperCase() ?? "forex"}…`}
      />
    );
  }
  if (
    typeof result === "object" &&
    result !== null &&
    "error" in result &&
    typeof (result as { error: unknown }).error === "string"
  ) {
    return <ErrorCard message={(result as { error: string }).error} />;
  }
  if (
    typeof result !== "object" ||
    result === null ||
    (result as { kind?: string }).kind !== "forex_session"
  ) {
    return (
      <div className="my-2 rounded-xl border border-border bg-muted/50 px-4 py-3 text-xs text-muted-foreground">
        Không parse được session analysis
      </div>
    );
  }
  const r = result as {
    symbol: string;
    timeframe: string;
    dayKey: string;
    last: number;
    decimals: number;
    activeSessions: string[];
    activeKillzones: string[];
    sessionStats: Array<{
      id: string;
      label: string;
      kind: "session" | "killzone";
      high: number;
      low: number;
      range: number;
      rangePct: number;
      changePct: number;
      bars: number;
    }>;
    killzoneStats: Array<{
      id: string;
      label: string;
      kind: "session" | "killzone";
      high: number;
      low: number;
      range: number;
      rangePct: number;
      changePct: number;
      bars: number;
    }>;
    silverBullet?: {
      nowNy: string;
      dayKeyNy: string;
      active: string[];
      windows: Array<{
        id: string;
        label: string;
        activeNow: boolean;
        high?: number;
        low?: number;
        changePct?: number;
        bars: number;
      }>;
    };
  };
  return (
    <div className="my-2">
      <SessionPanel {...r} />
    </div>
  );
}

function ForexSmcRender({
  result,
  status,
  args,
}: {
  result?: unknown;
  status?: { type: string };
  args?: { symbol?: string; timeframe?: string };
}) {
  if (status?.type === "running" || result == null) {
    const hint = [args?.symbol, args?.timeframe].filter(Boolean).join(" · ");
    return <LoadingRow label={`Đang phân tích SMC ${hint || "…"}`} />;
  }
  if (
    typeof result === "object" &&
    result !== null &&
    "error" in result &&
    typeof (result as { error: unknown }).error === "string"
  ) {
    return <ErrorCard message={(result as { error: string }).error} />;
  }
  if (
    typeof result !== "object" ||
    result === null ||
    (result as { kind?: string }).kind !== "forex_smc"
  ) {
    return (
      <div className="my-2 rounded-xl border border-border bg-muted/50 px-4 py-3 text-xs text-muted-foreground">
        Không parse được SMC analysis
      </div>
    );
  }
  const r = result as {
    symbol: string;
    timeframe: string;
    last: number;
    decimals: number;
    structure: Array<{
      type: "bos" | "choch";
      direction: "bull" | "bear";
      level: number;
    }>;
    fvg: Array<{
      direction: "bull" | "bear";
      top: number;
      bottom: number;
      mitigated: boolean;
    }>;
    orderBlocks: Array<{
      direction: "bull" | "bear";
      top: number;
      bottom: number;
      status: "active" | "breaker" | "invalidated";
    }>;
    liquidity?: Array<{
      side: "buy_side" | "sell_side";
      level: number;
      swept: boolean;
      members: number;
    }>;
    premiumDiscount?: {
      zone: "premium" | "discount" | "equilibrium";
      position: number;
      equilibrium: number;
      dealingRangeHigh: number;
      dealingRangeLow: number;
      levels: { ote618: number; ote705: number; fib50: number };
    } | null;
    mtf?: {
      htfTimeframe: string;
      htfBias: string;
      ltfBias: string;
      confluence: string;
    };
    nearestLevels: { support?: number; resistance?: number };
  };
  return (
    <div className="my-2">
      <SmcPanel {...r} />
    </div>
  );
}

function ForexCorrelationRender({
  result,
  status,
}: {
  result?: unknown;
  status?: { type: string };
}) {
  if (status?.type === "running" || result == null) {
    return <LoadingRow label="Đang tính correlation…" />;
  }
  if (
    typeof result === "object" &&
    result !== null &&
    "error" in result &&
    typeof (result as { error: unknown }).error === "string"
  ) {
    return <ErrorCard message={(result as { error: string }).error} />;
  }
  if (
    typeof result !== "object" ||
    result === null ||
    (result as { kind?: string }).kind !== "forex_correlation"
  ) {
    return (
      <div className="my-2 rounded-xl border border-border bg-muted/50 px-4 py-3 text-xs text-muted-foreground">
        Không parse được correlation
      </div>
    );
  }
  const r = result as {
    symbols: string[];
    matrix: Array<Array<number | null>>;
    pairs: Array<{
      a: string;
      b: string;
      pearson: number | null;
      samples: number;
    }>;
    timeframe: string;
    from?: string;
    to?: string;
  };
  return (
    <div className="my-2">
      <CorrelationPanel {...r} />
    </div>
  );
}

function ForexFullRender({
  result,
  status,
  args,
}: {
  result?: unknown;
  status?: { type: string };
  args?: { symbol?: string; timeframe?: string };
}) {
  if (status?.type === "running" || result == null) {
    const hint = [args?.symbol, args?.timeframe].filter(Boolean).join(" · ");
    return (
      <LoadingRow label={`Đang full ICT ${hint || "…"} (SMC+Session+Calendar)…`} />
    );
  }
  if (
    typeof result === "object" &&
    result !== null &&
    "error" in result &&
    typeof (result as { error: unknown }).error === "string"
  ) {
    return <ErrorCard message={(result as { error: string }).error} />;
  }
  if (
    typeof result !== "object" ||
    result === null ||
    (result as { kind?: string }).kind !== "forex_full"
  ) {
    return (
      <div className="my-2 rounded-xl border border-border bg-muted/50 px-4 py-3 text-xs text-muted-foreground">
        Không parse được forex_full
      </div>
    );
  }
  const r = result as {
    smc?: unknown;
    session?: unknown;
    calendar?: unknown;
    errors?: string[];
  };
  return (
    <div className="my-2 flex w-full max-w-(--thread-max-width) flex-col gap-2">
      {r.errors?.length ? (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          Partial: {r.errors.join(" · ")}
        </div>
      ) : null}
      <ForexSmcRender result={r.smc} status={{ type: "complete" }} />
      <ForexSessionRender result={r.session} status={{ type: "complete" }} />
      <EconomicCalendarRender result={r.calendar} status={{ type: "complete" }} />
    </div>
  );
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
  economic_calendar: {
    type: "backend",
    display: "standalone",
    render: EconomicCalendarRender,
  },
  forex_session: {
    type: "backend",
    display: "standalone",
    render: ForexSessionRender,
  },
  forex_smc: {
    type: "backend",
    display: "standalone",
    render: ForexSmcRender,
  },
  forex_full: {
    type: "backend",
    display: "standalone",
    render: ForexFullRender,
  },
  forex_correlation: {
    type: "backend",
    display: "standalone",
    render: ForexCorrelationRender,
  },
};
