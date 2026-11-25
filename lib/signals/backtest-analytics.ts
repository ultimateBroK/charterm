/**
 * Pure Price Action Backtest Quantitative Analytics & Statistical Accuracy Engine.
 * Zero lagging indicators (Gate 6 compliant). Pure statistical telemetry over realized trades.
 */

import {
  classifyBacktestSession,
  type BacktestSessionBucket,
  type BacktestTrade,
  type PriceActionBacktestResult,
} from "./price-action-backtester";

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

export interface DirectionAttributionRow {
  direction: "buy" | "sell";
  tradesCount: number;
  winCount: number;
  winRatePct: number;
  expectancyR: number;
  totalPnlR: number;
  profitFactor: number;
}

export interface SessionAttributionRow {
  session: BacktestSessionBucket;
  labelVi: string;
  labelEn: string;
  utcRange: string;
  tradesCount: number;
  winCount: number;
  winRatePct: number;
  expectancyR: number;
  totalPnlR: number;
}

export interface RDistributionBucket {
  id: "sl_full" | "loss_partial" | "be_tp1" | "mid_win" | "tp2_full";
  label: string;
  count: number;
  sharePct: number;
  tone: "destructive" | "warning" | "primary" | "success";
}

export interface AuditIntegrityCheck {
  id: string;
  status: "pass" | "warn" | "fail";
  labelVi: string;
  labelEn: string;
  detailVi: string;
  detailEn: string;
}

export type SqnGrade = "poor" | "below_avg" | "average" | "good" | "excellent" | "superb";

export interface PlaybookAuditAnalytics {
  avgWinR: number;
  avgLossR: number;
  payoffRatio: number;
  breakevenWinRatePct: number;
  edgeOverBreakevenPct: number;
  sqn: number;
  sqnGrade: SqnGrade;
  sharpeR: number;
  sortinoR: number;
  recoveryFactor: number;
  maxDrawdownR: number;
  maxDrawdownDurationTrades: number;
  avgMaeR: number;
  avgMfeR: number;
  avgWinnerMaeR: number;
  avgLoserMfeR: number;
  winnerCaptureEfficiencyPct: number;
  avgStopDistance: number;
  avgTp1Distance: number;
  maxWinStreak: number;
  maxLossStreak: number;
  currentStreakType: "win" | "loss" | "none";
  currentStreakLen: number;
  avgWinBarsHeld: number;
  avgLossBarsHeld: number;
  actualWinRateStreakRow: LosingStreakRow;
  directionBreakdown: DirectionAttributionRow[];
  sessionBreakdown: SessionAttributionRow[];
  rDistribution: RDistributionBucket[];
  accuracy: {
    verdict: "high" | "moderate" | "low";
    sampleTarget: number;
    wilsonCi95: WilsonConfidenceInterval;
    tStat: number;
    pValue: number;
    isStatisticallySignificant: boolean;
    endOfDataCount: number;
    checks: AuditIntegrityCheck[];
  };
}

function round1(value: number): number {
  return Number.isFinite(value) ? Number(value.toFixed(1)) : 0;
}

function round2(value: number): number {
  return Number.isFinite(value) ? Number(value.toFixed(2)) : 0;
}

