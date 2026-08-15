import { tool, zodSchema } from "ai";
import { z } from "zod";

import {
  computeCorrelationMatrix,
  correlationModelBrief,
} from "@/lib/forex/correlation";
import { fetchForexSeries, type ForexTimeframe } from "@/lib/forex/series-fetcher";
import { listForexSymbols, supportedPairsHelp } from "@/lib/forex/instruments";
import { analysisBarsOf } from "@/lib/forex/series-bars";

const TimeframeSchema = z.enum(["m5", "m15", "m30", "h1", "h2", "h4", "d1"]);

const InputSchema = z.object({
  symbols: z
    .array(z.string())
    .min(2)
    .max(6)
    .describe(`2–6 symbols. Supported: ${listForexSymbols().join(", ")}`),
  timeframe: TimeframeSchema.optional().describe("Default h1"),
  lookbackDays: z.number().int().min(3).max(60).optional().describe("Default 30"),
  fromDate: z.string().optional(),
  toDate: z.string().optional(),
});

export const forexCorrelationTool = tool({
  description:
    "Pearson correlation matrix of log returns for 2–6 forex symbols (same timeframe). " +
    "Use for basket risk, hedge pairs, DXY vs EURUSD relationship. " +
    `Supported: ${supportedPairsHelp()}.`,
  inputSchema: zodSchema(InputSchema),
  outputSchema: zodSchema(
    z.union([
      z.object({
        kind: z.literal("forex_correlation"),
        symbols: z.array(z.string()),
        timeframe: z.string(),
        from: z.string(),
        to: z.string(),
        method: z.literal("log_return_pearson"),
        matrix: z.array(z.array(z.number().nullable())),
        pairs: z.array(
          z.object({
            a: z.string(),
            b: z.string(),
            pearson: z.number().nullable(),
            samples: z.number(),
          }),
        ),
        alignedBars: z.number().optional(),
        note: z.string(),
        modelBrief: z.string(),
      }),
      z.object({ error: z.string() }),
    ]),
  ),
  execute: async (args: z.infer<typeof InputSchema>) => {
    const { symbols, timeframe, lookbackDays, fromDate, toDate } = args;
    const tf = (timeframe ?? "h1") as ForexTimeframe;
    const results = await Promise.all(
      symbols.map((symbol) =>
        fetchForexSeries({
          symbol,
          timeframe: tf,
          fromDate,
          toDate,
          lookbackDays: fromDate ? undefined : (lookbackDays ?? 30),
        }),
      ),
    );

    const ok = results.filter(
      (r): r is Exclude<(typeof results)[number], { error: string }> =>
        !("error" in r),
    );
    const errors = results.filter(
      (r): r is { error: string } => "error" in r,
    );

    if (ok.length < 2) {
      return {
        error:
          errors.map((e) => e.error).join(" · ") ||
          "Need ≥2 valid series to compute correlation.",
      };
    }

    const matrix = computeCorrelationMatrix(
      ok.map((s) => ({ symbol: s.symbol, bars: analysisBarsOf(s) })),
    );
    if ("error" in matrix) return { error: matrix.error };

    const dropped = errors.length
      ? ` dropped=${errors.map((e) => e.error).join(";")}`
      : "";
    const brief = correlationModelBrief(matrix) + dropped;

    return {
      kind: "forex_correlation" as const,
      symbols: matrix.symbols,
      timeframe: tf,
      from: ok[0]!.from,
      to: ok[0]!.to,
      method: "log_return_pearson" as const,
      matrix: matrix.matrix,
      pairs: matrix.pairs,
      alignedBars: matrix.alignedBars,
      note: matrix.note,
      modelBrief: brief,
    };
  },
  toModelOutput: ({ output }) => {
    if (!output || typeof output !== "object") {
      return { type: "text", value: String(output ?? "No correlation data") };
    }
    if ("error" in output) {
      return {
        type: "text",
        value: `Tool error: ${(output as { error: string }).error || "Unknown error"}`,
      };
    }
    const o = output as { modelBrief?: string; note?: string };
    const brief = o.modelBrief ?? JSON.stringify(output);
    return {
      type: "text",
      value: `${brief || "Correlation computed"}. ${o.note ?? ""} |r|≈1 đồng biến; âm = nghịch; null/n/a = không tính được (không phải r=0).`,
    };
  },
});
