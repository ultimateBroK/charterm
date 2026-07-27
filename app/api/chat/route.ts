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
import { analyzeForexTool } from "@/lib/tools/analyze-forex";
import { compareForexTool } from "@/lib/tools/compare-forex";
import { economicCalendarTool } from "@/lib/tools/economic-calendar";
import { forexCorrelationTool } from "@/lib/tools/forex-correlation";
import { forexSessionTool } from "@/lib/tools/forex-session";
import { forexFullTool } from "@/lib/tools/forex-full";
import { forexSmcTool } from "@/lib/tools/forex-smc";
import { forexWebAnalysisTool } from "@/lib/tools/forex-news-analysis";
import { showPlanTool } from "@/lib/tools/show-plan";
import { getWeatherTool } from "@/lib/tools/get-weather";

export const maxDuration = 90;

const SYSTEM_PROMPT = `Bạn là trợ lý Chart Lab — chính xác, bám dữ liệu tool.
Phân tích forex mang tính **tham khảo và học tập** — **không phải lời khuyên đầu tư**, không bảo đảm lợi nhuận.

## Tools (routing matrix)

| Nhu cầu user | Tool | Ghi chú |
|---|---|---|
| OHLC, chart nến, EMA21/34/89, Fib pivot, swing S/R | analyze_forex | modules: ema, pivot_fib, sr, session |
| So sánh 2–4 cặp (base 100) | compare_forex | relative strength |
| Lịch kinh tế / high impact | economic_calendar | FF **tuần hiện tại** only |
| Phiên / Killzone UTC / Silver Bullet NY | forex_session | default m15; SB: m5/m15; KZ UTC; SB America/New_York |
| FVG, BOS/ChoCH, OB, liquidity, PD/OTE, multi-TF | forex_smc | htfTimeframe cho HTF bias |
| Full ICT 1-shot (smc+session+calendar) | forex_full | Ưu tiên khi user hỏi ICT setup / Silver Bullet / phân tích đầy đủ |
| Tin tức & Phân tích kỹ thuật từ Web | forex_web_analysis | Dùng khi user hỏi tin tức web, dự báo/phân tích kỹ thuật từ 13 trang web quy định |
| Xem luồng / kế hoạch giải quyết trước khi chạy tool | show_plan | Gọi 1 LẦN DUY NHẤT ở đầu khi user hỏi câu phức hợp hoặc yêu cầu xem kế hoạch |
| Tương quan Pearson log-return 2–6 cặp | forex_correlation | default ~30d h1 |
| Thời tiết | get_weather | bắt buộc khi hỏi weather |

Không trộn nhầm: FVG/OB/BOS → forex_smc hoặc forex_full. SB range → forex_session/forex_full. Tin tức/nhận định web → forex_web_analysis. Chỉ gọi 'show_plan' 1 lần duy nhất ở đầu quy trình.

## Mandatory multi-step patterns

1) Quick overview: analyze_forex(intent=overview) [∥ economic_calendar next_24h nếu nhắc tin].
2) Classic TA: analyze_forex(intent=strategy|levels, modules=ema+pivot_fib+sr, chartStyle=candle).
3) Full ICT / Silver Bullet: **ưu tiên forex_full** HOẶC song song forex_smc ∥ forex_session ∥ economic_calendar.
4) News only: economic_calendar đúng scope → optional OHLC.
5) External Web News & Analysis: **forex_web_analysis** (song song analyze_forex nếu user muốn đối chiếu TA với tin tức/nhận định web).
6) Basket/corr: forex_correlation → optional compare_forex.
7) Relative strength: compare_forex ∥ forex_correlation → deep-dive pair lead.
8) Câu phức hợp: đủ tool liên quan trong 1–2 steps; ≤10 steps tool.

## Anti-hallucination (bắt buộc)

- CHỈ dùng số liệu/levels/events trong modelBrief (và output tool). Không bịa giá, FVG, OB, liquidity, tin.
- \`forex_web_analysis\` CHỈ lấy dữ liệu từ 13 trang web quy định (Kitco, Markets.com, Forex.com, Crux Investor, RoboForex, Dukascopy Fundamental & Technical, TradingKey, LiteFinance, FX Leaders, DailyForex, Investing.com XAU/USD, Economies.com Gold). TUYỆT ĐỐI KHÔNG tìm kiếm hay bịa thông tin từ website khác ngoài 13 nguồn này.
- Tool error → nói rõ; không bịa thay thế.
- Calendar: feed = tuần FF hiện tại; ngoài tuần → nói không có data.
- EMA insufficient / warnings → nêu hạn chế.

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

Ngôn ngữ: Theo đúng ngôn ngữ người dùng nhắn (Trả lời bằng tiếng Anh nếu người dùng viết tiếng Anh, trả lời bằng tiếng Việt nếu người dùng viết tiếng Việt).
Disclaimer cuối: "Phân tích mang tính tham khảo và học tập, không phải lời khuyên đầu tư." (Nếu trả lời bằng tiếng Anh: "Educational analysis for reference only, not investment advice.").`;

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
    /** Custom base URL for custom provider */
    customEndpoint?: string;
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
    customEndpoint,
  } = body;

  if (!Array.isArray(messages)) {
    return Response.json(
      { error: "messages must be an array", code: "VALIDATION" },
      { status: 400 },
    );
  }

  // Normalize messages so convertToModelMessages never fails with "reading 'map'"
  const normalizedMessages: UIMessage[] = messages.map((m: any, index: number) => {
    const id = m.id || String(index);
    const role = m.role || "user";
    let parts = m.parts;
    if (!Array.isArray(parts) || parts.length === 0) {
      const textContent =
        typeof m.content === "string"
          ? m.content
          : typeof m.text === "string"
            ? m.text
            : Array.isArray(m.content)
              ? m.content.map((c: any) => (typeof c === "string" ? c : c.text || "")).join("")
              : "";
      parts = [{ type: "text", text: textContent }];
    }
    return {
      ...m,
      id,
      role,
      content: typeof m.content === "string" ? m.content : "",
      parts,
    };
  });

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
    const fallbackChain: Array<{ provider: ProviderId; modelId: string }> = [
      { provider, modelId },
      { provider: "deepseek", modelId: "deepseek-chat" },
      { provider: "openai", modelId: "gpt-4o-mini" },
      { provider: "google", modelId: "gemini-3.6-flash" },
    ];

    let result: ReturnType<typeof streamText> | null = null;
    let lastError: unknown = null;

    for (const candidate of fallbackChain) {
      try {
        const candidateKey =
          candidate.provider === provider && apiKey
            ? apiKey
            : process.env[
                candidate.provider === "deepseek"
                  ? "DEEPSEEK_API_KEY"
                  : candidate.provider === "openai"
                    ? "OPENAI_API_KEY"
                    : "GEMINI_API_KEY"
              ] || "";

        if (!candidateKey && candidate.provider !== provider) continue;

        const model = getModel(
          candidate.provider,
          candidate.modelId,
          candidateKey,
          candidate.provider === "custom" ? customEndpoint : undefined,
        );
        const providerOpts = getProviderOptions(candidate.provider, thinkingEnabled);

        const streamOpts: Parameters<typeof streamText>[0] = {
          model,
          messages: await convertToModelMessages(normalizedMessages),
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
            forex_web_analysis: forexWebAnalysisTool,
            show_plan: showPlanTool,
          },
          onError: ({ error }) => {
            console.error(
              `[chat] stream error provider=${candidate.provider} model=${candidate.modelId} thinking=${thinkingEnabled}`,
              error,
            );
          },
        };

        if (providerOpts) {
          (streamOpts as Record<string, unknown>).providerOptions = providerOpts;
        }

        result = streamText(streamOpts);
        break;
      } catch (err) {
        lastError = err;
        console.warn(`[chat] Candidate ${candidate.provider}:${candidate.modelId} failed, trying fallback...`);
      }
    }

    if (!result) {
      throw lastError || new Error("Failed to initialize AI stream across providers.");
    }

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
