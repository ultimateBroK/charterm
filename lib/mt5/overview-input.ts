import type { Mt5HistoryTrade, Mt5Position } from "./types";

export type Mt5HistoryTradeWithAliases = Mt5HistoryTrade & { storage?: number; fee?: number };
export type Mt5PositionWithAliases = Mt5Position & { storage?: number; fee?: number };

export const round2 = (n: number) => parseFloat(n.toFixed(2));
export const DEFAULT_BASE_PAIRS = [
  "XAUUSD",
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "AUDUSD",
  "USDCAD",
  "USDCHF",
  "NZDUSD",
  "EURGBP",
];

export function parseTradeTimeMs(dateStr: string | number | undefined, serverOffsetHours: number): number {
  if (typeof dateStr === "number") {
    return dateStr < 1e11 ? dateStr * 1000 : dateStr;
  }
  if (!dateStr) return 0;
  const trimmed = String(dateStr).trim();
  if (!trimmed) return 0;

  if (/^\d{9,13}$/.test(trimmed)) {
    const val = Number(trimmed);
    return val < 1e11 ? val * 1000 : val;
  }

  if (trimmed.endsWith("Z") || /[+-]\d{2}:?\d{2}$/.test(trimmed)) {
    const parsed = Date.parse(trimmed);
    if (!isNaN(parsed)) return parsed;
  }

  const match = trimmed.match(/^(\d{4})[./-](\d{2})[./-](\d{2})[\sT](\d{2}):(\d{2}):(\d{2})/);
  if (match) {
    const [, y, m, d, hh, mm, ss] = match;
    const utcMs = Date.UTC(+y, +m - 1, +d, +hh, +mm, +ss);
    return utcMs - serverOffsetHours * 3600 * 1000;
  }

  const parsed = Date.parse(trimmed);
  return isNaN(parsed) ? 0 : parsed;
}

export function overviewBalance(account: { initialBalance?: number; balance: number }) {
  const raw = Math.abs(account.initialBalance || account.balance || 100000);
  return Number.isFinite(raw) && raw > 0 ? raw : 100000;
}

export { commissionOf, swapOf, netTradePnl } from "@charterm/risk";
