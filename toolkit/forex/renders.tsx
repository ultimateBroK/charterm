"use client";

import React from "react";
import { CalendarPanel } from "@/components/forex/calendar-panel";
import { CorrelationPanel } from "@/components/forex/correlation-panel";
import { SessionPanel } from "@/components/forex/session-panel";
import { SmcPanel } from "@/components/forex/smc-panel";
import { LinkPreviewList } from "@/components/tool-ui/link-preview/link-preview";
import { CollapsibleToolWrapper } from "@/components/tool-ui/shared/collapsible-tool-wrapper";
import { ChartFromResult, ErrorCard, LoadingRow } from "./common";

export function ForexAnalyzeRender({
  result,
  status,
  args,
}: {
  result?: unknown;
  status?: { type: string };
  args?: { symbol?: string; timeframe?: string; fromDate?: string };
}) {
  const isRunning = status?.type === "running" || result == null;
  const title = `Biểu đồ & Phân tích kỹ thuật ${args?.symbol?.toUpperCase() ?? "Forex"}`;

  if (isRunning) {
    return (
      <CollapsibleToolWrapper title={title} badge="Phân tích kỹ thuật" status="running">
        <LoadingRow label="Đang lấy dữ liệu nến & chỉ báo kỹ thuật…" />
      </CollapsibleToolWrapper>
    );
  }

  if (
    typeof result === "object" &&
    result !== null &&
    "error" in result &&
    typeof (result as { error: unknown }).error === "string"
  ) {
    return (
      <CollapsibleToolWrapper title={title} badge="Lỗi" status="error">
        <ErrorCard message={(result as { error: string }).error} />
      </CollapsibleToolWrapper>
    );
  }

  return (
    <CollapsibleToolWrapper title={title} badge="Phân tích kỹ thuật" status="complete">
      <ChartFromResult result={result} />
    </CollapsibleToolWrapper>
  );
}

export function ForexCompareRender({
  result,
  status,
}: {
  result?: unknown;
  status?: { type: string };
}) {
  const isRunning = status?.type === "running" || result == null;
  const title = "So sánh tương quan giá các cặp Forex";

  if (isRunning) {
    return (
      <CollapsibleToolWrapper title={title} badge="So sánh" status="running">
        <LoadingRow label="Đang so sánh các cặp forex…" />
      </CollapsibleToolWrapper>
    );
  }

  if (
    typeof result === "object" &&
    result !== null &&
    "error" in result &&
    typeof (result as { error: unknown }).error === "string"
  ) {
    return (
      <CollapsibleToolWrapper title={title} badge="Lỗi" status="error">
        <ErrorCard message={(result as { error: string }).error} />
      </CollapsibleToolWrapper>
    );
  }

  return (
    <CollapsibleToolWrapper title={title} badge="So sánh" status="complete">
      <ChartFromResult result={result} />
    </CollapsibleToolWrapper>
  );
}

export function EconomicCalendarRender({
  result,
  status,
}: {
  result?: unknown;
  status?: { type: string };
}) {
  const isRunning = status?.type === "running" || result == null;
  const title = "Lịch kinh tế (Forex Factory)";

  if (isRunning) {
    return (
      <CollapsibleToolWrapper title={title} badge="Lịch kinh tế" status="running">
        <LoadingRow label="Đang tải lịch kinh tế (Forex Factory)…" />
      </CollapsibleToolWrapper>
    );
  }

  if (
    typeof result === "object" &&
    result !== null &&
    "error" in result &&
    typeof (result as { error: unknown }).error === "string"
  ) {
    return (
      <CollapsibleToolWrapper title={title} badge="Lỗi" status="error">
        <ErrorCard message={(result as { error: string }).error} />
      </CollapsibleToolWrapper>
    );
  }

  if (
    typeof result !== "object" ||
    result === null ||
    (result as { kind?: string }).kind !== "economic_calendar"
  ) {
    return null;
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
    <CollapsibleToolWrapper
      title={title}
      badge={`${r.events?.length ?? 0} sự kiện`}
      status="complete"
    >
      <div className="my-1">
        <CalendarPanel
          variant="compact"
          events={r.events}
          from={r.from}
          to={r.to}
          highImpactCount={r.highImpactCount}
          cached={r.cached}
        />
      </div>
    </CollapsibleToolWrapper>
  );
}

