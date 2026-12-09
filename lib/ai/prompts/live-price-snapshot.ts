/**
 * Live price-action & short-term trend snapshot injected into the chat system
 * prompt when the user message mentions a supported symbol. Gives the model
 * REAL current M15 price action so plan evaluations are grounded, not guessed.
 *
 * Network-dependent (fetches Gate series) — extracted from route.ts so the
 * chat route stays thin and the string shaping is unit-testable via
 * formatLivePriceSnapshot.
 */
import { FOREX_PAIRS, resolveForexSymbol } from "@/lib/forex/instruments";
import { fetchForexSeries } from "@/lib/forex/series-fetcher";
import { analyzePriceAction } from "@/lib/forex/price-action";
import { analysisBarsOf } from "@/lib/forex/series-bars";
import { evaluateShortTermTrend } from "@/lib/signals/short-term";
import { extractSymbolFromText } from "./chat-analysis-context";
import { fetchMt5LiveCandle } from "@/lib/mt5/market-stream";
export type LivePriceSnapshotData = {
  symbol: string;
  lastClose: number;
  open: number;
  high: number;
  low: number;
  highestHigh: number;
  lowestLow: number;
  decimals: number;
  shortTermVi: string;
  candleMetrics?: {
    closeThird: string;
    isDisplacement: boolean;
    isCompression: boolean;
    relativeAtr: number;
  };
  priceActionVi: string;
  source?: string;
};

/** Pure formatting — testable without network. */
export function formatLivePriceSnapshot(d: LivePriceSnapshotData): string {
  const candlePart = d.candleMetrics
    ? `- Giải phẫu nến M15: Đóng cửa ${d.candleMetrics.closeThird === "top_third" ? "1/3 đỉnh (Phe Mua)" : d.candleMetrics.closeThird === "bottom_third" ? "1/3 đáy (Phe Bán)" : "1/3 giữa (Lưỡng lự)"}, Xung lực=${d.candleMetrics.isDisplacement ? "Displacement (>1.2 ATR)" : d.candleMetrics.isCompression ? "Nén (<0.5 ATR)" : `Bình thường (${d.candleMetrics.relativeAtr}x ATR)`}\n`
    : "";

  const sourceLabel = d.source ? ` [Nguồn: ${d.source.toUpperCase()}]` : "";

  return (
    `\n\n[REAL-TIME PRICE ACTION & SHORT-TERM TREND SNAPSHOT - ${d.symbol}]\n` +
    `- Giá hiện tại (Live Quote): ${d.lastClose.toFixed(d.decimals)}${sourceLabel}\n` +
    `- Biến độ nến M15 gần nhất: Open=${d.open.toFixed(d.decimals)}, High=${d.high.toFixed(d.decimals)}, Low=${d.low.toFixed(d.decimals)}, Close=${d.lastClose.toFixed(d.decimals)}\n` +
    `- Cực trị trong chuỗi nến gần nhất: High cao nhất=${d.highestHigh.toFixed(d.decimals)}, Low thấp nhất=${d.lowestLow.toFixed(d.decimals)}\n` +
    `- Đánh giá xu hướng ngắn hạn M15: ${d.shortTermVi}\n` +
    candlePart +
    `- Mô hình & Cấu trúc Price Action: ${d.priceActionVi}\n` +
    `- HƯỚNG DẪN AI: Khi đánh giá kế hoạch giao dịch (Buy/Sell, Entry, TP, SL) cho ${d.symbol}, BẮT BUỘC kết hợp Đánh giá xu hướng ngắn hạn M15 ở trên và so sánh các mốc giá với Giá hiện tại (${d.lastClose.toFixed(d.decimals)}). Nếu giá đã chạy qua vùng Entry hoặc chạm TP/SL trong chuỗi nến gần nhất, phải thông báo rõ kế hoạch đã đóng/qua điểm vào, KHÔNG được tư vấn chờ giá về điểm cũ nếu cấu trúc đã bị phá vỡ.`
  );
}

export async function buildLivePriceSnapshot(
  userMessageText: string,
  defaultSymbol?: string,
): Promise<string> {
  if (!userMessageText && !defaultSymbol) return "";

  const resolvedSymbol =
    extractSymbolFromText(userMessageText) ||
    (defaultSymbol ? resolveForexSymbol(defaultSymbol) : null);

  if (!resolvedSymbol) return "";

  try {
    const [mt5Tick, series] = await Promise.all([
      fetchMt5LiveCandle(resolvedSymbol).catch(() => null),
      fetchForexSeries({
        symbol: resolvedSymbol,
        timeframe: "m15",
        lookbackDays: 1,
        bypassCache: true,
      }),
    ]);

    if ("error" in series) return "";

    const bars = analysisBarsOf(series);
    if (!bars || bars.length === 0) return "";

    const lastBar = bars[bars.length - 1]!;
    const livePrice = mt5Tick && mt5Tick.price > 0 ? mt5Tick.price : lastBar.close;
    const highestHigh = Math.max(...bars.map((b) => b.high), livePrice);
    const lowestLow = Math.min(...bars.map((b) => b.low), livePrice);
    const resolved = resolveForexSymbol(resolvedSymbol);
    const decimals = resolved ? FOREX_PAIRS[resolved].decimals : 5;

    const pa = analyzePriceAction(bars, decimals);
    const stTrend = evaluateShortTermTrend(bars, "m15", decimals);

    return formatLivePriceSnapshot({
      symbol: resolvedSymbol,
      lastClose: livePrice,
      open: lastBar.open,
      high: Math.max(lastBar.high, livePrice),
      low: Math.min(lastBar.low, livePrice),
      highestHigh,
      lowestLow,
      decimals,
      source: mt5Tick && mt5Tick.price > 0 ? "MT5 Broker" : series.source,
      shortTermVi: stTrend.summaryVi,
      candleMetrics: pa
        ? {
            closeThird: pa.lastCandle.closeThird,
            isDisplacement: pa.lastCandle.isDisplacement,
            isCompression: pa.lastCandle.isCompression,
            relativeAtr: pa.lastCandle.relativeAtr,
          }
        : undefined,
      priceActionVi: pa ? pa.summaryVi : "Chưa rõ",
    });
  } catch (err) {
    console.warn(
      `[chat] buildLivePriceSnapshot error for ${resolvedSymbol}:`,
      err,
    );
    return "";
  }
}
