import type { OhlcBar } from "@/lib/forex/analyze";
import {
  runAlgoBacktest,
  runMonteCarloSimulation,
  runWalkForwardValidation,
} from "./backtester";
import { precomputeAlgoFeatures } from "./features";
import {
  ALGO_TRIGGER_META,
  createDefaultStrategySpec,
  type AlgoSessionBucket,
  type AlgoStrategySpec,
  type DiscoveryCandidate,
  type DiscoveryConfig,
  type DiscoveryResult,
} from "./types";

const SESSION_PROFILES: Array<{ label: string; sessions: AlgoSessionBucket[] }> = [
  { label: "All", sessions: [] },
  { label: "LDN+NY", sessions: ["london", "ny_am"] },
  { label: "NY AM", sessions: ["ny_am"] },
  { label: "London", sessions: ["london"] },
];

const SL_MODES: Array<"swing" | "atr" | "zone_edge"> = ["swing", "atr", "zone_edge"];
const RR_GRID = [1.8, 2.5, 3.2];

function buildCandidatePool(config: DiscoveryConfig): AlgoStrategySpec[] {
  const pool: AlgoStrategySpec[] = [];
  const depth = config.searchDepth;
  const triggers = config.triggers;

  const htfOptions =
    config.htfTimeframe === "none" ? [false] : depth === "fast" ? [true] : [true, false];
  const dpOptions = depth === "deep" ? [false, true] : [false];
  const sessionOptions =
    depth === "fast"
      ? SESSION_PROFILES.slice(0, 2)
      : depth === "balanced"
        ? SESSION_PROFILES.slice(0, 3)
        : SESSION_PROFILES;
  const rrOptions = depth === "fast" ? [2.0, 2.8] : RR_GRID;
  const beOptions = depth === "fast" ? [true] : [false, true];

  const maxPool = depth === "fast" ? 84 : depth === "balanced" ? 168 : 288;

  for (const trigger of triggers) {
    const slModeDefault: "swing" | "atr" | "zone_edge" =
      trigger === "fvg_retest" || trigger === "ob_retest"
        ? "zone_edge"
        : trigger === "range_breakout_retest"
          ? "atr"
          : "swing";
    const slModes: Array<"swing" | "atr" | "zone_edge"> =
      depth === "deep" ? SL_MODES : [slModeDefault, slModeDefault === "atr" ? "swing" : "atr"];

    for (const htfBiasAlignment of htfOptions) {
      for (const sess of sessionOptions) {
        for (const slMode of slModes) {
          for (const tpRr of rrOptions) {
            for (const moveToBeAtTp1 of beOptions) {
              for (const discountPremiumZone of dpOptions) {
                const base = createDefaultStrategySpec(
                  config.symbol,
                  config.timeframe,
                  config.htfTimeframe,
                );
                const meta = ALGO_TRIGGER_META[trigger];
                const spec: AlgoStrategySpec = {
                  ...base,
                  name: `${config.symbol} ${meta.shortEn} · ${sess.label} · ${tpRr}R${htfBiasAlignment ? " · HTF" : ""}`,
                  description: `${meta.descriptionEn} (${sess.label}, SL=${slMode}, TP=${tpRr}R${moveToBeAtTp1 ? ", BE@1R" : ""})`,
                  entry: {
                    ...base.entry,
                    trigger,
                  },
                  filters: {
                    ...base.filters,
                    htfBiasAlignment: config.htfTimeframe !== "none" && htfBiasAlignment,
                    discountPremiumZone,
                    sessions: sess.sessions,
                  },
                  exit: {
                    ...base.exit,
                    slMode,
                    tpRr,
                    tp1Rr: moveToBeAtTp1 ? 1.0 : null,
                    tp1ClosePct: moveToBeAtTp1 ? 50 : 0,
                    moveToBeAtTp1,
                    riskPercent: config.riskPercent,
                  },
                };
                pool.push(spec);
                if (pool.length >= maxPool) return pool;
              }
            }
          }
        }
      }
    }
  }

  return pool;
}

function scoreCandidate(
  fullMetrics: DiscoveryCandidate["fullMetrics"],
  wf: DiscoveryCandidate["walkForward"],
  mc: DiscoveryCandidate["monteCarlo"],
  strictMatch: boolean,
): number {
  const oosExp = wf.outOfSample.expectancyR;
  const oosPf = Math.min(4.0, wf.outOfSample.profitFactor);
  const fullSqn = Math.max(-3, Math.min(5, fullMetrics.sqn));
  const retention = Math.max(-0.5, Math.min(1.5, wf.oosRetentionRatio));
  const p95Dd = mc ? mc.p95MaxDdPct : fullMetrics.maxDrawdownPct * 1.35;
  const profitProb = mc ? mc.profitProbPct / 100 : fullMetrics.returnPct > 0 ? 0.65 : 0.3;

  const rawScore =
    oosExp * 42 +
    (oosPf - 1) * 18 +
    fullMetrics.expectancyR * 16 +
    fullSqn * 6 +
    retention * 12 +
    profitProb * 14 -
    p95Dd * 1.4 -
    (strictMatch ? 0 : 25);

  return Math.round(rawScore * 100) / 100;
}

