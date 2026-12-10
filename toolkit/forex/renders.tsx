"use client";

import React, { memo } from "react";
import { CalendarPanel } from "./panels/calendar-panel";
import { InterpretPanel } from "./panels/interpret-panel";
import { CorrelationPanel } from "@/components/desk/correlation-panel";
import { SessionPanel } from "./panels/session-panel";
import { SmcPanel } from "./panels/smc-panel";
import { LinkPreviewList } from "@/components/tool-ui/link-preview/link-preview";
import { CollapsibleToolWrapper } from "@/components/tool-ui/shared/collapsible-tool-wrapper";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { ChartFromResult, ErrorCard, LoadingRow } from "./common";
import { createToolRenderer } from "@/components/tool-ui/shared/create-tool-renderer";

import { EvaluatePlanRender } from "./trading-tool-renders";

export const MarketAnalyzeRender = memo(function MarketAnalyzeRender(props: {
  result?: unknown;
  status?: { type: string };
  args?: { symbol?: string; timeframe?: string; fromDate?: string; position?: unknown };
}) {
  const res = props.result as { chart?: unknown; evaluatedPosition?: unknown } | undefined;
  if (res?.evaluatedPosition && !res?.chart) {
    return <EvaluatePlanRender {...(props as any)} />;
  }
  if (res?.evaluatedPosition && res?.chart) {
    return (
      <div className="space-y-2">
        <EvaluatePlanRender {...(props as any)} />
        <ForexAnalyzeRender {...(props as any)} />
      </div>
    );
  }
  return <ForexAnalyzeRender {...(props as any)} />;
});

export const ForexAnalyzeRender = createToolRenderer<
  { symbol?: string; timeframe?: string },
  { symbol?: string; timeframe?: string; fromDate?: string }
>({
  title: ({ isVi, data, args }) => {
    const tfStr = data?.timeframe ?? args?.timeframe;
    const tfLabel = tfStr ? ` (${tfStr.toUpperCase()})` : "";
    const sym = data?.symbol?.toUpperCase() ?? args?.symbol?.toUpperCase() ?? "Forex";
    return isVi
      ? `Biểu đồ & Phân tích kỹ thuật ${sym}${tfLabel}`
      : `Chart & Technical Analysis ${sym}${tfLabel}`;
  },
  badge: ({ isVi }) => (isVi ? "Phân tích kỹ thuật" : "Technical Analysis"),
  loadingMessage: ({ isVi }) =>
    isVi
      ? "Đang lấy dữ liệu nến & chỉ báo kỹ thuật…"
      : "Fetching candlestick & indicator data…",
  render: ({ data }) => <ChartFromResult result={data} />,
});

export const ForexCompareRender = createToolRenderer({
  title: ({ isVi }) =>
    isVi ? "So sánh tương quan giá các cặp Forex" : "Forex Price Correlation Comparison",
  badge: ({ isVi }) => (isVi ? "So sánh" : "Compare"),
  loadingMessage: ({ isVi }) =>
    isVi ? "Đang so sánh các cặp forex…" : "Comparing forex pairs…",
  render: ({ data }) => <ChartFromResult result={data} />,
});

export const ForexInterpretRender = createToolRenderer<
  {
    symbol?: string;
    timeframe?: string;
    last?: number;
    score?: number;
    signal?: "buy" | "sell" | "wait";
    confidence?: "low" | "medium" | "high";
    tierLabel?: string;
    regime?: "trending" | "ranging" | "mixed";
    familyAlignment?: {
      alignedBull: number;
      alignedBear: number;
      nets?: Record<string, number>;
    };
    factors?: Array<{
      id: string;
      side: "bull" | "bear" | "neutral";
      weight: number;
      family: string;
      detail: string;
    }>;
    poiRejections?: string[];
    available?: string[];
    missing?: string[];
    modelBrief?: string;
    disclaimer?: string;
  },
  { symbol?: string; timeframe?: string; lookbackDays?: number }
