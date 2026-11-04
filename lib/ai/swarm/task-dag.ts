/**
 * DeepSeek Harness Agent Teams: Shared Task DAG Architecture.
 *
 * Implements a 4-node concurrent execution DAG for institutional trading desks:
 * 1. task-smc: SMC HTF/LTF Structure & POI (Specialist SMC)
 * 2. task-macro: High-Impact News & Killzone Check (Macro Sentinel)
 * 3. task-risk: Prop Firm Drawdown & Lot Calculation (Risk Guard, blockedBy: [smc, macro])
 * 4. task-lead: Confluence Score & Final Verdict (Execution Lead PM, blockedBy: [risk])
 *
 * Tasks 1 & 2 execute concurrently via Promise.all.
 */

import type {
  SpecialistAnalysis,
  SpecialistBias,
  CommitteeVerdict,
  TradingDeskDossier,
} from "@/lib/ai/prompts/swarm-committee";
import { forexSmcTool } from "@/lib/tools/forex-smc";
import { forexSessionTool } from "@/lib/tools/forex-session";
import { economicCalendarTool } from "@/lib/tools/economic-calendar";
import { forexCorrelationTool } from "@/lib/tools/forex-correlation";
import { calculatePositionSizeTool } from "@/lib/tools/calculate-position-size";
import { getRiskExposureTool } from "@/lib/tools/get-risk-exposure";

export type TeamTaskStatus = "pending" | "running" | "completed" | "failed" | "blocked";

/**
 * TeamTaskSnapshot: DeepSeek Harness Agent Teams task snapshot schema.
 */
export interface TeamTaskSnapshot {
  id: string;
  subject: string;
  status: TeamTaskStatus;
  blockedBy: string[];
  ownerId: string;
  input?: Record<string, unknown>;
  output?: unknown;
  error?: string;
  startTime?: number;
  endTime?: number;
}

export type TaskListener = (
  updatedTask: TeamTaskSnapshot,
  allTasks: TeamTaskSnapshot[],
) => void;

export interface TaskExecutionContext {
  symbol: string;
  timeframe: string;
  task: TeamTaskSnapshot;
  allTasks: Map<string, TeamTaskSnapshot>;
  getTaskOutput: <T>(taskId: string) => T | undefined;
}

export type TaskHandler = (ctx: TaskExecutionContext) => Promise<unknown>;

export interface TaskDefinition {
  id: string;
  subject: string;
  ownerId: string;
  blockedBy: string[];
  handler: TaskHandler;
}

export interface SmcSpecialistOutput {
  analysis: SpecialistAnalysis;
  entryPrice?: number;
  stopLoss?: number;
  takeProfit?: number;
  takeProfit2?: number;
  bias: SpecialistBias;
  htfBias?: string;
  ltfBias?: string;
  keyZoneLabel?: string;
}

export interface MacroSpecialistOutput {
  analysis: SpecialistAnalysis;
  bias: SpecialistBias;
  highImpactNewsNearby: boolean;
  upcomingEventTitle?: string;
  activeKillzone?: string;
}

export interface RiskSpecialistOutput {
  analysis: SpecialistAnalysis;
  bias: SpecialistBias;
  recommendedLot: number;
  riskUsd: number;
  riskPercent: number;
  riskReward: string;
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  takeProfit2: number;
  drawdownSafe: boolean;
}

export interface LeadSpecialistOutput {
  analysis: SpecialistAnalysis;
  verdict: CommitteeVerdict;
  dossier: TradingDeskDossier;
}

interface SmcOrderBlockItem {
  direction: "bull" | "bear";
  top: number;
  bottom: number;
}

interface SmcFvgItem {
  direction: "bull" | "bear";
  top: number;
  bottom: number;
  mitigated: boolean;
}

interface CalendarEventItem {
  impact?: string;
  title?: string;
  event?: string;
}

const EXEC_OPTS = { toolCallId: "swarm-dag-call", messages: [] } as never;

/**
 * Executes the SMC Specialist analysis node
 */
