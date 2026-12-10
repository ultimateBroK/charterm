import type { OhlcBar } from "@/lib/forex/analyze";
import { queryHistoricalCandles, saveCandlesBatch } from "@/lib/forex/candle-storage";
import { fetchGateKlines, fetchGateTicker } from "@/lib/forex/gate";
import { getMarketFeedHub } from "@/lib/forex/market-feed-hub";
import {
  evaluateOrbLiveState,
  normalizeOrbSymbol,
  ORB_SYMBOL_CONFIG,
  ORB_SYMBOLS,
  type OrbLiveState,
  type OrbPortfolioStats,
  type OrbSignalRecord,
  type OrbSymbol,
} from "./orb-engine";
import {
  getOrbPortfolioSnapshot,
  listOrbSignalsInDb,
  syncOrbSignalsForSymbol,
} from "./orb-repository";

export type OrbTelemetryPayload = {
  symbol: OrbSymbol;
  timeframe: "m5" | "m15";
  accountBalance: number;
  riskPercent: number;
  liveState: OrbLiveState;
  candles: OhlcBar[];
  openSignal: OrbSignalRecord | null;
  latestSignal: OrbSignalRecord | null;
  signals: OrbSignalRecord[];
  stats: OrbPortfolioStats;
  dataSource: string;
  generatedAt: string;
};

const ORB_BACKFILL_DAYS = 65;
const ORB_RESPONSE_TTL_MS = 10_000;
const orbCache = new Map<string, { at: number; payload: OrbTelemetryPayload }>();
const syncedHistorySymbols = new Set<OrbSymbol>();

export async function loadOrbBarsForSymbol(
  symbol: OrbSymbol,
  opts?: { fullBackfill?: boolean },
): Promise<{ bars: OhlcBar[]; livePrice: number | null; source: string }> {
  const cfg = ORB_SYMBOL_CONFIG[symbol];
  const tf = cfg.timeframe;
  const nowSec = Math.floor(Date.now() / 1000);
  const localBars = queryHistoricalCandles({ symbol, timeframe: tf, limit: 15_000 });

  const needsFullBackfill =
    Boolean(opts?.fullBackfill) ||
    !syncedHistorySymbols.has(symbol) ||
    localBars.length < 1500;

  let gateBars: OhlcBar[] = [];
  let source = "sqlite";

  try {
    if (needsFullBackfill) {
      const beginSec = nowSec - ORB_BACKFILL_DAYS * 86_400;
      gateBars = await fetchGateKlines(symbol, tf, {
        beginTimeSec: beginSec,
        endTimeSec: nowSec,
        maxChunks: tf === "m5" ? 36 : 16,
      });
      if (gateBars.length > 0) {
        syncedHistorySymbols.add(symbol);
        source = "gate_tradfi";
      }
    } else {
      gateBars = await fetchGateKlines(symbol, tf, { limit: 160 });
      if (gateBars.length > 0) source = "gate_tradfi";
    }
  } catch {
    /* keep localBars fallback */
  }

  if (gateBars.length > 0) {
    try {
      saveCandlesBatch(symbol, tf, gateBars);
    } catch {
      /* persistence best-effort */
    }
  }

  const merged = new Map<number, OhlcBar>();
  for (const b of localBars) merged.set(b.timestamp, b);
  for (const b of gateBars) merged.set(b.timestamp, b);

  // Merge any active live bar from MarketFeedHub
  let livePrice: number | null = null;
  try {
    const hub = getMarketFeedHub();
    const active = hub.getAggregator().getCandle(symbol, tf);
    if (active && active.timestamp > 0 && active.close > 0) {
      livePrice = active.close;
    }
  } catch {
    /* ignore hub unavailable */
  }

  if (livePrice === null) {
    try {
      const ticker = await fetchGateTicker(symbol);
      if ("price" in ticker && Number.isFinite(ticker.price)) {
        livePrice = ticker.price;
      }
    } catch {
      /* ignore ticker failure */
    }
  }

  const bars = Array.from(merged.values()).sort((a, b) => a.timestamp - b.timestamp);
  if (livePrice === null && bars.length > 0) {
    livePrice = bars[bars.length - 1]!.close;
  }

  return { bars, livePrice, source };
}

export async function buildOrbTelemetry(opts?: {
  symbol?: string | null;
  accountBalance?: number;
  riskPercent?: number;
  scanAll?: boolean;
  bypassCache?: boolean;
}): Promise<OrbTelemetryPayload> {
  const symbol = normalizeOrbSymbol(opts?.symbol);
  const cfg = ORB_SYMBOL_CONFIG[symbol];
  const accountBalance = opts?.accountBalance ?? 10_000;
  const riskPercent = opts?.riskPercent ?? 0.5;
  const cacheKey = `${symbol}:${accountBalance}:${riskPercent}:${Boolean(opts?.scanAll)}`;

  if (!opts?.bypassCache) {
    const cached = orbCache.get(cacheKey);
    if (cached && Date.now() - cached.at < ORB_RESPONSE_TTL_MS) {
      return cached.payload;
    }
  }

  // Ensure all 4 symbols have at least initial DB sync when scanAll is requested or portfolio DB is empty
  const existingAll = listOrbSignalsInDb({ symbol: "ALL", limit: 10 });
  const shouldScanAll = Boolean(opts?.scanAll) || existingAll.length === 0;

  let activeBars: OhlcBar[] = [];
  let activeLivePrice: number | null = null;
  let activeSource = "gate_tradfi";

  if (shouldScanAll) {
    for (const sym of ORB_SYMBOLS) {
      const loaded = await loadOrbBarsForSymbol(sym, { fullBackfill: Boolean(opts?.scanAll) });
      syncOrbSignalsForSymbol({
        symbol: sym,
        bars: loaded.bars,
        livePrice: loaded.livePrice,
        accountBalance,
        riskPercent,
      });
      if (sym === symbol) {
        activeBars = loaded.bars;
        activeLivePrice = loaded.livePrice;
        activeSource = loaded.source;
      }
    }
  } else {
    const loaded = await loadOrbBarsForSymbol(symbol);
    activeBars = loaded.bars;
    activeLivePrice = loaded.livePrice;
    activeSource = loaded.source;
    syncOrbSignalsForSymbol({
      symbol,
      bars: activeBars,
      livePrice: activeLivePrice,
      accountBalance,
      riskPercent,
    });
  }

  const liveState = evaluateOrbLiveState(activeBars, symbol, Date.now());
  if (activeLivePrice && activeLivePrice > 0) {
    liveState.latestPrice = Number(activeLivePrice.toFixed(cfg.decimals));
  }

  const portfolio = getOrbPortfolioSnapshot({ symbol: "ALL", initialBalance: accountBalance });
  const symbolSignals = portfolio.signals.filter((s) => s.symbol === symbol);
  const openSignal = symbolSignals.find((s) => s.status === "PENDING" || s.status === "ACTIVE") ?? null;
  const latestSignal = openSignal ?? symbolSignals[0] ?? null;

  const payload: OrbTelemetryPayload = {
    symbol,
    timeframe: cfg.timeframe,
    accountBalance,
    riskPercent,
    liveState,
    candles: activeBars.slice(-220),
    openSignal,
    latestSignal,
    signals: portfolio.signals,
    stats: portfolio.stats,
    dataSource: activeSource,
    generatedAt: new Date().toISOString(),
  };

  orbCache.set(cacheKey, { at: Date.now(), payload });
  return payload;
}

export function clearOrbTelemetryCache(): void {
  orbCache.clear();
}
