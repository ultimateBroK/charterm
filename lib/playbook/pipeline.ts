/**
 * 8-stage Price Action Playbook pipeline.
 * Turns playbook sections 2-12 into a structured decision funnel on live bars.
 */
import type { OhlcBar } from "@/lib/forex/analyze";
import {
  analyzePriceAction,
  type PriceActionAnalysis,
  type PriceActionStructure,
} from "@/lib/forex/price-action";
import { analyzeSmc, type SmcAnalysisExtended } from "@/lib/forex/smc/run";
import type { FvgZone, OrderBlockZone, StructureEvent } from "@/lib/forex/smc/types";
import {
  scorePriceActionSetup,
  type PriceActionScorecardResult,
  type ZoneFreshness,
} from "@/lib/forex/price-action-scorecard";
import {
  calculateLossPerLot,
  FOREX_PAIRS,
} from "@/lib/forex/instruments";
import { getAssetContractSpec } from "@/lib/market/contract-spec";
import {
  ICT_KILLZONES,
  convertNyWindowToVn,
  getNyDstInfo,
  isInSessionWindow,
  type SessionWindow,
} from "@/lib/forex/sessions";
import { activeSilverBullets, SILVER_BULLET_WINDOWS } from "@/lib/forex/sessions/silver-bullet";
import {
  currenciesForPair,
  isNewsSuppressed,
  type NewsEventLite,
} from "@/lib/signals/news-window";
import {
  computeFixedAPlusLevels,
  computeRiskBasedLotSize,
  generatePriceActionSignal,
  SETUP_METADATA,
  type ExecutionModel,
  type PriceActionSetupType,
  type PriceActionSignal,
} from "@/lib/signals/price-action-engine";
import {
  runPriceActionBacktest,
  type PriceActionBacktestResult,
} from "@/lib/signals/price-action-backtester";
import { computeAuditAnalytics } from "@/lib/signals/backtest-analytics";
import {
  DEFAULT_PRICE_ACTION_STRATEGIES,
  type CandidateSetup,
  type PriceActionSetupContext,
} from "@/lib/signals/setups";
import type {
  DcaHazardRow,
  DcaHazardTableResult,
  DcaTailScenarioRow,
  LosingStreakProbabilityRow,
  PlaybookAuditStageDetail,
  PlaybookCandleStageDetail,
  PlaybookExecutionModelComparison,
  PlaybookKillzoneWindowStatus,
  PlaybookMetricItem,
  PlaybookPipelineInput,
  PlaybookPoiStageDetail,
  PlaybookPoiZoneItem,
  PlaybookScorecardStageDetail,
  PlaybookSetupEvaluationRow,
  PlaybookSetupStageDetail,
  PlaybookSilverBulletStatus,
  PlaybookSizingStageDetail,
  PlaybookStageReport,
  PlaybookStageStatus,
  PlaybookStructureStageDetail,
  PlaybookTelemetryReport,
  PlaybookTimingStageDetail,
  PlaybookTopVerdict,
  SopChecklistQuestion,
  StopPlacementOption,
  StructureBreakChecklistItem,
} from "./types";

const CORE_SETUPS: Array<Exclude<PriceActionSetupType, "none">> = [
  "trend_pullback",
  "breakout_retest",
  "liquidity_sweep_reversal",
  "range_fade",
  "false_breakout",
  "smc_a_sequence",
];

const EXECUTION_MODELS: ExecutionModel[] = ["confirmation", "retest", "limit_ce"];

/** Published Section 8.4 probabilities of at least one losing streak in 100 trades. */
export const LOSING_STREAK_TABLE: LosingStreakProbabilityRow[] = [
  { winRatePct: 50, streak5Pct: 81.0, streak8Pct: 17.0, streak10Pct: 4.4, streak12Pct: 1.1 },
  { winRatePct: 45, streak5Pct: 92.0, streak8Pct: 30.7, streak10Pct: 10.1, streak12Pct: 3.1 },
  { winRatePct: 40, streak5Pct: 97.6, streak8Pct: 49.0, streak10Pct: 20.5, streak12Pct: 7.7 },
];

const SCREEN_RULES: Array<{ index: number; ruleVi: string; ruleEn: string }> = [
  { index: 1, ruleVi: "Không có setup đủ điểm thì không có lệnh.", ruleEn: "No qualified score, no trade." },
  { index: 2, ruleVi: "Kiểm tra khung lớn trước mọi quyết định.", ruleEn: "Check the higher timeframe before every decision." },
  { index: 3, ruleVi: "Xác định điểm sai trước, đặt stop sau, tính lot cuối cùng.", ruleEn: "Invalidation first, stop second, size last." },
  { index: 4, ruleVi: "R:R tối thiểu 2.0. Không đủ thì bỏ.", ruleEn: "Minimum R:R is 2.0. Otherwise skip." },
  { index: 5, ruleVi: "Rủi ro cố định 0.25% đến 0.50% mỗi lệnh.", ruleEn: "Fixed risk of 0.25% to 0.50% per trade." },
  { index: 6, ruleVi: "Không dời stop ra xa. Không bao giờ.", ruleEn: "Never move a stop further away." },
  { index: 7, ruleVi: "Hai lệnh thua thì đóng máy trong ngày.", ruleEn: "Two losses and the platform closes for the day." },
  { index: 8, ruleVi: "Không đuổi giá. Không nhồi lệnh theo cảm xúc.", ruleEn: "Do not chase. Do not average down on emotion." },
  { index: 9, ruleVi: "Ghi nhật ký trước khi tắt máy.", ruleEn: "Write the journal before shutting down." },
  { index: 10, ruleVi: "Bảo toàn vốn là công việc. Lợi nhuận là hệ quả.", ruleEn: "Capital preservation is the job. Profit is the consequence." },
];

const KILLZONE_NOTE: Record<string, { noteVi: string; noteEn: string }> = {
  asia: {
    noteVi: "Biên độ hẹp, hay tạo đỉnh/đáy phiên Á.",
    noteEn: "Narrow range. Often prints the Asia session high and low.",
  },
  london_kz: {
    noteVi: "Cửa sổ mạnh nhất buổi chiều giờ Việt Nam.",
    noteEn: "Strongest afternoon window in Vietnam hours.",
  },
  ny_am: {
    noteVi: "Thanh khoản cao nhất. Tin Mỹ thường ra ở đây.",
    noteEn: "Highest liquidity. US data usually prints here.",
  },
  london_close: {
    noteVi: "Hay đảo chiều cuối phiên Âu.",
    noteEn: "Reversals are common into the London close.",
  },
  ny_lunch: {
    noteVi: "Nghỉ trưa New York. Không phải cửa sổ vào lệnh.",
    noteEn: "New York lunch. Not an entry window.",
  },
  ny_pm: {
    noteVi: "Thanh khoản mỏng. Chỉ quản lý lệnh cũ.",
    noteEn: "Thin liquidity. Manage existing trades only.",
  },
};

export type DcaHazardOptions = {
  symbol: string;
  direction: "buy" | "sell";
  accountBalance: number;
  riskPercent: number;
  entryPrice: number;
  stopDistance: number;
  /** Price distance between equal-lot adds. Gold example in section 8.7 uses 10. */
  dcaStep?: number;
  /** Override the planned lot. Omit to size from risk / stop. */
  lotPerEntry?: number;
  maxAdds?: number;
};

function resolveDecimals(symbol: string): number {
  const clean = symbol.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const pair = (FOREX_PAIRS as Record<string, { decimals?: number }>)[clean];
  if (typeof pair?.decimals === "number") return pair.decimals;
  if (clean.includes("JPY")) return 3;
  if (clean.includes("XAU") || clean.includes("BTC")) return 2;
  return 5;
}

function fmt(n: number, decimals: number): string {
  if (!Number.isFinite(n)) return "n/a";
  return n.toFixed(decimals);
}

function fmtPct(n: number): string {
  if (!Number.isFinite(n)) return "n/a";
  return `${n.toFixed(1)}%`;
}

function clock(ts: number, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(ts));
}

function hmLabel(startMin: number, endMin: number): string {
  const pad = (m: number) => {
    const wrapped = ((m % 1440) + 1440) % 1440;
    const h = Math.floor(wrapped / 60);
    const min = wrapped % 60;
    return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
  };
  return `${pad(startMin)}-${pad(endMin === 1440 ? 0 : endMin)}`;
}

function structureLabel(structure: PriceActionStructure | undefined, bias: "bullish" | "bearish" | "neutral") {
  if (bias === "bullish" && structure?.higherHighs && structure.higherLows) {
    return { vi: "Tăng (HH + HL)", en: "Bullish (HH + HL)" };
  }
  if (bias === "bearish" && structure?.lowerHighs && structure.lowerLows) {
    return { vi: "Giảm (LH + LL)", en: "Bearish (LH + LL)" };
  }
  if (bias === "bullish") return { vi: "Tăng", en: "Bullish" };
  if (bias === "bearish") return { vi: "Giảm", en: "Bearish" };
  return { vi: "Đi ngang", en: "Range" };
}

function inferBias(
  pa: PriceActionAnalysis | null,
  smc: SmcAnalysisExtended | null,
): "bullish" | "bearish" | "neutral" {
  const last = smc?.structure[smc.structure.length - 1];
  if (last) return last.direction === "bull" ? "bullish" : "bearish";
  if (pa && pa.structure.bias !== "neutral") return pa.structure.bias;
  return "neutral";
}

function freshnessScore(freshness: ZoneFreshness): number {
  if (freshness === "untested") return 2;
  if (freshness === "tested_once") return 1;
  return 0;
}

function freshnessLabel(freshness: ZoneFreshness): { vi: string; en: string } {
  if (freshness === "untested") return { vi: "Chưa test (2 điểm)", en: "Untested (2 pts)" };
  if (freshness === "tested_once") return { vi: "Đã test 1 lần (1 điểm)", en: "Tested once (1 pt)" };
  return { vi: "Chạm 3+ lần (0 điểm, vùng yếu)", en: "Tested 3+ times (0 pts, weak zone)" };
}

function touchesAfter(bars: OhlcBar[], startIndex: number, low: number, high: number): number {
  let touches = 0;
  let inside = false;
  for (let i = Math.max(0, startIndex + 1); i < bars.length; i++) {
    const bar = bars[i]!;
    const hit = bar.low <= high && bar.high >= low;
    if (hit && !inside) touches += 1;
    inside = hit;
  }
  return touches;
}

function freshnessFromTouches(count: number): ZoneFreshness {
  if (count <= 0) return "untested";
  if (count === 1) return "tested_once";
  return "tested_multiple";
}

function roundStep(symbol: string, price: number): number {
  const spec = getAssetContractSpec(symbol);
  if (spec.category === "gold") return price >= 1000 ? 50 : 10;
  if (spec.category === "crypto") return price >= 10000 ? 1000 : 100;
  if (symbol.toUpperCase().includes("JPY")) return 0.5;
  if (spec.category === "forex") return 0.005;
  if (spec.category === "index") return 50;
  return Math.max(price * 0.005, 1);
}

function nearestRoundNumbers(price: number, step: number): number[] {
  if (!(step > 0) || !(price > 0)) return [];
  const base = Math.round(price / step) * step;
  return [-1, 0, 1].map((k) => Number((base + k * step).toFixed(5)));
}

