import { NextRequest, NextResponse } from "next/server";
import { getTelegramChatIds, sendTelegramMessageToAll, formatOpenPositionsSummaryMessage } from "@/lib/telegram/bot";
import { getLatestMt5Result } from "@/lib/mt5/background-worker";
import { getMt5AccountSummary, getMt5Positions } from "@/lib/mt5/service";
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
    const result = await sendTelegramMessageToAll(config.botToken, chatIds, summaryMessage);

    if (!result.success) {
      const errMsg = result.errors && result.errors.length > 0
        ? result.errors.join("; ")
        : "Failed to send open positions summary";
      return NextResponse.json(
        { success: false, error: errMsg },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Open positions summary sent to ${chatIds.length} channel(s)!`,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}
