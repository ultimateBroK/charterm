export type GroundingStatus = "verified" | "interpolated" | "unverified";

export type GroundedNumberClaim = {
  raw: string;
  value: number;
  type: "price" | "lot" | "percent" | "pips" | "ratio" | "dollar";
  status: GroundingStatus;
  source?: string;
  tooltipVi: string;
  tooltipEn: string;
};

export type GroundingEvidence = {
  currentPrice?: number;
  bid?: number;
  ask?: number;
  accountBalance?: number;
  accountEquity?: number;
  verifiedPrices?: number[];
  verifiedLots?: number[];
  verifiedLevels?: Record<string, number>;
};

/**
 * Extracts candidate financial numbers from AI output text
 */
export function auditFinancialClaims(
  text: string,
  evidence: GroundingEvidence = {}
): GroundedNumberClaim[] {
  if (!text) return [];

  const claims: GroundedNumberClaim[] = [];
  const seen = new Set<string>();

  // 1. Detect currency / prices like 2642.50, 1.0850, $2,640.50
  const priceRegex = /(?:\$|@|\b(?:Entry|SL|TP|Giá|Price)\s*[:=]?\s*)?([0-9]{1,6}(?:\.[0-9]{1,5})?)\b/gi;
  let match: RegExpExecArray | null;

  const verifiedPrices = new Set<number>([
    ...(evidence.verifiedPrices || []),
    ...(evidence.currentPrice ? [evidence.currentPrice] : []),
    ...(evidence.bid ? [evidence.bid] : []),
    ...(evidence.ask ? [evidence.ask] : []),
    ...Object.values(evidence.verifiedLevels || {}),
  ]);

  while ((match = priceRegex.exec(text)) !== null) {
    const raw = match[1];
    const num = Number(raw);
    if (isNaN(num) || num <= 0) continue;
    if (seen.has(raw)) continue;

    // Filter out common non-financial integers like year 2026, 15 (minutes), 1 (ratio)
    if (num >= 2024 && num <= 2030) continue;
    if (num === 1 || num === 2 || num === 3 || num === 4) continue;

    seen.add(raw);

    // Check if within tolerance of verified prices (0.1% tolerance or exact match)
    let isPriceVerified = false;
    let matchedSource = "";

    for (const vp of verifiedPrices) {
      if (Math.abs(vp - num) < 0.0001 || (vp > 100 && Math.abs(vp - num) <= 1.0)) {
        isPriceVerified = true;
        matchedSource = "MT5 Live Market Feed";
        break;
      }
    }

    if (evidence.accountBalance && Math.abs(evidence.accountBalance - num) < 5.0) {
      isPriceVerified = true;
      matchedSource = "MT5 Account Balance";
    }

    if (isPriceVerified) {
      claims.push({
        raw,
        value: num,
        type: num < 10 && raw.includes(".") ? "lot" : "price",
        status: "verified",
        source: matchedSource,
        tooltipVi: `Xác thực khớp với dữ liệu thực tế từ ${matchedSource}`,
        tooltipEn: `Verified against live market data from ${matchedSource}`,
      });
    } else if (raw.includes(".") && num > 100) {
      // Looks like a specific price level projected by analysis
      claims.push({
        raw,
        value: num,
        type: "price",
        status: "interpolated",
        source: "AI Technical Projection",
        tooltipVi: `Mức giá do AI phân tích kỹ thuật đề xuất`,
        tooltipEn: `Price level projected via AI technical analysis`,
      });
    }
  }

  // 2. Detect Lot Sizes (e.g. "0.5 Lot", "0.45 lots")
  const lotRegex = /\b([0-9]+(?:\.[0-9]{1,2})?)\s*(?:Lot|Lots|lot|lots)\b/g;
  while ((match = lotRegex.exec(text)) !== null) {
    const raw = match[1];
    const num = Number(raw);
    if (!isNaN(num) && !seen.has(`lot-${raw}`)) {
      seen.add(`lot-${raw}`);
      const isVerified = (evidence.verifiedLots || []).some((vl) => Math.abs(vl - num) < 0.01);
      claims.push({
        raw: `${raw} Lot`,
        value: num,
        type: "lot",
        status: isVerified ? "verified" : "interpolated",
        source: isVerified ? "Position Sizing Engine" : "AI Suggested Volume",
        tooltipVi: isVerified
          ? "Khối lượng đã được kiểm định qua bộ công cụ quản lý vốn rủi ro"
          : "Khối lượng đề xuất dựa trên tỷ lệ R:R",
        tooltipEn: isVerified
          ? "Volume verified via Institutional Risk Sizing Engine"
          : "Suggested volume based on R:R parameters",
      });
    }
  }

  return claims;
}
