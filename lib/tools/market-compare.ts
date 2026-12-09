import { tool, zodSchema } from "ai";
import { z } from "zod";

import {
  computeCorrelationMatrix,
  correlationModelBrief,
} from "@/lib/forex/correlation";
import { listForexSymbols } from "@/lib/forex/instruments";
import { analysisBarsOf } from "@/lib/forex/series-bars";
import { fetchForexSeries, type ForexTimeframe } from "@/lib/forex/series-fetcher";
import { multiSeriesNormalizedChart } from "@/lib/forex/to-chart";
import { TimeframeSchema } from "./schemas";
import { formatToolModelOutput } from "./shared";

const MarketCompareInputSchema = z.object({
  symbols: z
    .array(z.string())
    .min(2)
    .max(6)
    .describe(`2–6 symbols (e.g. ${listForexSymbols().slice(0, 6).join(", ")}).`),
  mode: z
    .enum(["performance", "correlation", "both"])
    .optional()
    .describe("performance (base-100 chart, max 4 symbols) | correlation (Pearson matrix, 2–6 symbols) | both."),
  timeframe: TimeframeSchema.optional().describe("Default h1."),
  lookbackDays: z.number().int().min(1).max(90).optional().describe("Default 14 (performance) or 30 (correlation)."),
  fromDate: z.string().optional(),
  toDate: z.string().optional(),
});

export type MarketCompareInput = z.infer<typeof MarketCompareInputSchema>;

export const marketCompareTool = tool({
  description:
    "Compare 2–6 symbols via normalized base-100 performance chart and/or Pearson log-return correlation matrix in one call.",
  inputSchema: zodSchema(MarketCompareInputSchema),
  execute: async ({
    symbols,
    mode,
    timeframe,
    lookbackDays,
    fromDate,
    toDate,
  }: MarketCompareInput) => {
    const tf = (timeframe ?? "h1") as ForexTimeframe;
    const effectiveMode =
      mode ?? (symbols.length > 4 ? "correlation" : "performance");
    const defaultLb = effectiveMode === "performance" ? 14 : 30;

    const results = await Promise.all(
      symbols.map((symbol) =>
        fetchForexSeries({
          symbol,
          timeframe: tf,
          fromDate,
          toDate,
          lookbackDays: fromDate ? undefined : (lookbackDays ?? defaultLb),
        }),
      ),
    );

    const ok = results.filter(
      (r): r is Exclude<(typeof results)[number], { error: string }> => !("error" in r),
    );
    const errors = results.filter((r): r is { error: string } => "error" in r);

    if (ok.length < 2) {
      return {
        error:
          errors.map((e) => e.error).join(" · ") ||
          "Cần ít nhất 2 series hợp lệ để so sánh/tương quan.",
      };
    }

    const from = ok[0]!.from;
    const to = ok[0]!.to;
    const partial =
      errors.length > 0 ? ` | dropped=${errors.map((e) => e.error).join(";")}` : "";

    let chart: unknown;
    let perfBrief = "";
    if (effectiveMode === "performance" || effectiveMode === "both") {
      const chartSeries = ok.slice(0, 4);
      const built = multiSeriesNormalizedChart(chartSeries);
      if ("error" in built) {
        if (effectiveMode === "performance") return { error: built.error };
      } else {
        chart = built;
        perfBrief = chartSeries
          .map((s) => `${s.symbol}: last=${s.analysis.last} chg=${s.analysis.changePct}% trend=${s.analysis.trend}`)
          .join(" · ");
      }
    }

    let corrMatrix: ReturnType<typeof computeCorrelationMatrix> | undefined;
    let corrBrief = "";
    if (effectiveMode === "correlation" || effectiveMode === "both") {
      const matrix = computeCorrelationMatrix(
        ok.map((s) => ({ symbol: s.symbol, bars: analysisBarsOf(s) })),
      );
      if ("error" in matrix) {
        if (effectiveMode === "correlation") return { error: matrix.error };
      } else {
        corrMatrix = matrix;
        corrBrief = correlationModelBrief(matrix);
      }
    }

    const kind =
      effectiveMode === "correlation"
        ? ("forex_correlation" as const)
        : effectiveMode === "performance"
          ? ("compare_forex" as const)
          : ("market_compare" as const);

    const modelBrief = [
      `${tf.toUpperCase()} ${from.slice(0, 10)}→${to.slice(0, 10)}`,
      perfBrief,
      corrBrief,
    ]
      .filter(Boolean)
      .join(" | ") + partial;

    return {
      kind,
      mode: effectiveMode,
      symbols: corrMatrix && !("error" in corrMatrix) ? corrMatrix.symbols : ok.map((s) => s.symbol),
      timeframe: tf,
      from,
      to,
      chart,
      ...(corrMatrix && !("error" in corrMatrix)
        ? {
            method: "log_return_pearson" as const,
            matrix: corrMatrix.matrix,
            pairs: corrMatrix.pairs,
            alignedBars: corrMatrix.alignedBars,
            note: corrMatrix.note,
          }
        : {}),
      source: ok[0]!.source ?? "gate",
      modelBrief,
    };
  },
  toModelOutput: ({ output }) =>
    formatToolModelOutput(output, (rec) => {
      const brief = typeof rec.modelBrief === "string" ? rec.modelBrief : JSON.stringify(rec);
      return `${brief}. Chỉ dùng số liệu từ tool; |r|≈1 đồng biến, âm = nghịch.`;
    }),
});
