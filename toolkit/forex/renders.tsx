"use client";

import React, { memo } from "react";
import { CalendarPanel, type CalendarPanelProps } from "./panels/calendar-panel";
import { InterpretPanel } from "./panels/interpret-panel";
import { CorrelationPanel } from "@/components/desk/correlation-panel";
import { SessionPanel, type SessionPanelProps } from "./panels/session-panel";
import { SmcPanel, type SmcPanelProps } from "./panels/smc-panel";
import { LinkPreviewList } from "@/components/tool-ui/link-preview/link-preview";
import { analysisFrames, fullAnalysisBody, hasSession, type FullAnalysis } from "./panels/full-analysis";
import { cn } from "@/lib/utils";
import { ChartFromResult } from "./common";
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
  { symbol?: string; timeframe?: string; source?: string; snapshot?: { changePct?: number; bars?: number } },
  { symbol?: string; timeframe?: string; fromDate?: string }
>({
  title: ({ isVi, data, args }) => {
    const tfStr = data?.timeframe ?? args?.timeframe;
    const tfLabel = tfStr ? ` (${tfStr.toUpperCase()})` : "";
    const sym = data?.symbol?.toUpperCase() ?? args?.symbol?.toUpperCase() ?? "Forex";
    return `${isVi ? "Biểu đồ" : "Price chart"} · ${sym}${tfLabel}`;
  },
  badge: ({ data, isVi }) => {
    const change = data?.snapshot?.changePct;
    const bars = data?.snapshot?.bars;
    return [
      data?.source?.toUpperCase(),
      bars && `${bars} ${isVi ? "nến" : "bars"}`,
      change != null && `${change >= 0 ? "+" : ""}${change.toFixed(2)}%`,
    ].filter(Boolean).join(" · ");
  },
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
      ? `Điểm hợp lưu · ${sym}${tfLabel}`
      : `Confluence score · ${sym}${tfLabel}`;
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
    if (!data.signal || !["buy", "sell", "wait"].includes(data.signal) || !Number.isFinite(data.score) || data.score == null) return null;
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
  CalendarPanelProps,
  { scope?: string; currency?: string }
>({
  title: ({ isVi }) => (isVi ? "Lịch kinh tế" : "Economic Calendar"),
  badge: ({ isVi, data }) => {
    const count = data?.events?.length ?? 0;
    return isVi ? `${count} sự kiện` : `${count} ${count === 1 ? "event" : "events"}`;
  },
  loadingMessage: ({ isVi }) =>
    isVi ? "Đang tải lịch kinh tế…" : "Loading economic calendar…",
  render: ({ data }) => Array.isArray(data.events) ? <CalendarPanel {...data} variant="compact" /> : null,
});

export const ForexSessionRender = createToolRenderer<
  SessionPanelProps,
  { symbol?: string }
>({
  title: ({ isVi, data, args }) => {
    const sym = data?.symbol?.toUpperCase() ?? args?.symbol?.toUpperCase() ?? "";
    return `${isVi ? "Phiên giao dịch" : "Trading sessions"} · ${sym}`;
  },
  badge: ({ data }) => data && [...data.activeSessions, ...data.activeKillzones].join(" · "),
  loadingMessage: ({ isVi }) =>
    isVi ? "Đang phân tích phiên giao dịch…" : "Analyzing trading sessions…",
  render: ({ data }) => hasSession(data) ? <SessionPanel {...data} /> : null,
});

export const ForexSmcRender = createToolRenderer<
  SmcPanelProps,
  { symbol?: string; timeframe?: string }
>({
  title: ({ isVi, data, args }) => {
    const sym = data?.symbol?.toUpperCase() ?? args?.symbol?.toUpperCase() ?? "";
    const tfStr = data?.timeframe ?? args?.timeframe;
    const tfLabel = tfStr ? ` (${tfStr.toUpperCase()})` : "";
    return isVi
      ? `Cấu trúc SMC · ${sym}${tfLabel}`
      : `SMC structure · ${sym}${tfLabel}`;
  },
  badge: ({ data, isVi }) => {
    const zone = data?.premiumDiscount;
    const bias = data?.mtf?.ltfBias?.toLowerCase();
    const direction = isVi && bias ? ({ bullish: "Tăng", bearish: "Giảm", neutral: "Trung tính" }[bias] || bias) : bias;
    return [direction, zone && `${zone.zone} ${Math.round(zone.position * 100)}%`].filter(Boolean).join(" · ");
  },
  loadingMessage: ({ isVi }) =>
    isVi ? "Đang phân tích cấu trúc SMC…" : "Analyzing SMC market structure…",
  render: ({ data }) => Number.isFinite(data.last) ? <SmcPanel {...data} embedded className="px-1" /> : null,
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

export const ForexFullRender = createToolRenderer<
  FullAnalysis,
  { symbol?: string; timeframe?: string }
>({
  title: ({ isVi, data, args }) =>
    [isVi ? "ICT đa khung" : "Multi-timeframe ICT", data?.symbol || args?.symbol].filter(Boolean).join(" · "),
  badge: ({ data }) => data && [
    data.source?.toUpperCase(),
    ...analysisFrames(data).map(frame => frame.id),
  ].filter(Boolean).join(" · "),
  loadingMessage: ({ isVi }) => isVi ? "Đang phân tích các khung thời gian…" : "Analyzing timeframes…",
  render: ({ data, isVi }) => fullAnalysisBody(data, isVi),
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
  title: ({ isVi, args }) => [isVi ? "Tin thị trường" : "Market news", args?.symbol].filter(Boolean).join(" · "),
  badge: ({ isVi, data }) => {
    const total = data?.totalArticles ?? (Array.isArray(data?.articles) ? data.articles.length : 0);
    return isVi ? `${total} bài báo` : `${total} ${total === 1 ? "article" : "articles"}`;
  },
  loadingMessage: ({ isVi }) =>
    isVi ? "Đang tổng hợp tin tức…" : "Aggregating web news & analysis…",
  render: ({ data, isVi }) => {
    const articles = Array.isArray(data.articles) ? data.articles : [];
    if (!articles.length) {
      return <p className="text-xs text-muted-foreground">{isVi ? "Không có bài viết phù hợp." : "No matching articles."}</p>;
    }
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

    return <LinkPreviewList data={listData} embedded />;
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
                            isBull && "bg-bull/15 text-bull border border-bull/30",
                            isBear && "bg-bear/15 text-bear border border-bear/30",
                            !isBull && !isBear && "bg-muted text-muted-foreground",
                          )}
                        >
                          {s.bias}
                        </span>
                      </td>
                      <td className="p-2 font-bold text-info">{s.confluenceScore}%</td>
                      <td className="p-2 text-muted-foreground truncate max-w-[140px]">{s.keyZone}</td>
                      <td className="p-2 font-semibold text-foreground">{s.entryPrice.toFixed(5)}</td>
                      <td className="p-2 text-bear">{s.stopLoss.toFixed(5)}</td>
                      <td className="p-2 text-bull">{s.takeProfit.toFixed(5)}</td>
                      <td className="p-2 font-bold text-warn">{s.riskReward}</td>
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
