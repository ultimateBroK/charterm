import type { BacktestRecord, EntryExecutionMode } from "./backtest";
import {
  updateBacktestRecord,
  getContractSize,
  getSymbolPipMultiplier,
  normalizeTimeframe,
} from "./backtest";

export type AutoTrackerProgress = {
  totalPending: number;
  processed: number;
  updatedWins: number;
  updatedLosses: number;
  updatedPending: number;
  errors: number;
};

/**
 * Parse a price range from free text.
 *
 * Without `reference`: legacy behavior — min/max of the first two numbers.
 * With `reference`: keep only numbers within ±50% of the reference price,
 * then take min/max/avg of the survivors. This filters out non-price numbers
 * like Fib ratios — "4380.5 (below OTE 0.705 Fib level)" used to yield
 * min=0.705/avg≈2190, silently corrupting the stop loss.
 */
export function parsePriceRange(
  text?: string,
  reference?: number,
): { min?: number; max?: number; avg?: number } {
  if (!text) return {};
  const matches = text.match(/\d+(\.\d+)?/g);
  if (!matches || matches.length === 0) return {};
  let nums = matches
    .map(Number)
    .filter((n) => !isNaN(n) && Number.isFinite(n) && n > 0);
  if (nums.length === 0) return {};

  if (reference != null && Number.isFinite(reference) && reference > 0) {
    const plausible = nums.filter(
      (n) => Math.abs(n - reference) / reference <= 0.5,
    );
    if (plausible.length > 0) nums = plausible;
  }

  if (nums.length === 1) {
    return { min: nums[0], max: nums[0], avg: nums[0] };
  }
  const min = Math.min(...nums);
  const max = Math.max(...nums);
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
    const rawBars = data?.candle?.data || data?.bars;
    if (!Array.isArray(rawBars) || rawBars.length === 0) return null;

    return rawBars.map((b: any) => ({
      timestamp:
        typeof b.time === "number"
          ? b.time * 1000
          : typeof b.timestamp === "number"
            ? b.timestamp
            : Date.now(),
      open: Number(b.open),
      high: Number(b.high),
      low: Number(b.low),
      close: Number(b.close),
    }));
  } catch (e) {
    console.error(`Failed to fetch bars for ${symbol} ${timeframe}`, e);
    return null;
  }
}

/**
 * Sensible per-asset default SL/TP distances when a record is missing levels.
 * Percent-based for 1-unit contracts (crypto/indices), fixed distances for
 * XAU/XAG and standard forex. Never a single 0.003 blanket value — that was
 * nonsense for BTC/USD (TP ~0.006 away) and XAU alike.
 */
export function defaultSlTpForSymbol(
  symbol: string,
  price: number,
): { sl: number; tp: number } {
  const sym = symbol.toUpperCase().replace(/[\s/_-]+/g, "");
  if (sym.includes("JPY")) return { sl: 0.3, tp: 0.6 }; // ~30/60 pips
  if (sym.includes("XAU") || sym.includes("GOLD")) return { sl: 15, tp: 30 };
  if (sym.includes("XAG") || sym.includes("SILVER")) return { sl: 0.5, tp: 1 };
  if (getContractSize(sym) === 1) {
    // Crypto / indices: proportional to price (~0.5% SL / 1% TP)
    return { sl: price * 0.005, tp: price * 0.01 };
  }
  return { sl: 0.003, tp: 0.006 }; // standard forex ~30/60 pips
}

export type EvaluatedTradeOutcome = {
  status: "win" | "loss" | "filled" | "pending" | "invalidated";
  isTriggered: boolean;
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  exitPrice?: number;
  exitDate?: string;
  currentPrice?: number;
  pnlPips?: number;
  pnlUsd?: number;
  realizedRrRatio?: number;
  summaryText: string;
};

/**
 * Evaluate trade setup against real market price bars.
 */
