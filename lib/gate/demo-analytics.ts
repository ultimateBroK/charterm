import { digits, type Account } from "./demo";

export interface DemoEquityPoint {
  index: number;
  id: number;
  closedAt: number;
  balanceUsd: number;
  pnlUsd: number;
  drawdownPct: number;
}

export type DemoBiasKind = "Revenge" | "NoSL" | "EarlyExit" | "Disposition" | "Streak";

export interface DemoBiasFinding {
  kind: DemoBiasKind;
  count: number;
  labelEn: string;
  labelVi: string;
  detailEn: string;
  detailVi: string;
}

export interface DemoAnalytics {
  totalTrades: number;
  winCount: number;
  lossCount: number;
  beCount: number;
  winRate: number;
  netPnl: number;
  grossProfit: number;
  grossLoss: number;
  profitFactor: number | null;
  maxDrawdownUsd: number;
  maxDrawdownPct: number;
  expectancyUsd: number;
  avgWinUsd: number;
  avgLossUsd: number;
  totalFees: number;
  totalSwap: number;
  equityCurve: DemoEquityPoint[];
  biases: DemoBiasFinding[];
}

const BE_EPSILON_CENTS = 1; // < $0.01 treated as breakeven
const REVENGE_WINDOW_MS = 10 * 60 * 1000;

export function computeDemoAnalytics(account: Pick<Account, "initial" | "history">): DemoAnalytics {
  const ordered = [...account.history].sort((a, b) => a.closed - b.closed || a.id - b.id);
  let winCount = 0;
  let lossCount = 0;
  let beCount = 0;
  let grossProfitCents = 0;
  let grossLossCents = 0;
  let totalFeesCents = 0;
  let totalSwapCents = 0;
  let winDurationSum = 0;
  let lossDurationSum = 0;

  let runningCents = account.initial;
  let peakCents = Math.max(runningCents, 0);
  let maxDdCents = 0;
  let maxDdPct = 0;

  let noSlCount = 0;
  let revengeCount = 0;
  let earlyExitCount = 0;
  let currentLossStreak = 0;
  let maxLossStreak = 0;
  let prevLossClosedAt: number | null = null;

  const equityCurve: DemoEquityPoint[] = [
    {
      index: 0,
      id: 0,
      closedAt: ordered[0]?.opened ?? 0,
      balanceUsd: Number((runningCents / 100).toFixed(2)),
      pnlUsd: 0,
      drawdownPct: 0,
    },
  ];

  ordered.forEach((h, idx) => {
    const netCents = h.gross + h.swap - h.fee;
    totalFeesCents += h.fee;
    totalSwapCents += h.swap;
    runningCents += netCents;
    if (runningCents > peakCents) peakCents = runningCents;
    const ddCents = Math.max(0, peakCents - runningCents);
    const ddPct = peakCents > 0 ? (ddCents / peakCents) * 100 : 0;
    if (ddCents > maxDdCents) maxDdCents = ddCents;
    if (ddPct > maxDdPct) maxDdPct = ddPct;

    const durMs = Math.max(0, h.closed - h.opened);
    if (h.sl == null || h.sl <= 0) noSlCount += 1;

    if (prevLossClosedAt !== null && h.opened - prevLossClosedAt <= REVENGE_WINDOW_MS && h.opened >= prevLossClosedAt) {
      revengeCount += 1;
    }

    if (Math.abs(netCents) < BE_EPSILON_CENTS) {
      beCount += 1;
      currentLossStreak = 0;
      prevLossClosedAt = null;
    } else if (netCents > 0) {
      winCount += 1;
      grossProfitCents += netCents;
      winDurationSum += durMs;
      currentLossStreak = 0;
      prevLossClosedAt = null;
      // Flag manual close below 35% of intended TP distance
      if (h.reason.toLowerCase() === "manual" && h.tp != null && h.tp > 0) {
        const dir = h.side === "buy" ? 1 : -1;
        const tpDist = (h.tp - h.entry) * dir;
        const realizedDist = (h.exit - h.entry) * dir;
        if (tpDist > 0 && realizedDist > 0 && realizedDist < tpDist * 0.35) {
          earlyExitCount += 1;
        }
      }
    } else {
      lossCount += 1;
      grossLossCents += Math.abs(netCents);
      lossDurationSum += durMs;
      currentLossStreak += 1;
      if (currentLossStreak > maxLossStreak) maxLossStreak = currentLossStreak;
      prevLossClosedAt = h.closed;
    }

    equityCurve.push({
      index: idx + 1,
      id: h.id,
      closedAt: h.closed,
      balanceUsd: Number((runningCents / 100).toFixed(2)),
      pnlUsd: Number((netCents / 100).toFixed(2)),
      drawdownPct: Number(ddPct.toFixed(2)),
    });
  });

  const totalTrades = ordered.length;
  const netPnlCents = grossProfitCents - grossLossCents;
  const winRate = totalTrades > 0 ? (winCount / totalTrades) * 100 : 0;
  const profitFactor =
    grossLossCents > 0 ? Number((grossProfitCents / grossLossCents).toFixed(2)) : null;
  const avgWinUsd = winCount > 0 ? Number((grossProfitCents / 100 / winCount).toFixed(2)) : 0;
  const avgLossUsd = lossCount > 0 ? Number((grossLossCents / 100 / lossCount).toFixed(2)) : 0;
  const expectancyUsd =
    totalTrades > 0 ? Number((netPnlCents / 100 / totalTrades).toFixed(2)) : 0;

  const biases: DemoBiasFinding[] = [];
  if (noSlCount > 0) {
    biases.push({
      kind: "NoSL",
      count: noSlCount,
      labelEn: "No Stop Loss",
      labelVi: "Không đặt SL",
      detailEn: `${noSlCount} closed trade(s) had no protective SL.`,
      detailVi: `${noSlCount} lệnh đã đóng không có cắt lỗ SL.`,
    });
  }
  if (revengeCount > 0) {
    biases.push({
      kind: "Revenge",
      count: revengeCount,
      labelEn: "Revenge Re-entry",
      labelVi: "Vào lại trả thù",
      detailEn: `${revengeCount} trade(s) opened within 10m after a loss.`,
      detailVi: `${revengeCount} lệnh mở lại trong 10 phút sau khi lỗ.`,
    });
  }
  if (earlyExitCount > 0) {
    biases.push({
      kind: "EarlyExit",
      count: earlyExitCount,
      labelEn: "Early Exit",
      labelVi: "Chốt non",
      detailEn: `${earlyExitCount} manual win(s) exited below 35% of TP target.`,
      detailVi: `${earlyExitCount} lệnh lãi chốt tay dưới 35% khoảng TP.`,
    });
  }
  const avgWinDur = winCount > 0 ? winDurationSum / winCount : 0;
  const avgLossDur = lossCount > 0 ? lossDurationSum / lossCount : 0;
  if (winCount >= 2 && lossCount >= 2 && avgLossDur > avgWinDur * 1.5) {
    biases.push({
      kind: "Disposition",
      count: lossCount,
      labelEn: "Disposition Effect",
      labelVi: "Gồng lỗ dài hơn gồng lãi",
      detailEn: `Avg losing hold ${(avgLossDur / 60_000).toFixed(1)}m vs winning ${(avgWinDur / 60_000).toFixed(1)}m.`,
      detailVi: `Giữ lệnh lỗ TB ${(avgLossDur / 60_000).toFixed(1)}p so với lãi ${(avgWinDur / 60_000).toFixed(1)}p.`,
    });
  }
  if (maxLossStreak >= 3) {
    biases.push({
      kind: "Streak",
      count: maxLossStreak,
      labelEn: "Loss Streak",
      labelVi: "Chuỗi thua liên tiếp",
      detailEn: `Longest consecutive losing streak: ${maxLossStreak} trades.`,
      detailVi: `Chuỗi thua dài nhất: ${maxLossStreak} lệnh liên tiếp.`,
    });
  }

  return {
    totalTrades,
    winCount,
    lossCount,
    beCount,
    winRate: Number(winRate.toFixed(1)),
    netPnl: Number((netPnlCents / 100).toFixed(2)),
    grossProfit: Number((grossProfitCents / 100).toFixed(2)),
    grossLoss: Number((grossLossCents / 100).toFixed(2)),
    profitFactor,
    maxDrawdownUsd: Number((maxDdCents / 100).toFixed(2)),
    maxDrawdownPct: Number(maxDdPct.toFixed(2)),
    expectancyUsd,
    avgWinUsd,
    avgLossUsd,
    totalFees: Number((totalFeesCents / 100).toFixed(2)),
    totalSwap: Number((totalSwapCents / 100).toFixed(2)),
    equityCurve,
    biases,
  };
}

