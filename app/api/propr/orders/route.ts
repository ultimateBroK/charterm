import { z } from "zod";
import { createApiHandler } from "@/lib/api/handler";
import { apiError } from "@/lib/api/response";
import { forbiddenResponse, verifyLanAccess } from "@/lib/auth/api-guard";
import { clearProprSnapshotCache } from "@/lib/propr/account-service";
import { createProprClient, ProprApiError } from "@/lib/propr/client";
import {
  buildProprOrderBatch,
  buildProprPositionTpSlBatch,
} from "@/lib/propr/order-builder";
import { loadProprCredentials } from "@/lib/propr/runtime-config";
import { resolveProprAsset } from "@/lib/propr/symbol-map";
import { createProprTradingClient } from "@/lib/propr/trading-client";

const ConditionalLegSchema = z.object({
  kind: z.enum(["tp", "sl"]),
  triggerPrice: z.number().positive(),
  limitPrice: z.number().positive().nullable().optional(),
  quantity: z.number().positive(),
});

const CreateOrderBodySchema = z.object({
  accountId: z.string().trim().min(1, "Thiếu accountId Propr."),
  symbol: z.string().trim().min(1, "Thiếu symbol / asset."),
  orderKind: z.enum(["market", "limit", "chase"]),
  side: z.enum(["buy", "sell"]),
  quantity: z.number().positive("Khối lượng lệnh phải lớn hơn 0."),
  limitPrice: z.number().positive().nullable().optional(),
  markPrice: z.number().positive().nullable().optional(),
  timeInForce: z.enum(["GTC", "IOC", "FOK", "GTX"]).optional(),
  reduceOnly: z.boolean().optional(),
  closePosition: z.boolean().optional(),
  positionId: z.string().trim().nullable().optional(),
  conditionalLegs: z.array(ConditionalLegSchema).max(10).optional(),
});

const CancelOrderQuerySchema = z
  .object({
    accountId: z.string().trim().min(1),
    orderId: z.string().trim().optional(),
    all: z.enum(["0", "1", "true", "false"]).optional(),
    symbol: z.string().trim().optional(),
  })
  .refine((v) => Boolean(v.orderId) || v.all === "1" || v.all === "true", {
    message: "Cần orderId hoặc all=1 để hủy lệnh Propr.",
  });

const UpdatePositionTpSlSchema = z.object({
  accountId: z.string().trim().min(1, "Thiếu accountId Propr."),
  symbol: z.string().trim().min(1, "Thiếu symbol / asset."),
  positionId: z.string().trim().min(1, "Thiếu positionId Propr."),
  positionSide: z.enum(["long", "short"]),
  quantity: z.number().positive("Khối lượng vị thế phải lớn hơn 0."),
  tpPrice: z.number().positive().nullable().optional(),
  slPrice: z.number().positive().nullable().optional(),
  conditionalLegs: z.array(ConditionalLegSchema).max(10).optional(),
  markPrice: z.number().positive().nullable().optional(),
});

export const POST = createApiHandler({
  schema: CreateOrderBodySchema,
  source: "body",
  handler: async (body, req) => {
    const auth = verifyLanAccess(req);
    if (!auth.authorized) {
      return forbiddenResponse("Đặt lệnh Propr yêu cầu localhost hoặc LAN PIN.");
    }

    const creds = loadProprCredentials();
    if (!creds) {
      return apiError(
        "Propr API Key chưa được cấu hình.",
        "PROPR_NOT_CONFIGURED",
        400,
      );
    }

    try {
      const payload = buildProprOrderBatch({
        accountId: body.accountId,
        symbolOrAsset: body.symbol,
        orderKind: body.orderKind,
        side: body.side,
        quantity: body.quantity,
        limitPrice: body.limitPrice,
        markPrice: body.markPrice,
        timeInForce: body.timeInForce,
        reduceOnly: body.reduceOnly,
        closePosition: body.closePosition,
        positionId: body.positionId,
        conditionalLegs: body.conditionalLegs,
      });

      const client = createProprTradingClient(creds);
      const res = await client.createOrders(body.accountId, payload);
      clearProprSnapshotCache();
      return {
        orders: res.data ?? [],
        orderGroupId: payload.orderGroupId ?? null,
      };
    } catch (err) {
      if (err instanceof ProprApiError) {
        return apiError(
          `Propr order rejected (${err.status}): ${err.message}`,
          err.isUnauthorized ? "PROPR_UNAUTHORIZED" : "PROPR_ORDER_REJECTED",
          err.status >= 400 && err.status < 500 ? err.status : 502,
        );
      }
      if (err instanceof Error) {
        return apiError(err.message, "PROPR_ORDER_INVALID", 400);
      }
      throw err;
    }
  },
});

export const DELETE = createApiHandler({
  schema: CancelOrderQuerySchema,
  source: "query",
  handler: async (query, req) => {
    const auth = verifyLanAccess(req);
    if (!auth.authorized) {
      return forbiddenResponse("Huỷ lệnh Propr yêu cầu localhost hoặc LAN PIN.");
    }

    const creds = loadProprCredentials();
    if (!creds) {
      return apiError(
        "Propr API Key chưa được cấu hình.",
        "PROPR_NOT_CONFIGURED",
        400,
      );
    }

    try {
      const client = createProprTradingClient(creds);
      if (query.all === "1" || query.all === "true") {
        const base = query.symbol ? resolveProprAsset(query.symbol).base : undefined;
        const orders = await client.cancelAllOrders(query.accountId, base);
        clearProprSnapshotCache();
        return { orders, cancelledCount: orders.length };
      }
      const cancelled = await client.cancelOrder(query.accountId, query.orderId!);
      clearProprSnapshotCache();
      return { order: cancelled };
    } catch (err) {
      if (err instanceof ProprApiError) {
        return apiError(
          `Propr cancel failed (${err.status}): ${err.message}`,
          err.isUnauthorized ? "PROPR_UNAUTHORIZED" : "PROPR_CANCEL_FAILED",
          err.status >= 400 && err.status < 500 ? err.status : 502,
        );
      }
      throw err;
    }
  },
});

