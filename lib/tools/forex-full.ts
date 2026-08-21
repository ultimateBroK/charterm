import { tool, zodSchema } from "ai";
import { z } from "zod";

import { getMarketStatusInfo } from "@/lib/forex/holiday-utils";
import { supportedPairsHelp } from "@/lib/forex/instruments";
import { analyzeForexTool } from "@/lib/tools/analyze-forex";
import { economicCalendarTool } from "@/lib/tools/economic-calendar";
import { forexSessionTool } from "@/lib/tools/forex-session";
import { forexSmcTool } from "@/lib/tools/forex-smc";

const SUB_TOOL_TIMEOUT_MS = 25_000;

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms),
    ),
  ]);
}

const TimeframeSchema = z.enum(["m5", "m15", "m30", "h1", "h2", "h4", "d1"]);

const InputSchema = z.object({
  symbol: z.string().describe(`Forex symbol. Supported: ${supportedPairsHelp()}`),
  timeframe: TimeframeSchema.optional().describe(
    "LTF for SMC + session. Default m15 (SB-friendly). Use m5 for Silver Bullet.",
  ),
  htfTimeframe: TimeframeSchema.optional().describe(
    "HTF bias for SMC. Default: m5→h1, m15→h1, h1→h4, h4→d1, d1→d1.",
  ),
  includeM5: z
    .boolean()
    .optional()
    .describe(
      "Default true when timeframe=m15. Automatically fetches M5 entry trigger structure (M5 FVG/OB/ChoCH + Classic TA) for Top-Down analysis.",
    ),
  lookbackDays: z.number().int().min(1).max(60).optional(),
  fromDate: z.string().optional(),
  toDate: z.string().optional(),
  calendarScope: z
    .enum(["week", "today", "tomorrow", "next_24h", "upcoming_high"])
    .optional()
    .describe("Default today"),
  includeSilverBullet: z.boolean().optional().describe("Default true"),
  position: z
    .object({
      type: z.enum(["buy", "sell"]),
      entryPrice: z.number().optional(),
      tp: z.number().optional(),
      sl: z.number().optional(),
      entryTime: z.string().optional(),
    })
    .optional()
    .describe(
      "Optional position evaluation parameters (type, entryPrice, tp, sl) to determine if TP or SL was hit.",
    ),
});

function defaultHtf(ltf: z.infer<typeof TimeframeSchema>): z.infer<typeof TimeframeSchema> {
  switch (ltf) {
    case "m5":
      return "m30";
    case "m15":
      return "h1";
    case "m30":
      return "h4";
    case "h1":
    case "h2":
      return "h4";
    case "h4":
      return "d1";
    case "d1":
      return "d1";
    default:
      return "h4";
  }
}

/**
 * One-shot ICT workflow: forex_smc ∥ forex_session ∥ economic_calendar ∥ analyze_forex.
 * Saves multi-step budget and enforces the recommended compose order.
 */
