import { z } from "zod";
import { createApiHandler } from "@/lib/api/handler";
import { apiError } from "@/lib/api/response";
import { forbiddenResponse, verifyLanAccess } from "@/lib/auth/api-guard";
import { clearProprSnapshotCache } from "@/lib/propr/account-service";
import { createProprClient, ProprApiError } from "@/lib/propr/client";
import { loadProprCredentials } from "@/lib/propr/runtime-config";
import { resolveProprAsset } from "@/lib/propr/symbol-map";
import { generateUlid } from "@/lib/propr/ulid";

const CancelOrCloseSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("cancel"),
    accountId: z.string().trim().min(1),
    orderId: z.string().trim().min(1),
  }),
  z.object({
    action: z.literal("close_position"),
    accountId: z.string().trim().min(1),
    asset: z.string().trim().min(1),
    positionSide: z.enum(["long", "short"]),
    quantity: z
      .string()
      .trim()
      .refine((v) => Number.isFinite(Number(v)) && Number(v) > 0, "quantity must be > 0"),
  }),
]);

export const POST = createApiHandler({
  schema: CancelOrCloseSchema,
  source: "body",
  handler: async (body, req) => {
    const auth = verifyLanAccess(req);
    if (!auth.authorized) {
      return forbiddenResponse("Thao tác hủy/đóng lệnh Propr yêu cầu localhost hoặc LAN PIN.");
    }

    const creds = loadProprCredentials();
    if (!creds) {
      return apiError("Chưa cấu hình Propr API Key.", "PROPR_NOT_CONFIGURED", 400);
    }

    const client = createProprClient(creds);

    try {
      if (body.action === "cancel") {
        const cancelled = await client.cancelOrder(body.accountId, body.orderId);
        clearProprSnapshotCache();
        return {
          action: "cancel",
          order: cancelled,
          alreadyClosed: false,
        };
      }

      // Close position safely: always enforce reduceOnly: true & closePosition: true
      const assetMeta = resolveProprAsset(body.asset);
      const closeSide = body.positionSide === "long" ? "sell" : "buy";
      const result = await client.createOrders(body.accountId, [
        {
          accountId: body.accountId,
          intentId: generateUlid(),
          exchange: "hyperliquid",
          productType: "perp",
          type: "market",
          side: closeSide,
          positionSide: body.positionSide,
          timeInForce: "IOC",
          asset: assetMeta.asset,
          base: assetMeta.base,
          quote: assetMeta.quote,
          quantity: body.quantity,
          reduceOnly: true,
          closePosition: true,
        },
      ]);
      clearProprSnapshotCache();
      return {
        action: "close_position",
        orders: result.data ?? [],
      };
    } catch (err) {
      if (err instanceof ProprApiError) {
        if (body.action === "cancel" && err.isOrderAlreadyClosed) {
          clearProprSnapshotCache();
          return {
            action: "cancel",
            order: null,
            alreadyClosed: true,
          };
        }
        return apiError(
          `Propr API error (HTTP ${err.status}): ${err.message}`,
          "PROPR_CANCEL_FAILED",
          err.status >= 400 && err.status < 500 ? err.status : 502,
        );
      }
      throw err;
    }
  },
});
