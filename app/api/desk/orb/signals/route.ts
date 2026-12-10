import { apiError } from "@/lib/api/response";
import { normalizeOrbSymbol, ORB_SYMBOLS, type OrbSymbol } from "@/lib/orb/orb-engine";
import { cancelOrbPendingSignalInDb, getOrbPortfolioSnapshot } from "@/lib/orb/orb-repository";
import { buildOrbTelemetry, clearOrbTelemetryCache } from "@/lib/orb/orb-service";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const rawSymbol = url.searchParams.get("symbol");
    const scan = url.searchParams.get("scan") === "true";
    const symbolFilter: OrbSymbol | "ALL" =
      !rawSymbol || rawSymbol.toUpperCase() === "ALL"
        ? "ALL"
        : normalizeOrbSymbol(rawSymbol);

    if (scan) {
      clearOrbTelemetryCache();
      await buildOrbTelemetry({
        symbol: symbolFilter === "ALL" ? "XAUUSD" : symbolFilter,
        scanAll: true,
        bypassCache: true,
      });
    }

    const snapshot = getOrbPortfolioSnapshot({ symbol: symbolFilter });
    return Response.json(
      {
        symbols: ORB_SYMBOLS,
        signals: snapshot.signals,
        stats: snapshot.stats,
        generatedAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return apiError(
      err instanceof Error ? err.message : "Failed to list NY ORB+FVG signals",
      "ORB_LIST_ERROR",
      500,
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as {
      action?: string;
      id?: string;
      symbol?: string;
    } | null;

    if (body?.action === "cancel" && typeof body.id === "string" && body.id.trim()) {
      const updated = cancelOrbPendingSignalInDb(body.id.trim());
      if (!updated) {
        return apiError("Signal not found", "ORB_NOT_FOUND", 404);
      }
      clearOrbTelemetryCache();
      const snapshot = getOrbPortfolioSnapshot({ symbol: "ALL" });
      return Response.json({ signal: updated, stats: snapshot.stats });
    }

    if (body?.action === "scan") {
      clearOrbTelemetryCache();
      const payload = await buildOrbTelemetry({
        symbol: body.symbol ?? "XAUUSD",
        scanAll: true,
        bypassCache: true,
      });
      return Response.json({
        signals: payload.signals,
        stats: payload.stats,
        generatedAt: payload.generatedAt,
      });
    }

    return apiError("Unsupported action", "ORB_BAD_ACTION", 400);
  } catch (err) {
    return apiError(
      err instanceof Error ? err.message : "Failed to process NY ORB+FVG action",
      "ORB_ACTION_ERROR",
      500,
    );
  }
}
