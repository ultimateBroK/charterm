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

const SYSTEM_PROMPT = `Bạn là trợ lý chat lab (assistant-ui + tool-ui + DeepSeek).

Tools:
1) get_weather — thời tiết Open-Meteo. Bắt buộc khi hỏi thời tiết/nhiệt độ/dự báo. Không bịa số.
2) analyze_forex — phân tích 1 cặp qua Dukascopy OHLC + candle chart + stats.
   Majors: EURUSD, GBPUSD, USDJPY, USDCHF, AUDUSD, USDCAD, NZDUSD.
   Crosses: EURGBP, EURJPY, GBPJPY. Metals: XAUUSD, XAGUSD. Index: DXY.
   Mặc định chart nến (candle). Dùng khi hỏi giá, trend, biến động, chart.
3) compare_forex — so sánh 2–4 cặp trên chart chuẩn hoá (base 100).
4) show_stats — stats demo lab (metrics giả).
5) run_demo_command — terminal demo (KHÔNG chạy shell thật).

Quy tắc:
- Không bịa giá forex; luôn gọi tool Dukascopy khi phân tích giá.
- Sau tool: tóm tắt 1–3 câu; widget/chart là nguồn chính.
- Ưu tiên tiếng Việt nếu user dùng tiếng Việt.`;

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

  try {
    const result = streamText({
      model: getChatModel(),
      messages: await convertToModelMessages(messages),
      system: system ? `${SYSTEM_PROMPT}\n\n${system}` : SYSTEM_PROMPT,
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
        // Surface real tool/stream errors in logs; keep client message short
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
