import { forbiddenResponse, verifyLanAccess } from "@/lib/auth/api-guard";
import { fetchGateAccountSnapshot } from "@/lib/gate/account-service";
import { loadGateCredentials } from "@/lib/gate/runtime-config";
import { formatGateAccountTelegramMessage } from "@/lib/gate/telegram-formatter";
import { sendTelegramMessageToAll } from "@/lib/telegram/bot";
import { resolveTelegramRouteParams } from "@/lib/telegram/route-helpers";

export async function POST(req: Request) {
  const auth = verifyLanAccess(req);
  if (!auth.authorized) {
    return forbiddenResponse("Thao tác Telegram yêu cầu localhost hoặc LAN PIN.");
  }

  try {
    let body: Record<string, unknown> = {};
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }

    const { config, chatIds, errorResponse } = resolveTelegramRouteParams(body);
    if (errorResponse) return errorResponse;

    const creds = loadGateCredentials();
    if (!creds) {
      return Response.json(
        {
          ok: false,
          success: false,
          error: "Chưa cấu hình API Key Gate.io.",
          code: "GATE_NOT_CONFIGURED",
        },
        { status: 400 },
      );
    }

    const { snapshot, fx } = await fetchGateAccountSnapshot(creds);
    const lang = config.language === "en" ? "en" : "vi";
    const message = formatGateAccountTelegramMessage(snapshot, fx, lang);
    const result = await sendTelegramMessageToAll(config.botToken, chatIds, message);

    if (result.success) {
      return Response.json({
        ok: true,
        success: true,
        message:
          lang === "vi"
            ? `Đã gửi báo cáo tài chính Gate.io tới ${chatIds.length} kênh Telegram.`
            : `Gate.io financial report sent to ${chatIds.length} Telegram channel(s).`,
      });
    }

    return Response.json(
      {
        ok: false,
        success: false,
        error: result.errors?.join("; ") || "Failed to send Telegram report",
        code: "TELEGRAM_SEND_FAILED",
      },
      { status: 500 },
    );
  } catch (err: unknown) {
    return Response.json(
      {
        ok: false,
        success: false,
        error: err instanceof Error ? err.message : "Internal server error",
        code: "INTERNAL_ERROR",
      },
      { status: 500 },
    );
  }
}
