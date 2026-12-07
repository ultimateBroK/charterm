import { z } from "zod";
import { createApiHandler } from "@/lib/api/handler";
import { apiError } from "@/lib/api/response";
import { forbiddenResponse, verifyLanAccess } from "@/lib/auth/api-guard";
import { clearProprSnapshotCache } from "@/lib/propr/account-service";
import { ProprApiError } from "@/lib/propr/client";
import { fetchProprAssetTradingMeta, fetchProprLiveMark } from "@/lib/propr/market-data";
import { loadProprCredentials } from "@/lib/propr/runtime-config";
import { resolveProprAsset } from "@/lib/propr/symbol-map";
import { createProprTradingClient } from "@/lib/propr/trading-client";

const MarginConfigQuerySchema = z.object({
  accountId: z.string().trim().min(1),
  symbol: z.string().trim().min(1),
});

const UpdateMarginConfigBodySchema = z.object({
  accountId: z.string().trim().min(1),
  configId: z.string().trim().optional(),
  symbol: z.string().trim().min(1),
  marginMode: z.enum(["cross", "isolated"]),
  leverage: z.number().int().min(1).max(100),
});

export const GET = createApiHandler({
  schema: MarginConfigQuerySchema,
  source: "query",
  handler: async (query, req) => {
    const auth = verifyLanAccess(req);
    if (!auth.authorized) {
      return forbiddenResponse("Truy cập margin config Propr yêu cầu localhost hoặc LAN PIN.");
    }

    const preset = resolveProprAsset(query.symbol);
    const [markPrice, tradingMeta] = await Promise.all([
      fetchProprLiveMark(query.symbol).catch(() => null),
      fetchProprAssetTradingMeta(preset.asset).catch(() => null),
    ]);
    const creds = loadProprCredentials();

    if (!creds) {
      return {
        configured: false,
        asset: preset.asset,
        config: null,
        markPrice,
        tradingMeta,
      };
    }

    try {
      const client = createProprTradingClient(creds);
      const config = await client.getMarginConfig(query.accountId, preset.asset);
      return {
        configured: true,
        asset: preset.asset,
        config,
        markPrice,
        tradingMeta,
      };
    } catch (err) {
      if (err instanceof ProprApiError) {
        return {
          configured: true,
          asset: preset.asset,
          config: null,
          markPrice,
          tradingMeta,
          warning: err.message,
        };
      }
      throw err;
    }
  },
});

export const PUT = createApiHandler({
  schema: UpdateMarginConfigBodySchema,
  source: "body",
  handler: async (body, req) => {
    const auth = verifyLanAccess(req);
    if (!auth.authorized) {
      return forbiddenResponse("Cập nhật margin config Propr yêu cầu localhost hoặc LAN PIN.");
    }

    const creds = loadProprCredentials();
    if (!creds) {
      return apiError(
        "Propr API Key chưa được cấu hình.",
        "PROPR_NOT_CONFIGURED",
        400,
      );
    }

    const preset = resolveProprAsset(body.symbol);
    const client = createProprTradingClient(creds);

    try {
      let configId = body.configId?.trim();
      if (!configId) {
        const current = await client.getMarginConfig(body.accountId, preset.asset);
        configId = current.configId;
      }

      const updated = await client.updateMarginConfig(body.accountId, configId, {
        exchange: "hyperliquid",
        asset: preset.asset,
        marginMode: body.marginMode,
        leverage: body.leverage,
      });
      clearProprSnapshotCache();
      return { config: updated };
    } catch (err) {
      if (err instanceof ProprApiError) {
        return apiError(
          `Propr margin update failed (${err.status}): ${err.message}`,
          err.isUnauthorized ? "PROPR_UNAUTHORIZED" : "PROPR_MARGIN_UPDATE_FAILED",
          err.status >= 400 && err.status < 500 ? err.status : 502,
        );
      }
      throw err;
    }
  },
});
