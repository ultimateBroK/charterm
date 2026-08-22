import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { processMt5WebhookPayload } from "@/lib/mt5/service";
import { verifyWebhookSecret, unauthorizedResponse } from "@/lib/auth/api-guard";
import { validateBody } from "@/lib/api/validate";
import type { Mt5WebhookPayload, TelegramNotificationConfig } from "@/lib/mt5/types";

const Mt5WebhookPayloadSchema = z.object({
  account: z.object({
    login: z.number().or(z.string().transform(Number)),
    name: z.string().optional(),
    server: z.string().optional(),
    currency: z.string().optional(),
    leverage: z.number().optional(),
    balance: z.number(),
    equity: z.number(),
    margin: z.number().optional(),
    freeMargin: z.number().optional(),
    marginLevel: z.number().optional(),
    profit: z.number().optional(),
  }),
  positions: z.array(z.any()).optional(),
  history: z.array(z.any()).optional(),
  terminalTime: z.string().optional(),
  serverOffsetHours: z.number().optional(),
});

export async function POST(req: NextRequest) {
  // Webhook secret / authentication check
  if (!verifyWebhookSecret(req)) {
    return unauthorizedResponse("Invalid webhook secret or unauthorized request.");
  }

  const validation = await validateBody(req, Mt5WebhookPayloadSchema);
  if (!validation.success) {
    return validation.response;
  }

  const payload = validation.data as Mt5WebhookPayload;

  try {
    // Optional Telegram config passed in headers or body
    let telegramConfig: TelegramNotificationConfig | undefined = undefined;
    const configHeader = req.headers.get("x-telegram-config");
    if (configHeader) {
      try {
        telegramConfig = JSON.parse(configHeader);
      } catch (e) {
        // ignore parse error
      }
    }

    const result = await processMt5WebhookPayload(payload, telegramConfig);

    return NextResponse.json({
      ok: true,
      success: true,
      message: "MT5 Account sync successfully",
      stats: result,
    });
  } catch (error: any) {
    return NextResponse.json(
      { ok: false, success: false, error: error?.message || "Webhook processing failed", code: "WEBHOOK_FAILED" },
      { status: 500 }
    );
  }
}