function previousDayExtremes(bars: OhlcBar[], fallback: number): { pdh: number; pdl: number } {
  if (bars.length === 0) return { pdh: fallback, pdl: fallback };
  const lastDay = Math.floor(bars[bars.length - 1]!.timestamp / 86_400_000);
  const prior = bars.filter((b) => Math.floor(b.timestamp / 86_400_000) < lastDay);
  const pool = prior.length > 0 ? prior : bars.slice(0, -1);
  if (pool.length === 0) {
    return {
      pdh: Math.max(...bars.map((b) => b.high)),
      pdl: Math.min(...bars.map((b) => b.low)),
    };
  }
  const priorDay = Math.floor(pool[pool.length - 1]!.timestamp / 86_400_000);
  const dayBars = prior.length > 0 ? pool.filter((b) => Math.floor(b.timestamp / 86_400_000) === priorDay) : pool;
  return {
    pdh: Math.max(...dayBars.map((b) => b.high)),
    pdl: Math.min(...dayBars.map((b) => b.low)),
  };
}

function rangesOverlap(aLow: number, aHigh: number, bLow: number, bHigh: number): boolean {
  return aLow <= bHigh && bLow <= aHigh;
}

function zeroBacktest(symbol: string, balance: number, candles: number): PriceActionBacktestResult {
  return {
    symbol,
    totalCandles: candles,
    initialBalance: balance,
    finalBalance: balance,
    totalPnlUsd: 0,
    totalPnlR: 0,
    returnPct: 0,
    totalTrades: 0,
    winTrades: 0,
    lossTrades: 0,
    winRate: 0,
    lossRate: 0,
    avgWinR: 0,
    expectancyR: 0,
    profitFactor: 0,
    maxDrawdownPct: 0,
    maxDrawdownUsd: 0,
    avgMaePoints: 0,
    avgMfePoints: 0,
    avgBarsHeld: 0,
    gradeDistribution: { gradeA: 0, gradeB: 0, gradeC: 0, skippedTrades: 0 },
    setupBreakdown: [],
    equityCurve: [],
    trades: [],
  };
}

function lossAtPrice(
  symbol: string,
  direction: "buy" | "sell",
  entries: number[],
  lot: number,
  adversePrice: number,
): number {
  let loss = 0;
  for (const entry of entries) {
    const worse =
      direction === "buy" ? Math.min(adversePrice, entry) : Math.max(adversePrice, entry);
    const perLot = calculateLossPerLot(symbol, entry, worse).lossPerLot;
    loss += perLot * lot;
  }
  return Number(loss.toFixed(2));
}

/**
 * Section 8.7: equal-lot adds against the position, stop kept a fixed distance
 * beyond the latest entry. Shows how 0.5% planned risk becomes a multi-percent loss.
 */
export function buildDcaHazardTable(opts: DcaHazardOptions): DcaHazardTableResult {
  const symbol = opts.symbol.toUpperCase();
  const direction = opts.direction === "sell" ? "sell" : "buy";
  const accountBalance = opts.accountBalance > 0 ? opts.accountBalance : 10_000;
  const riskPercent = opts.riskPercent > 0 ? opts.riskPercent : 0.5;
  const entryPrice = opts.entryPrice;
  const stopDistance = Math.abs(opts.stopDistance) > 0 ? Math.abs(opts.stopDistance) : Math.max(entryPrice * 0.002, 0.0001);
  const spec = getAssetContractSpec(symbol);
  const dcaStep = opts.dcaStep && opts.dcaStep > 0 ? opts.dcaStep : stopDistance * 0.625;
  const maxAdds = Math.min(8, Math.max(1, opts.maxAdds ?? 5));
  const plannedStop = direction === "buy" ? entryPrice - stopDistance : entryPrice + stopDistance;
  const lossPerLot = calculateLossPerLot(symbol, entryPrice, plannedStop).lossPerLot;
  const riskUsd = (accountBalance * riskPercent) / 100;
  const sized =
    typeof opts.lotPerEntry === "number" && opts.lotPerEntry > 0
      ? opts.lotPerEntry
      : lossPerLot > 0
        ? Math.max(0.01, Math.round((riskUsd / lossPerLot) * 1000) / 1000)
        : 0.01;

  const rows: DcaHazardRow[] = [];
  for (let n = 1; n <= maxAdds; n++) {
    const entries = Array.from({ length: n }, (_, i) =>
      direction === "buy" ? entryPrice - i * dcaStep : entryPrice + i * dcaStep,
    );
    const latest = entries[entries.length - 1]!;
    const average = entries.reduce((s, p) => s + p, 0) / n;
    const stop = direction === "buy" ? latest - stopDistance : latest + stopDistance;
    const lossUsd = lossAtPrice(symbol, direction, entries, sized, stop);
    const accountLossPct = (lossUsd / accountBalance) * 100;
    rows.push({
      entryCount: n,
      labelVi: n === 1 ? "1 (kế hoạch)" : String(n),
      labelEn: n === 1 ? "1 (plan)" : String(n),
      latestEntryPrice: latest,
      totalLots: Number((n * sized).toFixed(3)),
      averageEntryPrice: average,
      stopPrice: stop,
      lossAtStopUsd: lossUsd,
      accountLossPct: Number(accountLossPct.toFixed(2)),
      exceedsDailyGuard: accountLossPct > riskPercent + 0.05,
    });
  }

  const tailScenarios: DcaTailScenarioRow[] = [];
  const nearGap = Math.max(dcaStep * 2, stopDistance * 1.25);
  const deepGap = Math.max(dcaStep * 5, stopDistance * 3);
  for (const n of [3, 4, 5].filter((count) => count <= maxAdds)) {
    const row = rows[n - 1]!;
    for (const [gap, tagVi, tagEn] of [
      [nearGap, "trượt nhẹ qua stop", "slips just through the stop"],
      [deepGap, "gap tin, đi sâu qua stop", "news gap runs through the stop"],
    ] as const) {
      const adverse = direction === "buy" ? row.stopPrice - gap : row.stopPrice + gap;
      const entries = Array.from({ length: n }, (_, i) =>
        direction === "buy" ? entryPrice - i * dcaStep : entryPrice + i * dcaStep,
      );
      const lossUsd = lossAtPrice(symbol, direction, entries, sized, adverse);
      tailScenarios.push({
        entryCount: n,
        scenarioVi: `Nhồi ${n} lần, ${tagVi}`,
        scenarioEn: `${n} adds, ${tagEn}`,
        adversePrice: adverse,
        lossUsd,
        accountLossPct: Number(((lossUsd / accountBalance) * 100).toFixed(2)),
      });
    }
  }

  return {
    symbol,
    direction,
    accountBalance,
    plannedRiskPercent: riskPercent,
    plannedRiskUsd: Number(riskUsd.toFixed(2)),
    initialEntryPrice: entryPrice,
    initialStopPrice: plannedStop,
    stopDistance,
    dcaStepDistance: dcaStep,
    lotPerEntry: sized,
    rows,
    tailScenarios,
  };
}

function buildStructureChecklist(
  event: StructureEvent | undefined,
  htfBias: "bullish" | "bearish" | "neutral",
  pa: PriceActionAnalysis | null,
  smc: SmcAnalysisExtended | null,
  bars: OhlcBar[],
): StructureBreakChecklistItem[] {
  const level = event?.level ?? null;
  const swingMatch =
    level != null &&
    (smc?.swings.some((s) => Math.abs(s.level - level) <= Math.max(Math.abs(level) * 0.0005, 1e-8)) ?? false);
  const aligned =
    event?.type === "bos" &&
    ((event.direction === "bull" && htfBias !== "bearish") ||
      (event.direction === "bear" && htfBias !== "bullish"));
  const displacement = Boolean(event?.displacement || pa?.lastCandle.isDisplacement);
  const breakBar = event ? bars[event.brokenIndex] : undefined;
  const closedThrough = Boolean(
    breakBar &&
      level != null &&
      (event?.direction === "bull" ? breakBar.close > level : breakBar.close < level),
  );
  const liquidityKnown = Boolean(smc?.drawOnLiquidity?.bsl || smc?.drawOnLiquidity?.ssl || (smc?.liquidity.length ?? 0) > 0);

  return [
    {
      id: "significant_swing",
      questionVi: "Mức bị phá có phải swing quan trọng?",
      questionEn: "Is the broken level a meaningful swing?",
      passed: swingMatch,
      detailVi: swingMatch ? "Mức phá trùng một swing đã đánh dấu." : "Chưa thấy swing tương ứng với mức phá.",
      detailEn: swingMatch ? "The broken level matches a marked swing." : "No marked swing lines up with the break.",
    },
    {
      id: "with_primary",
      questionVi: "Cú phá có thuận cấu trúc chính?",
      questionEn: "Does the break agree with the primary structure?",
      passed: aligned,
      detailVi: aligned ? "BOS thuận khung lớn." : "CHoCH/MSS hoặc ngược khung lớn: cảnh báo, chưa phải tiếp diễn.",
      detailEn: aligned ? "BOS agrees with the higher timeframe." : "CHoCH/MSS or counter-trend: a warning, not continuation.",
    },
    {
      id: "displacement",
      questionVi: "Có displacement rõ ràng?",
      questionEn: "Is there clear displacement?",
      passed: displacement,
      detailVi: displacement ? "Nến phá có biên độ xung lực." : "Phá yếu, chưa thấy dòng lệnh tổ chức.",
      detailEn: displacement ? "The break candle has impulse range." : "Weak break. No institutional impulse yet.",
    },
    {
      id: "close_through",
      questionVi: "Có đóng cửa qua mức, hay chỉ là bóng?",
      questionEn: "Did price close through the level, or only wick it?",
      passed: closedThrough,
      detailVi: closedThrough ? "Đóng cửa qua mức." : "Chưa có đóng cửa xác nhận qua mức.",
      detailEn: closedThrough ? "Close is through the level." : "No confirming close through the level.",
    },
    {
      id: "liquidity_location",
      questionVi: "Thanh khoản nằm ở đâu so với cú phá?",
      questionEn: "Where does liquidity sit relative to the break?",
      passed: liquidityKnown,
      detailVi: liquidityKnown ? "Đã có BSL/SSL hoặc pool thanh khoản để làm mục tiêu." : "Chưa xác định được thanh khoản đối diện.",
      detailEn: liquidityKnown ? "A BSL/SSL or liquidity pool is available as a target." : "Opposing liquidity is not identified.",
    },
  ];
}

interface PoiCandidate {
  zone: PlaybookPoiZoneItem;
  originIndex: number;
}

function refinedObBounds(ob: OrderBlockZone, atr: number): { low: number; high: number; midpoint: number } | null {
  const fullSpan = ob.top - ob.bottom;
  if (!(fullSpan > 0)) return null;
  if (atr > 0 && fullSpan > atr * 2.6) {
    if (ob.bodyBottom != null && ob.bodyTop != null) {
      const bodyLow = Math.min(ob.bodyBottom, ob.bodyTop);
      const bodyHigh = Math.max(ob.bodyBottom, ob.bodyTop);
      const bodySpan = bodyHigh - bodyLow;
      if (bodySpan >= atr * 0.15 && bodySpan <= atr * 2.8) {
        return {
          low: bodyLow,
          high: bodyHigh,
          midpoint: ob.meanThreshold || (bodyLow + bodyHigh) / 2,
        };
      }
    }
    if (fullSpan > atr * 3.4) return null;
  }
  return {
    low: ob.bottom,
    high: ob.top,
    midpoint: ob.meanThreshold || (ob.bottom + ob.top) / 2,
  };
}

function poiKindPriority(kind: PlaybookPoiZoneItem["kind"]): number {
  if (kind === "OB_FVG_CONFLUENCE") return 3;
  if (kind === "OB") return 2;
  if (kind === "FVG") return 1;
  return 0;
}

