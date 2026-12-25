import type { Mt5HistoryTrade } from "@/lib/mt5/types";
import { parseTradeDate } from "@/lib/mt5/prop-firm-reset";
import { callRustJsonFree, getChartermCore } from "@/lib/forex/native-core";
import type { TradeJournalEntry } from "./trade-journal-storage";
import type { MarketCounterfactualOutcome } from "./market-counterfactual";
export type BiasSeverity = "low" | "moderate" | "severe";

export type BiasMetricItem = {
  score: number; // 0 - 100
  severity: BiasSeverity;
  labelVi: string;
  labelEn: string;
  detailVi: string;
  detailEn: string;
};

export type BiasMetrics = {
  disposition: BiasMetricItem & {
    ratio: number;
    avgWinDurationMin: number;
    avgLossDurationMin: number;
  };
  revenge: BiasMetricItem & {
    incidentCount: number;
    lotEscalationCount: number;
  };
  fomo: BiasMetricItem & {
    fomoTradeCount: number;
  };
  anchoring: BiasMetricItem & {
    anchoredTradeCount: number;
  };
  overallDisciplineScore: number; // 0 - 100
};

export type ShadowTradeComparison = {
  ticket: number;
  symbol: string;
  type: "BUY" | "SELL";
  volume: number;
  openTime: string;
  closeTime: string;
  actualPnl: number;
  shadowPnl: number;
  deltaPnl: number; // shadowPnl - actualPnl
  actualDurationMin: number;
  shadowDurationMin: number;
  ruleViolated: "Revenge" | "EarlyExit" | "Disposition" | "FOMO" | "Anchoring" | "ProtectiveExit" | null;
  reasonVi: string;
  reasonEn: string;
  isHypothetical?: boolean;
  isReplayVerified?: boolean;
  cooldownMinutes?: number;
  triggerTicket?: number;
};
export type CoachRecommendation = {
  id: string;
  titleVi: string;
  titleEn: string;
  descVi: string;
  descEn: string;
  severity: "info" | "warning" | "danger";
};

export type BehavioralAuditReport = {
  biasMetrics: BiasMetrics;
  comparisons: ShadowTradeComparison[];
  summary: {
    actualTotalPnl: number;
    shadowTotalPnl: number;
    deltaTotalPnl: number; // Amount left on the table or saved
    totalTrades: number;
    violationCount: number;
    disciplineRate: number; // 0 - 100%
    replayVerifiedCount: number;
    heuristicCount: number;
  };
  recommendations: CoachRecommendation[];
};

/**
 * Robust date parser supporting ISO strings, MT5 broker server strings, and epoch timestamps.
 * Bare MT5 strings (without Z or offset) are converted from broker server time to UTC ms.
 */
export function parseDateMs(
  dateStr: string | number | undefined,
  serverOffsetHours?: number
): number {
  const parsed = parseTradeDate(dateStr, serverOffsetHours);
  return parsed ? parsed.getTime() : 0;
}

export function getNetTradePnl(trade: Mt5HistoryTrade): number {
  return (trade.profit || 0) + (trade.swap || 0) + (trade.commission || 0);
}

/**
 * Computes trade duration in minutes
 */
export function getTradeDurationMinutes(
  trade: Mt5HistoryTrade,
  serverOffsetHours?: number
): number {
  const openMs = parseDateMs(trade.openTime, serverOffsetHours);
  const closeMs = parseDateMs(trade.closeTime, serverOffsetHours);
  if (!openMs || !closeMs || closeMs <= openMs) {
    return 1; // Minimum 1 minute fallback
  }
  return Math.max(1, Math.round((closeMs - openMs) / 60000));
}

const BIAS_TRADE_STRIDE = 15;
const RULE_CODE_NAMES: ReadonlyArray<ShadowTradeComparison["ruleViolated"]> = [
  null,
  "Revenge",
  "FOMO",
  "ProtectiveExit",
  "EarlyExit",
  "Anchoring",
  "Disposition",
];

interface RustBiasComparisonRaw {
  origIdx: number;
  actualPnl: number;
  shadowPnl: number;
  deltaPnl: number;
  actualDurationMin: number;
  shadowDurationMin: number;
  ruleCode: number;
  msgKind: number;
  isHypothetical: boolean;
  isReplayVerified: boolean;
  cooldownMinutes?: number;
  triggerTicket?: number;
  savedOrDiff: number;
}

interface RustBiasAuditRaw {
  error?: string;
  avgWinDurationMin: number;
  avgLossDurationMin: number;
  dispositionRatio: number;
  dispositionScore: number;
  dispositionSeverity: BiasSeverity;
  revengeIncidentCount: number;
  lotEscalationCount: number;
  revengeScore: number;
  revengeSeverity: BiasSeverity;
  fomoTradeCount: number;
  fomoScore: number;
  fomoSeverity: BiasSeverity;
  anchoredTradeCount: number;
  anchoringScore: number;
  anchoringSeverity: BiasSeverity;
  overallDisciplineScore: number;
  actualTotalPnl: number;
  shadowTotalPnl: number;
  deltaTotalPnl: number;
  totalTrades: number;
  violationCount: number;
  disciplineRate: number;
  replayVerifiedCount: number;
  heuristicCount: number;
  comparisons: RustBiasComparisonRaw[];
}

