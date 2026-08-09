import { NextRequest, NextResponse } from "next/server";
import { sendTelegramMessage, formatOpenPositionsSummaryMessage } from "@/lib/telegram/bot";
import { getLatestMt5Result } from "@/lib/mt5/background-worker";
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

    // Prefer live data from the background worker cache (same pattern as send-account-snapshot)
    const workerResult = getLatestMt5Result();
    const account = workerResult?.account ?? getMt5AccountSummary();
    const positions = workerResult?.positions ?? getMt5Positions();

    // Guard: refuse to send mock/demo data as if it were live
    if (!workerResult?.account) {
      return NextResponse.json(
        {
          success: false,
          error: "No live MT5 data available yet. Please wait for the background worker to poll at least once.",
        },
        { status: 503 }
      );
    }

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
