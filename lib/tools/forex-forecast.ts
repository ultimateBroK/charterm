import { tool, zodSchema } from "ai";
import { z } from "zod";

import { buildDeskForecast, type DeskForecastResponse } from "@/lib/desk/forecast";
import { listForexSymbols, resolveForexSymbol, supportedPairsHelp } from "@/lib/forex/instruments";
import { type ForexTimeframe } from "@/lib/forex/series-fetcher";

const TimeframeSchema = z.enum(["m5", "m15", "m30", "h1", "h2", "h4", "d1"]);

const ForecastInputSchema = z.object({
  symbol: z
    .string()
    .optional()
    .describe(
      `Trading symbol to forecast (e.g. XAUUSD, EURUSD, GBPUSD, USDJPY, BTCUSD, NAS100). Leave blank ONLY if user typed a standalone /forecast or /fc command without parameters to request usage help. Supported: ${listForexSymbols().join(", ")}`,
    ),
  timeframe: TimeframeSchema.optional().default("h1"),
  autoLength: z.boolean().optional().default(true),
  fitLength: z.number().int().min(50).max(400).optional().default(100),
  forecastBars: z.number().int().min(10).max(100).optional().default(50),
});

export const FORECAST_HELP_GUIDANCE = `🔮 **Cú Pháp Độc Nhất & Hướng Dẫn Sử Dụng Forecast**:
- **Slash Command**: \`/forecast <symbol> [timeframe] [forecastBars] [fitLength]\` (hoặc \`/fc <symbol> [tf]\`)
  *Ví dụ*: \`/forecast XAUUSD h1 50\`, \`/fc EURUSD m15 20\`
- **Emoji Prefix**: \`🔮 <symbol> [timeframe]\`
  *Ví dụ*: \`🔮 XAUUSD H1\`, \`🔮 BTCUSD M15\`
- **Format Chuẩn hóa**: \`forecast::<symbol>::<timeframe>::[bars]\`

*Cặp giao dịch hỗ trợ*: ${supportedPairsHelp()}`;

export const forexForecastTool = tool({
  description:
    "Dự báo hướng giá & sóng hồi quy tuyến tính (Auto-regression) kết hợp Kalman filter, SMC order flow targets, và ma trận tương quan DXY cho bất kỳ cặp tiền, vàng, crypto, chỉ số. " +
    `Cú pháp độc nhất: /forecast <symbol> [tf] [bars] [fit] hoặc /fc <symbol> [tf] hoặc 🔮 <symbol> [tf]. Supported symbols: ${supportedPairsHelp()}`,
  inputSchema: zodSchema(ForecastInputSchema),
  outputSchema: zodSchema(
    z.union([
      z.object({
        isHelp: z.literal(true),
        helpMessage: z.string(),
        modelBrief: z.string(),
      }),
      z.object({
        kind: z.literal("forex_forecast"),
        data: z.custom<DeskForecastResponse>(),
        modelBrief: z.string(),
      }),
      z.object({ error: z.string() }),
    ]),
  ),
  execute: async (args: z.infer<typeof ForecastInputSchema>) => {
    const rawSymbol = args.symbol?.trim();

    // ── Instant Help Guidance when user inputs empty command (no symbol) ──
    if (!rawSymbol || rawSymbol === "help" || rawSymbol === "h" || rawSymbol === "?") {
      return {
        isHelp: true as const,
        helpMessage: FORECAST_HELP_GUIDANCE,
        modelBrief: `FORECAST HELP GUIDANCE: Người dùng vừa nhập câu lệnh slash command Forecast không kèm tham số (/forecast hoặc /fc). Trả lời ngay hướng dẫn cú pháp và các câu lệnh mẫu, KHÔNG tự bịa dữ liệu giá.`,
      };
    }

    const resolved = resolveForexSymbol(rawSymbol);
    if (!resolved) {
      return {
        error: `Symbol "${rawSymbol}" không hợp lệ hoặc chưa hỗ trợ. Các symbol hợp lệ: ${supportedPairsHelp()}`,
      };
    }

    try {
      const forecastData = await buildDeskForecast({
        symbol: resolved,
        timeframe: (args.timeframe ?? "h1") as ForexTimeframe,
        autoLength: args.autoLength ?? true,
        fitLength: args.fitLength ?? 100,
        forecastBars: args.forecastBars ?? 50,
      });

      const res = forecastData.result;
      const hybrid = forecastData.hybrid;
      const lastForecastPt = res.forecast[res.forecast.length - 1];
      const projectedPrice = lastForecastPt ? lastForecastPt.value : 0;
      const accStr = res.accuracy !== null ? `${(res.accuracy * 100).toFixed(1)}%` : "N/A";
      const confStr = res.confidence.toUpperCase();
      const dirStr = res.direction.toUpperCase();
      const projStr = projectedPrice.toFixed(projectedPrice >= 100 ? 2 : 4);
      const r2Str = res.r2.toFixed(3);
      const rStr = res.r.toFixed(3);
      const biasStr = hybrid?.confluenceBias.toUpperCase() ?? "N/A";
      const scoreStr = hybrid?.confluenceScore ?? "N/A";
      const dxyCorrStr = hybrid?.dxyCorrelation !== null && hybrid?.dxyCorrelation !== undefined
        ? hybrid.dxyCorrelation.toFixed(2)
        : "N/A";

      const garchRegime = hybrid?.garch?.regime.toUpperCase() ?? "NORMAL";
      const mcHits = hybrid?.monteCarlo?.targetHitProbabilities
        .map((h) => `${h.label}: ${(h.hitProbability * 100).toFixed(0)}%`)
        .join("; ");
      const mcStr = mcHits ? ` | MonteCarloHits=[${mcHits}]` : "";

      const modelBrief =
        `FORECAST ${forecastData.symbol} (${forecastData.timeframe.toUpperCase()}): Direction=${dirStr} | Confidence=${confStr} | Accuracy=${accStr} | Fit R²=${r2Str} (R=${rStr}) | BestLength=${res.bestLength} | ForecastBars=${res.forecast.length} | ProjectedPrice=${projStr} | HybridScore=${scoreStr}/100 (${biasStr}) | VolatilityRegime=${garchRegime} | DXY_Corr=${dxyCorrStr}${mcStr} | Bars=${forecastData.barCount}. ` +
        `Sử dụng thông số này để đưa ra câu kết luận Quick Verdict dứt khoát và phân tích ngắn gọn.`;

      return {
        kind: "forex_forecast" as const,
        data: forecastData,
        modelBrief,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Forecast execution failed";
      return { error: message };
    }
  },
  toModelOutput: ({ output }) => {
    if (!output || typeof output !== "object") {
      return { type: "text", value: String(output ?? "No forecast data") };
    }
    if ("isHelp" in output && (output as { isHelp: boolean }).isHelp) {
      return {
        type: "text",
        value: (output as { helpMessage: string }).helpMessage,
      };
    }
    if ("error" in output) {
      return {
        type: "text",
        value: `Lỗi Forecast: ${(output as { error: string }).error}`,
      };
    }
    const o = output as { modelBrief?: string };
    return {
      type: "text",
      value: `${o.modelBrief || "Forecast computed"}. Tổng hợp kết quả dự báo Auto-regression & Confluence theo định dạng chuẩn.`,
    };
  },
});
