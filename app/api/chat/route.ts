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

import { getChatModel, DEEPSEEK_MODEL } from "@/lib/ai/model";
import {
  analyzeForexTool,
  compareForexTool,
} from "@/lib/tools/analyze-forex";
import { getWeatherTool } from "@/lib/tools/get-weather";
import { runDemoCommandTool } from "@/lib/tools/run-demo-command";
import { showStatsTool } from "@/lib/tools/show-stats";

export const maxDuration = 90;

const SYSTEM_PROMPT = `Bạn là trợ lý chat lab (assistant-ui + tool-ui + DeepSeek) — chính xác, bám prompt.

## Tools
1) get_weather — Open-Meteo. Bắt buộc khi hỏi thời tiết. Không bịa số.
2) analyze_forex — Dukascopy OHLC + chart nến + metrics.
   Symbols: EURUSD, GBPUSD, USDJPY, USDCHF, AUDUSD, USDCAD, NZDUSD, EURGBP, EURJPY, GBPJPY, XAUUSD, XAGUSD, DXY.
3) compare_forex — so sánh 2–4 cặp (chart chuẩn hoá base 100).
4) show_stats / run_demo_command — demo UI only.

## Bám sát yêu cầu user (bắt buộc)
- Timeframe: map đúng M15→m15, M30→m30, H1→h1, H4→h4, D1→d1. Không đổi timeframe user yêu cầu.
- Khoảng thời gian:
  - User nói "từ ngày 13/7" / "from 13/7" → fromDate = YYYY-07-13 với NĂM HIỆN TẠI (ví dụ 2026-07-13), toDate = hôm nay nếu không nêu.
  - User nói "7 ngày" → lookbackDays=7 (không set fromDate).
  - Không tự nới/rút range nếu user đã chỉ định.
- chart nến / candle / OHLC → chartStyle=candle.
- Câu hỏi chiến lược / setup / trade plan → intent=strategy.
- Sau tool: CHỈ dùng số liệu trong modelBrief/tool result. Không bịa giá, high/low, % khác tool.
- Trả lời đúng câu hỏi: nếu hỏi chiến lược → cấu trúc: (1) context timeframe+range, (2) trend & volatility từ tool, (3) zone hỗ trợ/kháng từ high/low/SMA tool, (4) kịch bản + risk — ngắn gọn tiếng Việt. Không lặp lại bảng metrics dài (UI đã có snapshot+chart).
- Nếu tool error: nói rõ lỗi, đề xuất timeframe/range khác — không bịa dữ liệu.

Ngôn ngữ: theo user (ưu tiên tiếng Việt).`;

export async function POST(req: Request) {
  if (!process.env.DEEPSEEK_API_KEY) {
    return Response.json(
      {
        error:
          "Missing DEEPSEEK_API_KEY. Copy .env.example → .env.local and set your key.",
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
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { messages, system, tools, thinking } = body;

  if (!Array.isArray(messages)) {
    return Response.json({ error: "messages must be an array" }, { status: 400 });
  }

  const thinkingEnabled =
    thinking === true || process.env.DEEPSEEK_THINKING === "enabled";

  // Inject today's date so model resolves "13/7" correctly
  const today = new Date().toISOString().slice(0, 10);
  const systemWithDate = `${SYSTEM_PROMPT}\n\nHôm nay (UTC): ${today}.${system ? `\n\n${system}` : ""}`;

  try {
    const result = streamText({
      model: getChatModel(),
      messages: await convertToModelMessages(messages),
      system: systemWithDate,
      stopWhen: stepCountIs(10),
      providerOptions: {
        deepseek: {
          thinking: {
            type: thinkingEnabled ? "enabled" : "disabled",
          },
        },
      },
      tools: {
        ...frontendTools(tools ?? {}),
        get_weather: getWeatherTool,
        analyze_forex: analyzeForexTool,
        compare_forex: compareForexTool,
        show_stats: showStatsTool,
        run_demo_command: runDemoCommandTool,
      },
      onError: ({ error }) => {
        console.error(`[chat] stream error model=${DEEPSEEK_MODEL}`, error);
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
        hint: "Kiểm tra DEEPSEEK_API_KEY, network, và model id deepseek-v4-flash.",
      },
      { status: 502 },
    );
  }
}
