import { z } from "zod";
import { createApiHandler } from "@/lib/api/handler";
import { apiError } from "@/lib/api/response";
import { forbiddenResponse, verifyLanAccess } from "@/lib/auth/api-guard";
import { clearLastGateSnapshot } from "@/lib/gate/account-service";
import { gateSignedGet, GateApiError } from "@/lib/gate/client";
import { getGateConfigStatus, saveGateCredentials } from "@/lib/gate/runtime-config";

const ConfigBodySchema = z.object({
  apiKey: z.string().trim().min(8, "API Key tối thiểu 8 ký tự."),
  apiSecret: z.string().trim().min(8, "API Secret tối thiểu 8 ký tự."),
  testConnection: z.boolean().optional(),
});

export const GET = createApiHandler({
  handler: async (_input, req) => {
    const auth = verifyLanAccess(req);
    if (!auth.authorized) {
      return forbiddenResponse("Truy cập cấu hình Gate yêu cầu localhost hoặc LAN PIN.");
    }
    return getGateConfigStatus();
  },
});

export const POST = createApiHandler({
  schema: ConfigBodySchema,
  source: "body",
  handler: async (body, req) => {
    const auth = verifyLanAccess(req);
    if (!auth.authorized) {
      return forbiddenResponse("Lưu cấu hình Gate yêu cầu localhost hoặc LAN PIN.");
    }

    if (body.testConnection !== false) {
      try {
        await gateSignedGet("/wallet/total_balance", "currency=USDT", {
          apiKey: body.apiKey,
          apiSecret: body.apiSecret,
        });
      } catch (err) {
        const msg =
          err instanceof GateApiError
            ? `Gate từ chối xác thực (${err.status} ${err.label}): ${err.message}`
            : err instanceof Error
              ? err.message
              : "Không thể kết nối tới Gate API v4.";
        return apiError(msg, "GATE_AUTH_FAILED", 400);
      }
    }

    const status = saveGateCredentials({
      apiKey: body.apiKey,
      apiSecret: body.apiSecret,
    });
    clearLastGateSnapshot();

    return {
      ...status,
      verified: body.testConnection !== false,
    };
  },
});
