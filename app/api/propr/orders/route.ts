import { z } from "zod";
import { createApiHandler } from "@/lib/api/handler";
import { apiError } from "@/lib/api/response";
import { forbiddenResponse, verifyLanAccess } from "@/lib/auth/api-guard";
import { clearProprSnapshotCache } from "@/lib/propr/account-service";
import { createProprClient, ProprApiError } from "@/lib/propr/client";
import { loadProprCredentials } from "@/lib/propr/runtime-config";
import { resolveProprAsset } from "@/lib/propr/symbol-map";
import type { ProprCreateOrderInput } from "@/lib/propr/types";
import { generateUlid } from "@/lib/propr/ulid";

const ListOrdersQuerySchema = z.object({
  accountId: z.string().trim().min(1, "accountId is required."),
  status: z
    .enum(["pending", "open", "partially_filled", "filled", "cancelled", "rejected", "expired"])
    .optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

const PositiveNumericString = z
  .string()
  .trim()
  .refine((v) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0;
  }, "Giá trị phải là số dương hợp lệ.");

const PlaceOrderBodySchema = z
  .object({
    accountId: z.string().trim().min(1, "accountId is required."),
    asset: z.string().trim().min(1, "asset is required."),
    side: z.enum(["buy", "sell"]),
    positionSide: z.enum(["long", "short"]),
    type: z.enum([
      "market",
      "limit",
      "stop_market",
      "stop_limit",
      "take_profit_market",
      "take_profit_limit",
    ]),
    quantity: PositiveNumericString,
    price: PositiveNumericString.optional(),
    triggerPrice: PositiveNumericString.optional(),
    timeInForce: z.enum(["GTC", "IOC", "FOK", "GTX"]).optional(),
    reduceOnly: z.boolean().optional(),
    closePosition: z.boolean().optional(),
    stopLossPrice: PositiveNumericString.optional(),
    takeProfitPrice: PositiveNumericString.optional(),
  })
  .superRefine((data, ctx) => {
    if (
      (data.type === "limit" ||
        data.type === "stop_limit" ||
        data.type === "take_profit_limit") &&
      !data.price
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["price"],
        message: "Lệnh Limit yêu cầu nhập giá (price).",
      });
    }
    if (
      (data.type === "stop_market" ||
        data.type === "stop_limit" ||
        data.type === "take_profit_market" ||
        data.type === "take_profit_limit") &&
      !data.triggerPrice
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["triggerPrice"],
        message: "Lệnh điều kiện yêu cầu nhập triggerPrice.",
      });
    }
  });

export const GET = createApiHandler({
  schema: ListOrdersQuerySchema,
  source: "query",
  handler: async (query, req) => {
    const auth = verifyLanAccess(req);
    if (!auth.authorized) {
      return forbiddenResponse("Truy cập danh sách lệnh Propr yêu cầu localhost hoặc LAN PIN.");
    }

    const creds = loadProprCredentials();
    if (!creds) {
      return apiError("Chưa cấu hình Propr API Key.", "PROPR_NOT_CONFIGURED", 400);
    }

    const client = createProprClient(creds);
    return await client.getOrders(query.accountId, {
      status: query.status,
      limit: query.limit ?? 50,
      offset: query.offset ?? 0,
    });
  },
});

export const POST = createApiHandler({
  schema: PlaceOrderBodySchema,
  source: "body",
  handler: async (body, req) => {
    const auth = verifyLanAccess(req);
    if (!auth.authorized) {
      return forbiddenResponse("Đặt lệnh Propr Live yêu cầu localhost hoặc LAN PIN.");
    }

    const creds = loadProprCredentials();
    if (!creds) {
      return apiError("Chưa cấu hình Propr API Key.", "PROPR_NOT_CONFIGURED", 400);
    }

    const assetMeta = resolveProprAsset(body.asset);
    const client = createProprClient(creds);
    const hasBracket = Boolean(body.stopLossPrice || body.takeProfitPrice) && !body.reduceOnly;
    const orderGroupId = hasBracket ? generateUlid() : undefined;

    const ordersToSubmit: ProprCreateOrderInput[] = [
      {
        accountId: body.accountId,
        intentId: generateUlid(),
        orderGroupId,
        exchange: "hyperliquid",
        productType: "perp",
        type: body.type,
        side: body.side,
        positionSide: body.positionSide,
        timeInForce: body.timeInForce ?? (body.type === "market" ? "IOC" : "GTC"),
        asset: assetMeta.asset,
        base: assetMeta.base,
        quote: assetMeta.quote,
        quantity: body.quantity,
        price: body.price,
        triggerPrice: body.triggerPrice,
        reduceOnly: Boolean(body.reduceOnly),
        closePosition: Boolean(body.closePosition),
      },
    ];

    // Attach optional protective SL / TP bracket orders (reduceOnly: true, opposite side)
    if (hasBracket) {
      const exitSide = body.side === "buy" ? "sell" : "buy";
      if (body.takeProfitPrice) {
        ordersToSubmit.push({
          accountId: body.accountId,
          intentId: generateUlid(),
          orderGroupId,
          exchange: "hyperliquid",
          productType: "perp",
          type: "take_profit_market",
          side: exitSide,
          positionSide: body.positionSide,
          timeInForce: "GTC",
          asset: assetMeta.asset,
          base: assetMeta.base,
          quote: assetMeta.quote,
          quantity: body.quantity,
          triggerPrice: body.takeProfitPrice,
          reduceOnly: true,
          closePosition: false,
        });
      }
      if (body.stopLossPrice) {
        ordersToSubmit.push({
          accountId: body.accountId,
          intentId: generateUlid(),
          orderGroupId,
          exchange: "hyperliquid",
          productType: "perp",
          type: "stop_market",
          side: exitSide,
          positionSide: body.positionSide,
          timeInForce: "GTC",
          asset: assetMeta.asset,
          base: assetMeta.base,
          quote: assetMeta.quote,
          quantity: body.quantity,
          triggerPrice: body.stopLossPrice,
          reduceOnly: true,
          closePosition: false,
        });
      }
    }

    try {
      const result = await client.createOrders(body.accountId, ordersToSubmit);
      clearProprSnapshotCache();
      return {
        orders: result.data ?? [],
        orderGroupId: orderGroupId ?? null,
      };
    } catch (err) {
      if (err instanceof ProprApiError) {
        const msg = err.isKycRequired
          ? "Tài khoản Funded yêu cầu hoàn tất KYC tại app.propr.xyz/settings trước khi đặt lệnh."
          : `Propr từ chối lệnh (HTTP ${err.status}): ${err.message}`;
        return apiError(msg, "PROPR_ORDER_REJECTED", err.status >= 400 && err.status < 500 ? err.status : 502);
      }
      throw err;
    }
  },
});
