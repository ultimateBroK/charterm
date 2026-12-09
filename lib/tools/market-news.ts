import { tool, zodSchema } from "ai";
import { z } from "zod";

import {
  buildWebAnalysisModelBrief,
  fetchWebAnalysis,
  type WebArticle,
} from "@/lib/forex/news-analysis-fetcher";

const MarketNewsInputSchema = z.object({
  partition: z
    .enum(["all", "analysis", "hot_news"])
    .optional()
    .describe("all (default 20 sources) | analysis (13 research portals) | hot_news (7 realtime feeds incl. Telegram)."),
  symbol: z
    .string()
    .optional()
    .describe("Filter by asset (e.g. XAUUSD, EURUSD, MACRO). Omit unless query targets a specific asset."),
  category: z.enum(["all", "technical", "fundamental"]).optional().describe("Default all."),
  sources: z.array(z.string()).optional().describe("Optional source keys e.g. telegram_vnwallstreet, kitco."),
  keyword: z.string().optional().describe("Search keyword/name e.g. Warsh, Powell, CPI, Fed."),
  maxAgeHours: z.number().positive().optional().describe("Max age in hours (default 48)."),
  limit: z.number().int().min(1).max(40).optional().describe("Max articles (default 25)."),
});

export type MarketNewsInput = z.infer<typeof MarketNewsInputSchema>;

export const marketNewsTool = tool({
  description:
    "Aggregate market news & macro/technical commentary across 20 portals: 'analysis' (Kitco, DailyForex, FX Leaders...) & 'hot_news' (Fastbull, Investing, Telegram @vnwallstreet/@tintucvnws). Use partition='hot_news' + keyword for breaking macro news.",
  inputSchema: (zodSchema as any)(MarketNewsInputSchema),
  execute: async ({
    partition,
    symbol,
    category,
    sources,
    keyword,
    maxAgeHours,
    limit,
  }: MarketNewsInput): Promise<Record<string, unknown>> => {
    const res = await fetchWebAnalysis({
      partition,
      symbol,
      category,
      sources,
      keyword,
      maxAgeHours,
      limit,
    });

    if ("error" in res) {
      return {
        kind: "forex_web_analysis" as const,
        fetchedAt: new Date().toISOString(),
        partitionFilter: partition || "all",
        totalArticles: 0,
        activeSourcesCount: 0,
        failedSourcesCount: 20,
        cached: false,
        articles: [],
        sourceStatuses: [],
        modelBrief: `[LỖI CÔNG CỤ TOOL_ERROR] Không thể thu thập bài phân tích web: ${res.error}. TUYỆT ĐỐI KHÔNG BỊA BÀI BÁO HOẶC TIÊU ĐỀ NGUỒN NGOÀI.`,
        disclaimer: "Gặp sự cố khi thu thập tin tức web Forex.",
      };
    }

    const modelBrief = buildWebAnalysisModelBrief(
      res,
      symbol
        ? `Forex & Commodity Web Analysis for ${symbol.toUpperCase()}`
        : "Forex & Commodity Web News & Analysis Summary",
    );

    return {
      kind: "forex_web_analysis" as const,
      fetchedAt: res.fetchedAt,
      partitionFilter: res.partitionFilter,
      totalArticles: res.totalArticles,
      activeSourcesCount: res.activeSourcesCount,
      failedSourcesCount: res.failedSourcesCount,
      cached: res.cached,
      articles: res.articles as WebArticle[],
      sourceStatuses: res.sourceStatuses.map((s) => ({
        sourceKey: s.sourceKey,
        name: s.name,
        partition: s.partition as "analysis" | "hot_news" | undefined,
        status: s.status,
        statusCode: s.statusCode,
        error: s.error,
      })),
      modelBrief,
      disclaimer: "Tổng hợp từ 20 nguồn tin tức & nhận định Forex mang tính tham khảo giáo dục.",
    };
  },
  toModelOutput: ({ output }) => {
    if (!output || typeof output !== "object") {
      return {
        type: "text",
        value: "[LỖI CÔNG CỤ TOOL_ERROR] Không có dữ liệu tin tức web. Không bịa bài báo.",
      };
    }
    if ("error" in output) {
      return {
        type: "text",
        value: `[LỖI CÔNG CỤ TOOL_ERROR] ${(output as { error: string }).error || "Unknown error"}. Không bịa bài báo.`,
      };
    }
    const o = output as { totalArticles?: number; modelBrief?: string; disclaimer?: string };
    if (o.totalArticles === 0) {
      return {
        type: "text",
        value: '[CẢNH BÁO NO_DATA] Không tìm thấy bài viết phù hợp trong 48h qua (totalArticles=0). Ghi rõ không tìm thấy.',
      };
    }
    return {
      type: "text",
      value: `${o.modelBrief ?? JSON.stringify(output)}. ${o.disclaimer ?? ""}`,
    };
  },
});
