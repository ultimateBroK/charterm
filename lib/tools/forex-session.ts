import { tool, zodSchema } from "ai";
import { z } from "zod";

import { fetchForexSeries, type ForexTimeframe } from "@/lib/forex/series-fetcher";
import {
  FOREX_PAIRS,
  resolveForexSymbol,
  supportedPairsHelp,
} from "@/lib/forex/instruments";
import { analyzeSessions, analyzeSilverBullets } from "@/lib/forex/sessions";
import { analysisBarsOf } from "@/lib/forex/series-bars";
import { getMarketStatusInfo } from "@/lib/forex/holiday-utils";

const TimeframeSchema = z.enum(["m5", "m15", "m30", "h1", "h2", "h4", "d1"]);

const WindowStatsSchema = z.object({
  id: z.string(),
  label: z.string(),
  kind: z.enum(["session", "killzone"]),
  high: z.number(),
  low: z.number(),
  range: z.number(),
  rangePct: z.number(),
  open: z.number(),
  close: z.number(),
  changePct: z.number(),
  bars: z.number(),
  startUtc: z.string(),
  endUtc: z.string(),
});

const SilverBulletSchema = z.object({
  id: z.string(),
  label: z.string(),
  activeNow: z.boolean(),
  high: z.number().optional(),
  low: z.number().optional(),
  range: z.number().optional(),
  open: z.number().optional(),
  close: z.number().optional(),
  changePct: z.number().optional(),
  bars: z.number(),
  startIso: z.string().optional(),
  endIso: z.string().optional(),
});

const InputSchema = z.object({
  symbol: z.string().describe(`Forex symbol. Supported: ${supportedPairsHelp()}`),
  timeframe: TimeframeSchema.optional().describe(
    "Default m15 (good for killzones & Silver Bullet). Use m5 for finer SB.",
  ),
  lookbackDays: z.number().int().min(1).max(14).optional().describe("Default 3; m5 default 2"),
  fromDate: z.string().optional(),
  toDate: z.string().optional(),
  includeSilverBullet: z
    .boolean()
    .optional()
    .describe("Include ICT Silver Bullet windows (NY time). Default true."),
});

export const forexSessionTool = tool({
  description:
    "Analyze forex by trading session (Sydney/Tokyo/London/NY — UTC) and ICT Killzones " +
    "from canonical ICT & AIO Pine (Asia 20-00, London Open 02-05, NY AM 08:30-11, London Close 10-12, NY Lunch 12-13, NY PM 13:30-16 " +
    "America/New_York) plus ICT Silver Bullet windows " +
    "(London 03-04, NY AM 10-11, NY PM 14-15 America/New_York). " +
    "Default timeframe m15; use m5 for finer Silver Bullet detail. " +
    `Symbols: ${supportedPairsHelp()}.`,
  inputSchema: zodSchema(InputSchema),
  outputSchema: zodSchema(
    z.union([
      z.object({
        kind: z.literal("forex_session"),
        symbol: z.string(),
        label: z.string(),
        timeframe: z.string(),
        from: z.string(),
        to: z.string(),
        dayKey: z.string(),
        nowUtc: z.string(),
        activeSessions: z.array(z.string()),
        activeKillzones: z.array(z.string()),
        sessionStats: z.array(WindowStatsSchema),
        killzoneStats: z.array(WindowStatsSchema),
        silverBullet: z
          .object({
            nowNy: z.string(),
            dayKeyNy: z.string(),
            active: z.array(z.string()),
            windows: z.array(SilverBulletSchema),
          })
          .optional(),
        last: z.number(),
        decimals: z.number(),
        modelBrief: z.string(),
        note: z.string(),
      }),
      z.object({ error: z.string(), symbol: z.string().optional() }),
    ]),
  ),
  execute: async ({
    symbol,
    timeframe,
    lookbackDays,
    fromDate,
    toDate,
    includeSilverBullet,
  }) => {
    const tf = (timeframe ?? "m15") as ForexTimeframe;
    const wantSb = includeSilverBullet !== false;
    const series = await fetchForexSeries({
      symbol,
      timeframe: tf,
      fromDate,
      toDate,
      lookbackDays: fromDate
        ? undefined
        : (lookbackDays ?? (tf === "m5" ? 2 : 3)),
    });
    if ("error" in series) return { error: series.error, symbol };

    const resolved = resolveForexSymbol(symbol);
    const decimals = resolved ? FOREX_PAIRS[resolved].decimals : 5;
    const bars = analysisBarsOf(series);
    const sess = analyzeSessions(bars, { decimals, lastDayOnly: true });
    const sb = wantSb
      ? analyzeSilverBullets(bars, { decimals })
      : undefined;

    const mStatus = getMarketStatusInfo();
    const marketTag = mStatus.isMarketClosed
      ? `MARKET_CLOSED (${mStatus.reason || "Weekend/Holiday"})`
      : `MARKET_OPEN (${mStatus.dayOfWeekVN})`;

    const modelBrief = [
      `${series.symbol} ${tf.toUpperCase()} sessions day=${sess.dayKey} [${marketTag}]`,
      `activeS=[${sess.activeSessions.join(",") || "—"}]`,
      `activeKZ=[${sess.activeKillzones.join(",") || "—"}]`,
      sb
        ? `SilverBullet active=[${sb.active.join(",") || "—"}] NY=${sb.nowNy}`
        : null,
      ...sess.sessionStats.map(
        (s) =>
          `${s.label}: H=${s.high} L=${s.low} R%=${s.rangePct} chg=${s.changePct}%`,
      ),
      ...sess.killzoneStats.map(
        (s) => `KZ ${s.label}: H=${s.high} L=${s.low} R=${s.range}`,
      ),
      ...(sb?.windows
        .filter((w) => w.bars > 0)
        .map(
          (w) =>
            `SB ${w.label}: H=${w.high} L=${w.low} chg=${w.changePct}%${w.activeNow ? " ACTIVE" : ""}`,
        ) ?? []),
    ]
      .filter(Boolean)
      .join(" | ");

    return {
      kind: "forex_session" as const,
      symbol: series.symbol,
      label: series.label,
      timeframe: series.timeframe,
      from: series.from,
      to: series.to,
      dayKey: sess.dayKey,
      nowUtc: sess.nowUtc,
      activeSessions: sess.activeSessions,
      activeKillzones: sess.activeKillzones,
      sessionStats: sess.sessionStats,
      killzoneStats: sess.killzoneStats,
      silverBullet: sb,
      last: series.analysis.last,
      decimals,
      modelBrief,
      note:
        "Killzones UTC fixed; Silver Bullet uses America/New_York (DST-aware).",
    };
  },
  toModelOutput: ({ output }) => {
    if (!output || typeof output !== "object") {
      return { type: "text", value: String(output ?? "No session data") };
    }
    if ("error" in output) {
      return {
        type: "text",
        value: `Tool error: ${(output as { error: string }).error || "Unknown error"}`,
      };
    }
    const o = output as { modelBrief?: string; note?: string };
    const brief = o.modelBrief ?? JSON.stringify(output);
    return {
      type: "text",
      value: `${brief || "Sessions analyzed"}. ${o.note ?? ""} Chỉ dùng số liệu tool.`,
    };
  },
});
