import { NextRequest, NextResponse } from "next/server";
import { sendTelegramMessage, formatOpenPositionsSummaryMessage } from "@/lib/telegram/bot";
import { getMt5AccountSummary, getMt5Positions } from "@/lib/mt5/service";
import type { TelegramNotificationConfig } from "@/lib/mt5/types";

export async function POST(req: NextRequest) {
  try {
    const config: TelegramNotificationConfig = await req.json();

    if (!config || !config.botToken || !config.chatId) {
      return NextResponse.json(
        { success: false, error: "Bot token and Chat ID are required" },
        { status: 400 }
      );
    }

    const account = getMt5AccountSummary();
    const positions = getMt5Positions();

    const summaryMessage = formatOpenPositionsSummaryMessage(config, account, positions);
    const result = await sendTelegramMessage(config.botToken, config.chatId, summaryMessage);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error || "Failed to send open positions summary" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Open positions summary sent to Telegram!",
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}
