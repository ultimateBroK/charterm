import { getPipMultiplier, calculateLossPerLot } from "@/lib/forex/instruments";
import { safeJsonParse } from "@/lib/common/storage";

/**
 * Data structure, CFD lot sizing, $10K Demo portfolio simulation,
 * and storage engine for trade backtest & AI signal accuracy tracking.
 */

export type BacktestStatus =
  | "pending"
  | "filled"
  | "win"
  | "loss"
  | "breakeven"
  | "canceled"
  | "invalidated";

export type EntryExecutionMode = "touch" | "midpoint" | "market";

/** Compact confluence snapshot for calibration (no localized detail text). */
export type SignalFactorSnapshot = {
  id: string;
  side: "bull" | "bear" | "neutral";
  weight: number;
  family: string;
};

export type BacktestRecord = {
  id: string;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
  source: "ai_signal" | "manual";
  symbol: string;
  timeframe: string;
  signal: "buy" | "sell" | "wait";
  confidence: "low" | "medium" | "high";
  headline: string;
  summary?: string;
  priceAtSignal: number;
  decimals: number;
  entryZone?: string;
  entryPrice?: number;
  stopLoss?: number;
  invalidationText?: string;
  targets?: string[];
  takeProfit?: number;
  status: BacktestStatus;
  exitPrice?: number;
  exitDate?: string;
  pnlPips?: number;
  pnlPercentage?: number;
  pnlUsd?: number;
  rrRatio?: number;
  lotSize?: number;
  riskUsd?: number;
  entryMode?: EntryExecutionMode;
  reasons?: string[];
  risks?: string[];
  notes?: string;
  /** 0–100 deterministic confluence score at signal time (calibration data) */
  score?: number;
  /** Factor snapshot at signal time — powers factor/family win-rate attribution */
  factors?: SignalFactorSnapshot[];
};

/**
 * Formats entry zone string to show ONLY the concise price range (e.g. "4081.55 – 4083.69"),
 * stripping long technical explanation text and descriptive sentences.
 */
export function formatConciseEntryZone(entryZone?: string): string {
  if (!entryZone) return "";
  const raw = entryZone.trim();
  if (!raw) return "";

  // 1. Check for standard range pattern like "4081.55 – 4083.69" or "4081.55 - 4083.69" or "4081.55 to 4083.69"
  const rangeMatch = raw.match(/(\d[\d.,]*)\s*(?:[-–—]|to|or|–)\s*(\d[\d.,]*)/i);
  if (rangeMatch && rangeMatch[1] && rangeMatch[2]) {
    return `${rangeMatch[1]} – ${rangeMatch[2]}`;
  }

  // 2. Check for single price number like "4081.55"
  const priceMatch = raw.match(/(\d[\d.,]*)/);
  if (priceMatch && priceMatch[1]) {
    return priceMatch[1];
  }

  // 3. Fallback: strip parens and truncate to 35 chars
  const clean = raw.replace(/\s*\([^)]*\)/g, "").trim();
  if (clean.length > 35) {
    return clean.slice(0, 32) + "...";
  }
  return clean || raw;
}

export type ConfidenceGroupStats = {
  total: number;
  wins: number;
  losses: number;
  be: number;
  winRate: number;
};

export type DemoPortfolioStats = {
  initialBalance: number;
  currentBalance: number;
  totalPnlUsd: number;
  growthPct: number;
};

export type ProfitTrackingStats = {
  totalWinUsd: number;
  totalLossUsd: number;
  avgWinUsd: number;
  avgLossUsd: number;
  profitFactor: number;
  largestWinUsd: number;
  largestLossUsd: number;
};

export type BacktestStats = {
  totalTrades: number;
  wins: number;
  losses: number;
  breakevens: number;
  pending: number;
  filled: number;
  canceled: number;
  closedTrades: number;
  winRate: number; // 0 - 100
  buyWinRate: number;
  sellWinRate: number;
  avgRR: number;
  totalPips: number;
  portfolio: DemoPortfolioStats;
  profitTracking: ProfitTrackingStats;
  accountAgeDays?: number;
  firstTradeDate?: string | null;
  confidenceAccuracy: {
    high: ConfidenceGroupStats;
    medium: ConfidenceGroupStats;
    low: ConfidenceGroupStats;
  };
  /** P(win | directional score band) across closed AI signals */
  scoreBands: ScoreBandStats[];
  /** Per-factor win-rate attribution across closed AI signals */
  factorAccuracy: Record<string, FactorAttribution>;
  /** Same as factorAccuracy, aggregated per family */
  familyAccuracy: Record<string, FactorAttribution>;
};

