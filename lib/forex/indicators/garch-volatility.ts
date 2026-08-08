/**
 * Dynamic GARCH(1,1) Volatility Estimator.
 *
 * Models conditional heteroskedasticity in financial price returns:
 * \sigma_t^2 = \omega + \alpha \epsilon_{t-1}^2 + \beta \sigma_{t-1}^2
 *
 * Provides dynamic volatility multiplier adaptation for statistical confidence bands,
 * replacing static t=2.0 multipliers with real-time market regime adaptation.
 */

export type GarchVolatilityResult = {
  currentVolatility: number;
  unconditionalVolatility: number;
  volatilityRatio: number;
  regime: "high" | "normal" | "low";
  dynamicMultiplier: number; // Adapted t-multiplier for confidence bands (1.5 - 3.2)
};

export type GarchOptions = {
  fitWindow?: number;
  omega?: number;
  alpha?: number;
  beta?: number;
};

/**
 * Compute GARCH(1,1) dynamic volatility estimation over close prices.
 */
export function computeGarchVolatility(
  closes: number[],
  options?: GarchOptions,
): GarchVolatilityResult {
  if (!Array.isArray(closes) || closes.length < 5) {
    return {
      currentVolatility: 0,
      unconditionalVolatility: 0,
      volatilityRatio: 1.0,
      regime: "normal",
      dynamicMultiplier: 2.0,
    };
  }

  const windowSize = Math.min(options?.fitWindow ?? 100, closes.length - 1);
  const startIdx = closes.length - windowSize - 1;
  const windowCloses = closes.slice(startIdx);

  // 1. Compute Log-Returns
  const returns: number[] = new Array(windowCloses.length - 1);
  let meanReturn = 0;

  for (let i = 1; i < windowCloses.length; i++) {
    const r = Math.log(windowCloses[i]! / windowCloses[i - 1]!);
    returns[i - 1] = r;
    meanReturn += r;
  }

  const n = returns.length;
  meanReturn /= n;

  // Initial Sample Variance
  let sampleVar = 0;
  for (let i = 0; i < n; i++) {
    const diff = returns[i]! - meanReturn;
    sampleVar += diff * diff;
  }
  sampleVar = n > 1 ? sampleVar / (n - 1) : 1e-4;

  // GARCH(1,1) Parameters (Default calibration for financial time-series)
  const alpha = options?.alpha ?? 0.1;
  const beta = options?.beta ?? 0.85;
  const omega = options?.omega ?? (1 - alpha - beta) * sampleVar;

  // 2. Iterate GARCH recursion
  let sigmaSq = sampleVar;

  for (let i = 0; i < n; i++) {
    const eps = returns[i]! - meanReturn;
    sigmaSq = omega + alpha * (eps * eps) + beta * sigmaSq;
  }

  const currentVol = Math.sqrt(Math.max(sigmaSq, 1e-8));
  const denom = 1 - alpha - beta;
  const unconditionalVar = denom > 0 ? omega / denom : sampleVar;
  const unconditionalVol = Math.sqrt(Math.max(unconditionalVar, 1e-8));

  const volRatio = unconditionalVol > 0 ? currentVol / unconditionalVol : 1.0;

  let regime: "high" | "normal" | "low" = "normal";
  if (volRatio >= 1.3) {
    regime = "high";
  } else if (volRatio <= 0.75) {
    regime = "low";
  }

  // Dynamic Multiplier: baseline 2.0 scaled between 1.6 and 3.0
  const dynamicMultiplier = Math.min(
    Math.max(Number((2.0 * Math.sqrt(volRatio)).toFixed(2)), 1.6),
    3.2,
  );

  return {
    currentVolatility: currentVol,
    unconditionalVolatility: unconditionalVol,
    volatilityRatio: volRatio,
    regime,
    dynamicMultiplier,
  };
}
