import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/api/response";
import {
  runAlgoBacktest,
  runMonteCarloSimulation,
  runWalkForwardValidation,
} from "@/lib/algo/backtester";
import { loadAlgoHistoricalBars } from "@/lib/algo/data-loader";
import { precomputeAlgoFeatures } from "@/lib/algo/features";
import { algoStrategySpecSchema } from "@/lib/algo/types";
import { toUnixSeconds } from "@/lib/forex/candle";

const backtestRequestSchema = z.object({
  spec: algoStrategySpecSchema,
  barsCount: z.number().int().min(100).max(25000).default(3000),
  initialBalance: z.number().min(100).max(10_000_000).default(10_000),
  spreadPoints: z.number().min(0).optional(),
  slippagePoints: z.number().min(0).optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = backtestRequestSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid backtest request", "VALIDATION_ERROR", 400, parsed.error.flatten());
    }

    const { spec, barsCount, initialBalance, spreadPoints, slippagePoints } = parsed.data;
    const loaded = await loadAlgoHistoricalBars({
      symbol: spec.symbol,
      timeframe: spec.timeframe,
      htfTimeframe: spec.htfTimeframe,
      barsCount,
    });

    if (loaded.ltfBars.length < 60) {
      return apiError(
        `Insufficient historical candles for ${spec.symbol} ${spec.timeframe} (${loaded.ltfBars.length} bars)`,
        "INSUFFICIENT_DATA",
        400,
      );
    }

    const featureCache = precomputeAlgoFeatures(
      loaded.ltfBars,
      loaded.htfBars,
      spec.htfTimeframe,
    );
    const splitIndex = Math.max(40, Math.floor(loaded.ltfBars.length * 0.7));

    const result = runAlgoBacktest(spec, loaded.ltfBars, loaded.htfBars, {
      featureCache,
      initialBalance,
      spreadPoints,
      slippagePoints,
      splitIndex,
    });

    const walkForward = runWalkForwardValidation(spec, loaded.ltfBars, loaded.htfBars, {
      featureCache,
      initialBalance,
      spreadPoints,
      slippagePoints,
    });

    const monteCarlo = runMonteCarloSimulation(
      result.trades,
      initialBalance,
      spec.exit.riskPercent,
      500,
      42,
    );

    const chartSlice = loaded.ltfBars.slice(-2500);
    const candles = chartSlice.map((b) => ({
      time: toUnixSeconds(b.timestamp),
      timestamp: b.timestamp,
      open: b.open,
      high: b.high,
      low: b.low,
      close: b.close,
      volume: b.volume ?? 0,
    }));

    return apiSuccess({
      result,
      walkForward,
      monteCarlo,
      candles,
      dataMeta: {
        source: loaded.source,
        ltfCount: loaded.ltfBars.length,
        htfCount: loaded.htfBars.length,
        fromTs: loaded.ltfBars[0]?.timestamp ?? 0,
        toTs: loaded.ltfBars[loaded.ltfBars.length - 1]?.timestamp ?? 0,
      },
    });
  } catch (err) {
    return apiError(
      err instanceof Error ? err.message : "Backtest failed",
      "BACKTEST_ERROR",
      500,
    );
  }
}
