/**
 * Hybrid Quantitative Confluence Forecast Engine
 *
 * Combines:
 * 1. Auto-Regression Wave Forecast (Linear Trend + Harmonic Wave Residuals)
 * 2. Zero-Lag Adaptive Kalman Filter
 * 3. SMC / ICT Order Flow Magnet Targets (FVGs & Liquidity Sweeps)
 * 4. DXY Inter-market Inverse Correlation Matrix
 */

import {
  computeAutoRegression,
  type AutoRegressionResult,
  type ForecastPoint,
} from "./auto-regression";
import { computeKalmanFilter, type KalmanResult } from "./kalman";
import type { SmcAnalysisExtended } from "../smc/run";

import { computeMonteCarlo, type MonteCarloResult } from "./monte-carlo";
import { computeGarchVolatility, type GarchVolatilityResult } from "./garch-volatility";

export type SmcTargetLevel = {
  price: number;
  type: "fvg" | "liquidity" | "order_block";
  label: string;
};

export type SmcBox = {
  id: string;
  top: number;
  bottom: number;
  startBarIndex: number;
  endBarIndex?: number;
  startTime?: number;
  endTime?: number;
  type: "fvg" | "liquidity";
  label: string;
  color: string;
  borderColor: string;
};

export type ConvergenceStatus = {
  isTripleConvergence: boolean;
  agreementCount: number;
  bias: "bullish" | "bearish" | "neutral";
  uciScore: number;
  summary: string;
};

export type HybridForecastResult = {
  arResult: AutoRegressionResult;
  kalmanResult: KalmanResult;
  garchResult: GarchVolatilityResult;
  monteCarloResult: MonteCarloResult;
  confluenceScore: number; // 0 to 100
  confluenceBias: "bullish" | "bearish" | "neutral";
  convergenceStatus: ConvergenceStatus;
  dxyCorrelation: number | null;
  smcTargets: SmcTargetLevel[];
  smcBoxes: SmcBox[];
  kalmanPoints: ForecastPoint[];
};


export type HybridForecastOptions = {
  fitLength?: number;
  forecastBars?: number;
  autoLength?: boolean;
};

function pearsonCorrelation(a: number[], b: number[]): number | null {
  const n = Math.min(a.length, b.length);
  if (n < 5) return null;

  const aSub = a.slice(-n);
  const bSub = b.slice(-n);

  let sumA = 0;
  let sumB = 0;
  let sumA2 = 0;
  let sumB2 = 0;
  let sumAB = 0;

  for (let i = 0; i < n; i++) {
    const x = aSub[i]!;
    const y = bSub[i]!;
    sumA += x;
    sumB += y;
    sumA2 += x * x;
    sumB2 += y * y;
    sumAB += x * y;
  }

  const denom = Math.sqrt((n * sumA2 - sumA * sumA) * (n * sumB2 - sumB * sumB));
  if (!Number.isFinite(denom) || denom === 0) return 0;
  return (n * sumAB - sumA * sumB) / denom;
}

/**
 * Compute Hybrid Quantitative Confluence Forecast.
 */
