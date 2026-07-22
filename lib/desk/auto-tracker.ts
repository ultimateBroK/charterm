import type { BacktestRecord, EntryExecutionMode } from "./backtest";
import { updateBacktestRecord } from "./backtest";

export type AutoTrackerProgress = {
  totalPending: number;
  processed: number;
  updatedWins: number;
  updatedLosses: number;
  updatedPending: number;
  errors: number;
};

/**
 * Helper to parse numbers from strings like "1.0850 - 1.0855" or "1.0850"
 */
function parsePriceRange(text?: string): { min?: number; max?: number; avg?: number } {
  if (!text) return {};
  const matches = text.match(/\d+(\.\d+)?/g);
  if (!matches || matches.length === 0) return {};
  const nums = matches.map(Number).filter((n) => !isNaN(n));
  if (nums.length === 0) return {};

  if (nums.length === 1) {
    return { min: nums[0], max: nums[0], avg: nums[0] };
  }
  const min = Math.min(nums[0], nums[1]);
  const max = Math.max(nums[0], nums[1]);
  return { min, max, avg: (min + max) / 2 };
}

/**
 * Fetch series bars from API endpoint /api/desk/series
 */
async function fetchBarsForSymbol(symbol: string, timeframe: string) {
  try {
    const res = await fetch(
      `/api/desk/series?symbol=${encodeURIComponent(symbol)}&tf=${encodeURIComponent(timeframe)}`,
      { cache: "no-store" },
    );
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data?.bars) ? data.bars : null;
  } catch (e) {
    console.error(`Failed to fetch bars for ${symbol} ${timeframe}`, e);
    return null;
  }
}

/**
 * Auto-simulate pending signals against historical Dukascopy candles.
 */
export async function autoTrackPendingSignals(
  records: BacktestRecord[],
  overrideEntryMode?: EntryExecutionMode,
  onProgress?: (progress: AutoTrackerProgress) => void,
): Promise<{ updatedCount: number; wins: number; losses: number }> {
  const targetRecords = records.filter((r) => r.status === "pending" || r.status === "filled");
  let updatedCount = 0;
  let wins = 0;
  let losses = 0;
  let errors = 0;

  const progress: AutoTrackerProgress = {
    totalPending: targetRecords.length,
    processed: 0,
    updatedWins: 0,
    updatedLosses: 0,
    updatedPending: 0,
    errors: 0,
  };

  for (const record of targetRecords) {
    progress.processed++;
    onProgress?.({ ...progress });

    const bars = await fetchBarsForSymbol(record.symbol, record.timeframe);
    if (!bars || bars.length === 0) {
      progress.errors++;
      continue;
    }

    const createdTime = new Date(record.createdAt).getTime();
    const futureBars = bars.filter((b: { timestamp: number }) => b.timestamp >= createdTime);
    if (futureBars.length === 0) continue;

    const mode = overrideEntryMode || record.entryMode || "touch";

    let entryPrice = record.entryPrice || record.priceAtSignal;
    const entryRange = parsePriceRange(record.entryZone);

    if (mode === "midpoint" && entryRange.avg) {
      entryPrice = entryRange.avg;
    } else if (mode === "market") {
      entryPrice = record.priceAtSignal;
    } else if (mode === "touch" && entryRange.min && entryRange.max) {
      entryPrice = record.signal === "buy" ? entryRange.max : entryRange.min;
    }

    let stopLoss = record.stopLoss;
    if (!stopLoss && record.invalidationText) {
      const parsedSL = parsePriceRange(record.invalidationText);
      if (parsedSL.avg) stopLoss = parsedSL.avg;
    }

    let takeProfit = record.takeProfit;
    if (!takeProfit && record.targets?.[0]) {
      const parsedTP = parsePriceRange(record.targets[0]);
      if (parsedTP.avg) takeProfit = parsedTP.avg;
    }

    if (!stopLoss || !takeProfit) {
      const defaultDist = record.symbol.includes("JPY") ? 0.3 : record.symbol.includes("XAU") ? 15.0 : 0.003;
      if (!stopLoss) {
        stopLoss = record.signal === "buy" ? entryPrice - defaultDist : entryPrice + defaultDist;
      }
      if (!takeProfit) {
        takeProfit = record.signal === "buy" ? entryPrice + defaultDist * 2 : entryPrice - defaultDist * 2;
      }
    }

    let isTriggered = mode === "market" || record.status === "filled";
    let resolvedStatus: "win" | "loss" | "filled" | null = null;
    let exitPrice: number | undefined = undefined;
    let exitTime: string | undefined = undefined;

    for (const bar of futureBars) {
      const low = bar.low;
      const high = bar.high;

      if (!isTriggered) {
        if (record.signal === "buy" && low <= entryPrice) {
          isTriggered = true;
        } else if (record.signal === "sell" && high >= entryPrice) {
          isTriggered = true;
        } else if (mode === "touch" && low <= entryPrice && high >= entryPrice) {
          isTriggered = true;
        }
      }

      if (isTriggered) {
        if (record.signal === "buy") {
          if (low <= stopLoss) {
            resolvedStatus = "loss";
            exitPrice = stopLoss;
            exitTime = new Date(bar.timestamp).toISOString();
            break;
          }
          if (high >= takeProfit) {
            resolvedStatus = "win";
            exitPrice = takeProfit;
            exitTime = new Date(bar.timestamp).toISOString();
            break;
          }
        } else if (record.signal === "sell") {
          if (high >= stopLoss) {
            resolvedStatus = "loss";
            exitPrice = stopLoss;
            exitTime = new Date(bar.timestamp).toISOString();
            break;
          }
          if (low <= takeProfit) {
            resolvedStatus = "win";
            exitPrice = takeProfit;
            exitTime = new Date(bar.timestamp).toISOString();
            break;
          }
        }
      }
    }

    if (resolvedStatus === "win" || resolvedStatus === "loss") {
      updateBacktestRecord(record.id, {
        status: resolvedStatus,
        entryPrice,
        stopLoss,
        takeProfit,
        exitPrice,
        exitDate: exitTime || new Date().toISOString(),
      });
      updatedCount++;
      if (resolvedStatus === "win") {
        wins++;
        progress.updatedWins++;
      } else {
        losses++;
        progress.updatedLosses++;
      }
    } else if (isTriggered && record.status === "pending") {
      updateBacktestRecord(record.id, {
        status: "filled",
        entryPrice,
        stopLoss,
        takeProfit,
      });
      updatedCount++;
    } else {
      progress.updatedPending++;
    }
  }

  return { updatedCount, wins, losses };
}
