import { tool, zodSchema } from "ai";
import { z } from "zod";

import { SerializableChartSchema } from "@/components/tool-ui/chart/schema";
import { fetchForexSeries, type ForexTimeframe } from "@/lib/forex/series-fetcher";
import {
  computeClassicPack,
  computeEmaPack,
  computePivotPoints,
  computeSupportResistance,
  defaultSwingLength,
} from "@/lib/forex/indicators";
import {
  FOREX_PAIRS,
  listForexSymbols,
  resolveForexSymbol,
  supportedPairsHelp,
} from "@/lib/forex/instruments";
import { analyzeSessions } from "@/lib/forex/sessions";
import { analysisBarsOf } from "@/lib/forex/series-bars";
import {
  multiSeriesNormalizedChart,
  seriesToCandleChart,
  seriesToCloseChart,
  seriesToOhlcRangeChart,
} from "@/lib/forex/to-chart";

const TimeframeSchema = z.enum(["m5", "m15", "m30", "h1", "h4", "d1"]);
const ModuleSchema = z.enum([
  "ema",
  "pivot_fib",
  "sr",
  "session",
  "classic",
]);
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
  ema21: z.number().nullable().optional(),
  ema34: z.number().nullable().optional(),
  ema89: z.number().nullable().optional(),
  emaAlignment: z.string().optional(),
});

const LevelsSchema = z.object({
  kind: z.literal("forex_levels"),
  pivot: z
    .object({
      method: z.string(),
      pivot: z.number(),
      r1: z.number(),
      r2: z.number(),
      r3: z.number(),
      s1: z.number(),
      s2: z.number(),
      s3: z.number(),
      r4: z.number().optional(),
      s4: z.number().optional(),
      r5: z.number().optional(),
      s5: z.number().optional(),
      basis: z.object({
        high: z.number(),
        low: z.number(),
        close: z.number(),
        period: z.string(),
      }),
    })
    .nullable()
    .optional(),
  supports: z.array(z.number()).optional(),
  resistances: z.array(z.number()).optional(),
  srMethod: z.string().optional(),
});

