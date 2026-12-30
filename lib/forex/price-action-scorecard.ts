/**
 * Pure Price Action 9-Point Scorecard & Sizing Engine.
 * Implements Section 9.2 from price-action-playbook-2026.
 *
 * Criteria breakdown (Total: 9 points):
 * 1. Cấu trúc HTF (D1/H4) thuận chiều lệnh: Max 2 pts (Thuận = 2, Đi ngang = 1, Ngược = 0)
 * 2. Vùng giá đúng loại, tươi (Fresh zone): Max 2 pts (Chưa test = 2, Đã test 1 lần = 1, Đã test 3+ = 0)
 * 3. Nến tín hiệu đạt chuẩn: Max 1 pt (Range >= 0.8 ATR, close đúng hướng = 1, không đạt = 0)
 * 4. Logic thanh khoản: Max 1 pt (Sweep / BSL-SSL chưa lấy = 1, không rõ = 0)
 * 5. Trong Killzone hoặc cửa sổ đã định: Max 1 pt (Trong giờ = 1, Ngoài giờ = 0)
 * 6. Bộ lọc tin tức: Max 1 pt (Không có tin đỏ trong 30p = 1, có tin = 0)
 * 7. Tỉ lệ R:R >= 2: Max 1 pt (R:R >= 2 = 1, < 2 = 0)
 *
 * Rules:
 * - >= 7 pts: Grade A -> Vào lệnh (Rủi ro 0.5% - 1.0%)
 * - 5 - 6 pts: Grade B -> Bỏ qua lệnh (B trade, kiên nhẫn chờ setup A+)
 * - < 5 pts: Grade C -> Loại bỏ hoàn toàn (Đóng chart)
 */

import { MIN_REWARD_RISK } from "@/lib/signals/price-action-contract";
import { isNewsSuppressed, currenciesForPair, type NewsEventLite } from "@/lib/signals/news-window";

export type ZoneFreshness = "untested" | "tested_once" | "tested_multiple";

export type PriceActionScorecardInput = {
  direction: "buy" | "sell" | "wait";
  htfBias: "bullish" | "bearish" | "neutral";
  zoneFreshness?: ZoneFreshness;
  candle?: {
    relativeAtr?: number;
    closeThird?: "top_third" | "bottom_third" | "middle_third";
    isDisplacement?: boolean;
    isCompression?: boolean;
  };
  hasLiquiditySweepOrDol?: boolean;
  isInKillzone?: boolean;
  hasHighImpactNewsSoon?: boolean;
  riskRewardRatio?: number;
};

export type ScorecardItem = {
  id: string;
  name: string;
  nameVi: string;
  maxScore: number;
  score: number;
  reason: string;
  reasonVi: string;
};

export type PriceActionScorecardResult = {
  totalScore: number;
  maxPossibleScore: number;
  grade: "A" | "B" | "C";
  direction: "buy" | "sell" | "wait";
  setupName?: string;
  entryPrice?: number;
  stopLoss?: number;
  takeProfit?: number;
  riskRewardRatio?: number;
  htfTimeframe?: string;
  htfBias?: string;
  executable: boolean;
  suggestedRiskPct: number;
  actionVi: string;
  actionEn: string;
  items: ScorecardItem[];
};

