/**
 * MT5 real-vs-Gate drift tracking.
 *
 * Backtest records are simulated against Gate candles (intrabar touch, no
 * spread/slippage). When the SAME setup is actually traded on MT5, the real
 * fill and outcome can diverge. This module matches closed AI signals to
 * real MT5 history trades (conservatively — only when exactly ONE candidate
 * exists) and reports entry drift + outcome agreement, so the simulation
 * can be calibrated against reality.
 *
 * Server-only: reads the backtest KV store and the MT5 worker history.
 */
import { kvGet } from "@/lib/db/sqlite";
import type { Mt5HistoryTrade } from "@/lib/mt5/types";
import {
  BACKTEST_STORAGE_KEY,
  type BacktestRecord,
} from "./backtest";

/** KV scope used by /api/storage getScopedKey with the default client. */
const DEFAULT_CLIENT_SCOPE = "default";

/**
 * Strip broker suffixes / separators: XAUUSD.x → XAUUSD, EUR/USD → EURUSD.
 * Everything after the first non-alphanumeric is treated as a broker suffix.
 */
const norm = (s: string) => {
  const sep = s.match(/[^A-Z0-9]/);
  const base = sep && sep.index != null ? s.slice(0, sep.index) : s;
  return base.toUpperCase().replace(/[^A-Z0-9]/g, "");
};

export function loadSignalRecords(): BacktestRecord[] {
  try {
    const raw = kvGet(`${DEFAULT_CLIENT_SCOPE}:${BACKTEST_STORAGE_KEY}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as BacktestRecord[]) : [];
  } catch {
    return [];
  }
}

/**
 * MT5 times are server-local ("YYYY.MM.DD HH:mm:ss") or ISO. Best effort:
 * ISO parses directly; the dotted format is treated as UTC here — the
 * match window (below) is wide enough to absorb the server offset.
 */
export function parseMt5Time(t: string): number {
  // Only try ISO when the string actually looks ISO — V8's Date.parse also
  // ACCEPTS "2026.08.17 11:00:00" but treats it as LOCAL time (UTC+7 here),
  // silently shifting the timestamp 7h. Dotted strings go to the explicit
  // branch below (best-effort UTC).
  if (t.includes("-") || t.includes("T") || t.includes("Z")) {
    const iso = Date.parse(t);
    if (!isNaN(iso)) return iso;
  }
  // "2026.08.17 11:00:00" → "2026-08-17T11:00:00Z" (dots → dashes, then UTC)
  return Date.parse(t.replaceAll(".", "-").replace(" ", "T") + "Z");
}

export type SignalTradeDrift = {
  recordId: string;
  symbol: string;
  timeframe: string;
  signal: "buy" | "sell";
  signalCreatedAt: string;
  recordStatus: "win" | "loss";
  tradeTicket: number;
  tradeType: "BUY" | "SELL";
  tradeOpenPrice: number;
  tradeClosePrice: number;
  tradeProfit: number;
  /** |signal entry − real fill| as % of the real fill */
  entryDriftPct: number;
  /** signal outcome (win/loss) matches the real trade's profit sign */
  outcomeAgreed: boolean;
};

export type Mt5DriftReport = {
  totalSignals: number;
  matched: number;
  ambiguous: number;
  unmatched: number;
  outcomeAgreementRate: number; // 0–100 among matched
  avgEntryDriftPct: number;
  perSymbol: Record<string, { matched: number; agreementRate: number }>;
  matches: SignalTradeDrift[];
};

/** Entry must be within [createdAt − 3h, createdAt + 12h] — wide enough to
 * absorb MT5 server-offset ambiguity in the dotted time format. */
const ENTRY_BEFORE_MS = 3 * 3600_000;
const ENTRY_AFTER_MS = 12 * 3600_000;

export function computeMt5Drift(
  records: BacktestRecord[],
  history: Mt5HistoryTrade[],
): Mt5DriftReport {
  const closed = records.filter(
    (r) =>
      r.source === "ai_signal" &&
      (r.status === "win" || r.status === "loss") &&
      !!r.createdAt,
  );

  const report: Mt5DriftReport = {
    totalSignals: closed.length,
    matched: 0,
    ambiguous: 0,
    unmatched: 0,
    outcomeAgreementRate: 0,
    avgEntryDriftPct: 0,
    perSymbol: {},
    matches: [],
  };

  let driftSum = 0;
  let agreedCount = 0;

  for (const rec of closed) {
    const sym = norm(rec.symbol);
    const created = new Date(rec.createdAt).getTime();
    if (isNaN(created) || !sym) {
      report.unmatched++;
      continue;
    }

    const candidates = history.filter((t) => {
      if (norm(t.symbol) !== sym) return false;
      if (!t.openTime) return false;
      const tOpen = parseMt5Time(t.openTime);
      if (isNaN(tOpen)) return false;
      return (
        tOpen >= created - ENTRY_BEFORE_MS &&
        tOpen <= created + ENTRY_AFTER_MS
      );
    });

    if (candidates.length === 0) {
      report.unmatched++;
      continue;
    }
    if (candidates.length > 1) {
      report.ambiguous++;
      continue;
    }

    const trade = candidates[0]!;
    const signalEntry = rec.entryPrice ?? rec.priceAtSignal;
    const driftPct =
      trade.openPrice > 0
        ? Number(
            (
              (Math.abs(trade.openPrice - signalEntry) / trade.openPrice) *
              100
            ).toFixed(3),
          )
        : 0;
    const agreed = rec.status === "win" === trade.profit > 0;

    report.matches.push({
      recordId: rec.id,
      symbol: rec.symbol,
      timeframe: rec.timeframe,
      signal: rec.signal === "buy" ? "buy" : "sell",
      signalCreatedAt: rec.createdAt,
      recordStatus: rec.status === "win" ? "win" : "loss",
      tradeTicket: trade.ticket,
      tradeType: trade.type,
      tradeOpenPrice: trade.openPrice,
      tradeClosePrice: trade.closePrice,
      tradeProfit: trade.profit,
      entryDriftPct: driftPct,
      outcomeAgreed: agreed,
    });

    report.matched++;
    driftSum += driftPct;
    if (agreed) agreedCount++;

    const ps = (report.perSymbol[rec.symbol] ??= {
      matched: 0,
      agreementRate: 0,
    });
    ps.matched++;
  }

  for (const [sym, ps] of Object.entries(report.perSymbol)) {
    ps.agreementRate = Math.round(
      (report.matches.filter((m) => m.symbol === sym && m.outcomeAgreed).length /
        ps.matched) *
        100,
    );
  }

  report.outcomeAgreementRate =
    report.matched > 0 ? Math.round((agreedCount / report.matched) * 100) : 0;
  report.avgEntryDriftPct =
    report.matched > 0 ? Number((driftSum / report.matched).toFixed(3)) : 0;

  return report;
}
