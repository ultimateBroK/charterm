import { computeClassicPack, computeEmaPack } from "@/lib/forex/indicators";
import { analyzePriceAction, type PriceActionAnalysis } from "@/lib/forex/price-action";
import type { OhlcBar } from "@/lib/forex/analyze";

export type ShortTermTrendResult = {
  timeframe: string;
  bias: "bullish" | "bearish" | "neutral";
  strength: "strong" | "moderate" | "weak";
  shortTermScore: number; // 0 to 100
  momentum: {
    rsiFast: number;
    rsiZone: "overbought" | "oversold" | "neutral";
    rsiSlope: "up" | "down" | "flat";
    macdHist: number;
    macdCross: "bullish" | "bearish" | "neutral";
  };
  emaAlignment: "bullish_stack" | "bearish_stack" | "mixed";
  vwapBias: "bullish" | "bearish" | "neutral" | "insufficient";
  microPriceAction: PriceActionAnalysis | null;
  summaryVi: string;
  summaryEn: string;
};

export function evaluateShortTermTrend(
  bars: Array<{ open: number; high: number; low: number; close: number; timestamp?: number }>,
  timeframe: string = "m15",
  decimals: number = 5,
): ShortTermTrendResult {
  if (!bars || bars.length < 10) {
    return {
      timeframe,
      bias: "neutral",
      strength: "weak",
      shortTermScore: 50,
      momentum: {
        rsiFast: 50,
        rsiZone: "neutral",
        rsiSlope: "flat",
        macdHist: 0,
        macdCross: "neutral",
      },
      emaAlignment: "mixed",
      vwapBias: "insufficient",
      microPriceAction: null,
      summaryVi: "Không đủ dữ liệu nến ngắn hạn để phân tích.",
      summaryEn: "Insufficient candle data for short-term evaluation.",
    };
  }

  const ohlcBars: OhlcBar[] = bars.map((b, idx) => ({
    open: b.open,
    high: b.high,
    low: b.low,
    close: b.close,
    timestamp: typeof b.timestamp === "number" && Number.isFinite(b.timestamp) ? b.timestamp : Date.now() - (bars.length - idx) * 60000,
  }));

  const pa = analyzePriceAction(ohlcBars, decimals);
  const classic = computeClassicPack(ohlcBars, { decimals });
  const ema = computeEmaPack(ohlcBars, { decimals });

  let bullPoints = 0;
  let bearPoints = 0;
  let totalWeight = 0;

  // 1. EMA short-term alignment (weight 30)
  totalWeight += 30;
  if (ema.alignment === "bullish_stack") {
    bullPoints += 30;
  } else if (ema.alignment === "bearish_stack") {
    bearPoints += 30;
  } else {
    // Check partial EMA 21 vs price
    const lastClose = ohlcBars[ohlcBars.length - 1]!.close;
    if (ema.ema21 && lastClose > ema.ema21) {
      bullPoints += 15;
    } else if (ema.ema21 && lastClose < ema.ema21) {
      bearPoints += 15;
    }
  }

  // 2. Momentum: RSI (weight 25)
  totalWeight += 25;
  const rsiVal = classic.rsi.value ?? 50;
  let rsiSlope: "up" | "down" | "flat" = "flat";
  
  if (ohlcBars.length >= 5) {
    const prevClassic = computeClassicPack(ohlcBars.slice(0, ohlcBars.length - 1), { decimals });
    const prevRsi = prevClassic.rsi.value ?? rsiVal;
    if (rsiVal - prevRsi > 1.5) rsiSlope = "up";
    else if (prevRsi - rsiVal > 1.5) rsiSlope = "down";
  }

  if (rsiVal > 55) bullPoints += 15;
  else if (rsiVal < 45) bearPoints += 15;

  if (rsiSlope === "up") bullPoints += 10;
  else if (rsiSlope === "down") bearPoints += 10;

  // 3. Momentum: MACD (weight 20)
  totalWeight += 20;
  if (classic.macd.cross === "bullish" || (classic.macd.histogram != null && classic.macd.histogram > 0)) {
    bullPoints += 20;
  } else if (classic.macd.cross === "bearish" || (classic.macd.histogram != null && classic.macd.histogram < 0)) {
    bearPoints += 20;
  }

  // 4. Price Action & Micro Structure (weight 25)
  totalWeight += 25;
  if (pa) {
    if (pa.structure.bias === "bullish") bullPoints += 15;
    else if (pa.structure.bias === "bearish") bearPoints += 15;

    for (const pat of pa.patterns) {
      if (pat.type === "bullish") bullPoints += 10;
      else if (pat.type === "bearish") bearPoints += 10;
    }
  }

  // 5. Session VWAP (weight 20)
  totalWeight += 20;
  if (classic.vwap.bias === "bullish") {
    bullPoints += 20;
  } else if (classic.vwap.bias === "bearish") {
    bearPoints += 20;
  }

  // Calculate 0-100 Score
  const rawScore = totalWeight > 0 ? (bullPoints / (bullPoints + bearPoints || 1)) * 100 : 50;
  const shortTermScore = Math.min(99, Math.max(1, Math.round(rawScore)));

  let bias: "bullish" | "bearish" | "neutral" = "neutral";
  if (shortTermScore >= 60) bias = "bullish";
  else if (shortTermScore <= 40) bias = "bearish";

  let strength: "strong" | "moderate" | "weak" = "weak";
  if (shortTermScore >= 75 || shortTermScore <= 25) strength = "strong";
  else if (shortTermScore >= 65 || shortTermScore <= 35) strength = "moderate";

  const tfUpper = timeframe.toUpperCase();
  const summaryVi =
    bias === "bullish"
      ? `Xu hướng ngắn hạn ${tfUpper} nghiêng về TĂNG (${strength === "strong" ? "mạnh" : "vừa"}, score ${shortTermScore}/100) với động lượng EMA, RSI & VWAP tích cực.`
      : bias === "bearish"
        ? `Xu hướng ngắn hạn ${tfUpper} nghiêng về GIẢM (${strength === "strong" ? "mạnh" : "vừa"}, score ${shortTermScore}/100) với áp lực bán dưới VWAP áp đảo.`
        : `Xu hướng ngắn hạn ${tfUpper} TRUNG TÍNH / GIẰNG CO (score ${shortTermScore}/100), nên kiên nhẫn chờ điểm bứt phá.`;

  const summaryEn =
    bias === "bullish"
      ? `Short-term ${tfUpper} trend favours BULLISH (${strength}, score ${shortTermScore}/100) backed by EMA, RSI & VWAP momentum.`
      : bias === "bearish"
        ? `Short-term ${tfUpper} trend favours BEARISH (${strength}, score ${shortTermScore}/100) driven by selling pressure below VWAP.`
        : `Short-term ${tfUpper} trend is NEUTRAL / CHOP (score ${shortTermScore}/100). Wait for clear confirmation.`;

  const rsiZone = classic.rsi.zone === "overbought" ? "overbought" : classic.rsi.zone === "oversold" ? "oversold" : "neutral";
  const macdCross = classic.macd.cross === "bullish" ? "bullish" : classic.macd.cross === "bearish" ? "bearish" : "neutral";

  return {
    timeframe,
    bias,
    strength,
    shortTermScore,
    momentum: {
      rsiFast: rsiVal,
      rsiZone,
      rsiSlope,
      macdHist: classic.macd.histogram ?? 0,
      macdCross,
    },
    emaAlignment: ema.alignment === "bullish_stack" ? "bullish_stack" : ema.alignment === "bearish_stack" ? "bearish_stack" : "mixed",
    vwapBias: classic.vwap.bias,
    microPriceAction: pa,
    summaryVi,
    summaryEn,
  };
}
