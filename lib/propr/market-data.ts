import type { OhlcBar } from "@/lib/forex/analyze";
import { TIMEFRAME_CONFIG } from "@/lib/forex/candle-aggregator";
import type { ForexTimeframe } from "@/lib/forex/series-types";
import {
  isProprSupportedSymbol,
  resolveHyperliquidCoinForChartermSymbol,
} from "./symbol-map";
import { proprFetch } from "./transport";
import { getProprWsHub } from "./ws-hub";

const HYPERLIQUID_INFO_URL = "https://api.hyperliquid.xyz/info";
const DEFAULT_TIMEOUT_MS = 8_000;

/** Maps Charterm timeframes to Hyperliquid `candleSnapshot` intervals. */
const HL_INTERVAL_MAP: Partial<Record<ForexTimeframe, string>> = {
  m1: "1m",
  m3: "3m",
  m5: "5m",
  m15: "15m",
  m30: "30m",
  h1: "1h",
  h2: "2h",
  h4: "4h",
  h8: "8h",
  h12: "12h",
  d1: "1d",
  w1: "1w",
  mn: "1M",
};

interface HyperliquidCandleRaw {
  t: number; // open time ms
  T?: number; // close time ms
  o: string | number;
  h: string | number;
  l: string | number;
  c: string | number;
  v?: string | number;
}

export { isProprSupportedSymbol };

export function resolveHyperliquidInterval(tf: ForexTimeframe): string {
  return HL_INTERVAL_MAP[tf] ?? "1h";
}

/**
 * Fetches OHLCV historical candles matching Propr's exact Hyperliquid execution feed
 * via Hyperliquid's public `/info` (`candleSnapshot`) endpoint (no API key required).
 */
export async function fetchHyperliquidKlines(
  symbol: string,
  timeframe: ForexTimeframe,
  opts?: {
    count?: number;
    beforeTs?: number;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
  },
): Promise<OhlcBar[]> {
  const coin = resolveHyperliquidCoinForChartermSymbol(symbol);
  if (!coin) return [];

  const interval = resolveHyperliquidInterval(timeframe);
  const stepMs = TIMEFRAME_CONFIG[timeframe]?.ms ?? 3_600_000;
  const count = Math.min(2000, Math.max(50, opts?.count ?? 500));
  const endTime = opts?.beforeTs ? Math.max(0, opts.beforeTs - 1) : Date.now();
  // Pad span slightly to cover quiet/weekend slots on HIP-3 instruments
  const spanMultiplier = coin.startsWith("xyz:") ? 1.5 : 1.1;
  const startTime = Math.max(0, endTime - Math.ceil(stepMs * count * spanMultiplier));

  const fetchFn = opts?.fetchImpl ?? fetch;
  const res = await fetchFn(HYPERLIQUID_INFO_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      type: "candleSnapshot",
      req: {
        coin,
        interval,
        startTime,
        endTime,
      },
    }),
    signal: AbortSignal.timeout(opts?.timeoutMs ?? DEFAULT_TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`Hyperliquid candleSnapshot HTTP ${res.status}`);
  }

  const raw = (await res.json()) as unknown;
  if (!Array.isArray(raw)) return [];

  const bars: OhlcBar[] = [];
  for (const item of raw as HyperliquidCandleRaw[]) {
    const timestamp = Number(item?.t);
    const open = Number(item?.o);
    const high = Number(item?.h);
    const low = Number(item?.l);
    const close = Number(item?.c);
    const volume = item?.v !== undefined ? Number(item.v) : 0;

    if (
      !Number.isFinite(timestamp) ||
      timestamp <= 0 ||
      !Number.isFinite(open) ||
      !Number.isFinite(high) ||
      !Number.isFinite(low) ||
      !Number.isFinite(close) ||
      open <= 0 ||
      high <= 0 ||
      low <= 0 ||
      close <= 0
    ) {
      continue;
    }

    if (opts?.beforeTs && timestamp >= opts.beforeTs) continue;

    bars.push({
      timestamp,
      open,
      high: Math.max(high, open, close),
      low: Math.min(low, open, close),
      close,
      volume: Number.isFinite(volume) && volume >= 0 ? volume : 0,
    });
  }

  bars.sort((a, b) => a.timestamp - b.timestamp);
  return bars.length > count ? bars.slice(-count) : bars;
}

