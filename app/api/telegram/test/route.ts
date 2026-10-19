import { sendTelegramMessageToAll, formatTestMessage } from "@/lib/telegram/bot";
import { resolveTelegramRouteParams } from "@/lib/telegram/route-helpers";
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

    const testMessage = formatTestMessage(config);
    const result = await sendTelegramMessageToAll(config.botToken, chatIds, testMessage);

    if (!result.success) {
      const errMsg =
        result.errors && result.errors.length > 0
          ? result.errors.join("; ")
          : "Failed to send test Telegram message";
      return Response.json(
        { ok: false, success: false, error: errMsg, code: "TELEGRAM_SEND_FAILED" },
        { status: 500 }
      );
    }

    return Response.json({
      ok: true,
      success: true,
      message: `Test message sent to ${chatIds.length} channel(s) successfully!`,
    });
  } catch (error: any) {
    return Response.json(
      { ok: false, success: false, error: error?.message || "Internal server error", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
