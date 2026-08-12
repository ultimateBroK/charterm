import { NextRequest, NextResponse } from "next/server";
import type { TelegramNotificationConfig } from "@/lib/mt5/types";
import {
  getTelegramChatIds,
  sendTelegramMessageToAll,
  formatAccountSnapshotMessage,
} from "@/lib/telegram/bot";
import { getLatestMt5Result, pollMt5Once } from "@/lib/mt5/background-worker";
import {
  getMt5AccountSummary,
  getMt5Positions,
  getMt5History,
} from "@/lib/mt5/service";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const config: TelegramNotificationConfig = body.config || body;
    const targetChatIds: string[] | undefined = body.targetChatIds;
    const targetChatId: string | undefined = body.targetChatId;

    let chatIds = config ? getTelegramChatIds(config) : [];
    if (Array.isArray(targetChatIds) && targetChatIds.length > 0) {
      chatIds = targetChatIds.map((c) => String(c).trim()).filter((c) => c.length > 0);
    } else if (targetChatId && targetChatId.trim().length > 0 && targetChatId !== "all") {
      chatIds = [targetChatId.trim()];
    }

    if (!config || !config.botToken || chatIds.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error:
            config?.language === "vi"
              ? "Vui lòng nhập Telegram Bot Token và ít nhất 1 Chat ID hợp lệ."
              : "Missing botToken or chatId.",
        },
        { status: 400 }
      );
    }

    // Prefer live data from the background worker cache; poll on demand if missing
    let workerResult = getLatestMt5Result();
    if (!workerResult?.account) {
      workerResult = await pollMt5Once();
    }

    if (!workerResult?.account) {
      return NextResponse.json(
        {
          success: false,
          error:
            config.language === "vi"
              ? "Không kết nối được với MT5 MCP Terminal (http://127.0.0.1:22345/mcp). Vui lòng đảm bảo ứng dụng MT5 đang mở và MCP Server đang hoạt động."
              : "Unable to connect to MT5 MCP Terminal (http://127.0.0.1:22345/mcp). Please verify MT5 terminal & MCP Server are running.",
        },
        { status: 503 }
      );
    }

    const account = workerResult.account;
    const positions = workerResult.positions ?? [];
    const history = workerResult.history ?? [];

    const msg = formatAccountSnapshotMessage(config, account, positions, history);
    const result = await sendTelegramMessageToAll(config.botToken, chatIds, msg);

    if (result.success) {
      return NextResponse.json({
        success: true,
        message: `Account snapshot sent to ${chatIds.length} channel(s)!`,
      });
    }

    const errMsg = result.errors && result.errors.length > 0
      ? result.errors.join("; ")
      : "Failed to send Telegram message";

    return NextResponse.json(
      { success: false, error: errMsg },
      { status: 500 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}
