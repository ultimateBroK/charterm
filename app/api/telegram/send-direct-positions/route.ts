import { NextRequest, NextResponse } from "next/server";
import { sendTelegramMessageToAll, formatPositionStatusChartMessage } from "@/lib/telegram/bot";
import { resolveTelegramRouteParams, getLiveWorkerAccountOrPoll } from "@/lib/telegram/route-helpers";
import { verifyLanAccess, forbiddenResponse } from "@/lib/auth/api-guard";
import { getMt5Positions } from "@/lib/mt5/service";

export async function POST(req: NextRequest) {
  const auth = verifyLanAccess(req);
  if (!auth.authorized) {
    return forbiddenResponse("Thao tác Telegram yêu cầu localhost hoặc LAN PIN.");
  }

  try {
    const body = await req.json();
    const { config, chatIds, errorResponse } = resolveTelegramRouteParams(body);
    if (errorResponse) return errorResponse;

    const { workerResult, errorResponse: workerError } = await getLiveWorkerAccountOrPoll(config);
    if (workerError || !workerResult?.account) {
      return workerError || NextResponse.json({ ok: false, error: "MT5 Unavailable" }, { status: 503 });
    }

    const positions = workerResult.positions ?? getMt5Positions();

    if (!positions || positions.length === 0) {
      return NextResponse.json({
        ok: true,
        success: true,
        message:
          config.language === "vi"
            ? "Không có vị thế nào đang mở để đẩy thông báo."
            : "No open positions available to push.",
      });
    }

    let successCount = 0;
    const errors: string[] = [];
    const account = workerResult.account;

    for (let i = 0; i < positions.length; i++) {
      const pos = positions[i];
      const sameSymbolPositions = positions.filter((p) => p.symbol === pos.symbol);
      if (i > 0) {
        await new Promise((r) => setTimeout(r, 1200));
      }

      const alertMessage = formatPositionStatusChartMessage(config, pos, {
        index: i + 1,
        total: positions.length,
        account,
        symbolPositions: sameSymbolPositions,
        allPositions: positions,
      });
      const res = await sendTelegramMessageToAll(config.botToken, chatIds, alertMessage);

      if (res.success) {
        successCount++;
      } else if (res.errors && res.errors.length > 0) {
        errors.push(`Ticket #${pos.ticket}: ${res.errors.join("; ")}`);
      }
    }

    if (successCount === 0 && errors.length > 0) {
      return NextResponse.json(
        { ok: false, success: false, error: errors.join(" | "), code: "TELEGRAM_SEND_FAILED" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      success: true,
      message:
        config.language === "vi"
          ? `Đã đẩy trực tiếp ${successCount}/${positions.length} vị thế đang mở tới ${chatIds.length} kênh Telegram!`
          : `Direct trade alerts pushed for ${successCount}/${positions.length} position(s) to ${chatIds.length} Telegram channel(s)!`,
    });
  } catch (error: any) {
    return NextResponse.json(
      { ok: false, success: false, error: error?.message || "Internal server error", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
