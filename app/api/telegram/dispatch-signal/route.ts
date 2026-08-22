import { NextResponse } from "next/server";
import type { TelegramNotificationConfig } from "@/lib/mt5/types";
import { DEFAULT_TELEGRAM_CONFIG } from "@/lib/mt5/types";
import type { AutoSignalConfig } from "@/lib/signals/config";
import { DEFAULT_AUTO_SIGNAL_CONFIG } from "@/lib/signals/config";
import { dispatchSignalForSymbol, scanAndDispatchAutoSignals } from "@/lib/signals/dispatcher";
import { resolveTelegramRouteParams } from "@/lib/telegram/route-helpers";
import { verifyLanAccess, forbiddenResponse } from "@/lib/auth/api-guard";

export async function POST(req: Request) {
  const auth = verifyLanAccess(req);
  if (!auth.authorized) {
    return forbiddenResponse("Thao tác Telegram yêu cầu localhost hoặc LAN PIN.");
  }

  try {
    const body = await req.json();
    const telegramConfig: TelegramNotificationConfig = {
      ...DEFAULT_TELEGRAM_CONFIG,
      ...(body.config || {}),
    };

    const targetChatIds: string[] =
      Array.isArray(body.targetChatIds) && body.targetChatIds.length > 0
        ? body.targetChatIds
        : telegramConfig.activeChatIds && telegramConfig.activeChatIds.length > 0
        ? telegramConfig.activeChatIds
        : telegramConfig.chatIds && telegramConfig.chatIds.length > 0
        ? telegramConfig.chatIds
        : [telegramConfig.chatId];

    const autoConfig: AutoSignalConfig = {
      ...DEFAULT_AUTO_SIGNAL_CONFIG,
      enabled: telegramConfig.autoSignalEnabled ?? DEFAULT_AUTO_SIGNAL_CONFIG.enabled,
      selectedPairs: telegramConfig.autoSignalPairs ?? DEFAULT_AUTO_SIGNAL_CONFIG.selectedPairs,
      timeframe: telegramConfig.autoSignalTimeframe ?? DEFAULT_AUTO_SIGNAL_CONFIG.timeframe,
      minConfluenceScore: telegramConfig.autoSignalMinScore ?? DEFAULT_AUTO_SIGNAL_CONFIG.minConfluenceScore,
      sendChart: telegramConfig.autoSignalSendChart ?? DEFAULT_AUTO_SIGNAL_CONFIG.sendChart,
      scanIntervalMinutes: telegramConfig.autoSignalIntervalMinutes ?? DEFAULT_AUTO_SIGNAL_CONFIG.scanIntervalMinutes,
      ...(body.autoConfig || {}),
    };

    const mode = body.mode || "scan_all";
    const singleSymbol = body.symbol;

    if (mode === "single" && singleSymbol) {
      const res = await dispatchSignalForSymbol(
        singleSymbol,
        autoConfig,
        telegramConfig,
        targetChatIds,
      );

      return NextResponse.json({
        ok: true,
        success: res.dispatched,
        results: [res],
        message: res.dispatched
          ? `Đã phát tín hiệu thành công cho ${singleSymbol}!`
          : res.reason || res.error || `Không phát tín hiệu cho ${singleSymbol}`,
      });
    }

    const results = await scanAndDispatchAutoSignals(
      autoConfig,
      telegramConfig,
      targetChatIds,
    );

    const dispatchedCount = results.filter((r) => r.dispatched).length;

    return NextResponse.json({
      ok: true,
      success: dispatchedCount > 0,
      results,
      message:
        dispatchedCount > 0
          ? `Đã tự động phát thành công ${dispatchedCount}/${results.length} tín hiệu cặp giao dịch!`
          : `Quét ${results.length} cặp thành công. Không có tín hiệu nào vượt ngưỡng điểm đồng thuận (${autoConfig.minConfluenceScore}%).`,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        ok: false,
        success: false,
        error: err?.message || "Lỗi xử lý API bắn tín hiệu tự động",
        code: "INTERNAL_ERROR",
      },
      { status: 500 },
    );
  }
}