export const forexFullTool = tool({
  description:
    "Full ICT analysis in ONE call: Top-Down Multi-Timeframe SMC structure (H4, H1, M30, M15, M5) + " +
    "sessions/killzones/Silver Bullet + economic calendar risk + Multi-TF Classic TA (EMA/RSI/MACD/ADX/S&R). " +
    "Automatically aggregates HTF (H4/H1) macro bias, MTF (M30/M15) POI zones, and LTF (M5) entry triggers for complete Top-Down analysis. " +
    "Prefer this for ICT setup, Silver Bullet, or complete pair analysis. " +
    `Symbols: ${supportedPairsHelp()}. Educational heuristics only.`,
  inputSchema: zodSchema(InputSchema),
  outputSchema: zodSchema(
    z.union([
      z.object({
        kind: z.literal("forex_full"),
        symbol: z.string(),
        timeframe: z.string(),
        htfTimeframe: z.string().optional(),
        smcH4: z.unknown().optional(),
        taH4: z.unknown().optional(),
        smcH1: z.unknown().optional(),
        taH1: z.unknown().optional(),
        smcM30: z.unknown().optional(),
        taM30: z.unknown().optional(),
        smc: z.unknown(),
        taM15: z.unknown().optional(),
        smcM5: z.unknown().optional(),
        taM5: z.unknown().optional(),
        session: z.unknown(),
        calendar: z.unknown(),
        modelBrief: z.string(),
        disclaimer: z.string(),
        errors: z.array(z.string()).optional(),
      }),
      z.object({ error: z.string(), symbol: z.string().optional() }),
    ]),
  ),
  execute: async (args: z.infer<typeof InputSchema>, options) => {
    const ltf = args.timeframe ?? "m15";
    const htf = args.htfTimeframe ?? defaultHtf(ltf);
    const scope = args.calendarScope ?? "today";
    // Full top-down for EVERY timeframe (incl. the added H2/H4/D1): always fetch
    // the HTF (H4/H1) + MTF (M30/M15) layers alongside the LTF analysis, so the
    // multi-timeframe view is consistent with the expanded timeframe set.
    const isMultiTF = true;
    const shouldFetchM5 = args.includeM5 !== false;
    const smcLb =
      args.lookbackDays ??
      (ltf === "m5" ? 3 : ltf === "m15" || ltf === "m30" ? 7 : 14);
    const sessLb = args.lookbackDays ?? (ltf === "m5" ? 2 : 3);

    const execOpts = options ?? { toolCallId: "forex_full", messages: [] };

    const runSubTool = async (
      targetTool: { execute?: Function },
      input: Record<string, unknown>,
    ): Promise<unknown> => {
      if (typeof targetTool.execute !== "function") {
        return { error: "Sub-tool execute function missing" };
      }
      return await targetTool.execute(input, execOpts);
    };

    const [
      smcH4Raw,
      taH4Raw,
      smcH1Raw,
      taH1Raw,
      smcM30Raw,
      taM30Raw,
      smcRaw,
      taM15Raw,
      smcM5Raw,
      taM5Raw,
      sessionRaw,
      calRaw,
    ] = await Promise.allSettled([
      isMultiTF
        ? withTimeout(
            runSubTool(forexSmcTool, {
              symbol: args.symbol,
              timeframe: "h4",
              lookbackDays: args.fromDate ? undefined : 30,
              fromDate: args.fromDate,
              toDate: args.toDate,
            }),
            SUB_TOOL_TIMEOUT_MS,
            "SMC_H4",
          )
        : Promise.resolve({ skipped: true }),
      isMultiTF
        ? withTimeout(
            runSubTool(analyzeForexTool, {
              symbol: args.symbol,
              timeframe: "h4",
              intent: "strategy",
              modules: ["ema", "classic", "pivot_fib", "sr"],
              lookbackDays: args.fromDate ? undefined : 30,
              fromDate: args.fromDate,
              toDate: args.toDate,
            }),
            SUB_TOOL_TIMEOUT_MS,
            "TA_H4",
          )
        : Promise.resolve({ skipped: true }),
      isMultiTF
        ? withTimeout(
            runSubTool(forexSmcTool, {
              symbol: args.symbol,
              timeframe: "h1",
              lookbackDays: args.fromDate ? undefined : 14,
              fromDate: args.fromDate,
              toDate: args.toDate,
            }),
            SUB_TOOL_TIMEOUT_MS,
            "SMC_H1",
          )
        : Promise.resolve({ skipped: true }),
      isMultiTF
        ? withTimeout(
            runSubTool(analyzeForexTool, {
              symbol: args.symbol,
              timeframe: "h1",
              intent: "strategy",
              modules: ["ema", "classic", "pivot_fib", "sr"],
              lookbackDays: args.fromDate ? undefined : 7,
              fromDate: args.fromDate,
              toDate: args.toDate,
            }),
            SUB_TOOL_TIMEOUT_MS,
            "TA_H1",
          )
        : Promise.resolve({ skipped: true }),
      isMultiTF
        ? withTimeout(
            runSubTool(forexSmcTool, {
              symbol: args.symbol,
              timeframe: "m30",
              lookbackDays: args.fromDate ? undefined : 7,
              fromDate: args.fromDate,
              toDate: args.toDate,
            }),
            SUB_TOOL_TIMEOUT_MS,
            "SMC_M30",
          )
        : Promise.resolve({ skipped: true }),
      isMultiTF
        ? withTimeout(
            runSubTool(analyzeForexTool, {
              symbol: args.symbol,
              timeframe: "m30",
              intent: "strategy",
              modules: ["ema", "classic", "pivot_fib", "sr"],
              lookbackDays: args.fromDate ? undefined : 5,
              fromDate: args.fromDate,
              toDate: args.toDate,
            }),
            SUB_TOOL_TIMEOUT_MS,
            "TA_M30",
          )
        : Promise.resolve({ skipped: true }),
      withTimeout(
        runSubTool(forexSmcTool, {
          symbol: args.symbol,
          timeframe: ltf,
          htfTimeframe: htf === ltf ? undefined : htf,
          lookbackDays: args.fromDate ? undefined : smcLb,
          fromDate: args.fromDate,
          toDate: args.toDate,
        }),
        SUB_TOOL_TIMEOUT_MS,
        "SMC",
      ),
      isMultiTF
        ? withTimeout(
            runSubTool(analyzeForexTool, {
              symbol: args.symbol,
              timeframe: "m15",
              intent: "strategy",
              modules: ["ema", "classic", "pivot_fib", "sr"],
              lookbackDays: args.fromDate ? undefined : 4,
              fromDate: args.fromDate,
              toDate: args.toDate,
            }),
            SUB_TOOL_TIMEOUT_MS,
            "TA_M15",
          )
        : Promise.resolve({ skipped: true }),
      shouldFetchM5
        ? withTimeout(
            runSubTool(forexSmcTool, {
              symbol: args.symbol,
              timeframe: "m5",
              lookbackDays: args.fromDate ? undefined : 2,
              fromDate: args.fromDate,
              toDate: args.toDate,
            }),
            SUB_TOOL_TIMEOUT_MS,
            "SMC_M5",
          )
        : Promise.resolve({ skipped: true }),
      shouldFetchM5
        ? withTimeout(
            runSubTool(analyzeForexTool, {
              symbol: args.symbol,
              timeframe: "m5",
              intent: "strategy",
              modules: ["ema", "classic", "pivot_fib", "sr"],
              position: args.position,
              lookbackDays: args.fromDate ? undefined : 2,
              fromDate: args.fromDate,
              toDate: args.toDate,
            }),
            SUB_TOOL_TIMEOUT_MS,
            "TA_M5",
          )
        : Promise.resolve({ skipped: true }),
      withTimeout(
        runSubTool(forexSessionTool, {
          symbol: args.symbol,
          timeframe: ltf,
          lookbackDays: args.fromDate ? undefined : sessLb,
          fromDate: args.fromDate,
          toDate: args.toDate,
          includeSilverBullet: args.includeSilverBullet !== false,
        }),
        SUB_TOOL_TIMEOUT_MS,
        "SESSION",
      ),
      withTimeout(
        runSubTool(economicCalendarTool, {
          symbol: args.symbol,
          scope,
          minImpact: "medium",
          limit: 30,
        }),
        SUB_TOOL_TIMEOUT_MS,
        "CALENDAR",
      ),
    ]);

    const resolveSettled = (r: PromiseSettledResult<unknown>) =>
      r.status === "fulfilled" ? r.value : { error: `${r.reason}` };

    const smcH4Res = resolveSettled(smcH4Raw);
    const taH4Res = resolveSettled(taH4Raw);
    const smcH1Res = resolveSettled(smcH1Raw);
    const taH1Res = resolveSettled(taH1Raw);
    const smcM30Res = resolveSettled(smcM30Raw);
    const taM30Res = resolveSettled(taM30Raw);
    const smcRes = resolveSettled(smcRaw);
    const taM15Res = resolveSettled(taM15Raw);
    const smcM5Res = resolveSettled(smcM5Raw);
    const taM5Res = resolveSettled(taM5Raw);
    const sessRes = resolveSettled(sessionRaw);
    const calRes = resolveSettled(calRaw);
    const errors: string[] = [];
    const briefOf = (out: unknown, label: string): string => {
      if (!out || typeof out !== "object") return `${label}=empty`;
      if ("skipped" in out) return "";
      if ("error" in out) {
        errors.push(`${label}: ${(out as { error: string }).error}`);
        return `${label}=ERROR`;
      }
      const b = (out as { modelBrief?: string }).modelBrief;
      return b ?? `${label}=ok`;
    };

    const smcH4Brief = briefOf(smcH4Res, "SMC_H4");
    const taH4Brief = briefOf(taH4Res, "TA_H4");
    const smcH1Brief = briefOf(smcH1Res, "SMC_H1");
    const taH1Brief = briefOf(taH1Res, "TA_H1");
    const smcM30Brief = briefOf(smcM30Res, "SMC_M30");
    const taM30Brief = briefOf(taM30Res, "TA_M30");
    const smcBrief = briefOf(smcRes, "SMC_M15");
    const taM15Brief = briefOf(taM15Res, "TA_M15");
    const smcM5Brief = briefOf(smcM5Res, "SMC_M5");
    const taM5Brief = briefOf(taM5Res, "TA_M5");
    const sessBrief = briefOf(sessRes, "SESSION");
    const calBrief = briefOf(calRes, "CAL");

    if (
      smcRes &&
      typeof smcRes === "object" &&
      "error" in smcRes &&
      sessRes &&
      typeof sessRes === "object" &&
      "error" in sessRes
    ) {
      return {
        error: errors.join(" · ") || "forex_full failed (smc+session)",
        symbol: args.symbol,
      };
    }

    const mStatus = getMarketStatusInfo();
    const marketTag = mStatus.isMarketClosed
      ? `MARKET_CLOSED (${mStatus.reason || "Weekend/Holiday"})`
      : `MARKET_OPEN (${mStatus.dayOfWeekVN})`;

    const modelBriefParts = [
      `FULL ${String(args.symbol).toUpperCase()} Multi-TF H4+H1+M30+M15+M5 (SMC+TA) [${marketTag}]`,
    ];
    if (smcH4Brief) modelBriefParts.push(smcH4Brief);
    if (taH4Brief) modelBriefParts.push(taH4Brief);
    if (smcH1Brief) modelBriefParts.push(smcH1Brief);
    if (taH1Brief) modelBriefParts.push(taH1Brief);
    if (smcM30Brief) modelBriefParts.push(smcM30Brief);
    if (taM30Brief) modelBriefParts.push(taM30Brief);
    modelBriefParts.push(smcBrief);
    if (taM15Brief) modelBriefParts.push(taM15Brief);
    if (smcM5Brief) modelBriefParts.push(smcM5Brief);
    if (taM5Brief) modelBriefParts.push(taM5Brief);
    modelBriefParts.push(sessBrief, calBrief);

    const modelBrief = modelBriefParts.filter(Boolean).join(" || ");

    const stripChart = (taOut: unknown) => {
      if (!taOut || typeof taOut !== "object" || "error" in taOut) return taOut;
      const { chart: _c, ...rest } = taOut as Record<string, unknown>;
      return rest;
    };

    return {
      kind: "forex_full" as const,
      symbol: String(args.symbol).toUpperCase(),
      timeframe: ltf,
      htfTimeframe: htf === ltf ? undefined : htf,
      smcH4: isMultiTF ? smcH4Res : undefined,
      taH4: isMultiTF ? stripChart(taH4Res) : undefined,
      smcH1: isMultiTF ? smcH1Res : undefined,
      taH1: isMultiTF ? stripChart(taH1Res) : undefined,
      smcM30: isMultiTF ? smcM30Res : undefined,
      taM30: isMultiTF ? stripChart(taM30Res) : undefined,
      smc: smcRes,
      taM15: isMultiTF ? stripChart(taM15Res) : undefined,
      smcM5: shouldFetchM5 ? smcM5Res : undefined,
      taM5: shouldFetchM5 ? stripChart(taM5Res) : undefined,
      session: sessRes,
      calendar: calRes,
      modelBrief,
      disclaimer:
        "Heuristic educational full ICT pack — not trade signals. Confirm on your platform.",
      errors: errors.length ? errors : undefined,
    };
  },
  toModelOutput: ({ output }) => {
    if (!output || typeof output !== "object") {
      return { type: "text", value: String(output ?? "No full ICT data") };
    }
    if ("error" in output) {
      return {
        type: "text",
        value: `Tool error: ${(output as { error: string }).error || "Unknown error"}`,
      };
    }
    const o = output as {
      modelBrief?: string;
      disclaimer?: string;
      errors?: string[];
    };
    const brief = o.modelBrief ?? JSON.stringify(output);
    const err =
      o.errors?.length ? ` Partial errors: ${o.errors.join("; ")}.` : "";
    return {
      type: "text",
      value: `${brief || "Full ICT pack fetched"}. ${o.disclaimer ?? ""}${err} Chỉ dùng levels/events từ brief; không bịa FVG/OB/tin.`,
    };
  },
});
