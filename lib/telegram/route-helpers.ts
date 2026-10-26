import { getTelegramChatIds } from "./bot";
import { getLatestMt5Result, pollMt5Once } from "@/lib/mt5/background-worker";
import { loadRuntimeMcpConfig } from "@/lib/mt5/runtime-config";
import type { TelegramNotificationConfig } from "@/lib/mt5/types";

export type ResolvedTelegramRouteParams = {
  config: TelegramNotificationConfig;
  chatIds: string[];
  errorResponse?: Response;
};

export function resolveTelegramRouteParams(
  body: any
): ResolvedTelegramRouteParams {
  const runtimeConfig = loadRuntimeMcpConfig();
  const serverTg = runtimeConfig.telegramConfig || ({} as Partial<TelegramNotificationConfig>);

  const rawConfig = body.config || body;
  const config: TelegramNotificationConfig = {
    ...serverTg,
    ...rawConfig,
  };
  const targetChatIds: string[] | undefined = body.targetChatIds;
  const targetChatId: string | undefined = body.targetChatId;

  let chatIds = config ? getTelegramChatIds(config) : [];
  if (Array.isArray(targetChatIds) && targetChatIds.length > 0) {
    chatIds = targetChatIds
      .map((c) => String(c).trim())
      .filter((c) => c.length > 0);
  } else if (
    targetChatId &&
    targetChatId.trim().length > 0 &&
    targetChatId !== "all"
  ) {
    chatIds = [targetChatId.trim()];
  }

  chatIds = Array.from(
    new Set(chatIds.map((c) => String(c).trim()).filter((c) => c.length > 0))
  );

  if (!config || !config.botToken || chatIds.length === 0) {
    const isVi = config?.language === "vi";
    return {
      config,
      chatIds: [],
      errorResponse: Response.json(
        {
          ok: false,
          success: false,
          error: isVi
            ? "Vui lòng nhập Telegram Bot Token và ít nhất 1 Chat ID hợp lệ."
            : "Bot token and Chat ID are required.",
          code: "VALIDATION_ERROR",
        },
        { status: 400 }
      ),
    };
  }

  return { config, chatIds };
}

export async function getLiveWorkerAccountOrPoll(
  config?: TelegramNotificationConfig
): Promise<{
  workerResult?: NonNullable<ReturnType<typeof getLatestMt5Result>>;
  errorResponse?: Response;
}> {
  let workerResult = getLatestMt5Result();
  if (!workerResult?.account) {
    workerResult = await pollMt5Once();
  }

  if (!workerResult?.account) {
    const isVi = config?.language === "vi";
    return {
      errorResponse: Response.json(
        {
          ok: false,
          success: false,
          error: isVi
            ? "Không kết nối được với MT5 MCP Terminal (http://127.0.0.1:22345/mcp). Vui lòng đảm bảo ứng dụng MT5 đang mở và MCP Server đang hoạt động."
            : "Unable to connect to MT5 MCP Terminal (http://127.0.0.1:22345/mcp). Please verify MT5 terminal & MCP Server are running.",
          code: "UPSTREAM_UNAVAILABLE",
        },
        { status: 503 }
      ),
    };
  }

  return { workerResult };
}
