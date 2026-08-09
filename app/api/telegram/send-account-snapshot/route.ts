import { NextRequest, NextResponse } from "next/server";
import type { TelegramNotificationConfig } from "@/lib/mt5/types";
import {
  sendTelegramMessage,
  formatAccountSnapshotMessage,
} from "@/lib/telegram/bot";
import { getLatestMt5Result } from "@/lib/mt5/background-worker";
import {
  getMt5AccountSummary,
  getMt5Positions,
  getMt5History,
} from "@/lib/mt5/service";

export async function POST(req: NextRequest) {
  try {
    const config: TelegramNotificationConfig = await req.json();

    if (!config.botToken || !config.chatId) {
      return NextResponse.json(
        { success: false, error: "Missing botToken or chatId" },
        { status: 400 }
      );
    }

    // Prefer live data from the background worker cache
    const workerResult = getLatestMt5Result();
    const account = workerResult?.account ?? getMt5AccountSummary();
    const positions = workerResult?.positions ?? getMt5Positions();
    const history = workerResult?.history ?? getMt5History();

    const msg = formatAccountSnapshotMessage(config, account, positions, history);
    const result = await sendTelegramMessage(config.botToken, config.chatId, msg);

    if (result.success) {
      return NextResponse.json({ success: true });
    }

    return NextResponse.json(
      { success: false, error: result.error || "Failed to send Telegram message" },
      { status: 500 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}