export function scorePriceActionSetup(
  input: PriceActionScorecardInput,
): PriceActionScorecardResult {
  const items: ScorecardItem[] = [];

  // 1. Cấu trúc HTF (D1/H4) thuận chiều lệnh (Max 2)
  let htfScore = 0;
  let htfReason = "Counter-trend against HTF structure";
  let htfReasonVi = "Ngược chiều cấu trúc khung lớn (HTF)";

  if (input.direction === "wait") {
    htfScore = 0;
    htfReason = "No directional bias (Wait)";
    htfReasonVi = "Không có hướng vào lệnh (Chờ)";
  } else if (
    (input.direction === "buy" && input.htfBias === "bullish") ||
    (input.direction === "sell" && input.htfBias === "bearish")
  ) {
    htfScore = 2;
    htfReason = `Aligned with ${input.htfBias.toUpperCase()} HTF structure`;
    htfReasonVi = `Thuận chiều xu hướng cấu trúc HTF (${input.htfBias.toUpperCase()})`;
  } else if (input.htfBias === "neutral") {
    htfScore = 1;
    htfReason = "HTF structure is sideways / ranging";
    htfReasonVi = "Cấu trúc HTF đi ngang trong biên độ";
  }

  items.push({
    id: "htf_structure",
    name: "HTF Structure Alignment",
    nameVi: "Cấu trúc HTF (D1/H4) Thuận Chiều",
    maxScore: 2,
    score: htfScore,
    reason: htfReason,
    reasonVi: htfReasonVi,
  });

  // 2. Vùng giá đúng loại, tươi (Fresh zone) (Max 2)
  const freshness = input.zoneFreshness ?? "tested_once";
  let zoneScore = 0;
  let zoneReason = "Zone has been tested multiple times (depleted liquidity)";
  let zoneReasonVi = "Vùng giá đã test nhiều lần (thanh khoản bị suy yếu)";

  if (freshness === "untested") {
    zoneScore = 2;
    zoneReason = "Fresh unmitigated POI zone";
    zoneReasonVi = "Vùng giá tươi nguyên (Fresh POI, chưa qua thử thách)";
  } else if (freshness === "tested_once") {
    zoneScore = 1;
    zoneReason = "Zone tested once, still structurally intact";
    zoneReasonVi = "Vùng giá đã chạm phản ứng 1 lần, cấu trúc vẫn giữ";
  }

  items.push({
    id: "zone_freshness",
    name: "POI Zone Freshness",
    nameVi: "Độ Tươi & Chất Lượng Vùng Giá (POI)",
    maxScore: 2,
    score: zoneScore,
    reason: zoneReason,
    reasonVi: zoneReasonVi,
  });

  // 3. Nến tín hiệu đạt chuẩn (Max 1)
  const relAtr = input.candle?.relativeAtr ?? 1.0;
  const closeThird = input.candle?.closeThird ?? "middle_third";
  const isDisp = Boolean(input.candle?.isDisplacement);
  let candleScore = 0;
  let candleReason = "Signal candle does not meet criteria";
  let candleReasonVi = "Nến tín hiệu chưa đạt chuẩn range hoặc vị trí đóng cửa";

  const closeAligned =
    (input.direction === "buy" && (closeThird === "top_third" || isDisp)) ||
    (input.direction === "sell" && (closeThird === "bottom_third" || isDisp));

  if (relAtr >= 0.8 && closeAligned) {
    candleScore = 1;
    candleReason = `Qualified signal candle (range: ${relAtr}x ATR, closed ${closeThird})`;
    candleReasonVi = `Nến tín hiệu đạt chuẩn (biên độ ${relAtr}x ATR, đóng cửa ${closeThird === "top_third" ? "1/3 đỉnh" : "1/3 đáy"})`;
  }

  items.push({
    id: "signal_candle",
    name: "Signal Candle Quality",
    nameVi: "Nến Tín Hiệu Đạt Chuẩn (≥0.8 ATR & Close)",
    maxScore: 1,
    score: candleScore,
    reason: candleReason,
    reasonVi: candleReasonVi,
  });

  // 4. Logic thanh khoản (Sweep / BSL-SSL chưa lấy) (Max 1)
  const hasLiq = Boolean(input.hasLiquiditySweepOrDol);
  items.push({
    id: "liquidity_logic",
    name: "Liquidity Logic / Sweep",
    nameVi: "Logic Thanh Khoản (Sweep / DOL)",
    maxScore: 1,
    score: hasLiq ? 1 : 0,
    reason: hasLiq
      ? "Clear liquidity sweep or uncollected Draw-on-Liquidity"
      : "No clear liquidity raid or DOL target",
    reasonVi: hasLiq
      ? "Có quét thanh khoản (Sweep) hoặc mục tiêu DOL rõ ràng"
      : "Chưa rõ cấu trúc thanh khoản / bẫy giá",
  });

  // 5. Trong Killzone / Cửa sổ giao dịch đã định (Max 1)
  const inKz = Boolean(input.isInKillzone);
  items.push({
    id: "killzone_session",
    name: "Trading Killzone Window",
    nameVi: "Khung Giờ Killzone / Cửa Sổ Phiên",
    maxScore: 1,
    score: inKz ? 1 : 0,
    reason: inKz ? "Within active London/NY Killzone window" : "Outside prime killzone hours",
    reasonVi: inKz ? "Nằm trong phiên London / New York Killzone" : "Ngoài khung giờ giao dịch tối ưu",
  });

  // 6. Bộ lọc tin tức (Không có tin đỏ trong 30 phút tới) (Max 1)
  const newsRisk = Boolean(input.hasHighImpactNewsSoon);
  items.push({
    id: "news_filter",
    name: "High-Impact News Filter",
    nameVi: "Bộ Lọc Tin Tức Tác Động Cao (Red Folders)",
    maxScore: 1,
    score: newsRisk ? 0 : 1,
    reason: newsRisk ? "High-impact red folder news within 30 minutes" : "Clear calendar (no high-impact news imminent)",
    reasonVi: newsRisk ? "Có tin tức đỏ mạnh sắp diễn ra trong 30 phút" : "Lịch tin an toàn (không có tin mạnh trong 30 phút)",
  });

  // 7. Tỉ lệ R:R >= 2 tính đến vùng đối ứng gần nhất (Max 1)
  const rr = input.riskRewardRatio ?? 0;
  const rrMet = rr >= MIN_REWARD_RISK; // Hysteresis band for 2.0R to avoid float rounding flicker
  items.push({
    id: "risk_reward",
    name: "Risk:Reward Ratio (≥ 2.0R)",
    nameVi: "Tỉ Lệ R:R Đến Vùng Đối Ứng (≥ 2.0R)",
    maxScore: 1,
    score: rrMet ? 1 : 0,
    reason: rrMet ? `Favorable R:R of ${rr.toFixed(1)}R to target` : `R:R of ${rr.toFixed(1)}R is below the 2.0R minimum`,
    reasonVi: rrMet ? `Tỉ lệ R:R đạt ${rr.toFixed(1)}R đến mục tiêu` : `Tỉ lệ R:R (${rr.toFixed(1)}R) dưới ngưỡng tối thiểu 2.0R`,
  });

  // Sum total score
  const totalScore = items.reduce((acc, item) => acc + item.score, 0);

  let grade: "A" | "B" | "C" = "C";
  let executable = false;
  let suggestedRiskPct = 0;
  let actionVi = "Grade C: Không đủ chuẩn giao dịch (< 5/9). Đóng chart, bảo toàn vốn.";
  let actionEn = "Grade C Setup (< 5/9): Disqualified. Close chart and preserve capital.";

  if (totalScore >= 7 && input.direction !== "wait") {
    grade = "A";
    executable = true;
    suggestedRiskPct = 1.0;
    actionVi = `Grade A (${totalScore}/9): Đạt chuẩn vào lệnh. Khuyến nghị rủi ro 0.5% - 1.0% tài khoản.`;
    actionEn = `Grade A (${totalScore}/9): Qualified Setup. Execute with 0.5% - 1.0% account risk.`;
  } else if (totalScore >= 5) {
    grade = "B";
    executable = false;
    suggestedRiskPct = 0;
    actionVi = `Grade B (${totalScore}/9): Đã bỏ qua lệnh (B-Trade). Kiên nhẫn chờ setup A+, không hạ chuẩn.`;
    actionEn = `Grade B (${totalScore}/9): Skipped Trade. Exercise discipline and wait for Grade A setup.`;
  }

  return {
    totalScore,
    maxPossibleScore: 9,
    grade,
    direction: input.direction,
    riskRewardRatio: input.riskRewardRatio,
    htfBias: input.htfBias,
    executable,
    suggestedRiskPct,
    actionVi,
    actionEn,
    items,
  };
}