export type ScoreBandStats = {
  band: string;
  min: number;
  max: number;
  total: number;
  wins: number;
  losses: number;
  winRate: number;
};

export type FactorAttribution = {
  attempts: number;
  correct: number;
  winRate: number;
};

/** Bands aligned with resolveSignalTier (strong_sell → strong_buy). */
export const SCORE_BANDS: Array<{ band: string; min: number; max: number }> = [
  { band: "0–20", min: 0, max: 20 },
  { band: "21–35", min: 21, max: 35 },
  { band: "36–44", min: 36, max: 44 },
  { band: "45–54", min: 45, max: 54 },
  { band: "55–64", min: 55, max: 64 },
  { band: "65–79", min: 65, max: 79 },
  { band: "80–100", min: 80, max: 100 },
];

/**
 * Directional score: how much the confluence supports the SIGNAL's own call.
 * A sell at score 30 has conviction 70 (100 − 30) — bands must compare
 * apples to apples regardless of buy/sell.
 */
export function directionalScore(r: Pick<BacktestRecord, "score" | "signal">): number | null {
  if (r.score == null) return null;
  return r.signal === "sell" ? 100 - r.score : r.score;
}

const STORAGE_KEY = "desk_backtest_records_v1";
const SETTINGS_KEY = "desk_backtest_settings_v1";

/** Shared with the server-side MT5 drift matcher (lib/desk/mt5-drift.ts). */
export const BACKTEST_STORAGE_KEY = STORAGE_KEY;

export type BacktestSettings = {
  initialBalance: number; // Default 10000
  defaultRiskUsd: number; // Default 100 (1%)
  defaultLotSize: number; // Default 0.1
  entryMode: EntryExecutionMode; // Default "touch"
};

const DEFAULT_SETTINGS: BacktestSettings = {
  initialBalance: 10000,
  defaultRiskUsd: 100,
  defaultLotSize: 0.1,
  entryMode: "touch",
};

export function getBacktestSettings(): BacktestSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveBacktestSettings(settings: Partial<BacktestSettings>) {
  if (typeof window === "undefined") return;
  try {
    const current = getBacktestSettings();
    const updated = { ...current, ...settings };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(updated));
  } catch (e) {
    console.error("Failed to save backtest settings", e);
  }
}

/**
 * Standard CFD Contract Size multiplier:
 * - Forex: 100,000 units per lot
 * - Gold (XAUUSD): 100 oz per lot
 * - Silver (XAGUSD): 5,000 oz per lot
 */
/**
 * Standard CFD / Crypto Contract Size multiplier:
 * - Crypto (BTC, ETH, SOL...): 1 unit per lot
 * - Indices (US30, SPX, NAS...): 1 unit per lot
 * - Gold (XAUUSD): 100 oz per lot
 * - Silver (XAGUSD): 5,000 oz per lot
 * - Forex: 100,000 base units per lot
 */
export function getContractSize(symbol: string): number {
  const sym = symbol.toUpperCase().replace(/[\s/_-]+/g, "");

  // Crypto: 1 Lot = 1 Coin
  if (
    sym.includes("BTC") ||
    sym.includes("ETH") ||
    sym.includes("SOL") ||
    sym.includes("BNB") ||
    sym.includes("XRP") ||
    sym.includes("ADA") ||
    sym.includes("DOGE") ||
    sym.includes("AVAX") ||
    sym.includes("DOT") ||
    sym.includes("LINK") ||
    sym.includes("MATIC") ||
    sym.includes("NEAR")
  ) {
    return 1;
  }

  // Stock Indices: 1 Lot = 1 Index Contract
  if (
    sym.includes("US30") ||
    sym.includes("SPX") ||
    sym.includes("NAS") ||
    sym.includes("NDX") ||
    sym.includes("GER30") ||
    sym.includes("DAX") ||
    sym.includes("FTSE") ||
    sym.includes("NIKKEI") ||
    sym.includes("JP225")
  ) {
    return 1;
  }

  if (sym.includes("XAU") || sym.includes("GOLD")) return 100;
  if (sym.includes("XAG") || sym.includes("SILVER")) return 5000;
  if (sym.includes("OIL") || sym.includes("WTI") || sym.includes("BRENT")) return 1000;

  return 100000; // Standard Forex Lot
}