>({
  title: ({ isVi, data, args }) => {
    const sym = data?.symbol?.toUpperCase() ?? args?.symbol?.toUpperCase() ?? "Forex";
    const tf = data?.timeframe?.toUpperCase() ?? args?.timeframe?.toUpperCase();
    const tfLabel = tf ? ` (${tf})` : "";
    return isVi
      ? `Đánh giá Đa lớp & Confluence ${sym}${tfLabel}`
      : `Multi-layer Confluence & Scorecard ${sym}${tfLabel}`;
  },
  badge: ({ isVi, data }) => {
    if (!data?.signal) return isVi ? "Confluence" : "Confluence";
    const sig = data.signal.toUpperCase();
    return data.score != null ? `${sig} · ${data.score}/100` : sig;
  },
  loadingMessage: ({ isVi }) =>
    isVi
      ? "Đang đánh giá hợp lưu đa lớp (Scorecard, SMC, Regime)…"
      : "Evaluating multi-layer confluence (Scorecard, SMC, Regime)…",
  render: ({ data }) => {
    if (!data.signal || data.score == null) return null;
    return (
      <InterpretPanel
        symbol={data.symbol || "FOREX"}
        timeframe={data.timeframe || "M15"}
        last={data.last ?? 0}
        score={data.score}
        signal={data.signal}
        confidence={data.confidence || "medium"}
        tierLabel={data.tierLabel || "Confluence"}
        regime={data.regime || "mixed"}
        familyAlignment={data.familyAlignment}
        factors={data.factors}
        poiRejections={data.poiRejections}
        available={data.available}
        missing={data.missing}
        modelBrief={data.modelBrief}
        disclaimer={data.disclaimer}
      />
    );
  },
});

export const EconomicCalendarRender = createToolRenderer<
  {
    kind?: string;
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
  },
  { scope?: string; currency?: string }
>({
  title: ({ isVi }) => (isVi ? "Lịch kinh tế" : "Economic Calendar"),
  badge: ({ isVi, data }) => {
    const count = data?.events?.length ?? 0;
    return isVi ? `${count} sự kiện` : `${count} events`;
  },
  loadingMessage: ({ isVi }) =>
    isVi ? "Đang tải lịch kinh tế…" : "Loading economic calendar…",
  render: ({ data }) => (
    <div className="my-1">
      <CalendarPanel
        variant="compact"
        events={data.events}
        from={data.from}
        to={data.to}
        highImpactCount={data.highImpactCount}
        cached={data.cached}
      />
    </div>
  ),
});

export const ForexSessionRender = createToolRenderer<
  {
    kind?: string;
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
  },
  { symbol?: string }
>({
  title: ({ isVi, data, args }) => {
    const sym = data?.symbol?.toUpperCase() ?? args?.symbol?.toUpperCase() ?? "";
    return isVi
      ? `Phân tích Phiên & Silver Bullet ${sym}`
      : `Trading Sessions & Silver Bullet ${sym}`;
  },
  badge: ({ isVi }) => (isVi ? "Phiên giao dịch" : "Sessions"),
  loadingMessage: ({ isVi }) =>
    isVi ? "Đang phân tích phiên giao dịch…" : "Analyzing trading sessions…",
  render: ({ data }) => (
    <div className="my-1">
      <SessionPanel {...data} />
    </div>
  ),
});

export const ForexSmcRender = createToolRenderer<
  {
    kind?: string;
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
  },
  { symbol?: string; timeframe?: string }
>({
  title: ({ isVi, data, args }) => {
    const sym = data?.symbol?.toUpperCase() ?? args?.symbol?.toUpperCase() ?? "";
    const tfStr = data?.timeframe ?? args?.timeframe;
    const tfLabel = tfStr ? ` (${tfStr.toUpperCase()})` : "";
    return isVi
      ? `Cấu trúc thị trường SMC ${sym}${tfLabel}`
      : `SMC Market Structure ${sym}${tfLabel}`;
  },
  badge: ({ isVi }) => "SMC",
  loadingMessage: ({ isVi }) =>
    isVi ? "Đang phân tích cấu trúc SMC…" : "Analyzing SMC market structure…",
  render: ({ data }) => (
    <div className="my-1">
      <SmcPanel {...data} />
    </div>
  ),
});

export const ForexCorrelationRender = createToolRenderer<
  {
    kind?: string;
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
  },
  { symbols?: string[]; timeframe?: string }
>({
  title: ({ isVi }) => (isVi ? "Ma trận tương quan Pearson" : "Pearson Correlation Matrix"),
  badge: ({ isVi }) => (isVi ? "Tương quan" : "Correlation"),
  loadingMessage: ({ isVi }) =>
    isVi ? "Đang tính ma trận tương quan…" : "Calculating correlation matrix…",
  render: ({ data }) => (
    <div className="my-1">
      <CorrelationPanel {...data} />
    </div>
  ),
});