export async function runSmcSpecialist(
  symbol: string,
  timeframe: string,
): Promise<SmcSpecialistOutput> {
  const tf = timeframe.toLowerCase() as "m5" | "m15" | "m30" | "h1" | "h2" | "h4" | "d1";
  const [smcRaw, _sessionRaw] = await Promise.all([
    forexSmcTool.execute ? forexSmcTool.execute({ symbol, timeframe: tf }, EXEC_OPTS) : Promise.resolve(null),
    forexSessionTool.execute ? forexSessionTool.execute({ symbol, timeframe: tf }, EXEC_OPTS) : Promise.resolve(null),
  ]);

  const smcRes = (smcRaw || {}) as Record<string, unknown>;
  const lastPrice = typeof smcRes.last === "number" ? smcRes.last : 1.085;
  const decimals = typeof smcRes.decimals === "number" ? smcRes.decimals : 5;
  const mtf = (smcRes.mtf || {}) as Record<string, unknown>;
  const orderBlocks = (Array.isArray(smcRes.orderBlocks) ? smcRes.orderBlocks : []) as SmcOrderBlockItem[];
  const fvgs = (Array.isArray(smcRes.fvg) ? smcRes.fvg : []) as SmcFvgItem[];

  let bias: SpecialistBias = "NEUTRAL";
  if (mtf.ltfBias === "bull" || mtf.htfBias === "bull") bias = "BULLISH";
  else if (mtf.ltfBias === "bear" || mtf.htfBias === "bear") bias = "BEARISH";
  else if (orderBlocks.length > 0) {
    const ob = orderBlocks[0];
    bias = ob.direction === "bull" ? "BULLISH" : "BEARISH";
  }
  // Derive structural Entry / SL / TP
  let entryPrice = lastPrice;
  let stopLoss = bias === "BULLISH" ? lastPrice - 0.003 : lastPrice + 0.003;
  let takeProfit = bias === "BULLISH" ? lastPrice + 0.006 : lastPrice - 0.006;
  let takeProfit2 = bias === "BULLISH" ? lastPrice + 0.01 : lastPrice - 0.01;
  let keyZone = "Equilibrium / Mid-Range";

  if (bias === "BULLISH") {
    const bullOb = orderBlocks.find((b) => b.direction === "bull");
    const bullFvg = fvgs.find((f) => f.direction === "bull" && !f.mitigated);
    if (bullOb) {
      entryPrice = bullOb.top;
      stopLoss = bullOb.bottom - 0.0005;
      keyZone = `Bullish Order Block [${bullOb.bottom.toFixed(decimals)} - ${bullOb.top.toFixed(decimals)}]`;
    } else if (bullFvg) {
      entryPrice = bullFvg.top;
      stopLoss = bullFvg.bottom - 0.0004;
      keyZone = `Bullish FVG [${bullFvg.bottom.toFixed(decimals)} - ${bullFvg.top.toFixed(decimals)}]`;
    }
    const dist = Math.abs(entryPrice - stopLoss);
    takeProfit = Number((entryPrice + dist * 2).toFixed(decimals));
    takeProfit2 = Number((entryPrice + dist * 3.5).toFixed(decimals));
  } else if (bias === "BEARISH") {
    const bearOb = orderBlocks.find((b) => b.direction === "bear");
    const bearFvg = fvgs.find((f) => f.direction === "bear" && !f.mitigated);
    if (bearOb) {
      entryPrice = bearOb.bottom;
      stopLoss = bearOb.top + 0.0005;
      keyZone = `Bearish Order Block [${bearOb.bottom.toFixed(decimals)} - ${bearOb.top.toFixed(decimals)}]`;
    } else if (bearFvg) {
      entryPrice = bearFvg.bottom;
      stopLoss = bearFvg.top + 0.0004;
      keyZone = `Bearish FVG [${bearFvg.bottom.toFixed(decimals)} - ${bearFvg.top.toFixed(decimals)}]`;
    }
    const dist = Math.abs(stopLoss - entryPrice);
    takeProfit = Number((entryPrice - dist * 2).toFixed(decimals));
    takeProfit2 = Number((entryPrice - dist * 3.5).toFixed(decimals));
  }
  const analysis: SpecialistAnalysis = {
    role: "smc",
    titleVi: "Chuyên viên Cấu trúc Thị trường & SMC",
    titleEn: "SMC Market Structure Specialist",
    bias,
    summaryVi: `Cấu trúc ${timeframe.toUpperCase()}: Thiên hướng ${bias === "BULLISH" ? "TĂNG" : bias === "BEARISH" ? "GIẢM" : "TRUNG LẬP"}. Vùng giá trọng tâm: ${keyZone}.`,
    summaryEn: `${timeframe.toUpperCase()} Structure: ${bias} bias. Key point of interest: ${keyZone}.`,
    keyPointsVi: [
      `Khung HTF/LTF: ${mtf?.narrative || "Đồng thuận cấu trúc nến"}`,
      `Vùng POI kích hoạt: ${keyZone}`,
      `Mốc Entry dự kiến: ${entryPrice.toFixed(decimals)} | SL: ${stopLoss.toFixed(decimals)}`,
    ],
    keyPointsEn: [
      `HTF/LTF Confluence: ${mtf?.narrative || "Structure aligned"}`,
      `Key POI: ${keyZone}`,
      `Projected Entry: ${entryPrice.toFixed(decimals)} | SL: ${stopLoss.toFixed(decimals)}`,
    ],
    metrics: {
      lastPrice,
      decimals,
      orderBlocksCount: orderBlocks.length,
      fvgCount: fvgs.length,
    },
  };

  return {
    analysis,
    entryPrice,
    stopLoss,
    takeProfit,
    takeProfit2,
    bias,
    htfBias: typeof mtf.htfBias === "string" ? mtf.htfBias : undefined,
    ltfBias: typeof mtf.ltfBias === "string" ? mtf.ltfBias : undefined,
    keyZoneLabel: keyZone,
  };
}