/**
 * Pip / Point Multiplier for distance reporting:
 */
export function getSymbolPipMultiplier(symbol: string): number {
  return getPipMultiplier(symbol);
}

/**
 * Leverage rules:
 * - Forex: 1:50
 * - Commodities & Indices (XAU, XAG, Oil, Crypto, US30, SPX, NAS): 1:10
 */
export function getSymbolLeverage(symbol: string): {
  leverageText: string;
  leverageRatio: number;
  assetType: "forex" | "indices_commodities";
} {
  const sym = symbol.toUpperCase().replace(/[\s/_-]+/g, "");
  const isCommodityOrIndex =
    sym.includes("XAU") ||
    sym.includes("XAG") ||
    sym.includes("OIL") ||
    sym.includes("WTI") ||
    sym.includes("BTC") ||
    sym.includes("ETH") ||
    sym.includes("US30") ||
    sym.includes("SPX") ||
    sym.includes("NAS") ||
    sym.includes("NDX") ||
    sym.includes("GER30") ||
    sym.includes("DAX");

  if (isCommodityOrIndex) {
    return { leverageText: "1:10", leverageRatio: 10, assetType: "indices_commodities" };
  }
  return { leverageText: "1:50", leverageRatio: 50, assetType: "forex" };
}

/**
 * Calculate USD Profit / Loss for a trade based on CFD contract size.
 */
export function calculateCfdPnlUsd(
  symbol: string,
  entryPrice: number,
  exitPrice: number,
  lotSize: number,
  signal: "buy" | "sell",
): number {
  if (!entryPrice || !exitPrice || !lotSize) return 0;
  const contract = getContractSize(symbol);
  const diff = signal === "buy" ? exitPrice - entryPrice : entryPrice - exitPrice;
  const cleanSym = symbol.toUpperCase().replace(/[\s/_-]+/g, "");

  let pnl: number;
  if (cleanSym.endsWith("JPY") || cleanSym.includes("JPY")) {
    // For JPY quote currency (e.g. USDJPY, EURJPY, GBPJPY):
    // diff is in JPY. Convert JPY to USD by dividing by exchange rate (exitPrice)
    const rate = Math.max(exitPrice, 0.001);
    pnl = (diff * contract * lotSize) / rate;
  } else {
    pnl = diff * contract * lotSize;
  }
  return Math.round(pnl * 100) / 100;
}

export function normalizeSymbol(sym: string): string {
  if (!sym) return "";
  let clean = sym.toUpperCase().trim().replace("/", "").replace("-", "");
  if (clean.endsWith("USDT")) clean = clean.slice(0, -1); // BTCUSDT -> BTCUSD
  return clean;
}

export function normalizeTimeframe(tf: string): string {
  if (!tf) return "m15";
  const clean = tf.toLowerCase().trim();
  if (clean === "15" || clean === "15m") return "m15";
  if (clean === "5" || clean === "5m") return "m5";
  if (clean === "1" || clean === "1m") return "m1";
  if (clean === "30" || clean === "30m") return "m30";
  if (clean === "60" || clean === "1h" || clean === "h1") return "h1";
  if (clean === "120" || clean === "2h" || clean === "h2") return "h2";
  if (clean === "240" || clean === "4h" || clean === "h4") return "h4";
  if (clean === "1d" || clean === "d1" || clean === "d") return "d1";
  return clean;
}

/**
 * Calculate recommended CFD lot size based on fixed Risk USD ($100 = 1% of $10k).
 */
export function calculateCfdLotSize(
  symbol: string,
  entryPrice: number,
  stopLossPrice: number,
  riskUsd: number = 100,
): number {
  if (!entryPrice || !stopLossPrice || entryPrice === stopLossPrice || isNaN(entryPrice) || isNaN(stopLossPrice)) {
    return 0.1;
  }
  const { lossPerLot } = calculateLossPerLot(symbol, entryPrice, stopLossPrice);
  if (lossPerLot <= 0 || !isFinite(lossPerLot)) return 0.1;
  const lot = riskUsd / lossPerLot;
  if (!isFinite(lot) || isNaN(lot) || lot <= 0) return 0.1;
  // Clamp between 0.01 lot and 50 lots
  return Math.max(0.01, Math.min(50, Math.round(lot * 100) / 100));
}

