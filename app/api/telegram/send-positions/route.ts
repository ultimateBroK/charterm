import { sendTelegramMessageToAll, formatOpenPositionsSummaryMessage } from "@/lib/telegram/bot";
import { resolveTelegramRouteParams, getLiveWorkerAccountOrPoll } from "@/lib/telegram/route-helpers";
import { verifyLanAccess, forbiddenResponse } from "@/lib/auth/api-guard";

export async function POST(req: Request) {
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
      return workerError || Response.json({ ok: false, error: "MT5 Unavailable" }, { status: 503 });
    }

    const account = workerResult.account;
    const positions = workerResult.positions ?? [];

    const summaryMessage = formatOpenPositionsSummaryMessage(config, account, positions);
    const result = await sendTelegramMessageToAll(config.botToken, chatIds, summaryMessage);

    if (!result.success) {
      const errMsg =
        result.errors && result.errors.length > 0
          ? result.errors.join("; ")
          : "Failed to send open positions summary";
      return Response.json(
        { ok: false, success: false, error: errMsg, code: "TELEGRAM_SEND_FAILED" },
        { status: 500 }
      );
    }

    return Response.json({
      ok: true,
      success: true,
      message: `Open positions summary sent to ${chatIds.length} channel(s)!`,
    });
  } catch (error: any) {
    return Response.json(
      { ok: false, success: false, error: error?.message || "Internal server error", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