export function computeHybridForecast(
  closes: number[],
  smcResult?: SmcAnalysisExtended | null,
  dxyCloses?: number[] | null,
  options?: HybridForecastOptions,
): HybridForecastResult {
  const arResult = computeAutoRegression(closes, options);
  const kalmanResult = computeKalmanFilter(closes);
  const garchResult = computeGarchVolatility(closes);

  // 1. DXY Inverse Correlation
  const dxyCorr =
    dxyCloses && dxyCloses.length >= 10
      ? pearsonCorrelation(closes, dxyCloses)
      : null;

  // 2. Extract SMC Target Magnets & Filtered Rectangular Boxes
  const smcTargets: SmcTargetLevel[] = [];
  const smcBoxes: SmcBox[] = [];

  if (smcResult && closes.length > 0) {
    const currentPrice = closes[closes.length - 1]!;

    // Filter active (unmitigated) FVGs near current price (within 8%)
    const activeFvgs = (smcResult.fvg || [])
      .filter((fvg) => {
        if (fvg.mitigated) return false;
        const mid = (fvg.top + fvg.bottom) / 2;
        return Math.abs(mid - currentPrice) / currentPrice <= 0.08;
      })
      .sort((a, b) => {
        const midA = (a.top + a.bottom) / 2;
        const midB = (b.top + b.bottom) / 2;
        return Math.abs(midA - currentPrice) - Math.abs(midB - currentPrice);
      })
      .slice(0, 4); // Keep top 4 nearest active FVGs

    activeFvgs.forEach((fvg, i) => {
      const mid = (fvg.top + fvg.bottom) / 2;
      const isBull = fvg.direction === "bull";
      smcTargets.push({
        price: mid,
        type: "fvg",
        label: `FVG (${fvg.direction.toUpperCase()})`,
      });
      const fvgSec = fvg.time ? Math.floor(new Date(fvg.time).getTime() / 1000) : undefined;
      smcBoxes.push({
        id: `fvg-${i}`,
        top: fvg.top,
        bottom: fvg.bottom,
        startBarIndex: fvg.index,
        startTime: fvgSec,
        type: "fvg",
        label: `FVG (${fvg.direction.toUpperCase()})`,
        color: isBull ? "rgba(245, 158, 11, 0.16)" : "rgba(244, 63, 94, 0.16)",
        borderColor: isBull ? "rgba(245, 158, 11, 0.7)" : "rgba(244, 63, 94, 0.7)",
      });
    });

    // Filter active (unswept) Liquidity Pools near current price (within 8%)
    const activeLiq = (smcResult.liquidity || [])
      .filter((liq) => {
        if (liq.swept) return false;
        return Math.abs(liq.level - currentPrice) / currentPrice <= 0.08;
      })
      .sort((a, b) => Math.abs(a.level - currentPrice) - Math.abs(b.level - currentPrice))
      .slice(0, 4); // Keep top 4 nearest Liquidity pools

    activeLiq.forEach((liq, i) => {
      const isBuy = liq.side === "buy_side";
      const margin = liq.level * 0.0008;
      const liqSec = liq.time ? Math.floor(new Date(liq.time).getTime() / 1000) : undefined;
      const endSec = liq.endTime ? Math.floor(new Date(liq.endTime).getTime() / 1000) : undefined;
      smcTargets.push({
        price: liq.level,
        type: "liquidity",
        label: `Liquidity (${liq.side.replace("_", " ").toUpperCase()})`,
      });
      smcBoxes.push({
        id: `liq-${i}`,
        top: liq.level + margin,
        bottom: liq.level - margin,
        startBarIndex: liq.startIndex,
        endBarIndex: liq.endIndex,
        startTime: liqSec,
        endTime: endSec,
        type: "liquidity",
        label: `Liquidity (${liq.side.replace("_", " ").toUpperCase()})`,
        color: isBuy ? "rgba(59, 130, 246, 0.18)" : "rgba(168, 85, 247, 0.18)",
        borderColor: isBuy ? "rgba(59, 130, 246, 0.75)" : "rgba(168, 85, 247, 0.75)",
      });
    });
  }

  // 3. Monte Carlo Simulation Engine
  const lastFcPt = arResult.forecast[arResult.forecast.length - 1];
  const mcTargets: Array<{ price: number; label: string }> = [
    ...(lastFcPt ? [{ price: lastFcPt.value, label: "Forecast Target" }] : []),
    ...smcTargets.map((t) => ({ price: t.price, label: t.label })),
  ];

  const monteCarloResult = computeMonteCarlo(closes, {
    forecastBars: options?.forecastBars ?? 50,
    numSimulations: 1000,
    targets: mcTargets,
  });

  // 4. Confluence Score (0 - 100)
  let score = 0;

  // AR Fit R² component (up to 25 pts)
  score += Math.min(Math.round(arResult.r2 * 25), 25);

  // Kalman Trend Direction component (up to 20 pts)
  if (
    (arResult.direction === "up" && kalmanResult.direction === "up") ||
    (arResult.direction === "down" && kalmanResult.direction === "down")
  ) {
    score += 20;
  } else if (kalmanResult.direction !== "flat") {
    score += 10;
  }

  // SMC Order Flow component (up to 20 pts)
  if (smcResult && smcResult.structure.length > 0) {
    const lastEvent = smcResult.structure[smcResult.structure.length - 1]!;
    const isBull = lastEvent.direction === "bull";
    if (
      (isBull && arResult.direction === "up") ||
      (!isBull && arResult.direction === "down")
    ) {
      score += 20;
    } else {
      score += 10;
    }
  } else {
    score += 12;
  }

  // DXY Correlation component (up to 15 pts)
  if (dxyCorr !== null) {
    if (dxyCorr < -0.7) {
      score += 15; // Strong inverse correlation
    } else if (dxyCorr < -0.4) {
      score += 10;
    } else {
      score += 5;
    }
  } else {
    score += 8;
  }

  // Monte Carlo & GARCH Volatility component (up to 20 pts)
  if (garchResult.regime === "normal") {
    score += 10;
  } else if (garchResult.regime === "low") {
    score += 8;
  } else {
    score += 5; // High volatility regime -> lower confidence stability
  }

  // Bonus for high Monte Carlo target hit probability
  const maxHitProb = monteCarloResult.targetHitProbabilities.reduce(
    (max, t) => Math.max(max, t.hitProbability),
    0,
  );
  score += Math.round(maxHitProb * 10);

  score = Math.min(Math.max(score, 0), 100);

  // Determine Confluence Bias & Convergence Analysis
  let confluenceBias: "bullish" | "bearish" | "neutral" = "neutral";
  if (score >= 65) {
    if (arResult.direction === "up" || kalmanResult.direction === "up") {
      confluenceBias = "bullish";
    } else if (arResult.direction === "down" || kalmanResult.direction === "down") {
      confluenceBias = "bearish";
    }
  }

  // Unified Convergence Index (UCI) & Triple Convergence Validation
  let bullCount = 0;
  let bearCount = 0;

  if (arResult.direction === "up") bullCount++;
  if (arResult.direction === "down") bearCount++;

  if (kalmanResult.direction === "up") bullCount++;
  if (kalmanResult.direction === "down") bearCount++;

  if (smcResult && smcResult.structure.length > 0) {
    const lastStructure = smcResult.structure[smcResult.structure.length - 1]!;
    if (lastStructure.direction === "bull") bullCount++;
    if (lastStructure.direction === "bear") bearCount++;
  }

  if (monteCarloResult.meanDrift > 0.0001) bullCount++;
  if (monteCarloResult.meanDrift < -0.0001) bearCount++;

  const maxAgreement = Math.max(bullCount, bearCount);
  const convergenceBias: "bullish" | "bearish" | "neutral" =
    bullCount >= 3 ? "bullish" : bearCount >= 3 ? "bearish" : confluenceBias;

  const isTripleConvergence = maxAgreement >= 3 && score >= 70;
  const uciScore = Math.min(
    Math.round(score * 0.6 + (maxAgreement / 4) * 40),
    100,
  );

  const convergenceStatus: ConvergenceStatus = {
    isTripleConvergence,
    agreementCount: maxAgreement,
    bias: convergenceBias,
    uciScore,
    summary: isTripleConvergence
      ? `Triple Convergence Confirmed (${convergenceBias.toUpperCase()}): ${maxAgreement}/4 quantitative & structural layers fully aligned with UCI ${uciScore}%.`
      : `Mixed Convergence (${convergenceBias.toUpperCase()}): ${maxAgreement}/4 layers aligned (UCI ${uciScore}%).`,
  };

  // Map Kalman points for chart overlay
  const kalmanPoints: ForecastPoint[] = kalmanResult.points.map((p) => ({
    index: closes.length - kalmanResult.points.length + p.index,
    value: p.price,
  }));

  return {
    arResult,
    kalmanResult,
    garchResult,
    monteCarloResult,
    confluenceScore: score,
    confluenceBias,
    convergenceStatus,
    dxyCorrelation: dxyCorr,
    smcTargets,
    smcBoxes,
    kalmanPoints,
  };
}