/**
 * Load backtest records from localStorage.
 */
export function getBacktestRecords(): BacktestRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = safeJsonParse<BacktestRecord[]>(raw, []);
    if (!Array.isArray(parsed) || parsed.length === 0) return [];
    let hasChanges = false;
    const sanitized = parsed.map((r: BacktestRecord) => {
      const contract = getContractSize(r.symbol);
      // 1. Fix legacy corrupted records where pnlUsd was calculated with Forex 100,000 contract size for Crypto/Indices
      if (contract === 1 && r.pnlUsd != null && Math.abs(r.pnlUsd) > 10000 && r.entryPrice && (r.exitPrice || r.stopLoss || r.takeProfit)) {
        const exit = r.exitPrice || (r.status === "loss" ? r.stopLoss : r.takeProfit) || r.entryPrice;
        const diff = r.signal === "buy" ? exit - r.entryPrice : r.entryPrice - exit;
        const lot = r.lotSize || 0.01;
        r.pnlUsd = Math.round(diff * contract * lot * 100) / 100;
        hasChanges = true;
      }
      // 2. Fix records erroneously marked closed by old past candles before createdAt timestamp
      if (r.exitDate && r.createdAt) {
        const exitTime = new Date(r.exitDate).getTime();
        const createTime = new Date(r.createdAt).getTime();
        if (exitTime < createTime - 30000) {
          r.status = "pending";
          r.exitPrice = undefined;
          r.exitDate = undefined;
          r.pnlPips = undefined;
          r.pnlUsd = undefined;
          r.rrRatio = undefined;
          hasChanges = true;
        }
      }
      return r;
    });

    if (hasChanges) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    }
    return sanitized;
  } catch (e) {
    console.error("Failed to load backtest records", e);
    return [];
  }
}

/**
 * Asynchronously fetch backtest records from SQLite server storage (/api/storage)
 * to restore data if localStorage was cleared or empty.
 */
export async function syncBacktestRecordsFromStorage(): Promise<BacktestRecord[]> {
  if (typeof window === "undefined") return [];
  try {
    const res = await fetch(`/api/storage?key=${encodeURIComponent(STORAGE_KEY)}`, { cache: "no-store" });
    if (!res.ok) return getBacktestRecords();
    const data = await res.json();
    if (data && typeof data.value === "string") {
      const parsed = JSON.parse(data.value);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const local = getBacktestRecords();
        if (parsed.length >= local.length) {
          saveAllBacktestRecords(parsed);
          return parsed;
        }
      }
    }
  } catch (e) {
    console.error("Failed to sync backtest records from storage API", e);
  }
  return getBacktestRecords();
}

/**
 * Save all records back to localStorage and sync to KV store asynchronously.
 */
export function saveAllBacktestRecords(records: BacktestRecord[]) {
  if (typeof window === "undefined") return;
  try {
    const json = JSON.stringify(records);
    localStorage.setItem(STORAGE_KEY, json);
    if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
      window.dispatchEvent(new CustomEvent("desk_backtest_updated", { detail: records }));
    }
    fetch("/api/storage", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: STORAGE_KEY, value: json }),
    }).catch(() => {});
  } catch (e) {
    console.error("Failed to save backtest records", e);
  }
}

/**
 * Count active orders (pending or filled).
 */
export function getActiveBacktestCount(records?: BacktestRecord[]): number {
  const recs = records || getBacktestRecords();
  return recs.filter((r) => r.status === "pending" || r.status === "filled").length;
}


/**
 * Save a new trade record into backtest.
 */