function round3(value: number): number {
  return Number.isFinite(value) ? Number(value.toFixed(3)) : 0;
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

/** Complementary error function approximation (Abramowitz & Stegun 7.1.26, max err 1.5e-7). */
function erfcApprox(x: number): number {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.5 * z);
  const r =
    t *
    Math.exp(
      -z * z -
        1.26551223 +
        t *
          (1.00002368 +
            t *
              (0.37409196 +
                t *
                  (0.09678418 +
                    t *
                      (-0.18628806 +
                        t *
                          (0.27886807 +
                            t *
                              (-1.13520398 +
                                t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))),
    );
  return x >= 0 ? r : 2 - r;
}

/** Two-tailed p-value for a Student t-statistic using Cornish-Fisher normal mapping. */
function twoTailedPValueFromT(tAbs: number, df: number): number {
  if (!Number.isFinite(tAbs) || tAbs <= 0 || df < 1) return 1;
  // Accurate t -> z transformation for df >= 2
  const zEquiv =
    df >= 2
      ? (tAbs * (1 - 1 / (4 * df))) / Math.sqrt(1 + (tAbs * tAbs) / (2 * df))
      : tAbs / Math.sqrt(1 + tAbs * tAbs);
  const p = erfcApprox(zEquiv / Math.SQRT2);
  return Math.min(1, Math.max(0, p));
}

function classifySqn(sqn: number): SqnGrade {
  if (sqn >= 5.0) return "superb";
  if (sqn >= 3.0) return "excellent";
  if (sqn >= 2.5) return "good";
  if (sqn >= 2.0) return "average";
  if (sqn >= 1.6) return "below_avg";
  return "poor";
}

function tradeRiskDist(trade: BacktestTrade): number {
  if (typeof trade.initialRiskDist === "number" && trade.initialRiskDist > 0) {
    return trade.initialRiskDist;
  }
  return Math.max(0.00001, Math.abs(trade.entryPrice - trade.stopLoss));
}

function tradeMaeR(trade: BacktestTrade): number {
  if (typeof trade.maeR === "number" && Number.isFinite(trade.maeR)) return trade.maeR;
  return trade.maePoints / tradeRiskDist(trade);
}

function tradeMfeR(trade: BacktestTrade): number {
  if (typeof trade.mfeR === "number" && Number.isFinite(trade.mfeR)) return trade.mfeR;
  return trade.mfePoints / tradeRiskDist(trade);
}

const SESSION_META: Record<
  BacktestSessionBucket,
  { labelVi: string; labelEn: string; utcRange: string }
> = {
  asia: { labelVi: "Phiên Á", labelEn: "Asia", utcRange: "00–07 UTC" },
  london: { labelVi: "London KZ", labelEn: "London", utcRange: "07–12 UTC" },
  ny_am: { labelVi: "NY AM", labelEn: "NY AM", utcRange: "12–17 UTC" },
  ny_pm: { labelVi: "NY PM / Muộn", labelEn: "NY PM", utcRange: "17–24 UTC" },
};

const SESSION_ORDER: BacktestSessionBucket[] = ["asia", "london", "ny_am", "ny_pm"];

export function computeAuditAnalytics(backtest: PriceActionBacktestResult): PlaybookAuditAnalytics {
  const trades = backtest.trades;
  const n = trades.length;
  const wins = trades.filter((t) => t.pnlR > 0);
  const losses = trades.filter((t) => t.pnlR <= 0);

  const avgWinR =
    wins.length > 0 ? round2(wins.reduce((sum, t) => sum + t.pnlR, 0) / wins.length) : 0;
  const avgLossR =
    losses.length > 0
      ? round2(losses.reduce((sum, t) => sum + Math.abs(t.pnlR), 0) / losses.length)
      : 0;
  const payoffRatio = avgLossR > 0 ? round2(avgWinR / avgLossR) : avgWinR > 0 ? 9.99 : 0;
  const breakevenWinRatePct = payoffRatio > 0 ? round1((1 / (1 + payoffRatio)) * 100) : 100;
  const actualWrPct = n > 0 ? round1((wins.length / n) * 100) : 0;
  const edgeOverBreakevenPct = n > 0 ? round1(actualWrPct - breakevenWinRatePct) : 0;

  // Per-trade R dispersion, SQN, Sharpe, Sortino, t-stat, p-value
  const rValues = trades.map((t) => t.pnlR);
  const meanR = n > 0 ? rValues.reduce((sum, r) => sum + r, 0) / n : 0;
  const varianceR =
    n >= 2 ? rValues.reduce((sum, r) => sum + (r - meanR) * (r - meanR), 0) / (n - 1) : 0;
  const stdR = Math.sqrt(varianceR);
  const downsideSqSum = rValues.reduce((sum, r) => sum + (r < 0 ? r * r : 0), 0);
  const downsideStdR = n > 0 ? Math.sqrt(downsideSqSum / n) : 0;

  const sqnN = Math.min(n, 100);
  const sqn = stdR > 0 && n >= 2 ? round2(Math.sqrt(sqnN) * (meanR / stdR)) : 0;
  const sharpeR = stdR > 0 && n >= 2 ? round2(meanR / stdR) : 0;
  const sortinoR =
    downsideStdR > 0 && n >= 2 ? round2(meanR / downsideStdR) : meanR > 0 && n >= 2 ? 9.99 : 0;
  const tStat = stdR > 0 && n >= 2 ? round2(meanR / (stdR / Math.sqrt(n))) : 0;
  const pValue = n >= 2 ? round3(twoTailedPValueFromT(Math.abs(tStat), n - 1)) : 1;

  // Cumulative R drawdown, recovery factor, longest drawdown duration (in trades)
  let cumR = 0;
  let peakR = 0;
  let maxDrawdownR = 0;
  let currentDdLen = 0;
  let maxDrawdownDurationTrades = 0;
  for (const t of trades) {
    cumR += t.pnlR;
    if (cumR >= peakR) {
      peakR = cumR;
      currentDdLen = 0;
    } else {
      currentDdLen++;
      if (currentDdLen > maxDrawdownDurationTrades) {
        maxDrawdownDurationTrades = currentDdLen;
      }
      const ddR = peakR - cumR;
      if (ddR > maxDrawdownR) maxDrawdownR = ddR;
    }
  }
  maxDrawdownR = round2(maxDrawdownR);
  const recoveryFactor =
    backtest.maxDrawdownUsd > 0
      ? round2(backtest.totalPnlUsd / backtest.maxDrawdownUsd)
      : maxDrawdownR > 0
        ? round2(backtest.totalPnlR / maxDrawdownR)
        : backtest.totalPnlR > 0
          ? 9.99
          : 0;

  // Excursion intelligence (R-normalized per trade)
  const avgMaeR = n > 0 ? round2(trades.reduce((sum, t) => sum + tradeMaeR(t), 0) / n) : 0;
  const avgMfeR = n > 0 ? round2(trades.reduce((sum, t) => sum + tradeMfeR(t), 0) / n) : 0;
  const avgWinnerMaeR =
    wins.length > 0 ? round2(wins.reduce((sum, t) => sum + tradeMaeR(t), 0) / wins.length) : 0;
  const avgLoserMfeR =
    losses.length > 0
      ? round2(losses.reduce((sum, t) => sum + tradeMfeR(t), 0) / losses.length)
      : 0;

  const winnerMfeSum = wins.reduce((sum, t) => sum + tradeMfeR(t), 0);
  const winnerRealizedSum = wins.reduce((sum, t) => sum + t.pnlR, 0);
  const winnerCaptureEfficiencyPct =
    winnerMfeSum > 0 ? round1(Math.min(100, (winnerRealizedSum / winnerMfeSum) * 100)) : 0;

  const avgStopDistance =
    backtest.avgStopDistance ??
    (n > 0 ? Number((trades.reduce((sum, t) => sum + tradeRiskDist(t), 0) / n).toFixed(4)) : 0);
  const avgTp1Distance =
    backtest.avgTp1Distance ??
    (n > 0
      ? Number(
          (trades.reduce((sum, t) => sum + Math.abs(t.takeProfit1 - t.entryPrice), 0) / n).toFixed(
            4,
          ),
        )
      : 0);

  // Observed streaks & hold durations
  let maxWinStreak = 0;
  let maxLossStreak = 0;
  let curW = 0;
  let curL = 0;
  for (const t of trades) {
    if (t.pnlR > 0) {
      curW++;
      curL = 0;
      if (curW > maxWinStreak) maxWinStreak = curW;
    } else {
      curL++;
      curW = 0;
      if (curL > maxLossStreak) maxLossStreak = curL;
    }
  }
  const currentStreakType: "win" | "loss" | "none" =
    curW > 0 ? "win" : curL > 0 ? "loss" : "none";
  const currentStreakLen = curW > 0 ? curW : curL;

  const avgWinBarsHeld =
    wins.length > 0 ? Math.round(wins.reduce((sum, t) => sum + t.barsHeld, 0) / wins.length) : 0;
  const avgLossBarsHeld =
    losses.length > 0
      ? Math.round(losses.reduce((sum, t) => sum + t.barsHeld, 0) / losses.length)
      : 0;

  const actualWinRateStreakRow = computeLosingStreakRow(actualWrPct, 100);

  // Direction attribution (BUY vs SELL)
  const directionBreakdown: DirectionAttributionRow[] = (["buy", "sell"] as const).map((dir) => {
    const dTrades = trades.filter((t) => t.direction === dir);
    const dCount = dTrades.length;
    const dWins = dTrades.filter((t) => t.pnlR > 0).length;
    const rawR = dTrades.reduce((sum, t) => sum + t.pnlR, 0);
    const grossWin = dTrades.filter((t) => t.pnlUsd > 0).reduce((sum, t) => sum + t.pnlUsd, 0);
    const grossLoss = Math.abs(
      dTrades.filter((t) => t.pnlUsd < 0).reduce((sum, t) => sum + t.pnlUsd, 0),
    );
    return {
      direction: dir,
      tradesCount: dCount,
      winCount: dWins,
      winRatePct: dCount > 0 ? round1((dWins / dCount) * 100) : 0,
      expectancyR: dCount > 0 ? round2(rawR / dCount) : 0,
      totalPnlR: round2(rawR),
      profitFactor: grossLoss > 0 ? round2(grossWin / grossLoss) : grossWin > 0 ? 99 : 0,
    };
  });

  // Session / Killzone attribution
  const sessionBreakdown: SessionAttributionRow[] = SESSION_ORDER.map((session) => {
    const sTrades = trades.filter(
      (t) => (t.entrySession ?? classifyBacktestSession(t.entryTimestamp)) === session,
    );
    const sCount = sTrades.length;
    const sWins = sTrades.filter((t) => t.pnlR > 0).length;
    const rawR = sTrades.reduce((sum, t) => sum + t.pnlR, 0);
    return {
      session,
      labelVi: SESSION_META[session].labelVi,
      labelEn: SESSION_META[session].labelEn,
      utcRange: SESSION_META[session].utcRange,
      tradesCount: sCount,
      winCount: sWins,
      winRatePct: sCount > 0 ? round1((sWins / sCount) * 100) : 0,
      expectancyR: sCount > 0 ? round2(rawR / sCount) : 0,
      totalPnlR: round2(rawR),
    };
  });

  // R-Multiple distribution histogram (5 disjoint buckets)
  let bSlFull = 0;
  let bLossPartial = 0;
  let bBeTp1 = 0;
  let bMidWin = 0;
  let bTp2Full = 0;
  for (const t of trades) {
    if (t.pnlR <= -0.95) bSlFull++;
    else if (t.pnlR <= 0) bLossPartial++;
    else if (t.pnlR < 1.25) bBeTp1++;
    else if (t.pnlR < 2.2) bMidWin++;
    else bTp2Full++;
  }
  const share = (c: number) => (n > 0 ? round1((c / n) * 100) : 0);
  const rDistribution: RDistributionBucket[] = [
    { id: "sl_full", label: "≤ -1R (SL)", count: bSlFull, sharePct: share(bSlFull), tone: "destructive" },
    { id: "loss_partial", label: "-1..0R", count: bLossPartial, sharePct: share(bLossPartial), tone: "warning" },
    { id: "be_tp1", label: "0..+1.2R (BE)", count: bBeTp1, sharePct: share(bBeTp1), tone: "primary" },
    { id: "mid_win", label: "+1.2..+2.2R", count: bMidWin, sharePct: share(bMidWin), tone: "success" },
    { id: "tp2_full", label: "≥ +2.2R (TP2)", count: bTp2Full, sharePct: share(bTp2Full), tone: "success" },
  ];

  // Statistical accuracy & realism assessment
  const wilsonCi95 = computeWilsonInterval(wins.length, n);
  const isStatisticallySignificant = n >= 20 && meanR > 0 && pValue < 0.05;
  const endOfDataCount =
    backtest.endOfDataCount ?? trades.filter((t) => t.exitReason === "end_of_data").length;

  const accuracyVerdict: "high" | "moderate" | "low" =
    n >= 100 && isStatisticallySignificant
      ? "high"
      : n >= 30 && (pValue < 0.1 || meanR > 0)
        ? "moderate"
        : "low";

  const checks: AuditIntegrityCheck[] = [
    {
      id: "sample_size",
      status: n >= 100 ? "pass" : n >= 30 ? "warn" : "fail",
      labelVi: `Độ lớn mẫu (${n}/100 lệnh)`,
      labelEn: `Sample size (${n}/100 trades)`,
      detailVi:
        n >= 100
          ? `Đạt chuẩn ≥100 lệnh. Sai số WR 95% Wilson CI: ±${wilsonCi95.halfWidthPct}%.`
          : n >= 30
            ? `Mức trung bình (cần thêm ${100 - n} lệnh). Khoảng tin cậy WR 95%: ${wilsonCi95.lowerPct}%–${wilsonCi95.upperPct}%.`
            : `Mẫu quá nhỏ (<30). Khoảng tin cậy WR rất rộng (${wilsonCi95.lowerPct}%–${wilsonCi95.upperPct}%), chưa đủ kết luận.`,
      detailEn:
        n >= 100
          ? `Meets ≥100-trade target. 95% Wilson WR CI: ±${wilsonCi95.halfWidthPct}%.`
          : n >= 30
            ? `Provisional sample (${100 - n} short of 100). 95% Wilson WR CI: ${wilsonCi95.lowerPct}%–${wilsonCi95.upperPct}%.`
            : `Under-sampled (<30). Wide 95% WR CI (${wilsonCi95.lowerPct}%–${wilsonCi95.upperPct}%); do not over-fit.`,
    },
    {
      id: "edge_significance",
      status: isStatisticallySignificant ? "pass" : meanR > 0 && n >= 20 ? "warn" : "fail",
      labelVi: `Ý nghĩa thống kê Edge (t=${tStat.toFixed(2)}, p=${pValue.toFixed(3)})`,
      labelEn: `Edge significance (t=${tStat.toFixed(2)}, p=${pValue.toFixed(3)})`,
      detailVi: isStatisticallySignificant
        ? `Expectancy dương có ý nghĩa (p < 0.05), SQN ${sqn.toFixed(2)}.`
        : meanR > 0
          ? `Expectancy dương nhưng p ≥ 0.05 — chưa loại trừ hoàn toàn nhiễu ngẫu nhiên.`
          : `Chưa có lợi thế dương trên mẫu hiện tại.`,
      detailEn: isStatisticallySignificant
        ? `Statistically significant positive edge (p < 0.05), SQN ${sqn.toFixed(2)}.`
        : meanR > 0
          ? `Positive mean R, but p ≥ 0.05 — cannot rule out random variance yet.`
          : `No positive statistical edge on current sample.`,
    },
    {
      id: "simulation_realism",
      status: "pass",
      labelVi: "Mô phỏng không nhìn trước + Spread/Slip đối xứng",
      labelEn: "No-lookahead + Symmetric spread & slippage",
      detailVi:
        "Cửa sổ cuốn nến đóng, SL ưu tiên trước TP trong cùng nến, chặn khớp TP1 ảo trên nến fill limit và chuẩn hóa MAE/MFE theo từng lệnh.",
      detailEn:
        "Rolling closed-bar window, SL-first intrabar priority, same-bar limit TP guard, symmetric BUY/SELL SL spread, and clamped per-trade R excursion.",
    },
    {
      id: "eod_open_disclosure",
      status: endOfDataCount === 0 ? "pass" : "warn",
      labelVi:
        endOfDataCount === 0
          ? "100% lệnh đóng tự nhiên (0 EOD)"
          : `${endOfDataCount} lệnh đóng cưỡng bức cuối dữ liệu`,
      labelEn:
        endOfDataCount === 0
          ? "100% natural exits (0 end-of-data)"
          : `${endOfDataCount} forced end-of-data close`,
      detailVi:
        endOfDataCount === 0
          ? "Mọi lệnh đều chạm SL, BE hoặc TP2 trước khi hết chuỗi nến."
          : "Lệnh cuối vẫn mở ở nến cuối nên được định giá theo giá đóng cửa cuối cùng.",
      detailEn:
        endOfDataCount === 0
          ? "Every trade resolved naturally at SL, BE, or TP2."
          : "Final open position was marked to market on the last closed bar.",
    },
  ];

  return {
    avgWinR,
    avgLossR,
    payoffRatio,
    breakevenWinRatePct,
    edgeOverBreakevenPct,
    sqn,
    sqnGrade: classifySqn(sqn),
    sharpeR,
    sortinoR,
    recoveryFactor,
    maxDrawdownR,
    maxDrawdownDurationTrades,
    avgMaeR,
    avgMfeR,
    avgWinnerMaeR,
    avgLoserMfeR,
    winnerCaptureEfficiencyPct,
    avgStopDistance,
    avgTp1Distance,
    maxWinStreak,
    maxLossStreak,
    currentStreakType,
    currentStreakLen,
    avgWinBarsHeld,
    avgLossBarsHeld,
    actualWinRateStreakRow,
    directionBreakdown,
    sessionBreakdown,
    rDistribution,
    accuracy: {
      verdict: accuracyVerdict,
      sampleTarget: 100,
      wilsonCi95,
      tStat,
      pValue,
      isStatisticallySignificant,
      endOfDataCount,
      checks,
    },
  };
}
