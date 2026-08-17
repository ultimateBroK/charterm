/**
 * Live price-action & short-term trend snapshot injected into the chat system
 * prompt when the user message mentions a supported symbol. Gives the model
 * REAL current M15 price action so plan evaluations are grounded, not guessed.
 *
 * Network-dependent (fetches Gate series) — extracted from route.ts so the
 * chat route stays thin and the string shaping is unit-testable via
 * formatLivePriceSnapshot.
 */
import { resolveForexSymbol } from "@/lib/forex/instruments";
import { fetchForexSeries } from "@/lib/forex/series-fetcher";
import { analyzePriceAction } from "@/lib/forex/price-action";
import { analysisBarsOf } from "@/lib/forex/series-bars";
import { evaluateShortTermTrend } from "@/lib/signals/short-term";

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
  rsi: number;
  rsiSlope: "up" | "down" | "flat";
  macdCross: "bullish" | "bearish" | "neutral";
  emaAlignment: string;
  priceActionVi: string;
};

/** Pure formatting — testable without network. */
export function formatLivePriceSnapshot(d: LivePriceSnapshotData): string {
  return (
    `\n\n[REAL-TIME PRICE ACTION & SHORT-TERM TREND SNAPSHOT - ${d.symbol}]\n` +
    `- Giá hiện tại (Close M15 mới nhất): ${d.lastClose.toFixed(d.decimals)}\n` +
    `- Biến độ nến M15 gần nhất: Open=${d.open.toFixed(d.decimals)}, High=${d.high.toFixed(d.decimals)}, Low=${d.low.toFixed(d.decimals)}, Close=${d.lastClose.toFixed(d.decimals)}\n` +
    `- Cực trị trong chuỗi nến gần nhất: High cao nhất=${d.highestHigh.toFixed(d.decimals)}, Low thấp nhất=${d.lowestLow.toFixed(d.decimals)}\n` +
    `- Đánh giá xu hướng ngắn hạn M15: ${d.shortTermVi}\n` +
    `- Động lượng M15: RSI=${d.rsi.toFixed(1)} (${d.rsiSlope}), MACD=${d.macdCross}, EMA Stack=${d.emaAlignment}\n` +
    `- Mô hình & Cấu trúc Price Action: ${d.priceActionVi}\n` +
    `- HƯỚNG DẪN AI: Khi đánh giá kế hoạch giao dịch (Buy/Sell, Entry, TP, SL) cho ${d.symbol}, BẮT BUỘC kết hợp Đánh giá xu hướng ngắn hạn M15 ở trên và so sánh các mốc giá với Giá hiện tại (${d.lastClose.toFixed(d.decimals)}). Nếu giá đã chạy qua vùng Entry hoặc chạm TP/SL trong chuỗi nến gần nhất, phải thông báo rõ kế hoạch đã đóng/qua điểm vào, KHÔNG được tư vấn chờ giá về điểm cũ nếu cấu trúc đã bị phá vỡ.`
  );
}

export async function buildLivePriceSnapshot(
  userMessageText: string,
): Promise<string> {
  if (!userMessageText || typeof userMessageText !== "string") return "";

  const words = userMessageText.match(
    /\b([A-Za-z]{3,6}|vàng|gold|bitcoin|btc|dầu|wti|brent|cable|fiber)\b/gi,
  );
  if (!words) return "";

  let resolvedSymbol: string | null = null;
  for (const rawWord of words) {
    const sym = resolveForexSymbol(rawWord);
    if (sym) {
      resolvedSymbol = sym;
      break;
    }
  }

  if (!resolvedSymbol) return "";

  try {
    const series = await fetchForexSeries({
      symbol: resolvedSymbol as any,
      timeframe: "m15",
      lookbackDays: 1,
    });

    if ("error" in series) return "";

    const bars = analysisBarsOf(series);
    if (!bars || bars.length === 0) return "";

    const lastBar = bars[bars.length - 1]!;
    const highestHigh = Math.max(...bars.map((b) => b.high));
    const lowestLow = Math.min(...bars.map((b) => b.low));
    const decimals =
      resolvedSymbol.includes("JPY") || resolvedSymbol.includes("XAU") ? 2 : 5;

    const pa = analyzePriceAction(bars, decimals);
    const stTrend = evaluateShortTermTrend(bars, "m15", decimals);

    return formatLivePriceSnapshot({
      symbol: resolvedSymbol,
      lastClose: lastBar.close,
      open: lastBar.open,
      high: lastBar.high,
      low: lastBar.low,
      highestHigh,
      lowestLow,
      decimals,
      shortTermVi: stTrend.summaryVi,
      rsi: stTrend.momentum.rsiFast,
      rsiSlope: stTrend.momentum.rsiSlope,
      macdCross: stTrend.momentum.macdCross,
      emaAlignment: stTrend.emaAlignment,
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
