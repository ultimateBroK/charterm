import { tool, zodSchema } from "ai";
import { z } from "zod";

import { getMarketStatusInfo } from "@/lib/forex/holiday-utils";
import { analysisBarsOf } from "@/lib/forex/series-bars";
import { fetchForexSeries, type ForexTimeframe } from "@/lib/forex/series-fetcher";
import { analyzeSessions, analyzeSilverBullets } from "@/lib/forex/sessions";
import { ForexSymbolSchema, TimeframeSchema } from "./schemas";
import { formatToolModelOutput, getSymbolDecimals } from "./shared";

const MarketSessionInputSchema = z.object({
  symbol: ForexSymbolSchema,
  timeframe: TimeframeSchema.optional().describe("Default m15 (use m5 for finer Silver Bullet)."),
  lookbackDays: z.number().int().min(1).max(14).optional().describe("Default 3 (m5: 2)."),
  fromDate: z.string().optional(),
  toDate: z.string().optional(),
  includeSilverBullet: z.boolean().optional().describe("Include ICT Silver Bullet windows. Default true."),
});

export type MarketSessionInput = z.infer<typeof MarketSessionInputSchema>;

export async function runMarketSession({
  symbol,
  timeframe,
  lookbackDays,
  fromDate,
  toDate,
  includeSilverBullet,
}: MarketSessionInput) {
  const tf = (timeframe ?? "m15") as ForexTimeframe;
  const wantSb = includeSilverBullet !== false;
  const series = await fetchForexSeries({
    symbol,
    timeframe: tf,
    fromDate,
    toDate,
    lookbackDays: fromDate ? undefined : (lookbackDays ?? (tf === "m5" ? 2 : 3)),
  });
  if ("error" in series) return { error: series.error, symbol };

  const decimals = getSymbolDecimals(series.symbol);
  const bars = analysisBarsOf(series);
  const sess = analyzeSessions(bars, { decimals, lastDayOnly: true });
  const sb = wantSb ? analyzeSilverBullets(bars, { decimals }) : undefined;

  const mStatus = getMarketStatusInfo();
  const marketTag = mStatus.isMarketClosed
    ? `MARKET_CLOSED (${mStatus.reason || "Weekend/Holiday"})`
    : `MARKET_OPEN (${mStatus.dayOfWeekVN})`;

  const modelBrief = [
    `${series.symbol} ${tf.toUpperCase()} sessions day=${sess.dayKey} [${marketTag}]`,
    `activeS=[${sess.activeSessions.join(",") || "—"}]`,
    `activeKZ=[${sess.activeKillzones.join(",") || "—"}]`,
    sb ? `SilverBullet active=[${sb.active.join(",") || "—"}] NY=${sb.nowNy}` : null,
    ...sess.sessionStats.map((s) => `${s.label}: H=${s.high} L=${s.low} R%=${s.rangePct} chg=${s.changePct}%`),
    ...sess.killzoneStats.map((s) => `KZ ${s.label}: H=${s.high} L=${s.low} R=${s.range}`),
    ...(sb?.windows
      .filter((w) => w.bars > 0)
      .map((w) => `SB ${w.label}: H=${w.high} L=${w.low} chg=${w.changePct}%${w.activeNow ? " ACTIVE" : ""}`) ?? []),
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
    note: "Killzones UTC fixed; Silver Bullet uses America/New_York (DST-aware).",
  };
}

export const marketSessionTool = tool({
  description:
    "Analyze trading sessions (Sydney/Tokyo/London/NY), ICT Killzones, and Silver Bullet windows (London 03-04, NY AM 10-11, NY PM 14-15 NY time).",
  inputSchema: zodSchema(MarketSessionInputSchema),
  execute: async (args: MarketSessionInput) => runMarketSession(args),
  toModelOutput: ({ output }) =>
    formatToolModelOutput(output, (rec) => {
      const brief = typeof rec.modelBrief === "string" ? rec.modelBrief : JSON.stringify(rec);
      const note = typeof rec.note === "string" ? ` ${rec.note}` : "";
      return `${brief}.${note} Chỉ dùng số liệu tool.`;
    }),
});