function tryNativeBehavioralBiases(
  trades: Mt5HistoryTrade[],
  journalEntries: Record<number, TradeJournalEntry>,
  counterfactualMap: Record<number, MarketCounterfactualOutcome>,
  serverOffsetHours?: number,
): BehavioralAuditReport | null {
  if (typeof process !== "undefined" && process.env?.CHARTERM_FORCE_TS === "1") {
    return null;
  }
  const core = getChartermCore();
  if (!core?.symbols.charterm_bias_audit_binary) {
    return null;
  }

  const packed = new Float64Array(trades.length * BIAS_TRADE_STRIDE);
  for (let i = 0; i < trades.length; i++) {
    const t = trades[i]!;
    const openMs = parseDateMs(t.openTime, serverOffsetHours);
    const closeMs = parseDateMs(t.closeTime, serverOffsetHours);
    const sortMs = t.openTime ? openMs : closeMs;
    const cf = counterfactualMap[t.ticket];
    const journal = journalEntries[t.ticket];
    let cfVerdictCode = 0;
    if (cf) {
      if (cf.verdict === "ProtectiveExit") cfVerdictCode = 1;
      else if (cf.verdict === "EarlyExit") cfVerdictCode = 2;
      else if (cf.verdict === "Disciplined") cfVerdictCode = 3;
      else cfVerdictCode = 4;
    }
    let jFlags = 0;
    if (journal?.emotion === "Revenge") jFlags |= 1;
    if (journal?.emotion === "FOMO" || journal?.emotion === "Chased") jFlags |= 2;
    if (journal?.emotion === "EarlyExit") jFlags |= 4;
    const lowerNote = journal?.notes?.toLowerCase();
    if (lowerNote && (lowerNote.includes("gồng") || lowerNote.includes("hy vọng"))) jFlags |= 8;

    const base = i * BIAS_TRADE_STRIDE;
    packed[base] = i;
    packed[base + 1] = t.ticket;
    packed[base + 2] = openMs;
    packed[base + 3] = closeMs;
    packed[base + 4] = sortMs;
    packed[base + 5] = t.volume || 0;
    packed[base + 6] = t.openPrice || 0;
    packed[base + 7] = t.closePrice || 0;
    packed[base + 8] = t.sl || 0;
    packed[base + 9] = t.tp || 0;
    packed[base + 10] = t.type === "BUY" ? 1 : 0;
    packed[base + 11] = getNetTradePnl(t);
    packed[base + 12] = cf ? cf.shadowPnl : 0;
    packed[base + 13] = cfVerdictCode;
    packed[base + 14] = jFlags;
  }

  let raw: RustBiasAuditRaw;
  try {
    raw = callRustJsonFree<RustBiasAuditRaw>(
      core.ffi,
      core.symbols.charterm_free_string,
      () =>
        core.symbols.charterm_bias_audit_binary(
          core.ffi.ptr(packed),
          BigInt(trades.length),
        ),
    );
  } catch (err) {
    console.warn("[BehavioralBias] Native Rust fallback:", err);
    return null;
  }

  const comparisons: ShadowTradeComparison[] = raw.comparisons.map((c) => {
    const t = trades[c.origIdx]!;
    const cf = counterfactualMap[t.ticket];
    let reasonVi = "Giao dịch tuân thủ đúng kế hoạch và kỷ luật đề ra.";
    let reasonEn = "Trade adhered strictly to discipline and execution rules.";

    if (c.msgKind === 1 || c.msgKind === 2) {
      const ctxVi =
        c.cooldownMinutes != null && c.triggerTicket != null
          ? ` (mở sau lệnh lỗ #${c.triggerTicket} đúng ${c.cooldownMinutes}m < 15m)`
          : " (ngưng giao dịch 15 phút sau lệnh dính SL)";
      const ctxEn =
        c.cooldownMinutes != null && c.triggerTicket != null
          ? ` (opened ${c.cooldownMinutes}m after loss #${c.triggerTicket}, < 15m cooldown)`
          : " via strict 15-minute cooldown";
      reasonVi =
        c.msgKind === 1
          ? `Tránh được khoản lỗ ${formatMoney(c.savedOrDiff)}${ctxVi}.`
          : `Quy tắc kỷ luật yêu cầu bỏ lệnh vào vội${ctxVi}.`;
      reasonEn =
        c.msgKind === 1
          ? `Disciplined avoidance: Saved loss of ${formatMoney(c.savedOrDiff)}${ctxEn}.`
          : `Disciplined trading skips emotional re-entries${ctxEn}.`;
    } else if (c.msgKind === 3) {
      reasonVi = `Lệnh FOMO đuổi giá. Tiết kiệm khoản lỗ ${formatMoney(c.savedOrDiff)} theo nguyên tắc kỷ luật tránh vào lệnh vội vã.`;
      reasonEn = `Chased momentum entry. Disciplined avoidance would save loss of ${formatMoney(c.savedOrDiff)}.`;
    } else if (c.msgKind === 4) {
      reasonVi = "Lệnh có yếu tố FOMO đuổi giá nhưng may mắn chốt lời.";
      reasonEn = "Trade had FOMO characteristics but closed positively.";
    } else if (c.msgKind === 5 && cf) {
      reasonVi = cf.explanationVi;
      reasonEn = cf.explanationEn;
    } else if (c.msgKind === 6) {
      reasonVi = `Gồng lỗ quá đà vượt quá ngưỡng chịu đựng. Cắt dứt khoát tại SL giúp tiết kiệm +${formatMoney(c.savedOrDiff)}.`;
      reasonEn = `Excessive hold on invalidation. Hard stop at SL would preserve +${formatMoney(c.savedOrDiff)}.`;
    } else if (c.msgKind === 7) {
      reasonVi = `Gồng lỗ dài hạn (${c.actualDurationMin} phút vs trung bình thắng ${raw.avgWinDurationMin} phút). Cắt sớm tiết kiệm ${formatMoney(c.savedOrDiff)}.`;
      reasonEn = `Holding loser for ${c.actualDurationMin}m vs avg win of ${raw.avgWinDurationMin}m. Timely cut saves ${formatMoney(c.savedOrDiff)}.`;
    } else if (c.msgKind === 8) {
      reasonVi = `Chốt non trước TP (ước tính +1.05x = +${formatMoney(c.savedOrDiff)}). Bấm "Kiểm chứng nến" hoặc xem chi tiết để xác thực theo giá thực tế.`;
      reasonEn = `Early exit before TP (heuristic +1.05x = +${formatMoney(c.savedOrDiff)}). Run candle verification or inspect trade to confirm actual TP hit.`;
    }

    return {
      ticket: t.ticket,
      symbol: t.symbol,
      type: t.type,
      volume: t.volume,
      openTime: t.openTime || t.closeTime,
      closeTime: t.closeTime,
      actualPnl: c.actualPnl,
      shadowPnl: c.shadowPnl,
      deltaPnl: c.deltaPnl,
      actualDurationMin: c.actualDurationMin,
      shadowDurationMin: c.shadowDurationMin,
      ruleViolated: RULE_CODE_NAMES[c.ruleCode] ?? null,
      reasonVi,
      reasonEn,
      isHypothetical: c.isHypothetical,
      isReplayVerified: c.isReplayVerified,
      ...(c.cooldownMinutes != null && c.triggerTicket != null
        ? {
            cooldownMinutes: c.cooldownMinutes,
            triggerTicket: c.triggerTicket,
          }
        : {}),
    };
  });

  const recommendations = generateCoachRecommendations({
    dispositionRatio: raw.dispositionRatio,
    dispositionSeverity: raw.dispositionSeverity,
    revengeIncidentCount: raw.revengeIncidentCount,
    lotEscalationCount: raw.lotEscalationCount,
    fomoTradeCount: raw.fomoTradeCount,
    anchoredTradeCount: raw.anchoredTradeCount,
    avgWinDurationMin: raw.avgWinDurationMin,
    avgLossDurationMin: raw.avgLossDurationMin,
    deltaTotalPnl: raw.deltaTotalPnl,
  });

  return {
    biasMetrics: {
      disposition: {
        ratio: raw.dispositionRatio,
        avgWinDurationMin: raw.avgWinDurationMin,
        avgLossDurationMin: raw.avgLossDurationMin,
        score: raw.dispositionScore,
        severity: raw.dispositionSeverity,
        labelVi: "Chỉ số Gồng Lỗ / Chốt Lời (Disposition)",
        labelEn: "Disposition Effect Index",
        detailVi: `Bạn gồng lệnh lỗ trung bình ${raw.avgLossDurationMin} phút, trong khi chỉ gồng lệnh thắng ${raw.avgWinDurationMin} phút (Tỷ số: ${raw.dispositionRatio}x).`,
        detailEn: `Average loss hold time is ${raw.avgLossDurationMin}m vs win hold time of ${raw.avgWinDurationMin}m (Ratio: ${raw.dispositionRatio}x).`,
      },
      revenge: {
        incidentCount: raw.revengeIncidentCount,
        lotEscalationCount: raw.lotEscalationCount,
        score: raw.revengeScore,
        severity: raw.revengeSeverity,
        labelVi: "Chỉ số Đánh Phục Thù (Revenge Trading)",
        labelEn: "Revenge Trading Metric",
        detailVi: `Đã phát hiện ${raw.revengeIncidentCount} lệnh vào trong vòng 15 phút sau khi dính SL (${raw.lotEscalationCount} lần nhồi lot).`,
        detailEn: `Detected ${raw.revengeIncidentCount} trades within 15 minutes post-SL (${raw.lotEscalationCount} lot escalations).`,
      },
      fomo: {
        fomoTradeCount: raw.fomoTradeCount,
        score: raw.fomoScore,
        severity: raw.fomoSeverity,
        labelVi: "Chỉ số Đu Đỉnh / Đu Đáy (FOMO Score)",
        labelEn: "Momentum Chasing (FOMO)",
        detailVi: `Có ${raw.fomoTradeCount} lệnh mang đặc tính vào vội hoặc đuổi giá khi nến đã rời xa vùng thanh khoản tối ưu (POI).`,
        detailEn: `${raw.fomoTradeCount} trades executed prematurely or chased away from optimum POI.`,
      },
      anchoring: {
        anchoredTradeCount: raw.anchoredTradeCount,
        score: raw.anchoringScore,
        severity: raw.anchoringSeverity,
        labelVi: "Chỉ số Neo Giá & Bác Bỏ Cấu Trúc (Anchoring)",
        labelEn: "Anchoring / Invalidation Bias",
        detailVi: `Có ${raw.anchoredTradeCount} lệnh bị gồng quá mức dù cấu trúc thị trường đã thay đổi sang xu hướng ngược lại.`,
        detailEn: `${raw.anchoredTradeCount} trades held stubbornly after structure invalidation.`,
      },
      overallDisciplineScore: raw.overallDisciplineScore,
    },
    comparisons,
    summary: {
      actualTotalPnl: raw.actualTotalPnl,
      shadowTotalPnl: raw.shadowTotalPnl,
      deltaTotalPnl: raw.deltaTotalPnl,
      totalTrades: raw.totalTrades,
      violationCount: raw.violationCount,
      disciplineRate: raw.disciplineRate,
      replayVerifiedCount: raw.replayVerifiedCount,
      heuristicCount: raw.heuristicCount,
    },
    recommendations,
  };
}