export function ForexSessionRender({
  result,
  status,
  args,
}: {
  result?: unknown;
  status?: { type: string };
  args?: { symbol?: string };
}) {
  const isRunning = status?.type === "running" || result == null;
  const title = `Phân tích Phiên & Silver Bullet ${args?.symbol?.toUpperCase() ?? ""}`;

  if (isRunning) {
    return (
      <CollapsibleToolWrapper title={title} badge="Phiên giao dịch" status="running">
        <LoadingRow label="Đang phân tích phiên giao dịch…" />
      </CollapsibleToolWrapper>
    );
  }

  if (
    typeof result === "object" &&
    result !== null &&
    "error" in result &&
    typeof (result as { error: unknown }).error === "string"
  ) {
    return (
      <CollapsibleToolWrapper title={title} badge="Lỗi" status="error">
        <ErrorCard message={(result as { error: string }).error} />
      </CollapsibleToolWrapper>
    );
  }

  if (
    typeof result !== "object" ||
    result === null ||
    (result as { kind?: string }).kind !== "forex_session"
  ) {
    return null;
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
    <CollapsibleToolWrapper title={title} badge="Phiên giao dịch" status="complete">
      <div className="my-1">
        <SessionPanel {...r} />
      </div>
    </CollapsibleToolWrapper>
  );
}

export function ForexSmcRender({
  result,
  status,
  args,
}: {
  result?: unknown;
  status?: { type: string };
  args?: { symbol?: string; timeframe?: string };
}) {
  const isRunning = status?.type === "running" || result == null;
  const title = `Cấu trúc thị trường SMC ${args?.symbol?.toUpperCase() ?? ""}`;

  if (isRunning) {
    return (
      <CollapsibleToolWrapper title={title} badge="SMC" status="running">
        <LoadingRow label="Đang phân tích cấu trúc SMC…" />
      </CollapsibleToolWrapper>
    );
  }

  if (
    typeof result === "object" &&
    result !== null &&
    "error" in result &&
    typeof (result as { error: unknown }).error === "string"
  ) {
    return (
      <CollapsibleToolWrapper title={title} badge="Lỗi" status="error">
        <ErrorCard message={(result as { error: string }).error} />
      </CollapsibleToolWrapper>
    );
  }

  if (
    typeof result !== "object" ||
    result === null ||
    (result as { kind?: string }).kind !== "forex_smc"
  ) {
    return null;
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
    <CollapsibleToolWrapper title={title} badge="SMC" status="complete">
      <div className="my-1">
        <SmcPanel {...r} />
      </div>
    </CollapsibleToolWrapper>
  );
}

export function ForexCorrelationRender({
  result,
  status,
}: {
  result?: unknown;
  status?: { type: string };
}) {
  const isRunning = status?.type === "running" || result == null;
  const title = "Ma trận tương quan Pearson";

  if (isRunning) {
    return (
      <CollapsibleToolWrapper title={title} badge="Tương quan" status="running">
        <LoadingRow label="Đang tính ma trận tương quan…" />
      </CollapsibleToolWrapper>
    );
  }

  if (
    typeof result === "object" &&
    result !== null &&
    "error" in result &&
    typeof (result as { error: unknown }).error === "string"
  ) {
    return (
      <CollapsibleToolWrapper title={title} badge="Lỗi" status="error">
        <ErrorCard message={(result as { error: string }).error} />
      </CollapsibleToolWrapper>
    );
  }

  if (
    typeof result !== "object" ||
    result === null ||
    (result as { kind?: string }).kind !== "forex_correlation"
  ) {
    return null;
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
    <CollapsibleToolWrapper title={title} badge="Tương quan" status="complete">
      <div className="my-1">
        <CorrelationPanel {...r} />
      </div>
    </CollapsibleToolWrapper>
  );
}