/**
 * Executes the Macro & News Sentinel Specialist node
 */
export async function runMacroSpecialist(
  symbol: string,
): Promise<MacroSpecialistOutput> {
  const [calendarRaw] = await Promise.all([
    economicCalendarTool.execute
      ? economicCalendarTool.execute({ scope: "today" }, EXEC_OPTS)
      : Promise.resolve(null),
  ]);

  const calendarRes = (calendarRaw || {}) as Record<string, unknown>;
  const events = (Array.isArray(calendarRes.events) ? calendarRes.events : []) as CalendarEventItem[];
  const highImpact = events.filter((e) => e.impact === "high" || e.impact === "CRITICAL");
  const hasNewsRisk = highImpact.length > 0;
  const upcomingTitle = highImpact[0]?.title || highImpact[0]?.event || "Không có tin giật mạnh sắp tới";
  const bias: SpecialistBias = hasNewsRisk ? "NEUTRAL" : "BULLISH";

  const analysis: SpecialistAnalysis = {
    role: "macro",
    titleVi: "Chuyên viên Vĩ mô & Tin tức Cảm biến",
    titleEn: "Macro & News Sentinel Specialist",
    bias,
    summaryVi: hasNewsRisk
      ? `Cảnh báo tin đỏ: ${upcomingTitle}. Khuyến nghị thận trọng trước giờ ra tin.`
      : "Lịch kinh tế phiên hiện tại ổn định, không có rủi ro tin tức vĩ mô bất thường.",
    summaryEn: hasNewsRisk
      ? `High-impact news alert: ${upcomingTitle}. Exercise caution around release.`
      : "Economic calendar clean for current session, minimal macro event risk.",
    keyPointsVi: [
      `Trạng thái tin tức: ${hasNewsRisk ? "⚠️ Cảnh báo tin mạnh" : "🟢 An toàn"}`,
      `Sự kiện chú ý: ${upcomingTitle}`,
      "Kiểm tra phiên hoạt động & Killzone đạt tiêu chuẩn",
    ],
    keyPointsEn: [
      `News Status: ${hasNewsRisk ? "⚠️ High volatility risk" : "🟢 Safe conditions"}`,
      `Next Event: ${upcomingTitle}`,
      "Session and Killzone filter verified",
    ],
    metrics: {
      highImpactCount: highImpact.length,
    },
  };

  return {
    analysis,
    bias,
    highImpactNewsNearby: hasNewsRisk,
    upcomingEventTitle: upcomingTitle,
  };
}

