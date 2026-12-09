import type { OhlcBar } from "../analyze";
import {
  computeLocalAtr,
  detectAioSrZones,
  findSwingPoints,
} from "./support-resistance";

export type SrZoneFeatureInput = {
  reactionCount: number;
  isFlip: boolean;
  departureAtr: number;
  maxWickRatio: number;
  isMajorSwing: boolean;
  hasAioOrigin: boolean;
  hasConfluence: boolean;
  sliceThroughCount: number;
  chopped?: boolean;
};

export type SrTrainingSample = {
  features: [number, number, number, number, number, number];
  outcome: 0 | 1;
};

export type SrReactionMlModel = {
  mode: "walk_forward_ml" | "prior_calibrated";
  weights: [number, number, number, number, number, number];
  bias: number;
  samplesCount: number;
  baseRate: number;
};

export type SrReactionPrediction = {
  probability: number; // calibrated integer percentage 5..95
  rawProbability: number;
  modelProbability: number;
  mode: SrReactionMlModel["mode"];
  samplesCount: number;
  baseRatePct: number;
};

const PRIOR_WEIGHTS: readonly [number, number, number, number, number, number] = [
  1.05, // f0: log prior reactions
  0.75, // f1: S/R polarity flip
  0.75, // f2: prior departure impulse (ATR)
  0.45, // f3: rejection wick absorption
  0.95, // f4: structural prominence & HTF/Pivot/SMC confluence
  0.55, // f5: zone cleanliness (anti-chop)
];

const PRIOR_BIAS = -1.35;

function sigmoid(z: number): number {
  if (z >= 0) return 1 / (1 + Math.exp(-z));
  const ez = Math.exp(z);
  return ez / (1 + ez);
}

/**
 * Maps causal zone reaction evidence into normalized [0, 1]^6 features.
 */
export function buildSrFeatureVector(
  input: SrZoneFeatureInput,
): [number, number, number, number, number, number] {
  const f0 = Math.min(1, Math.log1p(Math.max(0, input.reactionCount)) / Math.log(5));
  const f1 = input.isFlip ? 1 : 0;
  const f2 = Math.min(1, Math.max(0, input.departureAtr) / 3.5);
  const f3 = Math.min(1, Math.max(0, input.maxWickRatio) / 0.65);
  const f4 = Math.min(
    1,
    (input.isMajorSwing ? 0.55 : 0) +
      (input.hasAioOrigin ? 0.2 : 0) +
      (input.hasConfluence ? 0.45 : 0),
  );
  const f5 = Math.max(0, 1 - Math.max(0, input.sliceThroughCount) / 3);
  return [f0, f1, f2, f3, f4, f5];
}

function hasExternalConfluence(
  lo: number,
  hi: number,
  atr: number,
  confluenceLevels?: number[],
  confluenceBands?: Array<{ bottom: number; top: number }>,
): boolean {
  const tol = atr * 0.35;
  const qLo = lo - tol;
  const qHi = hi + tol;
  if (confluenceLevels) {
    for (const lv of confluenceLevels) {
      if (Number.isFinite(lv) && lv >= qLo && lv <= qHi) return true;
    }
  }
  if (confluenceBands) {
    for (const band of confluenceBands) {
      const bLo = Math.min(band.bottom, band.top);
      const bHi = Math.max(band.bottom, band.top);
      if (bLo <= qHi && bHi >= qLo) return true;
    }
  }
  return false;
}

/**
 * Generates strictly causal (zero-lookahead) walk-forward zone visit samples from historical bars.
 */
