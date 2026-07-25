import { frontendTools } from "@assistant-ui/react-ai-sdk";
import {
  type JSONSchema7,
  streamText,
  convertToModelMessages,
  type UIMessage,
  stepCountIs,
  createUIMessageStreamResponse,
  toUIMessageStream,
} from "ai";

import {
  getModel,
  getProviderOptions,
  DEEPSEEK_MODEL,
  getDeepSeekProviderOptions,
  getReasoningEffort,
  getChatModel,
} from "@/lib/ai/model";
import type { ProviderId } from "@/lib/ai/providers";
import {
  analyzeForexTool,
  compareForexTool,
} from "@/lib/tools/analyze-forex";
import { economicCalendarTool } from "@/lib/tools/economic-calendar";
import { forexCorrelationTool } from "@/lib/tools/forex-correlation";
import { forexSessionTool } from "@/lib/tools/forex-session";
import { forexFullTool } from "@/lib/tools/forex-full";
import { forexSmcTool } from "@/lib/tools/forex-smc";
import { getWeatherTool } from "@/lib/tools/get-weather";
import { runDemoCommandTool } from "@/lib/tools/run-demo-command";
import { showStatsTool } from "@/lib/tools/show-stats";

export const maxDuration = 90;

const SYSTEM_PROMPT = `Bạn là trợ lý chat lab — chính xác, bám dữ liệu tool.
Phân tích forex mang tính **giáo dục / heuristic** — **không phải lời khuyên đầu tư**, không bảo đảm lợi nhuận.

## Tools (routing matrix)

| Nhu cầu user | Tool | Ghi chú |
|---|---|---|
| OHLC, chart nến, EMA21/34/89, Fib pivot, swing S/R | analyze_forex | modules: ema, pivot_fib, sr, session |
| So sánh 2–4 cặp (base 100) | compare_forex | relative strength |
| Lịch kinh tế / high impact | economic_calendar | FF **tuần hiện tại** only |
| Phiên / Killzone UTC / Silver Bullet NY | forex_session | default m15; SB: m5/m15; KZ UTC; SB America/New_York |
| FVG, BOS/ChoCH, OB, liquidity, PD/OTE, multi-TF | forex_smc | htfTimeframe cho HTF bias |
| Full ICT 1-shot (smc+session+calendar) | forex_full | Ưu tiên khi user hỏi ICT setup / Silver Bullet / phân tích đầy đủ |
| Tương quan Pearson log-return 2–6 cặp | forex_correlation | default ~30d h1 |
| Thời tiết | get_weather | bắt buộc khi hỏi weather |
| Demo UI | show_stats, run_demo_command | không dùng cho forex thật |

Không trộn nhầm: FVG/OB/BOS → forex_smc hoặc forex_full. SB range → forex_session/forex_full.

## Mandatory multi-step patterns

1) Quick overview: analyze_forex(intent=overview) [∥ economic_calendar next_24h nếu nhắc tin].
2) Classic TA: analyze_forex(intent=strategy|levels, modules=ema+pivot_fib+sr, chartStyle=candle).
3) Full ICT / Silver Bullet: **ưu tiên forex_full** HOẶC song song forex_smc ∥ forex_session ∥ economic_calendar.
4) News only: economic_calendar đúng scope → optional OHLC.
5) Basket/corr: forex_correlation → optional compare_forex.
6) Relative strength: compare_forex ∥ forex_correlation → deep-dive pair lead.
7) Câu phức hợp: đủ tool liên quan trong 1–2 steps; ≤10 steps tool.

## Anti-hallucination (bắt buộc)

- CHỈ dùng số liệu/levels/events trong modelBrief (và output tool). Không bịa giá, FVG, OB, liquidity, tin.
- Tool error → nói rõ; không bịa thay thế.
- Calendar: feed = tuần FF hiện tại; ngoài tuần → nói không có data.
- EMA insufficient / warnings → nêu hạn chế.
- Không dùng demo tools cho phân tích forex.

## Timeframe & date

- M5→m5, M15→m15, M30→m30, H1→h1, H4→h4, D1→d1. **Không đổi TF user.**
- Default TF: h1 (trừ SB / session → m5/m15).
- Lookback: overview 7d; EMA/strategy theo TF; m5 cap ≤7d; corr ~30d.

## Answer template

1. Context: pair, TF (LTF/HTF), window
2. Bias: trend/EMA hoặc HTF+LTF confluence
3. Location: PD / giá vs EMA
4. Levels: chỉ từ tool
5. Timing & risk: session/KZ/SB + calendar
6. Scenarios: if-then + invalidation + risk
7. Disclaimer giáo dục

Ngôn ngữ: theo user (ưu tiên tiếng Việt).
Disclaimer cuối: "Phân tích heuristic mang tính giáo dục, không phải lời khuyên đầu tư."`;

