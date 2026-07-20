import {
  getDeskPrefs,
  getWatchlistPrefs,
  setDataSourcePrefs,
  setWatchlistPrefs,
} from "@/lib/desk";
import {
  isForexDataSource,
  type ForexDataSource,
} from "@/lib/forex/data-source";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const revalidate = 0;

const NO_STORE = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
  Pragma: "no-cache",
};

/** GET desk prefs (watchlist + data source) — SQLite-backed */
export async function GET() {
  try {
    return Response.json(getDeskPrefs(), { headers: NO_STORE });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Prefs failed";
    return Response.json({ error: message }, { status: 500, headers: NO_STORE });
  }
}

type PutBody = {
  symbols?: unknown;
  dataSource?: unknown;
};

/** PUT { symbols?: string[], dataSource?: 'dukascopy' | 'gate' } */
export async function PUT(req: Request) {
  try {
    let body: PutBody;
    try {
      body = await req.json();
    } catch {
      return Response.json(
        { error: "Invalid JSON", code: "VALIDATION" },
        { status: 400, headers: NO_STORE },
      );
    }

    const hasSymbols = body.symbols !== undefined;
    const hasSource = body.dataSource !== undefined;

    if (!hasSymbols && !hasSource) {
      return Response.json(
        {
          error: "Provide symbols and/or dataSource",
          code: "VALIDATION",
        },
        { status: 400, headers: NO_STORE },
      );
    }

    if (hasSymbols) {
      if (!Array.isArray(body.symbols)) {
        return Response.json(
          { error: "symbols array required", code: "VALIDATION" },
          { status: 400, headers: NO_STORE },
        );
      }
      setWatchlistPrefs(body.symbols.map(String));
    }

    if (hasSource) {
      if (!isForexDataSource(body.dataSource)) {
        return Response.json(
          {
            error: "dataSource must be 'dukascopy' or 'gate'",
            code: "VALIDATION",
          },
          { status: 400, headers: NO_STORE },
        );
      }
      setDataSourcePrefs(body.dataSource as ForexDataSource);
    }

    // Always return full prefs snapshot
    const prefs = getDeskPrefs();
    // Ensure watchlist still readable after partial update
    if (!hasSymbols) {
      const w = getWatchlistPrefs();
      prefs.symbols = w.symbols;
    }
    return Response.json(prefs, { headers: NO_STORE });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Prefs save failed";
    return Response.json(
      { error: message, code: "UPSTREAM" },
      { status: 500, headers: NO_STORE },
    );
  }
}

/** POST alias — some clients block PUT */
export async function POST(req: Request) {
  return PUT(req);
}
