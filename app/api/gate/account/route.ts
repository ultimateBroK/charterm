import { z } from "zod";
import { createApiHandler } from "@/lib/api/handler";
import { forbiddenResponse, verifyLanAccess } from "@/lib/auth/api-guard";
import { fetchGateAccountSnapshot } from "@/lib/gate/account-service";
import { listGateEquitySnapshots, recordGateEquitySnapshot } from "@/lib/gate/equity-store";
import { getGateConfigStatus, loadGateCredentials } from "@/lib/gate/runtime-config";
import type { GateEquityRange } from "@/lib/gate/types";

const QuerySchema = z.object({
  refresh: z.enum(["0", "1", "true", "false"]).optional(),
  range: z.enum(["24h", "7d", "30d", "all"]).optional(),
});

export const GET = createApiHandler({
  schema: QuerySchema,
  source: "query",
  handler: async (query, req) => {
    const auth = verifyLanAccess(req);
    if (!auth.authorized) {
      return forbiddenResponse("Truy cập tài khoản Gate yêu cầu localhost hoặc LAN PIN.");
    }

    const config = getGateConfigStatus();
    const creds = loadGateCredentials();
    if (!creds) {
      return {
        configured: false,
        config,
        snapshot: null,
        history: [],
        fx: null,
        stale: false,
      };
    }

    const forceRefresh = query.refresh === "1" || query.refresh === "true";
    const range: GateEquityRange = query.range ?? "30d";
    const { snapshot, fx } = await fetchGateAccountSnapshot(creds, { forceRefresh });

    if (!snapshot.stale) {
      try {
        recordGateEquitySnapshot(snapshot);
      } catch (err) {
        console.warn("[Gate Account Route] Failed to persist equity snapshot:", err);
      }
    }

    let history = [] as ReturnType<typeof listGateEquitySnapshots>;
    try {
      history = listGateEquitySnapshots(snapshot.accountUid, range);
    } catch (err) {
      console.warn("[Gate Account Route] Failed to read equity history:", err);
    }

    return {
      configured: true,
      config,
      snapshot,
      history,
      fx,
      stale: snapshot.stale,
    };
  },
});