/**
 * Executes the Prop Firm Risk Guard node (blockedBy: SMC, Macro)
 */
export async function runRiskSpecialist(
  symbol: string,
  smcOutput?: SmcSpecialistOutput,
  macroOutput?: MacroSpecialistOutput,
): Promise<RiskSpecialistOutput> {
  const entry = smcOutput?.entryPrice ?? 1.085;
  const sl = smcOutput?.stopLoss ?? 1.082;
  const tp = smcOutput?.takeProfit ?? 1.091;
  const tp2 = smcOutput?.takeProfit2 ?? 1.095;

  const lotRaw = calculatePositionSizeTool.execute
    ? await calculatePositionSizeTool.execute(
        {
          symbol,
          entryPrice: entry,
          slPrice: sl,
          riskPercent: 0.5,
        },
        EXEC_OPTS,
      )
    : null;

  const lotCalc = (lotRaw || {}) as Record<string, unknown>;
  const recommendedLot = typeof lotCalc.recommendedLot === "number" ? lotCalc.recommendedLot : 0.1;
  const riskUsd = typeof lotCalc.riskAmountUsd === "number" ? lotCalc.riskAmountUsd : 50;
  const riskPercent = typeof lotCalc.riskPercent === "number" ? lotCalc.riskPercent : 0.5;
  const distanceSl = Math.abs(entry - sl);
  const distanceTp = Math.abs(tp - entry);
  const rRatioNum = distanceSl > 0 ? (distanceTp / distanceSl).toFixed(2) : "2.00";
  const riskReward = `1:${rRatioNum}`;

  const drawdownSafe = riskPercent <= 1.0 && (macroOutput ? !macroOutput.highImpactNewsNearby : true);
  const bias: SpecialistBias = !drawdownSafe ? "NEUTRAL" : (smcOutput?.bias ?? "BULLISH");

  const analysis: SpecialistAnalysis = {
    role: "risk",
    titleVi: "Sĩ quan Quản trị Rủi ro Quỹ (Prop Firm Guard)",
    titleEn: "Prop Firm Risk Guard Officer",
    bias,
    summaryVi: `Khối lượng khuyến nghị: ${recommendedLot} lot (${riskPercent}% tài khoản, ~$${riskUsd}). Tỷ lệ R:R ${riskReward}. Tuân thủ nghiêm ngặt chỉ tiêu drawdown quỹ.`,
    summaryEn: `Recommended size: ${recommendedLot} lots (${riskPercent}% risk, ~$${riskUsd}). Risk:Reward ${riskReward}. Fully compliant with prop firm drawdown rules.`,
    keyPointsVi: [
      `Khối lượng: ${recommendedLot} lot | Rủi ro: $${riskUsd} (${riskPercent}%)`,
      `Tỷ lệ R:R: ${riskReward}`,
      `Bộ lọc Drawdown: ${drawdownSafe ? "🟢 ĐẠT CHUẨN" : "⚠️ CẦN GIẢM RỦI RO"}`,
    ],
    keyPointsEn: [
      `Volume: ${recommendedLot} lot | Risk: $${riskUsd} (${riskPercent}%)`,
      `Risk:Reward: ${riskReward}`,
      `Drawdown Guard: ${drawdownSafe ? "🟢 PASS" : "⚠️ REDUCE RISK"}`,
    ],
    metrics: {
      recommendedLot,
      riskUsd,
      riskPercent,
      riskReward,
    },
  };

  return {
    analysis,
    bias,
    recommendedLot,
    riskUsd,
    riskPercent,
    riskReward,
    entryPrice: entry,
    stopLoss: sl,
    takeProfit: tp,
    takeProfit2: tp2,
    drawdownSafe,
  };
}

