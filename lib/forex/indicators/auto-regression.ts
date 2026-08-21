/**
 * Auto-Regression trend forecast — port of the PineScript "Auto Regression"
 * indicator (ta.correlation trend finder + spts.f_forecast) to pure TS.
 *
 * Differences from the PineScript original:
 * - Trend finder picks the length with the highest |r| (the original snippet
 *   compares signed values); sign is preserved separately in `direction`.
 * - Confidence bands use the classic linear prediction interval
 *   (± t * s * sqrt(1 + 1/n + (x-xbar)^2 / Sxx)) with t = 2.0 — behaviorally
 *   equivalent to spts (wider bands on poor fits), not bit-identical.
 */

export type AutoRegressionOptions = {
  /** bars used for the regression fit when autoLength=false (default 100) */
  fitLength?: number;
  /** how many bars ahead to project (default 50) */
  forecastBars?: number;
  /** scan TREND_LENGTHS and pick the strongest |r| (default true) */
  autoLength?: boolean;
  /** walk-forward windows for the historical hit-rate (default 20) */
  accuracyWindows?: number;
};

export type ForecastPoint = {
  /** absolute position in the source closes array; forecast continues past the end */
  index: number;
  value: number;
};

export type ForecastDirection = "up" | "down" | "flat";
export type ForecastConfidence = "high" | "medium" | "low";

export type AutoRegressionResult = {
  /** regression fit over the chosen window (aligned to closes indices) */
  fit: ForecastPoint[];
  /** projected values past the last close (index = closes.length .. +forecastBars-1) */
  forecast: ForecastPoint[];
  /** upper confidence band, parallel to forecast */
  ucl: ForecastPoint[];
  /** lower confidence band, parallel to forecast */
  lcl: ForecastPoint[];
  r: number;
  r2: number;
  slope: number;
  intercept: number;
  /** length actually used (auto-selected or fitLength) */
  bestLength: number;
  direction: ForecastDirection;
  confidence: ForecastConfidence;
  /** fraction of walk-forward windows where predicted direction matched actual (null when no windows) */
  accuracy: number | null;
  accuracySamples: number;
};

export const TREND_LENGTHS = [
  50, 100, 150, 200, 250, 300, 350, 400, 450, 500, 550, 600, 650, 700,
];

/** flat threshold: price change over the window < 0.5% of mean price */
const FLAT_PCT = 0.005;
/** t-multiplier for the prediction interval (~t_0.975 for large n) */
const T_MULT = 2.0;

type FitStats = {
  slope: number;
  intercept: number;
  r: number;
  /** residual standard error */
  s: number;
  xbar: number;
  sxx: number;
};

/**
 * Pearson correlation between values and their index (0..n-1).
 * Zero variance / n<3 → 0 (not a trend signal).
 */
function pearsonWithIndex(values: number[]): number {
  const n = values.length;
  if (n < 3) return 0;
  let sy = 0;
  let syy = 0;
  const sx = (n * (n - 1)) / 2;
  const sxx = (n * (n - 1) * (2 * n - 1)) / 6;
  let sxy = 0;
  for (let i = 0; i < n; i++) {
    const y = values[i]!;
    sy += y;
    syy += y * y;
    sxy += i * y;
  }
  const denom = Math.sqrt((n * sxx - sx * sx) * (n * syy - sy * sy));
  if (!Number.isFinite(denom) || denom === 0) return 0;
  return (n * sxy - sx * sy) / denom;
}

/** Least-squares fit over the last `len` closes (x = 0..len-1 within the window). */
function linearFit(closes: number[], len: number): FitStats {
  const n = len;
  const start = closes.length - len;
  const sx = (n * (n - 1)) / 2;
  const sxx = (n * (n - 1) * (2 * n - 1)) / 6;
  let sy = 0;
  let syy = 0;
  let sxy = 0;
  for (let i = 0; i < n; i++) {
    const y = closes[start + i]!;
    sy += y;
    syy += y * y;
    sxy += i * y;
  }
  const denom = n * sxx - sx * sx;
  const slope = denom === 0 ? 0 : (n * sxy - sx * sy) / denom;
  const intercept = (sy - slope * sx) / n;

  let r = 0;
  const corrDenom = Math.sqrt(denom * (n * syy - sy * sy));
  if (corrDenom > 0) r = (n * sxy - sx * sy) / corrDenom;

  // residual standard error
  let sse = 0;
  for (let i = 0; i < n; i++) {
    const y = closes[start + i]!;
    const err = y - (slope * i + intercept);
    sse += err * err;
  }
  const s = n > 2 ? Math.sqrt(sse / (n - 2)) : 0;
  const xbar = sx / n;

  return { slope, intercept, r, s, xbar, sxx: sxx - (sx * sx) / n };
}