function deduplicateAreaPoiCandidates(candidates: PoiCandidate[], atr: number): PlaybookPoiZoneItem[] {
  const ordered = [...candidates].sort((a, b) => {
    const prioDiff = poiKindPriority(b.zone.kind) - poiKindPriority(a.zone.kind);
    if (prioDiff !== 0) return prioDiff;
    const freshDiff = b.zone.freshnessScore - a.zone.freshnessScore;
    if (freshDiff !== 0) return freshDiff;
    const distDiff = a.zone.distancePoints - b.zone.distancePoints;
    if (distDiff !== 0) return distDiff;
    return b.originIndex - a.originIndex;
  });

  const gapMargin = atr > 0 ? atr * 0.25 : 0;
  const impulseGapMargin = atr > 0 ? atr * 0.6 : 0;
  const accepted: PoiCandidate[] = [];

  for (const item of ordered) {
    const isDuplicate = accepted.some((kept) => {
      if (kept.zone.direction !== item.zone.direction) return false;
      const overlapsWithMargin = rangesOverlap(
        kept.zone.low - gapMargin,
        kept.zone.high + gapMargin,
        item.zone.low,
        item.zone.high,
      );
      if (overlapsWithMargin) return true;
      const sameImpulse = Math.abs(kept.originIndex - item.originIndex) <= 2;
      if (sameImpulse && rangesOverlap(kept.zone.low - impulseGapMargin, kept.zone.high + impulseGapMargin, item.zone.low, item.zone.high)) {
        return true;
      }
      return false;
    });
    if (!isDuplicate) {
      accepted.push(item);
    }
  }

  return accepted.map((c) => c.zone);
}

function buildPoiZones(
  symbol: string,
  bars: OhlcBar[],
  smc: SmcAnalysisExtended | null,
  price: number,
  decimals: number,
  atr = 0,
): PlaybookPoiZoneItem[] {
  if (!smc) return [];
  const zones: PlaybookPoiZoneItem[] = [];
  const areaCandidates: PoiCandidate[] = [];
  const usableFvgs = smc.fvg.filter((f) => {
    if (f.inversion || f.mitigated) return false;
    const span = f.top - f.bottom;
    if (!(span > 0)) return false;
    if (atr > 0 && (span < atr * 0.12 || span > atr * 3.0)) return false;
    return true;
  });
  const activeObs = smc.orderBlocks.filter((o) => o.status === "active");

  const consumedFvg = new Set<number>();
  const consumedOb = new Set<number>();

  for (const ob of activeObs) {
    const obBounds = refinedObBounds(ob, atr);
    if (!obBounds) continue;
    const overlap = usableFvgs.find(
      (f) => f.direction === ob.direction && rangesOverlap(obBounds.low, obBounds.high, f.bottom, f.top),
    );
    if (!overlap) continue;
    consumedOb.add(ob.index);
    consumedFvg.add(overlap.index);

    let low = Math.min(obBounds.low, overlap.bottom);
    let high = Math.max(obBounds.high, overlap.top);
    if (atr > 0 && high - low > atr * 2.4) {
      if (ob.bodyBottom != null && ob.bodyTop != null) {
        const bodyLow = Math.min(ob.bodyBottom, ob.bodyTop);
        const bodyHigh = Math.max(ob.bodyBottom, ob.bodyTop);
        if (rangesOverlap(bodyLow, bodyHigh, overlap.bottom, overlap.top)) {
          low = Math.min(bodyLow, overlap.bottom);
          high = Math.max(bodyHigh, overlap.top);
        } else {
          low = overlap.bottom;
          high = overlap.top;
        }
      } else {
        low = overlap.bottom;
        high = overlap.top;
      }
    }

    for (const extraFvg of usableFvgs) {
      if (extraFvg.direction === ob.direction && rangesOverlap(low, high, extraFvg.bottom, extraFvg.top)) {
        consumedFvg.add(extraFvg.index);
      }
    }

    const originIndex = Math.max(ob.index, overlap.index);
    const touches = touchesAfter(bars, originIndex, low, high);
    const freshness = freshnessFromTouches(touches);
    const labels = freshnessLabel(freshness);
    const originTimestamp = Math.min(
      ob.timestamp ?? Infinity,
      overlap.timestamp ?? Infinity,
    );
    areaCandidates.push({
      originIndex,
      zone: {
        id: `confluence-${ob.index}-${overlap.index}`,
        kind: "OB_FVG_CONFLUENCE",
        direction: ob.direction,
        labelVi: "Hợp lưu OB + FVG",
        labelEn: "OB + FVG confluence",
        low,
        high,
        midpoint: (obBounds.midpoint + overlap.ce) / 2,
        freshness,
        freshnessScore: freshnessScore(freshness),
        freshnessLabelVi: labels.vi,
        freshnessLabelEn: labels.en,
        distancePoints: Math.min(Math.abs(price - low), Math.abs(price - high), Math.abs(price - (low + high) / 2)),
        noteVi: "Ưu tiên limit tại CE 50% khi OB nằm cạnh FVG còn hiệu lực (Mục 4.3, 6.6).",
        noteEn: "Prefer a limit at the 50% CE when an active OB sits on a live FVG (Sections 4.3, 6.6).",
        originTimestamp: Number.isFinite(originTimestamp) ? originTimestamp : undefined,
        mitigated: false,
      },
    });
  }

  for (const ob of activeObs) {
    if (consumedOb.has(ob.index)) continue;
    const obBounds = refinedObBounds(ob, atr);
    if (!obBounds) continue;
    const touches = touchesAfter(bars, ob.index, obBounds.low, obBounds.high);
    const freshness = touches === 0 ? "untested" : freshnessFromTouches(touches);
    const labels = freshnessLabel(freshness);
    areaCandidates.push({
      originIndex: ob.index,
      zone: zoneFromOb(ob, obBounds, freshness, labels, price),
    });
  }

  for (const fvg of usableFvgs) {
    if (consumedFvg.has(fvg.index)) continue;
    const touches = touchesAfter(bars, fvg.index, fvg.bottom, fvg.top);
    const freshness = freshnessFromTouches(touches);
    const labels = freshnessLabel(freshness);
    areaCandidates.push({
      originIndex: fvg.index,
      zone: zoneFromFvg(fvg, freshness, labels, price),
    });
  }

  zones.push(...deduplicateAreaPoiCandidates(areaCandidates, atr));

  const { pdh, pdl } = previousDayExtremes(bars, price);
  for (const [id, level, labelVi, labelEn] of [
    ["pdh", pdh, "Đỉnh ngày trước (PDH)", "Prior day high (PDH)"],
    ["pdl", pdl, "Đáy ngày trước (PDL)", "Prior day low (PDL)"],
  ] as const) {
    const touches = touchesAfter(bars, 0, level, level);
    const freshness = freshnessFromTouches(touches);
    const labels = freshnessLabel(freshness);
    zones.push({
      id,
      kind: "PDH_PDL",
      direction: "neutral",
      labelVi,
      labelEn,
      low: level,
      high: level,
      midpoint: level,
      freshness,
      freshnessScore: freshnessScore(freshness),
      freshnessLabelVi: labels.vi,
      freshnessLabelEn: labels.en,
      distancePoints: Math.abs(price - level),
      noteVi: "Nhịp săn trong ngày kinh điển (Mục 4.2).",
      noteEn: "Classic intraday liquidity raid (Section 4.2).",
    });
  }

  for (const level of nearestRoundNumbers(price, roundStep(symbol, price))) {
    const touches = touchesAfter(bars, 0, level, level);
    const freshness = freshnessFromTouches(touches);
    const labels = freshnessLabel(freshness);
    zones.push({
      id: `round-${level}`,
      kind: "ROUND_NUMBER",
      direction: "neutral",
      labelVi: `Số tròn ${fmt(level, decimals)}`,
      labelEn: `Round number ${fmt(level, decimals)}`,
      low: level,
      high: level,
      midpoint: level,
      freshness,
      freshnessScore: freshnessScore(freshness),
      freshnessLabelVi: labels.vi,
      freshnessLabelEn: labels.en,
      distancePoints: Math.abs(price - level),
      noteVi: "Lệnh dừng và chốt lời tập trung ở số tròn (Osler, Mục 4.2).",
      noteEn: "Stops and targets cluster at round numbers (Osler, Section 4.2).",
    });
  }

  const pools = [...smc.liquidity].sort((a, b) => Math.abs(a.level - price) - Math.abs(b.level - price)).slice(0, 2);
  for (const pool of pools) {
    const freshness: ZoneFreshness = pool.swept ? "tested_multiple" : "untested";
    const labels = freshnessLabel(freshness);
    zones.push({
      id: `liq-${pool.side}-${pool.level}`,
      kind: "LIQUIDITY_POOL",
      direction: pool.side === "buy_side" ? "bear" : "bull",
      labelVi: pool.side === "buy_side" ? "Draw on Liquidity BSL" : "Draw on Liquidity SSL",
      labelEn: pool.side === "buy_side" ? "Draw on Liquidity BSL" : "Draw on Liquidity SSL",
      low: pool.level,
      high: pool.level,
      midpoint: pool.level,
      freshness,
      freshnessScore: freshnessScore(freshness),
      freshnessLabelVi: labels.vi,
      freshnessLabelEn: labels.en,
      distancePoints: Math.abs(price - pool.level),
      noteVi: pool.swept ? "Đã quét. Hết vai trò nam châm." : "Chưa quét. Mục tiêu hút thanh khoản.",
      noteEn: pool.swept ? "Already swept. Magnet role is done." : "Unswept. Liquidity draw target.",
    });
  }

  return zones
    .sort((a, b) => a.distancePoints - b.distancePoints || b.freshnessScore - a.freshnessScore)
    .slice(0, 7);
}

function zoneFromOb(
  ob: OrderBlockZone,
  bounds: { low: number; high: number; midpoint: number },
  freshness: ZoneFreshness,
  labels: { vi: string; en: string },
  price: number,
): PlaybookPoiZoneItem {
  return {
    id: `ob-${ob.index}`,
    kind: "OB",
    direction: ob.direction,
    labelVi: ob.direction === "bull" ? "Order Block cầu" : "Order Block cung",
    labelEn: ob.direction === "bull" ? "Demand order block" : "Supply order block",
    low: bounds.low,
    high: bounds.high,
    midpoint: bounds.midpoint,
    freshness,
    freshnessScore: freshnessScore(freshness),
    freshnessLabelVi: labels.vi,
    freshnessLabelEn: labels.en,
    distancePoints: Math.abs(price - bounds.midpoint),
    noteVi: "Vô hiệu khi đóng cửa xuyên quá Mean Threshold 50% (Mục 4.3).",
    noteEn: "Invalid once price closes through the 50% mean threshold (Section 4.3).",
    originTimestamp: ob.timestamp,
    endTimestamp: ob.mitigatedTimestamp,
    mitigated: ob.status !== "active",
  };
}

function zoneFromFvg(
  fvg: FvgZone,
  freshness: ZoneFreshness,
  labels: { vi: string; en: string },
  price: number,
): PlaybookPoiZoneItem {
  return {
    id: `fvg-${fvg.index}`,
    kind: "FVG",
    direction: fvg.direction,
    labelVi: fvg.direction === "bull" ? "FVG tăng, CE 50%" : "FVG giảm, CE 50%",
    labelEn: fvg.direction === "bull" ? "Bullish FVG, 50% CE" : "Bearish FVG, 50% CE",
    low: fvg.bottom,
    high: fvg.top,
    midpoint: fvg.ce,
    freshness,
    freshnessScore: freshnessScore(freshness),
    freshnessLabelVi: labels.vi,
    freshnessLabelEn: labels.en,
    distancePoints: Math.abs(price - fvg.ce),
    noteVi: "Ưu tiên limit tại CE. Hết hiệu lực khi lấp đầy và đóng cửa qua vùng.",
    noteEn: "Prefer a limit at CE. Invalid after a full fill and a close through the gap.",
    originTimestamp: fvg.timestamp,
    endTimestamp: fvg.mitigatedTimestamp,
    mitigated: fvg.mitigated,
  };
}