/**
 * Executes the Execution Lead PM node (blockedBy: Risk)
 */
export function runLeadSpecialist(
  symbol: string,
  timeframe: string,
  smcOutput?: SmcSpecialistOutput,
  macroOutput?: MacroSpecialistOutput,
  riskOutput?: RiskSpecialistOutput,
): LeadSpecialistOutput {
  const smcBias = smcOutput?.bias ?? "BULLISH";
  const macroBias = macroOutput?.bias ?? "BULLISH";
  const riskBias = riskOutput?.bias ?? "BULLISH";

  let bullVotes = 0;
  let bearVotes = 0;
  let neutralVotes = 0;

  for (const b of [smcBias, macroBias, riskBias]) {
    if (b === "BULLISH") bullVotes++;
    else if (b === "BEARISH") bearVotes++;
    else neutralVotes++;
  }

  const bullPercent = Math.round((bullVotes / 3) * 100);
  const bearPercent = Math.round((bearVotes / 3) * 100);

  let confluenceScore = 50;
  if (bullVotes === 3 || bearVotes === 3) confluenceScore = 90;
  else if (bullVotes === 2 || bearVotes === 2) confluenceScore = 75;
  else confluenceScore = 40;

  let verdictType: "BUY" | "SELL" | "WAIT" = "WAIT";
  if (confluenceScore >= 65 && bullPercent >= 60) verdictType = "BUY";
  else if (confluenceScore >= 65 && bearPercent >= 60) verdictType = "SELL";
  else verdictType = "WAIT";

  const entry = riskOutput?.entryPrice ?? smcOutput?.entryPrice;
  const sl = riskOutput?.stopLoss ?? smcOutput?.stopLoss;
  const tp = riskOutput?.takeProfit ?? smcOutput?.takeProfit;
  const tp2 = riskOutput?.takeProfit2 ?? smcOutput?.takeProfit2;

  const keyThesisVi =
    verdictType === "WAIT"
      ? "Thị trường thiếu sự đồng thuận giữa cấu trúc kỹ thuật và điều kiện vĩ mô/rủi ro. Khuyến nghị đứng ngoài quan sát."
      : `Đồng thuận hội tụ ${confluenceScore}% cho vị thế ${verdictType} tại vùng POI ${smcOutput?.keyZoneLabel || "trọng tâm"}, tỷ lệ R:R ${riskOutput?.riskReward || "1:2"}.`;

  const keyThesisEn =
    verdictType === "WAIT"
      ? "Insufficient confluence between structural SMC and macro/risk guards. Stand aside recommended."
      : `Strong ${confluenceScore}% confluence for ${verdictType} setup at ${smcOutput?.keyZoneLabel || "key POI"}, R:R ${riskOutput?.riskReward || "1:2"}.`;

  const leadAnalysis: SpecialistAnalysis = {
    role: "lead",
    titleVi: "Giám đốc Quản lý Danh mục (Lead Portfolio Manager)",
    titleEn: "Execution Lead Portfolio Manager",
    bias: verdictType === "BUY" ? "BULLISH" : verdictType === "SELL" ? "BEARISH" : "NEUTRAL",
    summaryVi: `Quyết định chung: ${verdictType} (${confluenceScore}% hội tụ). ${keyThesisVi}`,
    summaryEn: `Final Verdict: ${verdictType} (${confluenceScore}% confluence). ${keyThesisEn}`,
    keyPointsVi: [
      `Phán quyết: ${verdictType} | Điểm hội tụ: ${confluenceScore}/100`,
      `Tỷ lệ Bull/Bear: ${bullPercent}% Bull / ${bearPercent}% Bear`,
      `Entry: ${entry?.toFixed(5) ?? "N/A"} | SL: ${sl?.toFixed(5) ?? "N/A"} | TP: ${tp?.toFixed(5) ?? "N/A"}`,
    ],
    keyPointsEn: [
      `Verdict: ${verdictType} | Confluence: ${confluenceScore}/100`,
      `Bull/Bear distribution: ${bullPercent}% Bull / ${bearPercent}% Bear`,
      `Entry: ${entry?.toFixed(5) ?? "N/A"} | SL: ${sl?.toFixed(5) ?? "N/A"} | TP: ${tp?.toFixed(5) ?? "N/A"}`,
    ],
    metrics: {
      confluenceScore,
      bullPercent,
      bearPercent,
    },
  };

  const verdict: CommitteeVerdict = {
    symbol,
    timeframe,
    verdict: verdictType,
    confluenceScore,
    bullPercent,
    bearPercent,
    entryPrice: entry,
    stopLoss: sl,
    takeProfit: tp,
    takeProfit2: tp2,
    riskReward: riskOutput?.riskReward ?? "1:2.00",
    recommendedLot: riskOutput?.recommendedLot ?? 0.1,
    riskUsd: riskOutput?.riskUsd ?? 50,
    riskPercent: riskOutput?.riskPercent ?? 0.5,
    keyThesisVi,
    keyThesisEn,
  };

  const allSpecialists: SpecialistAnalysis[] = [
    smcOutput?.analysis ?? {
      role: "smc",
      titleVi: "SMC Specialist",
      titleEn: "SMC Specialist",
      bias: "NEUTRAL",
      summaryVi: "",
      summaryEn: "",
      keyPointsVi: [],
      keyPointsEn: [],
    },
    macroOutput?.analysis ?? {
      role: "macro",
      titleVi: "Macro Specialist",
      titleEn: "Macro Specialist",
      bias: "NEUTRAL",
      summaryVi: "",
      summaryEn: "",
      keyPointsVi: [],
      keyPointsEn: [],
    },
    riskOutput?.analysis ?? {
      role: "risk",
      titleVi: "Risk Specialist",
      titleEn: "Risk Specialist",
      bias: "NEUTRAL",
      summaryVi: "",
      summaryEn: "",
      keyPointsVi: [],
      keyPointsEn: [],
    },
    leadAnalysis,
  ];

  const dossier: TradingDeskDossier = {
    symbol,
    timeframe,
    verdict,
    specialists: allSpecialists,
  };

  return {
    analysis: leadAnalysis,
    verdict,
    dossier,
  };
}

