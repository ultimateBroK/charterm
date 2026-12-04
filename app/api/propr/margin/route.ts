import { z } from "zod";
import { createApiHandler } from "@/lib/api/handler";
import { apiError } from "@/lib/api/response";
import { forbiddenResponse, verifyLanAccess } from "@/lib/auth/api-guard";
import { clearProprSnapshotCache } from "@/lib/propr/account-service";
import { createProprClient, ProprApiError } from "@/lib/propr/client";
import { loadProprCredentials } from "@/lib/propr/runtime-config";
import { resolveMaxLeverage, resolveProprAsset } from "@/lib/propr/symbol-map";

const MarginQuerySchema = z.object({
  accountId: z.string().trim().min(1),
  asset: z.string().trim().min(1),
});

const MarginUpdateSchema = z.object({
  accountId: z.string().trim().min(1),
  asset: z.string().trim().min(1),
  configId: z.string().trim().optional(),
  marginMode: z.enum(["cross", "isolated"]),
  leverage: z.coerce.number().int().min(1).max(100),
});

export const GET = createApiHandler({
  schema: MarginQuerySchema,
  source: "query",
  handler: async (query, req) => {
    const auth = verifyLanAccess(req);
    if (!auth.authorized) {
      return forbiddenResponse("Truy cập cấu hình margin Propr yêu cầu localhost hoặc LAN PIN.");
    }

    const creds = loadProprCredentials();
    if (!creds) {
      return apiError("Chưa cấu hình Propr API Key.", "PROPR_NOT_CONFIGURED", 400);
    }

    const assetMeta = resolveProprAsset(query.asset);
    const client = createProprClient(creds);
    const [config, limits] = await Promise.all([
      client.getMarginConfig(query.accountId, assetMeta.asset),
      client.getEffectiveLeverageLimits(),
    ]);

    return {
      config,
      maxLeverage: resolveMaxLeverage(assetMeta.asset, limits),
    };
  },
});

export const PUT = createApiHandler({
  schema: MarginUpdateSchema,
  source: "body",
  handler: async (body, req) => {
    const auth = verifyLanAccess(req);
    if (!auth.authorized) {
      return forbiddenResponse("Cập nhật margin Propr yêu cầu localhost hoặc LAN PIN.");
    }

    const creds = loadProprCredentials();
    if (!creds) {
      return apiError("Chưa cấu hình Propr API Key.", "PROPR_NOT_CONFIGURED", 400);
    }

    const assetMeta = resolveProprAsset(body.asset);
    const client = createProprClient(creds);

    try {
      const limits = await client.getEffectiveLeverageLimits();
      const maxLev = resolveMaxLeverage(assetMeta.asset, limits);
      if (body.leverage > maxLev) {
        return apiError(
          `Đòn bẩy tối đa cho ${assetMeta.asset} là ${maxLev}x (bạn chọn ${body.leverage}x).`,
          "PROPR_LEVERAGE_EXCEEDED",
          400,
        );
      }

      let configId = body.configId;
      if (!configId) {
        const current = await client.getMarginConfig(body.accountId, assetMeta.asset);
        configId = current.configId;
      }

      const updated = await client.updateMarginConfig(body.accountId, configId, {
        exchange: "hyperliquid",
        asset: assetMeta.asset,
        marginMode: body.marginMode,
        leverage: body.leverage,
      });
      clearProprSnapshotCache();
      return {
        config: updated,
        maxLeverage: maxLev,
      };
    } catch (err) {
      if (err instanceof ProprApiError) {
        return apiError(
          `Không thể cập nhật margin (HTTP ${err.status}): ${err.message}`,
          "PROPR_MARGIN_FAILED",
          err.status >= 400 && err.status < 500 ? err.status : 502,
        );
      }
      throw err;
    }
  },
});
