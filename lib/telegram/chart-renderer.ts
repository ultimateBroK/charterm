/**
 * Position chart renderer — server-only.
 *
 * Data source chain for the candlestick backdrop:
 *   1. Gate TradFi (existing, cached, no auth) — m30, then m15, then h1, then m5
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
import { resolveForexSymbol } from "@/lib/forex/instruments";
import type { ForexTimeframe } from "@/lib/forex/series-types";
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

// M30 first — position charts are scaled to the 30-minute timeframe (M30),
// with m15/h1/m5 as fallbacks.
const GATE_TF_PRIORITY: ForexTimeframe[] = ["m30", "m15", "h1", "m5"];

// Tiny RAM cache (60s) so several positions on the same symbol share one
// kline fetch instead of hammering Gate / MetaTrader MCP.
const barCache = new Map<string, { data: ChartBarSource; ts: number }>();
const BAR_CACHE_TTL_MS = 60_000;

/** Fetch OHLCV bars for a symbol, trying Gate timeframes (M30 first) then MT MarketData. */
export async function fetchChartBars(
  symbol: string,
  mtMarketDataKey?: string,
  preferredTimeframe?: ForexTimeframe
): Promise<ChartBarSource | null> {
  const tfKey = preferredTimeframe ?? "m30";
  const cacheKey = `${symbol}:${tfKey}:${mtMarketDataKey ? "mt" : "gate"}`;
  const hit = barCache.get(cacheKey);
  if (hit && Date.now() - hit.ts < BAR_CACHE_TTL_MS) {
    return hit.data;
  }

  const fresh = await fetchChartBarsUncached(symbol, mtMarketDataKey, preferredTimeframe);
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
  mtMarketDataKey?: string,
  preferredTimeframe?: ForexTimeframe
): Promise<ChartBarSource | null> {
  // Normalize symbol (e.g. XAUUSD.x → XAUUSD, EURUSD.pro → EURUSD)
  const cleanSymbol = resolveForexSymbol(symbol) || symbol.toUpperCase().split(".")[0] || symbol;

  const priority: ForexTimeframe[] = preferredTimeframe
    ? [preferredTimeframe, ...GATE_TF_PRIORITY.filter((tf) => tf !== preferredTimeframe)]
    : GATE_TF_PRIORITY;

  for (const tf of priority) {
    try {
      const bars = await fetchGateKlines(cleanSymbol, tf, 300);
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
        cleanSymbol,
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
  timeframe?: ForexTimeframe;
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
  const data = await fetchChartBars(symbol, opts.mtMarketDataKey, opts.timeframe);
  if (!data) return null;

  let pos = { ...position };
  if (data.bars.length > 0) {
    const bars = data.bars;
    const lastBar = bars[bars.length - 1]!;

    if (pos.positions && pos.positions.length > 0) {
      pos.positions = pos.positions.map((p, idx) => {
        if (!p.openTime) {
          const entryIdx = Math.max(0, bars.length - 30 - idx * 5);
          const entryBar = bars[entryIdx] || lastBar;
          return {
            ...p,
            openTime: new Date(entryBar.timestamp).toISOString(),
            currentPrice: p.currentPrice && p.currentPrice > 0 ? p.currentPrice : lastBar.close,
          };
        }
        return p;
      });
    } else if (!pos.openTime) {
      const entryIdx = Math.max(0, bars.length - 30);
      const entryBar = bars[entryIdx]!;
      const entryPrice = pos.openPrice && pos.openPrice > 0 ? pos.openPrice : entryBar.close;
      const currentPrice = pos.currentPrice && pos.currentPrice > 0 ? pos.currentPrice : lastBar.close;

      const type = pos.type ?? "BUY";
      const digits = entryPrice < 20 ? 5 : 2;
      const scale = Math.pow(10, -digits);
      const contractSize = symbol.toUpperCase().includes("XAU") ? 100 : symbol.toUpperCase().includes("BTC") ? 1 : 100000;
      const volume = pos.volume && pos.volume > 0 ? pos.volume : 0.1;

      const profit =
        pos.profit !== undefined
          ? pos.profit
          : type === "BUY"
          ? (currentPrice - entryPrice) * volume * contractSize
          : (entryPrice - currentPrice) * volume * contractSize;

      pos = buildDemoPosition(symbol, entryPrice, {
        ...pos,
        openPrice: entryPrice,
        currentPrice,
        profit,
        openTime: new Date(entryBar.timestamp).toISOString(),
      });
    } else if ((!pos.openPrice || pos.openPrice <= 0) && lastBar.close > 0) {
      pos = buildDemoPosition(symbol, lastBar.close, pos);
    }
  }

  const sourceNote =
    opts.sourceNote ??
    (data.source === "gate"
      ? "Nguồn: Gate TradFi · MetaTrader MCP fallback"
      : "Nguồn: MetaTrader MarketData MCP");

  const svg = buildPositionChartSvg({
    bars: data.bars,
    symbol,
    position: pos,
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
  let basePrice = price;
  if (!Number.isFinite(basePrice) || basePrice <= 0) {
    const sym = symbol.toUpperCase();
    if (sym.includes("XAU") || sym.includes("GOLD")) basePrice = 2500;
    else if (sym.includes("BTC")) basePrice = 60000;
    else if (sym.includes("ETH")) basePrice = 3000;
    else if (sym.includes("JPY")) basePrice = 155;
    else if (sym.includes("EUR") || sym.includes("GBP")) basePrice = 1.1;
    else basePrice = 100;
  }

  const openPrice =
    overrides.openPrice && overrides.openPrice > 0
      ? overrides.openPrice
      : basePrice;

  const digits = openPrice < 20 ? 5 : 2;
  const scale = Math.pow(10, -digits);
  const type = overrides.type ?? "BUY";

  const tp =
    overrides.tp && overrides.tp > 0
      ? overrides.tp
      : type === "BUY"
      ? openPrice + 200 * scale * 2
      : openPrice - 200 * scale * 2;

  const sl =
    overrides.sl && overrides.sl > 0
      ? overrides.sl
      : type === "BUY"
      ? openPrice - 150 * scale * 2
      : openPrice + 150 * scale * 2;

  return {
    type,
    openPrice,
    sl,
    tp,
    volume: overrides.volume && overrides.volume > 0 ? overrides.volume : 0.1,
    ticket: overrides.ticket ?? 1000001,
    currentPrice:
      overrides.currentPrice && overrides.currentPrice > 0
        ? overrides.currentPrice
        : openPrice,
    profit: overrides.profit,
    openTime: overrides.openTime,
    isClosed: overrides.isClosed,
  };
}