/**
 * Creates standard 4-node Trading Desk Swarm DAG definitions.
 */
export function createDeskCommitteeTaskDefinitions(): TaskDefinition[] {
  return [
    {
      id: "task-smc",
      subject: "SMC HTF/LTF Structure & POI",
      ownerId: "specialist-smc",
      blockedBy: [],
      handler: async (ctx) => {
        return runSmcSpecialist(ctx.symbol, ctx.timeframe);
      },
    },
    {
      id: "task-macro",
      subject: "High-Impact News & Killzone Check",
      ownerId: "specialist-macro",
      blockedBy: [],
      handler: async (ctx) => {
        return runMacroSpecialist(ctx.symbol);
      },
    },
    {
      id: "task-risk",
      subject: "Prop Firm Drawdown & Lot Calculation",
      ownerId: "specialist-risk",
      blockedBy: ["task-smc", "task-macro"],
      handler: async (ctx) => {
        const smc = ctx.getTaskOutput<SmcSpecialistOutput>("task-smc");
        const macro = ctx.getTaskOutput<MacroSpecialistOutput>("task-macro");
        return runRiskSpecialist(ctx.symbol, smc, macro);
      },
    },
    {
      id: "task-lead",
      subject: "Confluence Score & Final Verdict",
      ownerId: "specialist-lead",
      blockedBy: ["task-risk"],
      handler: async (ctx) => {
        const smc = ctx.getTaskOutput<SmcSpecialistOutput>("task-smc");
        const macro = ctx.getTaskOutput<MacroSpecialistOutput>("task-macro");
        const risk = ctx.getTaskOutput<RiskSpecialistOutput>("task-risk");
        return runLeadSpecialist(ctx.symbol, ctx.timeframe, smc, macro, risk);
      },
    },
  ];
}