function buildSetupContext(
  bars: OhlcBar[],
  pa: PriceActionAnalysis,
  smc: SmcAnalysisExtended,
  htfBias: "bullish" | "bearish" | "neutral",
  executionModel: ExecutionModel,
  decimals: number,
): PriceActionSetupContext {
  const signalCandle = bars[bars.length - 1]!;
  const prevBar = bars[bars.length - 2] ?? signalCandle;
  const atr = pa.lastCandle.atr > 0 ? pa.lastCandle.atr : Math.abs(signalCandle.high - signalCandle.low) || 1;
  const atrBuffer = Math.max(atr * 0.15, Number((1 / 10 ** Math.max(decimals - 1, 0)).toFixed(decimals)));
  const recent = bars.slice(-20);
  const recentHigh = Math.max(...recent.map((b) => b.high));
  const recentLow = Math.min(...recent.map((b) => b.low));
  const priorRangeBars = bars.length > 1 ? bars.slice(-21, -1) : recent;
  const priorRangeHigh = Math.max(...priorRangeBars.map((b) => b.high));
  const priorRangeLow = Math.min(...priorRangeBars.map((b) => b.low));
  const priorTrapBars = bars.length > 2 ? bars.slice(-22, -2) : priorRangeBars;
  const priorTrapHigh = Math.max(...priorTrapBars.map((b) => b.high));
  const priorTrapLow = Math.min(...priorTrapBars.map((b) => b.low));
  return {
    signalCandle,
    prevBar,
    confirmedBars: bars,
    atr,
    atrBuffer,
    decimals,
    executionModel,
    htfBias,
    recentHigh,
    recentLow,
    priorRangeHigh,
    priorRangeLow,
    priorTrapHigh,
    priorTrapLow,
    bslTarget: smc.drawOnLiquidity?.bsl?.level ?? recentHigh,
    sslTarget: smc.drawOnLiquidity?.ssl?.level ?? recentLow,
    activeBullFvgs: smc.fvg.filter((f) => f.direction === "bull" && !f.inversion && !f.mitigated),
    activeBearFvgs: smc.fvg.filter((f) => f.direction === "bear" && !f.inversion && !f.mitigated),
    activeBullObs: smc.orderBlocks.filter((o) => o.direction === "bull" && o.status === "active"),
    activeBearObs: smc.orderBlocks.filter((o) => o.direction === "bear" && o.status === "active"),
    hasLowSweep: pa.sweeps.some((s) => s.type === "sweep_low") || smc.liquidity.some((l) => l.side === "sell_side" && l.swept),
    hasHighSweep: pa.sweeps.some((s) => s.type === "sweep_high") || smc.liquidity.some((l) => l.side === "buy_side" && l.swept),
    hasBullMss: smc.structure.slice(-3).some((s) => s.direction === "bull" && (s.type === "mss" || s.type === "choch")),
    hasBearMss: smc.structure.slice(-3).some((s) => s.direction === "bear" && (s.type === "mss" || s.type === "choch")),
    ltfPa: pa,
    ltfSmc: smc,
  };
}

function stopOptions(input: {
  symbol: string;
  direction: "buy" | "sell";
  entry: number;
  structuralStop: number;
  wick: number;
  poiEdge: number;
  atr: number;
  tp1: number;
  riskUsd: number;
  decimals: number;
}): StopPlacementOption[] {
  const sign = input.direction === "buy" ? -1 : 1;
  const specs: Array<Omit<StopPlacementOption, "lotSize" | "rrToTp1" | "stopDistance"> & { stopPrice: number }> = [
    {
      id: "structure",
      nameVi: "Theo cấu trúc",
      nameEn: "Beyond structure",
      formulaVi: "Ngoài swing gần nhất + đệm ATR",
      formulaEn: "Beyond the nearest swing plus an ATR buffer",
      stopPrice: input.structuralStop,
    },
    {
      id: "atr",
      nameVi: "Theo 1.2 x ATR",
      nameEn: "1.2 x ATR",
      formulaVi: "1.2 x ATR(14) khung vào lệnh",
      formulaEn: "1.2 x ATR(14) of the execution timeframe",
      stopPrice: input.entry + sign * input.atr * 1.2,
    },
    {
      id: "wick",
      nameVi: "Ngoài bóng nến",
      nameEn: "Beyond the signal wick",
      formulaVi: "Đỉnh/đáy bóng + 0.15 x ATR",
      formulaEn: "Beyond the wick plus 0.15 x ATR",
      stopPrice: input.wick + sign * input.atr * 0.15,
    },
    {
      id: "poi",
      nameVi: "Ngoài vùng POI",
      nameEn: "Beyond the POI",
      formulaVi: "Ngoài OB/FVG gốc",
      formulaEn: "Outside the origin OB/FVG",
      stopPrice: input.poiEdge,
    },
  ];
  return specs.map((spec) => {
    const stopDistance = Math.abs(input.entry - spec.stopPrice);
    const { lossPerLot } = calculateLossPerLot(input.symbol, input.entry, spec.stopPrice);
    const lotSize = lossPerLot > 0 ? Number(Math.max(0.01, Math.round((input.riskUsd / lossPerLot) * 1000) / 1000).toFixed(3)) : 0;
    const rrToTp1 = stopDistance > 0 ? Math.abs(input.tp1 - input.entry) / stopDistance : 0;
    return { ...spec, stopPrice: Number(spec.stopPrice.toFixed(input.decimals)), stopDistance, lotSize, rrToTp1: Number(rrToTp1.toFixed(2)) };
  });
}

function quickLotStops(symbol: string): number[] {
  const spec = getAssetContractSpec(symbol);
  if (spec.category === "gold") return [3, 5, 8, 12];
  if (spec.category === "crypto") return symbol.toUpperCase().includes("BTC") ? [200, 500, 800, 1200] : [20, 40, 80, 120];
  if (symbol.toUpperCase().includes("JPY")) return [0.1, 0.2, 0.3, 0.5];
  if (spec.category === "forex") return [0.001, 0.002, 0.003, 0.005];
  return [5, 10, 20, 40];
}

function metric(
  id: string,
  labelVi: string,
  labelEn: string,
  value: string,
  tone: PlaybookMetricItem["tone"] = "neutral",
  subvalueVi?: string,
  subvalueEn?: string,
): PlaybookMetricItem {
  return { id, labelVi, labelEn, value, tone, subvalueVi, subvalueEn };
}

