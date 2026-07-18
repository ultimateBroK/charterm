import { tool, zodSchema } from "ai";
import { z } from "zod";

import { SerializableChartSchema } from "@/components/tool-ui/chart/schema";
import { fetchForexSeries, type ForexTimeframe } from "@/lib/forex/dukascopy";
import {
  FOREX_PAIRS,
  listForexSymbols,
  resolveForexSymbol,
  supportedPairsHelp,
} from "@/lib/forex/instruments";
import {
  multiSeriesNormalizedChart,
  seriesToCandleChart,
  seriesToCloseChart,
  seriesToOhlcRangeChart,
} from "@/lib/forex/to-chart";

const TimeframeSchema = z.enum(["m15", "m30", "h1", "h4", "d1"]);

const CandleChartSchema = z.object({
  kind: z.literal("candle"),
  id: z.string(),
  title: z.string(),
  description: z.string(),
  data: z.array(
    z.object({
      t: z.string(),
      open: z.number(),
      high: z.number(),
      low: z.number(),
      close: z.number(),
      isUp: z.boolean(),
    }),
  ),
});

/** Compact snapshot for UI (not full tool-ui StatsDisplay). */
const SnapshotSchema = z.object({
  kind: z.literal("forex_snapshot"),
  symbol: z.string(),
  label: z.string(),
  timeframe: z.string(),
  from: z.string(),
  to: z.string(),
  bars: z.number(),
  last: z.number(),
  changePct: z.number(),
  rangePct: z.number(),
  volatilityPct: z.number(),
  sma: z.number(),
  trend: z.enum(["up", "down", "sideways"]),
  decimals: z.number(),
  cached: z.boolean().optional(),
});

const AnalyzeInputSchema = z.object({
  symbol: z
    .string()
    .describe(`Forex symbol. Supported: ${supportedPairsHelp()}`),
  timeframe: TimeframeSchema.optional().describe(
    "Candle size from user prompt: m15/m30/h1/h4/d1. Default h1",
  ),
  fromDate: z
    .string()
    .optional()
    .describe(
      "Start date YYYY-MM-DD when user specifies a start (e.g. 13/7 → 2026-07-13). Prefer this over lookbackDays.",
    ),
  toDate: z
    .string()
    .optional()
    .describe("End date YYYY-MM-DD (default: now). Use when user specifies end."),
  lookbackDays: z
    .number()
    .int()
    .min(1)
    .max(90)
    .optional()
    .describe("Days back from now if fromDate is not set. Default 7."),
  chartStyle: z
    .enum(["candle", "close", "range"])
    .optional()
    .describe("Default candle. Use candle for nến/OHLC strategy questions."),
  intent: z
    .enum(["overview", "strategy", "levels", "compare_context"])
    .optional()
    .describe(
      "overview = snapshot; strategy = trading plan from data; levels = S/R focus",
    ),
});

const AnalyzeOutputSchema = z.object({
  symbol: z.string(),
  label: z.string(),
  timeframe: z.string(),
  from: z.string(),
  to: z.string(),
  analysis: z.object({
    last: z.number(),
    open: z.number(),
    high: z.number(),
    low: z.number(),
    change: z.number(),
    changePct: z.number(),
    range: z.number(),
    rangePct: z.number(),
    sma: z.number(),
    volatilityPct: z.number(),
    trend: z.enum(["up", "down", "sideways"]),
    bars: z.number(),
  }),
  chart: z.union([CandleChartSchema, SerializableChartSchema]),
  snapshot: SnapshotSchema,
  intent: z.string().optional(),
  source: z.literal("dukascopy-node"),
  cached: z.boolean().optional(),
  /** Short facts for the model to ground the reply */
  modelBrief: z.string(),
});