/**
 * Main Behavioral Bias Engine & Shadow Account Simulator
 */
export function analyzeBehavioralBiases(
  trades: Mt5HistoryTrade[] = [],
  journalEntries: Record<number, TradeJournalEntry> = {},
  counterfactualMap: Record<number, MarketCounterfactualOutcome> = {},
  serverOffsetHours?: number
): BehavioralAuditReport {
  if (!trades || trades.length === 0) {
    return createEmptyReport();
  }

  const nativeReport = tryNativeBehavioralBiases(
    trades,
    journalEntries,
    counterfactualMap,
    serverOffsetHours,
  );
  if (nativeReport) {
    return nativeReport;
  }

  // Sort trades chronologically by openTime (fallback closeTime)
  const sortedTrades = [...trades].sort((a, b) => {
    const aTime = parseDateMs(a.openTime || a.closeTime, serverOffsetHours);
    const bTime = parseDateMs(b.openTime || b.closeTime, serverOffsetHours);
    return aTime - bTime;
  });

  // Partition into winners, losers, breakevens
  const winDurations: number[] = [];
  const lossDurations: number[] = [];
  let totalWinPnl = 0;
  let totalLossPnl = 0;

  for (const t of sortedTrades) {
    const pnl = getNetTradePnl(t);
    const dur = getTradeDurationMinutes(t, serverOffsetHours);
    if (pnl > 0.01) {
      winDurations.push(dur);
      totalWinPnl += pnl;
    } else if (pnl < -0.01) {
      lossDurations.push(dur);
      totalLossPnl += pnl;
    }
  }

  const avgWinDurationMin = winDurations.length > 0
    ? Math.round(winDurations.reduce((a, b) => a + b, 0) / winDurations.length)
    : 30;
  const avgLossDurationMin = lossDurations.length > 0
    ? Math.round(lossDurations.reduce((a, b) => a + b, 0) / lossDurations.length)
    : 30;

  // 1. Disposition Effect: Ratio of avg loss duration to avg win duration
  const dispositionRatio = avgWinDurationMin > 0
    ? Number((avgLossDurationMin / avgWinDurationMin).toFixed(2))
    : 1.0;

  let dispositionSeverity: BiasSeverity = "low";
  let dispositionScore = 15;
  if (dispositionRatio > 2.0) {
    dispositionSeverity = "severe";
    dispositionScore = Math.min(100, Math.round(dispositionRatio * 35));
  } else if (dispositionRatio > 1.25) {
    dispositionSeverity = "moderate";
    dispositionScore = Math.min(65, Math.round(dispositionRatio * 30));
  } else {
    dispositionScore = Math.max(5, Math.round(dispositionRatio * 15));
  }

  // 2. Overtrading & Revenge Trading Detection (within 15 mins of a loss, or lot escalation)
  let revengeIncidentCount = 0;
  let lotEscalationCount = 0;
  const revengeTickets = new Set<number>();
  const revengeMeta = new Map<number, { cooldownMinutes: number; triggerTicket: number }>();

  for (let i = 0; i < sortedTrades.length; i++) {
    const current = sortedTrades[i];
    const journal = journalEntries[current.ticket];
    const explicitRevenge = journal?.emotion === "Revenge";

    let timeRevenge = false;
    let lotScaled = false;

    // Check against the most recently closed losing trade prior to current open time
    const currOpenMs = parseDateMs(current.openTime || current.closeTime, serverOffsetHours);
    let mostRecentLossTrade: Mt5HistoryTrade | null = null;
    let mostRecentLossCloseMs = 0;

    for (let j = 0; j < sortedTrades.length; j++) {
      const prev = sortedTrades[j];
      if (prev.ticket === current.ticket) continue;
      const prevCloseMs = parseDateMs(prev.closeTime, serverOffsetHours);
      if (prevCloseMs > 0 && currOpenMs >= prevCloseMs) {
        const prevPnl = getNetTradePnl(prev);
        if (prevPnl < -0.01) {
          if (prevCloseMs > mostRecentLossCloseMs) {
            mostRecentLossCloseMs = prevCloseMs;
            mostRecentLossTrade = prev;
          }
        }
      }
    }

    if (mostRecentLossTrade && mostRecentLossCloseMs > 0) {
      const diffMinutes = (currOpenMs - mostRecentLossCloseMs) / 60000;
      if (diffMinutes <= 15) {
        timeRevenge = true;
        revengeMeta.set(current.ticket, {
          cooldownMinutes: Math.max(0, Math.round(diffMinutes)),
          triggerTicket: mostRecentLossTrade.ticket,
        });
        if (current.volume >= Number((mostRecentLossTrade.volume * 1.25).toFixed(2))) {
          lotScaled = true;
          lotEscalationCount++;
        }
      }
    }

    if (explicitRevenge || timeRevenge) {
      revengeIncidentCount++;
      revengeTickets.add(current.ticket);
    }
  }

  const revengeRate = sortedTrades.length > 0 ? revengeIncidentCount / sortedTrades.length : 0;
  const revengeScore = Math.min(100, Math.round(revengeRate * 180 + lotEscalationCount * 15));
  const revengeSeverity: BiasSeverity = revengeScore > 50 ? "severe" : revengeScore > 25 ? "moderate" : "low";

  // 3. FOMO / Chasing Momentum Detection
  let fomoTradeCount = 0;
  const fomoTickets = new Set<number>();

  for (const t of sortedTrades) {
    const journal = journalEntries[t.ticket];
    const explicitFomo = journal?.emotion === "FOMO" || journal?.emotion === "Chased";
    const dur = getTradeDurationMinutes(t, serverOffsetHours);
    const pnl = getNetTradePnl(t);
    
    // Quick panic loss under 3 minutes with negative PnL or tagged
    const panicScalp = dur <= 3 && pnl < -10 && (!t.sl || !t.tp);

    if (explicitFomo || panicScalp) {
      fomoTradeCount++;
      fomoTickets.add(t.ticket);
    }
  }

  const fomoRate = sortedTrades.length > 0 ? fomoTradeCount / sortedTrades.length : 0;
  const fomoScore = Math.min(100, Math.round(fomoRate * 150));
  const fomoSeverity: BiasSeverity = fomoScore > 50 ? "severe" : fomoScore > 20 ? "moderate" : "low";

  // 4. Anchoring / Invalidation Bias (holding losers way too long)
  let anchoredTradeCount = 0;
  const anchoringTickets = new Set<number>();

  for (const t of sortedTrades) {
    const dur = getTradeDurationMinutes(t, serverOffsetHours);
    const pnl = getNetTradePnl(t);
    const journal = journalEntries[t.ticket];
    // Holding a losing trade > 2.5x the average win duration without TP/SL hit
    const excessiveHolding = pnl < -10 && dur > Math.max(60, avgWinDurationMin * 2.5);
    const notesAnchor = journal?.notes?.toLowerCase().includes("gồng") || journal?.notes?.toLowerCase().includes("hy vọng");

    if (excessiveHolding || notesAnchor) {
      anchoredTradeCount++;
      anchoringTickets.add(t.ticket);
    }
  }

  const anchoringRate = sortedTrades.length > 0 ? anchoredTradeCount / sortedTrades.length : 0;
  const anchoringScore = Math.min(100, Math.round(anchoringRate * 160));
  const anchoringSeverity: BiasSeverity = anchoringScore > 50 ? "severe" : anchoringScore > 20 ? "moderate" : "low";

  // Base behavioral penalty (EarlyExit rate penalty applied after comparisons loop)
  const penalty = (dispositionScore * 0.3) + (revengeScore * 0.3) + (fomoScore * 0.2) + (anchoringScore * 0.2);

  // 5. Shadow Account Simulation & Trade Comparisons
  const comparisons: ShadowTradeComparison[] = [];
  let actualTotalPnl = 0;
  let shadowTotalPnl = 0;
  let totalViolations = 0;

  for (const t of sortedTrades) {
    const actualPnl = Number(getNetTradePnl(t).toFixed(2));
    const dur = getTradeDurationMinutes(t, serverOffsetHours);
    const journal = journalEntries[t.ticket];
    const isRevenge = revengeTickets.has(t.ticket);
    const revInfo = revengeMeta.get(t.ticket);
    const isFomo = fomoTickets.has(t.ticket);
    const isAnchored = anchoringTickets.has(t.ticket);
    const isEarlyExit = journal?.emotion === "EarlyExit" || (actualPnl > 0 && t.tp && t.tp > 0 && isSignificantlyBeforeTp(t));
    const cf = counterfactualMap[t.ticket];

    let shadowPnl = actualPnl;
    let shadowDurationMin = dur;
    let ruleViolated: ShadowTradeComparison["ruleViolated"] = null;
    let reasonVi = "Giao dịch tuân thủ đúng kế hoạch và kỷ luật đề ra.";
    let reasonEn = "Trade adhered strictly to discipline and execution rules.";
    let isHypothetical = false;
    let isReplayVerified = false;

    // 1. Entry Violations Take Precedence:
    // If a trade violates entry rules (Revenge / FOMO), it should never have been opened.
    // Market counterfactual post-exit replay cannot absolve an undisciplined entry.
    if (isRevenge) {
      ruleViolated = "Revenge";
      totalViolations++;
      shadowPnl = 0;
      shadowDurationMin = 0;
      isHypothetical = !cf;
      isReplayVerified = !!cf;
      const cooldownContextVi = revInfo
        ? ` (mở sau lệnh lỗ #${revInfo.triggerTicket} đúng ${revInfo.cooldownMinutes}m < 15m)`
        : " (ngưng giao dịch 15 phút sau lệnh dính SL)";
      const cooldownContextEn = revInfo
        ? ` (opened ${revInfo.cooldownMinutes}m after loss #${revInfo.triggerTicket}, < 15m cooldown)`
        : " via strict 15-minute cooldown";
      reasonVi = actualPnl < 0
        ? `Tránh được khoản lỗ ${formatMoney(Math.abs(actualPnl))}${cooldownContextVi}.`
        : `Quy tắc kỷ luật yêu cầu bỏ lệnh vào vội${cooldownContextVi}.`;
      reasonEn = actualPnl < 0
        ? `Disciplined avoidance: Saved loss of ${formatMoney(Math.abs(actualPnl))}${cooldownContextEn}.`
        : `Disciplined trading skips emotional re-entries${cooldownContextEn}.`;
    } else if (isFomo) {
      ruleViolated = "FOMO";
      totalViolations++;
      isHypothetical = !cf;
      isReplayVerified = !!cf;
      if (actualPnl < 0) {
        shadowPnl = 0;
        shadowDurationMin = 0;
        reasonVi = `Lệnh FOMO đuổi giá. Tiết kiệm khoản lỗ ${formatMoney(Math.abs(actualPnl))} theo nguyên tắc kỷ luật tránh vào lệnh vội vã.`;
        reasonEn = `Chased momentum entry. Disciplined avoidance would save loss of ${formatMoney(Math.abs(actualPnl))}.`;
      } else {
        reasonVi = "Lệnh có yếu tố FOMO đuổi giá nhưng may mắn chốt lời.";
        reasonEn = "Trade had FOMO characteristics but closed positively.";
      }
    } else if (cf) {
      // 2. Post-exit market counterfactual ground truth for validly entered trades
      shadowPnl = cf.shadowPnl;
      isReplayVerified = true;
      isHypothetical = false;
      if (cf.verdict === "ProtectiveExit") {
        ruleViolated = "ProtectiveExit";
        // Protective exit preserved capital, not an indiscipline violation
        reasonVi = cf.explanationVi;
        reasonEn = cf.explanationEn;
      } else if (cf.verdict === "EarlyExit") {
        ruleViolated = "EarlyExit";
        totalViolations++;
        reasonVi = cf.explanationVi;
        reasonEn = cf.explanationEn;
      } else if (cf.verdict === "Disciplined") {
        if (isAnchored && actualPnl < 0) {
          ruleViolated = "Anchoring";
          totalViolations++;
          isHypothetical = true;
          isReplayVerified = true;
          const cappedLoss = calculatePredefinedSlLoss(t, actualPnl);
          shadowPnl = Number(cappedLoss.toFixed(2));
          shadowDurationMin = avgWinDurationMin;
          const diff = shadowPnl - actualPnl;
          reasonVi = `Gồng lỗ quá đà vượt quá ngưỡng chịu đựng. Cắt dứt khoát tại SL giúp tiết kiệm +${formatMoney(diff)}.`;
          reasonEn = `Excessive hold on invalidation. Hard stop at SL would preserve +${formatMoney(diff)}.`;
        } else if (dispositionRatio > 2.0 && actualPnl < 0 && dur > avgWinDurationMin * 1.8) {
          ruleViolated = "Disposition";
          totalViolations++;
          isHypothetical = true;
          isReplayVerified = true;
          const cappedLoss = calculatePredefinedSlLoss(t, actualPnl);
          shadowPnl = Number(cappedLoss.toFixed(2));
          const saved = shadowPnl - actualPnl;
          reasonVi = `Gồng lỗ dài hạn (${dur} phút vs trung bình thắng ${avgWinDurationMin} phút). Cắt sớm tiết kiệm ${formatMoney(saved)}.`;
          reasonEn = `Holding loser for ${dur}m vs avg win of ${avgWinDurationMin}m. Timely cut saves ${formatMoney(saved)}.`;
        } else {
          ruleViolated = null;
          reasonVi = cf.explanationVi;
          reasonEn = cf.explanationEn;
        }
      }
    } else if (isEarlyExit && actualPnl > 0) {
      ruleViolated = "EarlyExit";
      totalViolations++;
      isHypothetical = true;
      isReplayVerified = false;
      // Conservative 1.05x buffer instead of naive fantasy 1.5x - 2.0x
      const estimatedFullPnl = calculateTargetPnl(t, actualPnl);
      shadowPnl = Number(Math.max(actualPnl, estimatedFullPnl).toFixed(2));
      shadowDurationMin = dur;
      const diff = shadowPnl - actualPnl;
      reasonVi = `Chốt non trước TP (ước tính +1.05x = +${formatMoney(diff)}). Bấm "Kiểm chứng nến" hoặc xem chi tiết để xác thực theo giá thực tế.`;
      reasonEn = `Early exit before TP (heuristic +1.05x = +${formatMoney(diff)}). Run candle verification or inspect trade to confirm actual TP hit.`;
    } else if (isAnchored && actualPnl < 0) {
      ruleViolated = "Anchoring";
      totalViolations++;
      isHypothetical = true;
      isReplayVerified = false;
      // Disciplined rule: Cut loss immediately at predefined 1R stop loss level
      const cappedLoss = calculatePredefinedSlLoss(t, actualPnl);
      shadowPnl = Number(cappedLoss.toFixed(2));
      shadowDurationMin = avgWinDurationMin;
      const diff = shadowPnl - actualPnl;
      reasonVi = `Gồng lỗ quá đà vượt quá ngưỡng chịu đựng. Cắt dứt khoát tại SL giúp tiết kiệm +${formatMoney(diff)}.`;
      reasonEn = `Excessive hold on invalidation. Hard stop at SL would preserve +${formatMoney(diff)}.`;
    } else if (dispositionRatio > 2.0 && actualPnl < 0 && dur > avgWinDurationMin * 1.8) {
      ruleViolated = "Disposition";
      totalViolations++;
      isHypothetical = true;
      isReplayVerified = false;
      const cappedLoss = calculatePredefinedSlLoss(t, actualPnl);
      shadowPnl = Number(cappedLoss.toFixed(2));
      const saved = shadowPnl - actualPnl;
      reasonVi = `Gồng lỗ dài hạn (${dur} phút vs trung bình thắng ${avgWinDurationMin} phút). Cắt sớm tiết kiệm ${formatMoney(saved)}.`;
      reasonEn = `Holding loser for ${dur}m vs avg win of ${avgWinDurationMin}m. Timely cut saves ${formatMoney(saved)}.`;
    }
    actualTotalPnl += actualPnl;
    shadowTotalPnl += shadowPnl;

    comparisons.push({
      ticket: t.ticket,
      symbol: t.symbol,
      type: t.type,
      volume: t.volume,
      openTime: t.openTime || t.closeTime,
      closeTime: t.closeTime,
      actualPnl,
      shadowPnl,
      deltaPnl: Number((shadowPnl - actualPnl).toFixed(2)),
      actualDurationMin: dur,
      shadowDurationMin,
      ruleViolated,
      reasonVi,
      reasonEn,
      isHypothetical,
      isReplayVerified,
      ...(revInfo
        ? {
            cooldownMinutes: revInfo.cooldownMinutes,
            triggerTicket: revInfo.triggerTicket,
          }
        : {}),
    });
  }

  const deltaTotalPnl = Number((shadowTotalPnl - actualTotalPnl).toFixed(2));
  const disciplineRate = sortedTrades.length > 0
    ? Math.round(((sortedTrades.length - totalViolations) / sortedTrades.length) * 100)
    : 100;
  const earlyExitViolationCount = comparisons.filter((c) => c.ruleViolated === "EarlyExit").length;
  const earlyExitRate = sortedTrades.length > 0 ? earlyExitViolationCount / sortedTrades.length : 0;
  const earlyExitPenalty = Math.min(25, Math.round(earlyExitRate * 65));
  const overallDisciplineScore = Math.max(0, Math.min(100, Math.round(100 - penalty - earlyExitPenalty)));

  // Generate actionable AI behavioral coach recommendations
  const recommendations = generateCoachRecommendations({
    dispositionRatio,
    dispositionSeverity,
    revengeIncidentCount,
    lotEscalationCount,
    fomoTradeCount,
    anchoredTradeCount,
    avgWinDurationMin,
    avgLossDurationMin,
    deltaTotalPnl,
  });

  return {
    biasMetrics: {
      disposition: {
        ratio: dispositionRatio,
        avgWinDurationMin,
        avgLossDurationMin,
        score: dispositionScore,
        severity: dispositionSeverity,
        labelVi: "Chỉ số Gồng Lỗ / Chốt Lời (Disposition)",
        labelEn: "Disposition Effect Index",
        detailVi: `Bạn gồng lệnh lỗ trung bình ${avgLossDurationMin} phút, trong khi chỉ gồng lệnh thắng ${avgWinDurationMin} phút (Tỷ số: ${dispositionRatio}x).`,
        detailEn: `Average loss hold time is ${avgLossDurationMin}m vs win hold time of ${avgWinDurationMin}m (Ratio: ${dispositionRatio}x).`,
      },
      revenge: {
        incidentCount: revengeIncidentCount,
        lotEscalationCount,
        score: revengeScore,
        severity: revengeSeverity,
        labelVi: "Chỉ số Đánh Phục Thù (Revenge Trading)",
        labelEn: "Revenge Trading Metric",
        detailVi: `Đã phát hiện ${revengeIncidentCount} lệnh vào trong vòng 15 phút sau khi dính SL (${lotEscalationCount} lần nhồi lot).`,
        detailEn: `Detected ${revengeIncidentCount} trades within 15 minutes post-SL (${lotEscalationCount} lot escalations).`,
      },
      fomo: {
        fomoTradeCount,
        score: fomoScore,
        severity: fomoSeverity,
        labelVi: "Chỉ số Đu Đỉnh / Đu Đáy (FOMO Score)",
        labelEn: "Momentum Chasing (FOMO)",
        detailVi: `Có ${fomoTradeCount} lệnh mang đặc tính vào vội hoặc đuổi giá khi nến đã rời xa vùng thanh khoản tối ưu (POI).`,
        detailEn: `${fomoTradeCount} trades executed prematurely or chased away from optimum POI.`,
      },
      anchoring: {
        anchoredTradeCount,
        score: anchoringScore,
        severity: anchoringSeverity,
        labelVi: "Chỉ số Neo Giá & Bác Bỏ Cấu Trúc (Anchoring)",
        labelEn: "Anchoring / Invalidation Bias",
        detailVi: `Có ${anchoredTradeCount} lệnh bị gồng quá mức dù cấu trúc thị trường đã thay đổi sang xu hướng ngược lại.`,
        detailEn: `${anchoredTradeCount} trades held stubbornly after structure invalidation.`,
      },
      overallDisciplineScore,
    },
    comparisons,
    summary: {
      actualTotalPnl: Number(actualTotalPnl.toFixed(2)),
      shadowTotalPnl: Number(shadowTotalPnl.toFixed(2)),
      deltaTotalPnl,
      totalTrades: sortedTrades.length,
      violationCount: totalViolations,
      disciplineRate,
      replayVerifiedCount: comparisons.filter((c) => c.isReplayVerified).length,
      heuristicCount: comparisons.filter((c) => c.isHypothetical).length,
    },
    recommendations,
  };
}

