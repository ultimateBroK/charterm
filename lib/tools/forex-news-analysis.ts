import { tool, zodSchema } from "ai";
import { z } from "zod";
import {
  buildWebAnalysisModelBrief,
  fetchWebAnalysis,
  type WebArticle,
  type SourceStatus,
} from "@/lib/forex/news-analysis-fetcher";

const CategorySchema = z.enum(["all", "technical", "fundamental"]);
const PartitionSchema = z.enum(["all", "analysis", "hot_news"]);

const InputSchema = z.object({
  partition: PartitionSchema.optional().describe(
    "Partition filter: all (default 20 sources) | analysis (13 technical/fundamental portals) | hot_news (7 real-time flash news sources e.g. Telegram, Fastbull, Investing flash news)",
  ),
  symbol: z
    .string()
    .optional()
    .describe(
      "Optional asset symbol to filter news e.g. XAUUSD, EURUSD, GBPUSD, USDJPY, MACRO. Do NOT pass XAUUSD unless query explicitly targets Gold.",
    ),
  category: CategorySchema.optional().describe(
    "Category filter: all (default) | technical | fundamental",
  ),
  sources: z
    .array(z.string())
    .optional()
    .describe(
      "Optional specific source keys (e.g. telegram_vnwallstreet, telegram_tintucvnws, vnwallstreet, tintucvnws, fastbull_express, kitco, dailyforex, dukascopy_technical, economies_gold, fxleaders, roboforex, tradingkey, investing_economy, investing_forex). Default all.",
    ),
  keyword: z
    .string()
    .optional()
    .describe("Optional keyword or person name to search in headlines/content (e.g. Warsh, Powell, CPI, NFP, Fed)"),
  maxAgeHours: z
    .number()
    .positive()
    .optional()
    .describe("Max article age in hours (default 48.0)"),
  limit: z
    .number()
    .int()
    .min(1)
    .max(40)
    .optional()
    .describe("Max articles to return (default 25)"),
});

const ArticleSchema = z.object({
  title: z.string(),
  url: z.string(),
  source: z.string(),
  sourceKey: z.string(),
  partition: z.enum(["analysis", "hot_news"]).optional(),
  category: z.enum(["technical", "fundamental"]),
  symbol: z.string(),
  snippet: z.string(),
  fetchedAt: z.string(),
});

const StatusSchema = z.object({
  sourceKey: z.string(),
  name: z.string(),
  partition: z.enum(["analysis", "hot_news"]).optional(),
  status: z.enum(["success", "error"]),
  statusCode: z.number().optional(),
  error: z.string().optional(),
});

export const forexWebAnalysisTool = tool({
  description:
    "Fetches, aggregates, and summarizes external market news, macroeconomic policy news, and technical forecasts across 2 primary partitions (20 major portals):\n" +
    "1. 'analysis' (13 technical/fundamental portals: Kitco, Dukascopy, DailyForex, Economies.com, FX Leaders, Crux Investor, RoboForex, TradingKey, Forex.com, Investing XAUUSD, LiteFinance, Markets.com).\n" +
    "2. 'hot_news' (7 real-time flash news sources: Fastbull Express News, Investing.com Economy/Forex/Commodities/Headlines, Telegram @vnwallstreet, Telegram @tintucvnws).\n" +
    "GUIDELINES FOR ACCURATE TOOL CALLS:\n" +
    "- For real-time updates / Telegram news (e.g. Fed speeches by Warsh/Powell, breaking economic news, Telegram @vnwallstreet or @tintucvnws): use `partition: 'hot_news'`, `sources: ['telegram_vnwallstreet', 'telegram_tintucvnws']` (or `['vnwallstreet', 'tintucvnws']`), and set `keyword` (e.g. 'Warsh').\n" +
    "- For specific topics or key figures (e.g. 'Warsh', 'Powell', 'CPI', 'NFP'), set `keyword: 'Warsh'`.\n" +
    "- Do NOT pass `symbol: 'XAUUSD'` unless the user specifically asks for Gold analysis.",
  inputSchema: zodSchema(InputSchema),
  outputSchema: zodSchema(
    z.union([
      z.object({
        kind: z.literal("forex_web_analysis"),
        fetchedAt: z.string(),
        partitionFilter: z.string().optional(),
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
  execute: async ({ partition, symbol, category, sources, keyword, maxAgeHours, limit }) => {
    const res = await fetchWebAnalysis({
      partition,
      symbol,
      category,
      sources,
      keyword,
      maxAgeHours,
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
      disclaimer:
        "Phân tích tổng hợp từ 20 nguồn tin tức & nhận định Forex uy tín (chia thành 2 phân vùng: Phân tích kỹ thuật & Hot News) mang tính tham khảo giáo dục.",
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
      value: `${o.modelBrief ?? ""}. ${o.disclaimer ?? ""} Tổng hợp tin tức / nhận định từ 20 nguồn Forex phân vùng chuẩn.`,
    };
  },
});