export function extractWalkForwardSrSamples(
  bars: OhlcBar[],
  options?: {
    atrRef?: number;
    swingLength?: number;
    confluenceLevels?: number[];
    confluenceBands?: Array<{ bottom: number; top: number }>;
  },
): SrTrainingSample[] {
  const windowBars = bars.length > 420 ? bars.slice(-420) : bars;
  const n = windowBars.length;
  const horizon = 12;
  if (n < 28) return [];

  const localAtr = computeLocalAtr(windowBars);
  const lastClose = windowBars[n - 1]?.close || 1;
  const atr =
    typeof options?.atrRef === "number" &&
    Number.isFinite(options.atrRef) &&
    options.atrRef > 0
      ? options.atrRef
      : localAtr > 0
        ? localAtr
        : lastClose * 0.002;
  if (!(atr > 0)) return [];

  const swingLen = options?.swingLength ?? Math.max(4, Math.min(8, Math.floor(n / 35)));
  const swings = findSwingPoints(windowBars, swingLen);
  const majorSwings =
    n >= swingLen * 3 + 2 ? findSwingPoints(windowBars, Math.round(swingLen * 1.5)) : [];
  const majorSet = new Set(majorSwings.map((s) => `${s.type}:${s.index}`));
  const aioZones = detectAioSrZones(windowBars);

  type CandidateBand = {
    kind: "support" | "resistance";
    lo: number;
    hi: number;
    originIdx: number;
    isMajor: boolean;
    hasAio: boolean;
  };

  const candidates: CandidateBand[] = [];
  const maxBand = atr * 0.8;
  const minBand = atr * 0.2;

  for (const s of swings) {
    if (s.index >= n - horizon - 2) continue;
    const b = windowBars[s.index]!;
    const isMajor = majorSet.has(`${s.type}:${s.index}`);
    if (s.type === "high") {
      const hi = b.high;
      const lo = Math.min(hi - minBand, Math.max(Math.max(b.open, b.close), hi - maxBand));
      candidates.push({ kind: "resistance", lo, hi, originIdx: s.index, isMajor, hasAio: false });
    } else {
      const lo = b.low;
      const hi = Math.max(lo + minBand, Math.min(Math.min(b.open, b.close), lo + maxBand));
      candidates.push({ kind: "support", lo, hi, originIdx: s.index, isMajor, hasAio: false });
    }
  }

  for (const z of aioZones) {
    if (z.index >= n - horizon - 2) continue;
    const rawLo = Math.min(z.zoneLow, z.zoneHigh);
    const rawHi = Math.max(z.zoneLow, z.zoneHigh);
    const span = rawHi - rawLo;
    const lo =
      span > maxBand && z.kind === "resistance"
        ? rawHi - maxBand
        : span < minBand
          ? (rawLo + rawHi) / 2 - minBand / 2
          : rawLo;
    const hi =
      span > maxBand && z.kind === "support"
        ? rawLo + maxBand
        : span < minBand
          ? (rawLo + rawHi) / 2 + minBand / 2
          : rawHi;
    candidates.push({ kind: z.kind, lo, hi, originIdx: z.index, isMajor: false, hasAio: true });
  }

  // Deduplicate candidate bands so identical zones aren't over-sampled
  const uniqueBands: CandidateBand[] = [];
  const dupTol = atr * 0.55;
  for (const c of candidates) {
    const existing = uniqueBands.find(
      (u) =>
        u.kind === c.kind &&
        Math.abs((u.lo + u.hi) / 2 - (c.lo + c.hi) / 2) <= dupTol,
    );
    if (existing) {
      existing.isMajor = existing.isMajor || c.isMajor;
      existing.hasAio = existing.hasAio || c.hasAio;
      existing.originIdx = Math.min(existing.originIdx, c.originIdx);
    } else {
      uniqueBands.push(c);
    }
  }

  const touchTol = atr * 0.16;
  const breakPad = atr * 0.2;
  const cooldown = 5;
  const samples: SrTrainingSample[] = [];

  for (const band of uniqueBands) {
    const conf = hasExternalConfluence(
      band.lo,
      band.hi,
      atr,
      options?.confluenceLevels,
      options?.confluenceBands,
    );

    let priorReactions = 1; // origin formation itself
    let priorOpposite = 0;
    let priorMaxDep = 0;
    let priorMaxWick = 0;
    let priorSlices = 0;
    let lastVisit = band.originIdx;

    // Seed origin departure from bars immediately after originIdx (strictly prior to future visits)
    const originBar = windowBars[band.originIdx];
    if (originBar) {
      const oRange = originBar.high - originBar.low;
      if (oRange > 0) {
        const wick =
          band.kind === "resistance"
            ? originBar.high - Math.max(originBar.open, originBar.close)
            : Math.min(originBar.open, originBar.close) - originBar.low;
        priorMaxWick = Math.max(0, wick / oRange);
      }
    }

    for (let t = band.originIdx + 2; t < n - horizon; t++) {
      const b = windowBars[t]!;
      const prevClose = windowBars[t - 1]!.close;

      // Strictly causal slice check on bar t-1 -> t happens AFTER feature extraction if t visits
      const visits = b.high >= band.lo - touchTol && b.low <= band.hi + touchTol;
      if (visits && t - lastVisit >= cooldown) {
        lastVisit = t;
        const features = buildSrFeatureVector({
          reactionCount: priorReactions,
          isFlip: priorOpposite >= 1 && priorReactions >= 1,
          departureAtr: priorMaxDep,
          maxWickRatio: priorMaxWick,
          isMajorSwing: band.isMajor,
          hasAioOrigin: band.hasAio,
          hasConfluence: conf,
          sliceThroughCount: priorSlices,
        });

        // Forward outcome strictly in [t, t + horizon]
        const barRange = b.high - b.low;
        const wick =
          band.kind === "resistance"
            ? b.high - Math.max(b.open, b.close)
            : Math.min(b.open, b.close) - b.low;
        const wickRatio = barRange > 0 ? wick / barRange : 0;
        const heldAtVisit =
          band.kind === "resistance"
            ? b.close <= band.hi + breakPad
            : b.close >= band.lo - breakPad;
        const strongVisitWick =
          heldAtVisit && wickRatio >= 0.35 && wick >= atr * 0.25;

        let maxForwardMove = 0;
        let brokeEarly = !heldAtVisit;
        if (heldAtVisit) {
          const anchor =
            band.kind === "resistance"
              ? Math.min(b.high, band.hi)
              : Math.max(b.low, band.lo);
          for (let k = t + 1; k <= t + horizon; k++) {
            const fk = windowBars[k]!;
            if (band.kind === "resistance" && fk.close > band.hi + breakPad) {
              if (k <= t + 2 && maxForwardMove < 0.75) brokeEarly = true;
              break;
            }
            if (band.kind === "support" && fk.close < band.lo - breakPad) {
              if (k <= t + 2 && maxForwardMove < 0.75) brokeEarly = true;
              break;
            }
            const move =
              band.kind === "resistance"
                ? (anchor - fk.low) / atr
                : (fk.high - anchor) / atr;
            if (move > maxForwardMove) maxForwardMove = move;
          }
        }

        const outcome: 0 | 1 =
          !brokeEarly && (maxForwardMove >= 0.9 || strongVisitWick) ? 1 : 0;
        samples.push({ features, outcome });

        // Update causal running stats for subsequent visits (> t)
        if (outcome === 1) {
          priorReactions += 1;
          if (maxForwardMove > priorMaxDep) priorMaxDep = maxForwardMove;
          if (wickRatio > priorMaxWick) priorMaxWick = wickRatio;
        }
      }

      // Update slice/opposite state causally for future bars > t
      const crossedUp =
        (prevClose < band.lo - breakPad || b.open < band.lo - breakPad * 0.5) &&
        b.close > band.hi + breakPad;
      const crossedDown =
        (prevClose > band.hi + breakPad || b.open > band.hi + breakPad * 0.5) &&
        b.close < band.lo - breakPad;
      if (crossedUp || crossedDown) {
        priorSlices += 1;
      }

      if (band.kind === "resistance" && b.low <= band.hi + touchTol && b.close >= band.lo - breakPad) {
        if (b.close > b.open) priorOpposite += 1;
      } else if (band.kind === "support" && b.high >= band.lo - touchTol && b.close <= band.hi + breakPad) {
        if (b.close < b.open) priorOpposite += 1;
      }
    }
  }

  return samples;
}

