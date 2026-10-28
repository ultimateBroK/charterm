import { z } from "zod";
import { processMt5WebhookPayload } from "@/lib/mt5/service";
import { verifyWebhookSecret, unauthorizedResponse } from "@/lib/auth/api-guard";
import { validateBody } from "@/lib/api/validate";
import type { Mt5WebhookPayload } from "@/lib/mt5/types";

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

export async function POST(req: Request) {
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
    // Webhook is a data-inject endpoint only. Telegram notifications are the
    // background worker's exclusive responsibility — passing telegramConfig here
    // would race with the worker's own send path (Bug B). Always pass undefined.
    const result = await processMt5WebhookPayload(payload, undefined);

    return Response.json({
      ok: true,
      success: true,
      message: "MT5 Account sync successfully",
      stats: result,
    });
  } catch (error: any) {
    return Response.json(
      { ok: false, success: false, error: error?.message || "Webhook processing failed", code: "WEBHOOK_FAILED" },
      { status: 500 }
    );
  }
}
