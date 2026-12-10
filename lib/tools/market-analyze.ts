import { tool, zodSchema } from "ai";
import { z } from "zod";

import { fetchForexSeries, type ForexTimeframe } from "@/lib/forex/series-fetcher";
import {
  computePivotPoints,
  computeSupportResistance,
  defaultSwingLength,
} from "@/lib/forex/indicators";
import { computeAtrPack } from "@/lib/forex/indicators/atr";
import {
  computeHtfLevels,
  computeOrderFlowSession,
  computeTwinTrendVolatility,
  type SuiteBar,
} from "@/lib/forex/indicators/suite-engine";
import { analyzePriceAction } from "@/lib/forex/price-action";
import { analyzeSessions } from "@/lib/forex/sessions";
import { analysisBarsOf } from "@/lib/forex/series-bars";
import { evaluatePosition } from "@/lib/forex/position-evaluator";
import {
  seriesToCandleChart,
  seriesToCloseChart,
  seriesToOhlcRangeChart,
} from "@/lib/forex/to-chart";
import { ForexSymbolSchema, TimeframeSchema } from "./schemas";
import { formatToolModelOutput, getSymbolDecimals } from "./shared";

const ModuleSchema = z.enum(["atr", "pivot_fib", "sr", "session", "orderflow", "price_action"]);

const MarketAnalyzeInputSchema = z.object({
  symbol: ForexSymbolSchema,
  timeframe: TimeframeSchema.optional().describe(
    "Candle size: m5/m15/m30/h1/h2/h4/d1. Default h1 (or m15 when evaluating a position).",
  ),
  fromDate: z
    .string()
    .optional()
    .describe("Start date YYYY-MM-DD when user specifies a start date."),
  toDate: z.string().optional().describe("End date YYYY-MM-DD (default: now)."),
  lookbackDays: z
    .number()
    .int()
    .min(1)
    .max(90)
    .optional()
    .describe("Days back when fromDate is omitted. Default 7 (m5: 3, position eval: 2)."),
  chartStyle: z.enum(["candle", "close", "range"]).optional().describe("Default candle."),
  intent: z
    .enum(["overview", "strategy", "levels", "position_eval"])
    .optional()
    .describe("overview | strategy | levels | position_eval"),
  modules: z
    .array(ModuleSchema)
    .optional()
    .describe("Optional packs: atr, pivot_fib, sr, session, orderflow, price_action. Defaults to all core packs for strategy/levels."),
  position: z
    .object({
      type: z.enum(["buy", "sell"]),
      entryPrice: z.number().optional(),
      tp: z.number().optional(),
      sl: z.number().optional(),
      entryTime: z.union([z.string(), z.number()]).optional(),
    })
    .optional()
    .describe("Check if a Buy/Sell plan hit Entry, TP, or SL on recent candles."),
});

type AnalyzeModule = z.infer<typeof ModuleSchema>;
export type MarketAnalyzeInput = z.infer<typeof MarketAnalyzeInputSchema>;

export interface MarketAnalyzeResult {
  symbol?: string;
  label?: string;
  timeframe?: string;
  from?: string;
  to?: string;
  analysis?: Record<string, unknown>;
  chart?: unknown;
  snapshot?: unknown;
  levels?: unknown;
  atr?: unknown;
  htfLevels?: unknown;
  orderFlow?: unknown;
  volatilityRegime?: unknown;
  sessionSummary?: unknown;
  evaluatedPosition?: unknown;
  priceAction?: unknown;
  intent?: string;
  modules?: string[];
  source?: string;
  cached?: boolean;
  summaryVi?: string;
  modelBrief?: string;
  error?: string;
}

function resolveModules(
  modules: AnalyzeModule[] | undefined,
  intent: string | undefined,
): AnalyzeModule[] {
  if (modules && modules.length > 0) return [...new Set(modules)];
  if (intent === "strategy" || intent === "levels") {
    return ["atr", "pivot_fib", "sr", "orderflow", "price_action"];
  }
  return [];
}

function toSuiteBars(bars: ReturnType<typeof analysisBarsOf>): SuiteBar[] {
  return bars.map((b) => ({
    timestamp: b.timestamp,
    open: b.open,
    high: b.high,
    low: b.low,
    close: b.close,
    volume:
      typeof b.volume === "number" && Number.isFinite(b.volume) && b.volume > 0
        ? b.volume
        : Math.max(1e-6, b.high - b.low),
  }));
}

