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

import { getChatModel } from "@/lib/ai/model";
import { getWeatherTool } from "@/lib/tools/get-weather";

export const maxDuration = 60;

const SYSTEM_PROMPT = `Bạn là trợ lý chat hữu ích trong lab UI (assistant-ui + tool-ui).

Khi người dùng hỏi về thời tiết, nhiệt độ, mưa, hay dự báo:
- BẮT BUỘC gọi tool get_weather với tên địa điểm.
- Không bịa số liệu thời tiết.
- Sau khi tool trả về, tóm tắt ngắn 1–3 câu bằng tiếng Việt (hoặc ngôn ngữ user), widget UI sẽ hiển thị chi tiết.

Nếu tool trả về error, xin lỗi và gợi ý thử tên thành phố khác.
Trả lời các câu hỏi khác bình thường, ngắn gọn, rõ ràng.`;

export async function POST(req: Request) {
  if (!process.env.DEEPSEEK_API_KEY) {
    return new Response(
      JSON.stringify({
        error:
          "Missing DEEPSEEK_API_KEY. Copy .env.example → .env.local and set your key.",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }

  const {
    messages,
    system,
    tools,
  }: {
    messages: UIMessage[];
    system?: string;
    tools?: Record<string, { description?: string; parameters: JSONSchema7 }>;
  } = await req.json();

  const result = streamText({
    model: getChatModel(),
    messages: await convertToModelMessages(messages),
    system: system ? `${SYSTEM_PROMPT}\n\n${system}` : SYSTEM_PROMPT,
    stopWhen: stepCountIs(8),
    // Prefer non-thinking for snappy tool demos; override via env if needed.
    providerOptions: {
      deepseek: {
        thinking: {
          type:
            process.env.DEEPSEEK_THINKING === "enabled"
              ? "enabled"
              : "disabled",
        },
      },
    },
    tools: {
      ...frontendTools(tools ?? {}),
      get_weather: getWeatherTool,
    },
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({ stream: result.stream }),
  });
}
