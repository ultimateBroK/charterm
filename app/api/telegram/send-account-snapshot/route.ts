import { NextRequest, NextResponse } from "next/server";
import {
  sendTelegramPhotoToAll,
  sendTelegramMessageToAll,
  formatAccountSnapshotGrowthMessage,
} from "@/lib/telegram/bot";
import { calculateTradingOverview } from "@/lib/mt5/analytics";
import { renderGrowthChartPng } from "@/lib/telegram/growth-chart-renderer";
import { MOCK_DEMO_ACCOUNT, MOCK_DEMO_HISTORY, MOCK_DEMO_POSITIONS } from "@/lib/mt5/mock-data";
import { resolveTelegramRouteParams, getLiveWorkerAccountOrPoll } from "@/lib/telegram/route-helpers";
import { verifyLanAccess, forbiddenResponse } from "@/lib/auth/api-guard";

export async function POST(req: NextRequest) {
  const auth = verifyLanAccess(req);
  if (!auth.authorized) {
    return forbiddenResponse("Thao tác Telegram yêu cầu localhost hoặc LAN PIN.");
  }

  try {
    const body = await req.json();
    const { config, chatIds, errorResponse } = resolveTelegramRouteParams(body);
    if (errorResponse) return errorResponse;

    const demo: boolean = body.demo === true;
    let account = undefined;
    let positions = [];
    let history = [];

    if (demo) {
      account = MOCK_DEMO_ACCOUNT;
      positions = MOCK_DEMO_POSITIONS;
      history = MOCK_DEMO_HISTORY;
    } else {
      const { workerResult, errorResponse: workerError } = await getLiveWorkerAccountOrPoll(config);
      if (workerError || !workerResult?.account) {
        return workerError || NextResponse.json({ ok: false, error: "MT5 Unavailable" }, { status: 503 });
      }

      account = workerResult.account;
      positions = workerResult.positions ?? [];
      history = workerResult.history ?? [];
    }

    const overview = calculateTradingOverview(history, positions, account);
    const caption = formatAccountSnapshotGrowthMessage(config, account, overview, positions, history);

    let result;
    try {
      const pngBuffer = await renderGrowthChartPng({
        account,
        overview,
        language: config.language || "vi",
      });
      result = await sendTelegramPhotoToAll(config.botToken, chatIds, pngBuffer, caption);
    } catch (renderErr) {
      console.warn("[send-account-snapshot] Chart render fallback to text:", renderErr);
      result = await sendTelegramMessageToAll(config.botToken, chatIds, caption);
    }

    if (result.success) {
      return NextResponse.json({
        ok: true,
        success: true,
        message:
          config.language === "vi"
            ? `Đã gửi báo cáo toàn diện & biểu đồ tăng trưởng tới ${chatIds.length} kênh Telegram!`
            : `Account snapshot & growth report sent to ${chatIds.length} Telegram channel(s)!`,
      });
    }

    const errMsg =
      result.errors && result.errors.length > 0
        ? result.errors.join("; ")
        : "Failed to send Telegram message";

    return NextResponse.json(
      { ok: false, success: false, error: errMsg, code: "TELEGRAM_SEND_FAILED" },
      { status: 500 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { ok: false, success: false, error: error?.message || "Internal server error", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
