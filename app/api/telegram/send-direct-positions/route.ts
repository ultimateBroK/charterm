import { NextRequest, NextResponse } from "next/server";
import {
  getTelegramChatIds,
  sendTelegramMessageToAll,
  formatPositionStatusChartMessage,
} from "@/lib/telegram/bot";
import { getLatestMt5Result } from "@/lib/mt5/background-worker";
import { getMt5Positions } from "@/lib/mt5/service";
import type { TelegramNotificationConfig } from "@/lib/mt5/types";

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
        { success: false, error: "Bot token and Chat ID are required" },
        { status: 400 }
      );
    }

    // Fetch live MT5 data from background worker or service
    const workerResult = getLatestMt5Result();
    const positions = workerResult?.positions ?? getMt5Positions();

    // Guard: refuse to send mock/demo data if live worker has not initialized
    if (!workerResult?.account) {
      return NextResponse.json(
        {
          success: false,
          error:
            "No live MT5 data available yet. Please wait for the background worker to poll at least once.",
        },
        { status: 503 }
      );
    }

    if (!positions || positions.length === 0) {
      return NextResponse.json({
        success: true,
        message:
          config.language === "vi"
            ? "Không có vị thế nào đang mở để đẩy thông báo."
            : "No open positions available to push.",
      });
    }

    let successCount = 0;
    const errors: string[] = [];

    // Send position status report message for each open position individually
    for (let i = 0; i < positions.length; i++) {
      const pos = positions[i];
      if (i > 0) {
        // Enforce rate limiting between position alerts
        await new Promise((r) => setTimeout(r, 1200));
      }

      const alertMessage = formatPositionStatusChartMessage(config, pos);
      const res = await sendTelegramMessageToAll(config.botToken, chatIds, alertMessage);

      if (res.success) {
        successCount++;
      } else if (res.errors && res.errors.length > 0) {
        errors.push(`Ticket #${pos.ticket}: ${res.errors.join("; ")}`);
      }
    }

    if (successCount === 0 && errors.length > 0) {
      return NextResponse.json(
        { success: false, error: errors.join(" | ") },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message:
        config.language === "vi"
          ? `Đã đẩy trực tiếp ${successCount}/${positions.length} vị thế đang mở tới ${chatIds.length} kênh Telegram!`
          : `Direct trade alerts pushed for ${successCount}/${positions.length} position(s) to ${chatIds.length} Telegram channel(s)!`,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}
