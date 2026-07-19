import { getWatchlistPrefs, setWatchlistPrefs } from "@/lib/desk";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const revalidate = 0;

const NO_STORE = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
  Pragma: "no-cache",
};

/** GET desk prefs (watchlist symbols) — SQLite-backed */
export async function GET() {
  try {
    return Response.json(getWatchlistPrefs(), { headers: NO_STORE });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Prefs failed";
    return Response.json({ error: message }, { status: 500, headers: NO_STORE });
  }
}

/** PUT { symbols: string[] } */
export async function PUT(req: Request) {
  try {
    let body: { symbols?: unknown };
    try {
      body = await req.json();
    } catch {
      return Response.json(
        { error: "Invalid JSON", code: "VALIDATION" },
        { status: 400, headers: NO_STORE },
      );
    }
    if (!Array.isArray(body.symbols)) {
      return Response.json(
        { error: "symbols array required", code: "VALIDATION" },
        { status: 400, headers: NO_STORE },
      );
    }
    const prefs = setWatchlistPrefs(body.symbols.map(String));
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