export function evaluateTradeOutcome(
  record: {
    symbol: string;
    signal: "buy" | "sell" | "wait";
    createdAt: string;
    entryPrice?: number;
    priceAtSignal: number;
    entryZone?: string;
    stopLoss?: number;
    invalidationText?: string;
    takeProfit?: number;
    targets?: string[];
    entryMode?: EntryExecutionMode;
    status?: string;
    lotSize?: number;
  },
  bars: Array<{ timestamp: number; open: number; high: number; low: number; close: number }>,
  overrideEntryMode?: EntryExecutionMode,
): EvaluatedTradeOutcome {
  const mode = overrideEntryMode || record.entryMode || "touch";

  let entryPrice = record.entryPrice;
  const entryRange = parsePriceRange(record.entryZone, record.priceAtSignal);

  if (!entryPrice) {
    if (mode === "midpoint" && entryRange.avg) {
      entryPrice = entryRange.avg;
    } else if (mode === "market") {
      entryPrice = record.priceAtSignal;
    } else if (mode === "touch" && entryRange.min && entryRange.max) {
      entryPrice = record.signal === "buy" ? entryRange.max : entryRange.min;
    } else {
      entryPrice = record.priceAtSignal;
    }
  }

  let stopLoss = record.stopLoss;
  if (!stopLoss && record.invalidationText) {
    const parsedSL = parsePriceRange(record.invalidationText, entryPrice);
    if (parsedSL.avg) stopLoss = parsedSL.avg;
  }

  let takeProfit = record.takeProfit;
  if (!takeProfit && record.targets?.[0]) {
    const parsedTP = parsePriceRange(record.targets[0], entryPrice);
    if (parsedTP.avg) takeProfit = parsedTP.avg;
  }

  if (!stopLoss || !takeProfit) {
    const { sl, tp } = defaultSlTpForSymbol(record.symbol, entryPrice);
    if (!stopLoss) {
      stopLoss = record.signal === "buy" ? entryPrice - sl : entryPrice + sl;
    }
    if (!takeProfit) {
      takeProfit = record.signal === "buy" ? entryPrice + tp : entryPrice - tp;
    }
  }

  const createdTime = new Date(record.createdAt).getTime();
  // Filter ONLY candles that closed AT or AFTER signal creation.
  // No lookahead buffer: a candle that opened before the signal could not
  // have been "triggered" by it — its final high/low is only known at close.
  const evalBars = bars.filter((b) => b.timestamp >= createdTime);
  const lastBar = bars[bars.length - 1];
  const currentPrice = lastBar?.close ?? entryPrice;

  if (evalBars.length === 0) {
    // No new completed candles after signal creation -> setup remains PENDING
    return {
      status: "pending",
      isTriggered: record.status === "filled",
      entryPrice: Number(entryPrice.toFixed(5)),
      stopLoss: Number(stopLoss.toFixed(5)),
      takeProfit: Number(takeProfit.toFixed(5)),
      currentPrice: Number(currentPrice.toFixed(5)),
      pnlPips: 0,
      pnlUsd: 0,
      summaryText: `⏳ Pending Entry · Waiting for future price action (Signal price: ${entryPrice})`,
    };
  }

  let isTriggered = mode === "market" || record.status === "filled";
  let resolvedStatus: "win" | "loss" | "filled" | "pending" = "pending";
  let exitPrice: number | undefined = undefined;
  let exitDate: string | undefined = undefined;

  for (const bar of evalBars) {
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

      // Edge Case: If limit order was NOT triggered yet, but price crossed SL -> Cancel/Invalidate unfilled limit order!
      if (!isTriggered) {
        const isSlBreached = record.signal === "buy" ? low <= stopLoss : high >= stopLoss;
        if (isSlBreached) {
          return {
            status: "invalidated",
            isTriggered: false,
            entryPrice: Number(entryPrice.toFixed(5)),
            stopLoss: Number(stopLoss.toFixed(5)),
            takeProfit: Number(takeProfit.toFixed(5)),
            currentPrice: Number(currentPrice.toFixed(5)),
            pnlPips: 0,
            pnlUsd: 0,
            summaryText: `🚫 Limit Order Unfilled · Price invalidated SL before entry was touched`,
          };
        }
      }
    }

    if (isTriggered) {
      if (record.signal === "buy") {
        const hitSl = low <= stopLoss;
        const hitTp = high >= takeProfit;
        if (hitSl && hitTp) {
          // Single-candle ambiguity: determine which level was closer to bar.open
          const distToSl = Math.abs(bar.open - stopLoss);
          const distToTp = Math.abs(bar.open - takeProfit);
          if (distToTp < distToSl) {
            resolvedStatus = "win";
            exitPrice = takeProfit;
          } else {
            resolvedStatus = stopLoss >= entryPrice ? "win" : "loss";
            exitPrice = stopLoss;
          }
          exitDate = new Date(bar.timestamp).toISOString();
          break;
        } else if (hitSl) {
          resolvedStatus = stopLoss >= entryPrice ? "win" : "loss";
          exitPrice = stopLoss;
          exitDate = new Date(bar.timestamp).toISOString();
          break;
        } else if (hitTp) {
          resolvedStatus = "win";
          exitPrice = takeProfit;
          exitDate = new Date(bar.timestamp).toISOString();
          break;
        }
      } else if (record.signal === "sell") {
        const hitSl = high >= stopLoss;
        const hitTp = low <= takeProfit;
        if (hitSl && hitTp) {
          // Single-candle ambiguity: determine which level was closer to bar.open
          const distToSl = Math.abs(bar.open - stopLoss);
          const distToTp = Math.abs(bar.open - takeProfit);
          if (distToTp < distToSl) {
            resolvedStatus = "win";
            exitPrice = takeProfit;
          } else {
            resolvedStatus = stopLoss <= entryPrice ? "win" : "loss";
            exitPrice = stopLoss;
          }
          exitDate = new Date(bar.timestamp).toISOString();
          break;
        } else if (hitSl) {
          resolvedStatus = stopLoss <= entryPrice ? "win" : "loss";
          exitPrice = stopLoss;
          exitDate = new Date(bar.timestamp).toISOString();
          break;
        } else if (hitTp) {
          resolvedStatus = "win";
          exitPrice = takeProfit;
          exitDate = new Date(bar.timestamp).toISOString();
          break;
        }
      }
    }
  }

  if (resolvedStatus === "pending" && isTriggered) {
    resolvedStatus = "filled";
  }

  const mult = getSymbolPipMultiplier(record.symbol);
  const targetExit = exitPrice ?? currentPrice;
  const isLong = record.signal === "buy";
  const diff = isLong ? targetExit - entryPrice : entryPrice - targetExit;
  const pnlPips = Math.round(diff * mult * 10) / 10;
  const lot = record.lotSize || 0.1;

  const contract = getContractSize(record.symbol);
  const pnlUsd = Math.round(diff * contract * lot * 100) / 100;

  const initialRisk = Math.abs(entryPrice - stopLoss);
  const realizedRrRatio = initialRisk > 0 ? Math.round((diff / initialRisk) * 100) / 100 : undefined;

  let summaryText = "";
  if (resolvedStatus === "win") {
    const isSlHit = exitPrice === stopLoss;
    summaryText = isSlHit
      ? `🎯 Trailing SL Hit in Profit (WIN @ ${exitPrice})`
      : `🎯 Target Reached (TP Hit @ ${exitPrice})`;
  } else if (resolvedStatus === "loss") {
    summaryText = `🛑 Invalidation Hit (SL Hit @ ${exitPrice})`;
  } else if (resolvedStatus === "filled") {
    summaryText = `⚡ Position Active · Current: ${currentPrice} · Floating PnL: ${pnlUsd >= 0 ? "+$" : "-$"}${Math.abs(pnlUsd).toFixed(2)}`;
  } else {
    summaryText = `⏳ Pending Entry · Waiting for level ${entryPrice}`;
  }

  return {
    status: resolvedStatus,
    isTriggered,
    entryPrice: Number(entryPrice.toFixed(5)),
    stopLoss: Number(stopLoss.toFixed(5)),
    takeProfit: Number(takeProfit.toFixed(5)),
    exitPrice: exitPrice ? Number(exitPrice.toFixed(5)) : undefined,
    exitDate,
    currentPrice: Number(currentPrice.toFixed(5)),
    pnlPips,
    pnlUsd,
    realizedRrRatio,
    summaryText,
  };
}

