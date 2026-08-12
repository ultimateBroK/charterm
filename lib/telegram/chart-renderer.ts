/**
 * Position chart renderer — server-only.
 *
 * Data source chain for the candlestick backdrop:
 *   1. Gate TradFi (existing, cached, no auth) — m15, then h1, then m5
 *   2. Official MetaTrader MarketData MCP (https://www.metatrader.com/mcp,
 *      `mq-…` key from runtime config) — 1h bars, for symbols Gate lacks
 *
 * Rasterizes the SVG with `sharp` at 2x scale → crisp PNG for Telegram.
 * Returns null when neither source has data for the symbol (caller then
 * sends the text notification without the image).
 */
import sharp from "sharp";
import type { OhlcBar } from "@/lib/forex/analyze";
import { fetchGateKlines } from "@/lib/forex/gate";
import {
  buildPositionChartSvg,
  CHART_WIDTH,
  CHART_HEIGHT,
  type PositionChartLevels,
} from "./chart-image";
import {
  fetchMtMarketDataKlines,
  toOhlcBars,
  type MtMarketDataTimeframe,
} from "@/lib/mt5/market-data";

export type ChartBarSource = {
  bars: OhlcBar[];
  timeframe: string;
  source: "gate" | "mt-marketdata";
};

const MIN_BARS = 30;
const MAX_BARS = 110;

// M5 first — the user wants the chart scaled to the 5-minute frame (real
// price action around the entry), then m15/h1 as fallbacks.
const GATE_TF_PRIORITY: Array<"m5" | "m15" | "h1"> = ["m5", "m15", "h1"];

// Tiny RAM cache (60s) so several positions on the same symbol share one
// kline fetch instead of hammering Gate / MetaTrader MCP.
const barCache = new Map<string, { data: ChartBarSource; ts: number }>();
const BAR_CACHE_TTL_MS = 60_000;

/** Fetch OHLCV bars for a symbol, trying Gate timeframes then MT MarketData. */
export async function fetchChartBars(
  symbol: string,
  mtMarketDataKey?: string
): Promise<ChartBarSource | null> {
  const cacheKey = `${symbol}:${mtMarketDataKey ? "mt" : "gate"}`;
  const hit = barCache.get(cacheKey);
  if (hit && Date.now() - hit.ts < BAR_CACHE_TTL_MS) {
    return hit.data;
  }

  const fresh = await fetchChartBarsUncached(symbol, mtMarketDataKey);
  if (fresh) {
    barCache.set(cacheKey, { data: fresh, ts: Date.now() });
    // keep the cache bounded
    if (barCache.size > 64) {
      const oldest = barCache.keys().next().value;
      if (oldest !== undefined) barCache.delete(oldest);
    }
  }
  return fresh;
}

async function fetchChartBarsUncached(
  symbol: string,
  mtMarketDataKey?: string
): Promise<ChartBarSource | null> {
  for (const tf of GATE_TF_PRIORITY) {
    try {
      const bars = await fetchGateKlines(symbol, tf, 300);
      if (bars.length >= MIN_BARS) {
        return { bars: bars.slice(-MAX_BARS), timeframe: tf.toUpperCase(), source: "gate" };
      }
    } catch {
      // try next timeframe
    }
  }

  if (mtMarketDataKey) {
    try {
      const toIso = new Date().toISOString();
      const fromIso = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
      const tf: MtMarketDataTimeframe = "1h";
      const raw = await fetchMtMarketDataKlines(
        mtMarketDataKey,
        symbol,
        tf,
        fromIso,
        toIso
      );
      const bars = toOhlcBars(raw);
      if (bars.length >= MIN_BARS) {
        return { bars: bars.slice(-MAX_BARS), timeframe: "H1", source: "mt-marketdata" };
      }
    } catch {
      // no bars available from MetaTrader MCP either
    }
  }

  return null;
}

export type RenderPositionChartOptions = {
  language?: "vi" | "en";
  mtMarketDataKey?: string;
  sourceNote?: string;
};

/**
 * Render a position chart PNG (black theme, ENTRY/TP/SL levels drawn).
 * Returns null when no price data exists for the symbol.
 */
export async function renderPositionChartPng(
  symbol: string,
  position: PositionChartLevels,
  opts: RenderPositionChartOptions = {}
): Promise<Buffer | null> {
  const data = await fetchChartBars(symbol, opts.mtMarketDataKey);
  if (!data) return null;

  const sourceNote =
    opts.sourceNote ??
    (data.source === "gate"
      ? "Nguồn: Gate TradFi · MetaTrader MCP fallback"
      : "Nguồn: MetaTrader MarketData MCP");

  const svg = buildPositionChartSvg({
    bars: data.bars,
    symbol,
    position,
    language: opts.language ?? "vi",
    timeframeLabel: data.timeframe,
    sourceNote,
  });

  // 2x rasterization for a crisp image on Telegram.
  const png = await sharp(Buffer.from(svg), {
    density: 288, // 2x of 144dpi → 3200x1800 output
  })
    .resize(CHART_WIDTH * 2, CHART_HEIGHT * 2, { kernel: "lanczos3" })
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toBuffer();

  return png;
}

/** Convenience: build a demo position (used by the "Test chart" button). */
export function buildDemoPosition(
  symbol: string,
  price: number,
  overrides: Partial<PositionChartLevels> = {}
): PositionChartLevels {
  const digits = price < 20 ? 5 : 2;
  const scale = Math.pow(10, -digits);
  const type = overrides.type ?? "BUY";
  const openPrice = overrides.openPrice ?? price;
  const tp =
    overrides.tp ??
    (type === "BUY"
      ? openPrice + 200 * scale * 2
      : openPrice - 200 * scale * 2);
  const sl =
    overrides.sl ??
    (type === "BUY"
      ? openPrice - 150 * scale * 2
      : openPrice + 150 * scale * 2);
  return {
    type,
    openPrice,
    sl,
    tp,
    volume: overrides.volume ?? 0.1,
    ticket: overrides.ticket ?? 1000001,
    currentPrice: overrides.currentPrice ?? openPrice,
    profit: overrides.profit,
  };
}