const AnalyzeInputSchema = z.object({
  symbol: z
    .string()
    .describe(`Forex symbol. Supported: ${supportedPairsHelp()}`),
  timeframe: TimeframeSchema.optional().describe(
    "Candle size from user prompt: m5/m15/m30/h1/h4/d1. Default h1. m5 max ~7d.",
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
    .describe(
      "Days back from now if fromDate is not set. Default 7; use ≥14 when modules include ema (EMA89).",
    ),
  chartStyle: z
    .enum(["candle", "close", "range"])
    .optional()
    .describe("Default candle. Use candle for nến/OHLC strategy questions."),
  intent: z
    .enum(["overview", "strategy", "levels", "compare_context"])
    .optional()
    .describe(
      "overview = snapshot; strategy = trading plan from data; levels = S/R + pivot focus",
    ),
  modules: z
    .array(ModuleSchema)
    .optional()
    .describe(
      "Optional analysis packs: ema (21/34/89), pivot_fib, sr (support/resistance), " +
        "classic (RSI/MACD/ADX/ATR/Bollinger), session. " +
        "For strategy/levels default to ema+pivot_fib+sr+classic if omitted.",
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
  levels: LevelsSchema.optional(),
  ema: z
    .object({
      ema21: z.number().nullable(),
      ema34: z.number().nullable(),
      ema89: z.number().nullable(),
      alignment: z.string(),
      priceVsEma: z.object({
        above21: z.boolean().nullable(),
        above34: z.boolean().nullable(),
        above89: z.boolean().nullable(),
      }),
      warnings: z.array(z.string()),
    })
    .optional(),
  classic: z
    .object({
      rsi: z.object({
        value: z.number().nullable(),
        zone: z.string(),
      }),
      macd: z.object({
        macd: z.number().nullable(),
        signal: z.number().nullable(),
        histogram: z.number().nullable(),
        cross: z.string(),
      }),
      adx: z.object({
        adx: z.number().nullable(),
        plusDi: z.number().nullable(),
        minusDi: z.number().nullable(),
        strength: z.string(),
        bias: z.string(),
      }),
      atr: z.object({
        value: z.number().nullable(),
        pct: z.number().nullable(),
      }),
      bollinger: z.object({
        upper: z.number().nullable(),
        middle: z.number().nullable(),
        lower: z.number().nullable(),
        percentB: z.number().nullable(),
        position: z.string(),
      }),
      warnings: z.array(z.string()),
    })
    .optional(),
  sessionSummary: z
    .object({
      activeSessions: z.array(z.string()),
      activeKillzones: z.array(z.string()),
      dayKey: z.string(),
    })
    .optional(),
  intent: z.string().optional(),
  modules: z.array(z.string()).optional(),
  source: z.enum(["gate"]).optional(),
  cached: z.boolean().optional(),
  /** Short facts for the model to ground the reply */
  modelBrief: z.string(),
});

type AnalyzeModule = "ema" | "pivot_fib" | "sr" | "session" | "classic";

function resolveModules(
  modules: AnalyzeModule[] | undefined,
  intent: string | undefined,
): AnalyzeModule[] {
  if (modules && modules.length > 0) return [...new Set(modules)];
  if (intent === "strategy" || intent === "levels") {
    return ["ema", "pivot_fib", "sr", "classic"];
  }
  return [];
}

/**
 * Minimum lookback days so EMA89 has enough bars (≈89 periods).
 * Server still caps m5 ≤7d, m15/m30 ≤30d, else ≤90d.
 */
export function minLookbackDaysForEma(tf: ForexTimeframe): number {
  switch (tf) {
    case "m5":
      return 2; // 89×5m ≈ 7.4h; 2d plenty within cap
    case "m15":
      return 3;
    case "m30":
      return 5;
    case "h1":
      return 14;
    case "h4":
      return 30; // 89×4h ≈ 15 trading days
    case "d1":
      return 90;
    default:
      return 14;
  }
}

function defaultLookbackForAnalyze(
  tf: ForexTimeframe,
  needEma: boolean,
): number {
  if (needEma) return minLookbackDaysForEma(tf);
  return tf === "m5" ? 3 : 7;
}

export const analyzeForexTool = tool({
  description:
    "Fetch Gate TradFi OHLC + candlestick chart + metrics. " +
    "Optional modules: ema (21/34/89), pivot_fib, sr, classic (RSI/MACD/ADX/ATR/BB), session. " +
    `Symbols: ${supportedPairsHelp()}. ` +
    "ALWAYS set timeframe exactly as user asked (m15 for M15, h1 for H1). " +
    "If user gives a start date (e.g. from 13/7), set fromDate=YYYY-MM-DD for CURRENT year. " +
    "Do not invent prices. For EMA/S/R/pivot/RSI/MACD/ADX set modules or intent=strategy|levels. " +
    "For ICT FVG/OB/BOS use forex_smc; for killzones detail use forex_session; for news use economic_calendar.",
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
    modules: modulesIn,
  }) => {
    const tf = (timeframe ?? "h1") as ForexTimeframe;
    const mods = resolveModules(modulesIn, intent);
    const needEma = mods.includes("ema");
    const defaultLookback = defaultLookbackForAnalyze(tf, needEma);
    // If user passed short lookback with ema, bump to min for EMA89
    let effectiveLookback = lookbackDays ?? defaultLookback;
    if (needEma && !fromDate) {
      const minEma = minLookbackDaysForEma(tf);
      if (effectiveLookback < minEma) effectiveLookback = minEma;
    }

    const result = await fetchForexSeries({
      symbol,
      timeframe: tf,
      fromDate,
      toDate,
      lookbackDays: fromDate ? undefined : effectiveLookback,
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
    const full = analysisBarsOf(result);

    let emaPack: ReturnType<typeof computeEmaPack> | undefined;
    let classicPack: ReturnType<typeof computeClassicPack> | undefined;
    let pivot: ReturnType<typeof computePivotPoints> | undefined;
    let sr: ReturnType<typeof computeSupportResistance> | undefined;
    let sessionSummary:
      | { activeSessions: string[]; activeKillzones: string[]; dayKey: string }
      | undefined;

    if (mods.includes("ema")) {
      emaPack = computeEmaPack(full, { decimals });
    }
    if (mods.includes("classic")) {
      classicPack = computeClassicPack(full, { decimals });
    }
    if (mods.includes("pivot_fib")) {
      // Fibonacci + Auto TF (Pine AIO)
      let htfBars: typeof full | undefined;
      if (tf !== "d1") {
        const d1Res = await fetchForexSeries({
          symbol,
          timeframe: "d1",
          lookbackDays: 60,
        });
        if (!("error" in d1Res)) {
          htfBars = analysisBarsOf(d1Res);
        }
      }
      pivot =
        computePivotPoints(full, {
          method: "fibonacci",
          anchor: "auto",
          chartTimeframe: tf,
          decimals,
          htfBars,
        }) ?? undefined;
    }
    if (mods.includes("sr")) {
      sr = computeSupportResistance(full, {
        decimals,
        swingLength: defaultSwingLength(tf),
        method: "aio_pattern",
      });
    }
    if (mods.includes("session")) {
      const sess = analyzeSessions(full, { decimals, lastDayOnly: true });
      sessionSummary = {
        activeSessions: sess.activeSessions,
        activeKillzones: sess.activeKillzones,
        dayKey: sess.dayKey,
      };
    }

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
      ema21: emaPack?.ema21 ?? undefined,
      ema34: emaPack?.ema34 ?? undefined,
      ema89: emaPack?.ema89 ?? undefined,
      emaAlignment: emaPack?.alignment,
    };

    const levels =
      pivot || sr
        ? {
            kind: "forex_levels" as const,
            pivot: pivot ?? null,
            supports: sr?.supports,
            resistances: sr?.resistances,
            srMethod: sr?.method,
          }
        : undefined;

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
      mods.length ? `modules=${mods.join("+")}` : null,
      emaPack
        ? `EMA21=${emaPack.ema21} EMA34=${emaPack.ema34} EMA89=${emaPack.ema89} stack=${emaPack.alignment} priceVs={21:${emaPack.priceVsEma.above21} 34:${emaPack.priceVsEma.above34} 89:${emaPack.priceVsEma.above89}}`
        : null,
      emaPack?.warnings?.length
        ? `emaWarnings=${emaPack.warnings.join(";")}`
        : null,
      classicPack
        ? `RSI=${classicPack.rsi.value}(${classicPack.rsi.zone}) MACD=${classicPack.macd.macd}/sig=${classicPack.macd.signal}/hist=${classicPack.macd.histogram} cross=${classicPack.macd.cross} ADX=${classicPack.adx.adx}(+DI=${classicPack.adx.plusDi}/-DI=${classicPack.adx.minusDi}) strength=${classicPack.adx.strength} bias=${classicPack.adx.bias} ATR=${classicPack.atr.value}(${classicPack.atr.pct}%) BB=[${classicPack.bollinger.lower},${classicPack.bollinger.middle},${classicPack.bollinger.upper}] %B=${classicPack.bollinger.percentB} pos=${classicPack.bollinger.position}`
        : null,
      pivot
        ? `Pivot(${pivot.method})=${pivot.pivot} R1=${pivot.r1} R2=${pivot.r2} R3=${pivot.r3} S1=${pivot.s1} S2=${pivot.s2} S3=${pivot.s3} pivotPeriod=${pivot.basis?.period ?? "n/a"}`
        : null,
      sr
        ? `S=[${sr.supports.join(",")}] R=[${sr.resistances.join(",")}]`
        : null,
      sessionSummary
        ? `KZ=[${sessionSummary.activeKillzones.join(",") || "—"}] sess=[${sessionSummary.activeSessions.join(",") || "—"}]`
        : null,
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
      levels,
      ema: emaPack
        ? {
            ema21: emaPack.ema21,
            ema34: emaPack.ema34,
            ema89: emaPack.ema89,
            alignment: emaPack.alignment,
            priceVsEma: emaPack.priceVsEma,
            warnings: emaPack.warnings,
          }
        : undefined,
      classic: classicPack
        ? {
            rsi: {
              value: classicPack.rsi.value,
              zone: classicPack.rsi.zone,
            },
            macd: {
              macd: classicPack.macd.macd,
              signal: classicPack.macd.signal,
              histogram: classicPack.macd.histogram,
              cross: classicPack.macd.cross,
            },
            adx: {
              adx: classicPack.adx.adx,
              plusDi: classicPack.adx.plusDi,
              minusDi: classicPack.adx.minusDi,
              strength: classicPack.adx.strength,
              bias: classicPack.adx.bias,
            },
            atr: {
              value: classicPack.atr.value,
              pct: classicPack.atr.pct,
            },
            bollinger: {
              upper: classicPack.bollinger.upper,
              middle: classicPack.bollinger.middle,
              lower: classicPack.bollinger.lower,
              percentB: classicPack.bollinger.percentB,
              position: classicPack.bollinger.position,
            },
            warnings: [
              ...classicPack.rsi.warnings,
              ...classicPack.macd.warnings,
              ...classicPack.adx.warnings,
              ...classicPack.atr.warnings,
              ...classicPack.bollinger.warnings,
            ],
          }
        : undefined,
      sessionSummary,
      intent: intent ?? "overview",
      modules: mods,
      source: result.source ?? "gate",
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
      o.intent === "strategy" || o.intent === "levels"
        ? " Trả lời dựa CHỈ vào modelBrief: trend, EMA stack, RSI/MACD/ADX/ATR/BB, Fib pivot, S/R pattern; risk rõ. Không bịa levels."
        : " Tóm tắt bám timeframe + range trong modelBrief. Chỉ dùng số liệu tool.";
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
        source: z.enum(["gate"]).optional(),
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
    const partial =
      errors.length > 0
        ? ` | partial_fail=${errors.map((e) => e.error).join(";")}`
        : "";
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
      source: ok[0]!.source ?? "gate",
      modelBrief: `${tf.toUpperCase()} ${from.slice(0, 10)}→${to.slice(0, 10)} | ${modelBrief}${partial}`,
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
