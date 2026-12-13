/**
 * Train the signal model gate on candles this desk already stores.
 *
 *   bun run scripts/train-gate.ts            # XAUUSD, timeframe with most bars
 *   bun run scripts/train-gate.ts --tf h1 --horizon 20 --mult 2
 *
 * Labels are direction-conditioned triple-barrier outcomes computed in-process
 * (symmetric ±mult·ATR barriers, `horizon` bars, timeouts dropped). Writes
 * models/signal-gate.json and prints walk-forward metrics.
 *
 * HONEST SCOPE: this is a bar-level prior, not a setup-level win rate. It proves
 * the plumbing (features -> model -> API -> dispatch) end to end.
 */
import { Database } from "bun:sqlite";
import fs from "node:fs";
import path from "node:path";

import { computeBarFeatureFrame, GATE_FEATURES, type GateBar } from "@/lib/signals/gate/features";
import { auc, buildGateSamples, fitLogistic, sigmoid } from "@/lib/signals/gate/logistic";

const args = process.argv.slice(2);
const pick = (flag: string, fallback?: string) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : fallback;
};

const symbol = pick("--symbol", "XAUUSD")!;
const timeframeArg = pick("--tf");
const sourceArg = pick("--source");
const horizon = Number(pick("--horizon", "20"));
const mult = Number(pick("--mult", "2"));
const stride = Number(pick("--stride", "1"));

const dbPath = path.join(process.cwd(), "data", "market-history.sqlite");
const db = new Database(dbPath, { readonly: true });

const tfRow = timeframeArg
  ? ({ timeframe: timeframeArg } as { timeframe: string })
  : (db
      .query("select timeframe from historical_candles where symbol = ? group by timeframe order by count(*) desc limit 1")
      .get(symbol) as { timeframe: string } | null);

if (!tfRow) {
  console.error(`no candles stored for ${symbol} in ${dbPath}`);
  process.exit(1);
}
const timeframe = tfRow.timeframe;

const srcRow = sourceArg
  ? ({ source: sourceArg } as { source: string })
  : (db
      .query(
        "select source from historical_candles where symbol = ? and timeframe = ? group by source order by count(*) desc limit 1",
      )
      .get(symbol, timeframe) as { source: string } | null);

if (!srcRow) {
  console.error(`no candles stored for ${symbol} ${timeframe} in ${dbPath}`);
  process.exit(1);
}
const source = srcRow.source;

const rows = db
  .query(
    "select timestamp, open, high, low, close, volume from historical_candles where symbol = ? and timeframe = ? and source = ? order by timestamp asc",
  )
  .all(symbol, timeframe, source) as Array<{
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}>;

const bars: GateBar[] = rows.map((r) => ({
  timestamp: r.timestamp,
  open: r.open,
  high: r.high,
  low: r.low,
  close: r.close,
  volume: r.volume,
}));

console.log(`[train-gate] ${symbol} ${timeframe}: ${bars.length} bars`);
if (bars.length < 800) {
  console.error("[train-gate] not enough bars to fit anything honest (<800). Backfill history first.");
  process.exit(1);
}

const frame = computeBarFeatureFrame(bars);
const { X, y, times } = buildGateSamples(bars, frame, { horizon, atrMultiple: mult, stride });
console.log(`[train-gate] samples: ${X.length} (base rate ${(y.reduce((a, b) => a + b, 0) / y.length).toFixed(3)})`);

const splitIdx = Math.floor(X.length * 0.7);
const Xtr = X.slice(0, splitIdx);
const ytr = y.slice(0, splitIdx);
const Xte = X.slice(splitIdx);
const yte = y.slice(splitIdx);

const fit = fitLogistic(Xtr, ytr, { epochs: 600, learningRate: 0.2, l2: 5e-3 });

const predict = (x: number[]) => {
  let z = fit.intercept;
  for (let i = 0; i < x.length; i++) z += fit.coef[i] * ((x[i] - fit.mean[i]) / (fit.std[i] || 1));
  return sigmoid(z);
};

const acc = (Xa: number[][], ya: number[]) =>
  Xa.reduce((acc, x, i) => acc + ((predict(x) >= 0.5 ? 1 : 0) === ya[i] ? 1 : 0), 0) / Xa.length;

const trainAcc = acc(Xtr, ytr);
const testAcc = acc(Xte, yte);
const testAuc = auc(Xte.map(predict), yte);

console.log(`[train-gate] train acc ${trainAcc.toFixed(3)} | test acc ${testAcc.toFixed(3)} | test AUC ${testAuc.toFixed(3)}`);
console.log(
  `[train-gate] top weights: ${fit.coef
    .map((c, i) => ({ f: GATE_FEATURES[i], c }))
    .sort((a, b) => Math.abs(b.c) - Math.abs(a.c))
    .slice(0, 4)
    .map((w) => `${w.f}=${w.c.toFixed(3)}`)
    .join(" ")}`,
);

// Refit on everything for the shipped artifact, keep metrics from the held-out run.
const full = fitLogistic(X, y, { epochs: 600, learningRate: 0.2, l2: 5e-3 });
const iso = (t: number) => new Date(t).toISOString().slice(0, 16);

const model = {
  version: `logit-${timeframe}-${new Date().toISOString().slice(0, 10)}`,
  createdAt: new Date().toISOString(),
  features: [...GATE_FEATURES],
  mean: full.mean.map((v) => Number(v.toFixed(6))),
  std: full.std.map((v) => Number(v.toFixed(6))),
  coef: full.coef.map((v) => Number(v.toFixed(6))),
  intercept: Number(full.intercept.toFixed(6)),
  threshold: 0.5,
  trained: {
    rows: X.length,
    symbol,
    timeframe,
    from: iso(times[0]),
    to: iso(times[times.length - 1]),
    horizonBars: horizon,
    atrMultiple: mult,
    trainAccuracy: Number(trainAcc.toFixed(4)),
    testAccuracy: Number(testAcc.toFixed(4)),
    testAuc: Number(testAuc.toFixed(4)),
    baseRate: Number((y.reduce((a, b) => a + b, 0) / y.length).toFixed(4)),
  },
};

const outPath = path.join(process.cwd(), "models", "signal-gate.json");
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(model, null, 2));
console.log(`[train-gate] wrote ${outPath}`);
