import { NextRequest, NextResponse } from "next/server";
import { processMt5WebhookPayload } from "@/lib/mt5/service";
import type { Mt5WebhookPayload, TelegramNotificationConfig } from "@/lib/mt5/types";

export async function POST(req: NextRequest) {
  try {
    const payload: Mt5WebhookPayload = await req.json();

    if (!payload || !payload.account) {
      return NextResponse.json(
        { success: false, error: "Invalid MT5 payload structure" },
        { status: 400 }
      );
    }

    // Optional Telegram config passed in headers or body
    let telegramConfig: TelegramNotificationConfig | undefined = undefined;
    const configHeader = req.headers.get("x-telegram-config");
    if (configHeader) {
      try {
        telegramConfig = JSON.parse(configHeader);
      } catch (e) {
        // ignore parse error
      }
    }

    const result = await processMt5WebhookPayload(payload, telegramConfig);

    return NextResponse.json({
      success: true,
      message: "MT5 Account sync successfully",
      stats: result,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Webhook processing failed" },
      { status: 500 }
    );
  }
}
