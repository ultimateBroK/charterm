/**
 * Adaptive Kalman Filter for zero-lag dynamic trend tracking on price series.
 *
 * Tracks price level (p) and rate-of-change velocity (v / slope) dynamically
 * with noise covariance adaptation, avoiding the lag of traditional EMAs.
 */

export type KalmanPoint = {
  index: number;
  price: number;
  slope: number;
  variance: number;
};

export type KalmanResult = {
  points: KalmanPoint[];
  currentPrice: number;
  currentSlope: number;
  direction: "up" | "down" | "flat";
  variance: number;
};

export type KalmanOptions = {
  /** Process noise factor (higher = faster adaptation to sharp moves, default 0.01) */
  processNoise?: number;
  /** Measurement noise factor (higher = smoother filtering, default 0.5) */
  measurementNoise?: number;
};

/**
 * Compute 2D Kalman Filter (price + slope) over close series.
 */
export function computeKalmanFilter(
  closes: number[],
  options?: KalmanOptions,
): KalmanResult {
  if (!Array.isArray(closes) || closes.length === 0) {
    return {
      points: [],
      currentPrice: 0,
      currentSlope: 0,
      direction: "flat",
      variance: 0,
    };
  }

  const qFactor = options?.processNoise ?? 0.01;
  const rFactor = options?.measurementNoise ?? 0.5;

  const n = closes.length;
  const points: KalmanPoint[] = new Array(n);

  // State [price, slope]
  let p = closes[0]!;
  let v = 0;

  // Covariance matrix P = [[p11, p12], [p21, p22]]
  let p11 = 1;
  let p12 = 0;
  let p21 = 0;
  let p22 = 1;

  for (let i = 0; i < n; i++) {
    const y = closes[i]!;

    // 1. Predict
    const pPred = p + v;
    const vPred = v;

    // Process noise matrix Q adapted to local variance
    const q11 = qFactor * Math.abs(vPred) + 1e-5;
    const q22 = qFactor * 0.1 + 1e-6;

    const p11Pred = p11 + p12 + p21 + p22 + q11;
    const p12Pred = p12 + p22;
    const p21Pred = p21 + p22;
    const p22Pred = p22 + q22;

    // 2. Update
    const r = rFactor;
    const inov = y - pPred;
    const s = p11Pred + r;

    const k1 = p11Pred / s;
    const k2 = p21Pred / s;

    p = pPred + k1 * inov;
    v = vPred + k2 * inov;

    p11 = (1 - k1) * p11Pred;
    p12 = (1 - k1) * p12Pred;
    p21 = p21Pred - k2 * p11Pred;
    p22 = p22Pred - k2 * p12Pred;

    points[i] = {
      index: i,
      price: p,
      slope: v,
      variance: p11,
    };
  }

  const meanPrice = closes.reduce((a, b) => a + b, 0) / n;
  const drift = Math.abs(v) * n;
  const flatThreshold = meanPrice * 0.002;

  let direction: "up" | "down" | "flat" = "flat";
  if (drift >= flatThreshold) {
    direction = v > 0 ? "up" : "down";
  }

  return {
    points,
    currentPrice: p,
    currentSlope: v,
    direction,
    variance: p11,
  };
}
