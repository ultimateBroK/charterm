/**
 * Monte Carlo Simulation Engine using Geometric Brownian Motion (GBM).
 *
 * Simulates thousands of price trajectories over the forecast horizon to generate:
 * 1. Quantile Probability Cones (10%, 50% Median, 90%).
 * 2. Target Hit Probabilities (% chance of hitting SMC Fair Value Gaps or Liquidity Sweep targets).
 */

export type MonteCarloPoint = {
  index: number;
  q10: number;
  q50: number;
  q90: number;
};

export type TargetHitProbability = {
  price: number;
  label: string;
  hitProbability: number; // 0 to 1
};

export type MonteCarloResult = {
  points: MonteCarloPoint[];
  targetHitProbabilities: TargetHitProbability[];
  meanDrift: number;
  dailyVolatility: number;
  simulationsRun: number;
};

export type MonteCarloOptions = {
  forecastBars?: number;
  numSimulations?: number;
  fitWindow?: number;
  targets?: Array<{ price: number; label: string }>;
};

/**
 * Box-Muller transform to generate standard normal random variables N(0, 1).
 */
function randomStandardNormal(): number {
  let u1 = Math.random();
  let u2 = Math.random();
  while (u1 === 0) u1 = Math.random(); // avoid log(0)
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

/**
 * Run Monte Carlo Geometric Brownian Motion Simulation over price series.
 */
export function computeMonteCarlo(
  closes: number[],
  options?: MonteCarloOptions,
): MonteCarloResult {
  if (!Array.isArray(closes) || closes.length < 3) {
    return {
      points: [],
      targetHitProbabilities: [],
      meanDrift: 0,
      dailyVolatility: 0,
      simulationsRun: 0,
    };
  }

  const forecastBars = options?.forecastBars ?? 50;
  const numSimulations = options?.numSimulations ?? 1000;
  const fitWindow = Math.min(options?.fitWindow ?? 100, closes.length - 1);
  const targets = options?.targets ?? [];

  const startIdx = closes.length - fitWindow - 1;
  const windowCloses = closes.slice(startIdx);

  // 1. Calculate Log-Returns r_i = ln(S_i / S_{i-1})
  const returns: number[] = new Array(windowCloses.length - 1);
  let sumReturns = 0;

  for (let i = 1; i < windowCloses.length; i++) {
    const r =
      windowCloses[i]! > 0 && windowCloses[i - 1]! > 0
        ? Math.log(windowCloses[i]! / windowCloses[i - 1]!)
        : 0;
    returns[i - 1] = r;
    sumReturns += r;
  }

  const n = returns.length;
  const meanDrift = sumReturns / n;

  let sumSqErr = 0;
  for (let i = 0; i < n; i++) {
    const diff = returns[i]! - meanDrift;
    sumSqErr += diff * diff;
  }
  const variance = n > 1 ? sumSqErr / (n - 1) : 0;
  const dailyVolatility = Math.sqrt(variance);

  const lastPrice = closes[closes.length - 1]!;
  const adjustedDrift = meanDrift - 0.5 * variance;

  // 2. Perform N simulations over forecast horizon with Merton Jump Diffusion
  // Matrix: pathValues[simIdx][stepIdx]
  const simulations: Float64Array[] = new Array(numSimulations);
  const targetHits: number[] = new Array(targets.length).fill(0);

  // Jump Diffusion & Elastic Magnet parameters
  const jumpIntensity = 0.03; // ~3% chance of fat-tail jump per bar
  const jumpVolatility = dailyVolatility * 2.5;

  for (let sim = 0; sim < numSimulations; sim++) {
    const path = new Float64Array(forecastBars);
    let currentP = lastPrice;
    let hitFlags = new Array(targets.length).fill(false);

    for (let step = 0; step < forecastBars; step++) {
      const z = randomStandardNormal();

      // Merton Jump component for Fat-Tails
      let jumpComponent = 0;
      if (Math.random() < jumpIntensity) {
        jumpComponent = randomStandardNormal() * jumpVolatility;
      }

      // Elastic mean-reversion drift pull towards nearest target within 3%
      let magnetDrift = 0;
      if (targets.length > 0) {
        let nearestTarget = targets[0]!.price;
        let minDist = Math.abs(currentP - nearestTarget);
        for (let t = 1; t < targets.length; t++) {
          const d = Math.abs(currentP - targets[t]!.price);
          if (d < minDist) {
            minDist = d;
            nearestTarget = targets[t]!.price;
          }
        }
        if (minDist / currentP <= 0.03) {
          magnetDrift = (nearestTarget - currentP) / currentP * 0.05;
        }
      }

      currentP = currentP * Math.exp(adjustedDrift + magnetDrift + dailyVolatility * z + jumpComponent);
      path[step] = currentP;

      // Check SMC target hits along the path
      for (let t = 0; t < targets.length; t++) {
        if (!hitFlags[t]) {
          const targetPrice = targets[t]!.price;
          // Target hit if price crosses level in either direction
          if (
            (lastPrice <= targetPrice && currentP >= targetPrice) ||
            (lastPrice >= targetPrice && currentP <= targetPrice)
          ) {
            hitFlags[t] = true;
          }
        }
      }
    }

    simulations[sim] = path;
    for (let t = 0; t < targets.length; t++) {
      if (hitFlags[t]) targetHits[t]++;
    }
  }

  // 3. Extract quantiles at each forecast step
  const points: MonteCarloPoint[] = new Array(forecastBars);
  const stepPrices = new Float64Array(numSimulations);

  for (let step = 0; step < forecastBars; step++) {
    for (let sim = 0; sim < numSimulations; sim++) {
      stepPrices[sim] = simulations[sim]![step]!;
    }
    stepPrices.sort();

    const idx10 = Math.floor(numSimulations * 0.1);
    const idx50 = Math.floor(numSimulations * 0.5);
    const idx90 = Math.floor(numSimulations * 0.9);

    points[step] = {
      index: step,
      q10: stepPrices[idx10]!,
      q50: stepPrices[idx50]!,
      q90: stepPrices[idx90]!,
    };
  }

  // 4. Compute target hit probabilities
  const targetHitProbabilities: TargetHitProbability[] = targets.map((t, idx) => ({
    price: t.price,
    label: t.label,
    hitProbability: (targetHits[idx] ?? 0) / numSimulations,
  }));

  return {
    points,
    targetHitProbabilities,
    meanDrift,
    dailyVolatility,
    simulationsRun: numSimulations,
  };
}