export const ForexFullRender = memo(function ForexFullRender({
  result,
  status,
  args,
}: {
  result?: unknown;
  status?: { type: string };
  args?: { symbol?: string; timeframe?: string };
}) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const isRunning = status?.type === "running" || result == null;
  const [activeTab, setActiveTab] = React.useState<"m15" | "h4" | "h1" | "m30" | "m5" | "session" | "all">("m15");
  const title = isVi
    ? `Phân tích tổng hợp ICT Full ${args?.symbol?.toUpperCase() ?? ""}`
    : `Full ICT Multi-TF Analysis ${args?.symbol?.toUpperCase() ?? ""}`;

  if (isRunning) {
    return (
      <CollapsibleToolWrapper title={title} badge="Full ICT" status="running">
        <LoadingRow label={isVi ? "Đang quét dữ liệu đa khung thời gian & lịch kinh tế…" : "Scanning multi-timeframe SMC & economic calendar…"} />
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
    smcH4?: unknown;
    taH4?: unknown;
    smcH1?: unknown;
    taH1?: unknown;
    smcM30?: unknown;
    taM30?: unknown;
    smc?: unknown;
    taM15?: unknown;
    smcM5?: unknown;
    taM5?: unknown;
    session?: unknown;
    calendar?: unknown;
    errors?: string[];
  };

  const tabs: Array<{ id: "m15" | "h4" | "h1" | "m30" | "m5" | "session" | "all"; label: string }> = [
    { id: "m15", label: "M15 (Chính)" },
    { id: "h4", label: "H4 (HTF)" },
    { id: "h1", label: "H1 (HTF)" },
    { id: "m30", label: "M30" },
    { id: "m5", label: "M5 (LTF)" },
    { id: "session", label: isVi ? "Phiên & Tin" : "Session & News" },
    { id: "all", label: isVi ? "Tất cả" : "All" },
  ];

  return (
    <CollapsibleToolWrapper title={title} badge="Full ICT" status="complete">
      <div className="my-1 flex w-full max-w-(--thread-max-width) flex-col gap-2">
        {r.errors?.length ? (
          <div className="rounded-xl border border-warn/30 bg-warn/10 px-3 py-2 text-xs text-warn">
            Partial: {r.errors.join(" · ")}
          </div>
        ) : null}

        {/* Timeframe Tabs Selector */}
        <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-border/40 bg-muted/40 p-1 select-none">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium transition-all",
                  isActive
                    ? "bg-card text-foreground font-semibold shadow-2xs border border-border/60"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/60",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* H4 Panels */}
        {(activeTab === "h4" || activeTab === "all") && (
          <div className="flex flex-col gap-2">
            {r.smcH4 ? <ForexSmcRender result={r.smcH4} status={{ type: "complete" }} /> : null}
            {r.taH4 ? (
              <ForexAnalyzeRender
                result={r.taH4}
                status={{ type: "complete" }}
                args={{
                  symbol: typeof (r.taH4 as { symbol?: unknown })?.symbol === "string"
                    ? (r.taH4 as { symbol: string }).symbol
                    : args?.symbol,
                  timeframe: "h4",
                }}
              />
            ) : null}
          </div>
        )}

        {/* H1 Panels */}
        {(activeTab === "h1" || activeTab === "all") && (
          <div className="flex flex-col gap-2">
            {r.smcH1 ? <ForexSmcRender result={r.smcH1} status={{ type: "complete" }} /> : null}
            {r.taH1 ? (
              <ForexAnalyzeRender
                result={r.taH1}
                status={{ type: "complete" }}
                args={{
                  symbol: typeof (r.taH1 as { symbol?: unknown })?.symbol === "string"
                    ? (r.taH1 as { symbol: string }).symbol
                    : args?.symbol,
                  timeframe: "h1",
                }}
              />
            ) : null}
          </div>
        )}

        {/* M30 Panels */}
        {(activeTab === "m30" || activeTab === "all") && (
          <div className="flex flex-col gap-2">
            {r.smcM30 ? <ForexSmcRender result={r.smcM30} status={{ type: "complete" }} /> : null}
            {r.taM30 ? (
              <ForexAnalyzeRender
                result={r.taM30}
                status={{ type: "complete" }}
                args={{
                  symbol: typeof (r.taM30 as { symbol?: unknown })?.symbol === "string"
                    ? (r.taM30 as { symbol: string }).symbol
                    : args?.symbol,
                  timeframe: "m30",
                }}
              />
            ) : null}
          </div>
        )}

        {/* M15 Panels */}
        {(activeTab === "m15" || activeTab === "all") && (
          <div className="flex flex-col gap-2">
            <ForexSmcRender result={r.smc} status={{ type: "complete" }} />
            {r.taM15 ? (
              <ForexAnalyzeRender
                result={r.taM15}
                status={{ type: "complete" }}
                args={{
                  symbol: typeof (r.taM15 as { symbol?: unknown })?.symbol === "string"
                    ? (r.taM15 as { symbol: string }).symbol
                    : args?.symbol,
                  timeframe: "m15",
                }}
              />
            ) : null}
          </div>
        )}

        {/* M5 Panels */}
        {(activeTab === "m5" || activeTab === "all") && (
          <div className="flex flex-col gap-2">
            {r.smcM5 ? <ForexSmcRender result={r.smcM5} status={{ type: "complete" }} /> : null}
            {r.taM5 ? (
              <ForexAnalyzeRender
                result={r.taM5}
                status={{ type: "complete" }}
                args={{
                  symbol: typeof (r.taM5 as { symbol?: unknown })?.symbol === "string"
                    ? (r.taM5 as { symbol: string }).symbol
                    : args?.symbol,
                  timeframe: "m5",
                }}
              />
            ) : null}
          </div>
        )}

        {/* Session & Calendar Panels */}
        {(activeTab === "session" || activeTab === "all") && (
          <div className="flex flex-col gap-2">
            <ForexSessionRender result={r.session} status={{ type: "complete" }} />
            <EconomicCalendarRender result={r.calendar} status={{ type: "complete" }} />
          </div>
        )}
      </div>
    </CollapsibleToolWrapper>
  );
});