/**
 * Checks if trade closed significantly before target TP
 */
function isSignificantlyBeforeTp(trade: Mt5HistoryTrade): boolean {
  if (!trade.tp || !trade.openPrice || !trade.closePrice) return false;
  if (trade.type === "BUY") {
    const totalTarget = trade.tp - trade.openPrice;
    const actualGained = trade.closePrice - trade.openPrice;
    return totalTarget > 0 && actualGained > 0 && (actualGained / totalTarget) < 0.65;
  } else {
    const totalTarget = trade.openPrice - trade.tp;
    const actualGained = trade.openPrice - trade.closePrice;
    return totalTarget > 0 && actualGained > 0 && (actualGained / totalTarget) < 0.65;
  }
}

/**
 * Calculates theoretical profit if trade hit predetermined TP or 2:1 RR target
 */
function calculateTargetPnl(_trade: Mt5HistoryTrade, actualPnl: number): number {
  // Conservative 1.05x buffer to prevent ungrounded fantasy inflation (1.5x - 2.0x)
  // when counterfactual replay candles are absent.
  return Number((actualPnl * 1.05).toFixed(2));
}
/**
 * Calculates stop-loss capped loss for trades that had runaway losses
 */
function calculatePredefinedSlLoss(trade: Mt5HistoryTrade, actualLoss: number): number {
  if (trade.sl && trade.openPrice && trade.closePrice) {
    const plannedSlDist = Math.abs(trade.sl - trade.openPrice);
    const actualLossDist = Math.abs(trade.closePrice - trade.openPrice);
    if (actualLossDist > plannedSlDist && plannedSlDist > 0) {
      const ratio = plannedSlDist / actualLossDist;
      return actualLoss * ratio;
    }
  }
  // Standard discipline rule caps runaway loss to -1.5x average win or -50% of runaway
  return actualLoss * 0.55;
}

