export type SignalTierId =
  | "strong_buy"
  | "buy"
  | "weak_buy"
  | "neutral"
  | "weak_sell"
  | "sell"
  | "strong_sell";

export type SignalTierInfo = {
  tier: SignalTierId;
  signal: "buy" | "sell" | "wait";
  confidence: "low" | "medium" | "high";
  labelEn: string;
  labelVi: string;
  badgeEn: string;
  badgeVi: string;
  scoreRange: string;
  descVi: string;
  descEn: string;
};

export function resolveSignalTier(score: number): SignalTierInfo {
  // Single 0–100 Desk Score scale only. Caller must pass score, not net.
  const s = Math.max(0, Math.min(100, Math.round(score)));

  if (s >= 80) {
    return {
      tier: "strong_buy",
      signal: "buy",
      confidence: "high",
      labelEn: "STRONG BUY",
      labelVi: "MUA MẠNH",
      badgeEn: "Strong Buy (High Conviction)",
      badgeVi: "Mua Mạnh (Đồng Thuận Cao)",
      scoreRange: "80 → 100",
      descVi: "Đồng thuận tăng giá rất mạnh giữa nhiều lớp chỉ báo & Price Action.",
      descEn: "Very strong multi-layer bullish confluence across indicators & Price Action.",
    };
  }
  if (s >= 65) {
    return {
      tier: "buy",
      signal: "buy",
      confidence: "medium",
      labelEn: "BUY",
      labelVi: "MUA",
      badgeEn: "Moderate Buy",
      badgeVi: "Mua Vừa",
      scoreRange: "65 → 79",
      descVi: "Đồng thuận tăng khá, xu hướng mua chiếm ưu thế.",
      descEn: "Moderate bullish confluence, buy bias prevailing.",
    };
  }
  if (s >= 55) {
    return {
      tier: "weak_buy",
      signal: "wait",
      confidence: "low",
      labelEn: "WEAK BUY (WAIT)",
      labelVi: "MUA YẾU (NÊN CHỜ)",
      badgeEn: "Weak Buy (Wait for Pullback)",
      badgeVi: "Mua Yếu (Nên Chờ Pullback)",
      scoreRange: "55 → 64",
      descVi: "Thiên hướng tăng nhẹ nhưng chưa đủ lực đồng thuận để mở vị thế.",
      descEn: "Mild bullish bias, insufficient confluence for safe entry.",
    };
  }
  if (s <= 20) {
    return {
      tier: "strong_sell",
      signal: "sell",
      confidence: "high",
      labelEn: "STRONG SELL",
      labelVi: "BÁN MẠNH",
      badgeEn: "Strong Sell (High Conviction)",
      badgeVi: "Bán Mạnh (Đồng Thuận Cao)",
      scoreRange: "0 → 20",
      descVi: "Đồng thuận giảm giá rất mạnh giữa nhiều lớp chỉ báo & Price Action.",
      descEn: "Very strong multi-layer bearish confluence across indicators & Price Action.",
    };
  }
  if (s <= 35) {
    return {
      tier: "sell",
      signal: "sell",
      confidence: "medium",
      labelEn: "SELL",
      labelVi: "BÁN",
      badgeEn: "Moderate Sell",
      badgeVi: "Bán Vừa",
      scoreRange: "21 → 35",
      descVi: "Đồng thuận giảm khá, xu hướng bán chiếm ưu thế.",
      descEn: "Moderate bearish confluence, sell bias prevailing.",
    };
  }
  if (s <= 44) {
    return {
      tier: "weak_sell",
      signal: "wait",
      confidence: "low",
      labelEn: "WEAK SELL (WAIT)",
      labelVi: "BÁN YẾU (NÊN CHỜ)",
      badgeEn: "Weak Sell (Wait for Rally)",
      badgeVi: "Bán Yếu (Nên Chờ Hồi)",
      scoreRange: "36 → 44",
      descVi: "Thiên hướng giảm nhẹ nhưng chưa đủ lực đồng thuận để mở vị thế.",
      descEn: "Mild bearish bias, insufficient confluence for safe entry.",
    };
  }
  return {
    tier: "neutral",
    signal: "wait",
    confidence: "low",
    labelEn: "NEUTRAL / CHOP",
    labelVi: "CHỜ (TRUNG TÍNH)",
    badgeEn: "Neutral / Range Chop",
    badgeVi: "Trung Tính / Giằng Co",
    scoreRange: "45 → 54",
    descVi: "Thị trường đi ngang hoặc các lớp dữ liệu mâu thuẫn triệt tiêu lẫn nhau.",
    descEn: "Market in range/chop or opposing layers cancelling out.",
  };
}
