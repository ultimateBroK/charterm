import { NextRequest, NextResponse } from "next/server";
import { sendTelegramMessage, formatTestMessage } from "@/lib/telegram/bot";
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

    const testMessage = formatTestMessage(config);
    const result = await sendTelegramMessage(config.botToken, config.chatId, testMessage);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error || "Failed to send test Telegram message" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Test message sent to Telegram successfully!",
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}