const USD_NUMBER_FMT = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatMoney(amount: number): string {
  if (amount < 0) {
    return `-$${USD_NUMBER_FMT.format(Math.abs(amount))}`;
  }
  return `$${USD_NUMBER_FMT.format(amount)}`;
}

function generateCoachRecommendations(params: {
  dispositionRatio: number;
  dispositionSeverity: BiasSeverity;
  revengeIncidentCount: number;
  lotEscalationCount: number;
  fomoTradeCount: number;
  anchoredTradeCount: number;
  avgWinDurationMin: number;
  avgLossDurationMin: number;
  deltaTotalPnl: number;
}): CoachRecommendation[] {
  const recs: CoachRecommendation[] = [];

  if (params.revengeIncidentCount > 0) {
    recs.push({
      id: "rec-revenge-cooldown",
      titleVi: "Bật Chế Độ Cooldown 15 Phút Sau Lệnh Dính SL",
      titleEn: "Enable 15-Minute Cooldown After Stop Loss",
      descVi: `Bạn đã thực hiện ${params.revengeIncidentCount} lệnh vội vã sau khi lỗ. Hãy quy định rời khỏi bàn máy tính tối thiểu 15 phút sau bất kỳ lệnh SL nào để thanh lọc dopamine.`,
      descEn: `Detected ${params.revengeIncidentCount} rushed ${params.revengeIncidentCount === 1 ? "re-entry" : "re-entries"} post-SL. Step away from charts for at least 15 minutes after a loss to reset emotional state.`,
      severity: params.revengeIncidentCount >= 2 ? "danger" : "warning",
    });
  }

  if (params.dispositionRatio > 1.5) {
    recs.push({
      id: "rec-disposition-tp",
      titleVi: "Quy Tắc: Cắt Lỗ Cứng & Dời SL Hòa Vốn Thay Vì Chốt Non",
      titleEn: "Hard Stop Loss & Breakeven Runner Rules",
      descVi: `Thời gian gồng lỗ (${params.avgLossDurationMin}m) gấp ${params.dispositionRatio} lần gồng lãi (${params.avgWinDurationMin}m). Đề xuất chỉ chốt một nửa tại TP1 và dời SL về hòa vốn để phần còn lại chạy đến vùng thanh khoản tiếp theo.`,
      descEn: `Average loss duration (${params.avgLossDurationMin}m) is ${params.dispositionRatio}x average win (${params.avgWinDurationMin}m). Take partials at TP1 and move SL to breakeven instead of closing early.`,
      severity: params.dispositionSeverity === "severe" ? "danger" : "warning",
    });
  }

  if (params.fomoTradeCount > 0) {
    recs.push({
      id: "rec-fomo-limit-only",
      titleVi: "Chỉ Đặt Lệnh Limit Tại Vùng Order Block / FVG",
      titleEn: "Use Limit Orders Only at Key POIs",
      descVi: "Tuyệt đối không dùng Market Execution đuổi theo các cây nến mở rộng (Expansion). Hãy chờ giá hồi (Retracement) về vùng chiết khấu Discount trước khi giải ngân.",
      descEn: "Never chase impulsive expansion candles with Market orders. Wait patiently for retracements into discount POIs.",
      severity: "info",
    });
  }

  if (params.deltaTotalPnl > 0) {
    recs.push({
      id: "rec-delta-pnl-summary",
      titleVi: `Khoản Lợi Nhuận Bỏ Lỡ Do Tâm Lý: +${formatMoney(params.deltaTotalPnl)}`,
      titleEn: `PnL Left on the Table Due to Emotional Leaks: +${formatMoney(params.deltaTotalPnl)}`,
      descVi: `Nếu bạn tuân thủ tuyệt đối quy tắc kỷ luật SMC và không vi phạm 4 thiên vị tâm lý trên, tài khoản của bạn sẽ có thêm +${formatMoney(params.deltaTotalPnl)}.`,
      descEn: `Adhering strictly to SMC discipline without the 4 behavioral biases would have yielded an extra +${formatMoney(params.deltaTotalPnl)}.`,
      severity: params.deltaTotalPnl > 500 ? "warning" : "info",
    });
  }

  // Fallback healthy recommendation if trader has strong discipline
  if (recs.length === 0) {
    recs.push({
      id: "rec-good-discipline",
      titleVi: "Kỷ Luật Giao Dịch Đạt Chuẩn Tổ Chức",
      titleEn: "Institutional-Grade Trade Discipline",
      descVi: "Dữ liệu cho thấy bạn duy trì tỷ số gồng lãi tốt và không có dấu hiệu phục thù. Hãy tiếp tục duy trì quy trình kiểm soát rủi ro hiện tại.",
      descEn: "Your metrics show disciplined holding times and zero revenge behavior. Continue maintaining your risk parameters.",
      severity: "info",
    });
  }

  return recs;
}

