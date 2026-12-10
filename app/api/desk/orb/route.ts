import { apiError } from "@/lib/api/response";
import { buildOrbTelemetry } from "@/lib/orb/orb-service";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const symbol = url.searchParams.get("symbol") || "XAUUSD";
    const scanAll = url.searchParams.get("scanAll") === "true";
    const bypassCache = url.searchParams.get("bypassCache") === "true";
    const rawBalance = Number(url.searchParams.get("balance"));
    const rawRisk = Number(url.searchParams.get("risk"));
    const accountBalance = Number.isFinite(rawBalance) && rawBalance >= 100 ? rawBalance : 10_000;
    const riskPercent = Number.isFinite(rawRisk) && rawRisk > 0 && rawRisk <= 5 ? rawRisk : 0.5;

    const payload = await buildOrbTelemetry({
      symbol,
      accountBalance,
      riskPercent,
      scanAll,
      bypassCache,
    });

    return Response.json(payload, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    return apiError(
      err instanceof Error ? err.message : "Failed to build NY ORB+FVG telemetry",
      "ORB_TELEMETRY_ERROR",
      500,
    );
  }
}
