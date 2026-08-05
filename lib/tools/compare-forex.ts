import { tool, zodSchema } from "ai";
import { z } from "zod";

import { SerializableChartSchema } from "@/components/tool-ui/chart/schema";
import { fetchForexSeries, type ForexTimeframe } from "@/lib/forex/series-fetcher";
import {
  listForexSymbols,
  supportedPairsHelp,
} from "@/lib/forex/instruments";
import { multiSeriesNormalizedChart } from "@/lib/forex/to-chart";

const TimeframeSchema = z.enum(["m5", "m15", "m30", "h1", "h2", "h4", "d1"]);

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
        kind: z.literal("compare_forex").optional(),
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
  execute: async (args: z.infer<typeof CompareInputSchema>) => {
    const { symbols, timeframe, fromDate, toDate, lookbackDays } = args;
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
      kind: "compare_forex" as const,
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
      return { type: "text", value: String(output ?? "No comparison data") };
    }
    if ("error" in output) {
      return {
        type: "text",
        value: `Tool error: ${(output as { error: string }).error || "Unknown error"}`,
      };
    }
    const o = output as { modelBrief?: string };
    const brief = o.modelBrief ?? JSON.stringify(output);
    return {
      type: "text",
      value: `${brief || "Forex compared"}. So sánh relative strength theo chart chuẩn hoá; không bịa số.`,
    };
  },
});
