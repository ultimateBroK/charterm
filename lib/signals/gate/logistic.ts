import type { GateBar } from "./features";

export type GateModel = {
  version: string;
  createdAt: string;
  features: string[];
  mean: number[];
  std: number[];
  coef: number[];
  intercept: number;
  /** Probability below which the gate blocks an executable signal. */
  threshold: number;
  /** Honest provenance so nobody mistakes a toy fit for an edge. */
  trained: {
    rows: number;
    symbol: string;
    timeframe: string;
    from: string;
    to: string;
    horizonBars: number;
    atrMultiple: number;
    trainAccuracy?: number;
    testAccuracy?: number;
    testAuc?: number;
    baseRate?: number;
  };
};

export function sigmoid(z: number): number {
  if (z >= 0) return 1 / (1 + Math.exp(-z));
  const e = Math.exp(z);
  return e / (1 + e);
}

/** Standardise with the model's stored moments, then apply the linear head. */
export function scoreGate(model: GateModel, x: number[]): number {
  if (x.length !== model.coef.length) {
    throw new Error(`gate: expected ${model.coef.length} features, got ${x.length}`);
  }
  let z = model.intercept;
  for (let i = 0; i < x.length; i++) {
    const sd = model.std[i] || 1;
    z += model.coef[i] * ((x[i] - model.mean[i]) / sd);
  }
  return sigmoid(z);
}

export type GateDecision = {
  modelVersion: string;
  probability: number;
  threshold: number;
  allowed: boolean;
  /** Shadow gates never change execution; they only report. */
  shadow: boolean;
};

export function decideGate(
  model: GateModel,
  x: number[],
  opts: { shadow?: boolean } = {},
): GateDecision {
  const p = scoreGate(model, x);
  const allowed = p >= model.threshold;
  return {
    modelVersion: model.version,
    probability: Number(p.toFixed(4)),
    threshold: model.threshold,
    allowed,
    shadow: opts.shadow ?? true,
  };
}

export function isGateModel(value: unknown): value is GateModel {
  const m = value as Partial<GateModel> | null;
  return (
    !!m &&
    typeof m.version === "string" &&
    Array.isArray(m.features) &&
    Array.isArray(m.mean) &&
    Array.isArray(m.std) &&
    Array.isArray(m.coef) &&
    typeof m.intercept === "number" &&
    typeof m.threshold === "number" &&
    m.mean.length === m.coef.length &&
    m.std.length === m.coef.length &&
    m.features.length === m.coef.length
  );
}

export type FitOptions = {
  epochs?: number;
  learningRate?: number;
  l2?: number;
};

/** Plain batch-gradient logistic regression — no deps, deterministic. */
export function fitLogistic(
  X: number[][],
  y: number[],
  opts: FitOptions = {},
): { mean: number[]; std: number[]; coef: number[]; intercept: number } {
  const rows = X.length;
  const dim = X[0]?.length ?? 0;
  const epochs = opts.epochs ?? 400;
  const lr = opts.learningRate ?? 0.1;
  const l2 = opts.l2 ?? 1e-3;

  const mean = new Array<number>(dim).fill(0);
  const std = new Array<number>(dim).fill(1);
  for (let j = 0; j < dim; j++) {
    let sum = 0;
    for (let i = 0; i < rows; i++) sum += X[i][j];
    mean[j] = sum / rows;
    let varSum = 0;
    for (let i = 0; i < rows; i++) varSum += (X[i][j] - mean[j]) ** 2;
    const sd = Math.sqrt(varSum / rows);
    std[j] = sd > 1e-9 ? sd : 1;
  }

  const Z = X.map((row) => row.map((v, j) => (v - mean[j]) / std[j]));
  const coef = new Array<number>(dim).fill(0);
  let intercept = 0;

  for (let epoch = 0; epoch < epochs; epoch++) {
    const grad = new Array<number>(dim).fill(0);
    let gradB = 0;
    for (let i = 0; i < rows; i++) {
      let z = intercept;
      for (let j = 0; j < dim; j++) z += coef[j] * Z[i][j];
      const err = sigmoid(z) - y[i];
      for (let j = 0; j < dim; j++) grad[j] += err * Z[i][j];
      gradB += err;
    }
    for (let j = 0; j < dim; j++) {
      coef[j] -= lr * (grad[j] / rows + l2 * coef[j]);
    }
    intercept -= lr * (gradB / rows);
  }

  return { mean, std, coef, intercept };
}

/** Rank-based AUC (ties count half). */
export function auc(scores: number[], labels: number[]): number {
  const idx = scores.map((s, i) => ({ s, y: labels[i] })).sort((a, b) => a.s - b.s);
  const nPos = labels.filter((v) => v === 1).length;
  const nNeg = labels.length - nPos;
  if (!nPos || !nNeg) return 0.5;
  let rankSum = 0;
  let i = 0;
  while (i < idx.length) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1].s === idx[i].s) j++;
    const avgRank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) if (idx[k].y === 1) rankSum += avgRank;
    i = j + 1;
  }
  return (rankSum - (nPos * (nPos + 1)) / 2) / (nPos * nNeg);
}

/**
 * Direction-conditioned triple-barrier samples from a bar series.
 * Symmetric barriers at ±atrMultiple x ATR(h), horizon bars; timeouts skipped.
 */
export function buildGateSamples(
  bars: GateBar[],
  frame: number[][],
  opts: { horizon?: number; atrMultiple?: number; from?: number; stride?: number } = {},
): { X: number[][]; y: number[]; times: number[] } {
  const horizon = opts.horizon ?? 20;
  const mult = opts.atrMultiple ?? 2;
  const stride = opts.stride ?? 1;
  const X: number[][] = [];
  const y: number[] = [];
  const times: number[] = [];

  for (let i = opts.from ?? 60; i < bars.length - horizon; i += stride) {
    const row = frame[i];
    if (!row || !row.every((v) => Number.isFinite(v))) continue;
    const atrAbs = row[0] * bars[i].close;
    if (!(atrAbs > 0)) continue;
    const entry = bars[i].close;
    const tp = entry + atrAbs * mult;
    const sl = entry - atrAbs * mult;

    let first: "up" | "down" | "ambiguous" | "timeout" = "timeout";
    for (let j = i + 1; j <= i + horizon; j++) {
      const upHit = bars[j].high >= tp;
      const downHit = bars[j].low <= sl;
      if (upHit && downHit) {
        first = "ambiguous";
        break;
      }
      if (upHit) {
        first = "up";
        break;
      }
      if (downHit) {
        first = "down";
        break;
      }
    }
    if (first === "timeout" || first === "ambiguous") continue;

    const longWin = first === "up" ? 1 : 0;
    X.push([1, 0, 0, ...row]);
    y.push(longWin);
    times.push(bars[i].timestamp);
    const shortRow: number[] = [
      row[0]!, // atr_pct
      100 - row[1]!, // rsi14 mirrored around 50
      -row[2]!, // -ema_dist_pct
      -row[3]!, // -ret_1
      -row[4]!, // -ret_4
      -row[5]!, // -ret_24
      row[6]!, // vol_z
      row[7]!, // range_pct
    ];
    X.push([-1, 0, 0, ...shortRow]);
    y.push(longWin === 1 ? 0 : 1);
    times.push(bars[i].timestamp);
  }

  return { X, y, times };
}
