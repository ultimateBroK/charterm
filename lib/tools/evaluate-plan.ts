import { tool, zodSchema } from "ai";
import { z } from "zod";

import { fetchForexSeries, type ForexTimeframe } from "@/lib/forex/series-fetcher";
import { resolveForexSymbol, supportedPairsHelp } from "@/lib/forex/instruments";
import { evaluatePosition } from "@/lib/forex/position-evaluator";
import { analyzePriceAction } from "@/lib/forex/price-action";
import { analysisBarsOf } from "@/lib/forex/series-bars";

const TimeframeSchema = z.enum(["m5", "m15", "m30", "h1", "h2", "h4", "d1"]);

const EvaluatePlanParamsSchema = z.object({
  symbol: z
    .string()
    .describe("Ký hiệu cặp tiền/tài sản, ví dụ: XAUUSD, EURUSD, GBPUSD, BTCUSD..."),
  type: z
    .enum(["buy", "sell"])
    .describe("Loại vị thế/kế hoạch: 'buy' hoặc 'sell'"),
  entryPrice: z
    .number()
    .describe("Mức giá vào lệnh (Entry Price)"),
  tp: z
    .number()
    .optional()
    .describe("Mức giá chốt lời (Take Profit - TP) tùy chọn"),
  sl: z
    .number()
    .optional()
    .describe("Mức giá cắt lỗ (Stop Loss - SL) tùy chọn"),
  entryTime: z
    .union([z.string(), z.number()])
    .optional()
    .describe("Thời điểm mở lệnh / lập kế hoạch (ISO string hoặc timestamp ISO) tùy chọn"),
  timeframe: TimeframeSchema.default("m15").describe(
    "Khung thời gian nến tra cứu (mặc định 'm15')",
  ),
});

export type EvaluatePlanParams = z.infer<typeof EvaluatePlanParamsSchema>;

export const evaluatePlanTool = tool({
  description:
    "Đánh giá trạng thái kế hoạch giao dịch (Buy/Sell, Entry, TP, SL) dựa trên giá hiện tại và chuỗi nến lịch sử. Xác định lệnh đã dính TP, dính SL hay còn đang chạy, cùng cực trị nến High/Low và mô hình Price Action gần nhất.",
  inputSchema: zodSchema(EvaluatePlanParamsSchema),
  execute: async ({
    symbol: rawSymbol,
    type,
    entryPrice,
    tp,
    sl,
    entryTime,
    timeframe,
  }: EvaluatePlanParams) => {
    const symbol = resolveForexSymbol(rawSymbol);
    if (!symbol) {
      return {
        error: `Không hỗ trợ ký hiệu '${rawSymbol}'. Các cặp phổ biến: ${supportedPairsHelp()}`,
      };
    }

    const series = await fetchForexSeries({
      symbol,
      timeframe: timeframe as ForexTimeframe,
      lookbackDays: 2,
    });

    if ("error" in series) {
      return { error: series.error };
    }

    const bars = analysisBarsOf(series);
    if (!bars || bars.length === 0) {
      return { error: `Không lấy được dữ liệu nến cho ${symbol}` };
    }

    const decimals = symbol.includes("JPY") || symbol.includes("XAU") ? 2 : 5;

    const posEval = evaluatePosition(
      bars,
      {
        type,
        entryPrice,
        tp,
        sl,
        entryTime,
      },
      decimals,
    );

    const paAnalysis = analyzePriceAction(bars, decimals);

    return {
      symbol,
      timeframe,
      evaluatedPosition: posEval,
      priceAction: paAnalysis
        ? {
            structureBias: paAnalysis.structure.bias,
            structureDescription: paAnalysis.structure.descriptionVi,
            patterns: paAnalysis.patterns.map((p) => ({
              name: p.nameVi,
              type: p.type,
              strength: p.strength,
              detail: p.detailVi,
            })),
            summaryVi: paAnalysis.summaryVi,
          }
        : null,
      summaryVi: posEval
        ? `${posEval.summaryVi}. Mô hình nến gần nhất: ${paAnalysis?.summaryVi ?? "Chưa rõ"}.`
        : "Không thể đánh giá vị thế.",
    };
  },
  toModelOutput: ({ output }) => {
    if (!output || typeof output !== "object") {
      return { type: "text", value: String(output ?? "No data") };
    }
    if ("error" in output && typeof output.error === "string") {
      return {
        type: "text",
        value: `Lỗi đánh giá kế hoạch: ${output.error}`,
      };
    }
    if ("summaryVi" in output && typeof output.summaryVi === "string") {
      return {
        type: "text",
        value: output.summaryVi,
      };
    }
    return {
      type: "text",
      value: "Đã hoàn thành đánh giá vị thế giao dịch.",
    };
  },
});