/**
 * Multi-stage Pure PA/SMC Strategy Discovery Engine:
 * Stage 1: In-Sample (70%) screen over cached causal features
 * Stage 2: Walk-Forward Out-of-Sample (30%) & Full verification
 * Stage 3: Monte Carlo 500-path stress test on top survivors
 */
export function discoverProfitableStrategies(
  config: DiscoveryConfig,
  ltfBars: OhlcBar[],
  htfBars?: OhlcBar[],
): DiscoveryResult {
  const startedAt = Date.now();
  const splitIndex = Math.max(40, Math.floor(ltfBars.length * 0.7));
  const splitTimestamp =
    ltfBars[Math.min(splitIndex, ltfBars.length - 1)]?.timestamp ?? Date.now();

  const cache = precomputeAlgoFeatures(ltfBars, htfBars, config.htfTimeframe);
  const candidatesPool = buildCandidatePool(config);

  const minIsTrades = Math.max(4, Math.floor(config.minTrades * 0.5));
  const isScored: Array<{ spec: AlgoStrategySpec; isScore: number; isTrades: number; isExp: number }> = [];

  // Stage 1: In-Sample screening
  for (const spec of candidatesPool) {
    const isRes = runAlgoBacktest(spec, ltfBars, htfBars, {
      featureCache: cache,
      startIndex: 20,
      endIndex: splitIndex,
    });
    const m = isRes.metrics;
    const isScore =
      m.expectancyR * 30 +
      (Math.min(3.5, m.profitFactor) - 1) * 15 +
      Math.min(4, m.sqn) * 4 -
      m.maxDrawdownPct * 0.8 +
      (m.totalTrades >= minIsTrades ? 10 : -30);

    isScored.push({
      spec,
      isScore,
      isTrades: m.totalTrades,
      isExp: m.expectancyR,
    });
  }

  const isSurvivors = isScored.filter(
    (item) => item.isTrades >= minIsTrades && item.isExp > 0,
  );
  const stage2Queue = (isSurvivors.length >= 12 ? isSurvivors : isScored)
    .sort((a, b) => b.isScore - a.isScore)
    .slice(0, 35);

  // Stage 2: Walk-Forward OOS + Full Backtest
  const stage2Results: Array<{
    spec: AlgoStrategySpec;
    fullRes: ReturnType<typeof runAlgoBacktest>;
    wf: ReturnType<typeof runWalkForwardValidation>;
    strictMatch: boolean;
    preScore: number;
  }> = [];

  for (const item of stage2Queue) {
    const fullRes = runAlgoBacktest(item.spec, ltfBars, htfBars, {
      featureCache: cache,
      splitIndex,
    });
    const wf = runWalkForwardValidation(item.spec, ltfBars, htfBars, {
      featureCache: cache,
    });

    const m = fullRes.metrics;
    const strictMatch =
      m.totalTrades >= config.minTrades &&
      m.maxDrawdownPct <= config.maxDrawdownPct &&
      m.profitFactor >= config.minProfitFactor &&
      m.expectancyR > 0 &&
      wf.outOfSample.expectancyR > 0;

    const preScore = scoreCandidate(m, wf, null, strictMatch);
    stage2Results.push({ spec: item.spec, fullRes, wf, strictMatch, preScore });
  }

  const oosSurvivorsCount = stage2Results.filter(
    (r) => r.wf.outOfSample.totalTrades >= 3 && r.wf.outOfSample.expectancyR > 0,
  ).length;

  const topForMonteCarlo = stage2Results
    .sort((a, b) => b.preScore - a.preScore)
    .slice(0, 12);

  // Stage 3: Monte Carlo Stress Test on top 12 candidates
  const finalCandidates: DiscoveryCandidate[] = topForMonteCarlo
    .map((entry) => {
      const mc = runMonteCarloSimulation(
        entry.fullRes.trades,
        entry.fullRes.metrics.initialBalance,
        entry.spec.exit.riskPercent,
        500,
        42,
      );
      const compositeScore = scoreCandidate(
        entry.fullRes.metrics,
        entry.wf,
        mc,
        entry.strictMatch,
      );
      return {
        rank: 0,
        compositeScore,
        strictMatch: entry.strictMatch,
        spec: entry.spec,
        fullMetrics: entry.fullRes.metrics,
        walkForward: entry.wf,
        monteCarlo: mc,
      };
    })
    .sort((a, b) => b.compositeScore - a.compositeScore)
    .map((item, idx) => ({ ...item, rank: idx + 1 }));

  return {
    symbol: config.symbol,
    timeframe: config.timeframe,
    htfTimeframe: config.htfTimeframe,
    totalCandles: ltfBars.length,
    evaluatedCount: candidatesPool.length,
    isSurvivorsCount: isSurvivors.length,
    oosSurvivorsCount,
    strictMatchesCount: finalCandidates.filter((c) => c.strictMatch).length,
    elapsedMs: Math.max(1, Date.now() - startedAt),
    splitTimestamp,
    candidates: finalCandidates,
  };
}