export function createBacktestRecord(
  payload: Omit<BacktestRecord, "id" | "createdAt" | "updatedAt"> & { createdAt?: string },
): BacktestRecord {
  const records = getBacktestRecords();
  const settings = getBacktestSettings();
  const now = new Date().toISOString();

  let entryPrice = payload.entryPrice || payload.priceAtSignal;
  const lotSize =
    payload.lotSize ||
    calculateCfdLotSize(
      payload.symbol,
      entryPrice,
      payload.stopLoss || 0,
      settings.defaultRiskUsd,
    );

  const newRecord: BacktestRecord = {
    ...payload,
    entryPrice,
    lotSize,
    riskUsd: settings.defaultRiskUsd,
    entryMode: payload.entryMode || settings.entryMode,
    id: `bt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: payload.createdAt || now,
    updatedAt: now,
  };

  records.unshift(newRecord);
  saveAllBacktestRecords(records);
  return newRecord;
}

/**
 * Update an existing backtest record.
 */
export function updateBacktestRecord(
  id: string,
  patch: Partial<BacktestRecord>,
): BacktestRecord | null {
  const records = getBacktestRecords();
  const index = records.findIndex((r) => r.id === id);
  if (index === -1) return null;

  const existing = records[index];
  const updated: BacktestRecord = {
    ...existing,
    ...patch,
    updatedAt: new Date().toISOString(),
  };

  const isClosed =
    updated.status === "win" ||
    updated.status === "loss" ||
    updated.status === "breakeven";

  // Recalculate pnl & R:R if entry & exit are present or status is updated
  if (isClosed) {
    if (updated.entryPrice && updated.exitPrice) {
      const mult = updated.symbol.includes("JPY") ? 100 : 10000;
      const isLong = updated.signal === "buy";
      const diff = isLong
        ? updated.exitPrice - updated.entryPrice
        : updated.entryPrice - updated.exitPrice;

      updated.pnlPips = Math.round(diff * mult * 10) / 10;
      updated.pnlPercentage =
        Math.round((diff / updated.entryPrice) * 10000) / 100;

      const lot = updated.lotSize || 0.1;
      updated.pnlUsd = calculateCfdPnlUsd(
        updated.symbol,
        updated.entryPrice,
        updated.exitPrice,
        lot,
        updated.signal === "sell" ? "sell" : "buy",
      );

      if (updated.stopLoss && updated.stopLoss !== updated.entryPrice) {
        const risk = Math.abs(updated.entryPrice - updated.stopLoss);
        if (risk > 0) {
          updated.rrRatio = Math.round((diff / risk) * 100) / 100;
        }
      }
    } else if (updated.pnlUsd == null) {
      // Auto fallback calculation when marking win/loss without explicit exitPrice
      if (updated.status === "win") {
        if (updated.entryPrice && updated.takeProfit) {
          updated.pnlUsd = calculateCfdPnlUsd(
            updated.symbol,
            updated.entryPrice,
            updated.takeProfit,
            updated.lotSize || 0.1,
            updated.signal === "sell" ? "sell" : "buy",
          );
        } else {
          updated.pnlUsd = (updated.riskUsd || 100) * (updated.rrRatio || 2);
        }
      } else if (updated.status === "loss") {
        if (updated.entryPrice && updated.stopLoss) {
          updated.pnlUsd = calculateCfdPnlUsd(
            updated.symbol,
            updated.entryPrice,
            updated.stopLoss,
            updated.lotSize || 0.1,
            updated.signal === "sell" ? "sell" : "buy",
          );
        } else {
          updated.pnlUsd = -(updated.riskUsd || 100);
        }
      } else if (updated.status === "breakeven") {
        updated.pnlUsd = 0;
      }
    }
  }

  records[index] = updated;
  saveAllBacktestRecords(records);
  return updated;
}

/**
 * Delete a backtest record by ID.
 */
export function deleteBacktestRecord(id: string): boolean {
  const records = getBacktestRecords();
  const filtered = records.filter((r) => r.id !== id);
  if (filtered.length === records.length) return false;
  saveAllBacktestRecords(filtered);
  return true;
}

/**
 * Clear all backtest history.
 */
export function clearAllBacktestRecords() {
  saveAllBacktestRecords([]);
}

/**
 * Calculate comprehensive statistics across records.
 */
export function calculateBacktestStats(records: BacktestRecord[]): BacktestStats {
  const settings = getBacktestSettings();
  const totalTrades = records.length;
  let wins = 0;
  let losses = 0;
  let breakevens = 0;
  let pending = 0;
  let canceled = 0;

  let buyWins = 0;
  let buyClosed = 0;
  let sellWins = 0;
  let sellClosed = 0;

  let totalRR = 0;
  let rrCount = 0;
  let totalPips = 0;
  let totalPnlUsd = 0;

  const confMap: Record<"high" | "medium" | "low", ConfidenceGroupStats> = {
    high: { total: 0, wins: 0, losses: 0, be: 0, winRate: 0 },
    medium: { total: 0, wins: 0, losses: 0, be: 0, winRate: 0 },
    low: { total: 0, wins: 0, losses: 0, be: 0, winRate: 0 },
  };

  // Calibration accumulators (Phase 3)
  const bandMap = new Map<
    string,
    { total: number; wins: number; losses: number }
  >(SCORE_BANDS.map((b) => [b.band, { total: 0, wins: 0, losses: 0 }]));
  const factorMap: Record<string, FactorAttribution> = {};
  const famMap: Record<string, FactorAttribution> = {};

  let totalWinUsd = 0;
  let totalLossUsd = 0;
  let winCountUsd = 0;
  let lossCountUsd = 0;
  let largestWinUsd = 0;
  let largestLossUsd = 0;

  let filled = 0;

  for (const r of records) {
    if (r.status === "win") wins++;
    else if (r.status === "loss") losses++;
    else if (r.status === "breakeven") breakevens++;
    else if (r.status === "pending") pending++;
    else if (r.status === "filled") filled++;
    else if (r.status === "canceled") canceled++;

    const isClosed = r.status === "win" || r.status === "loss" || r.status === "breakeven";

    if (isClosed) {
      if (r.signal === "buy") {
        buyClosed++;
        if (r.status === "win") buyWins++;
      } else if (r.signal === "sell") {
        sellClosed++;
        if (r.status === "win") sellWins++;
      }
    }

    const confKey = r.confidence || "medium";
    if (confMap[confKey] && isClosed) {
      confMap[confKey].total++;
      if (r.status === "win") confMap[confKey].wins++;
      else if (r.status === "loss") confMap[confKey].losses++;
      else if (r.status === "breakeven") confMap[confKey].be++;
    }

    // Score-band calibration: P(win | directional score band)
    if (isClosed && r.score != null) {
      const dirScore = directionalScore(r);
      const band = SCORE_BANDS.find(
        (b) => dirScore != null && dirScore >= b.min && dirScore <= b.max,
      );
      if (band) {
        const acc = bandMap.get(band.band)!;
        acc.total++;
        if (r.status === "win") acc.wins++;
        else if (r.status === "loss") acc.losses++;
      }
    }

    // Factor attribution: a directional factor "predicted" the call direction.
    // correct = the factor's prediction matched what actually happened:
    //   factor agreed with call → correct iff the trade won;
    //   factor opposed the call → correct iff the trade lost.
    if ((r.status === "win" || r.status === "loss") && r.factors && r.factors.length > 0) {
      const won = r.status === "win";
      const callBull = r.signal === "buy";
      for (const f of r.factors) {
        if (f.side === "neutral") continue;
        const agreed = f.side === "bull" === callBull;
        const correct = agreed === won;
        const fAcc = (factorMap[f.id] ??= { attempts: 0, correct: 0, winRate: 0 });
        fAcc.attempts++;
        if (correct) fAcc.correct++;
        const famAcc = (famMap[f.family] ??= { attempts: 0, correct: 0, winRate: 0 });
        famAcc.attempts++;
        if (correct) famAcc.correct++;
      }
    }

    if (r.rrRatio != null && isClosed) {
      totalRR += r.rrRatio;
      rrCount++;
    }

    if (r.pnlPips != null && isClosed) {
      totalPips += r.pnlPips;
    }

    if (isClosed) {
      let pnl = r.pnlUsd;
      if (pnl == null) {
        if (r.status === "win") {
          if (r.entryPrice && r.takeProfit) {
            pnl = calculateCfdPnlUsd(r.symbol, r.entryPrice, r.takeProfit, r.lotSize || 0.1, r.signal === "sell" ? "sell" : "buy");
          } else {
            pnl = (r.riskUsd || 100) * (r.rrRatio || 2);
          }
        } else if (r.status === "loss") {
          if (r.entryPrice && r.stopLoss) {
            pnl = calculateCfdPnlUsd(r.symbol, r.entryPrice, r.stopLoss, r.lotSize || 0.1, r.signal === "sell" ? "sell" : "buy");
          } else {
            pnl = -(r.riskUsd || 100);
          }
        } else {
          pnl = 0;
        }
      }

      if (pnl != null) {
        totalPnlUsd += pnl;
        if (pnl > 0) {
          totalWinUsd += pnl;
          winCountUsd++;
          if (pnl > largestWinUsd) largestWinUsd = pnl;
        } else if (pnl < 0) {
          const absPnl = Math.abs(pnl);
          totalLossUsd += absPnl;
          lossCountUsd++;
          if (absPnl > largestLossUsd) largestLossUsd = absPnl;
        }
      }
    }
  }

  const closedTrades = wins + losses + breakevens;
  const deciderCount = wins + losses;
  const winRate = deciderCount > 0 ? Math.round((wins / deciderCount) * 100) : 0;

  const buyWinRate = buyClosed > 0 ? Math.round((buyWins / buyClosed) * 100) : 0;
  const sellWinRate = sellClosed > 0 ? Math.round((sellWins / sellClosed) * 100) : 0;

  for (const key of ["high", "medium", "low"] as const) {
    const group = confMap[key];
    const groupDeciders = group.wins + group.losses;
    group.winRate = groupDeciders > 0 ? Math.round((group.wins / groupDeciders) * 100) : 0;
  }

  const initialBalance = settings.initialBalance || 10000;

  // Finalize calibration stats
  const scoreBands: ScoreBandStats[] = SCORE_BANDS.map((b) => {
    const acc = bandMap.get(b.band)!;
    const deciders = acc.wins + acc.losses;
    return {
      ...b,
      ...acc,
      winRate: deciders > 0 ? Math.round((acc.wins / deciders) * 100) : 0,
    };
  });
  for (const m of [factorMap, famMap]) {
    for (const k of Object.keys(m)) {
      m[k].winRate =
        m[k].attempts > 0 ? Math.round((m[k].correct / m[k].attempts) * 100) : 0;
    }
  }

  const roundedPnlUsd = Math.round(totalPnlUsd * 100) / 100;
  const currentBalance = Math.round((initialBalance + roundedPnlUsd) * 100) / 100;
  const growthPct = Math.round((roundedPnlUsd / initialBalance) * 10000) / 100;

  const roundedWinUsd = Math.round(totalWinUsd * 100) / 100;
  const roundedLossUsd = Math.round(totalLossUsd * 100) / 100;
  const avgWinUsd = winCountUsd > 0 ? Math.round((totalWinUsd / winCountUsd) * 100) / 100 : 0;
  const avgLossUsd = lossCountUsd > 0 ? Math.round((totalLossUsd / lossCountUsd) * 100) / 100 : 0;
  const profitFactor = roundedLossUsd > 0 ? Math.round((roundedWinUsd / roundedLossUsd) * 100) / 100 : (roundedWinUsd > 0 ? 99.99 : 0);

  let earliestMs: number | null = null;
  for (const r of records) {
    const timeStr = r.createdAt;
    if (timeStr) {
      const ms = new Date(timeStr).getTime();
      if (!isNaN(ms) && (earliestMs === null || ms < earliestMs)) {
        earliestMs = ms;
      }
    }
  }

  let accountAgeDays = 0;
  let firstTradeDate: string | null = null;
  if (earliestMs !== null) {
    const firstD = new Date(earliestMs);
    const dd = String(firstD.getDate()).padStart(2, "0");
    const mm = String(firstD.getMonth() + 1).padStart(2, "0");
    const yyyy = firstD.getFullYear();
    firstTradeDate = `${dd}/${mm}/${yyyy}`;
    const startMidnight = new Date(firstD.getFullYear(), firstD.getMonth(), firstD.getDate()).getTime();
    const today = new Date();
    const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    const calendarDays = Math.max(0, Math.round((todayMidnight - startMidnight) / 86400000));
    accountAgeDays = calendarDays === 0 ? 1 : calendarDays;
  }

  return {
    totalTrades,
    wins,
    losses,
    breakevens,
    pending,
    filled,
    canceled,
    closedTrades,
    winRate,
    buyWinRate,
    sellWinRate,
    avgRR: rrCount > 0 ? Math.round((totalRR / rrCount) * 100) / 100 : 0,
    totalPips: Math.round(totalPips * 10) / 10,
    portfolio: {
      initialBalance,
      currentBalance,
      totalPnlUsd: roundedPnlUsd,
      growthPct,
    },
    accountAgeDays,
    firstTradeDate,
    profitTracking: {
      totalWinUsd: roundedWinUsd,
      totalLossUsd: roundedLossUsd,
      avgWinUsd,
      avgLossUsd,
      profitFactor,
      largestWinUsd: Math.round(largestWinUsd * 100) / 100,
      largestLossUsd: Math.round(largestLossUsd * 100) / 100,
    },
    confidenceAccuracy: confMap,
    scoreBands,
    factorAccuracy: factorMap,
    familyAccuracy: famMap,
  };
}
