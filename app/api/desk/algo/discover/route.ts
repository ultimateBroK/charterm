import { apiError, apiSuccess } from "@/lib/api/response";
import { loadAlgoHistoricalBars } from "@/lib/algo/data-loader";
import { discoverProfitableStrategies } from "@/lib/algo/discovery";
import { discoveryConfigSchema } from "@/lib/algo/types";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = discoveryConfigSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid discovery configuration", "VALIDATION_ERROR", 400, parsed.error.flatten());
    }

    const config = parsed.data;
    const loaded = await loadAlgoHistoricalBars({
      symbol: config.symbol,
      timeframe: config.timeframe,
      htfTimeframe: config.htfTimeframe,
      barsCount: config.barsCount,
    });

    if (loaded.ltfBars.length < 120) {
      return apiError(
        `Insufficient historical candles for ${config.symbol} ${config.timeframe} (${loaded.ltfBars.length} bars)`,
        "INSUFFICIENT_DATA",
        400,
      );
    }

    const discovery = discoverProfitableStrategies(config, loaded.ltfBars, loaded.htfBars);

    return apiSuccess({
      discovery,
      dataMeta: {
        source: loaded.source,
        ltfCount: loaded.ltfBars.length,
        htfCount: loaded.htfBars.length,
      },
    });
  } catch (err) {
    return apiError(
      err instanceof Error ? err.message : "Strategy discovery failed",
      "DISCOVERY_ERROR",
      500,
    );
  }
}