export const ForexWebAnalysisRender = createToolRenderer<
  {
    kind?: string;
    fetchedAt?: string;
    totalArticles?: number;
    articles?: Array<{
      title?: string;
      url?: string;
      source?: string;
      sourceKey?: string;
      category?: "technical" | "fundamental";
      symbol?: string;
      snippet?: string;
      fetchedAt?: string;
    }>;
  },
  { query?: string; symbol?: string }
>({
  title: ({ isVi }) => (isVi ? "Tin tức & Phân tích Forex từ Web" : "Forex Web News & Analysis"),
  badge: ({ isVi, data }) => {
    const total = data?.totalArticles ?? (Array.isArray(data?.articles) ? data.articles.length : 0);
    return isVi ? `${total} bài báo` : `${total} articles`;
  },
  loadingMessage: ({ isVi }) =>
    isVi ? "Đang cào & tổng hợp phân tích tin tức web…" : "Aggregating web news & analysis…",
  render: ({ data, isVi }) => {
    const articles = Array.isArray(data.articles) ? data.articles : [];
    const totalCount = data.totalArticles ?? articles.length;

    const listData = {
      id: `link-preview-${articles.length}`,
      title: isVi ? "Tin tức & Phân tích Forex từ Web" : "Forex Web News & Analysis",
      totalCount,
      articles: articles.map((a, i) => ({
        id: `article-${i}-${a.sourceKey || "src"}`,
        href: a.url || "#",
        title: a.title || (isVi ? "Bài viết tin tức" : "News Article"),
        description: a.snippet || "",
        siteName: a.source || (isVi ? "Nguồn ngoài" : "External Source"),
        symbol: a.symbol || "FOREX",
        category: a.category || "fundamental",
        publishedAt: a.fetchedAt,
      })),
    };

    return <LinkPreviewList data={listData} />;
  },
});

export const BatchScanWorkflowRender = createToolRenderer<
  {
    kind?: string;
    scannedCount?: number;
    qualifiedCount?: number;
    durationMs?: number;
    topSetups?: Array<{
      symbol: string;
      timeframe: string;
      bias: "BULLISH" | "BEARISH" | "NEUTRAL";
      confluenceScore: number;
      keyZone: string;
      entryPrice: number;
      stopLoss: number;
      takeProfit: number;
      riskReward: string;
      activeKillzone: string | null;
      notes: string;
    }>;
    discarded?: Array<{
      symbol: string;
      timeframe: string;
      confluenceScore: number;
      reason: string;
    }>;
  },
  { targets?: Array<{ symbol: string; timeframe?: string }>; minConfluence?: number }
