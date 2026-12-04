import { z } from "zod";
import { createApiHandler } from "@/lib/api/handler";
import { apiError } from "@/lib/api/response";
import { forbiddenResponse, verifyLanAccess } from "@/lib/auth/api-guard";
import { fetchProprSnapshot } from "@/lib/propr/account-service";
import { ProprApiError } from "@/lib/propr/client";
import { getProprWsHub } from "@/lib/propr/ws-hub";

const AccountQuerySchema = z.object({
  accountId: z.string().trim().optional(),
  force: z.enum(["0", "1", "true", "false"]).optional(),
});

export const GET = createApiHandler({
  schema: AccountQuerySchema,
  source: "query",
  handler: async (query, req) => {
    const auth = verifyLanAccess(req);
    if (!auth.authorized) {
      return forbiddenResponse("Truy cập tài khoản Propr yêu cầu localhost hoặc LAN PIN.");
    }

    try {
      const liveMarks = getProprWsHub().getLatestMarks();
      const forceRefresh = query.force === "1" || query.force === "true";
      return await fetchProprSnapshot({
        accountId: query.accountId || null,
        forceRefresh,
        liveMarks,
      });
    } catch (err) {
      if (err instanceof ProprApiError) {
        return apiError(
          `Propr API error (${err.status}): ${err.message}`,
          err.isUnauthorized ? "PROPR_UNAUTHORIZED" : "PROPR_UPSTREAM",
          err.status === 401 || err.status === 403 ? err.status : 502,
        );
      }
      throw err;
    }
  },
});
