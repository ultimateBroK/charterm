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

const SUB_TOOL_TIMEOUT_MS = 25_000;

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms),
    ),
  ]);
}

export const FORECAST_HELP_GUIDANCE = `🔮 **Cú Pháp Độc Nhất & Hướng Dẫn Sử Dụng Forecast**:
- **Slash Command**: \`/forecast <symbol> [timeframe] [forecastBars] [fitLength]\` (hoặc \`/fc <symbol> [tf]\`)
  *Ví dụ*: \`/forecast XAUUSD m15 50\`, \`/fc EURUSD h1 20\`
- **Emoji Prefix**: \`🔮 <symbol> [timeframe]\`
  *Ví dụ*: \`🔮 XAUUSD H1\`, \`🔮 BTCUSD M15\`
- **Format Chuẩn hóa**: \`forecast::<symbol>::<timeframe>::[bars]\`
- **Tính năng**: Tự động chạy **Tổ hợp đa khung H1 + M15 + M5** cho bất kỳ cặp giao dịch nào.

*Cặp giao dịch hỗ trợ*: ${supportedPairsHelp()}`;

export const forexForecastTool = tool({
  description:
    "Dự báo hướng giá & sóng hồi quy tuyến tính (Auto-regression) kết hợp Kalman filter, SMC order flow targets, và ma trận tương quan DXY. " +
    "Tự động tính toán TỔ HỢP ĐA KHUNG THỜI GIAN (H1, M15, M5) trong 1 lần gọi (giống forex-full). " +
    `Cú pháp: /forecast <symbol> [tf] [bars] [fit] hoặc /fc <symbol> [tf] hoặc 🔮 <symbol> [tf]. Supported symbols: ${supportedPairsHelp()}`,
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
        forecastH4: z.custom<DeskForecastResponse>().optional(),
        forecastH2: z.custom<DeskForecastResponse>().optional(),
        forecastH1: z.custom<DeskForecastResponse>().optional(),
        forecastM30: z.custom<DeskForecastResponse>().optional(),
        forecastM15: z.custom<DeskForecastResponse>().optional(),
        forecastM5: z.custom<DeskForecastResponse>().optional(),
        modelBrief: z.string(),
        errors: z.array(z.string()).optional(),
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

    const requestedTf = (args.timeframe ?? "m15") as ForexTimeframe;
    const autoLength = args.autoLength ?? true;
    const fitLength = args.fitLength ?? 100;
    const forecastBars = args.forecastBars ?? 50;
    const shouldFetchH2 = requestedTf === "h2";

    try {
      const [h4Raw, h2Raw, h1Raw, m30Raw, m15Raw, m5Raw] = await Promise.allSettled([
        withTimeout(
          buildDeskForecast({
            symbol: resolved,
            timeframe: "h4",
            autoLength,
            fitLength,
            forecastBars,
          }),
          SUB_TOOL_TIMEOUT_MS,
          "FORECAST_H4",
        ),
        shouldFetchH2
          ? withTimeout(
              buildDeskForecast({
                symbol: resolved,
                timeframe: "h2",
                autoLength,
                fitLength,
                forecastBars,
              }),
              SUB_TOOL_TIMEOUT_MS,
              "FORECAST_H2",
            )
          : Promise.resolve(null as any),
        withTimeout(
          buildDeskForecast({
            symbol: resolved,
            timeframe: "h1",
            autoLength,
            fitLength,
            forecastBars,
          }),
          SUB_TOOL_TIMEOUT_MS,
          "FORECAST_H1",
        ),
        withTimeout(
          buildDeskForecast({
            symbol: resolved,
            timeframe: "m30",
            autoLength,
            fitLength,
            forecastBars,
          }),
          SUB_TOOL_TIMEOUT_MS,
          "FORECAST_M30",
        ),
        withTimeout(
          buildDeskForecast({
            symbol: resolved,
            timeframe: "m15",
            autoLength,
            fitLength,
            forecastBars,
          }),
          SUB_TOOL_TIMEOUT_MS,
          "FORECAST_M15",
        ),
        withTimeout(
          buildDeskForecast({
            symbol: resolved,
            timeframe: "m5",
            autoLength,
            fitLength,
            forecastBars,
          }),
          SUB_TOOL_TIMEOUT_MS,
          "FORECAST_M5",
        ),
      ]);

      const errors: string[] = [];
      const resolveSettled = (
        r: PromiseSettledResult<DeskForecastResponse>,
        tfLabel: string,
      ): DeskForecastResponse | undefined => {
        if (r.status === "fulfilled") {
          if (!r.value) return undefined;
          return r.value;
        }
        errors.push(`${tfLabel}: ${r.reason instanceof Error ? r.reason.message : String(r.reason)}`);
        return undefined;
      };

      const forecastH4 = resolveSettled(h4Raw, "H4");
      const forecastH2 = shouldFetchH2 ? resolveSettled(h2Raw, "H2") : undefined;
      const forecastH1 = resolveSettled(h1Raw, "H1");
      const forecastM30 = resolveSettled(m30Raw, "M30");
      const forecastM15 = resolveSettled(m15Raw, "M15");
      const forecastM5 = resolveSettled(m5Raw, "M5");

      const primaryData =
        (requestedTf === "h4"
          ? forecastH4
          : requestedTf === "h2"
            ? forecastH2
            : requestedTf === "h1"
              ? forecastH1
              : requestedTf === "m30"
                ? forecastM30
                : requestedTf === "m15"
                  ? forecastM15
                  : forecastM5) ??
        forecastM15 ??
        forecastH1 ??
        forecastH4 ??
        forecastM30 ??
        forecastM5;

      if (!primaryData) {
        return {
          error: errors.join(" · ") || "Forecast execution failed for multi-timeframe combo",
        };
      }

      const formatTfBrief = (fc: DeskForecastResponse | undefined, tfName: string): string => {
        if (!fc) return `${tfName}=ERROR/UNAVAILABLE`;
        const res = fc.result;
        const hybrid = fc.hybrid;
        const lastPt = res.forecast[res.forecast.length - 1];
        const projPrice = lastPt ? lastPt.value : 0;
        const accStr = res.accuracy !== null ? `${(res.accuracy * 100).toFixed(1)}%` : "N/A";
        const confStr = res.confidence.toUpperCase();
        const dirStr = res.direction.toUpperCase();
        const projStr = projPrice.toFixed(projPrice >= 100 ? 2 : 4);
        const r2Str = res.r2.toFixed(3);
        const rStr = res.r.toFixed(3);
        const biasStr = hybrid?.confluenceBias.toUpperCase() ?? "N/A";
        const scoreStr = hybrid?.confluenceScore ?? "N/A";
        const dxyCorrStr =
          hybrid?.dxyCorrelation !== null && hybrid?.dxyCorrelation !== undefined
            ? hybrid.dxyCorrelation.toFixed(2)
            : "N/A";

        const garchRegime = hybrid?.garch?.regime.toUpperCase() ?? "NORMAL";
        const mcHits = hybrid?.monteCarlo?.targetHitProbabilities
          .map((h) => `${h.label}: ${(h.hitProbability * 100).toFixed(0)}%`)
          .join("; ");
        const mcStr = mcHits ? ` | MonteCarloHits=[${mcHits}]` : "";

        return `${tfName}: Dir=${dirStr} | Conf=${confStr} | Acc=${accStr} | R²=${r2Str} (R=${rStr}) | Target=${projStr} | Confluence=${scoreStr}/100 (${biasStr}) | Volatility=${garchRegime} | DXY_Corr=${dxyCorrStr}${mcStr}`;
      };

      const briefH4 = forecastH4 ? formatTfBrief(forecastH4, "H4") : null;
      const briefH2 = forecastH2 ? formatTfBrief(forecastH2, "H2") : null;
      const briefH1 = forecastH1 ? formatTfBrief(forecastH1, "H1") : null;
      const briefM30 = forecastM30 ? formatTfBrief(forecastM30, "M30") : null;
      const briefM15 = forecastM15 ? formatTfBrief(forecastM15, "M15") : null;
      const briefM5 = forecastM5 ? formatTfBrief(forecastM5, "M5") : null;

      const activeBriefs = [briefH4, briefH2, briefH1, briefM30, briefM15, briefM5].filter(Boolean);

      const tfLabels = [
        forecastH4 ? "H4" : null,
        forecastH2 ? "H2" : null,
        forecastH1 ? "H1" : null,
        forecastM30 ? "M30" : null,
        forecastM15 ? "M15" : null,
        forecastM5 ? "M5" : null,
      ]
        .filter(Boolean)
        .join(" + ");
      const modelBrief =
        `FORECAST COMBO ${primaryData.symbol} Multi-Timeframe (${tfLabels}): ` +
        `[${activeBriefs.join("] || [")}]. ` +
        `Sử dụng tổ hợp thông số đa khung này (H4/H1 HTF bias -> M30/M15 MTF trend -> M5 LTF trigger) để đưa ra câu kết luận Quick Verdict dứt khoát và phân tích tổ hợp sóng.`;

      return {
        kind: "forex_forecast" as const,
        data: primaryData,
        forecastH4,
        forecastH2,
        forecastH1,
        forecastM30,
        forecastM15,
        forecastM5,
        modelBrief,
        errors: errors.length ? errors : undefined,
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
      value: `${o.modelBrief || "Forecast computed"}. Tổng hợp kết quả dự báo tổ hợp H1, M15, M5 theo định dạng chuẩn.`,
    };
  },
});

