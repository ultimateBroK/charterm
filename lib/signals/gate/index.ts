import fs from "node:fs";
import path from "node:path";

import { extractGateFeatures, type GateBar } from "./features";
import { decideGate, isGateModel, type GateDecision, type GateModel } from "./logistic";

export * from "./features";
export * from "./logistic";

/**
 * Model artifact location. Written by `bun run scripts/train-gate.ts`.
 * Missing file => the gate reports `null` and the desk behaves exactly as before.
 */
const MODEL_PATH = path.join(process.cwd(), "models", "signal-gate.json");

let cache: { mtimeMs: number; model: GateModel } | null = null;

export function gateModelPath(): string {
  return MODEL_PATH;
}

export function loadGateModel(): GateModel | null {
  try {
    const stat = fs.statSync(MODEL_PATH);
    if (cache && cache.mtimeMs === stat.mtimeMs) return cache.model;
    const parsed: unknown = JSON.parse(fs.readFileSync(MODEL_PATH, "utf8"));
    if (!isGateModel(parsed)) {
      console.warn("[signal-gate] model file failed validation, ignoring");
      return null;
    }
    cache = { mtimeMs: stat.mtimeMs, model: parsed };
    return cache.model;
  } catch {
    return null;
  }
}

/** Structural subset of PriceActionSignal the gate needs. */
export type GateSignalInput = {
  stance: "buy" | "sell" | "wait";
  rrRatio?: number;
  scorecard?: { totalScore?: number; maxPossibleScore?: number };
};

export type GateResult = GateDecision & {
  features: number[];
  /** true when env SIGNAL_GATE_SHADOW=0 (gate may block execution) */
  enforcing: boolean;
};

/**
 * Score one signal. Returns null when no model artifact is present — callers must
 * treat null as "no opinion", never as "block".
 */
export function evaluateModelGate(args: {
  signal: GateSignalInput;
  bars: GateBar[];
  shadow?: boolean;
}): GateResult | null {
  const model = loadGateModel();
  if (!model) return null;

  const features = extractGateFeatures(args.bars, {
    stance: args.signal.stance,
    rrRatio: args.signal.rrRatio,
    score: args.signal.scorecard?.totalScore,
    maxScore: args.signal.scorecard?.maxPossibleScore,
  });
  if (!features) return null;
  if (features.length !== model.coef.length) {
    console.warn(
      `[signal-gate] feature/model mismatch: ${features.length} vs ${model.coef.length} (model ${model.version})`,
    );
    return null;
  }

  const shadow = args.shadow ?? process.env.SIGNAL_GATE_SHADOW !== "0";
  const decision = decideGate(model, features, { shadow });
  return { ...decision, features, enforcing: !shadow };
}
