/**
 * POI Rejection detector — the deterministic "entry trigger" layer.
 *
 * A POI (Order Block / FVG / OTE zone) only becomes an ENTRY when price
 * actually reaches it and REJECTS: a candle wicks into the zone and closes
 * back outside it (sweep + reclaim), or prints a strong pinbar at the zone.
 * Before that it is just a level on the chart. This module converts
 * "price is near a POI" into "price JUST rejected at the POI".
 */

export type PoiZoneType = "ob" | "fvg" | "ote";

export type PoiZone = {
  id: string;
  type: PoiZoneType;
  /** bull = buy zone below price; bear = sell zone above price */
  direction: "bull" | "bear";
  top: number;
  bottom: number;
};

export type PoiRejection = {
  zone: PoiZone;
  /** |lastClose - zoneMid| / atr — how far price sits from the zone now */
  distanceAtr: number;
  /** true when a recent candle entered the zone and rejected back out */
  rejected: boolean;
  strength: "strong" | "moderate";
  /** the candle that produced the rejection (most recent qualifying) */
  candle:
    | { index: number; open: number; high: number; low: number; close: number }
    | null;
  detailVi: string;
  detailEn: string;
};

export type PoiRejectionOptions = {
  /** only consider zones within this many ATR of the current close */
  maxDistanceAtr?: number;
  /** how many recent CLOSED candles to scan for the rejection */
  lookbackBars?: number;
  decimals?: number;
};

const DEFAULT_MAX_DISTANCE_ATR = 2.0;
const DEFAULT_LOOKBACK_BARS = 2;

export function detectPoiRejections(
  bars: Array<{ open: number; high: number; low: number; close: number }>,
  zones: PoiZone[],
  atr: number,
  options?: PoiRejectionOptions,
): PoiRejection[] {
  const maxDist = options?.maxDistanceAtr ?? DEFAULT_MAX_DISTANCE_ATR;
  const lookback = Math.min(
    options?.lookbackBars ?? DEFAULT_LOOKBACK_BARS,
    bars.length,
  );
  const decimals = options?.decimals ?? 5;
  if (bars.length === 0 || zones.length === 0 || !(atr > 0)) return [];

  const lastClose = bars[bars.length - 1]!.close;
  const f = (n: number) => n.toFixed(decimals);
  const typeLabel = (t: PoiZoneType) =>
    t === "ob" ? "Order Block" : t === "fvg" ? "FVG" : "OTE";

  const results: PoiRejection[] = [];

  for (const zone of zones) {
    if (!(zone.top >= zone.bottom) || zone.top <= 0) continue;
    const mid = (zone.top + zone.bottom) / 2;
    const distanceAtr = Number((Math.abs(lastClose - mid) / atr).toFixed(2));
    if (distanceAtr > maxDist) continue;

    let hit:
      | { strength: "strong" | "moderate"; candle: PoiRejection["candle"] }
      | null = null;

    // Scan most recent closed candles, newest first.
    for (let i = bars.length - 1; i >= bars.length - lookback; i--) {
      const b = bars[i]!;
      if (b.high < b.low || !(b.high > b.low)) continue;
      const range = b.high - b.low;
      const lowerWick = range > 0 ? Math.min(b.open, b.close) - b.low : 0;
      const upperWick = range > 0 ? b.high - Math.max(b.open, b.close) : 0;

      if (zone.direction === "bull") {
        // Buy zone below price: candle must ENTER it (low <= top)…
        const touched = b.low <= zone.top;
        if (!touched) continue;
        // …then either reclaim it (close back above the zone) = strong, or
        // print a bullish pinbar closing in the upper half = moderate.
        const reclaimed = b.close > zone.top;
        const pin = lowerWick >= range * 0.5 && b.close >= mid;
        if (reclaimed || pin) {
          hit = {
            strength: reclaimed ? "strong" : "moderate",
            candle: { index: i, open: b.open, high: b.high, low: b.low, close: b.close },
          };
          break;
        }
      } else {
        // Sell zone above price: candle must ENTER it (high >= bottom)…
        const touched = b.high >= zone.bottom;
        if (!touched) continue;
        // …then reclaim (close back below) = strong, or bearish pinbar
        // closing in the lower half = moderate.
        const reclaimed = b.close < zone.bottom;
        const pin = upperWick >= range * 0.5 && b.close <= mid;
        if (reclaimed || pin) {
          hit = {
            strength: reclaimed ? "strong" : "moderate",
            candle: { index: i, open: b.open, high: b.high, low: b.low, close: b.close },
          };
          break;
        }
      }
    }

    const dirLabelVi = zone.direction === "bull" ? "Mua" : "Bán";
    const dirLabelEn = zone.direction === "bull" ? "buy" : "sell";
    results.push({
      zone,
      distanceAtr,
      rejected: hit != null,
      strength: hit?.strength ?? "moderate",
      candle: hit?.candle ?? null,
      detailVi: hit
        ? `Giá vừa bật khỏi ${typeLabel(zone.type)} ${dirLabelVi} [${f(zone.bottom)} – ${f(zone.top)}] (${hit.strength === "strong" ? "mạnh — đóng cửa ngoài vùng" : "vừa — pinbar tại vùng"}, cách ${distanceAtr} ATR)`
        : `${typeLabel(zone.type)} ${dirLabelVi} [${f(zone.bottom)} – ${f(zone.top)}] trong tầm ${distanceAtr} ATR nhưng chưa có nến bật`,
      detailEn: hit
        ? `Price just rejected from ${typeLabel(zone.type)} ${dirLabelEn} zone [${f(zone.bottom)} – ${f(zone.top)}] (${hit.strength === "strong" ? "strong — closed back outside" : "moderate — pinbar at zone"}, ${distanceAtr} ATR away)`
        : `${typeLabel(zone.type)} ${dirLabelEn} zone [${f(zone.bottom)} – ${f(zone.top)}] within ${distanceAtr} ATR but no rejection candle yet`,
    });
  }

  return results;
}
