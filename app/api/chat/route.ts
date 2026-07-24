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
  getChatModel,
  DEEPSEEK_MODEL,
  getDeepSeekProviderOptions,
  getReasoningEffort,
} from "@/lib/ai/model";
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

const SYSTEM_PROMPT = `Bạn là trợ lý chat lab (assistant-ui + tool-ui + DeepSeek V4 Flash, reasoning max) — chính xác, bám dữ liệu tool.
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

Không trộn nhầm: FVG/OB/BOS → forex_smc hoặc forex_full. SB range → forex_session/forex_full (không chỉ module session của analyze_forex).

## Mandatory multi-step patterns

1) Quick overview: analyze_forex(intent=overview) [∥ economic_calendar next_24h nếu nhắc tin].
2) Classic TA: analyze_forex(intent=strategy|levels, modules=ema+pivot_fib+sr, chartStyle=candle; lookback đủ EMA theo TF — h1≥14d, h4≥30d, d1≥90d).
3) Full ICT / Silver Bullet: **ưu tiên forex_full** (1 call) HOẶC song song forex_smc(LTF+htfTimeframe) ∥ forex_session(m5|m15) ∥ economic_calendar(next_24h|upcoming_high). Optional analyze_forex levels sau.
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
- "13/7" → YYYY-MM-DD năm hiện tại (UTC inject); ưu tiên fromDate hơn lookbackDays.
- Lookback: overview 7d; EMA/strategy theo TF; m5 cap ≤7d; corr ~30d.
- Chart nến → chartStyle=candle.
- HTF mặc định: m5→h1|h4, h1→h4, h4→d1.

## Answer template

1. Context: pair, TF (LTF/HTF), window
2. Bias: trend/EMA hoặc HTF+LTF confluence
3. Location: PD / giá vs EMA
4. Levels: chỉ từ tool
5. Timing & risk: session/KZ/SB + calendar
6. Scenarios: if-then + invalidation + risk
7. Disclaimer giáo dục

## Confidence

- Cao: MTF aligned + levels rõ + không tin gần
- Trung bình: 1 TF rõ
- Thấp: mixed / thiếu bars / high-impact sắp tới
- Tránh: "chắc chắn win", "vào lệnh ngay" như lệnh thật

Ngôn ngữ: theo user (ưu tiên tiếng Việt).
Disclaimer cuối (strategy/ICT): "Phân tích heuristic mang tính giáo dục, không phải lời khuyên đầu tư."`;

export async function POST(req: Request) {
  if (!process.env.DEEPSEEK_API_KEY) {
    return Response.json(
      {
        error:
          "Missing DEEPSEEK_API_KEY. Copy .env.example → .env.local and set your key.",
        code: "CONFIG",
      },
      { status: 500 },
    );
  }

  let body: {
    messages: UIMessage[];
    system?: string;
    tools?: Record<string, { description?: string; parameters: JSONSchema7 }>;
    thinking?: boolean;
  };

  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON body", code: "VALIDATION" }, { status: 400 });
  }

  const { messages, system, tools, thinking } = body;

  if (!Array.isArray(messages)) {
    return Response.json({ error: "messages must be an array", code: "VALIDATION" }, { status: 400 });
  }

  // Default: thinking ON + reasoningEffort max (product default).
  // Client can pass thinking:false; env DEEPSEEK_THINKING=disabled forces off.
  const envThinking = process.env.DEEPSEEK_THINKING;
  const thinkingEnabled =
    envThinking === "disabled"
      ? false
      : envThinking === "enabled"
        ? true
        : thinking !== false;

  const reasoningEffort = getReasoningEffort();

  // Inject today's date so model resolves "13/7" correctly
  const today = new Date().toISOString().slice(0, 10);
  const systemWithDate = `${SYSTEM_PROMPT}\n\nHôm nay (UTC): ${today}.${system ? `\n\n${system}` : ""}`;

  try {
    const result = streamText({
      model: getChatModel(),
      messages: await convertToModelMessages(messages),
      system: systemWithDate,
      stopWhen: stepCountIs(10),
      providerOptions: getDeepSeekProviderOptions(thinkingEnabled),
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
          `[chat] stream error model=${DEEPSEEK_MODEL} thinking=${thinkingEnabled} effort=${reasoningEffort}`,
          error,
        );
      },
    });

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
        hint: "Kiểm tra DEEPSEEK_API_KEY, network, và model id deepseek-v4-flash.",
      },
      { status: 502 },
    );
  }
}