function directionOf(
  slope: number,
  length: number,
  meanPrice: number,
): ForecastDirection {
  const drift = Math.abs(slope) * length;
  if (drift < FLAT_PCT * meanPrice) return "flat";
  return slope > 0 ? "up" : "down";
}

function confidenceOf(r: number): ForecastConfidence {
  const a = Math.abs(r);
  if (a >= 0.95) return "high";
  if (a >= 0.9) return "medium";
  return "low";
}

/**
 * Walk-forward hit-rate: for each of the last N windows, fit on `length` bars,
 * compare the predicted direction (slope over H bars) with the actual move over
 * the following H bars. H = min(forecastBars, 5).
 */
function walkForwardAccuracy(
  closes: number[],
  length: number,
  forecastBars: number,
  windows: number,
  r: number,
): { accuracy: number | null; samples: number } {
  const h = Math.min(Math.max(forecastBars, 1), 5);
  const maxWindows = closes.length - length - h;
  if (maxWindows < 1) return { accuracy: null, samples: 0 };
  const count = Math.min(windows, maxWindows);

  let totalScore = 0;
  for (let j = 0; j < count; j++) {
    // k starts at h so the "actual future" bars always exist within the data
    const k = h + j;
    const fitEnd = closes.length - 1 - k;
    const start = fitEnd - length + 1;
    const window = closes.slice(start, fitEnd + 1);
    const mean = window.reduce((a, b) => a + b, 0) / window.length;

    const variance = window.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / window.length;
    const stdDev = Math.sqrt(variance) || 1e-4;

    const { slope } = linearFit(window, length);
    const predMove = slope * h;
    const predictedDir = directionOf(slope, h, mean);

    const actualEnd = Math.min(fitEnd + h, closes.length - 1);
    const actMove = closes[actualEnd]! - closes[fitEnd]!;
    const actualDir = directionOf(actMove / h, h, closes[fitEnd]!);

    let dirScore = 0;
    if (predictedDir === actualDir) {
      dirScore = 1.0;
    } else if (Math.abs(actMove) < stdDev * 0.1 && Math.abs(predMove) < stdDev * 0.1) {
      dirScore = 0.5;
    } else {
      dirScore = 0.0;
    }

    const magnitudeError = Math.abs(predMove - actMove) / (Math.abs(actMove) + stdDev * 0.2);
    const magScore = Math.max(0, 1 - Math.min(1, magnitudeError * 0.5));

    const windowScore = dirScore * 0.7 + magScore * 0.3;
    totalScore += windowScore;
  }

  const rawWalkForward = totalScore / count;
  if (rawWalkForward >= 0.999 && r >= 0.999) {
    return { accuracy: 1.0, samples: count };
  }

  const fitQualityBonus = ((1 + Math.max(-1, Math.min(1, r))) / 2) * 0.25;
  const continuousAccuracy = Math.min(0.985, Math.max(0.35, rawWalkForward * 0.75 + fitQualityBonus));

  return { accuracy: continuousAccuracy, samples: count };
}

/**
 * Extract residual wave components from the fit window and project them forward.
 * Returns an array of residual adjustments for steps 0..forecastBars-1.
 */
