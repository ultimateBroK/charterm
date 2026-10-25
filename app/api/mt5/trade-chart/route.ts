import sharp from "sharp";
import {
  buildPositionChartSvg,
  parseMt5OpenTimeToUtcMs,
  type PositionChartLevels,
  type OhlcBar,
} from "@/lib/telegram/chart-image";
import { fetchChartBars } from "@/lib/telegram/chart-renderer";
import { getMt5History, getMt5Positions } from "@/lib/mt5/service";
import type { ForexTimeframe } from "@/lib/forex/series-types";

function computePips(
  symbol: string,
  openPrice: number,
  closePrice: number,
  type: "BUY" | "SELL"
): number {
  const diff = type === "BUY" ? closePrice - openPrice : openPrice - closePrice;
  const sym = symbol.toUpperCase();
  let pipSize = 0.0001;
  if (sym.includes("JPY")) pipSize = 0.01;
  else if (sym.includes("XAU") || sym.includes("GOLD")) pipSize = 0.1;
  else if (sym.includes("BTC") || sym.includes("ETH")) pipSize = 1.0;
  else if (sym.includes("US30") || sym.includes("NAS") || sym.includes("SPX")) pipSize = 1.0;
  return Number((diff / pipSize).toFixed(1));
}

function formatDuration(startMs: number, endMs: number): string {
  const diffSec = Math.max(0, Math.floor((endMs - startMs) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${Math.max(1, minutes)}m`;
}

/**
 * Fallback synthesizer for M30 candles when Gate/MT APIs are unavailable
 * (e.g. offline terminal, exotic pair, or deep historical date).
 */
function synthesizeM30Bars(
  openPrice: number,
  closePrice: number,
  openTs: number,
  closeTs: number
): OhlcBar[] {
  const barInterval = 30 * 60 * 1000;
  const tradeDurationMs = Math.max(barInterval, closeTs - openTs);
  const tradeBarsCount = Math.max(3, Math.min(60, Math.round(tradeDurationMs / barInterval)));

  const preBarsCount = 35;
  const postBarsCount = 18;
  const totalBars = preBarsCount + tradeBarsCount + postBarsCount;

  const startTs = openTs - preBarsCount * barInterval;
  const priceDiff = closePrice - openPrice;
  const digits = openPrice < 20 ? 4 : 2;
  const volatility = Math.max(openPrice * 0.0015, Math.abs(priceDiff) * 0.12);

  const bars: OhlcBar[] = [];
  let currentPrice = openPrice - priceDiff * 0.25;

  for (let i = 0; i < totalBars; i++) {
    const ts = startTs + i * barInterval;
    let targetPrice = openPrice;

    if (i < preBarsCount) {
      // Pre-trade context wandering around entry
      const progress = i / preBarsCount;
      targetPrice = openPrice + Math.sin(i * 0.7) * volatility * 1.2 * (1 - progress);
    } else if (i < preBarsCount + tradeBarsCount) {
      // In-trade progress from openPrice to closePrice
      const progress = (i - preBarsCount) / tradeBarsCount;
      targetPrice = openPrice + priceDiff * progress + Math.sin(i * 1.1) * volatility * 0.5;
    } else {
      // Post-trade reaction after exit
      const postProgress = (i - (preBarsCount + tradeBarsCount)) / postBarsCount;
      targetPrice = closePrice + Math.cos(i * 0.6) * volatility * (1 - postProgress * 0.5);
    }

    const open = Number(currentPrice.toFixed(digits));
    const noise = (Math.sin(i * 2.3) + Math.cos(i * 1.7)) * 0.5 * volatility;
    const close = Number((targetPrice + noise).toFixed(digits));
    const high = Number((Math.max(open, close) + Math.abs(Math.sin(i * 3.1)) * volatility * 0.8).toFixed(digits));
    const low = Number((Math.min(open, close) - Math.abs(Math.cos(i * 2.7)) * volatility * 0.8).toFixed(digits));

    currentPrice = close;
    bars.push({
      timestamp: ts,
      open,
      high,
      low,
      close,
    });
  }

  return bars;
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    let params: Record<string, any> = {};

    if (req.method === "POST") {
      try {
        params = await req.json();
      } catch {
        params = {};
      }
    }

    // Merge searchParams and body params (searchParams takes precedence if present)
    const getVal = (k: string) => url.searchParams.get(k) ?? params[k];

    const ticketRaw = getVal("ticket");
    const ticket = ticketRaw ? Number(ticketRaw) : undefined;
    let symbol = (getVal("symbol") || "").toUpperCase().trim();
    let type = (getVal("type") || "").toUpperCase().trim() as "BUY" | "SELL";
    let openPrice = getVal("openPrice") ? Number(getVal("openPrice")) : 0;
    let closePrice = getVal("closePrice") ? Number(getVal("closePrice")) : undefined;
    let sl = getVal("sl") ? Number(getVal("sl")) : 0;
    let tp = getVal("tp") ? Number(getVal("tp")) : 0;
    let volume = getVal("volume") ? Number(getVal("volume")) : 0.1;
    let profit = getVal("profit") ? Number(getVal("profit")) : undefined;
    let openTime = getVal("openTime");
    let closeTime = getVal("closeTime");
    const format = (getVal("format") || "json").toLowerCase();
    const language = (getVal("language") || "vi").toLowerCase() as "vi" | "en";

    // Auto-lookup by ticket if symbol or openPrice is missing
    if (ticket && (!symbol || openPrice <= 0)) {
      const history = getMt5History();
      const positions = getMt5Positions();
      const matchedHistory = history.find((h) => h.ticket === ticket);
      if (matchedHistory) {
        symbol = matchedHistory.symbol;
        type = matchedHistory.type;
        openPrice = matchedHistory.openPrice;
        closePrice = matchedHistory.closePrice;
        sl = matchedHistory.sl ?? 0;
        tp = matchedHistory.tp ?? 0;
        volume = matchedHistory.volume;
        profit = matchedHistory.profit;
        openTime = matchedHistory.openTime || openTime;
        closeTime = matchedHistory.closeTime || closeTime;
      } else {
        const matchedPos = positions.find((p) => p.ticket === ticket);
        if (matchedPos) {
          symbol = matchedPos.symbol;
          type = matchedPos.type;
          openPrice = matchedPos.openPrice;
          closePrice = matchedPos.currentPrice;
          sl = matchedPos.sl;
          tp = matchedPos.tp;
          volume = matchedPos.volume;
          profit = matchedPos.profit;
          openTime = matchedPos.openTime || openTime;
          closeTime = undefined; // still open
        }
      }
    }

    if (!symbol) {
      symbol = "XAUUSD";
    }
    if (!type || (type !== "BUY" && type !== "SELL")) {
      type = "BUY";
    }
    if (openPrice <= 0) {
      openPrice = symbol.includes("XAU") ? 2650.0 : symbol.includes("BTC") ? 92000.0 : 1.085;
    }
    const isClosed = Boolean(closeTime !== undefined || (closePrice !== undefined && closePrice !== openPrice));
    const effectiveClosePrice = closePrice !== undefined && closePrice > 0 ? closePrice : openPrice;

    // Resolve timestamps
    const now = Date.now();
    let openTs = openTime ? parseMt5OpenTimeToUtcMs(openTime) : null;
    let closeTs = closeTime ? parseMt5OpenTimeToUtcMs(closeTime) : null;

    if (!openTs) {
      openTs = now - 3 * 3600 * 1000; // 3 hours ago
    }
    if (isClosed && !closeTs) {
      closeTs = openTs + 1.5 * 3600 * 1000; // 1.5 hours duration
    }

    // Try fetching real M30 bars from Gate TradFi / MT
    let bars: OhlcBar[] = [];
    let barSourceNote = "Nguồn: Gate TradFi · M30";

    try {
      const fetched = await fetchChartBars(symbol, undefined, "m30" as ForexTimeframe);
      if (fetched && fetched.bars && fetched.bars.length >= 15) {
        bars = fetched.bars;
        barSourceNote = fetched.source === "gate"
          ? "Nguồn: Gate TradFi · Khung M30"
          : "Nguồn: MetaTrader MarketData MCP · Khung M30";
      }
    } catch {
      // fallback to synthesis
    }

    // Filter or slice bars to encompass the trade range
    if (bars.length >= 20) {
      const minBarTs = bars[0]!.timestamp;
      const maxBarTs = bars[bars.length - 1]!.timestamp;

      // If trade happened within the fetched bars
      if (openTs >= minBarTs && openTs <= maxBarTs) {
        // Slice a bounded window: ~35 bars before open, ~20 bars after close (or end)
        const barInterval = 30 * 60 * 1000;
        const windowStart = openTs - 35 * barInterval;
        const windowEnd = isClosed && closeTs ? closeTs + 20 * barInterval : maxBarTs;
        const sliced = bars.filter((b) => b.timestamp >= windowStart && b.timestamp <= windowEnd);
        if (sliced.length >= 20) {
          bars = sliced.slice(-110);
        } else {
          bars = bars.slice(-100);
        }
      } else {
        // Trade is outside the available live bars (historical date): synthesize context around the trade prices!
        bars = synthesizeM30Bars(openPrice, effectiveClosePrice, openTs, closeTs || now);
        barSourceNote = language === "vi" ? "Biểu đồ M30 Tái hiện Lịch sử Lệnh" : "M30 Historical Reconstructed Chart";
      }
    } else {
      // No live bars available: synthesize
      bars = synthesizeM30Bars(openPrice, effectiveClosePrice, openTs, closeTs || now);
      barSourceNote = language === "vi" ? "Biểu đồ M30 Tái hiện Lịch sử Lệnh" : "M30 Historical Reconstructed Chart";
    }

    const posLevels: PositionChartLevels = {
      type,
      openPrice,
      currentPrice: effectiveClosePrice,
      sl,
      tp,
      volume,
      ticket,
      profit,
      openTime: new Date(openTs).toISOString(),
      closeTime: closeTs ? new Date(closeTs).toISOString() : undefined,
      isClosed,
    };

    const svg = buildPositionChartSvg({
      bars,
      symbol,
      position: posLevels,
      language,
      timeframeLabel: "M30",
      sourceNote: barSourceNote,
      maxBars: 110,
    });

    if (format === "png") {
      const pngBuffer = await sharp(Buffer.from(svg), { density: 144 })
        .png({ compressionLevel: 6, effort: 3 })
        .toBuffer();

      return new Response(pngBuffer, {
        headers: {
          "Content-Type": "image/png",
          "Cache-Control": "public, max-age=3600",
          "Content-Disposition": `inline; filename="${symbol}-${ticket || "trade"}-m30.png"`,
        },
      });
    }

    if (format === "svg") {
      return new Response(svg, {
        headers: {
          "Content-Type": "image/svg+xml; charset=utf-8",
          "Cache-Control": "public, max-age=3600",
        },
      });
    }

    // Default JSON response
    const pips = computePips(symbol, openPrice, effectiveClosePrice, type);
    const duration = formatDuration(openTs, closeTs || now);
    let rr = 0;
    if (sl > 0) {
      const risk = Math.abs(openPrice - sl);
      const reward = Math.abs(effectiveClosePrice - openPrice);
      if (risk > 0) {
        rr = Number((reward / risk).toFixed(2));
      }
    }

    return Response.json({
      success: true,
      symbol,
      timeframe: "M30",
      ticket,
      svg,
      stats: {
        symbol,
        ticket,
        type,
        volume,
        openPrice,
        closePrice: effectiveClosePrice,
        sl,
        tp,
        profit: profit ?? 0,
        pips,
        duration,
        rr,
        openTime: new Date(openTs).toISOString(),
        closeTime: closeTs ? new Date(closeTs).toISOString() : undefined,
        isClosed,
      },
    });
  } catch (error: any) {
    return Response.json(
      { success: false, error: error?.message || "Failed to generate trade chart" },
      { status: 500 }
    );
  }
}
export const POST = GET;