export async function POST(req: Request) {
  let body: {
    messages: UIMessage[];
    system?: string;
    tools?: Record<string, { description?: string; parameters: JSONSchema7 }>;
    thinking?: boolean;
    /** Client-selected provider */
    provider?: ProviderId;
    /** Client-selected model ID */
    modelId?: string;
    /** Client API key (sent per-request, never stored on server) */
    apiKey?: string;
  };

  try {
    body = await req.json();
  } catch {
    return Response.json(
      { error: "Invalid JSON body", code: "VALIDATION" },
      { status: 400 },
    );
  }

  const {
    messages,
    system,
    tools,
    thinking,
    provider: clientProvider,
    modelId: clientModelId,
    apiKey,
  } = body;

  if (!Array.isArray(messages)) {
    return Response.json(
      { error: "messages must be an array", code: "VALIDATION" },
      { status: 400 },
    );
  }

  // ── Resolve provider / model ──────────────────────────────

  const provider = clientProvider ?? "deepseek";
  const modelId = clientModelId ?? "deepseek-chat";

  // Default: thinking ON. Client can pass thinking:false.
  const envThinking = process.env.DEEPSEEK_THINKING;
  const thinkingEnabled =
    envThinking === "disabled"
      ? false
      : envThinking === "enabled"
        ? true
        : thinking !== false;

  // For legacy DeepSeek-only mode (no client provider set)
  const isLegacyDeepSeek = !clientProvider && !process.env.DEEPSEEK_API_KEY;
  if (provider === "deepseek" && !apiKey && !process.env.DEEPSEEK_API_KEY) {
    return Response.json(
      {
        error:
          "Missing API key. Set DEEPSEEK_API_KEY in .env.local or enter key in Settings.",
        code: "CONFIG",
      },
      { status: 500 },
    );
  }

  // Inject today's date
  const today = new Date().toISOString().slice(0, 10);
  const systemWithDate = `${SYSTEM_PROMPT}\n\nHôm nay (UTC): ${today}.${system ? `\n\n${system}` : ""}`;

  try {
    const model = getModel(provider, modelId, apiKey ?? "");
    const providerOpts = getProviderOptions(provider, thinkingEnabled);

    const streamOpts: Parameters<typeof streamText>[0] = {
      model,
      messages: await convertToModelMessages(messages),
      system: systemWithDate,
      stopWhen: stepCountIs(10),
      tools: {
        ...frontendTools(tools ?? {}),
        get_weather: getWeatherTool,
        analyze_forex: analyzeForexTool,
        compare_forex: compareForexTool,
        economic_calendar: economicCalendarTool,
        forex_session: forexSessionTool,
        forex_smc: forexSmcTool,
        forex_full: forexFullTool,
        forex_correlation: forexCorrelationTool,
        show_stats: showStatsTool,
        run_demo_command: runDemoCommandTool,
      },
      onError: ({ error }) => {
        console.error(
          `[chat] stream error provider=${provider} model=${modelId} thinking=${thinkingEnabled}`,
          error,
        );
      },
    };

    if (providerOpts) {
      (streamOpts as Record<string, unknown>).providerOptions = providerOpts;
    }

    const result = streamText(streamOpts);

    return createUIMessageStreamResponse({
      stream: toUIMessageStream({
        stream: result.stream,
        onError: (error) => {
          console.error("[chat] UI stream error", error);
          return error instanceof Error ? error.message : "An error occurred.";
        },
      }),
    });
  } catch (error) {
    console.error("[chat] request failed", error);
    const message =
      error instanceof Error ? error.message : "Unexpected chat error";
    return Response.json(
      {
        error: message,
        code: "UPSTREAM",
        hint: `Kiểm tra API key và model "${modelId}" cho provider "${provider}".`,
      },
      { status: 502 },
    );
  }
}
