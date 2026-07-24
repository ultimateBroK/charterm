import { tool, zodSchema } from "ai";
import { z } from "zod";

import { supportedPairsHelp } from "@/lib/forex/instruments";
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

const TimeframeSchema = z.enum(["m5", "m15", "m30", "h1", "h4", "d1"]);

const InputSchema = z.object({
  symbol: z.string().describe(`Forex symbol. Supported: ${supportedPairsHelp()}`),
  timeframe: TimeframeSchema.optional().describe(
    "LTF for SMC + session. Default m15 (SB-friendly). Use m5 for Silver Bullet.",
  ),
  htfTimeframe: TimeframeSchema.optional().describe(
    "HTF bias for SMC. Default: m5→h1, m15→h1, h1→h4, h4→d1, d1→d1.",
  ),
  lookbackDays: z.number().int().min(1).max(60).optional(),
  fromDate: z.string().optional(),
  toDate: z.string().optional(),
  calendarScope: z
    .enum(["week", "today", "tomorrow", "next_24h", "upcoming_high"])
    .optional()
    .describe("Default next_24h"),
  includeSilverBullet: z.boolean().optional().describe("Default true"),
});

function defaultHtf(ltf: z.infer<typeof TimeframeSchema>): z.infer<typeof TimeframeSchema> {
  switch (ltf) {
    case "m5":
    case "m15":
    case "m30":
      return "h1";
    case "h1":
      return "h4";
    case "h4":
      return "d1";
    case "d1":
      return "d1";
  }
}

/**
 * One-shot ICT workflow: forex_smc ∥ forex_session ∥ economic_calendar.
 * Saves multi-step budget and enforces the recommended compose order.
 */
export const forexFullTool = tool({
  description:
    "Full ICT analysis in ONE call: SMC structure (FVG/OB/BOS/liq/PD + multi-TF) + " +
    "sessions/killzones/Silver Bullet + economic calendar risk. " +
    "Prefer this for ICT setup, Silver Bullet, or complete pair analysis. " +
    "For classic EMA/pivot/S/R chart only, use analyze_forex instead. " +
    `Symbols: ${supportedPairsHelp()}. Educational heuristics only.`,
  inputSchema: zodSchema(InputSchema),
  outputSchema: zodSchema(
    z.union([
      z.object({
        kind: z.literal("forex_full"),
        symbol: z.string(),
        timeframe: z.string(),
        htfTimeframe: z.string().optional(),
        smc: z.unknown(),
        session: z.unknown(),
        calendar: z.unknown(),
        modelBrief: z.string(),
        disclaimer: z.string(),
        errors: z.array(z.string()).optional(),
      }),
      z.object({ error: z.string(), symbol: z.string().optional() }),
    ]),
  ),
  execute: async (args) => {
    const ltf = args.timeframe ?? "m15";
    const htf = args.htfTimeframe ?? defaultHtf(ltf);
    const scope = args.calendarScope ?? "next_24h";
    const smcLb =
      args.lookbackDays ??
      (ltf === "m5" ? 3 : ltf === "m15" || ltf === "m30" ? 7 : 14);
    const sessLb = args.lookbackDays ?? (ltf === "m5" ? 2 : 3);

    const execOpts = { toolCallId: "forex_full", messages: [] as never[] };

    // AI SDK tool.execute typing is complex (async iterable | promise); invoke loosely.
    const runTool = async (
      tool: unknown,
      input: Record<string, unknown>,
    ): Promise<unknown> => {
      const t = tool as {
        execute?: (a: never, o: unknown) => PromiseLike<unknown> | unknown;
      };
      if (typeof t.execute !== "function") {
        return { error: "Tool execute missing" };
      }
      return await t.execute(input as never, execOpts);
    };

    const [smcRaw, sessionRaw, calRaw] = await Promise.allSettled([
      withTimeout(
        runTool(forexSmcTool, {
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
      withTimeout(
        runTool(forexSessionTool, {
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
        runTool(economicCalendarTool, {
          symbol: args.symbol,
          scope,
          limit: 20,
        }),
        SUB_TOOL_TIMEOUT_MS,
        "CALENDAR",
      ),
    ]);

    const resolveSettled = (r: PromiseSettledResult<unknown>) =>
      r.status === "fulfilled" ? r.value : { error: `${r.reason}` };

    const smcRes = resolveSettled(smcRaw);
    const sessRes = resolveSettled(sessionRaw);
    const calRes = resolveSettled(calRaw);
    const errors: string[] = [];
    const briefOf = (out: unknown, label: string): string => {
      if (!out || typeof out !== "object") return `${label}=empty`;
      if ("error" in out) {
        errors.push(`${label}: ${(out as { error: string }).error}`);
        return `${label}=ERROR`;
      }
      const b = (out as { modelBrief?: string }).modelBrief;
      return b ?? `${label}=ok`;
    };

    const smcBrief = briefOf(smcRes, "SMC");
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

    const modelBrief = [
      `FULL ${String(args.symbol).toUpperCase()} LTF=${ltf.toUpperCase()} HTF=${htf.toUpperCase()}`,
      smcBrief,
      sessBrief,
      calBrief,
    ].join(" || ");

    return {
      kind: "forex_full" as const,
      symbol: String(args.symbol).toUpperCase(),
      timeframe: ltf,
      htfTimeframe: htf === ltf ? undefined : htf,
      smc: smcRes,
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
      return { type: "text", value: String(output) };
    }
    if ("error" in output) {
      return {
        type: "text",
        value: `Tool error: ${(output as { error: string }).error}`,
      };
    }
    const o = output as {
      modelBrief?: string;
      disclaimer?: string;
      errors?: string[];
    };
    const err =
      o.errors?.length ? ` Partial errors: ${o.errors.join("; ")}.` : "";
    return {
      type: "text",
      value: `${o.modelBrief ?? ""}. ${o.disclaimer ?? ""}${err} Chỉ dùng levels/events từ brief; không bịa FVG/OB/tin.`,
    };
  },
});