export const PUT = createApiHandler({
  schema: UpdatePositionTpSlSchema,
  source: "body",
  handler: async (body, req) => {
    const auth = verifyLanAccess(req);
    if (!auth.authorized) {
      return forbiddenResponse("Cập nhật TP/SL Propr yêu cầu localhost hoặc LAN PIN.");
    }

    const creds = loadProprCredentials();
    if (!creds) {
      return apiError(
        "Propr API Key chưa được cấu hình.",
        "PROPR_NOT_CONFIGURED",
        400,
      );
    }

    const refPrice = body.markPrice ?? 0;
    const isLong = body.positionSide === "long";
    const hasLegsPayload = body.conditionalLegs !== undefined;

    if (refPrice > 0) {
      if (hasLegsPayload) {
        for (const leg of body.conditionalLegs!) {
          if (leg.kind === "tp") {
            const ok = isLong ? leg.triggerPrice > refPrice : leg.triggerPrice < refPrice;
            if (!ok) {
              return apiError(
                `Take Profit (${leg.triggerPrice}) must be ${isLong ? "above" : "below"} current mark (${refPrice}).`,
                "PROPR_INVALID_TP",
                400,
              );
            }
          } else {
            const ok = isLong ? leg.triggerPrice < refPrice : leg.triggerPrice > refPrice;
            if (!ok) {
              return apiError(
                `Stop Loss (${leg.triggerPrice}) must be ${isLong ? "below" : "above"} current mark (${refPrice}).`,
                "PROPR_INVALID_SL",
                400,
              );
            }
          }
        }
      } else {
        if (body.tpPrice != null) {
          const ok = isLong ? body.tpPrice > refPrice : body.tpPrice < refPrice;
          if (!ok) {
            return apiError(
              `Take Profit (${body.tpPrice}) must be ${isLong ? "above" : "below"} current mark (${refPrice}).`,
              "PROPR_INVALID_TP",
              400,
            );
          }
        }
        if (body.slPrice != null) {
          const ok = isLong ? body.slPrice < refPrice : body.slPrice > refPrice;
          if (!ok) {
            return apiError(
              `Stop Loss (${body.slPrice}) must be ${isLong ? "below" : "above"} current mark (${refPrice}).`,
              "PROPR_INVALID_SL",
              400,
            );
          }
        }
      }
    }

    try {
      const readClient = createProprClient(creds);
      const tradingClient = createProprTradingClient(creds);
      const preset = resolveProprAsset(body.symbol);
      const ordersResp = await readClient.getOrders(body.accountId, { limit: 100 });
      const existingOrders = ordersResp.data ?? [];
      const activeConditional = existingOrders.filter((ord) => {
        const st = String(ord.status || "").toLowerCase();
        if (st !== "open" && st !== "pending" && st !== "partially_filled") return false;
        if (!ord.reduceOnly) return false;
        if (ord.positionId && ord.positionId !== body.positionId) return false;
        if (!ord.positionId && ord.asset.toUpperCase() !== preset.asset.toUpperCase()) return false;
        return true;
      });

      const toCancel = activeConditional.filter((ord) => {
        const t = String(ord.type || "").toLowerCase();
        const isTpOrder = t === "take_profit_market" || t === "take_profit_limit";
        const isSlOrder = t === "stop_market" || t === "stop_limit";
        if (hasLegsPayload) return isTpOrder || isSlOrder;
        if (isTpOrder && body.tpPrice !== undefined) return true;
        if (isSlOrder && body.slPrice !== undefined) return true;
        return false;
      });

      const cancelledOrderIds: string[] = [];
      await Promise.all(
        toCancel.map(async (ord) => {
          try {
            await tradingClient.cancelOrder(body.accountId, ord.orderId);
            cancelledOrderIds.push(ord.orderId);
          } catch (cancelErr) {
            if (
              cancelErr instanceof ProprApiError &&
              cancelErr.status === 400 &&
              cancelErr.message.includes("order_status_invalid")
            ) {
              return;
            }
            throw cancelErr;
          }
        }),
      );

      const batch = buildProprPositionTpSlBatch({
        accountId: body.accountId,
        symbolOrAsset: body.symbol,
        positionSide: body.positionSide,
        quantity: body.quantity,
        tpPrice: body.tpPrice,
        slPrice: body.slPrice,
        ...(hasLegsPayload ? { conditionalLegs: body.conditionalLegs } : {}),
      });

      const created =
        batch.orders.length > 0
          ? (await tradingClient.createOrders(body.accountId, batch)).data ?? []
          : [];

      clearProprSnapshotCache();
      return {
        cancelledOrderIds,
        orders: created,
      };
    } catch (err) {
      if (err instanceof ProprApiError) {
        return apiError(
          `Propr TP/SL update rejected (${err.status}): ${err.message}`,
          err.isUnauthorized ? "PROPR_UNAUTHORIZED" : "PROPR_TPSL_REJECTED",
          err.status >= 400 && err.status < 500 ? err.status : 502,
        );
      }
      if (err instanceof Error) {
        return apiError(err.message, "PROPR_TPSL_INVALID", 400);
      }
      throw err;
    }
  },
});