export function derivePriceActionScorecard(
  input: {
    last: number;
    symbol?: string;
    hasHighImpactNewsSoon?: boolean;
    calendarEvents?: NewsEventLite[];
    priceAction?: {
      structure?: { bias: "bullish" | "bearish" | "neutral" };
      patterns?: Array<{ id: string; name?: string }>;
      sweeps?: Array<{ type: string }>;
      lastCandle?: {
        relativeAtr?: number;
        closeThird?: "top_third" | "bottom_third" | "middle_third";
        isDisplacement?: boolean;
        isCompression?: boolean;
      };
    } | null;
    smc?: {
      mtf?: { htfTimeframe?: string | null; htfBias?: string | null; ltfBias?: string | null };
      orderBlocks?: Array<{ status: string; top?: number; bottom?: number; direction?: string }>;
      fvg?: Array<{ mitigated: boolean; top?: number; bottom?: number; direction?: string }>;
      drawOnLiquidity?: { bsl?: { level?: number }; ssl?: { level?: number } };
      structure?: Array<{ type: string; direction: string; level: number; hasFvg?: boolean }>;
    } | null;
    sessions?: {
      activeKillzones?: string[];
      silverBulletActive?: boolean;
    } | null;
  },
  signal: "buy" | "sell" | "wait",
  riskRewardRatio?: number,
  targets?: {
    entryPrice?: number;
    stopLoss?: number;
    takeProfit?: number;
    setupName?: string;
  },
): PriceActionScorecardResult {
  const rawHtf =
    input.smc?.mtf?.htfBias ?? input.priceAction?.structure?.bias ?? "neutral";
  const htfBias: "bullish" | "bearish" | "neutral" = rawHtf.includes("bull")
    ? "bullish"
    : rawHtf.includes("bear")
      ? "bearish"
      : "neutral";

  let zoneFreshness: ZoneFreshness = "tested_once";
  const activeObs = input.smc?.orderBlocks?.filter((o) => o.status === "active") ?? [];
  const unmitigatedFvgs = input.smc?.fvg?.filter((f) => !f.mitigated) ?? [];
  if (activeObs.length > 0 || unmitigatedFvgs.length > 0) {
    zoneFreshness = "untested";
  }

  const hasSweep =
    Boolean(input.priceAction?.sweeps && input.priceAction.sweeps.length > 0) ||
    Boolean(input.priceAction?.patterns?.some((p) => p.id === "sweep_high" || p.id === "sweep_low"));

  const hasDol =
    Boolean(input.smc?.drawOnLiquidity?.bsl) || Boolean(input.smc?.drawOnLiquidity?.ssl);

  const isInKillzone =
    Boolean(input.sessions?.activeKillzones && input.sessions.activeKillzones.length > 0) ||
    Boolean(input.sessions?.silverBulletActive);

  const hasHighImpactNewsSoon =
    input.hasHighImpactNewsSoon !== undefined
      ? input.hasHighImpactNewsSoon
      : input.calendarEvents && input.symbol
        ? isNewsSuppressed(input.calendarEvents, currenciesForPair(input.symbol), Date.now(), 30).suppressed
        : false;

  const baseResult = scorePriceActionSetup({
    direction: signal,
    htfBias,
    zoneFreshness,
    candle: input.priceAction?.lastCandle,
    hasLiquiditySweepOrDol: hasSweep || hasDol,
    isInKillzone,
    hasHighImpactNewsSoon,
    riskRewardRatio: riskRewardRatio ?? 2.2,
  });

  return {
    ...baseResult,
    setupName: targets?.setupName,
    entryPrice: targets?.entryPrice,
    stopLoss: targets?.stopLoss,
    takeProfit: targets?.takeProfit,
    htfTimeframe: input.smc?.mtf?.htfTimeframe ?? undefined,
    htfBias,
  };
}

