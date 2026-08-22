import { getMt5History } from "@/lib/mt5/service";
import {
  computeMt5Drift,
  loadSignalRecords,
} from "@/lib/desk/mt5-drift";
import { apiError } from "@/lib/api/response";

export const dynamic = "force-dynamic";

/**
 * MT5 real vs Gate-sim drift: matches closed AI signals (from the backtest KV
 * store) to real MT5 history trades and reports entry drift + outcome
 * agreement — the calibration evidence for the simulation layer.
 */
export async function GET() {
  try {
    const records = loadSignalRecords();
    const history = getMt5History();
    const report = computeMt5Drift(records, history);

    return Response.json(
      {
        ...report,
        generatedAt: new Date().toISOString(),
        note: "Matching is conservative (exactly one trade in the window); history reflects the current MT5 worker state.",
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err: any) {
    return apiError(err?.message || "MT5 drift computation failed", "INTERNAL_ERROR", 500);
  }
}