export async function runMarketAnalyze({
  symbol,
  timeframe,
  fromDate,
  toDate,
  lookbackDays,
  chartStyle,
  intent,
  modules: modulesIn,
  position: positionIn,
}: MarketAnalyzeInput): Promise<MarketAnalyzeResult> {
  const hasPos = Boolean(positionIn);
  const tf = (timeframe ?? (hasPos ? "m15" : "h1")) as ForexTimeframe;
  const mods = resolveModules(modulesIn, intent);
  const effectiveLookback =
    lookbackDays ?? (hasPos && !timeframe ? 2 : tf === "m5" ? 3 : 7);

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
  const decimals = getSymbolDecimals(result.symbol);
  const full = analysisBarsOf(result);

  const atrPack = mods.includes("atr") ? computeAtrPack(full, { decimals }) : undefined;

  let pivot: ReturnType<typeof computePivotPoints> | undefined;
  if (mods.includes("pivot_fib")) {
    let htfBars: typeof full | undefined;
    if (tf !== "d1") {
      const d1Res = await fetchForexSeries({
        symbol: result.symbol,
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

  const sr = mods.includes("sr")
    ? computeSupportResistance(full, {
        decimals,
        swingLength: defaultSwingLength(tf),
        method: "aio_pattern",
      })
    : undefined;

  const sessionSummary = mods.includes("session")
    ? (() => {
        const sess = analyzeSessions(full, { decimals, lastDayOnly: true });
        return {
          activeSessions: sess.activeSessions,
          activeKillzones: sess.activeKillzones,
          dayKey: sess.dayKey,
        };
      })()
    : undefined;

  const posEval = positionIn
    ? evaluatePosition(
        full,
        {
          type: positionIn.type,
          entryPrice: positionIn.entryPrice,
          tp: positionIn.tp,
          sl: positionIn.sl,
          entryTime:
            positionIn.entryTime != null ? String(positionIn.entryTime) : undefined,
        },
        decimals,
      )
    : null;

  const paAnalysis =
    posEval || mods.includes("price_action")
      ? analyzePriceAction(full, decimals)
      : null;

  let htfLevels: ReturnType<typeof computeHtfLevels> | undefined;
  let orderFlowSummary:
    | {
        dateKey: string;
        poc: number;
        vah: number;
        val: number;
        unmitigatedVpocs: number[];
      }
    | undefined;
  let volatilityRegime:
    | {
        state: string;
        ratio: number;
      }
    | undefined;

  if (mods.includes("orderflow")) {
    const suiteBars = toSuiteBars(full);
    htfLevels = computeHtfLevels(suiteBars);
    const of = computeOrderFlowSession(suiteBars, { anchor: "Daily" });
    if (of.currentSession) {
      orderFlowSummary = {
        dateKey: of.currentSession.dateKey,
        poc: Number(of.currentSession.poc.toFixed(decimals)),
        vah: Number(of.currentSession.vah.toFixed(decimals)),
        val: Number(of.currentSession.val.toFixed(decimals)),
        unmitigatedVpocs: of.vpocs
          .filter((v) => !v.mitigated)
          .slice(-3)
          .map((v) => Number(v.price.toFixed(decimals))),
      };
    }
    try {
      const twin = computeTwinTrendVolatility(suiteBars);
      if (twin && typeof twin === "object") {
        const tRec = twin as Record<string, unknown>;
        const fast = typeof tRec.fast === "number" ? tRec.fast : undefined;
        const slow = typeof tRec.slow === "number" ? tRec.slow : undefined;
        if (fast != null && slow != null && slow > 0) {
          const ratio = Number((fast / slow).toFixed(2));
          volatilityRegime = {
            state: ratio >= 1.2 ? "expansion" : ratio <= 0.8 ? "compression" : "normal",
            ratio,
          };
        }
      }
    } catch {
      /* optional volatility regime */
    }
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
    trend: a.trend,
    decimals,
    cached: result.cached ?? false,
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
    `EXTREMES[Low=${a.low},High=${a.high}]`,
    posEval ? `POS_EVAL=${posEval.summaryVi} (status=${posEval.status})` : null,
    paAnalysis ? `PA=${paAnalysis.summaryVi}` : null,
    `change=${a.changePct}%`,
    `range%=${a.rangePct}`,
    `volσ=${a.volatilityPct}%`,
    `trend=${a.trend}`,
    intent ? `intent=${intent}` : null,
    mods.length ? `modules=${mods.join("+")}` : null,
    atrPack ? `ATR14=${atrPack.value}(${atrPack.pct}% of price)` : null,
    pivot
      ? `Pivot(${pivot.method})=${pivot.pivot} R1=${pivot.r1} R2=${pivot.r2} R3=${pivot.r3} S1=${pivot.s1} S2=${pivot.s2} S3=${pivot.s3} pivotPeriod=${pivot.basis?.period ?? "n/a"}`
      : null,
    sr ? `S=[${sr.supports.join(",")}] R=[${sr.resistances.join(",")}]` : null,
    htfLevels && (htfLevels.pdh != null || htfLevels.pdl != null)
      ? `HTF_LV[PDH=${htfLevels.pdh ?? "-"},PDL=${htfLevels.pdl ?? "-"},PWH=${htfLevels.pwh ?? "-"},PWL=${htfLevels.pwl ?? "-"}]`
      : null,
    orderFlowSummary
      ? `OF[POC=${orderFlowSummary.poc},VAH=${orderFlowSummary.vah},VAL=${orderFlowSummary.val},VPOC=${orderFlowSummary.unmitigatedVpocs.join(",") || "none"}]`
      : null,
    volatilityRegime ? `VOL_REGIME=${volatilityRegime.state}(${volatilityRegime.ratio}x)` : null,
    sessionSummary
      ? `KZ=[${sessionSummary.activeKillzones.join(",") || "—"}] sess=[${sessionSummary.activeSessions.join(",") || "—"}]`
      : null,
  ]
    .filter(Boolean)
    .join(" | ");

  const summaryVi = posEval
    ? `${posEval.summaryVi}. Mô hình nến gần nhất: ${paAnalysis?.summaryVi ?? "Chưa rõ"}.`
    : undefined;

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
    atr: atrPack ? { value: atrPack.value, pct: atrPack.pct } : undefined,
    htfLevels,
    orderFlow: orderFlowSummary,
    volatilityRegime,
    sessionSummary,
    evaluatedPosition: posEval ?? undefined,
    priceAction: paAnalysis
      ? {
          structureBias: paAnalysis.structure.bias,
          structureDescription: paAnalysis.structure.descriptionVi,
          lastCandle: paAnalysis.lastCandle,
          patterns: paAnalysis.patterns.map((p) => ({
            name: p.nameVi,
            type: p.type,
            strength: p.strength,
            detail: p.detailVi,
          })),
          summaryVi: paAnalysis.summaryVi,
        }
      : undefined,
    intent: intent ?? (posEval ? "position_eval" : "overview"),
    modules: mods,
    source: result.source ?? "gate",
    cached: result.cached ?? false,
    summaryVi,
    modelBrief,
  };
}

export const marketAnalyzeTool = tool({
  description:
    "OHLC live price, candlestick chart, ATR/Fib Pivot/S&R modules, and Buy/Sell plan TP/SL status evaluation on recent candles. " +
    "For multi-TF SMC or A+ confluence score use market_smc; for killzones use market_session.",
  inputSchema: zodSchema(MarketAnalyzeInputSchema),
  execute: async (args: MarketAnalyzeInput) => runMarketAnalyze(args),
  toModelOutput: ({ output }) =>
    formatToolModelOutput(output, (rec) => {
      const brief =
        typeof rec.modelBrief === "string" ? rec.modelBrief : JSON.stringify(rec);
      const intent = typeof rec.intent === "string" ? rec.intent : "";
      const guide =
        intent === "strategy" || intent === "levels"
          ? " Trả lời dựa CHỈ vào modelBrief. Không bịa levels."
          : intent === "position_eval"
            ? " Báo thẳng trạng thái TP/SL/Entry theo POS_EVAL."
            : " Tóm tắt bám timeframe + range trong modelBrief.";
      return `${brief}.${guide}`;
    }),
});
