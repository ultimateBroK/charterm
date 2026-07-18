import { tool, zodSchema } from "ai";
import { z } from "zod";

import { SerializableChartSchema } from "@/components/tool-ui/chart/schema";
import { SerializableStatsDisplaySchema } from "@/components/tool-ui/stats-display/schema";
import { fetchForexSeries, type ForexTimeframe } from "@/lib/forex/dukascopy";
import { listForexSymbols } from "@/lib/forex/instruments";
import {
  multiSeriesNormalizedChart,
  seriesToCloseChart,
  seriesToOhlcRangeChart,
} from "@/lib/forex/to-chart";

const TimeframeSchema = z.enum(["m15", "m30", "h1", "h4", "d1"]);

const AnalyzeInputSchema = z.object({
  symbol: z
    .string()
    .describe("Forex/metal symbol: XAUUSD, DXY, GBPUSD, or EURUSD"),
  timeframe: TimeframeSchema.optional().describe("Candle size. Default h1"),
  lookbackDays: z
    .number()
    .int()
    .min(1)
    .max(90)
    .optional()
    .describe("How many days of history. Default 7"),
  chartStyle: z
    .enum(["close", "range"])
    .optional()
    .describe("close = single close line; range = high/low/close. Default close"),
});

const AnalyzeOutputSchema = z.object({
  symbol: z.string(),
  label: z.string(),
  timeframe: z.string(),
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
  chart: SerializableChartSchema,
  stats: SerializableStatsDisplaySchema,
  source: z.literal("dukascopy-node"),
});

/**
 * Analyze one major pair/metal via Dukascopy OHLC + chart + stats.
 */
export const analyzeForexTool = tool({
  description:
    "Analyze a typical forex/metal pair with Dukascopy historical OHLC data and charts. " +
    "Supported: XAUUSD (gold), DXY (dollar index), GBPUSD, EURUSD. " +
    "Use when the user asks about price, trend, volatility, or chart for these symbols.",
  inputSchema: zodSchema(AnalyzeInputSchema),
  outputSchema: zodSchema(
    z.union([
      AnalyzeOutputSchema,
      z.object({ error: z.string(), symbol: z.string().optional() }),
    ]),
  ),
  execute: async ({ symbol, timeframe, lookbackDays, chartStyle }) => {
    const result = await fetchForexSeries({
      symbol,
      timeframe: (timeframe ?? "h1") as ForexTimeframe,
      lookbackDays: lookbackDays ?? 7,
    });

    if ("error" in result) {
      return { error: result.error, symbol };
    }

    const chart =
      chartStyle === "range"
        ? seriesToOhlcRangeChart(result)
        : seriesToCloseChart(result);

    const a = result.analysis;
    const stats = {
      id: `stats-${result.symbol}-${Date.now()}`,
      role: "information" as const,
      title: `${result.symbol} snapshot`,
      description: `${result.timeframe} · ${a.bars} bars · Dukascopy`,
      stats: [
        {
          key: "last",
          label: "Last",
          value: a.last,
          format: { kind: "number" as const, decimals: 5 },
        },
        {
          key: "change",
          label: "Change %",
          value: a.changePct / 100,
          format: { kind: "percent" as const, decimals: 2, basis: "fraction" as const },
          diff: {
            value: a.changePct / 100,
            decimals: 2,
            upIsPositive: true,
          },
        },
        {
          key: "range",
          label: "Range %",
          value: a.rangePct / 100,
          format: { kind: "percent" as const, decimals: 2, basis: "fraction" as const },
        },
        {
          key: "vol",
          label: "Vol (σ %)",
          value: a.volatilityPct,
          format: { kind: "number" as const, decimals: 3 },
        },
        {
          key: "sma",
          label: "SMA",
          value: a.sma,
          format: { kind: "number" as const, decimals: 5 },
        },
        {
          key: "trend",
          label: "Trend",
          value: a.trend,
          format: { kind: "text" as const },
        },
      ],
    };

    return {
      symbol: result.symbol,
      label: result.label,
      timeframe: result.timeframe,
      analysis: a,
      chart,
      stats,
      source: "dukascopy-node" as const,
    };
  },
});

const CompareInputSchema = z.object({
  symbols: z
    .array(z.string())
    .min(2)
    .max(4)
    .describe("2–4 symbols to compare, e.g. [\"XAUUSD\",\"DXY\",\"EURUSD\"]"),
  timeframe: TimeframeSchema.optional(),
  lookbackDays: z.number().int().min(1).max(90).optional(),
});

/**
 * Compare multiple pairs on a normalized performance chart.
 */
export const compareForexTool = tool({
  description:
    "Compare 2–4 forex/metal symbols on a normalized performance chart (base 100). " +
    `Supported: ${listForexSymbols().join(", ")}. Use for relative strength, e.g. gold vs DXY vs EURUSD.`,
  inputSchema: zodSchema(CompareInputSchema),
  outputSchema: zodSchema(
    z.union([
      z.object({
        symbols: z.array(z.string()),
        timeframe: z.string(),
        chart: SerializableChartSchema,
        source: z.literal("dukascopy-node"),
      }),
      z.object({ error: z.string() }),
    ]),
  ),
  execute: async ({ symbols, timeframe, lookbackDays }) => {
    const tf = (timeframe ?? "h1") as ForexTimeframe;
    const days = lookbackDays ?? 14;
    const results = await Promise.all(
      symbols.map((symbol) =>
        fetchForexSeries({ symbol, timeframe: tf, lookbackDays: days }),
      ),
    );

    const ok = results.filter((r): r is Exclude<typeof r, { error: string }> => !("error" in r));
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

    return {
      symbols: ok.map((s) => s.symbol),
      timeframe: tf,
      chart,
      source: "dukascopy-node" as const,
    };
  },
});
