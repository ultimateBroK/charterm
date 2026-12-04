import { z } from "zod";
import { createApiHandler } from "@/lib/api/handler";
import { apiError } from "@/lib/api/response";
import { forbiddenResponse, verifyLanAccess } from "@/lib/auth/api-guard";
import { clearProprSnapshotCache } from "@/lib/propr/account-service";
import { createProprClient, ProprApiError } from "@/lib/propr/client";
import {
  getProprConfigStatus,
  resolveProprEnvironment,
  resolveProprUrls,
  saveProprCredentials,
} from "@/lib/propr/runtime-config";
import { getProprWsHub } from "@/lib/propr/ws-hub";

const ProprConfigBodySchema = z.object({
  apiKey: z.string().trim().min(12, "API Key tối thiểu 12 ký tự (pk_live_... hoặc pk_beta_...)."),
  builderCode: z.string().trim().optional(),
  env: z.enum(["live", "beta"]).optional(),
  testConnection: z.boolean().optional(),
});

export const GET = createApiHandler({
  handler: async (_input, req) => {
    const auth = verifyLanAccess(req);
    if (!auth.authorized) {
      return forbiddenResponse("Truy cập cấu hình Propr yêu cầu localhost hoặc LAN PIN.");
    }
    return getProprConfigStatus();
  },
});

export const POST = createApiHandler({
  schema: ProprConfigBodySchema,
  source: "body",
  handler: async (body, req) => {
    const auth = verifyLanAccess(req);
    if (!auth.authorized) {
      return forbiddenResponse("Lưu cấu hình Propr yêu cầu localhost hoặc LAN PIN.");
    }

    const env = resolveProprEnvironment(body.env, body.apiKey);
    const urls = resolveProprUrls(env);
    let verifiedUser: { userId: string; username?: string | null } | null = null;

    if (body.testConnection !== false) {
      try {
        const client = createProprClient({
          apiKey: body.apiKey,
          builderCode: body.builderCode?.trim() || undefined,
          env,
          baseUrl: urls.baseUrl,
          wsUrl: urls.wsUrl,
        });
        const me = await client.getUserMe();
        verifiedUser = {
          userId: me.userId,
          username: me.profile?.username ?? me.profile?.name ?? null,
        };
      } catch (err) {
        const msg =
          err instanceof ProprApiError
            ? `Propr từ chối xác thực (HTTP ${err.status}): ${err.message}`
            : err instanceof Error
              ? err.message
              : "Không thể kết nối tới Propr Live API.";
        return apiError(msg, "PROPR_AUTH_FAILED", 400);
      }
    }

    const status = saveProprCredentials({
      apiKey: body.apiKey,
      builderCode: body.builderCode?.trim() || undefined,
      env,
      baseUrl: urls.baseUrl,
      wsUrl: urls.wsUrl,
    });
    clearProprSnapshotCache();
    getProprWsHub().resetConnection();

    return {
      ...status,
      verified: body.testConnection !== false,
      user: verifiedUser,
    };
  },
});
