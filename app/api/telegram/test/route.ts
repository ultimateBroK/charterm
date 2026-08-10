import { NextRequest, NextResponse } from "next/server";
import { getTelegramChatIds, sendTelegramMessageToAll, formatTestMessage } from "@/lib/telegram/bot";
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

    const testMessage = formatTestMessage(config);
    const result = await sendTelegramMessageToAll(config.botToken, chatIds, testMessage);

    if (!result.success) {
      const errMsg = result.errors && result.errors.length > 0
        ? result.errors.join("; ")
        : "Failed to send test Telegram message";
      return NextResponse.json(
        { success: false, error: errMsg },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Test message sent to ${chatIds.length} channel(s) successfully!`,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}