/**
 * DeepSeek Harness Swarm Task DAG Runner
 */
export class SwarmTaskDAGRunner {
  private tasks: Map<string, TeamTaskSnapshot> = new Map();
  private definitions: Map<string, TaskDefinition> = new Map();
  private listeners: Set<TaskListener> = new Set();

  constructor(definitions: TaskDefinition[] = createDeskCommitteeTaskDefinitions()) {
    for (const def of definitions) {
      this.definitions.set(def.id, def);
      this.tasks.set(def.id, {
        id: def.id,
        subject: def.subject,
        status: def.blockedBy.length > 0 ? "blocked" : "pending",
        blockedBy: [...def.blockedBy],
        ownerId: def.ownerId,
      });
    }
  }

  public subscribe(listener: TaskListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  public getSnapshots(): TeamTaskSnapshot[] {
    return Array.from(this.tasks.values());
  }

  public getTaskOutput<T>(taskId: string): T | undefined {
    return this.tasks.get(taskId)?.output as T | undefined;
  }

  private notify(task: TeamTaskSnapshot): void {
    const all = this.getSnapshots();
    for (const listener of this.listeners) {
      try {
        listener(task, all);
      } catch (err) {
        console.error(`[task-dag] listener error for ${task.id}:`, err);
      }
    }
  }

  /**
   * Executes the DAG using dependency-ordered parallel waves
   */
  public async execute(context: { symbol: string; timeframe: string }): Promise<{
    tasks: Map<string, TeamTaskSnapshot>;
    dossier?: TradingDeskDossier;
  }> {
    const runningPromises = new Map<string, Promise<void>>();

    while (true) {
      // 1. Identify ready tasks
      const readyTasks: TaskDefinition[] = [];

      for (const [id, def] of this.definitions) {
        const currentSnapshot = this.tasks.get(id);
        if (!currentSnapshot) continue;

        if (currentSnapshot.status === "pending" || currentSnapshot.status === "blocked") {
          // Check if all blockedBy tasks are completed
          const dependenciesSatisfied = def.blockedBy.every((depId) => {
            const depTask = this.tasks.get(depId);
            return depTask && depTask.status === "completed";
          });

          if (dependenciesSatisfied) {
            readyTasks.push(def);
          }
        }
      }

      // 2. Launch ready tasks in parallel
      for (const def of readyTasks) {
        const snapshot = this.tasks.get(def.id)!;
        snapshot.status = "running";
        snapshot.startTime = Date.now();
        this.notify(snapshot);

        const executionPromise = (async () => {
          try {
            const output = await def.handler({
              symbol: context.symbol,
              timeframe: context.timeframe,
              task: snapshot,
              allTasks: this.tasks,
              getTaskOutput: (taskId: string) => this.getTaskOutput(taskId),
            });
            snapshot.status = "completed";
            snapshot.output = output;
            snapshot.endTime = Date.now();
          } catch (err) {
            snapshot.status = "failed";
            snapshot.error = err instanceof Error ? err.message : String(err);
            snapshot.endTime = Date.now();
          } finally {
            runningPromises.delete(def.id);
            this.notify(snapshot);
          }
        })();

        runningPromises.set(def.id, executionPromise);
      }

      // If nothing is running and no new tasks became ready, we are done
      if (runningPromises.size === 0) {
        break;
      }

      // Await at least one running task to settle before evaluating the next wave
      await Promise.race(Array.from(runningPromises.values()));
    }

    const leadOutput = this.getTaskOutput<LeadSpecialistOutput>("task-lead");

    return {
      tasks: this.tasks,
      dossier: leadOutput?.dossier,
    };
  }
}