>({
  title: ({ isVi, data, args }) => {
    const count = data?.scannedCount ?? args?.targets?.length ?? 0;
    const qualified = data?.qualifiedCount ?? data?.topSetups?.length ?? 0;
    return isVi
      ? `Quét thị trường hàng loạt PTC (${qualified}/${count} setup đạt chuẩn)`
      : `PTC Batch Market Scan (${qualified}/${count} qualified setups)`;
  },
  badge: ({ data }) => (data?.durationMs ? `⚡ PTC ${data.durationMs}ms` : "⚡ PTC Batch"),
  loadingMessage: ({ isVi }) =>
    isVi
      ? "Đang quét song song SMC & Killzone trên nhiều cặp tiền…"
      : "Executing parallel SMC & Killzone scans across pairs…",
  render: ({ data, isVi }) => {
    const setups = Array.isArray(data.topSetups) ? data.topSetups : [];
    const discarded = Array.isArray(data.discarded) ? data.discarded : [];

    return (
      <div className="space-y-3 font-mono text-xs">
        {setups.length > 0 ? (
          <div className="overflow-x-auto rounded-xl border border-border/40 bg-card/60 p-2 shadow-sm">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border/40 text-[10px] uppercase text-muted-foreground">
                  <th className="p-2">{isVi ? "Cặp" : "Pair"}</th>
                  <th className="p-2">TF</th>
                  <th className="p-2">{isVi ? "Hướng" : "Bias"}</th>
                  <th className="p-2">{isVi ? "Hội Tụ" : "Confluence"}</th>
                  <th className="p-2">{isVi ? "Vùng Đón" : "Key POI"}</th>
                  <th className="p-2">Entry</th>
                  <th className="p-2">SL</th>
                  <th className="p-2">TP</th>
                  <th className="p-2">R:R</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/25">
                {setups.map((s, idx) => {
                  const isBull = s.bias === "BULLISH";
                  const isBear = s.bias === "BEARISH";
                  return (
                    <tr key={`${s.symbol}-${idx}`} className="hover:bg-muted/20 transition-colors">
                      <td className="p-2 font-bold text-foreground">{s.symbol}</td>
                      <td className="p-2 text-muted-foreground">{s.timeframe.toUpperCase()}</td>
                      <td className="p-2">
                        <span
                          className={cn(
                            "px-1.5 py-0.5 rounded text-[10px] font-bold uppercase",
                            isBull && "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30",
                            isBear && "bg-rose-500/15 text-rose-400 border border-rose-500/30",
                            !isBull && !isBear && "bg-muted text-muted-foreground",
                          )}
                        >
                          {s.bias}
                        </span>
                      </td>
                      <td className="p-2 font-bold text-cyan-400">{s.confluenceScore}%</td>
                      <td className="p-2 text-muted-foreground truncate max-w-[140px]">{s.keyZone}</td>
                      <td className="p-2 font-semibold text-foreground">{s.entryPrice.toFixed(5)}</td>
                      <td className="p-2 text-rose-400">{s.stopLoss.toFixed(5)}</td>
                      <td className="p-2 text-emerald-400">{s.takeProfit.toFixed(5)}</td>
                      <td className="p-2 font-bold text-amber-300">{s.riskReward}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rounded-xl border border-border/40 bg-muted/20 p-4 text-center text-muted-foreground">
            {isVi
              ? "Không có cặp tiền nào vượt qua bộ lọc hội tụ trong phiên hiện tại."
              : "No currency pairs satisfied the minimum confluence threshold."}
          </div>
        )}

        {discarded.length > 0 && (
          <div className="rounded-xl border border-border/30 bg-muted/10 p-2.5 space-y-1 text-[11px] text-muted-foreground">
            <div className="font-semibold text-foreground text-[10px] uppercase">
              {isVi ? "Các cặp bị loại bỏ:" : "Filtered Out:"}
            </div>
            {discarded.map((d, i) => (
              <div key={i} className="flex items-center justify-between">
                <span>
                  <strong className="text-foreground">{d.symbol}</strong> ({d.timeframe.toUpperCase()}): {d.reason}
                </span>
                <span className="text-[10px] font-mono">{d.confluenceScore}%</span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  },
});

export const MarketSmcRender = memo(function MarketSmcRender(props: {
  result?: unknown;
  status?: { type: string };
  args?: { symbol?: string; timeframe?: string; mode?: "structure" | "full" | "score"; lookbackDays?: number };
}) {
  const res = props.result as { kind?: string } | undefined;
  const mode = props.args?.mode;

  if (res?.kind === "forex_full" || (!res?.kind && mode === "full")) {
    return <ForexFullRender {...(props as any)} />;
  }
  if (res?.kind === "forex_interpret" || (!res?.kind && mode === "score")) {
    return <ForexInterpretRender {...(props as any)} />;
  }
  return <ForexSmcRender {...(props as any)} />;
});

export const MarketCompareRender = memo(function MarketCompareRender(props: {
  result?: unknown;
  status?: { type: string };
  args?: { symbols?: string[]; timeframe?: string; mode?: "performance" | "correlation" | "both" };
}) {
  const res = props.result as { chart?: unknown; matrix?: unknown } | undefined;
  const hasChart = Boolean(res?.chart);
  const hasMatrix = Boolean(res?.matrix);

  if (hasChart && hasMatrix) {
    return (
      <div className="space-y-2">
        <ForexCompareRender {...(props as any)} />
        <ForexCorrelationRender {...(props as any)} />
      </div>
    );
  }
  if (hasMatrix || (!res && props.args?.mode === "correlation")) {
    return <ForexCorrelationRender {...(props as any)} />;
  }
  return <ForexCompareRender {...(props as any)} />;
});

export const MarketPlaybookRender = createToolRenderer<
  {
    symbol?: string;
    timeframe?: string;
    htfTimeframe?: string;
    mode?: "evaluate" | "backtest" | "signals" | "orb";
    currentPrice?: number;
    decimals?: number;
    topVerdict?: {
      stance?: string;
      grade?: string;
      totalScore?: number;
      maxScore?: number;
      executable?: boolean;
      verdictTitleVi?: string;
      verdictSummaryVi?: string;
    };
    setups?: {
      primarySetupNameVi?: string;
      executionModel?: string;
      executionStatus?: string;
      executionModels?: Array<{
        model: string;
        nameVi: string;
        entryPrice: number;
        stopLoss: number;
        takeProfit1: number;
        rrRatio: number;
        recommended: boolean;
      }>;
    };
    sizing?: {
      entryPrice?: number;
      stopLoss?: number;
      takeProfit1?: number;
      takeProfit2?: number;
      rrRatio?: number;
      recommendedLotSize?: number;
      breakevenWinRatePct?: number;
    };
    audit?: {
      totalTrades?: number;
      winRatePct?: number;
      expectancyR?: number;
      profitFactor?: number;
      maxDrawdownPct?: number;
      sqn?: number;
      sqnGrade?: string;
      wilsonCi?: { lowerPct?: number; upperPct?: number };
      setupBreakdown?: Array<{
        setup: string;
        nameVi: string;
        tradesCount: number;
        winRate: number;
        expectancyR: number;
        profitFactor: number;
      }>;
    };
    stats?: {
      totalSignals?: number;
      totalTrades?: number;
      closedTradesCount?: number;
      winRatePct?: number;
      totalPnlR?: number;
      profitFactor?: number;
    };
    signals?: Array<{
      id: string;
      stance: string;
      setupNameVi: string;
      status: string;
      entryPrice: number;
      stopLoss: number;
      takeProfit1: number;
      rrRatio: number;
      scoreTotal: number;
      realizedRr?: number | null;
    }>;
    liveState?: {
      phase?: string;
      nyDate?: string;
      latestPrice?: number | null;
      orHigh?: number | null;
      orLow?: number | null;
    };
    openSignal?: {
      stance: string;
      status: string;
      entryPrice: number;
      stopLoss: number;
      takeProfit: number;
      rrRatio: number;
    } | null;
    latestSignal?: {
      stance: string;
      status: string;
      entryPrice: number;
      stopLoss: number;
      takeProfit: number;
      rrRatio: number;
    } | null;
  },
  { symbol?: string; timeframe?: string; mode?: "evaluate" | "backtest" | "signals" | "orb" }
>({
  title: ({ isVi, data, args }) => {
    const sym = data?.symbol?.toUpperCase() ?? args?.symbol?.toUpperCase() ?? "Symbol";
    const mode = data?.mode ?? args?.mode ?? "evaluate";
    if (mode === "backtest") {
      return isVi ? `Kiểm định Định lượng Playbook · ${sym}` : `Playbook Quant Backtest · ${sym}`;
    }
    if (mode === "signals") {
      return isVi ? `Tín hiệu Playbook SQLite · ${sym}` : `Tracked Playbook Signals · ${sym}`;
    }
    if (mode === "orb") {
      return isVi ? `ORB + FVG Telemetry · ${sym}` : `ORB + FVG Telemetry · ${sym}`;
    }
    return isVi ? `Playbook 2026 Price Action · ${sym}` : `Playbook 2026 Price Action · ${sym}`;
  },
  badge: ({ data, args }) => {
    const mode = data?.mode ?? args?.mode ?? "evaluate";
    if (mode === "evaluate" && data?.topVerdict?.grade) {
      return `${data.topVerdict.grade} (${data.topVerdict.totalScore ?? 0}/${data.topVerdict.maxScore ?? 9})`;
    }
    if (mode === "backtest" && data?.audit?.winRatePct != null) {
      return `WR ${data.audit.winRatePct}% · PF ${data.audit.profitFactor ?? 0}`;
    }
    if (mode === "orb" && data?.liveState?.phase) {
      return data.liveState.phase.toUpperCase();
    }
    return mode.toUpperCase();
  },
  loadingMessage: ({ isVi }) =>
    isVi
      ? "Đang chạy Pure Price Action Playbook 2026 Engine…"
      : "Running Pure Price Action Playbook 2026 Engine…",
  render: ({ data, isVi }) => {
    const mode = data.mode ?? "evaluate";
    const d = data.decimals ?? 2;

    if (mode === "backtest" && data.audit) {
      const a = data.audit;
      const setups = (a.setupBreakdown ?? []).filter((s) => s.tradesCount > 0);
      return (
        <div className="space-y-2.5 font-mono text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="rounded-lg border border-border/40 bg-card/60 p-2">
              <div className="text-[10px] text-muted-foreground">{isVi ? "Số lệnh" : "Trades"}</div>
              <div className="font-bold text-foreground">{a.totalTrades ?? 0}</div>
            </div>
            <div className="rounded-lg border border-border/40 bg-card/60 p-2">
              <div className="text-[10px] text-muted-foreground">Win Rate (95% CI)</div>
              <div className="font-bold text-emerald-400">
                {a.winRatePct ?? 0}%{" "}
                {a.wilsonCi ? (
                  <span className="text-[10px] text-muted-foreground">
                    ({a.wilsonCi.lowerPct}–{a.wilsonCi.upperPct}%)
                  </span>
                ) : null}
              </div>
            </div>
            <div className="rounded-lg border border-border/40 bg-card/60 p-2">
              <div className="text-[10px] text-muted-foreground">Expectancy / PF</div>
              <div className="font-bold text-cyan-400">
                {a.expectancyR ?? 0}R · PF {a.profitFactor ?? 0}
              </div>
            </div>
            <div className="rounded-lg border border-border/40 bg-card/60 p-2">
              <div className="text-[10px] text-muted-foreground">SQN / Max DD</div>
              <div className="font-bold text-amber-300">
                {a.sqn ?? 0} ({a.sqnGrade ?? "—"}) · -{a.maxDrawdownPct ?? 0}%
              </div>
            </div>
          </div>

          {setups.length > 0 && (
            <div className="overflow-x-auto rounded-lg border border-border/40 bg-card/40 p-2">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border/40 text-[10px] uppercase text-muted-foreground">
                    <th className="p-1.5">Setup</th>
                    <th className="p-1.5">{isVi ? "Lệnh" : "Trades"}</th>
                    <th className="p-1.5">WR</th>
                    <th className="p-1.5">Exp(R)</th>
                    <th className="p-1.5">PF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/25">
                  {setups.map((s) => (
                    <tr key={s.setup}>
                      <td className="p-1.5 text-foreground">{s.nameVi || s.setup}</td>
                      <td className="p-1.5">{s.tradesCount}</td>
                      <td className="p-1.5">{s.winRate}%</td>
                      <td className={cn("p-1.5 font-semibold", s.expectancyR >= 0 ? "text-emerald-400" : "text-rose-400")}>
                        {s.expectancyR}R
                      </td>
                      <td className="p-1.5">{s.profitFactor}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      );
    }

    if (mode === "signals") {
      const sigs = data.signals ?? [];
      return (
        <div className="space-y-2 font-mono text-xs">
          {data.stats && (
            <div className="flex flex-wrap gap-3 rounded-lg border border-border/40 bg-card/60 px-3 py-2 text-[11px]">
              <span>Total: <strong>{data.stats.totalSignals ?? 0}</strong></span>
              <span>Closed: <strong>{data.stats.closedTradesCount ?? 0}</strong></span>
              <span>WR: <strong className="text-emerald-400">{data.stats.winRatePct ?? 0}%</strong></span>
              <span>Net R: <strong className="text-cyan-400">{data.stats.totalPnlR ?? 0}R</strong></span>
            </div>
          )}
          {sigs.length > 0 ? (
            <div className="overflow-x-auto rounded-lg border border-border/40 bg-card/40 p-2">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border/40 text-[10px] uppercase text-muted-foreground">
                    <th className="p-1.5">Status</th>
                    <th className="p-1.5">Setup</th>
                    <th className="p-1.5">Entry</th>
                    <th className="p-1.5">SL</th>
                    <th className="p-1.5">TP1</th>
                    <th className="p-1.5">Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/25">
                  {sigs.slice(0, 8).map((s) => (
                    <tr key={s.id}>
                      <td className="p-1.5 font-bold">{s.status}</td>
                      <td className="p-1.5">{s.stance.toUpperCase()} · {s.setupNameVi}</td>
                      <td className="p-1.5">{s.entryPrice.toFixed(d)}</td>
                      <td className="p-1.5 text-rose-400">{s.stopLoss.toFixed(d)}</td>
                      <td className="p-1.5 text-emerald-400">{s.takeProfit1.toFixed(d)}</td>
                      <td className="p-1.5">{s.scoreTotal}/9</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="rounded-lg border border-border/30 bg-muted/10 p-3 text-muted-foreground">
              {isVi ? "Chưa có tín hiệu Playbook được ghi nhận cho cặp này." : "No tracked Playbook signals for this pair yet."}
            </div>
          )}
        </div>
      );
    }

    if (mode === "orb" && data.liveState) {
      const sig = data.openSignal ?? data.latestSignal;
      return (
        <div className="space-y-2 font-mono text-xs">
          <div className="flex flex-wrap gap-3 rounded-lg border border-border/40 bg-card/60 px-3 py-2">
            <span>Phase: <strong className="text-cyan-400">{data.liveState.phase}</strong></span>
            <span>OR High: <strong>{data.liveState.orHigh ?? "—"}</strong></span>
            <span>OR Low: <strong>{data.liveState.orLow ?? "—"}</strong></span>
            {data.stats && (
              <span>WR: <strong className="text-emerald-400">{data.stats.winRatePct ?? 0}%</strong> ({data.stats.totalTrades ?? 0} trades)</span>
            )}
          </div>
          {sig && (
            <div className="rounded-lg border border-border/40 bg-card/40 px-3 py-2 text-[11px]">
              {sig.status} · <strong>{sig.stance?.toUpperCase()}</strong> · Entry {sig.entryPrice} · SL {sig.stopLoss} · TP {sig.takeProfit} (1:{sig.rrRatio})
            </div>
          )}
        </div>
      );
    }

    // mode === "evaluate"
    const tv = data.topVerdict;
    const models = data.setups?.executionModels ?? [];
    return (
      <div className="space-y-2.5 font-mono text-xs">
        {tv && (
          <div className="rounded-lg border border-border/40 bg-card/60 p-2.5 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-foreground">
                {tv.stance?.toUpperCase()} · {data.setups?.primarySetupNameVi || "Price Action"}
              </span>
              <span
                className={cn(
                  "px-1.5 py-0.5 rounded text-[10px] font-bold border",
                  tv.executable
                    ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                    : "bg-amber-500/15 text-amber-300 border-amber-500/30",
                )}
              >
                {tv.grade} · {tv.totalScore}/{tv.maxScore}
              </span>
            </div>
            {tv.verdictSummaryVi && (
              <div className="text-[11px] text-muted-foreground">{tv.verdictSummaryVi}</div>
            )}
          </div>
        )}

        {models.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-border/40 bg-card/40 p-2">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border/40 text-[10px] uppercase text-muted-foreground">
                  <th className="p-1.5">{isVi ? "Mô hình" : "Model"}</th>
                  <th className="p-1.5">Entry</th>
                  <th className="p-1.5">SL</th>
                  <th className="p-1.5">TP1</th>
                  <th className="p-1.5">R:R</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/25">
                {models.map((m) => (
                  <tr key={m.model}>
                    <td className="p-1.5 font-semibold text-foreground">
                      {m.nameVi} {m.recommended ? "★" : ""}
                    </td>
                    <td className="p-1.5">{m.entryPrice.toFixed(d)}</td>
                    <td className="p-1.5 text-rose-400">{m.stopLoss.toFixed(d)}</td>
                    <td className="p-1.5 text-emerald-400">{m.takeProfit1.toFixed(d)}</td>
                    <td className="p-1.5 text-amber-300">1:{m.rrRatio.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  },
});
