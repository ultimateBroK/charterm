import { z } from "zod";
import {
  getDeskPrefs,
  getWatchlistPrefs,
  setDataSourcePrefs,
  setWatchlistPrefs,
} from "@/lib/desk";
import { isForexDataSource, type ForexDataSource } from "@/lib/forex/data-source";
import { createApiHandler } from "@/lib/api/handler";
import { verifyLanAccess, forbiddenResponse } from "@/lib/auth/api-guard";

const NO_STORE = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
  Pragma: "no-cache",
};

/** GET desk prefs (watchlist + data source) — SQLite-backed */
export const GET = createApiHandler({
  handler: async () => {
    return Response.json(getDeskPrefs(), { headers: NO_STORE });
  },
});

const PrefsSchema = z
  .object({
    symbols: z.array(z.string()).optional(),
    dataSource: z.string().optional(),
  })
  .refine((data) => data.symbols !== undefined || data.dataSource !== undefined, {
    message: "Provide symbols and/or dataSource",
  });

/** PUT { symbols?: string[], dataSource?: 'gate' | 'mt5' | 'propr' } */
export const PUT = createApiHandler({
  schema: PrefsSchema,
  source: "body",
  handler: async (body, req) => {
    const auth = verifyLanAccess(req);
    if (!auth.authorized) return forbiddenResponse(auth.reason);
    const hasSymbols = body.symbols !== undefined;
    const hasSource = body.dataSource !== undefined;

    if (hasSymbols && body.symbols) {
      setWatchlistPrefs(body.symbols.map(String));
    }

    if (hasSource) {
      if (!isForexDataSource(body.dataSource)) {
        return Response.json(
          {
            error: "dataSource must be 'gate', 'mt5', or 'propr'",
            code: "VALIDATION",
          },
          { status: 400, headers: NO_STORE },
        );
      }
      setDataSourcePrefs(body.dataSource as ForexDataSource);
    }

    // Always return full prefs snapshot
    const prefs = getDeskPrefs();
    if (!hasSymbols) {
      const w = getWatchlistPrefs();
      prefs.symbols = w.symbols;
    }
    return Response.json(prefs, { headers: NO_STORE });
  },
});

/** POST alias — some clients block PUT */
export const POST = PUT;
