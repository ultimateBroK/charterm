import { tool, zodSchema } from "ai";
import { z } from "zod";

import { getWeeklyRecap } from "@/lib/desk/weekly-recap";

const InputSchema = z.object({
  symbols: z
    .array(z.string())
    .optional()
    .describe(
      "Optional symbols to cover (default: watchlist). E.g. ['XAUUSD','EURUSD','GBPUSD','USDJPY']",
    ),
  force: z
    .boolean()
    .optional()
    .describe(
      "Force a fresh rebuild instead of using the stored recap for this week",
    ),
});

const EventItemSchema = z.object({
  title: z.string(),
  currency: z.string(),
  at: z.string(),
  impact: z.enum(["high", "medium", "low", "holiday", "unknown"]),
  forecast: z.string().optional(),
  previous: z.string().optional(),
  actual: z.string().optional(),
});

const SymbolDaySchema = z.object({
  date: z.string(),
  close: z.number(),
  changePct: z.number(),
});

const SymbolSchema = z.object({
  symbol: z.string(),
  label: z.string(),
  openPrice: z.number(),
  closePrice: z.number(),
  weekHigh: z.number(),
  weekLow: z.number(),
  weekChangePct: z.number(),
  upDays: z.number(),
  downDays: z.number(),
  days: z.array(SymbolDaySchema),
  trendLabel: z.enum(["bullish", "bearish", "sideways"]),
});

const NewsItemSchema = z.object({
  title: z.string(),
  source: z.string(),
  url: z.string(),
  symbol: z.string(),
  category: z.enum(["technical", "fundamental"]),
  fetchedAt: z.string(),
  snippet: z.string(),
});

export const weeklyRecapTool = tool({
  description:
    "Tổng hợp diễn biến của tuần giao dịch hiện tại (hoặc tuần vừa đóng cửa): kỹ thuật OHLC d1 trên watchlist, sự kiện kinh tế đã báo cáo (actual/forecast/previous), và tin tức web. " +
    "Bản tổng hợp tự động cập nhật sau khi thị trường đóng cửa vào ngày cuối tuần (17:00 NY thứ Sáu). " +
    "Dùng khi user hỏi: 'tổng hợp tuần', 'tuần này thị trường thế nào', 'weekly recap', 'tuần giao dịch đã qua', 'market wrap tuần'.",
  inputSchema: zodSchema(InputSchema),
  outputSchema: zodSchema(
    z.union([
      z.object({
        kind: z.literal("weekly_recap"),
        weekKey: z.string(),
        weekLabel: z.string(),
        weekStart: z.string(),
        weekEnd: z.string(),
        marketClosed: z.boolean(),
        generatedAt: z.string(),
        cached: z.boolean(),
        symbols: z.array(SymbolSchema),
        events: z.array(EventItemSchema),
        news: z.array(NewsItemSchema),
        errors: z.array(z.string()),
        modelBrief: z.string(),
        disclaimer: z.string(),
      }),
      z.object({ error: z.string() }),
    ]),
  ),
  execute: async ({ symbols, force }) => {
    try {
      const recap = await getWeeklyRecap({
        symbols,
        bypassCache: force,
      });

      return {
        kind: "weekly_recap" as const,
        weekKey: recap.weekKey,
        weekLabel: recap.weekLabel,
        weekStart: recap.weekStart,
        weekEnd: recap.weekEnd,
        marketClosed: recap.marketClosed,
        generatedAt: recap.generatedAt,
        cached: recap.cached,
        symbols: recap.symbols,
        events: recap.events,
        news: recap.news,
        errors: recap.errors,
        modelBrief: recap.modelBrief,
        disclaimer: recap.disclaimer,
      };
    } catch (err) {
      return {
        error:
          err instanceof Error
            ? `Lỗi tổng hợp tuần: ${err.message}`
            : "Không thể tổng hợp diễn biến tuần.",
      };
    }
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
      value: `${o.modelBrief ?? ""}. ${o.disclaimer ?? ""}`,
    };
  },
});
