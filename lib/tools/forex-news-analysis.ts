import { tool, zodSchema } from "ai";
import { z } from "zod";
import {
  buildWebAnalysisModelBrief,
  fetchWebAnalysis,
  type WebArticle,
  type SourceStatus,
} from "@/lib/forex/news-analysis-fetcher";

const CategorySchema = z.enum(["all", "technical", "fundamental"]);

const InputSchema = z.object({
  symbol: z
    .string()
    .optional()
    .describe(
      "Optional symbol to filter news/analysis e.g. XAUUSD, GOLD, EURUSD, GBPUSD, USDJPY",
    ),
  category: CategorySchema.optional().describe(
    "Category filter: all (default) | technical | fundamental",
  ),
  sources: z
    .array(z.string())
    .optional()
    .describe(
      "Optional list of source keys (e.g. kitco, dailyforex, dukascopy_technical, economies_gold, fxleaders, roboforex, tradingkey). Default all.",
    ),
  keyword: z
    .string()
    .optional()
    .describe("Optional keyword to search in headlines/snippets"),
  limit: z
    .number()
    .int()
    .min(1)
    .max(30)
    .optional()
    .describe("Max articles to return (default 15)"),
});

const ArticleSchema = z.object({
  title: z.string(),
  url: z.string(),
  source: z.string(),
  sourceKey: z.string(),
  category: z.enum(["technical", "fundamental"]),
  symbol: z.string(),
  snippet: z.string(),
  fetchedAt: z.string(),
});

const StatusSchema = z.object({
  sourceKey: z.string(),
  name: z.string(),
  status: z.enum(["success", "error"]),
  statusCode: z.number().optional(),
  error: z.string().optional(),
});

export const forexWebAnalysisTool = tool({
  description:
    "Fetches, aggregates, and summarizes external market news, technical forecasts, and fundamental commentary " +
    "from 13 major forex portals (Kitco, Dukascopy, DailyForex, Economies.com, FX Leaders, Crux Investor, RoboForex, TradingKey, Forex.com, Investing.com, LiteFinance, Markets.com). " +
    "Use when user asks for web technical analysis, market commentary, gold news, or expert consensus across forex portals.",
  inputSchema: zodSchema(InputSchema),
  outputSchema: zodSchema(
    z.union([
      z.object({
        kind: z.literal("forex_web_analysis"),
        fetchedAt: z.string(),
        totalArticles: z.number(),
        activeSourcesCount: z.number(),
        failedSourcesCount: z.number(),
        cached: z.boolean().optional(),
        articles: z.array(ArticleSchema),
        sourceStatuses: z.array(StatusSchema),
        modelBrief: z.string(),
        disclaimer: z.string(),
      }),
      z.object({ error: z.string() }),
    ]),
  ),
  execute: async ({ symbol, category, sources, keyword, limit }) => {
    const res = await fetchWebAnalysis({
      symbol,
      category,
      sources,
      keyword,
      limit,
    });

    if ("error" in res) return { error: res.error };

    const modelBrief = buildWebAnalysisModelBrief(
      res,
      symbol
        ? `Forex & Commodity Web Analysis for ${symbol.toUpperCase()}`
        : "Forex & Commodity Web News & Analysis Summary",
    );

    return {
      kind: "forex_web_analysis" as const,
      fetchedAt: res.fetchedAt,
      totalArticles: res.totalArticles,
      activeSourcesCount: res.activeSourcesCount,
      failedSourcesCount: res.failedSourcesCount,
      cached: res.cached,
      articles: res.articles as WebArticle[],
      sourceStatuses: res.sourceStatuses.map((s) => ({
        sourceKey: s.sourceKey,
        name: s.name,
        status: s.status,
        statusCode: s.statusCode,
        error: s.error,
      })),
      modelBrief,
      disclaimer:
        "Phân tích tổng hợp từ các website tin tức & phân tích Forex bên ngoài mang tính tham khảo giáo dục, không phải lời khuyên đầu tư.",
    };
  },
  toModelOutput: ({ output }) => {
    if (!output || typeof output !== "object") {
      return { type: "text", value: String(output) };
    }
    if ("error" in output) {
      return {
        type: "text",
        value: `Tool error: ${(output as { error: string }).error}`,
      };
    }
    const o = output as { modelBrief?: string; disclaimer?: string };
    return {
      type: "text",
      value: `${o.modelBrief ?? ""}. ${o.disclaimer ?? ""} Tổng hợp tin tức / nhận định từ các trang Forex uy tín.`,
    };
  },
});