/**
 * Returns the latest live mark price for a Charterm symbol from Propr WS cache,
 * falling back to Hyperliquid public `allMids` if WS has not yet received a mark.
 */
export async function fetchProprLiveMark(
  symbol: string,
  opts?: { fetchImpl?: typeof fetch; timeoutMs?: number },
): Promise<number | null> {
  const coin = resolveHyperliquidCoinForChartermSymbol(symbol);
  if (!coin) return null;

  const cached = getProprWsHub().getLatestMarks()[coin];
  if (typeof cached === "number" && Number.isFinite(cached) && cached > 0) {
    return cached;
  }

  try {
    const fetchFn = opts?.fetchImpl ?? fetch;
    const colonIdx = coin.indexOf(":");
    const body =
      colonIdx > 0
        ? { type: "allMids", dex: coin.slice(0, colonIdx) }
        : { type: "allMids" };
    const res = await fetchFn(HYPERLIQUID_INFO_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(opts?.timeoutMs ?? 5_000),
    });
    if (!res.ok) return null;
    const mids = (await res.json()) as Record<string, string | number>;
    const px = Number(mids?.[coin]);
    return Number.isFinite(px) && px > 0 ? px : null;
  } catch {
    return null;
  }
}

export interface ProprAssetTradingMeta {
  asset: string;
  makerFeeRate: number;
  takerFeeRate: number;
  maxOrderNotionalValue: number | null;
  status: string;
}

const UNIVERSE_META_TTL_MS = 5 * 60_000;
let universeMetaCache: {
  expiresAt: number;
  byAsset: Map<string, ProprAssetTradingMeta>;
} | null = null;

/**
 * Fetches per-asset fee schedule (`maker` / `taker`) and `maxOrderNotionalValue`
 * from `https://www.propr.xyz/api/universe/config` (cached for 5 minutes).
 */
export async function fetchProprAssetTradingMeta(
  assetOrSymbol: string,
  opts?: { fetchImpl?: typeof fetch; timeoutMs?: number },
): Promise<ProprAssetTradingMeta | null> {
  const coin =
    resolveHyperliquidCoinForChartermSymbol(assetOrSymbol) ?? assetOrSymbol.trim();
  if (!coin) return null;

  if (!universeMetaCache || universeMetaCache.expiresAt <= Date.now()) {
    try {
      const res = await proprFetch("https://www.propr.xyz/api/universe/config", {
        headers: { Accept: "application/json" },
        timeoutMs: opts?.timeoutMs ?? 5_000,
        fetchImpl: opts?.fetchImpl,
      });
      if (res.ok) {
        const json = (await res.json()) as {
          data?: Array<{
            asset?: string;
            status?: string;
            maxOrderNotionalValue?: string | number | null;
            feeSchedule?: { maker?: string | number; taker?: string | number } | null;
          }>;
        };
        const map = new Map<string, ProprAssetTradingMeta>();
        for (const item of json?.data ?? []) {
          if (!item?.asset) continue;
          const maker = Number(item.feeSchedule?.maker);
          const taker = Number(item.feeSchedule?.taker);
          const maxNotional = Number(item.maxOrderNotionalValue);
          map.set(item.asset.toUpperCase(), {
            asset: item.asset,
            makerFeeRate: Number.isFinite(maker) && maker >= 0 ? maker : 0.00015,
            takerFeeRate: Number.isFinite(taker) && taker >= 0 ? taker : 0.00045,
            maxOrderNotionalValue:
              Number.isFinite(maxNotional) && maxNotional > 0 ? maxNotional : null,
            status: item.status ?? "whitelisted",
          });
        }
        universeMetaCache = {
          expiresAt: Date.now() + UNIVERSE_META_TTL_MS,
          byAsset: map,
        };
      }
    } catch {
      // Keep stale cache or return null cleanly
    }
  }

  return universeMetaCache?.byAsset.get(coin.toUpperCase()) ?? null;
}
