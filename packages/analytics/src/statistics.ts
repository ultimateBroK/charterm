export interface LosingStreakRow {
  winRatePct: number;
  streak5Pct: number;
  streak8Pct: number;
  streak10Pct: number;
  streak12Pct: number;
}

export interface WilsonConfidenceInterval {
  lowerPct: number;
  upperPct: number;
  halfWidthPct: number;
}

function round1(value: number): number {
  return Number.isFinite(value) ? Number(value.toFixed(1)) : 0;
}

/**
 * Exact Markov-chain DP probability (%) of observing at least one losing streak
 * of length >= `minStreak` in `totalTrades` independent trials at `winRatePct`.
 */
export function computeLosingStreakProbability(
  winRatePct: number,
  minStreak: number,
  totalTrades = 100,
): number {
  if (minStreak <= 0) return 100;
  if (totalTrades < minStreak) return 0;
  const p = Math.min(1, Math.max(0, winRatePct / 100));
  const q = 1 - p;
  if (q <= 0) return 0;
  if (p <= 0) return 100;

  let dp = new Float64Array(minStreak);
  dp[0] = 1;
  for (let t = 0; t < totalTrades; t++) {
    const next = new Float64Array(minStreak);
    let alive = 0;
    for (let k = 0; k < minStreak; k++) {
      alive += dp[k]!;
    }
    next[0] = alive * p;
    for (let k = 1; k < minStreak; k++) {
      next[k] = dp[k - 1]! * q;
    }
    dp = next;
  }

  let noStreakProb = 0;
  for (let k = 0; k < minStreak; k++) {
    noStreakProb += dp[k]!;
  }
  const hitProb = Math.min(1, Math.max(0, 1 - noStreakProb));
  return round1(hitProb * 100);
}

export function computeLosingStreakRow(winRatePct: number, totalTrades = 100): LosingStreakRow {
  const cleanWr = round1(Math.min(100, Math.max(0, winRatePct)));
  return {
    winRatePct: cleanWr,
    streak5Pct: computeLosingStreakProbability(cleanWr, 5, totalTrades),
    streak8Pct: computeLosingStreakProbability(cleanWr, 8, totalTrades),
    streak10Pct: computeLosingStreakProbability(cleanWr, 10, totalTrades),
    streak12Pct: computeLosingStreakProbability(cleanWr, 12, totalTrades),
  };
}

/**
 * 95% Wilson score confidence interval for binomial win rate.
 * Far more accurate than Wald +/- z*SE for small-to-moderate N (e.g. 20–100 trades).
 */
export function computeWilsonInterval(
  wins: number,
  total: number,
  z = 1.96,
): WilsonConfidenceInterval {
  if (total <= 0) {
    return { lowerPct: 0, upperPct: 0, halfWidthPct: 0 };
  }
  const p = Math.min(1, Math.max(0, wins / total));
  const z2 = z * z;
  const denom = 1 + z2 / total;
  const center = (p + z2 / (2 * total)) / denom;
  const margin = (z * Math.sqrt((p * (1 - p) + z2 / (4 * total)) / total)) / denom;
  const lowerPct = round1(Math.max(0, center - margin) * 100);
  const upperPct = round1(Math.min(1, center + margin) * 100);
  const halfWidthPct = round1((upperPct - lowerPct) / 2);
  return { lowerPct, upperPct, halfWidthPct };
}
