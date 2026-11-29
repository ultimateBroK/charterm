import { evaluateBatchCounterfactuals } from "@/lib/desk/shadow-counterfactual-service";
import { getLatestMt5Result } from "@/lib/mt5/background-worker";
import { getMt5History } from "@/lib/mt5/service";
import type { Mt5HistoryTrade } from "@/lib/mt5/types";

const MAX_BATCH_TRADES = 500;

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const forceRefresh =
      url.searchParams.get("forceRefresh") === "1" ||
      url.searchParams.get("forceRefresh") === "true";

    const workerResult = getLatestMt5Result();
    const trades =
      workerResult?.history && workerResult.history.length > 0
        ? workerResult.history
        : getMt5History();

    const clamped = trades.slice(0, MAX_BATCH_TRADES);
    const result = await evaluateBatchCounterfactuals(clamped, {
      serverOffsetHours: workerResult?.serverOffsetHours,
      forceRefresh,
    });

    return Response.json({
      success: true,
      ...result,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to evaluate shadow counterfactuals";
    return Response.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    let body: {
      trades?: Mt5HistoryTrade[];
      serverOffsetHours?: number;
      forceRefresh?: boolean;
    } = {};
    try {
      body = (await req.json()) as typeof body;
    } catch {
      body = {};
    }

    const workerResult = getLatestMt5Result();
    const fallbackTrades =
      workerResult?.history && workerResult.history.length > 0
        ? workerResult.history
        : getMt5History();

    const inputTrades = Array.isArray(body.trades) ? body.trades : fallbackTrades;
    const clamped = inputTrades.slice(0, MAX_BATCH_TRADES);
    const serverOffsetHours =
      typeof body.serverOffsetHours === "number" && Number.isFinite(body.serverOffsetHours)
        ? body.serverOffsetHours
        : workerResult?.serverOffsetHours;

    const result = await evaluateBatchCounterfactuals(clamped, {
      serverOffsetHours,
      forceRefresh: Boolean(body.forceRefresh),
    });

    return Response.json({
      success: true,
      ...result,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to evaluate shadow counterfactuals";
    return Response.json({ success: false, error: message }, { status: 500 });
  }
}
