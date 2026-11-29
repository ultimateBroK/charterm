import sharp from "sharp";
import {
  buildPositionChartSvg,
  parseMt5OpenTimeToUtcMs,
  type PositionChartLevels,
  type OhlcBar,
} from "@/lib/telegram/chart-image";
import { fetchChartBars, ensurePositionCandleCoverage } from "@/lib/telegram/chart-renderer";
import { getMt5History, getMt5Positions } from "@/lib/mt5/service";
import type { ForexTimeframe } from "@/lib/forex/series-types";
import { evaluateMarketCounterfactual } from "@/lib/desk/market-counterfactual";
import { recordCounterfactualToCache } from "@/lib/desk/shadow-counterfactual-service";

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
  // Round candle timestamps to exact :00 and :30 boundaries
  const alignedOpenTs = Math.floor(openTs / barInterval) * barInterval;
  const alignedCloseTs = Math.floor(closeTs / barInterval) * barInterval;

  const tradeDurationMs = Math.max(barInterval, alignedCloseTs - alignedOpenTs);
  const tradeBarsCount = Math.max(3, Math.min(60, Math.round(tradeDurationMs / barInterval)));

  const preBarsCount = 35;
  const postBarsCount = 20;
  const totalBars = preBarsCount + tradeBarsCount + postBarsCount;

  const startTs = alignedOpenTs - preBarsCount * barInterval;
  const priceDiff = closePrice - openPrice;
  const digits = openPrice < 20 ? 4 : 2;
  const atr = Math.max(openPrice * 0.001, Math.abs(priceDiff) / Math.max(4, tradeBarsCount));

  // Seeded deterministic pseudo-random generator (LCG) for reproducible candles per trade
  let seed = Math.floor(openPrice * 100 + (openTs % 1000000) + closePrice * 10) >>> 0;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const bars: OhlcBar[] = [];
  let currentPrice = openPrice - (rand() - 0.5) * atr * 2;

  for (let i = 0; i < totalBars; i++) {
    const ts = startTs + i * barInterval;
    let target = openPrice;

    if (i < preBarsCount) {
      // Pre-trade context: mean-reverting drift towards openPrice
      const progress = i / preBarsCount;
      const wander = (rand() - 0.5) * atr * 1.8;
      target = openPrice * (1 - progress) + currentPrice * progress + wander;
    } else if (i < preBarsCount + tradeBarsCount) {
      // In-trade progress: geometric drift from openPrice to closePrice
      const progress = (i - preBarsCount + 1) / tradeBarsCount;
      const stepTarget = openPrice + priceDiff * progress;
      const noise = (rand() - 0.5) * atr * 1.2;
      target = stepTarget + noise;
    } else {
      // Post-trade reaction: continued organic movement
      const wander = (rand() - 0.5) * atr * 1.5;
      target = currentPrice + wander * 0.8;
    }

    const open = Number(currentPrice.toFixed(digits));
    const close = Number(target.toFixed(digits));
    let high = Number((Math.max(open, close) + rand() * atr * 0.7).toFixed(digits));
    let low = Number((Math.min(open, close) - rand() * atr * 0.7).toFixed(digits));

    // Clamp entry & exit to guarantee exact price containment within candle body/wicks
    if (i === preBarsCount) {
      high = Math.max(high, openPrice);
      low = Math.min(low, openPrice);
    }
    if (i === preBarsCount + tradeBarsCount - 1) {
      high = Math.max(high, closePrice);
      low = Math.min(low, closePrice);
    }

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
    let swap = getVal("swap") ? Number(getVal("swap")) : 0;
    let commission = getVal("commission") ? Number(getVal("commission")) : 0;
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
        swap = matchedHistory.swap ?? 0;
        commission = matchedHistory.commission ?? 0;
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
          swap = matchedPos.swap ?? 0;
          commission = matchedPos.commission ?? 0;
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

    // Resolve initial timestamps
    const now = Date.now();
    let openTs = openTime ? parseMt5OpenTimeToUtcMs(openTime) : null;
    let closeTs = closeTime ? parseMt5OpenTimeToUtcMs(closeTime) : null;

    if (!openTs) {
      openTs = now - 3 * 3600 * 1000; // 3 hours ago
    }
    if (isClosed && !closeTs) {
      closeTs = openTs + 1.5 * 3600 * 1000; // 1.5 hours duration
    }

    // Historical range query window: ~36h before entry to ~24h after exit
    const approxUtcMs = openTs;
    const approxCloseUtcMs = closeTs || openTs;
    const beginTimeSec = Math.floor(approxUtcMs / 1000) - 36 * 3600;
    const endTimeSec = Math.floor(approxCloseUtcMs / 1000) + 24 * 3600;

    // Try fetching real M30 bars with historical range query first, falling back to live bars
    let bars: OhlcBar[] = [];
    let barSourceType: "gate" | "mt" | "synthetic" = "synthetic";
    let barSourceNote =
      language === "vi" ? "Nguồn: Gate TradFi · Khung M30" : "Source: Gate TradFi · M30";

    try {
      let fetched = await fetchChartBars(
        symbol,
        undefined,
        "m30" as ForexTimeframe,
        false,
        { beginTimeSec, endTimeSec }
      );

      // If range query returned insufficient bars (e.g. recent live trade), try live bars
      if (!fetched || !fetched.bars || fetched.bars.length < 15) {
        fetched = await fetchChartBars(symbol, undefined, "m30" as ForexTimeframe);
      }
      if (fetched && fetched.bars && fetched.bars.length >= 15) {
        bars = fetched.bars;
        barSourceType = fetched.source === "gate" ? "gate" : "mt";
        barSourceNote =
          fetched.source === "gate"
            ? language === "vi"
              ? "Nguồn: Gate TradFi · Khung M30"
              : "Source: Gate TradFi · M30"
            : language === "vi"
            ? "Nguồn: MetaTrader MarketData MCP · Khung M30"
            : "Source: MetaTrader MarketData MCP · M30";
      }
    } catch {
      // fallback to synthesis
    }

    // Align timestamps precisely with real candlestick bodies
    if (bars.length >= 15) {
      if (openTime) {
        const alignedOpen = parseMt5OpenTimeToUtcMs(openTime, bars, openPrice);
        if (alignedOpen) openTs = alignedOpen;
      }
      if (closeTime) {
        const alignedClose = parseMt5OpenTimeToUtcMs(closeTime, bars, effectiveClosePrice);
        if (alignedClose) closeTs = alignedClose;
      }
    }

    const barInterval = 30 * 60 * 1000;

    // Filter or slice bars to encompass the trade range
    if (bars.length >= 15) {
      const minBarTs = bars[0]!.timestamp;
      const maxBarTs = bars[bars.length - 1]!.timestamp + barInterval;

      // If trade happened within the fetched bars window
      if (openTs >= minBarTs - barInterval && openTs <= maxBarTs + barInterval) {
        // Slice a bounded window: ~35 bars before open, ~25 bars after close (or end)
        const windowStart = openTs - 35 * barInterval;
        const windowEnd = isClosed && closeTs ? closeTs + 25 * barInterval : openTs + 35 * barInterval;
        const sliced = bars.filter((b) => b.timestamp >= windowStart && b.timestamp <= windowEnd);
        if (sliced.length >= 15) {
          bars = sliced.slice(-110);
        } else {
          bars = bars.slice(-110);
        }
      } else {
        // Trade is outside the available bars (exotic pair / deep offline): synthesize
        bars = synthesizeM30Bars(openPrice, effectiveClosePrice, openTs, closeTs || now);
        barSourceType = "synthetic";
        barSourceNote = language === "vi" ? "Biểu đồ M30 Tái hiện Lịch sử Lệnh" : "M30 Historical Reconstructed Chart";
      }
    } else {
      // No live or range bars available: synthesize
      bars = synthesizeM30Bars(openPrice, effectiveClosePrice, openTs, closeTs || now);
      barSourceType = "synthetic";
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

    if (barSourceType !== "synthetic") {
      bars = ensurePositionCandleCoverage(bars, posLevels, "m30");
    }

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

    const resolvedOpenTimeUtc = new Date(openTs).toISOString();
    const resolvedCloseTimeUtc = closeTs ? new Date(closeTs).toISOString() : undefined;

    // Evaluate real-market counterfactual ONLY on real Gate/MT bars (never on synthetic random walks)
    const evaluatedTrade = {
      ticket: ticket || 0,
      symbol,
      type,
      volume,
      openPrice,
      closePrice: effectiveClosePrice,
      sl,
      tp,
      profit: profit ?? 0,
      swap,
      commission,
      openTime: resolvedOpenTimeUtc,
      closeTime: resolvedCloseTimeUtc || resolvedOpenTimeUtc,
    };

    const counterfactual =
      barSourceType !== "synthetic"
        ? evaluateMarketCounterfactual(
            evaluatedTrade,
            bars,
            closeTs || undefined,
            openTs || undefined
          )
        : null;

    if (barSourceType !== "synthetic" && counterfactual && ticket) {
      recordCounterfactualToCache(evaluatedTrade, counterfactual, closeTs || undefined);
    }

    return Response.json({
      success: true,
      symbol,
      timeframe: "M30",
      ticket,
      bars: bars.slice(-110),
      levels: posLevels,
      svg,
      barSource: barSourceType,
      resolvedOpenTimeUtc,
      resolvedCloseTimeUtc,
      counterfactual,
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
        openTime: resolvedOpenTimeUtc,
        closeTime: resolvedCloseTimeUtc,
        resolvedOpenTimeUtc,
        resolvedCloseTimeUtc,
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
