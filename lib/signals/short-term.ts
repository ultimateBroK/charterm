import { analyzePriceAction, type PriceActionAnalysis } from "@/lib/forex/price-action";
import { analyzeSmc, type SmcAnalysisExtended } from "@/lib/forex/smc";
import type { OhlcBar } from "@/lib/forex/analyze";

export type ShortTermTrendResult = {
  timeframe: string;
  bias: "bullish" | "bearish" | "neutral";
  strength: "strong" | "moderate" | "weak";
  shortTermScore: number; // 0 to 100
  smc: {
    bias: "bullish" | "bearish" | "neutral";
    lastStructure?: {
      type: "bos" | "choch" | "mss";
      direction: "bull" | "bear";
      level: number;
    };
    zone: "premium" | "discount" | "equilibrium";
    position: number;
    activeObCount: number;
    activeFvgCount: number;
    recentSweep: "ssl" | "bsl" | "none";
  };
  candleAnatomy?: {
    closeThird: "top_third" | "bottom_third" | "middle_third";
    isDisplacement: boolean;
    isCompression: boolean;
    relativeAtr: number;
  };
  momentum?: {
    rsiFast: number;
    rsiZone: "overbought" | "oversold" | "neutral";
    rsiSlope: "up" | "down" | "flat";
    macdHist: number;
    macdCross: "bullish" | "bearish" | "neutral";
  };
  emaAlignment?: "bullish_stack" | "bearish_stack" | "mixed";
  vwapBias?: "bullish" | "bearish" | "neutral" | "insufficient";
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
      smc: {
        bias: "neutral",
        zone: "equilibrium",
        position: 0.5,
        activeObCount: 0,
        activeFvgCount: 0,
        recentSweep: "none",
      },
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
      summaryVi: "Không đủ dữ liệu nến ngắn hạn để phân tích cấu trúc SMC.",
      summaryEn: "Insufficient candle data for SMC short-term evaluation.",
    };
  }

  const ohlcBars: OhlcBar[] = bars.map((b, idx) => ({
    open: b.open,
    high: b.high,
    low: b.low,
    close: b.close,
    timestamp: typeof b.timestamp === "number" && Number.isFinite(b.timestamp) ? b.timestamp : Date.now() - (bars.length - idx) * 60000,
  }));

  const lastBar = ohlcBars[ohlcBars.length - 1]!;
  const pa = analyzePriceAction(ohlcBars, decimals);
  const smc = analyzeSmc(ohlcBars, { swingLength: 5, decimals });

  let bullPoints = 0;
  let bearPoints = 0;
  let totalWeight = 0;

  // 1. SMC Structure: BOS & CHoCH (Weight 35)
  totalWeight += 35;
  const recentStructure = smc.structure[0];
  let smcBias: "bullish" | "bearish" | "neutral" = "neutral";
  if (recentStructure) {
    if (recentStructure.direction === "bull") {
      bullPoints += recentStructure.type === "choch" ? 35 : 30;
      smcBias = "bullish";
    } else {
      bearPoints += recentStructure.type === "choch" ? 35 : 30;
      smcBias = "bearish";
    }
  } else if (pa?.structure.bias === "bullish") {
    bullPoints += 20;
    smcBias = "bullish";
  } else if (pa?.structure.bias === "bearish") {
    bearPoints += 20;
    smcBias = "bearish";
  }

  // 2. SMC Dealing Range: Premium vs Discount & OTE (Weight 25)
  totalWeight += 25;
  const pd = smc.premiumDiscount;
  const zone = pd?.zone ?? "equilibrium";
  const pos = pd?.position ?? 0.5;
  if (zone === "discount" || pos < 0.45) {
    bullPoints += pos < 0.3 ? 25 : 18; // Favour buys in discount
  } else if (zone === "premium" || pos > 0.55) {
    bearPoints += pos > 0.7 ? 25 : 18; // Favour sells in premium
  } else {
    bullPoints += 10;
    bearPoints += 10;
  }

  // 3. SMC Liquidity Pools & Sweeps (Weight 20)
  totalWeight += 20;
  let recentSweep: "ssl" | "bsl" | "none" = "none";
  const sweptPools = (smc.liquidity || []).filter((l) => l.swept);
  const lastSwept = sweptPools[0];
  if (lastSwept && lastSwept.sweptIndex && lastSwept.sweptIndex >= ohlcBars.length - 6) {
    if (lastSwept.side === "sell_side") {
      // Swept SSL (lows) -> Bullish reversal liquidity sweep
      bullPoints += 20;
      recentSweep = "ssl";
    } else if (lastSwept.side === "buy_side") {
      // Swept BSL (highs) -> Bearish reversal liquidity sweep
      bearPoints += 20;
      recentSweep = "bsl";
    }
  }

  // 4. SMC POI Zones (Order Block & FVG Interaction) (Weight 20)
  totalWeight += 20;
  const activeBullObs = smc.orderBlocks.filter((o) => (o.status === "active" || o.status === "breaker") && o.direction === "bull");
  const activeBearObs = smc.orderBlocks.filter((o) => (o.status === "active" || o.status === "breaker") && o.direction === "bear");
  const activeBullFvgs = smc.fvg.filter((f) => !f.mitigated && f.direction === "bull");
  const activeBearFvgs = smc.fvg.filter((f) => !f.mitigated && f.direction === "bear");

  const inBullPoi = activeBullObs.some((o) => lastBar.low <= o.top && lastBar.high >= o.bottom) ||
                    activeBullFvgs.some((f) => lastBar.low <= f.top && lastBar.high >= f.bottom);
  const inBearPoi = activeBearObs.some((o) => lastBar.high >= o.bottom && lastBar.low <= o.top) ||
                    activeBearFvgs.some((f) => lastBar.high >= f.bottom && lastBar.low <= f.top);

  if (inBullPoi) bullPoints += 20;
  else if (activeBullObs.length > 0 && zone === "discount") bullPoints += 12;

  if (inBearPoi) bearPoints += 20;
  else if (activeBearObs.length > 0 && zone === "premium") bearPoints += 12;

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
  const structStr = recentStructure ? `${recentStructure.type.toUpperCase()} ${recentStructure.direction}` : "Chưa có BOS/CHoCH";
  const sweepStr = recentSweep === "ssl" ? "đã quét thanh khoản đáy (SSL Sweep)" : recentSweep === "bsl" ? "đã quét thanh khoản đỉnh (BSL Sweep)" : "";

  const summaryVi =
    bias === "bullish"
      ? `Cấu trúc SMC ${tfUpper} nghiêng về TĂNG (${strength === "strong" ? "mạnh" : "vừa"}, score ${shortTermScore}/100) — Vùng ${zone.toUpperCase()} (${(pos * 100).toFixed(0)}%), ${structStr} ${sweepStr ? `, ${sweepStr}` : ""}.`
      : bias === "bearish"
        ? `Cấu trúc SMC ${tfUpper} nghiêng về GIẢM (${strength === "strong" ? "mạnh" : "vừa"}, score ${shortTermScore}/100) — Vùng ${zone.toUpperCase()} (${(pos * 100).toFixed(0)}%), ${structStr} ${sweepStr ? `, ${sweepStr}` : ""}.`
        : `Cấu trúc SMC ${tfUpper} TRUNG TÍNH / TÍCH LŨY (score ${shortTermScore}/100) ở vùng ${zone.toUpperCase()}. Cần kiên nhẫn chờ CHoCH xác nhận.`;

  const summaryEn =
    bias === "bullish"
      ? `SMC ${tfUpper} structure favours BULLISH (${strength}, score ${shortTermScore}/100) — ${zone.toUpperCase()} zone (${(pos * 100).toFixed(0)}%), ${structStr}.`
      : bias === "bearish"
        ? `SMC ${tfUpper} structure favours BEARISH (${strength}, score ${shortTermScore}/100) — ${zone.toUpperCase()} zone (${(pos * 100).toFixed(0)}%), ${structStr}.`
        : `SMC ${tfUpper} structure is NEUTRAL / RANGE (score ${shortTermScore}/100) in ${zone.toUpperCase()} zone. Waiting for confirmation.`;

  return {
    timeframe,
    bias,
    strength,
    shortTermScore,
    smc: {
      bias: smcBias,
      lastStructure: recentStructure ? {
        type: recentStructure.type,
        direction: recentStructure.direction,
        level: recentStructure.level,
      } : undefined,
      zone,
      position: pos,
      activeObCount: activeBullObs.length + activeBearObs.length,
      activeFvgCount: activeBullFvgs.length + activeBearFvgs.length,
      recentSweep,
    },
    candleAnatomy: pa ? {
      closeThird: pa.lastCandle.closeThird,
      isDisplacement: pa.lastCandle.isDisplacement,
      isCompression: pa.lastCandle.isCompression,
      relativeAtr: pa.lastCandle.relativeAtr,
    } : undefined,
    microPriceAction: pa,
    summaryVi,
    summaryEn,
  };
}

