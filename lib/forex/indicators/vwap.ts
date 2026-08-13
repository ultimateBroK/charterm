import type { OhlcBar } from "../analyze";

export type VwapPack = {
  anchorType: "session" | "daily" | "full";
  vwap: number | null;
  upper1: number | null;
  lower1: number | null;
  upper2: number | null;
  lower2: number | null;
  bias: "bullish" | "bearish" | "neutral" | "insufficient";
  position:
    | "above_upper2"
    | "above_upper1"
    | "inside_bands"
    | "below_lower1"
    | "below_lower2"
    | "insufficient";
  series: Array<{
    index: number;
    vwap?: number;
    upper1?: number;
    lower1?: number;
    upper2?: number;
    lower2?: number;
  }>;
  warnings: string[];
};

function round(n: number | null | undefined, decimals: number): number | null {
  if (n == null || !Number.isFinite(n)) return null;
  return Number(n.toFixed(decimals));
}

function isNewSession(prevBar: OhlcBar | null, currBar: OhlcBar): boolean {
  if (!prevBar) return true;
  const prevDate = new Date(prevBar.timestamp);
  const currDate = new Date(currBar.timestamp);
  return (
    prevDate.getUTCFullYear() !== currDate.getUTCFullYear() ||
    prevDate.getUTCMonth() !== currDate.getUTCMonth() ||
    prevDate.getUTCDate() !== currDate.getUTCDate()
  );
}

/**
 * Compute Volume Weighted Average Price (VWAP) & Standard Deviation Bands (±1σ, ±2σ).
 * Default resets on a new UTC day ("daily"/"session").
 */
export function computeVwapPack(
  bars: OhlcBar[],
  options?: {
    decimals?: number;
    anchorType?: "session" | "daily" | "full";
    seriesStep?: number;
  },
): VwapPack {
  const decimals = options?.decimals ?? 5;
  const anchorType = options?.anchorType ?? "daily";
  const seriesStep = options?.seriesStep ?? 1;

  const n = bars.length;
  const warnings: string[] = [];

  if (n === 0) {
    return {
      anchorType,
      vwap: null,
      upper1: null,
      lower1: null,
      upper2: null,
      lower2: null,
      bias: "insufficient",
      position: "insufficient",
      series: [],
      warnings: ["Không có dữ liệu nến cho VWAP."],
    };
  }

  let cumPV = 0;
  let cumVol = 0;
  let cumPV2 = 0;

  const series: VwapPack["series"] = [];
  let lastVwapRaw: number | null = null;
  let lastStdDevRaw: number | null = null;

  for (let i = 0; i < n; i++) {
    const bar = bars[i]!;
    const prevBar = i > 0 ? bars[i - 1]! : null;

    if (anchorType !== "full" && isNewSession(prevBar, bar)) {
      cumPV = 0;
      cumVol = 0;
      cumPV2 = 0;
    }

    const typicalPrice = (bar.high + bar.low + bar.close) / 3;
    const vol = typeof bar.volume === "number" && bar.volume > 0 ? bar.volume : 1;

    cumPV += typicalPrice * vol;
    cumVol += vol;
    cumPV2 += typicalPrice * typicalPrice * vol;

    const vwapVal = cumVol > 0 ? cumPV / cumVol : typicalPrice;
    const variance = cumVol > 0 ? Math.max(0, cumPV2 / cumVol - vwapVal * vwapVal) : 0;
    const stdDevVal = Math.sqrt(variance);

    lastVwapRaw = vwapVal;
    lastStdDevRaw = stdDevVal;

    if (i % seriesStep === 0 || i === n - 1) {
      series.push({
        index: i,
        vwap: round(vwapVal, decimals) ?? undefined,
        upper1: round(vwapVal + stdDevVal, decimals) ?? undefined,
        lower1: round(vwapVal - stdDevVal, decimals) ?? undefined,
        upper2: round(vwapVal + 2 * stdDevVal, decimals) ?? undefined,
        lower2: round(vwapVal - 2 * stdDevVal, decimals) ?? undefined,
      });
    }
  }

  const lastClose = bars[n - 1]!.close;
  const vwap = round(lastVwapRaw, decimals);
  const stdDev = lastStdDevRaw ?? 0;
  const upper1 = round(lastVwapRaw != null ? lastVwapRaw + stdDev : null, decimals);
  const lower1 = round(lastVwapRaw != null ? lastVwapRaw - stdDev : null, decimals);
  const upper2 = round(lastVwapRaw != null ? lastVwapRaw + 2 * stdDev : null, decimals);
  const lower2 = round(lastVwapRaw != null ? lastVwapRaw - 2 * stdDev : null, decimals);

  let bias: VwapPack["bias"] = "insufficient";
  let position: VwapPack["position"] = "insufficient";

  if (lastClose != null && vwap != null && upper1 != null && lower1 != null && upper2 != null && lower2 != null) {
    if (lastClose > vwap) bias = "bullish";
    else if (lastClose < vwap) bias = "bearish";
    else bias = "neutral";

    if (lastClose > upper2) position = "above_upper2";
    else if (lastClose > upper1) position = "above_upper1";
    else if (lastClose < lower2) position = "below_lower2";
    else if (lastClose < lower1) position = "below_lower1";
    else position = "inside_bands";
  }

  return {
    anchorType,
    vwap,
    upper1,
    lower1,
    upper2,
    lower2,
    bias,
    position,
    series,
    warnings,
  };
}
