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
import { getWeatherTool } from "@/lib/tools/get-weather";
import { runDemoCommandTool } from "@/lib/tools/run-demo-command";
import { showStatsTool } from "@/lib/tools/show-stats";

export const maxDuration = 60;

const SYSTEM_PROMPT = `Bạn là trợ lý chat hữu ích trong lab UI (assistant-ui + tool-ui).

Tools có sẵn:
1) get_weather — thời tiết thật qua Open-Meteo. BẮT BUỘC gọi khi user hỏi thời tiết/nhiệt độ/dự báo. Không bịa số liệu.
2) show_stats — hiển thị thẻ stats demo (metrics lab giả lập).
3) run_demo_command — terminal demo an toàn (KHÔNG chạy shell thật).

Sau tool result: tóm tắt ngắn 1–3 câu; UI widget hiển thị chi tiết.
Nếu tool trả error: xin lỗi và gợi ý bước tiếp.
Trả lời các câu khác bình thường, ngắn gọn, rõ ràng. Ưu tiên tiếng Việt nếu user dùng tiếng Việt.`;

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
      stopWhen: stepCountIs(8),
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
        show_stats: showStatsTool,
        run_demo_command: runDemoCommandTool,
      },
      onError: ({ error }) => {
        console.error(`[chat] stream error model=${DEEPSEEK_MODEL}`, error);
      },
    });

    return createUIMessageStreamResponse({
      stream: toUIMessageStream({ stream: result.stream }),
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
