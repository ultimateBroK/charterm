import { NextRequest, NextResponse } from "next/server";
import { sendTelegramMessageToAll, formatAccountSnapshotMessage } from "@/lib/telegram/bot";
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

    const { workerResult, errorResponse: workerError } = await getLiveWorkerAccountOrPoll(config);
    if (workerError || !workerResult?.account) {
      return workerError || NextResponse.json({ ok: false, error: "MT5 Unavailable" }, { status: 503 });
    }

    const account = workerResult.account;
    const positions = workerResult.positions ?? [];
    const history = workerResult.history ?? [];

    const msg = formatAccountSnapshotMessage(config, account, positions, history);
    const result = await sendTelegramMessageToAll(config.botToken, chatIds, msg);

    if (result.success) {
      return NextResponse.json({
        ok: true,
        success: true,
        message: `Account snapshot sent to ${chatIds.length} channel(s)!`,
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
