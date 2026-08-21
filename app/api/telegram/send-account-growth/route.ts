import { NextRequest, NextResponse } from "next/server";
import type { TelegramNotificationConfig } from "@/lib/mt5/types";
import {
  getTelegramChatIds,
  sendTelegramPhotoToAll,
  formatAccountGrowthMessage,
} from "@/lib/telegram/bot";
import { getLatestMt5Result, pollMt5Once } from "@/lib/mt5/background-worker";
import { calculateTradingOverview } from "@/lib/mt5/analytics";
import { renderGrowthChartPng } from "@/lib/telegram/growth-chart-renderer";

import { MOCK_DEMO_ACCOUNT, MOCK_DEMO_HISTORY, MOCK_DEMO_POSITIONS } from "@/lib/mt5/mock-data";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const config: TelegramNotificationConfig = body.config || body;
    const targetChatIds: string[] | undefined = body.targetChatIds;
    const targetChatId: string | undefined = body.targetChatId;
    const demo: boolean = body.demo === true;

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

    let account = undefined;
    let positions = [];
    let history = [];

    if (demo) {
      account = MOCK_DEMO_ACCOUNT;
      positions = MOCK_DEMO_POSITIONS;
      history = MOCK_DEMO_HISTORY;
    } else {
      // Fetch MT5 live data from background worker or on-demand poll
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
                : "Unable to connect to MT5 MCP Terminal. Please verify MT5 terminal & MCP Server are running.",
          },
          { status: 503 }
        );
      }

      account = workerResult.account;
      positions = workerResult.positions ?? [];
      history = workerResult.history ?? [];
    }

    // Calculate detailed trading metrics and equity curve
    const overview = calculateTradingOverview(history, positions, account);

    // Render SVG -> PNG image buffer for the account growth chart
    const pngBuffer = await renderGrowthChartPng({
      account,
      overview,
      language: config.language || "vi",
    });

    // Format rich HTML caption
    const caption = formatAccountGrowthMessage(config, account, overview);

    // Broadcast photo to specified Telegram channels
    const result = await sendTelegramPhotoToAll(config.botToken, chatIds, pngBuffer, caption);

    if (result.success) {
      return NextResponse.json({
        success: true,
        message:
          config.language === "vi"
            ? `Đã gửi biểu đồ đường tăng trưởng tài khoản tới ${chatIds.length} kênh Telegram!`
            : `Account growth chart sent to ${chatIds.length} Telegram channel(s)!`,
      });
    }

    const errMsg =
      result.errors && result.errors.length > 0
        ? result.errors.join("; ")
        : "Failed to send account growth chart photo";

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
