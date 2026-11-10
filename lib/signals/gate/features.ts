/**
 * Causal feature extraction for the signal model gate.
 *
 * Every helper here only reads BACKWARDS (index <= i), so a frame value at bar i
 * can never see bar i+1. The trainer relies on that invariant; the test asserts it.
 */

export type GateBar = {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
};

/** Per-bar (signal-independent) features, in fixed order. */
export const GATE_BAR_FEATURES = [
  "atr_pct",
  "rsi14",
  "ema_dist_pct",
  "ret_1",
  "ret_4",
  "ret_24",
  "vol_z",
  "range_pct",
] as const;

export type GateBarFeatureName = (typeof GATE_BAR_FEATURES)[number];

/** Full model input = per-bar features + signal context (dir / rr / score). */
export const GATE_FEATURES = ["dir", "rr", "score01", ...GATE_BAR_FEATURES] as const;
export type GateFeatureName = (typeof GATE_FEATURES)[number];

export type GateSignalContext = {
  stance: "buy" | "sell" | "wait";
  rrRatio?: number;
  score?: number;
  maxScore?: number;
};

const WARMUP = 50;

function ema(values: number[], period: number): number[] {
  const k = 2 / (period + 1);
  const out = new Array<number>(values.length).fill(Number.NaN);
  let prev = Number.NaN;
  for (let i = 0; i < values.length; i++) {
    if (i + 1 < period) continue;
    if (!Number.isFinite(prev)) {
      let sum = 0;
      for (let j = i + 1 - period; j <= i; j++) sum += values[j];
      prev = sum / period;
    } else {
      prev = values[i] * k + prev * (1 - k);
    }
    out[i] = prev;
  }
  return out;
}

function wilderAtr(bars: GateBar[], period = 14): number[] {
  const out = new Array<number>(bars.length).fill(Number.NaN);
  let prev = Number.NaN;
  for (let i = 1; i < bars.length; i++) {
    const prevClose = bars[i - 1].close;
    const tr = Math.max(
      bars[i].high - bars[i].low,
      Math.abs(bars[i].high - prevClose),
      Math.abs(bars[i].low - prevClose),
    );
    prev = Number.isFinite(prev) ? (prev * (period - 1) + tr) / period : tr;
    out[i] = prev;
  }
  return out;
}

function wilderRsi(bars: GateBar[], period = 14): number[] {
  const out = new Array<number>(bars.length).fill(Number.NaN);
  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i < bars.length; i++) {
    const diff = bars[i].close - bars[i - 1].close;
    const gain = Math.max(diff, 0);
    const loss = Math.max(-diff, 0);
    if (i <= period) {
      avgGain += gain / period;
      avgLoss += loss / period;
      if (i < period) continue;
    } else {
      avgGain = (avgGain * (period - 1) + gain) / period;
      avgLoss = (avgLoss * (period - 1) + loss) / period;
    }
    const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
    out[i] = 100 - 100 / (1 + rs);
  }
  return out;
}

/**
 * Causal per-bar feature frame. Row i only depends on bars[0..i].
 * Rows before warmup are NaN — callers must skip them.
 */
export function computeBarFeatureFrame(bars: GateBar[]): number[][] {
  const n = bars.length;
  const closes = bars.map((b) => b.close);
  const atr = wilderAtr(bars);
  const rsi = wilderRsi(bars);
  const ema20 = ema(closes, 20);
  const vol20 = ema(
    bars.map((b) => b.volume ?? 0),
    20,
  );
  const frame: number[][] = new Array(n);

  for (let i = 0; i < n; i++) {
    const c = closes[i];
    const ret = (k: number) => (i - k < 0 ? Number.NaN : ((c - closes[i - k]) / closes[i - k]) * 100);
    const win = bars.slice(Math.max(0, i - 19), i + 1).map((b) => b.volume ?? 0);
    const mean = win.reduce((a, b) => a + b, 0) / win.length;
    const variance = win.reduce((a, b) => a + (b - mean) ** 2, 0) / win.length;
    const sd = Math.sqrt(variance);
    const volZ = sd > 0 ? ((bars[i].volume ?? 0) - mean) / sd : 0;

    frame[i] = [
      atr[i] / c, // atr_pct (fraction, not %)
      rsi[i],
      ema20[i] ? (c - ema20[i]) / ema20[i] : Number.NaN, // ema_dist_pct
      ret(1),
      ret(4),
      ret(24),
      Number.isFinite(vol20[i]) ? volZ : Number.NaN,
      (bars[i].high - bars[i].low) / c, // range_pct
    ];
  }
  return frame;
}

/** True when a frame row is usable. */
export function isUsableFrameRow(row: number[] | undefined): boolean {
  return !!row && row.every((v) => Number.isFinite(v));
}

/** Minimum bars required before a frame row is usable. */
export function gateWarmupBars(): number {
  return WARMUP;
}

/**
 * Build the model input for a signal: [dir, rr, score01, ...barFeatures].
 * `dir` encodes trade side so one model covers both (buy=+1, sell=-1, wait=0).
 */
export function gateVectorFromRow(row: number[], ctx: GateSignalContext): number[] {
  const dir = ctx.stance === "buy" ? 1 : ctx.stance === "sell" ? -1 : 0;
  const rr = Number.isFinite(ctx.rrRatio ?? Number.NaN) ? Math.min(Math.max(ctx.rrRatio as number, 0), 10) : 0;
  const maxScore = ctx.maxScore && ctx.maxScore > 0 ? ctx.maxScore : 9;
  const score01 = Number.isFinite(ctx.score ?? Number.NaN) ? Math.min(Math.max((ctx.score as number) / maxScore, 0), 1) : 0;
  return [dir, rr, score01, ...row];
}

/** Convenience: features for the most recent closed bar. */
export function extractGateFeatures(
  bars: GateBar[],
  ctx: GateSignalContext,
): number[] | null {
  if (bars.length < WARMUP + 5) return null;
  const frame = computeBarFeatureFrame(bars);
  const row = frame[frame.length - 1];
  if (!isUsableFrameRow(row)) return null;
  return gateVectorFromRow(row, ctx);
}
