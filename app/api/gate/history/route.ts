import { z } from "zod";
import { createApiHandler } from "@/lib/api/handler";
import { forbiddenResponse, verifyLanAccess } from "@/lib/auth/api-guard";
import { listGateEquitySnapshots } from "@/lib/gate/equity-store";

const QuerySchema = z.object({
  range: z.enum(["24h", "7d", "30d", "all"]).optional(),
  uid: z.coerce.number().int().nonnegative().optional(),
});

export const GET = createApiHandler({
  schema: QuerySchema,
  source: "query",
  handler: async (query, req) => {
    const auth = verifyLanAccess(req);
    if (!auth.authorized) {
      return forbiddenResponse("Truy cập lịch sử Gate yêu cầu localhost hoặc LAN PIN.");
    }
    const points = listGateEquitySnapshots(query.uid ?? 0, query.range ?? "30d");
    return { points };
  },
});