/**
 * Fits an L2-regularized monotonic MAP Logistic Regression model on walk-forward samples,
 * shrinking smoothly toward domain priors when sample counts are modest.
 */
export function fitSrReactionModel(
  bars: OhlcBar[],
  options?: {
    atrRef?: number;
    swingLength?: number;
    confluenceLevels?: number[];
    confluenceBands?: Array<{ bottom: number; top: number }>;
  },
): SrReactionMlModel {
  const samples = extractWalkForwardSrSamples(bars, options);
  const m = samples.length;
  const posCount = samples.reduce((acc, s) => acc + s.outcome, 0);
  const baseRate = m > 0 ? posCount / m : 0.52;

  if (m < 8 || posCount < 2 || m - posCount < 2) {
    return {
      mode: "prior_calibrated",
      weights: [...PRIOR_WEIGHTS] as [number, number, number, number, number, number],
      bias: PRIOR_BIAS,
      samplesCount: m,
      baseRate,
    };
  }

  const w: [number, number, number, number, number, number] = [...PRIOR_WEIGHTS];
  let b = PRIOR_BIAS;
  const lambdaW = 8 / (m + 8);
  const lambdaB = 4 / (m + 8);
  const lr = 0.35;
  const epochs = 45;

  for (let epoch = 0; epoch < epochs; epoch++) {
    const gradW = [0, 0, 0, 0, 0, 0];
    let gradB = 0;

    for (let i = 0; i < m; i++) {
      const s = samples[i]!;
      const f = s.features;
      const z =
        w[0] * f[0] +
        w[1] * f[1] +
        w[2] * f[2] +
        w[3] * f[3] +
        w[4] * f[4] +
        w[5] * f[5] +
        b;
      const pred = sigmoid(z);
      const err = pred - s.outcome;
      gradB += err;
      for (let j = 0; j < 6; j++) {
        gradW[j]! += err * f[j]!;
      }
    }

    b -= lr * (gradB / m + lambdaB * (b - PRIOR_BIAS));
    for (let j = 0; j < 6; j++) {
      const next = w[j]! - lr * (gradW[j]! / m + lambdaW * (w[j]! - PRIOR_WEIGHTS[j]!));
      // Projected monotonic constraint: positive evidence never takes an inverted sign
      w[j] = Math.max(0.05, Math.min(2.6, next));
    }
  }

  return {
    mode: "walk_forward_ml",
    weights: w,
    bias: b,
    samplesCount: m,
    baseRate,
  };
}