export const analyzeForexTool = tool({
  description:
    "Fetch Dukascopy OHLC and return candlestick chart + compact metrics. " +
    `Symbols: ${supportedPairsHelp()}. ` +
    "ALWAYS set timeframe exactly as user asked (m15 for M15, h1 for H1). " +
    "If user gives a start date (e.g. from 13/7), set fromDate=YYYY-MM-DD for CURRENT year. " +
    "Do not invent prices — only use tool output. For strategy questions set intent=strategy.",
  inputSchema: zodSchema(AnalyzeInputSchema),
  outputSchema: zodSchema(
    z.union([
      AnalyzeOutputSchema,
      z.object({ error: z.string(), symbol: z.string().optional() }),
    ]),
  ),
  execute: async ({
    symbol,
    timeframe,
    fromDate,
    toDate,
    lookbackDays,
    chartStyle,
    intent,
  }) => {
    const tf = (timeframe ?? "h1") as ForexTimeframe;
    const result = await fetchForexSeries({
      symbol,
      timeframe: tf,
      fromDate,
      toDate,
      lookbackDays: fromDate ? undefined : (lookbackDays ?? 7),
    });

    if ("error" in result) {
      return { error: result.error, symbol };
    }

    const style = chartStyle ?? "candle";
    const chart =
      style === "close"
        ? seriesToCloseChart(result)
        : style === "range"
          ? seriesToOhlcRangeChart(result)
          : seriesToCandleChart(result);

    const a = result.analysis;
    const resolved = resolveForexSymbol(symbol);
    const decimals = resolved ? FOREX_PAIRS[resolved].decimals : 5;

    const snapshot = {
      kind: "forex_snapshot" as const,
      symbol: result.symbol,
      label: result.label,
      timeframe: result.timeframe,
      from: result.from,
      to: result.to,
      bars: result.analysisBars,
      last: a.last,
      changePct: a.changePct,
      rangePct: a.rangePct,
      volatilityPct: a.volatilityPct,
      sma: a.sma,
      trend: a.trend,
      decimals,
      cached: result.cached ?? false,
    };

    const modelBrief = [
      `${result.symbol} ${result.timeframe.toUpperCase()}`,
      `range ${result.from.slice(0, 10)} → ${result.to.slice(0, 10)}`,
      `bars=${result.analysisBars}`,
      `last=${a.last}`,
      `open=${a.open} high=${a.high} low=${a.low}`,
      `change=${a.changePct}%`,
      `range%=${a.rangePct}`,
      `volσ=${a.volatilityPct}%`,
      `sma=${a.sma}`,
      `trend=${a.trend}`,
      intent ? `intent=${intent}` : null,
    ]
      .filter(Boolean)
      .join(" | ");

    return {
      symbol: result.symbol,
      label: result.label,
      timeframe: result.timeframe,
      from: result.from,
      to: result.to,
      analysis: { ...a, bars: result.analysisBars },
      chart,
      snapshot,
      intent: intent ?? "overview",
      source: "dukascopy-node" as const,
      cached: result.cached ?? false,
      modelBrief,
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
    const o = output as { modelBrief?: string; intent?: string };
    const guide =
      o.intent === "strategy"
        ? " Trả lời chiến lược dựa CHỈ vào số liệu này: nêu vùng high/low, trend, volatility; gợi ý zone hỗ trợ/kháng cự từ high/low/SMA; risk rõ ràng. Không bịa số khác."
        : " Tóm tắt bám đúng timeframe + khoảng ngày trong modelBrief. Chỉ dùng số liệu tool.";
    return {
      type: "text",
      value: `${o.modelBrief ?? JSON.stringify(output)}.${guide}`,
    };
  },
});

const CompareInputSchema = z.object({
  symbols: z
    .array(z.string())
    .min(2)
    .max(4)
    .describe(
      `2–4 symbols to compare. Supported: ${listForexSymbols().join(", ")}`,
    ),
  timeframe: TimeframeSchema.optional(),
  fromDate: z.string().optional(),
  toDate: z.string().optional(),
  lookbackDays: z.number().int().min(1).max(90).optional(),
});

export const compareForexTool = tool({
  description:
    "Compare 2–4 forex/metal symbols on a normalized performance chart (base 100). " +
    `Supported: ${supportedPairsHelp()}. Respect timeframe and fromDate/toDate from user.`,
  inputSchema: zodSchema(CompareInputSchema),
  outputSchema: zodSchema(
    z.union([
      z.object({
        symbols: z.array(z.string()),
        timeframe: z.string(),
        from: z.string(),
        to: z.string(),
        chart: SerializableChartSchema,
        source: z.literal("dukascopy-node"),
        modelBrief: z.string(),
      }),
      z.object({ error: z.string() }),
    ]),
  ),
  execute: async ({ symbols, timeframe, fromDate, toDate, lookbackDays }) => {
    const tf = (timeframe ?? "h1") as ForexTimeframe;
    const results = await Promise.all(
      symbols.map((symbol) =>
        fetchForexSeries({
          symbol,
          timeframe: tf,
          fromDate,
          toDate,
          lookbackDays: fromDate ? undefined : (lookbackDays ?? 14),
        }),
      ),
    );

    const ok = results.filter(
      (r): r is Exclude<typeof r, { error: string }> => !("error" in r),
    );
    const errors = results.filter((r): r is { error: string } => "error" in r);

    if (ok.length < 2) {
      return {
        error:
          errors.map((e) => e.error).join(" · ") ||
          "Cần ít nhất 2 series hợp lệ để so sánh.",
      };
    }

    const chart = multiSeriesNormalizedChart(ok);
    if ("error" in chart) {
      return { error: chart.error };
    }

    const from = ok[0]!.from;
    const to = ok[0]!.to;
    const modelBrief = ok
      .map(
        (s) =>
          `${s.symbol}: last=${s.analysis.last} chg=${s.analysis.changePct}% trend=${s.analysis.trend}`,
      )
      .join(" · ");

    return {
      symbols: ok.map((s) => s.symbol),
      timeframe: tf,
      from,
      to,
      chart,
      source: "dukascopy-node" as const,
      modelBrief: `${tf.toUpperCase()} ${from.slice(0, 10)}→${to.slice(0, 10)} | ${modelBrief}`,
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
    const o = output as { modelBrief?: string };
    return {
      type: "text",
      value: `${o.modelBrief}. So sánh relative strength theo chart chuẩn hoá; không bịa số.`,
    };
  },
});