export function ForexFullRender({
  result,
  status,
  args,
}: {
  result?: unknown;
  status?: { type: string };
  args?: { symbol?: string; timeframe?: string };
}) {
  const isRunning = status?.type === "running" || result == null;
  const title = `Phân tích tổng hợp ICT Full ${args?.symbol?.toUpperCase() ?? ""}`;

  if (isRunning) {
    return (
      <CollapsibleToolWrapper title={title} badge="Full ICT" status="running">
        <LoadingRow label="Đang tổng hợp phân tích ICT Full…" />
      </CollapsibleToolWrapper>
    );
  }

  if (
    typeof result === "object" &&
    result !== null &&
    "error" in result &&
    typeof (result as { error: unknown }).error === "string"
  ) {
    return (
      <CollapsibleToolWrapper title={title} badge="Lỗi" status="error">
        <ErrorCard message={(result as { error: string }).error} />
      </CollapsibleToolWrapper>
    );
  }

  if (
    typeof result !== "object" ||
    result === null ||
    (result as { kind?: string }).kind !== "forex_full"
  ) {
    return null;
  }

  const r = result as {
    smc?: unknown;
    session?: unknown;
    calendar?: unknown;
    errors?: string[];
  };

  return (
    <CollapsibleToolWrapper title={title} badge="Full ICT" status="complete">
      <div className="my-1 flex w-full max-w-(--thread-max-width) flex-col gap-2">
        {r.errors?.length ? (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            Partial: {r.errors.join(" · ")}
          </div>
        ) : null}
        <ForexSmcRender result={r.smc} status={{ type: "complete" }} />
        <ForexSessionRender result={r.session} status={{ type: "complete" }} />
        <EconomicCalendarRender result={r.calendar} status={{ type: "complete" }} />
      </div>
    </CollapsibleToolWrapper>
  );
}

export function ForexWebAnalysisRender({
  result,
  status,
}: {
  result?: unknown;
  status: { type: string };
}) {
  const isRunning = status.type === "running" || result == null;
  const title = "Tin tức & Phân tích Forex từ Web";

  if (isRunning) {
    return (
      <CollapsibleToolWrapper title={title} badge="Tin tức Web" status="running">
        <LoadingRow label="Đang cào & tổng hợp phân tích tin tức web..." />
      </CollapsibleToolWrapper>
    );
  }

  if (
    typeof result === "object" &&
    result !== null &&
    "error" in result &&
    typeof (result as { error: unknown }).error === "string"
  ) {
    return (
      <CollapsibleToolWrapper title={title} badge="Lỗi" status="error">
        <ErrorCard message={(result as { error: string }).error} />
      </CollapsibleToolWrapper>
    );
  }

  if (
    typeof result !== "object" ||
    result === null ||
    (result as { kind?: string }).kind !== "forex_web_analysis"
  ) {
    return null;
  }

  const r = result as {
    fetchedAt: string;
    totalArticles: number;
    articles: Array<{
      title: string;
      url: string;
      source: string;
      sourceKey: string;
      category: "technical" | "fundamental";
      symbol: string;
      snippet: string;
      fetchedAt?: string;
    }>;
  };

  const listData = {
    id: `link-preview-${Date.now()}`,
    title: "Tin tức & Phân tích Forex từ Web",
    totalCount: r.totalArticles,
    articles: r.articles.map((a, i) => ({
      id: `article-${i}-${a.sourceKey}`,
      href: a.url,
      title: a.title,
      description: a.snippet,
      siteName: a.source,
      symbol: a.symbol,
      category: a.category,
      publishedAt: a.fetchedAt,
    })),
  };

  return (
    <CollapsibleToolWrapper
      title={title}
      badge={`${r.totalArticles} bài báo`}
      status="complete"
    >
      <LinkPreviewList data={listData} />
    </CollapsibleToolWrapper>
  );
}