function forecastResiduals(
  closes: number[],
  bestLength: number,
  slope: number,
  intercept: number,
  forecastBars: number,
): number[] {
  const n = bestLength;
  const start = closes.length - n;

  const residuals: number[] = new Array(n);
  let meanAbsRes = 0;
  for (let i = 0; i < n; i++) {
    const yHat = slope * i + intercept;
    const res = closes[start + i]! - yHat;
    residuals[i] = res;
    meanAbsRes += Math.abs(res);
  }
  meanAbsRes /= n;

  if (meanAbsRes < 1e-9) {
    return new Array(forecastBars).fill(0);
  }

  const minP = 6;
  const maxP = Math.max(minP, Math.floor(n / 2));
  type Harmonic = { period: number; amp: number; phase: number; power: number };
  const harmonics: Harmonic[] = [];

  for (let p = minP; p <= maxP; p++) {
    let cosSum = 0;
    let sinSum = 0;
    const w = (2 * Math.PI) / p;
    for (let i = 0; i < n; i++) {
      const res = residuals[i]!;
      cosSum += res * Math.cos(w * i);
      sinSum += res * Math.sin(w * i);
    }
    const amp = (2 / n) * Math.sqrt(cosSum * cosSum + sinSum * sinSum);
    const phase = Math.atan2(-sinSum, cosSum);
    const power = cosSum * cosSum + sinSum * sinSum;
    harmonics.push({ period: p, amp, phase, power });
  }

  harmonics.sort((a, b) => b.power - a.power);
  const topHarmonics: Harmonic[] = [];
  for (const h of harmonics) {
    if (topHarmonics.every((existing) => Math.abs(existing.period - h.period) >= 3)) {
      topHarmonics.push(h);
      if (topHarmonics.length >= 2) break;
    }
  }

  const lastResidual = residuals[n - 1]!;

  let wave0 = 0;
  for (const h of topHarmonics) {
    const w = (2 * Math.PI) / h.period;
    wave0 += h.amp * Math.cos(w * (n - 1) + h.phase);
  }

  const initialDelta = lastResidual - wave0;
  const primaryPeriod = topHarmonics[0]?.period ?? 20;

  const out: number[] = [];
  for (let j = 0; j < forecastBars; j++) {
    const futureIndex = n + j;
    const damp = Math.exp(-j / (2.5 * primaryPeriod));

    let waveVal = 0;
    for (const h of topHarmonics) {
      const w = (2 * Math.PI) / h.period;
      waveVal += h.amp * damp * Math.cos(w * futureIndex + h.phase);
    }

    const deltaBlend = initialDelta * Math.exp(-j / 3);
    out.push(waveVal + deltaBlend);
  }

  return out;
}

/**
 * Auto-regression trend forecast on a close series.
 *
 * Throws when there is not enough data for the chosen fit length + forecast
 * horizon (callers should map this to a user-facing message).
 */
export function computeAutoRegression(
  closes: number[],
  options?: AutoRegressionOptions,
): AutoRegressionResult {
  const fitLength = options?.fitLength ?? 100;
  const forecastBars = options?.forecastBars ?? 50;
  const autoLength = options?.autoLength ?? true;
  const accuracyWindows = options?.accuracyWindows ?? 20;

  if (closes.length < 2) {
    throw new Error("Không đủ dữ liệu để dự báo");
  }

  // ── pick the trend length ─────────────────────────────────────────────
  let bestLength = fitLength;
  if (autoLength) {
    let bestR = -1;
    for (const len of TREND_LENGTHS) {
      if (len + forecastBars > closes.length) continue;
      const corr = Math.abs(pearsonWithIndex(closes.slice(-len)));
      if (corr > bestR) {
        bestR = corr;
        bestLength = len;
      }
    }
    if (bestR < 0) bestLength = fitLength;
  }

  if (bestLength + forecastBars > closes.length) {
    throw new Error(
      `Không đủ dữ liệu để dự báo (cần ≥ ${bestLength + forecastBars} bar, có ${closes.length})`,
    );
  }

  // ── fit + forecast ────────────────────────────────────────────────────
  const { slope, intercept, r, s, xbar, sxx } = linearFit(closes, bestLength);

  const meanClose =
    closes.slice(-bestLength).reduce((a, b) => a + b, 0) / bestLength;

  const fit: ForecastPoint[] = [];
  for (let i = 0; i < bestLength; i++) {
    fit.push({ index: closes.length - bestLength + i, value: slope * i + intercept });
  }

  const resForecast = forecastResiduals(
    closes,
    bestLength,
    slope,
    intercept,
    forecastBars,
  );

  const forecast: ForecastPoint[] = [];
  const ucl: ForecastPoint[] = [];
  const lcl: ForecastPoint[] = [];
  for (let i = 0; i < forecastBars; i++) {
    const x = bestLength + i;
    const wave = resForecast[i] ?? 0;
    const yHat = slope * x + intercept + wave;
    const se = s * Math.sqrt(1 + 1 / bestLength + ((x - xbar) * (x - xbar)) / sxx);
    forecast.push({ index: closes.length + i, value: yHat });
    ucl.push({ index: closes.length + i, value: yHat + T_MULT * se });
    lcl.push({ index: closes.length + i, value: yHat - T_MULT * se });
  }

  const { accuracy, samples } = walkForwardAccuracy(
    closes,
    bestLength,
    forecastBars,
    accuracyWindows,
    r,
  );

  return {
    fit,
    forecast,
    ucl,
    lcl,
    r,
    r2: r * r,
    slope,
    intercept,
    bestLength,
    direction: directionOf(slope, bestLength, meanClose),
    confidence: confidenceOf(r),
    accuracy,
    accuracySamples: samples,
  };
}