function csvCell(value: string | number): string {
  const s = String(value);
  // Neutralize spreadsheet formula injection while escaping quotes/commas/newlines.
  const safe = /^[=+\-@\t\r]/.test(s) && typeof value === "string" ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function exportDemoHistoryCsv(history: Account["history"]): string {
  const header = [
    "id",
    "symbol",
    "side",
    "lots",
    "entry",
    "exit",
    "sl",
    "tp",
    "opened_iso",
    "closed_iso",
    "reason",
    "gross_usd",
    "swap_usd",
    "fee_usd",
    "net_usd",
  ];
  const rows = history.map((h) => {
    const dec = h.digits ?? digits(h.symbol);
    const fmt = (v: number | null) => (v == null ? "" : (v / 10 ** dec).toFixed(dec));
    const net = h.gross + h.swap - h.fee;
    return [
      h.id,
      h.symbol,
      h.side.toUpperCase(),
      (h.size / 100).toFixed(2),
      fmt(h.entry),
      fmt(h.exit),
      fmt(h.sl),
      fmt(h.tp),
      new Date(h.opened).toISOString(),
      new Date(h.closed).toISOString(),
      h.reason,
      (h.gross / 100).toFixed(2),
      (h.swap / 100).toFixed(2),
      (-h.fee / 100).toFixed(2),
      (net / 100).toFixed(2),
    ]
      .map(csvCell)
      .join(",");
  });
  return [header.join(","), ...rows].join("\n");
}