export function runPlaybookPipeline(input: PlaybookPipelineInput): PlaybookTelemetryReport {
  const symbol = (input.symbol || "XAUUSD").toUpperCase();
  const timeframe = (input.timeframe || "m5").toLowerCase();
  const htfTimeframe = (input.htfTimeframe || "h4").toLowerCase();
  const executionModel: ExecutionModel = input.executionModel ?? "limit_ce";
  const accountBalance = input.accountBalance && input.accountBalance > 0 ? input.accountBalance : 10_000;
  const riskPercent = input.riskPercent && input.riskPercent > 0 ? input.riskPercent : 0.5;
  const decimals = resolveDecimals(symbol);
  const ltfBars = (input.ltfBars ?? []).filter((b) => Number.isFinite(b.close));
  const htfBars = input.htfBars?.filter((b) => Number.isFinite(b.close));
  const now = input.now ?? (ltfBars.length ? ltfBars[ltfBars.length - 1]!.timestamp : Date.now());
  const calendarEvents = input.calendarEvents ?? [];

  const ltfPa = ltfBars.length >= 5 ? analyzePriceAction(ltfBars, decimals) : null;
  const htfPa = htfBars && htfBars.length >= 5 ? analyzePriceAction(htfBars, decimals) : null;
  const ltfSmc = ltfBars.length >= 5 ? analyzeSmc(ltfBars, { decimals, swingLength: 3, includeLiquidity: true, includePremiumDiscount: true }) : null;
  const htfSwing = htfBars ? Math.min(5, Math.max(2, Math.floor((htfBars.length - 1) / 3))) : 3;
  const htfSmc = htfBars && htfBars.length >= 5 ? analyzeSmc(htfBars, { decimals, swingLength: htfSwing, includePremiumDiscount: true }) : null;

  const signal = generatePriceActionSignal({
    symbol,
    ltfBars,
    htfBars,
    timeframe,
    htfTimeframe,
    accountBalance,
    riskPercent,
    executionModel,
    now,
    calendarEvents,
    decimals,
  });

  const includeBacktest = input.includeBacktest !== false;
  const backtestLtf = includeBacktest
    ? (input.backtestLtfBars?.length ? input.backtestLtfBars : ltfBars).filter((b) => Number.isFinite(b.close))
    : ltfBars;
  const backtestHtf = includeBacktest
    ? (input.backtestHtfBars?.length ? input.backtestHtfBars : htfBars)?.filter((b) => Number.isFinite(b.close))
    : htfBars;

  let backtest: PriceActionBacktestResult;
  try {
    backtest = includeBacktest && backtestLtf.length >= 20
      ? runPriceActionBacktest({
          symbol,
          ltfBars: backtestLtf,
          htfBars: backtestHtf,
          timeframe,
          htfTimeframe,
          initialBalance: accountBalance,
          riskPercent,
          executionModel,
          calendarEvents,
          requireKillzone: true,
          earlyBeR: 1.2,
          maxTrades: 100,
          decimals,
        })
      : zeroBacktest(symbol, accountBalance, backtestLtf.length);
  } catch {
    backtest = zeroBacktest(symbol, accountBalance, backtestLtf.length);
  }

  const price = ltfBars.length ? ltfBars[ltfBars.length - 1]!.close : 0;
  const htfBias = htfBars && htfBars.length >= 4 ? inferBias(htfPa, htfSmc) : inferBias(ltfPa, ltfSmc);
  const ltfBias = inferBias(ltfPa, ltfSmc);
  const htfLabels = structureLabel(htfPa?.structure, htfBias);
  const ltfLabels = structureLabel(ltfPa?.structure, ltfBias);
  const pd = ltfSmc?.premiumDiscount ?? htfSmc?.premiumDiscount ?? null;
  const rangeLow = pd?.dealingRangeLow ?? (ltfBars.length ? Math.min(...ltfBars.map((b) => b.low)) : 0);
  const rangeHigh = pd?.dealingRangeHigh ?? (ltfBars.length ? Math.max(...ltfBars.map((b) => b.high)) : 0);
  const range = rangeHigh - rangeLow;
  const equilibrium = pd?.equilibrium ?? (rangeLow + rangeHigh) / 2;
  const positionPct = pd ? pd.position * 100 : range > 0 ? ((price - rangeLow) / range) * 100 : 50;
  const zone: "discount" | "premium" | "equilibrium" =
    pd?.zone ?? (positionPct < 48 ? "discount" : positionPct > 52 ? "premium" : "equilibrium");
  const ote618 = pd?.levels.ote618 ?? equilibrium;
  const ote705 = pd?.levels.ote705 ?? equilibrium;
  const ote79 = pd?.levels.ote79 ?? equilibrium;
  const oteLow = Math.min(ote618, ote79);
  const oteHigh = Math.max(ote618, ote79);
  const inOte = price >= oteLow && price <= oteHigh && oteHigh > oteLow;
  const lastEvent = ltfSmc?.structure[ltfSmc.structure.length - 1];
  const lastBreakType: PlaybookStructureStageDetail["lastBreakType"] = !lastEvent
    ? "NONE"
    : lastEvent.type === "mss" || (lastEvent.type === "choch" && lastEvent.displacement && lastEvent.hasFvg)
      ? "MSS"
      : lastEvent.type === "choch"
        ? "CHoCH"
        : "BOS";
  const checklist = buildStructureChecklist(lastEvent, htfBias, ltfPa, ltfSmc, ltfBars);
  const checklistScore = checklist.filter((item) => item.passed).length;
  const zoneAdvice =
    zone === "discount"
      ? { vi: "Discount dưới 50%: ưu tiên mua, không bán giữa range.", en: "Discount below 50%: prefer buys. Do not sell the middle of the range." }
      : zone === "premium"
        ? { vi: "Premium trên 50%: ưu tiên bán, không mua vì một nến lực.", en: "Premium above 50%: prefer sells. Do not buy just because a candle is large." }
        : { vi: "Quanh Equilibrium 50%: chưa có lợi thế vị trí.", en: "Around the 50% equilibrium: location has no edge yet." };

  const stage1: PlaybookStructureStageDetail = {
    htfTimeframe,
    ltfTimeframe: timeframe,
    htfBias,
    ltfBias,
    htfStructureLabelVi: htfLabels.vi,
    htfStructureLabelEn: htfLabels.en,
    ltfStructureLabelVi: ltfLabels.vi,
    ltfStructureLabelEn: ltfLabels.en,
    lastBreakType,
    lastBreakDirection: lastEvent?.direction ?? "none",
    lastBreakLevel: lastEvent?.level ?? null,
    lastBreakOriginTimestamp:
      lastEvent != null ? (ltfBars[lastEvent.swingIndex]?.timestamp ?? null) : null,
    lastBreakTimestamp:
      lastEvent != null ? (ltfBars[lastEvent.brokenIndex]?.timestamp ?? null) : null,
    dealingRangeLow: rangeLow,
    dealingRangeHigh: rangeHigh,
    equilibrium,
    currentPrice: price,
    positionInRangePct: Number(positionPct.toFixed(1)),
    zone,
    zoneRecommendationVi: zoneAdvice.vi,
    zoneRecommendationEn: zoneAdvice.en,
    ote618,
    ote705,
    ote79,
    inOteZone: inOte,
    structureChecklistScore: checklistScore,
    structureChecklist: checklist,
  };

  const atrForPoi =
    ltfPa?.lastCandle?.atr ??
    (ltfBars.length
      ? ltfBars.slice(-14).reduce((sum, b) => sum + (b.high - b.low), 0) / Math.min(14, ltfBars.length)
      : 0);
  const poiZones = buildPoiZones(symbol, ltfBars, ltfSmc, price, decimals, atrForPoi);
  const extremes = previousDayExtremes(ltfBars, price);
  const sweeps = ltfPa?.sweeps ?? [];
  const latestSweep = sweeps[sweeps.length - 1];
  const bestFreshness: ZoneFreshness = poiZones.some((z) => z.freshness === "untested")
    ? "untested"
    : poiZones.some((z) => z.freshness === "tested_once")
      ? "tested_once"
      : "tested_multiple";
  const stage2: PlaybookPoiStageDetail = {
    activeZones: poiZones,
    totalZonesCount: poiZones.length,
    pdh: extremes.pdh,
    pdl: extremes.pdl,
    nearestRoundNumbers: nearestRoundNumbers(price, roundStep(symbol, price)),
    bslTarget: ltfSmc?.drawOnLiquidity?.bsl?.level ?? (ltfBars.length ? Math.max(...ltfBars.slice(-20).map((b) => b.high)) : price),
    sslTarget: ltfSmc?.drawOnLiquidity?.ssl?.level ?? (ltfBars.length ? Math.min(...ltfBars.slice(-20).map((b) => b.low)) : price),
    hasLiquiditySweep: sweeps.length > 0 || Boolean(ltfSmc?.liquidity.some((l) => l.swept)),
    sweepType: latestSweep?.type ?? "none",
    sweepDetailVi: latestSweep?.detailVi ?? "Chưa có sweep đóng cửa rút chân vào trong.",
    sweepDetailEn: latestSweep?.detail ?? "No sweep has closed back inside yet.",
    bestZoneFreshness: bestFreshness,
  };

  const last = ltfPa?.lastCandle;
  const rangeToAtr = last?.relativeAtr ?? 0;
  const regime: PlaybookCandleStageDetail["regime"] =
    rangeToAtr >= 1.2 ? "displacement" : rangeToAtr < 0.5 ? "compression" : "normal";
  const upperWickPct = last && last.range > 0 ? (last.upperShadow / last.range) * 100 : 0;
  const lowerWickPct = last && last.range > 0 ? (last.lowerShadow / last.range) * 100 : 0;
  const stage3: PlaybookCandleStageDetail = {
    open: last?.open ?? price,
    high: last?.high ?? price,
    low: last?.low ?? price,
    close: last?.close ?? price,
    range: last?.range ?? 0,
    atr14: last?.atr ?? 0,
    rangeToAtr: Number(rangeToAtr.toFixed(2)),
    regime,
    regimeLabelVi: regime === "displacement" ? "Displacement: có dòng lệnh tổ chức" : regime === "compression" ? "Nén: chờ" : "Bình thường",
    regimeLabelEn: regime === "displacement" ? "Displacement: institutional order flow" : regime === "compression" ? "Compression: wait" : "Normal",
    closeThird: last?.closeThird ?? "middle_third",
    closeThirdLabelVi: last?.closeThird === "top_third" ? "1/3 trên: buyer kiểm soát" : last?.closeThird === "bottom_third" ? "1/3 dưới: seller kiểm soát" : "1/3 giữa: lưỡng lự",
    closeThirdLabelEn: last?.closeThird === "top_third" ? "Top third: buyers in control" : last?.closeThird === "bottom_third" ? "Bottom third: sellers in control" : "Middle third: indecision",
    upperWickPct: Number(upperWickPct.toFixed(1)),
    lowerWickPct: Number(lowerWickPct.toFixed(1)),
    maxWickPct: Number(Math.max(upperWickPct, lowerWickPct).toFixed(1)),
    isPinbarRejection: Math.max(upperWickPct, lowerWickPct) >= 66.7,
    leavesFvgImbalance: Boolean(ltfSmc?.fvg.some((f) => f.index >= ltfBars.length - 3 && !f.mitigated)),
    patterns: ltfPa?.patterns ?? [],
  };

  const nyDst = getNyDstInfo(now);
  const killzones: PlaybookKillzoneWindowStatus[] = ICT_KILLZONES.map((kz) => {
    const note = KILLZONE_NOTE[kz.id] ?? { noteVi: kz.label, noteEn: kz.label };
    const vnWin = convertNyWindowToVn(kz.startMin, kz.endMin, now);
    return {
      id: kz.id,
      label: kz.label,
      nyHours: hmLabel(kz.startMin, kz.endMin),
      vnHours: vnWin.label,
      vnStartMin: vnWin.startMinVn,
      vnEndMin: vnWin.endMinVn,
      active: isInSessionWindow(now, kz as SessionWindow),
      noteVi: note.noteVi,
      noteEn: note.noteEn,
    };
  });
  const activeKz = killzones.find((kz) => kz.active && kz.id !== "ny_lunch") ?? null;
  const bullets = activeSilverBullets(now);
  const silverBullets: PlaybookSilverBulletStatus[] = SILVER_BULLET_WINDOWS.map((sb) => ({
    id: sb.id,
    label: sb.label,
    nyHours: hmLabel(sb.startMinEt, sb.endMinEt),
    vnHours: convertNyWindowToVn(sb.startMinEt, sb.endMinEt, now).label,
    active: bullets.some((b) => b.id === sb.id),
  }));
  const news = isNewsSuppressed(calendarEvents, currenciesForPair(symbol), now, 30);
  const atr = stage3.atr14 > 0 ? stage3.atr14 : getAssetContractSpec(symbol).defaultSpread;
  const stage4: PlaybookTimingStageDetail = {
    timestamp: now,
    vnTimeFormatted: clock(now, "Asia/Ho_Chi_Minh"),
    nyTimeFormatted: clock(now, "America/New_York"),
    nyDstAbbr: nyDst.abbr,
    isNyDst: nyDst.isDst,
    isInKillzone: Boolean(activeKz),
    activeKillzoneLabel: activeKz?.label ?? null,
    killzones,
    isInSilverBullet: silverBullets.some((sb) => sb.active),
    activeSilverBulletLabel: silverBullets.find((sb) => sb.active)?.label ?? null,
    silverBullets,
    hasHighImpactNewsSoon: news.suppressed,
    upcomingNewsEvent: news.event,
    minutesToNews: news.minutesTo,
    atr14: atr,
    slSpreadBuffer: atr * 0.15,
    estimatedSpreadPoints: getAssetContractSpec(symbol).defaultSpread,
  };

  const setupRows: PlaybookSetupEvaluationRow[] = CORE_SETUPS.map((setup) => {
    const meta = SETUP_METADATA[setup];
    const empty: PlaybookSetupEvaluationRow = {
      setup,
      section: meta.section,
      nameVi: meta.vi,
      nameEn: meta.en,
      matched: false,
      direction: "wait",
      entryPrice: 0,
      stopLoss: 0,
      takeProfit1: 0,
      takeProfit2: 0,
      rrRatio: 0,
      zoneFreshness: "tested_multiple",
      score: 0,
      grade: "C",
      reasonVi: "Chưa khớp luật của setup này trên nến đã đóng.",
      reasonEn: "This setup's rules are not met on the last closed bars.",
    };
    if (!ltfPa || !ltfSmc || ltfBars.length < 10) return empty;
    const strategy = DEFAULT_PRICE_ACTION_STRATEGIES.find((s) => s.setupType === setup);
    if (!strategy) return empty;
    let candidates: CandidateSetup[] = [];
    try {
      candidates = strategy.evaluate(buildSetupContext(ltfBars, ltfPa, ltfSmc, htfBias, executionModel, decimals));
    } catch {
      return empty;
    }
    const candidate = candidates[0];
    if (!candidate) return empty;
    const slDist = Math.abs(candidate.entryPrice - candidate.stopLoss);
    const rr = slDist > 0 ? Number((Math.abs(candidate.takeProfit1 - candidate.entryPrice) / slDist).toFixed(2)) : 0;
    const card = scorePriceActionSetup({
      direction: candidate.direction,
      htfBias,
      zoneFreshness: candidate.zoneFreshness,
      candle: ltfPa.lastCandle,
      hasLiquiditySweepOrDol: candidate.hasLiquiditySweepOrDol,
      isInKillzone: stage4.isInKillzone,
      hasHighImpactNewsSoon: stage4.hasHighImpactNewsSoon,
      riskRewardRatio: rr,
    });
    const fixedRowLevels = computeFixedAPlusLevels(symbol, candidate.direction, candidate.entryPrice, decimals);
    return {
      ...empty,
      matched: true,
      direction: candidate.direction,
      entryPrice: candidate.entryPrice,
      stopLoss: fixedRowLevels.stopLoss,
      takeProfit1: fixedRowLevels.takeProfit1,
      takeProfit2: fixedRowLevels.takeProfit2,
      rrRatio: rr,
      zoneFreshness: candidate.zoneFreshness,
      score: card.totalScore,
      grade: card.grade,
      reasonVi: candidate.notesVi[0] ?? card.actionVi,
      reasonEn: candidate.notesEn[0] ?? card.actionEn,
    };
  });

  const modelCopy: Record<ExecutionModel, { vi: string; en: string; prosVi: string; prosEn: string; consVi: string; consEn: string }> = {
    confirmation: {
      vi: "Xác nhận khi nến đóng",
      en: "Confirmation on close",
      prosVi: "Ít dính bẫy hơn.",
      prosEn: "Fewer traps.",
      consVi: "Giá vào xấu hơn, stop xa hơn.",
      consEn: "Worse fill, wider stop.",
    },
    retest: {
      vi: "Retest vùng vừa phá",
      en: "Retest of the broken level",
      prosVi: "Stop gần hơn nếu giá quay lại.",
      prosEn: "Tighter stop if price returns.",
      consVi: "Dễ hụt khi giá không retest.",
      consEn: "Misses trades that never retest.",
    },
    limit_ce: {
      vi: "Limit tại CE 50%",
      en: "Limit at the 50% CE",
      prosVi: "R:R tốt nhất nếu vùng phản ứng.",
      prosEn: "Best R:R when the zone reacts.",
      consVi: "Tỷ lệ khớp rồi bị quét cao hơn.",
      consEn: "Higher chance of being tagged then stopped.",
    },
  };
  const executionModels: PlaybookExecutionModelComparison[] = EXECUTION_MODELS.map((model) => {
    const compared = model === executionModel
      ? signal
      : generatePriceActionSignal({
          symbol,
          ltfBars,
          htfBars,
          timeframe,
          htfTimeframe,
          accountBalance,
          riskPercent,
          executionModel: model,
          now,
          calendarEvents,
          decimals,
        });
    const copy = modelCopy[model];
    return {
      model,
      nameVi: copy.vi,
      nameEn: copy.en,
      entryPrice: compared.entryPrice,
      stopLoss: compared.stopLoss,
      takeProfit1: compared.takeProfit1,
      rrRatio: compared.rrRatio,
      prosVi: copy.prosVi,
      prosEn: copy.prosEn,
      consVi: copy.consVi,
      consEn: copy.consEn,
      recommended: model === executionModel,
    };
  });
  const traveled = signal.stance === "sell" || signal.scorecard.direction === "sell"
    ? signal.entryPrice - price
    : price - signal.entryPrice;
  const tpSpan = Math.abs(signal.takeProfit1 - signal.entryPrice);
  const chasedProgressPct = tpSpan > 0 ? Math.max(0, (traveled / tpSpan) * 100) : 0;
  const stage5: PlaybookSetupStageDetail = {
    primarySetup: signal.setup,
    primarySetupSection: SETUP_METADATA[signal.setup].section,
    primarySetupNameVi: signal.setupNameVi,
    primarySetupNameEn: signal.setupNameEn,
    executionModel,
    executionStatus: signal.executionStatus,
    isChased: signal.executionStatus === "chased" || chasedProgressPct > 65,
    chasedProgressPct: Number(chasedProgressPct.toFixed(1)),
    setups: setupRows,
    executionModels,
  };

  const scorecard: PriceActionScorecardResult = signal.scorecard;
  const aligned = scorecard.items.find((item) => item.id === "htf_structure")?.score === 2;
  const fresh = (scorecard.items.find((item) => item.id === "zone_freshness")?.score ?? 0) >= 1;
  const candleOk = (scorecard.items.find((item) => item.id === "signal_candle")?.score ?? 0) === 1;
  const liqOk = (scorecard.items.find((item) => item.id === "liquidity_logic")?.score ?? 0) === 1;
  const rrOk = signal.rrRatio >= 1.95;
  const sizeOk = signal.lotSize > 0 && signal.riskPercent <= 1;
  const stopDefined = signal.stopLoss > 0 && signal.entryPrice > 0;
  const timingOk = stage4.isInKillzone && !stage4.hasHighImpactNewsSoon;
  const atMarkedZone = poiZones.some((z) => z.distancePoints <= Math.max(atr, Math.abs(price) * 0.001));
  const sop: SopChecklistQuestion[] = [
    { index: 1, questionVi: "Cấu trúc khung lớn có thuận chiều lệnh?", questionEn: "Does higher-timeframe structure agree with the trade?", passed: aligned, ifNoActionVi: "Bỏ.", ifNoActionEn: "Skip." },
    { index: 2, questionVi: "Giá có ở vùng đã đánh dấu trước phiên?", questionEn: "Is price at a zone marked before the session?", passed: atMarkedZone, ifNoActionVi: "Bỏ.", ifNoActionEn: "Skip." },
    { index: 3, questionVi: "Vùng này còn tươi hay đã bị chạm nhiều lần?", questionEn: "Is the zone fresh, or has it been touched repeatedly?", passed: fresh, ifNoActionVi: "Giảm điểm. Vùng 3+ lần chạm thì bỏ.", ifNoActionEn: "Cut the score. A zone tested 3+ times is a skip." },
    { index: 4, questionVi: "Nến tín hiệu có đạt chuẩn range và vị trí đóng cửa?", questionEn: "Does the signal candle meet range and close-location rules?", passed: candleOk, ifNoActionVi: "Chờ nến đóng tiếp theo.", ifNoActionEn: "Wait for the next close." },
    { index: 5, questionVi: "Có logic thanh khoản hoặc thanh khoản đối diện rõ?", questionEn: "Is there a clear liquidity raid or an opposing liquidity target?", passed: liqOk, ifNoActionVi: "Bỏ.", ifNoActionEn: "Skip." },
    { index: 6, questionVi: "Điểm sai đã xác định và stop đã đặt ở đó chưa?", questionEn: "Is invalidation defined and is the stop sitting there?", passed: stopDefined, ifNoActionVi: "Không vào khi chưa có stop.", ifNoActionEn: "Do not enter without a stop." },
    { index: 7, questionVi: "Target gần nhất có đạt tối thiểu 2R?", questionEn: "Is the nearest target at least 2R?", passed: rrOk, ifNoActionVi: "Bỏ.", ifNoActionEn: "Skip." },
    { index: 8, questionVi: "Lot đã tính từ stop và nằm trong % rủi ro cho phép?", questionEn: "Is size derived from the stop and inside the risk cap?", passed: sizeOk, ifNoActionVi: "Tính lại. Không làm tròn vượt rủi ro.", ifNoActionEn: "Recalculate. Do not round through the risk cap." },
    { index: 9, questionVi: "Đang trong killzone và không có tin đỏ trong 30 phút?", questionEn: "Are you inside a killzone with no red-folder news for 30 minutes?", passed: timingOk, ifNoActionVi: "Chờ.", ifNoActionEn: "Wait." },
  ];
  const stage6: PlaybookScorecardStageDetail = {
    scorecard,
    sopChecklist: sop,
    sopPassedCount: sop.filter((q) => q.passed).length,
    screenRules: SCREEN_RULES,
  };

  const direction: "buy" | "sell" = signal.scorecard.direction === "sell" ? "sell" : "buy";
  const entry = signal.entryPrice > 0 ? signal.entryPrice : price;
  const fallbackFixed = computeFixedAPlusLevels(symbol, direction, entry, decimals);
  const structuralStop = signal.stopLoss > 0 ? signal.stopLoss : fallbackFixed.stopLoss;
  const wick = direction === "buy" ? stage3.low : stage3.high;
  const nearestPoi = poiZones.find((z) => z.kind === "OB" || z.kind === "FVG" || z.kind === "OB_FVG_CONFLUENCE");
  const poiEdge = nearestPoi
    ? direction === "buy"
      ? nearestPoi.low - atr * 0.15
      : nearestPoi.high + atr * 0.15
    : structuralStop;
  const tp1 = signal.takeProfit1 > 0 ? signal.takeProfit1 : fallbackFixed.takeProfit1;
  const tp2 = signal.takeProfit2 > 0 ? signal.takeProfit2 : fallbackFixed.takeProfit2;
  const stopDistance = Math.abs(entry - structuralStop);
  const rr = stopDistance > 0 ? Math.abs(tp1 - entry) / stopDistance : signal.rrRatio;
  const breakeven = rr > 0 ? (1 / (1 + rr)) * 100 : 100;
  const riskUsd = (accountBalance * riskPercent) / 100;
  const lossInfo = calculateLossPerLot(symbol, entry, structuralStop);
  const lot = computeRiskBasedLotSize(symbol, entry, structuralStop, riskUsd);
  const balances = [10_000, 25_000, 50_000, 100_000];
  const stopLadder = quickLotStops(symbol);
  const dca = buildDcaHazardTable({
    symbol,
    direction,
    accountBalance,
    riskPercent,
    entryPrice: entry > 0 ? entry : getAssetContractSpec(symbol).defaultPrice,
    stopDistance: stopDistance > 0 ? stopDistance : stopLadder[1] ?? 1,
    dcaStep: stopDistance > 0 ? stopDistance * 0.625 : undefined,
    lotPerEntry: lot > 0 ? lot : undefined,
  });
  const stage7: PlaybookSizingStageDetail = {
    symbol,
    direction,
    accountBalance,
    riskPercent,
    riskUsd,
    entryPrice: entry,
    stopLoss: structuralStop,
    stopDistance,
    takeProfit1: tp1,
    takeProfit2: tp2,
    rrRatio: Number(rr.toFixed(2)),
    breakevenWinRatePct: Number(breakeven.toFixed(1)),
    expectancyAt45WrR: Number((0.45 * rr - 0.55).toFixed(2)),
    expectancyAt55WrR: Number((0.55 * rr - 0.45).toFixed(2)),
    recommendedLotSize: signal.lotSize > 0 ? signal.lotSize : lot,
    lossPerLotAtStop: lossInfo.lossPerLot,
    unitLabel: lossInfo.unitLabel,
    stopPlacementOptions: stopOptions({
      symbol,
      direction,
      entry,
      structuralStop,
      wick,
      poiEdge,
      atr,
      tp1,
      riskUsd,
      decimals,
    }),
    quickLotTable: balances.flatMap((balance) =>
      [0.5, 1].map((risk) => ({
        accountBalance: balance,
        riskPercent: risk,
        riskUsd: (balance * risk) / 100,
        lotsByStopDistance: stopLadder.map((dist) => {
          const ref = entry > 0 ? entry : getAssetContractSpec(symbol).defaultPrice;
          const sl = direction === "buy" ? ref - dist : ref + dist;
          const perLot = calculateLossPerLot(symbol, ref, sl).lossPerLot;
          const sized = perLot > 0 ? Number((((balance * risk) / 100) / perLot).toFixed(3)) : 0;
          return { stopDistance: dist, stopLabel: fmt(dist, dist >= 1 ? 0 : decimals), lotSize: sized };
        }),
      })),
    ),
    dcaHazard: dca,
  };

  const avgMae = backtest.avgMaePoints;
  const avgMfe = backtest.avgMfePoints;
  const auditAnalytics = computeAuditAnalytics(backtest);
  // Compare historical excursion against each historical trade's own risk/TP1 distance (not today's live bar)
  const maeRatio = auditAnalytics.avgMaeR;
  const mfeRatio =
    auditAnalytics.avgTp1Distance > 0
      ? avgMfe / auditAnalytics.avgTp1Distance
      : Math.abs(tp1 - entry) > 0
        ? avgMfe / Math.abs(tp1 - entry)
        : 0;
  // Compute single-pass rounded winRatePct directly from winTrades / totalTrades (avoids double-rounding drift)
  const exactWinRatePct =
    backtest.totalTrades > 0
      ? Number(((backtest.winTrades / backtest.totalTrades) * 100).toFixed(1))
      : 0;
  const stage8: PlaybookAuditStageDetail = {
    totalTrades: backtest.totalTrades,
    winTrades: backtest.winTrades,
    lossTrades: backtest.lossTrades,
    winRatePct: exactWinRatePct,
    expectancyR: backtest.expectancyR,
    profitFactor: backtest.profitFactor,
    maxDrawdownPct: backtest.maxDrawdownPct,
    netPnlUsd: backtest.totalPnlUsd,
    returnPct: backtest.returnPct,
    totalPnlR: backtest.totalPnlR,
    avgBarsHeld: backtest.avgBarsHeld,
    sampleCandles: backtestLtf.length,
    periodStartMs: backtestLtf.length > 0 ? backtestLtf[0]!.timestamp : null,
    periodEndMs: backtestLtf.length > 0 ? backtestLtf[backtestLtf.length - 1]!.timestamp : null,
    avgMaePoints: avgMae,
    avgMfePoints: avgMfe,
    maeToStopRatio: Number(maeRatio.toFixed(2)),
    mfeToTpRatio: Number(mfeRatio.toFixed(2)),
    maeDiagnosticVi: backtest.totalTrades === 0
      ? "Chưa có lệnh để đo MAE. Không kết luận stop chật hay rộng."
      : maeRatio >= 0.85
        ? "MAE sát stop: stop có thể đang quá chật so với nhiễu."
        : maeRatio <= 0.35
          ? "MAE nhỏ hơn nhiều so với stop: stop có thể đang quá rộng."
          : "MAE nằm trong khoảng stop. Khoảng cách cắt lỗ đang hợp lý.",
    maeDiagnosticEn: backtest.totalTrades === 0
      ? "No trades yet, so MAE cannot judge the stop."
      : maeRatio >= 0.85
        ? "MAE sits near the stop: the stop may be too tight for the noise."
        : maeRatio <= 0.35
          ? "MAE is far inside the stop: the stop may be wider than the trade needs."
          : "MAE fits inside the stop. Stop distance looks proportionate.",
    mfeDiagnosticVi: backtest.totalTrades === 0
      ? "Chưa có lệnh để đo MFE. Không kết luận target tham hay cắt non."
      : mfeRatio >= 1.4
        ? "MFE vượt target: có lãi bị bỏ lại, kiểm tra xem có cắt non không."
        : mfeRatio > 0 && mfeRatio < 0.7
          ? "MFE không tới target: target có thể đang quá tham."
          : "MFE gần target kế hoạch.",
    mfeDiagnosticEn: backtest.totalTrades === 0
      ? "No trades yet, so MFE cannot judge the target."
      : mfeRatio >= 1.4
        ? "MFE runs past the target: check whether winners are being cut early."
        : mfeRatio > 0 && mfeRatio < 0.7
          ? "MFE never reaches the target: the target may be too ambitious."
          : "MFE is close to the planned target.",
    gradeDistribution: backtest.gradeDistribution,
    executableGradeACount:
      backtest.executableGradeACount ??
      (backtest.filledOrdersCount ?? 0) +
        (backtest.invalidatedOrdersCount ?? 0) +
        (backtest.expiredOrdersCount ?? 0),
    outcomeBreakdown: {
      tp1ReachedCount: backtest.tp1ReachedCount ?? 0,
      tp2HitCount: backtest.tp2HitCount ?? 0,
      beHitCount: backtest.beHitCount ?? 0,
      slHitCount: backtest.slHitCount ?? 0,
      filledOrdersCount: backtest.filledOrdersCount ?? backtest.totalTrades,
      invalidatedOrdersCount: backtest.invalidatedOrdersCount ?? 0,
      chasedOrdersCount: backtest.chasedOrdersCount ?? 0,
      expiredOrdersCount: backtest.expiredOrdersCount ?? 0,
      tp1HitRatePct: backtest.tp1HitRatePct ?? 0,
      tp2HitRatePct: backtest.tp2HitRatePct ?? 0,
      beHitRatePct: backtest.beHitRatePct ?? 0,
      slHitRatePct: backtest.slHitRatePct ?? 0,
      fillRatePct: backtest.fillRatePct ?? (backtest.totalTrades > 0 ? 100 : 0),
    },
    setupBreakdown: backtest.setupBreakdown,
    losingStreakTable: LOSING_STREAK_TABLE,
    analytics: auditAnalytics,
    recentTrades: [...backtest.trades].reverse().slice(0, 100),
  };

  const grade = scorecard.grade;
  const top: PlaybookTopVerdict = {
    question1DirectionVi: `Khung ${htfTimeframe.toUpperCase()} ${htfLabels.vi}. Giá ở ${zone === "discount" ? "Discount" : zone === "premium" ? "Premium" : "Equilibrium"} (${stage1.positionInRangePct}% range)${inOte ? ", trong OTE" : ""}.`,
    question1DirectionEn: `${htfTimeframe.toUpperCase()} is ${htfLabels.en}. Price is in ${zone} (${stage1.positionInRangePct}% of the range)${inOte ? ", inside OTE" : ""}.`,
    question2ZoneVi: poiZones[0]
      ? `Vùng gần nhất: ${poiZones[0].labelVi} tại ${fmt(poiZones[0].midpoint, decimals)}. ${stage2.hasLiquiditySweep ? "Đã có sweep." : "Chưa có sweep."}`
      : "Chưa đánh dấu được vùng POI còn hiệu lực.",
    question2ZoneEn: poiZones[0]
      ? `Nearest zone: ${poiZones[0].labelEn} at ${fmt(poiZones[0].midpoint, decimals)}. ${stage2.hasLiquiditySweep ? "A sweep is present." : "No sweep yet."}`
      : "No valid POI is marked yet.",
    question3ActionVi: `${stage3.regimeLabelVi}. ${signal.setup === "none" ? "Chưa khớp setup đạt chuẩn." : signal.setupNameVi}`,
    question3ActionEn: `${stage3.regimeLabelEn}. ${signal.setup === "none" ? "No qualified setup matched." : signal.setupNameEn}`,
    grade,
    totalScore: scorecard.totalScore,
    maxScore: 9,
    verdictTitleVi: grade === "A" ? "Hạng A: được vào lệnh" : grade === "B" ? "Hạng B: đứng ngoài, rèn kỷ luật" : "Hạng C: đóng chart",
    verdictTitleEn: grade === "A" ? "Grade A: executable" : grade === "B" ? "Grade B: stand aside" : "Grade C: close the chart",
    verdictSummaryVi: grade === "A"
      ? `${scorecard.totalScore}/9. Entry ${fmt(entry, decimals)}, SL ${fmt(structuralStop, decimals)}, TP1 ${fmt(tp1, decimals)}, lot ${stage7.recommendedLotSize}. Rủi ro ${riskPercent}%.`
      : grade === "B"
        ? `${scorecard.totalScore}/9. Ghi nhật ký: B trade, đã bỏ. Không hạ chuẩn.`
        : `${scorecard.totalScore}/9. Không đủ điều kiện. Đóng chart, chờ phiên sau.`,
    verdictSummaryEn: grade === "A"
      ? `${scorecard.totalScore}/9. Entry ${fmt(entry, decimals)}, SL ${fmt(structuralStop, decimals)}, TP1 ${fmt(tp1, decimals)}, lot ${stage7.recommendedLotSize}. Risk ${riskPercent}%.`
      : grade === "B"
        ? `${scorecard.totalScore}/9. Journal it: B trade, skipped. Do not lower the standard.`
        : `${scorecard.totalScore}/9. Not qualified. Close the chart and wait for the next session.`,
    executable: grade === "A" && signal.executable && !stage5.isChased && !stage4.hasHighImpactNewsSoon,
    stance: grade === "A" && signal.executable && !stage5.isChased ? signal.stance : "wait",
  };

  const s1Status: PlaybookStageStatus = checklistScore >= 3 && htfBias !== "neutral" ? "pass" : range > 0 ? "warn" : "fail";
  const s2Status: PlaybookStageStatus = poiZones.length === 0 ? "fail" : bestFreshness === "tested_multiple" ? "warn" : "pass";
  const s3Status: PlaybookStageStatus = regime === "displacement" || stage3.isPinbarRejection ? "pass" : regime === "compression" ? "warn" : "warn";
  const s4Status: PlaybookStageStatus = stage4.hasHighImpactNewsSoon ? "fail" : stage4.isInKillzone ? "pass" : "warn";
  const s5Status: PlaybookStageStatus = stage5.isChased ? "fail" : signal.setup !== "none" && grade === "A" ? "pass" : signal.setup !== "none" ? "warn" : "warn";
  const s6Status: PlaybookStageStatus = grade === "A" ? "pass" : grade === "B" ? "warn" : "fail";
  const s7Status: PlaybookStageStatus = !(stopDistance > 0) ? "fail" : rr >= 1.95 ? "pass" : "warn";
  const s8Status: PlaybookStageStatus = backtest.totalTrades >= 20 ? "pass" : "warn";

  const stages: PlaybookStageReport[] = [
    stageReport(1, "structure_dealing_range", "Mục 3", "Cấu trúc và Dealing Range", "Structure and dealing range", "Thị trường đang đi hướng nào?", "Which way is the market going?", s1Status, `${htfLabels.vi}. ${zoneAdvice.vi} Checklist phá cấu trúc ${checklistScore}/5.`, `${htfLabels.en}. ${zoneAdvice.en} Structure-break checklist ${checklistScore}/5.`, [
      metric("htf", "Khung lớn", "Higher timeframe", htfLabels.en, htfBias === "neutral" ? "warning" : "positive", htfLabels.vi, htfLabels.en),
      metric("range", "Vị trí trong range", "Range location", `${stage1.positionInRangePct}%`, zone === "equilibrium" ? "warning" : "positive", zoneAdvice.vi, zoneAdvice.en),
      metric("ote", "OTE 0.618 / 0.705 / 0.79", "OTE 0.618 / 0.705 / 0.79", `${fmt(ote618, decimals)} / ${fmt(ote705, decimals)} / ${fmt(ote79, decimals)}`, inOte ? "positive" : "neutral"),
    ], "Bỏ qua khung lớn rồi vào ngược D1 vì M5 đẹp.", "Ignoring the higher timeframe and trading against D1 because M5 looks clean.", "Bước 1 của checklist luôn là khung lớn.", "Step 1 of the checklist is always the higher timeframe."),
    stageReport(2, "poi_liquidity", "Mục 4", "Vùng giá và thanh khoản", "Price zones and liquidity", "Vùng nào đáng đánh dấu?", "Which zones deserve a mark?", s2Status, poiZones[0] ? `${poiZones.length} vùng, gần nhất là ${poiZones[0].labelVi}.` : "Chưa có vùng hợp lệ. Không tìm pattern giữa chart.", poiZones[0] ? `${poiZones.length} zones. Nearest is ${poiZones[0].labelEn}.` : "No valid zone. Do not hunt patterns in empty space.", [
      metric("zones", "Số vùng giữ lại", "Zones kept", String(poiZones.length), poiZones.length > 7 ? "negative" : "positive", "Tối đa 7 vùng (Mục 4.2).", "Cap is 7 zones (Section 4.2)."),
      metric("fresh", "Độ tươi tốt nhất", "Best freshness", freshnessLabel(bestFreshness).en, bestFreshness === "tested_multiple" ? "negative" : "positive", freshnessLabel(bestFreshness).vi, freshnessLabel(bestFreshness).en),
      metric("sweep", "Sweep", "Sweep", stage2.hasLiquiditySweep ? stage2.sweepType : "none", stage2.hasLiquiditySweep ? "positive" : "warning"),
    ], "Vẽ 15 đường thì lúc nào cũng có một đường gần giá.", "Fifteen lines means there is always a line near price.", "Xóa vùng đã đóng cửa xuyên qua. Giữ tối đa 5 đến 7 vùng.", "Delete a zone once price closes through it. Keep 5 to 7 zones."),
    stageReport(3, "candle_anatomy", "Mục 2", "Giải phẫu nến và xung lực", "Candle anatomy and impulse", "Tại vùng đó giá đang làm gì?", "What is price doing at that zone?", s3Status, `${stage3.regimeLabelVi}. Đóng cửa ${stage3.closeThirdLabelVi}.`, `${stage3.regimeLabelEn}. Close ${stage3.closeThirdLabelEn}.`, [
      metric("atr", "Range / ATR(14)", "Range / ATR(14)", `${stage3.rangeToAtr}x`, regime === "displacement" ? "positive" : regime === "compression" ? "warning" : "neutral", stage3.regimeLabelVi, stage3.regimeLabelEn),
      metric("close", "Vị trí đóng cửa", "Close location", stage3.closeThird, "neutral", stage3.closeThirdLabelVi, stage3.closeThirdLabelEn),
      metric("wick", "Bóng dài nhất", "Longest wick", fmtPct(stage3.maxWickPct), stage3.isPinbarRejection ? "positive" : "neutral", stage3.isPinbarRejection ? "Pin bar từ chối giá (>= 66.7%)." : "Chưa đủ bóng để gọi pin bar.", stage3.isPinbarRejection ? "Pin-bar rejection (>= 66.7%)." : "Wick is not long enough to call a pin bar."),
    ], "Vào lệnh vì thấy pin bar giữa chart, không ở vùng đã đánh dấu.", "Entering because a pin bar appeared in the middle of the chart.", "Nến chỉ có nghĩa khi nó chạm vùng đã đánh dấu trước phiên.", "A candle only counts when it interacts with a zone marked before the session."),
    stageReport(4, "session_killzone_news", "Mục 5", "Killzone và lọc tin đỏ", "Killzone and red-folder filter", "Đây có phải cửa sổ được phép vào lệnh?", "Is this an allowed entry window?", s4Status, stage4.hasHighImpactNewsSoon ? `Tin đỏ trong cửa sổ 30 phút: ${news.event?.title ?? "high impact"}. Đứng ngoài.` : stage4.isInKillzone ? `Đang trong ${activeKz?.label} (${activeKz?.vnHours} giờ Việt Nam). Không có tin đỏ 30 phút.` : `Ngoài killzone. Giờ Việt Nam ${stage4.vnTimeFormatted}. Không có tin đỏ trong 30 phút tới.`, stage4.hasHighImpactNewsSoon ? `Red-folder news inside 30 minutes: ${news.event?.title ?? "high impact"}. Stand aside.` : stage4.isInKillzone ? `Inside ${activeKz?.label} (${activeKz?.vnHours} Vietnam). No red-folder news for 30 minutes.` : `Outside a killzone. Vietnam time ${stage4.vnTimeFormatted}. No red-folder news in the next 30 minutes.`, [
      metric("kz", "Killzone", "Killzone", activeKz?.label ?? "Outside", stage4.isInKillzone ? "positive" : "warning", activeKz ? activeKz.vnHours : stage4.vnTimeFormatted),
      metric("sb", "Silver Bullet", "Silver Bullet", stage4.activeSilverBulletLabel ?? "none", stage4.isInSilverBullet ? "positive" : "neutral"),
      metric("news", "Tin đỏ ±30 phút", "Red folder ±30m", stage4.hasHighImpactNewsSoon ? "blocked" : "clear", stage4.hasHighImpactNewsSoon ? "negative" : "positive"),
      metric("buffer", "Đệm spread 0.15 ATR", "0.15 ATR spread buffer", fmt(stage4.slSpreadBuffer, decimals), "neutral"),
    ], "Vào lệnh 5 phút trước CPI, hoặc giao dịch vì rảnh ngoài killzone.", "Entering five minutes before CPI, or trading off-hours because you are free.", "Chỉ ngồi chart trong killzone đã chọn. Chặn ±30 phút quanh tin đỏ.", "Sit the chart only inside the chosen killzone. Block 30 minutes either side of red-folder news."),
    stageReport(5, "core_setups_execution", "Mục 6-7", "Sáu setup và cách vào lệnh", "Six setups and execution", "Setup nào khớp, và giá đã chạy mất chưa?", "Which setup matches, and has price already run?", s5Status, stage5.isChased ? "VI PHẠM: giá đã chạy quá 65% đường tới TP1. Ghi missed, không đuổi." : signal.setup === "none" ? "Chưa khớp setup. Kiên nhẫn là một kết quả hợp lệ." : `${signal.setupNameVi}. Trạng thái ${signal.executionStatus}.`, stage5.isChased ? "BREACH: price has run more than 65% of the way to TP1. Log missed. Do not chase." : signal.setup === "none" ? "No setup matched. Patience is a valid result." : `${signal.setupNameEn}. Status ${signal.executionStatus}.`, [
      metric("setup", "Setup chính", "Primary setup", signal.setup === "none" ? "None" : signal.setupNameEn, signal.setup === "none" ? "warning" : "positive", signal.setupNameVi, signal.setupNameEn),
      metric("model", "Mô hình vào lệnh", "Execution model", executionModel, "neutral"),
      metric("chase", "Đã chạy tới TP1", "Progress to TP1", fmtPct(stage5.chasedProgressPct), stage5.isChased ? "negative" : "neutral", "Ngưỡng đuổi giá: 65% (Mục 7.1).", "Chase threshold: 65% (Section 7.1)."),
    ], "Đuổi giá khi nến đã đi quá 60-70% quãng đường.", "Chasing after the candle has already traveled 60-70% of the move.", "Bỏ lệnh và ghi missed. Không biến setup tốt thành lệnh lỗ.", "Skip it and log missed. Do not turn a good setup into a loss."),
    stageReport(6, "patience_scorecard", "Mục 9.2", "Scorecard A+ 9 điểm", "9-point A+ scorecard", "Lệnh này có đủ điểm để bóp cò?", "Does this trade score high enough to pull the trigger?", s6Status, top.verdictSummaryVi, top.verdictSummaryEn, [
      metric("score", "Điểm", "Score", `${scorecard.totalScore}/9`, grade === "A" ? "positive" : grade === "B" ? "warning" : "negative", top.verdictTitleVi, top.verdictTitleEn),
      metric("sop", "SOP 10.2", "SOP 10.2", `${stage6.sopPassedCount}/9`, stage6.sopPassedCount >= 7 ? "positive" : "warning"),
    ], "Hạ chuẩn vì chán, rồi gọi lệnh B là cơ hội.", "Lowering the standard out of boredom and calling a B trade an opportunity.", "5-6 điểm: ghi 'B trade, đã bỏ'. Dưới 5: đóng chart.", "5-6 points: journal 'B trade, skipped'. Under 5: close the chart."),
    stageReport(7, "sizing_sl_anti_dca", "Mục 8", "Stop, lot và bẫy DCA", "Stop, size, and the DCA trap", "Nếu sai, mất bao nhiêu? Nếu nhồi, mất bao nhiêu?", "If this is wrong, what is lost? If you add, what is lost?", s7Status, `R:R ${stage7.rrRatio}. Hòa vốn cần thắng ${stage7.breakevenWinRatePct}%. Nhồi 5 lần đưa rủi ro ${riskPercent}% lên ${dca.rows[dca.rows.length - 1]?.accountLossPct ?? 0}%.`, `R:R ${stage7.rrRatio}. Breakeven win rate ${stage7.breakevenWinRatePct}%. Five equal adds turn ${riskPercent}% risk into ${dca.rows[dca.rows.length - 1]?.accountLossPct ?? 0}%.`, [
      metric("rr", "R:R", "R:R", stage7.rrRatio.toFixed(2), rr >= 1.95 ? "positive" : "negative"),
      metric("lot", "Lot kế hoạch", "Planned lot", String(stage7.recommendedLotSize), "neutral", `${riskPercent}% = ${riskUsd.toFixed(0)} USD`),
      metric("dca", "Lỗ nếu nhồi 5 lần", "Loss if added 5 times", fmtPct(dca.rows[4]?.accountLossPct ?? dca.rows[dca.rows.length - 1]?.accountLossPct ?? 0), "negative", "Mục 8.7", "Section 8.7"),
    ], "Nhồi đều lot khi giá đi ngược vì 'vùng còn mạnh'.", "Adding equal lots against price because the zone 'still looks strong'.", "Một cặp một lệnh. DCA cảm xúc là đường cháy quỹ nhanh nhất.", "One position per pair. Emotional DCA is the fastest way to blow the account."),
    stageReport(8, "backtest_mae_mfe", "Mục 12", "Kiểm chứng 100 lệnh", "100-trade audit", "Luật này có sống được qua chuỗi thua không?", "Can this rule survive a losing streak?", s8Status, backtest.totalTrades === 0 ? "Chưa đủ mẫu đóng. Không sửa luật sau 0 lệnh." : `WR ${stage8.winRatePct}%, expectancy ${stage8.expectancyR}R, PF ${stage8.profitFactor}. MAE ${fmt(avgMae, decimals)}, MFE ${fmt(avgMfe, decimals)}.`, backtest.totalTrades === 0 ? "Closed sample is empty. Do not rewrite rules after zero trades." : `WR ${stage8.winRatePct}%, expectancy ${stage8.expectancyR}R, PF ${stage8.profitFactor}. MAE ${fmt(avgMae, decimals)}, MFE ${fmt(avgMfe, decimals)}.`, [
      metric("wr", "Win rate", "Win rate", fmtPct(stage8.winRatePct), "neutral"),
      metric("exp", "Expectancy", "Expectancy", `${stage8.expectancyR}R`, stage8.expectancyR > 0 ? "positive" : "warning"),
      metric("mae", "MAE trung bình", "Average MAE", fmt(avgMae, decimals), "neutral", stage8.maeDiagnosticVi, stage8.maeDiagnosticEn),
      metric("mfe", "MFE trung bình", "Average MFE", fmt(avgMfe, decimals), "neutral", stage8.mfeDiagnosticVi, stage8.mfeDiagnosticEn),
    ], "Sửa hệ thống sau 3 lệnh thua, hoặc chấm điểm theo lãi lỗ thay vì theo luật.", "Rewriting the system after three losses, or grading execution by P&L.", "Chỉ đánh giá trên 20-50 lệnh. Lệnh lỗ đúng luật vẫn là lệnh A.", "Judge the rule on 20-50 trades. A losing trade that followed the plan is still an A execution."),
  ];

  return {
    symbol,
    timeframe,
    htfTimeframe,
    executionModel,
    accountBalance,
    riskPercent,
    currentPrice: price,
    decimals,
    confirmedBarTime: signal.confirmedBarTime ?? now,
    recentCandles: ltfBars.slice(-180),
    topVerdict: top,
    stages,
    stage1Structure: stage1,
    stage2Poi: stage2,
    stage3Candle: stage3,
    stage4Timing: stage4,
    stage5Setups: stage5,
    stage6Scorecard: stage6,
    stage7Sizing: stage7,
    stage8Audit: stage8,
    signal,
    backtest,
  };
}

