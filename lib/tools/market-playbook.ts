import { tool, zodSchema } from "ai";
import { z } from "zod";

import type { OhlcBar } from "@/lib/forex/analyze";
import { fetchEconomicCalendar } from "@/lib/forex/calendar";
import { queryHistoricalCandles } from "@/lib/forex/candle-storage";
import { resolveForexSymbol } from "@/lib/forex/instruments";
import { fetchForexSeries, type ForexTimeframe } from "@/lib/forex/series-fetcher";
import { ORB_SYMBOLS } from "@/lib/orb/orb-engine";
import { buildOrbTelemetry } from "@/lib/orb/orb-service";
import { runPlaybookPipeline } from "@/lib/playbook";
import type { NewsEventLite } from "@/lib/signals/news-window";
import type { ExecutionModel } from "@/lib/signals/price-action-engine";
import {
  getLatestSignalForPair,
  getOpenSignalForPair,
  listTrackedSignals,
} from "@/lib/signals/signal-repository";
import { ForexSymbolSchema, TimeframeSchema } from "./schemas";
import { formatToolModelOutput, withTimeout } from "./shared";

const PlaybookModeSchema = z.enum(["evaluate", "backtest", "signals", "orb"]);
const ExecutionModelSchema = z.enum(["confirmation", "retest", "limit_ce"]);

const MarketPlaybookInputSchema = z.object({
  symbol: ForexSymbolSchema,
  mode: PlaybookModeSchema.optional()
    .default("evaluate")
    .describe(
      "evaluate (Playbook 2026 8-stage setup + 3 execution models + 9-pt A+ scorecard + OTE) | backtest (100-trade quantitative edge, SQN, Wilson CI, MAE/MFE, session & setup attribution) | signals (SQLite tracked live signal lifecycle & accuracy) | orb (NY Opening Range Breakout + FVG for XAUUSD/NAS100/US500/US30).",
    ),
  timeframe: TimeframeSchema.optional().describe(
    "LTF execution timeframe. Default m5 (evaluate/backtest) or all (signals).",
  ),
  htfTimeframe: TimeframeSchema.optional().describe(
    "HTF structure map timeframe. Default h4.",
  ),
  executionModel: ExecutionModelSchema.optional()
    .default("limit_ce")
    .describe("Preferred execution model: confirmation | retest | limit_ce."),
  accountBalance: z.number().positive().optional().describe("Account equity in USD (default 10000)."),
  riskPercent: z.number().min(0.1).max(5).optional().describe("Risk per trade % (default 0.5)."),
});

export type MarketPlaybookInput = z.infer<typeof MarketPlaybookInputSchema>;

function mergeBarsChronological(historical: OhlcBar[], live: OhlcBar[], maxBars: number): OhlcBar[] {
  if (historical.length === 0) return live.slice(-maxBars);
  if (live.length === 0) return historical.slice(-maxBars);
  const byTs = new Map<number, OhlcBar>();
  for (const b of historical) byTs.set(b.timestamp, b);
  for (const b of live) byTs.set(b.timestamp, b);
  return Array.from(byTs.values())
    .sort((a, b) => a.timestamp - b.timestamp)
    .slice(-maxBars);
}

async function loadCalendarLite(): Promise<NewsEventLite[]> {
  try {
    const cal = await withTimeout(fetchEconomicCalendar(), 1200, "PLAYBOOK_CALENDAR");
    if ("error" in cal || !Array.isArray(cal.events)) return [];
    return cal.events
      .filter((e) => e.impact === "high")
      .map((e) => ({
        title: e.title,
        currency: e.currency,
        impact: e.impact,
        at: e.at,
      }));
  } catch {
    return [];
  }
}