/**
 * Creates empty fallback report when no trades exist
 */
function createEmptyReport(): BehavioralAuditReport {
  return {
    biasMetrics: {
      disposition: {
        ratio: 1.0,
        avgWinDurationMin: 0,
        avgLossDurationMin: 0,
        score: 0,
        severity: "low",
        labelVi: "Chỉ số Gồng Lỗ / Chốt Lời",
        labelEn: "Disposition Effect Index",
        detailVi: "Chưa đủ dữ liệu lịch sử lệnh để phân tích.",
        detailEn: "Insufficient trade history to compute metric.",
      },
      revenge: {
        incidentCount: 0,
        lotEscalationCount: 0,
        score: 0,
        severity: "low",
        labelVi: "Chỉ số Đánh Phục Thù",
        labelEn: "Revenge Trading Metric",
        detailVi: "Không có lệnh nào vi phạm thời gian hồi tâm lý.",
        detailEn: "No post-loss rushed executions detected.",
      },
      fomo: {
        fomoTradeCount: 0,
        score: 0,
        severity: "low",
        labelVi: "Chỉ số Đu Đỉnh / Đu Đáy (FOMO)",
        labelEn: "Momentum Chasing (FOMO)",
        detailVi: "Chưa ghi nhận lệnh đuổi giá.",
        detailEn: "No FOMO entries detected.",
      },
      anchoring: {
        anchoredTradeCount: 0,
        score: 0,
        severity: "low",
        labelVi: "Chỉ số Neo Giá & Bác Bỏ Cấu Trúc",
        labelEn: "Anchoring / Invalidation Bias",
        detailVi: "Chưa ghi nhận lệnh gồng quá mức.",
        detailEn: "No stubborn invalidation holds detected.",
      },
      overallDisciplineScore: 100,
    },
    comparisons: [],
    summary: {
      actualTotalPnl: 0,
      shadowTotalPnl: 0,
      deltaTotalPnl: 0,
      totalTrades: 0,
      violationCount: 0,
      disciplineRate: 100,
      replayVerifiedCount: 0,
      heuristicCount: 0,
    },
    recommendations: [
      {
        id: "rec-empty",
        titleVi: "Chờ Dữ Liệu Giao Dịch",
        titleEn: "Awaiting Trade History",
        descVi: "Hãy kết nối tài khoản MT5 hoặc nhập nhật ký giao dịch để hệ thống kích hoạt Shadow Account và đo lường thiên vị tâm lý.",
        descEn: "Connect your MT5 account or log journal entries to enable the Shadow Account simulator.",
        severity: "info",
      },
    ],
  };
}

