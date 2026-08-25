/**
 * Volume Profile & Value Area (POC, VAH, VAL) Calculator.
 * Distributes price-volume data into vertical bins to compute the Point of Control (POC)
 * and Value Area (typically 70% of total volume).
 */

export interface VolumeBin {
  price: number;
  priceMin: number;
  priceMax: number;
  volume: number;
  isPoc: boolean;
  inValueArea: boolean;
  widthPercent: number; // 0..100 relative to max bin volume
}

export interface VolumeProfileResult {
  bins: VolumeBin[];
  pocPrice: number;
  vahPrice: number;
  valPrice: number;
  totalVolume: number;
  minPrice: number;
  maxPrice: number;
}

export interface VolumeProfileOptions {
  numBins?: number;
  valueAreaPercent?: number; // 0.70 by default
}

export function computeVolumeProfile(
  bars: Array<{
    open?: number;
    high: number;
    low: number;
    close: number;
    volume?: number;
  }>,
  options: VolumeProfileOptions = {}
): VolumeProfileResult {
  const numBins = Math.max(10, options.numBins ?? 30);
  const valueAreaPercent = Math.min(0.95, Math.max(0.5, options.valueAreaPercent ?? 0.70));

  if (!bars || bars.length === 0) {
    return {
      bins: [],
      pocPrice: 0,
      vahPrice: 0,
      valPrice: 0,
      totalVolume: 0,
      minPrice: 0,
      maxPrice: 0,
    };
  }

  let minPrice = Infinity;
  let maxPrice = -Infinity;
  let totalVolume = 0;

  for (const bar of bars) {
    if (bar.low < minPrice) minPrice = bar.low;
    if (bar.high > maxPrice) maxPrice = bar.high;
    const vol = (bar.volume !== undefined && bar.volume > 0) ? bar.volume : 1;
    totalVolume += vol;
  }

  if (minPrice >= maxPrice || !isFinite(minPrice) || !isFinite(maxPrice)) {
    const fallbackPrice = bars[bars.length - 1]?.close ?? 0;
    return {
      bins: [],
      pocPrice: fallbackPrice,
      vahPrice: fallbackPrice,
      valPrice: fallbackPrice,
      totalVolume,
      minPrice: fallbackPrice,
      maxPrice: fallbackPrice,
    };
  }

  const binSize = (maxPrice - minPrice) / numBins;
  const rawBins: Array<{
    priceMin: number;
    priceMax: number;
    priceMid: number;
    volume: number;
  }> = [];

  for (let i = 0; i < numBins; i++) {
    const pMin = minPrice + i * binSize;
    const pMax = pMin + binSize;
    rawBins.push({
      priceMin: pMin,
      priceMax: pMax,
      priceMid: (pMin + pMax) / 2,
      volume: 0,
    });
  }

  // Distribute volume per bar across overlapping bins
  for (const bar of bars) {
    const barVol = (bar.volume !== undefined && bar.volume > 0) ? bar.volume : 1;
    const barLow = Math.max(minPrice, bar.low);
    const barHigh = Math.min(maxPrice, bar.high);
    const barRange = barHigh - barLow;

    if (barRange <= 0) {
      // Point bar, find exact bin
      const binIdx = Math.min(numBins - 1, Math.max(0, Math.floor((bar.close - minPrice) / binSize)));
      rawBins[binIdx].volume += barVol;
      continue;
    }

    const startIdx = Math.min(numBins - 1, Math.max(0, Math.floor((barLow - minPrice) / binSize)));
    const endIdx = Math.min(numBins - 1, Math.max(0, Math.floor((barHigh - minPrice) / binSize)));

    const binsCount = endIdx - startIdx + 1;
    const volPerBin = barVol / binsCount;

    for (let idx = startIdx; idx <= endIdx; idx++) {
      rawBins[idx].volume += volPerBin;
    }
  }

  // Find POC (Point of Control)
  let maxBinVol = 0;
  let pocIdx = 0;

  for (let i = 0; i < rawBins.length; i++) {
    if (rawBins[i].volume > maxBinVol) {
      maxBinVol = rawBins[i].volume;
      pocIdx = i;
    }
  }

  const targetVaVolume = totalVolume * valueAreaPercent;
  let currentVaVol = rawBins[pocIdx].volume;
  const inVaSet = new Set<number>([pocIdx]);

  let upperIdx = pocIdx + 1;
  let lowerIdx = pocIdx - 1;

  while (currentVaVol < targetVaVolume && (upperIdx < numBins || lowerIdx >= 0)) {
    const upperVol = upperIdx < numBins ? rawBins[upperIdx].volume : -1;
    const lowerVol = lowerIdx >= 0 ? rawBins[lowerIdx].volume : -1;

    if (upperVol >= lowerVol && upperIdx < numBins) {
      inVaSet.add(upperIdx);
      currentVaVol += rawBins[upperIdx].volume;
      upperIdx++;
    } else if (lowerIdx >= 0) {
      inVaSet.add(lowerIdx);
      currentVaVol += rawBins[lowerIdx].volume;
      lowerIdx--;
    } else if (upperIdx < numBins) {
      inVaSet.add(upperIdx);
      currentVaVol += rawBins[upperIdx].volume;
      upperIdx++;
    } else {
      break;
    }
  }

  let vahPrice = rawBins[pocIdx].priceMid;
  let valPrice = rawBins[pocIdx].priceMid;

  const vaIndices = Array.from(inVaSet).sort((a, b) => a - b);
  if (vaIndices.length > 0) {
    valPrice = rawBins[vaIndices[0]].priceMin;
    vahPrice = rawBins[vaIndices[vaIndices.length - 1]].priceMax;
  }

  const bins: VolumeBin[] = rawBins.map((b, idx) => ({
    price: b.priceMid,
    priceMin: b.priceMin,
    priceMax: b.priceMax,
    volume: b.volume,
    isPoc: idx === pocIdx,
    inValueArea: inVaSet.has(idx),
    widthPercent: maxBinVol > 0 ? (b.volume / maxBinVol) * 100 : 0,
  }));

  return {
    bins,
    pocPrice: rawBins[pocIdx].priceMid,
    vahPrice,
    valPrice,
    totalVolume,
    minPrice,
    maxPrice,
  };
}