function stageReport(
  stageNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8,
  id: PlaybookStageReport["id"],
  playbookSection: string,
  titleVi: string,
  titleEn: string,
  questionVi: string,
  questionEn: string,
  status: PlaybookStageStatus,
  verdictVi: string,
  verdictEn: string,
  metrics: PlaybookMetricItem[],
  commonMistakeVi: string,
  commonMistakeEn: string,
  fixAdviceVi: string,
  fixAdviceEn: string,
): PlaybookStageReport {
  const labels = status === "pass"
    ? { vi: "ĐẠT CHUẨN", en: "QUALIFIED" }
    : status === "warn"
      ? { vi: "CHỜ XÁC NHẬN", en: "WAIT FOR CONFIRMATION" }
      : { vi: "VI PHẠM LUẬT", en: "RULE BREACH" };
  const playbookSectionEn = playbookSection.replace(/^Mục\s*/i, "Sec ");
  return {
    stageNumber,
    id,
    playbookSection,
    playbookSectionEn,
    titleVi,
    titleEn,
    questionVi,
    questionEn,
    verdictVi,
    verdictEn,
    status,
    statusLabelVi: labels.vi,
    statusLabelEn: labels.en,
    metrics,
    commonMistakeVi,
    commonMistakeEn,
    fixAdviceVi,
    fixAdviceEn,
  };
}