/**
 * High-quality sample dataset for demo and offline exploration (matching Vibe-Trading methodology)
 */
export const SAMPLE_BEHAVIORAL_TRADES: Mt5HistoryTrade[] = [
  {
    ticket: 881001,
    symbol: "XAUUSD",
    type: "BUY",
    volume: 0.5,
    openPrice: 2640.5,
    closePrice: 2644.5,
    sl: 2635.0,
    tp: 2658.0,
    profit: 200.0,
    swap: 0,
    commission: -4.5,
    openTime: "2026-10-15T13:30:00.000Z",
    closeTime: "2026-10-15T13:55:00.000Z", // 25 mins win, exited way before TP 2658
    comment: "NY Open FVG Long",
  },
  {
    ticket: 881002,
    symbol: "XAUUSD",
    type: "BUY",
    volume: 0.5,
    openPrice: 2650.0,
    closePrice: 2638.0,
    sl: 2644.0,
    tp: 2665.0,
    profit: -600.0,
    swap: 0,
    commission: -4.5,
    openTime: "2026-10-15T14:10:00.000Z",
    closeTime: "2026-10-15T16:20:00.000Z", // 130 mins hold! Held past SL 2644 down to 2638
    comment: "Chasing breakout",
  },
  {
    ticket: 881003,
    symbol: "XAUUSD",
    type: "SELL",
    volume: 1.0, // Lot scaled 2x after loss!
    openPrice: 2636.0,
    closePrice: 2632.0,
    sl: 2642.0,
    tp: 2620.0,
    profit: -400.0, // Chopped out
    swap: 0,
    commission: -9.0,
    openTime: "2026-10-15T16:24:00.000Z", // Entered only 4 mins after losing ticket 881002!
    closeTime: "2026-10-15T16:35:00.000Z",
    comment: "Revenge short",
  },
  {
    ticket: 881004,
    symbol: "EURUSD",
    type: "SELL",
    volume: 0.8,
    openPrice: 1.0880,
    closePrice: 1.0820,
    sl: 1.0910,
    tp: 1.0820,
    profit: 480.0,
    swap: 0,
    commission: -7.0,
    openTime: "2026-10-16T08:00:00.000Z",
    closeTime: "2026-10-16T10:30:00.000Z",
    comment: "London KZ OB Sweep",
  },
];