/**
 * Predicts calibrated empirical reaction probability (%) for an S/R zone by combining
 * the walk-forward Logistic Regression prior with Beta-Binomial zone outcome shrinkage.
 */
export function predictSrZoneProbability(
  model: SrReactionMlModel | null | undefined,
  input: SrZoneFeatureInput,
): SrReactionPrediction {
  const activeModel: SrReactionMlModel = model ?? {
    mode: "prior_calibrated",
    weights: [...PRIOR_WEIGHTS] as [number, number, number, number, number, number],
    bias: PRIOR_BIAS,
    samplesCount: 0,
    baseRate: 0.52,
  };

  const f = buildSrFeatureVector(input);
  const z =
    activeModel.weights[0] * f[0] +
    activeModel.weights[1] * f[1] +
    activeModel.weights[2] * f[2] +
    activeModel.weights[3] * f[3] +
    activeModel.weights[4] * f[4] +
    activeModel.weights[5] * f[5] +
    activeModel.bias;
  const pModel = sigmoid(z);

  const effectiveSuccess = Math.max(0, input.reactionCount);
  const effectiveFail = Math.max(
    0,
    input.sliceThroughCount - (input.isFlip ? 1 : 0),
  );
  const priorStrength = 4.5;
  let posterior =
    (priorStrength * pModel + effectiveSuccess) /
    (priorStrength + effectiveSuccess + effectiveFail);

  if (input.chopped) {
    posterior *= 0.55;
  }

  const rawPct = Math.max(5, Math.min(95, posterior * 100));
  return {
    probability: Math.round(rawPct),
    rawProbability: Number(rawPct.toFixed(1)),
    modelProbability: Math.round(pModel * 100),
    mode: activeModel.mode,
    samplesCount: activeModel.samplesCount,
    baseRatePct: Math.round(activeModel.baseRate * 100),
  };
}
