import { fmtDuration } from "./format";
import type { SessionPerformance, AnalyticsTrade } from "./overview-types";
import { round2 } from "./round";

type SessionKey = "london" | "newYork" | "asia" | "outside";
const SESSION_META: Record<SessionKey, { name: string; timeRange: string; timeRangeUtc7: string; flag: string }> = {
  london: { name: "London", timeRange: "7 AM – 1 PM UTC", timeRangeUtc7: "14:00 – 20:00 (UTC+7)", flag: "" },
  newYork: { name: "New York", timeRange: "1 PM – 10 PM UTC", timeRangeUtc7: "20:00 – 05:00 (UTC+7)", flag: "" },
  asia: { name: "Asia", timeRange: "12 AM – 7 AM UTC", timeRangeUtc7: "07:00 – 14:00 (UTC+7)", flag: "" },
  outside: { name: "Outside", timeRange: "Other", timeRangeUtc7: "Khác", flag: "" },
};

function sessionKey(hour: number): SessionKey {
  if (hour < 7) return "asia";
  if (hour < 13) return "london";
  if (hour < 22) return "newYork";
  return "outside";
}

export function overviewSessionName(utcHour: number) {
  return SESSION_META[sessionKey(utcHour)].name;
}

export function sessionPerformance(ordered: readonly AnalyticsTrade[], baseBalance: number) {
  const sessionAgg = new Map<
    SessionKey,
    { pnl: number; grossProfit: number; grossLoss: number; trades: number; wins: number; losses: number; durationsMs: number[] }
  >(
    (Object.keys(SESSION_META) as SessionKey[]).map((k) => [
      k,
      { pnl: 0, grossProfit: 0, grossLoss: 0, trades: 0, wins: 0, losses: 0, durationsMs: [] },
    ]),
  );
  for (const trade of ordered) {
    const pnl = trade.netPnl;
    const agg = sessionAgg.get(sessionKey(new Date(trade.closeTime).getUTCHours()))!;
    agg.pnl += pnl;
    agg.trades++;
    if (pnl > 0.01) {
      agg.wins++;
      agg.grossProfit += pnl;
    } else if (pnl < -0.01) {
      agg.losses++;
      agg.grossLoss += Math.abs(pnl);
    }
    const openMs = trade.openTime;
    const closeMs = trade.closeTime;
    if (openMs > 0 && closeMs > openMs) {
      agg.durationsMs.push(closeMs - openMs);
    }
  }
  const buildSession = (key: SessionKey): SessionPerformance => {
    const a = sessionAgg.get(key)!;
    const profitPercent = (a.pnl / baseBalance) * 100;
    const avgDurMs = a.durationsMs.length
      ? a.durationsMs.reduce((s, d) => s + d, 0) / a.durationsMs.length
      : 0;
    const pf = a.grossLoss > 0 ? round2(a.grossProfit / a.grossLoss) : a.grossProfit > 0 ? 99 : 0;
    return {
      ...SESSION_META[key],
      profitPercent: round2(profitPercent),
      trades: a.trades,
      winRate: a.trades > 0 ? (a.wins / a.trades) * 100 : 0,
      type: profitPercent > 0.005 ? "PROFIT" : profitPercent < -0.005 ? "LOSS" : "BREAKEVEN",
      netPnl: round2(a.pnl),
      wins: a.wins,
      losses: a.losses,
      profitFactor: pf,
      expectancy: a.trades > 0 ? round2(a.pnl / a.trades) : 0,
      avgDuration: avgDurMs > 0 ? fmtDuration(avgDurMs) : "—",
    };
  };
  const sessions = {
    london: buildSession("london"),
    newYork: buildSession("newYork"),
    asia: buildSession("asia"),
    outside: buildSession("outside"),
  };
  return { sessions, sessionAgg, SESSION_META };
}