export const SAMPLE_BEHAVIORAL_JOURNAL: Record<number, TradeJournalEntry> = {
  881001: {
    ticket: 881001,
    tags: ["FVG (Fair Value Gap)", "New York Killzone"],
    grade: "B",
    emotion: "EarlyExit",
    notes: "Chốt non khi thấy nến M5 giật ngược dù cấu trúc H1 vẫn Bullish.",
    updatedAt: "2026-10-15T14:00:00.000Z",
  },
  881002: {
    ticket: 881002,
    tags: ["Breakout"],
    grade: "D",
    emotion: "FOMO",
    notes: "Đu đỉnh khi giá đã chạy xa vùng discount. Khi giá dính SL không chịu cắt mà tháo SL gồng tiếp.",
    updatedAt: "2026-10-15T16:30:00.000Z",
  },
  881003: {
    ticket: 881003,
    tags: ["News Volatility"],
    grade: "D",
    emotion: "Revenge",
    notes: "Cay cú lệnh trước nên nhồi x2 lot đánh ngược chiều ngay lập tức.",
    updatedAt: "2026-10-15T16:40:00.000Z",
  },
  881004: {
    ticket: 881004,
    tags: ["Order Block (OB)", "London Killzone"],
    grade: "A+",
    emotion: "Disciplined",
    notes: "Kỷ luật chuẩn bài London sweep. Chạm đủ TP 1.0820.",
    updatedAt: "2026-10-16T11:00:00.000Z",
  },
};