export async function runMarketPlaybook(args: MarketPlaybookInput) {
  const cleanSym = resolveForexSymbol(args.symbol) || args.symbol.toUpperCase();
  const mode = args.mode ?? "evaluate";
  const ltf = (args.timeframe ?? "m5") as ForexTimeframe;
  const htf = (args.htfTimeframe ?? "h4") as ForexTimeframe;
  const executionModel: ExecutionModel = args.executionModel ?? "limit_ce";
  const accountBalance = args.accountBalance ?? 10_000;
  const riskPercent = args.riskPercent ?? 0.5;

  if (mode === "signals") {
    const { signals, stats } = listTrackedSignals({
      symbol: cleanSym,
      timeframe: args.timeframe ?? "all",
      source: "live",
      limit: 15,
    });
    const compactSignals = signals.map((s) => ({
      id: s.id,
      symbol: s.symbol,
      timeframe: s.timeframe,
      stance: s.stance,
      setup: s.setup,
      setupNameVi: s.setupNameVi,
      executionModel: s.executionModel,
      status: s.status,
      entryPrice: s.entryPrice,
      stopLoss: s.stopLoss,
      takeProfit1: s.takeProfit1,
      takeProfit2: s.takeProfit2,
      rrRatio: s.rrRatio,
      scoreTotal: s.scoreTotal,
      scoreGrade: s.scoreGrade,
      realizedRr: s.realizedRr,
      pnlPips: s.pnlPips,
      maxFavorablePips: s.maxFavorablePips,
      maxAdversePips: s.maxAdversePips,
      createdAt: s.createdAt,
    }));

    const openCount = compactSignals.filter(
      (s) => s.status === "PENDING" || s.status === "ACTIVE" || s.status === "TP1_HIT",
    ).length;

    const modelBrief = [
      `PLAYBOOK_SIGNALS ${cleanSym} (${args.timeframe?.toUpperCase() ?? "ALL"})`,
      `total=${stats.totalSignals} open=${openCount} closed=${stats.closedTradesCount}`,
      `WR=${stats.winRatePct}% netR=${stats.totalPnlR}R exp=${stats.expectancyR}R PF=${stats.profitFactor}`,
      compactSignals[0]
        ? `latest=[${compactSignals[0].status} ${compactSignals[0].stance.toUpperCase()} ${compactSignals[0].setup} score=${compactSignals[0].scoreTotal}/9 entry=${compactSignals[0].entryPrice} sl=${compactSignals[0].stopLoss} tp1=${compactSignals[0].takeProfit1}]`
        : "latest=none",
    ].join(" | ");

    return {
      kind: "market_playbook" as const,
      mode: "signals" as const,
      symbol: cleanSym,
      timeframe: args.timeframe ?? "all",
      stats,
      signals: compactSignals,
      modelBrief,
    };
  }

  if (mode === "orb") {
    if (!(ORB_SYMBOLS as readonly string[]).includes(cleanSym)) {
      return {
        kind: "market_playbook" as const,
        mode: "orb" as const,
        symbol: cleanSym,
        supported: false,
        supportedSymbols: [...ORB_SYMBOLS],
        error: `ORB + FVG hiện chỉ hỗ trợ ${ORB_SYMBOLS.join(", ")} (chưa hỗ trợ ${cleanSym}).`,
      };
    }
    const orb = await buildOrbTelemetry({
      symbol: cleanSym,
      accountBalance,
      riskPercent,
    });
    const ls = orb.liveState;
    const activeSig = orb.openSignal ?? orb.latestSignal;
    const modelBrief = [
      `ORB_FVG ${orb.symbol} (${orb.timeframe.toUpperCase()}) phase=${ls.phase} date=${ls.nyDate}`,
      `price=${ls.latestPrice ?? "-"} OR_H=${ls.orHigh ?? "-"} OR_L=${ls.orLow ?? "-"}`,
      activeSig
        ? `sig=[${activeSig.status} ${activeSig.stance.toUpperCase()} entry=${activeSig.entryPrice} sl=${activeSig.stopLoss} tp=${activeSig.takeProfit} rr=${activeSig.rrRatio}]`
        : "sig=none",
      `portfolio=[trades=${orb.stats.totalTrades} WR=${orb.stats.winRatePct}% netR=${orb.stats.totalPnlR}R PF=${orb.stats.profitFactor}]`,
    ].join(" | ");

    return {
      kind: "market_playbook" as const,
      mode: "orb" as const,
      symbol: orb.symbol,
      timeframe: orb.timeframe,
      supported: true,
      liveState: orb.liveState,
      openSignal: orb.openSignal,
      latestSignal: orb.latestSignal,
      stats: orb.stats,
      dataSource: orb.dataSource,
      modelBrief,
    };
  }

  // mode === "evaluate" | "backtest"
  const [ltfRes, htfRes, calendarEvents] = await Promise.all([
    fetchForexSeries({
      symbol: cleanSym,
      timeframe: ltf,
      lookbackDays: ltf === "m5" ? 5 : 10,
      maxChartBars: 250,
    }),
    htf !== ltf
      ? fetchForexSeries({
          symbol: cleanSym,
          timeframe: htf,
          lookbackDays: htf === "d1" ? 60 : 21,
          maxChartBars: 140,
        })
      : Promise.resolve(null),
    loadCalendarLite(),
  ]);

  if ("error" in ltfRes) {
    return { error: ltfRes.error, symbol: cleanSym };
  }

  const ltfBars = ltfRes.bars.slice(-250);
  const htfBars =
    htfRes && !("error" in htfRes) && htfRes.bars.length > 0
      ? htfRes.bars.slice(-140)
      : undefined;

  let backtestLtfBars: OhlcBar[] | undefined;
  let backtestHtfBars: OhlcBar[] | undefined;
  const includeBacktest = mode === "backtest";

  if (includeBacktest) {
    try {
      const deepLtf = queryHistoricalCandles({ symbol: cleanSym, timeframe: ltf, limit: 2500 });
      backtestLtfBars = deepLtf.length > ltfBars.length
        ? mergeBarsChronological(deepLtf, ltfBars, 2500)
        : ltfBars;
      if (htf !== ltf) {
        const deepHtf = queryHistoricalCandles({ symbol: cleanSym, timeframe: htf, limit: 600 });
        if (deepHtf.length > (htfBars?.length ?? 0)) {
          backtestHtfBars = mergeBarsChronological(deepHtf, htfBars ?? [], 600);
        }
      }
    } catch {
      backtestLtfBars = ltfBars;
    }
  }

  const report = runPlaybookPipeline({
    symbol: cleanSym,
    timeframe: ltf,
    htfTimeframe: htf,
    ltfBars,
    htfBars,
    backtestLtfBars,
    backtestHtfBars,
    includeBacktest,
    executionModel,
    accountBalance,
    riskPercent,
    calendarEvents,
  });

  if (mode === "backtest") {
    const audit = report.stage8Audit;
    const sqn = audit.analytics.sqn;
    const wilson = audit.analytics.accuracy.wilsonCi95;
    const topSetups = audit.setupBreakdown
      .filter((s) => s.tradesCount > 0)
      .sort((a, b) => b.totalPnlR - a.totalPnlR)
      .slice(0, 4)
      .map((s) => `${s.setup}(${s.tradesCount}t,WR=${s.winRate}%,E=${s.expectancyR}R,PF=${s.profitFactor})`);
    const sessAttr = audit.analytics.sessionBreakdown
      .filter((s) => s.tradesCount > 0)
      .map((s) => `${s.labelEn}:${s.tradesCount}t/${s.winRatePct}%/${s.totalPnlR}R`);
    const streakRow = audit.analytics.actualWinRateStreakRow;

    const modelBrief = [
      `PLAYBOOK_BACKTEST ${cleanSym} (${ltf.toUpperCase()}<-${htf.toUpperCase()}, ${executionModel})`,
      `candles=${audit.sampleCandles} trades=${audit.totalTrades}(W=${audit.winTrades}/L=${audit.lossTrades})`,
      `WR=${audit.winRatePct}%(95%CI ${wilson.lowerPct}-${wilson.upperPct}%) E=${audit.expectancyR}R PF=${audit.profitFactor} SQN=${sqn}(${audit.analytics.sqnGrade}) MaxDD=${audit.maxDrawdownPct}%`,
      `MAE=${audit.analytics.avgMaeR}R(${(audit.maeToStopRatio * 100).toFixed(0)}%SL) MFE=${audit.analytics.avgMfeR}R(${(audit.mfeToTpRatio * 100).toFixed(0)}%TP)`,
      `setups=[${topSetups.join(", ") || "none"}]`,
      `sessions=[${sessAttr.join(", ") || "none"}]`,
      streakRow ? `5LossRisk(${streakRow.winRatePct}%WR)=${streakRow.streak5Pct}%` : null,
    ]
      .filter(Boolean)
      .join(" | ");

    return {
      kind: "market_playbook" as const,
      mode: "backtest" as const,
      symbol: cleanSym,
      timeframe: ltf,
      htfTimeframe: htf,
      executionModel,
      audit: {
        totalTrades: audit.totalTrades,
        winTrades: audit.winTrades,
        lossTrades: audit.lossTrades,
        winRatePct: audit.winRatePct,
        expectancyR: audit.expectancyR,
        profitFactor: audit.profitFactor,
        maxDrawdownPct: audit.maxDrawdownPct,
        netPnlUsd: audit.netPnlUsd,
        returnPct: audit.returnPct,
        totalPnlR: audit.totalPnlR,
        avgBarsHeld: audit.avgBarsHeld,
        sampleCandles: audit.sampleCandles,
        avgMaePoints: audit.avgMaePoints,
        avgMfePoints: audit.avgMfePoints,
        avgMaeR: audit.analytics.avgMaeR,
        avgMfeR: audit.analytics.avgMfeR,
        maeDiagnosticVi: audit.maeDiagnosticVi,
        mfeDiagnosticVi: audit.mfeDiagnosticVi,
        gradeDistribution: audit.gradeDistribution,
        outcomeBreakdown: audit.outcomeBreakdown,
        setupBreakdown: audit.setupBreakdown,
        sqn: audit.analytics.sqn,
        sqnGrade: audit.analytics.sqnGrade,
        sharpeR: audit.analytics.sharpeR,
        wilsonCi: wilson,
        sessionAttribution: audit.analytics.sessionBreakdown,
        directionAttribution: audit.analytics.directionBreakdown,
        losingStreakTable: audit.losingStreakTable,
      },
      modelBrief,
    };
  }

  // mode === "evaluate"
  const trackedOpen = getOpenSignalForPair(cleanSym, ltf) ?? getLatestSignalForPair(cleanSym, ltf);
  const s1 = report.stage1Structure;
  const s2 = report.stage2Poi;
  const s3 = report.stage3Candle;
  const s4 = report.stage4Timing;
  const s5 = report.stage5Setups;
  const s6 = report.stage6Scorecard;
  const s7 = report.stage7Sizing;
  const tv = report.topVerdict;

  const matchedSetups = s5.setups
    .filter((row) => row.matched)
    .map((row) => `${row.setup}(${row.direction.toUpperCase()} ${row.score}/9 ${row.zoneFreshness} R:R=${row.rrRatio})`);

  const execModelsBrief = s5.executionModels
    .map((m) => `${m.model}:entry=${m.entryPrice},sl=${m.stopLoss},tp1=${m.takeProfit1},rr=${m.rrRatio}`)
    .join("; ");

  const failedCriteria = s6.scorecard.items
    .filter((i) => i.score < i.maxScore)
    .map((i) => `${i.nameVi} (${i.score}/${i.maxScore})`)
    .slice(0, 4);

  const modelBrief = [
    `PLAYBOOK_EVAL ${cleanSym} ${ltf.toUpperCase()}(HTF=${htf.toUpperCase()}) price=${report.currentPrice}`,
    `verdict=${tv.stance.toUpperCase()} grade=${tv.grade}(${tv.totalScore}/${tv.maxScore}) exec=${tv.executable} setup=${s5.primarySetup}(${s5.executionStatus})`,
    `struct=[HTF=${s1.htfBias},LTF=${s1.ltfBias},break=${s1.lastBreakType}/${s1.lastBreakDirection}@${s1.lastBreakLevel ?? "-"},zone=${s1.zone}(${s1.positionInRangePct.toFixed(0)}%),inOTE=${s1.inOteZone},OTE=${s1.ote618}..${s1.ote79}]`,
    `candle=[${s3.regime}(${s3.rangeToAtr.toFixed(2)}xATR),close=${s3.closeThird},pinbar=${s3.isPinbarRejection},fvg=${s3.leavesFvgImbalance}]`,
    `timing=[KZ=${s4.activeKillzoneLabel ?? "none"},SB=${s4.activeSilverBulletLabel ?? "none"},newsBlock=${s4.hasHighImpactNewsSoon}]`,
    `poi=[PDH=${s2.pdh},PDL=${s2.pdl},sweep=${s2.sweepType},bestFresh=${s2.bestZoneFreshness}]`,
    `plan=[entry=${s7.entryPrice},sl=${s7.stopLoss},tp1=${s7.takeProfit1},tp2=${s7.takeProfit2},rr=${s7.rrRatio},lot=${s7.recommendedLotSize},beWR=${s7.breakevenWinRatePct}%]`,
    matchedSetups.length ? `matched=[${matchedSetups.join(", ")}]` : "matched=none",
    `models=[${execModelsBrief}]`,
    failedCriteria.length ? `failed=[${failedCriteria.join("; ")}]` : "failed=none",
    trackedOpen ? `dbSignal=[${trackedOpen.status} ${trackedOpen.stance.toUpperCase()} @${trackedOpen.entryPrice}]` : null,
  ]
    .filter(Boolean)
    .join(" | ");

  return {
    kind: "market_playbook" as const,
    mode: "evaluate" as const,
    symbol: cleanSym,
    timeframe: ltf,
    htfTimeframe: htf,
    executionModel,
    currentPrice: report.currentPrice,
    decimals: report.decimals,
    topVerdict: tv,
    structure: s1,
    poi: s2,
    candle: s3,
    timing: s4,
    setups: {
      primarySetup: s5.primarySetup,
      primarySetupNameVi: s5.primarySetupNameVi,
      executionModel: s5.executionModel,
      executionStatus: s5.executionStatus,
      isChased: s5.isChased,
      matched: s5.setups.filter((x) => x.matched),
      allEvaluations: s5.setups,
      executionModels: s5.executionModels,
    },
    scorecard: s6.scorecard,
    sopPassedCount: s6.sopPassedCount,
    sizing: {
      entryPrice: s7.entryPrice,
      stopLoss: s7.stopLoss,
      takeProfit1: s7.takeProfit1,
      takeProfit2: s7.takeProfit2,
      rrRatio: s7.rrRatio,
      recommendedLotSize: s7.recommendedLotSize,
      riskUsd: s7.riskUsd,
      breakevenWinRatePct: s7.breakevenWinRatePct,
      stopPlacementOptions: s7.stopPlacementOptions,
    },
    trackedSignal: trackedOpen
      ? {
          id: trackedOpen.id,
          status: trackedOpen.status,
          stance: trackedOpen.stance,
          setup: trackedOpen.setup,
          entryPrice: trackedOpen.entryPrice,
          stopLoss: trackedOpen.stopLoss,
          takeProfit1: trackedOpen.takeProfit1,
          realizedRr: trackedOpen.realizedRr,
        }
      : null,
    modelBrief,
  };
}

export const marketPlaybookTool = tool({
  description:
    "Pure Price Action Playbook 2026 & Quant Engine for a symbol: mode='evaluate' (8-stage setup evaluation across 6 setups + 3 execution models confirmation/retest/limit_ce + 9-pt A+ Scorecard + OTE/Freshness), mode='backtest' (no-lookahead historical backtest: Winrate, Wilson CI, SQN, MAE/MFE, session & setup attribution), mode='signals' (SQLite tracked signal lifecycle), mode='orb' (NY Opening Range Breakout + FVG).",
  inputSchema: zodSchema(MarketPlaybookInputSchema),
  execute: async (args: MarketPlaybookInput) => runMarketPlaybook(args),
  toModelOutput: ({ output }) =>
    formatToolModelOutput(
      output,
      (rec) => {
        const brief = typeof rec.modelBrief === "string" ? rec.modelBrief : JSON.stringify(rec);
        return `${brief}. Chỉ dùng số liệu từ Playbook engine; không bịa setup hay thông số backtest.`;
      },
      { errorPrefix: "Lỗi Playbook Engine" },
    ),
});
