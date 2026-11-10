import assert from "node:assert/strict";
import test from "node:test";

import {
  computeBarFeatureFrame,
  extractGateFeatures,
  GATE_FEATURES,
  type GateBar,
} from "./features";
import { auc, buildGateSamples, decideGate, fitLogistic, scoreGate, type GateModel } from "./logistic";

function bars(n: number, drift = 0.35, noise = 0.6): GateBar[] {
  const out: GateBar[] = [];
  let close = 2400;
  for (let i = 0; i < n; i++) {
    const open = close;
    close = open + drift + Math.sin(i / 3) * noise;
    out.push({
      timestamp: 1_700_000_000_000 + i * 3_600_000,
      open,
      high: Math.max(open, close) + 0.4,
      low: Math.min(open, close) - 0.4,
      close,
      volume: 100 + (i % 17),
    });
  }
  return out;
}

test("frame is causal: truncating future bars does not change an earlier row", () => {
  const full = bars(200);
  const frameFull = computeBarFeatureFrame(full);
  const frameCut = computeBarFeatureFrame(full.slice(0, 150));
  for (let i = 60; i < 150; i++) {
    assert.deepEqual(frameCut[i], frameFull[i], `row ${i} changed when future bars were removed`);
  }
});

test("extractGateFeatures returns a full vector for the last bar, null when too short", () => {
  const long = bars(120);
  const vec = extractGateFeatures(long, { stance: "buy", rrRatio: 2, score: 7, maxScore: 9 });
  assert.ok(vec);
  assert.equal(vec!.length, GATE_FEATURES.length);
  assert.equal(vec![0], 1);
  assert.ok(Math.abs(vec![1] - 2) < 1e-9);

  const short = bars(10);
  assert.equal(extractGateFeatures(short, { stance: "buy" }), null);
});

test("direction encoding flips with stance", () => {
  const b = bars(120);
  const buy = extractGateFeatures(b, { stance: "buy" })!;
  const sell = extractGateFeatures(b, { stance: "sell" })!;
  const wait = extractGateFeatures(b, { stance: "wait" })!;
  assert.equal(buy[0], 1);
  assert.equal(sell[0], -1);
  assert.equal(wait[0], 0);
  assert.deepEqual(buy.slice(3), sell.slice(3));
});

test("scoreGate stays inside (0,1) and decideGate honours threshold + shadow", () => {
  const model: GateModel = {
    version: "t",
    createdAt: "2026-01-01T00:00:00Z",
    features: [...GATE_FEATURES],
    mean: new Array(GATE_FEATURES.length).fill(0),
    std: new Array(GATE_FEATURES.length).fill(1),
    coef: new Array(GATE_FEATURES.length).fill(0),
    intercept: 0,
    threshold: 0.5,
    trained: {
      rows: 0,
      symbol: "XAUUSD",
      timeframe: "m5",
      from: "",
      to: "",
      horizonBars: 20,
      atrMultiple: 2,
    },
  };
  const flat = new Array(GATE_FEATURES.length).fill(0);
  assert.equal(scoreGate(model, flat), 0.5);

  const bullish = { ...model, intercept: 2 };
  assert.ok(scoreGate(bullish, flat) > 0.5);
  const allow = decideGate(bullish, flat);
  assert.equal(allow.allowed, true);
  assert.equal(allow.shadow, true);

  const bearish = { ...model, intercept: -2 };
  const block = decideGate(bearish, flat, { shadow: false });
  assert.equal(block.allowed, false);
  assert.equal(block.shadow, false);
});

test("buildGateSamples emits both directions and skips timeouts", () => {
  const b = bars(300, 0.5, 0.2);
  const frame = computeBarFeatureFrame(b);
  const { X, y } = buildGateSamples(b, frame, { horizon: 10, atrMultiple: 1.5 });
  assert.ok(X.length > 0);
  assert.equal(X.length, y.length);
  assert.ok(X.some((row) => row[0] === 1) && X.some((row) => row[0] === -1));
  assert.ok(y.every((v) => v === 0 || v === 1));
});

test("fitLogistic separates a separable synthetic set", () => {
  const X: number[][] = [];
  const y: number[] = [];
  for (let i = 0; i < 200; i++) {
    const signal = (i % 2 === 0 ? 1 : -1) * (0.5 + (i % 7) / 10);
    X.push([signal, 0, 0]);
    y.push(signal > 0 ? 1 : 0);
  }
  const fit = fitLogistic(X, y, { epochs: 300, learningRate: 0.3 });
  assert.ok(fit.coef[0] > 0);
  assert.ok(auc(X.map((x) => x[0]), y) > 0.99);
});