/**
 * How long a PENDING (unfilled limit) signal stays alive per timeframe.
 * A setup that never touched its entry zone is dead — keeping it "pending"
 * forever pollutes stats and re-scans the same stale setup every 3 minutes.
 * FILLED (open position) records are never expired by this.
 */
export const SIGNAL_TTL_HOURS: Record<string, number> = {
  m1: 3,
  m5: 6,
  m15: 12,
  m30: 18,
  h1: 24,
  h2: 36,
  h4: 72,
  d1: 168,
};

export function signalTtlMs(timeframe: string): number {
  const hours = SIGNAL_TTL_HOURS[normalizeTimeframe(timeframe)] ?? 24;
  return hours * 3600_000;
}

/**
 * Auto-simulate pending signals against historical Gate TradFi candles.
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

    // Expire stale UNFILLED setups before touching the network.
    if (record.status === "pending") {
      const ageMs = Date.now() - new Date(record.createdAt).getTime();
      const ttlMs = signalTtlMs(record.timeframe);
      if (!isNaN(ageMs) && ageMs > ttlMs) {
        updateBacktestRecord(record.id, {
          status: "canceled",
          notes: `Hết hạn tín hiệu sau ${Math.round(ttlMs / 3600_000)}h không chạm vùng entry`,
        });
        updatedCount++;
        continue;
      }
    }

    const bars = await fetchBarsForSymbol(record.symbol, record.timeframe);
    if (!bars || bars.length === 0) {
      progress.errors++;
      continue;
    }

    const evaluation = evaluateTradeOutcome(record, bars, overrideEntryMode);

    if (evaluation.status === "win" || evaluation.status === "loss") {
      updateBacktestRecord(record.id, {
        status: evaluation.status,
        entryPrice: evaluation.entryPrice,
        stopLoss: evaluation.stopLoss,
        takeProfit: evaluation.takeProfit,
        exitPrice: evaluation.exitPrice,
        exitDate: evaluation.exitDate || new Date().toISOString(),
        pnlPips: evaluation.pnlPips,
        pnlUsd: evaluation.pnlUsd,
        rrRatio: evaluation.realizedRrRatio,
      });
      updatedCount++;
      if (evaluation.status === "win") {
        wins++;
        progress.updatedWins++;
      } else {
        losses++;
        progress.updatedLosses++;
      }
    } else if (evaluation.status === "filled") {
      updateBacktestRecord(record.id, {
        status: "filled",
        entryPrice: evaluation.entryPrice,
        stopLoss: evaluation.stopLoss,
        takeProfit: evaluation.takeProfit,
        pnlPips: evaluation.pnlPips,
        pnlUsd: evaluation.pnlUsd,
      });
      if (record.status === "pending") {
        updatedCount++;
      }
    } else {
      progress.updatedPending++;
    }
  }

  return { updatedCount, wins, losses };
}
