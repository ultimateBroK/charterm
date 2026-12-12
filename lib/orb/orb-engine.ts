import type { OhlcBar } from "@/lib/forex/analyze";
import { TIMEFRAME_MS } from "@/lib/forex/candle-aggregator";
import { callRustJsonFree, getChartermCore, packBarsToFloat64 } from "@/lib/forex/native-core";

export const ORB_SYMBOLS = ["XAUUSD", "NAS100", "US500", "US30"] as const;
export type OrbSymbol = (typeof ORB_SYMBOLS)[number];

export type OrbSymbolConfig = {
  symbol: OrbSymbol;
  timeframe: "m5" | "m15";
  labelVi: string;
  labelEn: string;
  spread: number;
  slippage: number;
  minRisk: number;
  lotMultiplier: number;
  decimals: number;
  cmeProxy: string;
};

export const ORB_SYMBOL_CONFIG: Record<OrbSymbol, OrbSymbolConfig> = {
  XAUUSD: {
    symbol: "XAUUSD",
    timeframe: "m5",
    labelVi: "Vàng (XAUUSD)",
    labelEn: "Gold (XAUUSD)",
    spread: 0.2,
    slippage: 0.05,
    minRisk: 0.8,
    lotMultiplier: 100,
    decimals: 2,
    cmeProxy: "GC=F",
  },
  NAS100: {
    symbol: "NAS100",
    timeframe: "m5",
    labelVi: "Nasdaq 100",
    labelEn: "Nasdaq 100",
    spread: 1.0,
    slippage: 0.4,
    minRisk: 6.0,
    lotMultiplier: 1,
    decimals: 2,
    cmeProxy: "NQ=F",
  },
  US500: {
    symbol: "US500",
    timeframe: "m5",
    labelVi: "S&P 500",
    labelEn: "S&P 500",
    spread: 0.5,
    slippage: 0.15,
    minRisk: 1.5,
    lotMultiplier: 1,
    decimals: 2,
    cmeProxy: "ES=F",
  },
  US30: {
    symbol: "US30",
    timeframe: "m15",
    labelVi: "Dow Jones 30",
    labelEn: "Dow Jones 30",
    spread: 1.5,
    slippage: 0.5,
    minRisk: 10.0,
    lotMultiplier: 1,
    decimals: 2,
    cmeProxy: "YM=F",
  },
};

export type OrbSignalStatus =
  | "PENDING"
  | "ACTIVE"
  | "TP_HIT"
  | "SL_HIT"
  | "EXPIRED"
  | "INVALIDATED"
  | "CANCELLED";

export type OrbSessionPhase =
  | "before_open"
  | "forming_or"
  | "scanning_fvg"
  | "after_window";

export type OrbSignalRecord = {
  id: string;
  symbol: OrbSymbol;
  timeframe: "m5" | "m15";
  sessionDate: string; // NY YYYY-MM-DD
  orHigh: number;
  orLow: number;
  fvgTop: number;
  fvgBottom: number;
  confirmedBarTime: number; // Close-anchored bar timestamp ms (openTime of FVG bar 3)
  stance: "buy" | "sell";
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  rrRatio: number;
  riskPercent: number;
  riskUsd: number;
  lotSize: number;
  accountBalance: number;
  status: OrbSignalStatus;
  barsElapsed: number;
  maxPendingBars: number;
  entryFilledAt: number | null;
  entryFilledPrice: number | null;
  currentPrice: number | null;
  exitAt: number | null;
  exitPrice: number | null;
  realizedRr: number | null;
  pnlUsd: number | null;
  invalidationReason: string | null;
  createdAt: string;
  updatedAt: string;
};

export type OrbGateCheck = {
  step: number;
  id: string;
  titleVi: string;
  titleEn: string;
  passed: boolean;
  statusLabelVi: string;
  statusLabelEn: string;
  detailVi: string;
  detailEn: string;
};

export type OrbLiveState = {
  symbol: OrbSymbol;
  timeframe: "m5" | "m15";
  nyDate: string;
  nyMinutes: number;
  nyTimeFormatted: string;
  vnTimeFormatted: string;
  phase: OrbSessionPhase;
  phaseLabelVi: string;
  phaseLabelEn: string;
  isDstEdt: boolean;
  orHigh: number | null;
  orLow: number | null;
  orMid: number | null;
  orRange: number | null;
  orBarCount: number;
  latestPrice: number;
  atr14: number;
  todayCandidateSignal: OrbSignalRecord | null;
  gates: OrbGateCheck[];
};

export type OrbSymbolSummary = {
  symbol: OrbSymbol;
  timeframe: "m5" | "m15";
  tradesCount: number;
  openCount: number;
  pendingCount: number;
  wins: number;
  losses: number;
  winRatePct: number;
  profitFactor: number;
  totalPnlR: number;
  totalPnlUsd: number;
  maxDrawdownPct: number;
};

export type OrbEquityPoint = {
  timestamp: number;
  balance: number;
  drawdownPct: number;
  pnlR: number;
  symbol: OrbSymbol;
};

export type OrbPortfolioStats = {
  initialBalance: number;
  finalBalance: number;
  netPnlUsd: number;
  returnPct: number;
  totalTrades: number;
  openCount: number;
  pendingCount: number;
  wins: number;
  losses: number;
  voidCount: number;
  winRatePct: number;
  profitFactor: number;
  expectancyR: number;
  totalPnlR: number;
  maxDrawdownPct: number;
  maxDrawdownUsd: number;
  equityCurve: OrbEquityPoint[];
  bySymbol: OrbSymbolSummary[];
};

export function normalizeOrbSymbol(raw?: string | null): OrbSymbol {
  const clean = (raw ?? "").trim().toUpperCase();
  if (clean === "NAS100" || clean === "US100" || clean === "NDX") return "NAS100";
  if (clean === "US500" || clean === "SPX500" || clean === "SP500") return "US500";
  if (clean === "US30" || clean === "DJ30") return "US30";
  return "XAUUSD";
}

export function isTerminalOrbStatus(status: OrbSignalStatus): boolean {
  return status !== "PENDING" && status !== "ACTIVE";
}

export function isOpenOrbStatus(status: OrbSignalStatus): boolean {
  return status === "PENDING" || status === "ACTIVE";
}

/**
 * Exact US Eastern DST check (2nd Sunday of March 07:00 UTC -> 1st Sunday of November 06:00 UTC).
 */
export function isUsEasternDst(tsMs: number): boolean {
  const d = new Date(tsMs);
  const year = d.getUTCFullYear();
  const marchFirst = new Date(Date.UTC(year, 2, 1));
  const marchSecondSunday = 1 + ((7 - marchFirst.getUTCDay()) % 7) + 7;
  const dstStart = Date.UTC(year, 2, marchSecondSunday, 7, 0, 0);

  const novFirst = new Date(Date.UTC(year, 10, 1));
  const novFirstSunday = 1 + ((7 - novFirst.getUTCDay()) % 7);
  const dstEnd = Date.UTC(year, 10, novFirstSunday, 6, 0, 0);

  return tsMs >= dstStart && tsMs < dstEnd;
}

export function getNyCalendarParts(tsMs: number): {
  nyDate: string;
  minutesSinceMidnight: number;
  hhmm: string;
  isEdt: boolean;
} {
  const isEdt = isUsEasternDst(tsMs);
  const offsetMs = (isEdt ? -4 : -5) * 3_600_000;
  const ny = new Date(tsMs + offsetMs);
  const yyyy = ny.getUTCFullYear();
  const mm = String(ny.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(ny.getUTCDate()).padStart(2, "0");
  const hh = ny.getUTCHours();
  const min = ny.getUTCMinutes();
  return {
    nyDate: `${yyyy}-${mm}-${dd}`,
    minutesSinceMidnight: hh * 60 + min,
    hhmm: `${String(hh).padStart(2, "0")}:${String(min).padStart(2, "0")}`,
    isEdt,
  };
}

export function formatVnClock(tsMs: number): string {
  const vn = new Date(tsMs + 7 * 3_600_000);
  return `${String(vn.getUTCHours()).padStart(2, "0")}:${String(vn.getUTCMinutes()).padStart(2, "0")}`;
}

export function computeOrbAtrSeries(bars: OhlcBar[], period = 14): number[] {
  const out = new Array<number>(bars.length).fill(0);
  if (!bars.length) return out;
  let atr = bars[0]!.high - bars[0]!.low;
  out[0] = atr;
  for (let i = 1; i < bars.length; i++) {
    const b = bars[i]!;
    const pc = bars[i - 1]!.close;
    const tr = Math.max(b.high - b.low, Math.abs(b.high - pc), Math.abs(b.low - pc));
    atr = i < period ? (atr * i + tr) / (i + 1) : (atr * (period - 1) + tr) / period;
    out[i] = atr;
  }
  return out;
}

function buildOrbSignalId(symbol: OrbSymbol, tf: string, confirmedBarTime: number, stance: "buy" | "sell"): string {
  return `orb_${symbol}_${tf}_${confirmedBarTime}_${stance}`;
}

export function calculateOrbLotSize(
  symbol: OrbSymbol,
  entryPrice: number,
  stopLoss: number,
  accountBalance = 10_000,
  riskPercent = 0.5,
): { lotSize: number; riskUsd: number; riskDist: number } {
  const cfg = ORB_SYMBOL_CONFIG[symbol];
  const riskDist = Math.abs(entryPrice - stopLoss);
  const riskUsd = Number(((accountBalance * riskPercent) / 100).toFixed(2));
  if (!(riskDist > 0) || !(riskUsd > 0)) {
    return { lotSize: 0.01, riskUsd, riskDist: 0 };
  }
  const rawLots = riskUsd / (riskDist * cfg.lotMultiplier);
  const lotSize = Math.max(0.01, Number(rawLots.toFixed(2)));
  return { lotSize, riskUsd, riskDist };
}

/**
 * Advances a single ORB+FVG Limit signal strictly causally across closed bars after `confirmedBarTime`.
 */
export function advanceOrbSignal(
  signal: OrbSignalRecord,
  bars: OhlcBar[],
  livePrice?: number | null,
): OrbSignalRecord {
  if (isTerminalOrbStatus(signal.status)) {
    return signal;
  }

  const cfg = ORB_SYMBOL_CONFIG[signal.symbol];
  const spread = cfg.spread;
  const slippage = cfg.slippage;
  const next: OrbSignalRecord = {
    ...signal,
    currentPrice: livePrice && livePrice > 0 ? livePrice : signal.currentPrice,
  };

  let status = next.status;
  let barsElapsed = 0;
  let entryFilledAt = next.entryFilledAt;
  let entryFilledPrice = next.entryFilledPrice;

  for (const b of bars) {
    if (b.timestamp <= next.confirmedBarTime) continue;
    next.currentPrice = b.close;

    if (status === "PENDING") {
      barsElapsed++;
      if (next.stance === "buy") {
        if (b.low <= next.stopLoss) {
          return {
            ...next,
            status: "INVALIDATED",
            barsElapsed,
            exitAt: b.timestamp,
            exitPrice: b.low,
            realizedRr: 0,
            pnlUsd: 0,
            invalidationReason: "Giá chạm SL trước khi khớp Limit",
            updatedAt: new Date(b.timestamp).toISOString(),
          };
        }
        if (b.high >= next.takeProfit && b.low > next.entryPrice) {
          return {
            ...next,
            status: "INVALIDATED",
            barsElapsed,
            exitAt: b.timestamp,
            exitPrice: b.high,
            realizedRr: 0,
            pnlUsd: 0,
            invalidationReason: "Giá chạy tới TP trước khi hồi khớp FVG",
            updatedAt: new Date(b.timestamp).toISOString(),
          };
        }
        if (b.low <= next.entryPrice + spread / 2) {
          const fillPx = Math.min(b.open, next.entryPrice) + spread / 2 + slippage;
          if (fillPx <= next.stopLoss) {
            return {
              ...next,
              status: "INVALIDATED",
              barsElapsed,
              exitAt: b.timestamp,
              exitPrice: fillPx,
              realizedRr: 0,
              pnlUsd: 0,
              invalidationReason: "Giá mở cửa/khớp vượt quá SL",
              updatedAt: new Date(b.timestamp).toISOString(),
            };
          }
          status = "ACTIVE";
          entryFilledAt = b.timestamp;
          entryFilledPrice = Number(fillPx.toFixed(cfg.decimals));
          // Conservative: check SL on fill bar, never optimistic TP on same fill bar
          if (b.low - spread / 2 <= next.stopLoss) {
            const exitPx = next.stopLoss - slippage;
            const effRisk = fillPx - next.stopLoss;
            const realizedRr = effRisk > 0 ? Number(((exitPx - fillPx) / effRisk).toFixed(2)) : -1;
            const pnlUsd = Number((realizedRr * next.riskUsd).toFixed(2));
            return {
              ...next,
              status: "SL_HIT",
              barsElapsed,
              entryFilledAt,
              entryFilledPrice,
              exitAt: b.timestamp,
              exitPrice: Number(exitPx.toFixed(cfg.decimals)),
              realizedRr,
              pnlUsd,
              updatedAt: new Date(b.timestamp).toISOString(),
            };
          }
          continue;
        }
      } else {
        if (b.high >= next.stopLoss) {
          return {
            ...next,
            status: "INVALIDATED",
            barsElapsed,
            exitAt: b.timestamp,
            exitPrice: b.high,
            realizedRr: 0,
            pnlUsd: 0,
            invalidationReason: "Giá chạm SL trước khi khớp Limit",
            updatedAt: new Date(b.timestamp).toISOString(),
          };
        }
        if (b.low <= next.takeProfit && b.high < next.entryPrice) {
          return {
            ...next,
            status: "INVALIDATED",
            barsElapsed,
            exitAt: b.timestamp,
            exitPrice: b.low,
            realizedRr: 0,
            pnlUsd: 0,
            invalidationReason: "Giá chạy tới TP trước khi hồi khớp FVG",
            updatedAt: new Date(b.timestamp).toISOString(),
          };
        }
        if (b.high >= next.entryPrice - spread / 2) {
          const fillPx = Math.max(b.open, next.entryPrice) - spread / 2 - slippage;
          if (fillPx >= next.stopLoss) {
            return {
              ...next,
              status: "INVALIDATED",
              barsElapsed,
              exitAt: b.timestamp,
              exitPrice: fillPx,
              realizedRr: 0,
              pnlUsd: 0,
              invalidationReason: "Giá mở cửa/khớp vượt quá SL",
              updatedAt: new Date(b.timestamp).toISOString(),
            };
          }
          status = "ACTIVE";
          entryFilledAt = b.timestamp;
          entryFilledPrice = Number(fillPx.toFixed(cfg.decimals));
          if (b.high + spread / 2 >= next.stopLoss) {
            const exitPx = next.stopLoss + slippage;
            const effRisk = next.stopLoss - fillPx;
            const realizedRr = effRisk > 0 ? Number(((fillPx - exitPx) / effRisk).toFixed(2)) : -1;
            const pnlUsd = Number((realizedRr * next.riskUsd).toFixed(2));
            return {
              ...next,
              status: "SL_HIT",
              barsElapsed,
              entryFilledAt,
              entryFilledPrice,
              exitAt: b.timestamp,
              exitPrice: Number(exitPx.toFixed(cfg.decimals)),
              realizedRr,
              pnlUsd,
              updatedAt: new Date(b.timestamp).toISOString(),
            };
          }
          continue;
        }
      }

      if (barsElapsed >= next.maxPendingBars) {
        return {
          ...next,
          status: "EXPIRED",
          barsElapsed,
          exitAt: b.timestamp,
          exitPrice: b.close,
          realizedRr: 0,
          pnlUsd: 0,
          invalidationReason: `Quá ${next.maxPendingBars} nến chưa hồi khớp FVG`,
          updatedAt: new Date(b.timestamp).toISOString(),
        };
      }
      continue;
    }

    if (status === "ACTIVE") {
      const fillPx = entryFilledPrice ?? next.entryPrice;
      const effRisk = next.stance === "buy" ? fillPx - next.stopLoss : next.stopLoss - fillPx;
      if (next.stance === "buy") {
        if (b.low - spread / 2 <= next.stopLoss) {
          const exitPx = next.stopLoss - slippage;
          const realizedRr = effRisk > 0 ? Number(((exitPx - fillPx) / effRisk).toFixed(2)) : -1;
          return {
            ...next,
            status: "SL_HIT",
            barsElapsed,
            entryFilledAt,
            entryFilledPrice,
            exitAt: b.timestamp,
            exitPrice: Number(exitPx.toFixed(cfg.decimals)),
            realizedRr,
            pnlUsd: Number((realizedRr * next.riskUsd).toFixed(2)),
            updatedAt: new Date(b.timestamp).toISOString(),
          };
        }
        if (b.high - spread / 2 >= next.takeProfit) {
          const exitPx = next.takeProfit - slippage;
          const realizedRr = effRisk > 0 ? Number(((exitPx - fillPx) / effRisk).toFixed(2)) : 2;
          return {
            ...next,
            status: "TP_HIT",
            barsElapsed,
            entryFilledAt,
            entryFilledPrice,
            exitAt: b.timestamp,
            exitPrice: Number(exitPx.toFixed(cfg.decimals)),
            realizedRr,
            pnlUsd: Number((realizedRr * next.riskUsd).toFixed(2)),
            updatedAt: new Date(b.timestamp).toISOString(),
          };
        }
      } else {
        if (b.high + spread / 2 >= next.stopLoss) {
          const exitPx = next.stopLoss + slippage;
          const realizedRr = effRisk > 0 ? Number(((fillPx - exitPx) / effRisk).toFixed(2)) : -1;
          return {
            ...next,
            status: "SL_HIT",
            barsElapsed,
            entryFilledAt,
            entryFilledPrice,
            exitAt: b.timestamp,
            exitPrice: Number(exitPx.toFixed(cfg.decimals)),
            realizedRr,
            pnlUsd: Number((realizedRr * next.riskUsd).toFixed(2)),
            updatedAt: new Date(b.timestamp).toISOString(),
          };
        }
        if (b.low + spread / 2 <= next.takeProfit) {
          const exitPx = next.takeProfit + slippage;
          const realizedRr = effRisk > 0 ? Number(((fillPx - exitPx) / effRisk).toFixed(2)) : 2;
          return {
            ...next,
            status: "TP_HIT",
            barsElapsed,
            entryFilledAt,
            entryFilledPrice,
            exitAt: b.timestamp,
            exitPrice: Number(exitPx.toFixed(cfg.decimals)),
            realizedRr,
            pnlUsd: Number((realizedRr * next.riskUsd).toFixed(2)),
            updatedAt: new Date(b.timestamp).toISOString(),
          };
        }
      }
    }
  }

  return {
    ...next,
    status,
    barsElapsed,
    entryFilledAt,
    entryFilledPrice,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Scans closed OHLC bars causally for NY ORB(30m) + FVG signals (1 signal/day/symbol)
 * and advances each signal through its full lifecycle (`PENDING -> ACTIVE -> TP_HIT/SL_HIT/EXPIRED/INVALIDATED`).
 */
export function scanOrbHistoricalSignals(
  bars: OhlcBar[],
  symbolInput: string,
  opts?: {
    accountBalance?: number;
    riskPercent?: number;
    maxPendingBars?: number;
  },
): OrbSignalRecord[] {
  const symbol = normalizeOrbSymbol(symbolInput);
  const cfg = ORB_SYMBOL_CONFIG[symbol];
  const accountBalance = opts?.accountBalance ?? 10_000;
  const riskPercent = opts?.riskPercent ?? 0.5;
  const maxPendingBars = opts?.maxPendingBars ?? 10;

  if (bars.length < 25) return [];

  if (typeof process !== "undefined" && process.env?.CHARTERM_FORCE_TS !== "1") {
    const core = getChartermCore();
    if (core?.symbols.charterm_orb_scan_binary) {
      try {
        const symbolCode =
          symbol === "NAS100" ? 1 : symbol === "US500" ? 2 : symbol === "US30" ? 3 : 0;
        const packed = packBarsToFloat64(bars);
        const res = callRustJsonFree<{ signals: OrbSignalRecord[]; error?: string }>(
          core.ffi,
          core.symbols.charterm_free_string,
          () =>
            core.symbols.charterm_orb_scan_binary(
              core.ffi.ptr(packed),
              BigInt(bars.length),
              symbolCode,
              accountBalance,
              riskPercent,
              BigInt(maxPendingBars),
              Date.now(),
            ),
        );
        return res.signals;
      } catch {
        // Fallback transparently to TypeScript implementation below
      }
    }
  }

  // Infer median bar interval to detect sub-timeframe inputs (e.g. M1 passed to an M5 symbol)
  const deltas: number[] = [];
  for (let k = 1; k < Math.min(bars.length, 25); k++) {
    const d = bars[k]!.timestamp - bars[k - 1]!.timestamp;
    if (d > 0) deltas.push(d);
  }
  deltas.sort((x, y) => x - y);
  const barStepMs = deltas.length > 0 ? deltas[Math.floor(deltas.length / 2)]! : getOrbTimeframeMs(cfg.timeframe);
  const isSubTimeframe = barStepMs > 0 && barStepMs < getOrbTimeframeMs(cfg.timeframe);

  const atr = computeOrbAtrSeries(bars, 14);
  const signals: OrbSignalRecord[] = [];
  let curDay = "";
  let orHigh = -Infinity;
  let orLow = Infinity;
  let triggeredDay = false;
  let blockUntilIdx = -1;

  for (let i = 20; i < bars.length; i++) {
    const b = bars[i]!;
    const ny = getNyCalendarParts(b.timestamp);
    if (ny.nyDate !== curDay) {
      curDay = ny.nyDate;
      orHigh = -Infinity;
      orLow = Infinity;
      triggeredDay = false;
    }

    // 09:30 - 10:00 NY: Opening Range
    if (ny.minutesSinceMidnight >= 570 && ny.minutesSinceMidnight < 600) {
      if (b.high > orHigh) orHigh = b.high;
      if (b.low < orLow) orLow = b.low;
      continue;
    }

    // 10:00 - 12:30 NY: FVG Breakout Window
    if (ny.minutesSinceMidnight < 600 || ny.minutesSinceMidnight >= 750 || triggeredDay || i <= blockUntilIdx) {
      continue;
    }
    if (!(orHigh > orLow && Number.isFinite(orHigh) && Number.isFinite(orLow))) continue;

    const prev2 = bars[i - 2]!;
    const mid1 = bars[i - 1]!;
    const prev2Ny = getNyCalendarParts(prev2.timestamp);
    const mid1Ny = getNyCalendarParts(mid1.timestamp);
    if (prev2Ny.nyDate !== ny.nyDate || mid1Ny.nyDate !== ny.nyDate) continue;
    // On sub-timeframe bars (e.g. M1/M3), require all 3 FVG bars strictly after 10:00 NY OR lock
    if (isSubTimeframe && (prev2Ny.minutesSinceMidnight < 600 || mid1Ny.minutesSinceMidnight < 600)) {
      continue;
    }

    const a = atr[i] || cfg.minRisk;
    const round = (v: number) => Number(v.toFixed(cfg.decimals));

    let candidate: OrbSignalRecord | null = null;

    if (
      mid1.close > mid1.open &&
      prev2.high < b.low &&
      b.low - prev2.high >= cfg.spread &&
      b.close > orHigh &&
      prev2.low <= orHigh * 1.005
    ) {
      const entry = round(b.low);
      const sl = round(Math.min(prev2.low, mid1.low) - Math.max(cfg.spread, a * 0.25));
      const risk = entry - sl;
      if (risk > cfg.minRisk && risk < a * 4.5) {
        const tp = round(entry + 2.0 * risk);
        const sizing = calculateOrbLotSize(symbol, entry, sl, accountBalance, riskPercent);
        candidate = {
          id: buildOrbSignalId(symbol, cfg.timeframe, b.timestamp, "buy"),
          symbol,
          timeframe: cfg.timeframe,
          sessionDate: ny.nyDate,
          orHigh: round(orHigh),
          orLow: round(orLow),
          fvgTop: round(b.low),
          fvgBottom: round(prev2.high),
          confirmedBarTime: b.timestamp,
          stance: "buy",
          entryPrice: entry,
          stopLoss: sl,
          takeProfit: tp,
          rrRatio: 2.0,
          riskPercent,
          riskUsd: sizing.riskUsd,
          lotSize: sizing.lotSize,
          accountBalance,
          status: "PENDING",
          barsElapsed: 0,
          maxPendingBars,
          entryFilledAt: null,
          entryFilledPrice: null,
          currentPrice: b.close,
          exitAt: null,
          exitPrice: null,
          realizedRr: null,
          pnlUsd: null,
          invalidationReason: null,
          createdAt: new Date(b.timestamp).toISOString(),
          updatedAt: new Date(b.timestamp).toISOString(),
        };
      }
    } else if (
      mid1.close < mid1.open &&
      prev2.low > b.high &&
      prev2.low - b.high >= cfg.spread &&
      b.close < orLow &&
      prev2.high >= orLow * 0.995
    ) {
      const entry = round(b.high);
      const sl = round(Math.max(prev2.high, mid1.high) + Math.max(cfg.spread, a * 0.25));
      const risk = sl - entry;
      if (risk > cfg.minRisk && risk < a * 4.5) {
        const tp = round(entry - 2.0 * risk);
        const sizing = calculateOrbLotSize(symbol, entry, sl, accountBalance, riskPercent);
        candidate = {
          id: buildOrbSignalId(symbol, cfg.timeframe, b.timestamp, "sell"),
          symbol,
          timeframe: cfg.timeframe,
          sessionDate: ny.nyDate,
          orHigh: round(orHigh),
          orLow: round(orLow),
          fvgTop: round(prev2.low),
          fvgBottom: round(b.high),
          confirmedBarTime: b.timestamp,
          stance: "sell",
          entryPrice: entry,
          stopLoss: sl,
          takeProfit: tp,
          rrRatio: 2.0,
          riskPercent,
          riskUsd: sizing.riskUsd,
          lotSize: sizing.lotSize,
          accountBalance,
          status: "PENDING",
          barsElapsed: 0,
          maxPendingBars,
          entryFilledAt: null,
          entryFilledPrice: null,
          currentPrice: b.close,
          exitAt: null,
          exitPrice: null,
          realizedRr: null,
          pnlUsd: null,
          invalidationReason: null,
          createdAt: new Date(b.timestamp).toISOString(),
          updatedAt: new Date(b.timestamp).toISOString(),
        };
      }
    }

    if (candidate) {
      const resolved = advanceOrbSignal(candidate, bars);
      signals.push(resolved);
      if (resolved.entryFilledAt || isOpenOrbStatus(resolved.status)) {
        triggeredDay = true;
      }
      if (resolved.exitAt) {
        const exitIdx = bars.findIndex((bar) => bar.timestamp >= resolved.exitAt!);
        if (exitIdx >= 0) blockUntilIdx = exitIdx;
      } else if (isOpenOrbStatus(resolved.status)) {
        blockUntilIdx = bars.length - 1;
      }
    }
  }

  return signals;
}

/**
 * Evaluates live session telemetry & 5 mechanical gates for today's NY ORB(30m) + FVG window.
 */
export function evaluateOrbLiveState(
  bars: OhlcBar[],
  symbolInput: string,
  nowMs = Date.now(),
): OrbLiveState {
  const symbol = normalizeOrbSymbol(symbolInput);
  const cfg = ORB_SYMBOL_CONFIG[symbol];
  const nyNow = getNyCalendarParts(nowMs);
  const vnTimeFormatted = formatVnClock(nowMs);
  const atrSeries = computeOrbAtrSeries(bars, 14);
  const atr14 = atrSeries.at(-1) ?? 0;
  const latestPrice = bars.at(-1)?.close ?? 0;

  let phase: OrbSessionPhase = "before_open";
  if (nyNow.minutesSinceMidnight >= 570 && nyNow.minutesSinceMidnight < 600) {
    phase = "forming_or";
  } else if (nyNow.minutesSinceMidnight >= 600 && nyNow.minutesSinceMidnight < 750) {
    phase = "scanning_fvg";
  } else if (nyNow.minutesSinceMidnight >= 750) {
    phase = "after_window";
  }

  const phaseLabels: Record<OrbSessionPhase, { vi: string; en: string }> = {
    before_open: { vi: "Chờ mở cửa Mỹ (09:30 NY)", en: "Pre-Open (Wait 09:30 NY)" },
    forming_or: { vi: "Đang đo OR 30m (09:30–10:00 NY)", en: "Forming 30m OR (09:30–10:00 NY)" },
    scanning_fvg: { vi: "Đang quét Break + FVG (10:00–12:30 NY)", en: "Scanning Break + FVG (10:00–12:30 NY)" },
    after_window: { vi: "Hết cửa sổ vào lệnh mới", en: "Outside Entry Window" },
  };

  let orHigh = -Infinity;
  let orLow = Infinity;
  let orBarCount = 0;

  // Use bars belonging to current NY date; if weekend/no bars yet, keep null
  for (const b of bars) {
    const bNy = getNyCalendarParts(b.timestamp);
    if (bNy.nyDate !== nyNow.nyDate) continue;
    if (bNy.minutesSinceMidnight >= 570 && bNy.minutesSinceMidnight < 600) {
      if (b.high > orHigh) orHigh = b.high;
      if (b.low < orLow) orLow = b.low;
      orBarCount++;
    }
  }

  const hasOr = orBarCount > 0 && orHigh > orLow && Number.isFinite(orHigh) && Number.isFinite(orLow);
  const round = (v: number) => Number(v.toFixed(cfg.decimals));
  const todaySignals = scanOrbHistoricalSignals(bars.slice(-180), symbol).filter(
    (s) => s.sessionDate === nyNow.nyDate,
  );
  const todayCandidateSignal = todaySignals.at(-1) ?? null;

  const isInActiveWindow = phase === "forming_or" || phase === "scanning_fvg";
  const gates: OrbGateCheck[] = [
    {
      step: 1,
      id: "ny_window",
      titleVi: "Cửa sổ giờ New York (09:30–12:30 NY)",
      titleEn: "NY Cash Window (09:30–12:30 NY)",
      passed: isInActiveWindow,
      statusLabelVi: isInActiveWindow ? "Đúng phiên" : "Ngoài giờ",
      statusLabelEn: isInActiveWindow ? "Active" : "Standby",
      detailVi: `Giờ NY hiện tại ${nyNow.hhmm} (${nyNow.isEdt ? "EDT" : "EST"}) · Giờ VN ${vnTimeFormatted}`,
      detailEn: `NY ${nyNow.hhmm} (${nyNow.isEdt ? "EDT" : "EST"}) · VN ${vnTimeFormatted}`,
    },
    {
      step: 2,
      id: "opening_range",
      titleVi: "Biên độ Opening Range 30 phút",
      titleEn: "30m Opening Range Defined",
      passed: hasOr && phase !== "forming_or",
      statusLabelVi: hasOr ? (phase === "forming_or" ? "Đang đo" : "Đã khóa OR") : "Chưa có OR",
      statusLabelEn: hasOr ? (phase === "forming_or" ? "Measuring" : "Locked") : "Pending",
      detailVi: hasOr
        ? `ORH ${round(orHigh)} · ORL ${round(orLow)} · Biên ${round(orHigh - orLow)}`
        : "Chờ đóng nến khung 09:30–10:00 NY",
      detailEn: hasOr
        ? `ORH ${round(orHigh)} · ORL ${round(orLow)} · Range ${round(orHigh - orLow)}`
        : "Awaiting 09:30–10:00 NY candles",
    },
    {
      step: 3,
      id: "break_fvg",
      titleVi: "Nến đóng phá OR + FVG 3 nến",
      titleEn: "OR Breakout + 3-Candle FVG",
      passed: Boolean(todayCandidateSignal),
      statusLabelVi: todayCandidateSignal
        ? todayCandidateSignal.stance === "buy"
          ? "Phá lên + FVG"
          : "Phá xuống + FVG"
        : "Đang chờ",
      statusLabelEn: todayCandidateSignal
        ? todayCandidateSignal.stance === "buy"
          ? "Bull FVG"
          : "Bear FVG"
        : "Waiting",
      detailVi: todayCandidateSignal
        ? `FVG [${todayCandidateSignal.fvgBottom} – ${todayCandidateSignal.fvgTop}] · Entry ${todayCandidateSignal.entryPrice}`
        : "Chờ nến đóng vượt biên OR kèm khoảng trống FVG",
      detailEn: todayCandidateSignal
        ? `FVG [${todayCandidateSignal.fvgBottom} – ${todayCandidateSignal.fvgTop}] · Entry ${todayCandidateSignal.entryPrice}`
        : "Waiting for close outside OR with FVG",
    },
    {
      step: 4,
      id: "atr_sl_guard",
      titleVi: "Kiểm tra khoảng SL & ATR(14)",
      titleEn: "ATR(14) & Stop Distance Guard",
      passed: Boolean(todayCandidateSignal),
      statusLabelVi: todayCandidateSignal ? "Đạt chuẩn" : `ATR ${round(atr14)}`,
      statusLabelEn: todayCandidateSignal ? "Passed" : `ATR ${round(atr14)}`,
      detailVi: todayCandidateSignal
        ? `SL ${todayCandidateSignal.stopLoss} (khoảng ${round(Math.abs(todayCandidateSignal.entryPrice - todayCandidateSignal.stopLoss))})`
        : `Yêu cầu SL > ${cfg.minRisk} và < 4,5x ATR (${round(atr14 * 4.5)})`,
      detailEn: todayCandidateSignal
        ? `SL ${todayCandidateSignal.stopLoss} (dist ${round(Math.abs(todayCandidateSignal.entryPrice - todayCandidateSignal.stopLoss))})`
        : `Requires SL > ${cfg.minRisk} and < 4.5x ATR (${round(atr14 * 4.5)})`,
    },
    {
      step: 5,
      id: "risk_cap",
      titleVi: "Kỷ luật 1 lệnh/ngày · Risk 0,5% ($50) · TP 2,0R",
      titleEn: "1 Trade/Day · 0.5% Risk ($50) · 2.0R TP",
      passed: true,
      statusLabelVi: "Khóa 0,5%",
      statusLabelEn: "0.5% Lock",
      detailVi: todayCandidateSignal
        ? `Lot ${todayCandidateSignal.lotSize} · SL -$${todayCandidateSignal.riskUsd} · TP +$${(todayCandidateSignal.riskUsd * 2).toFixed(2)}`
        : `Vốn $10.000 · Tối đa $50/lệnh/mã · Hết hạn sau 10 nến`,
      detailEn: todayCandidateSignal
        ? `Lot ${todayCandidateSignal.lotSize} · SL -$${todayCandidateSignal.riskUsd} · TP +$${(todayCandidateSignal.riskUsd * 2).toFixed(2)}`
        : `$10,000 base · Max $50/trade/symbol · 10-bar expiry`,
    },
  ];

  return {
    symbol,
    timeframe: cfg.timeframe,
    nyDate: nyNow.nyDate,
    nyMinutes: nyNow.minutesSinceMidnight,
    nyTimeFormatted: nyNow.hhmm,
    vnTimeFormatted,
    phase,
    phaseLabelVi: phaseLabels[phase].vi,
    phaseLabelEn: phaseLabels[phase].en,
    isDstEdt: nyNow.isEdt,
    orHigh: hasOr ? round(orHigh) : null,
    orLow: hasOr ? round(orLow) : null,
    orMid: hasOr ? round((orHigh + orLow) / 2) : null,
    orRange: hasOr ? round(orHigh - orLow) : null,
    orBarCount,
    latestPrice: round(latestPrice),
    atr14: round(atr14),
    todayCandidateSignal,
    gates,
  };
}

export function computeOrbPortfolioStats(
  signals: OrbSignalRecord[],
  initialBalance = 10_000,
): OrbPortfolioStats {
  const ordered = [...signals].sort((a, b) => (a.exitAt ?? a.confirmedBarTime) - (b.exitAt ?? b.confirmedBarTime));
  let bal = initialBalance;
  let peak = initialBalance;
  let maxDdUsd = 0;
  let maxDdPct = 0;
  let wins = 0;
  let losses = 0;
  let voidCount = 0;
  let openCount = 0;
  let pendingCount = 0;
  let grossWinR = 0;
  let grossLossR = 0;
  let totalR = 0;

  const equityCurve: OrbEquityPoint[] = [];

  for (const s of ordered) {
    if (s.status === "PENDING") {
      pendingCount++;
      continue;
    }
    if (s.status === "ACTIVE") {
      openCount++;
      continue;
    }
    if (s.status === "TP_HIT" || s.status === "SL_HIT") {
      const r = s.realizedRr ?? (s.status === "TP_HIT" ? 2.0 : -1.0);
      const riskUsd = bal * (s.riskPercent / 100);
      bal += r * riskUsd;
      if (bal > peak) peak = bal;
      const ddUsd = peak - bal;
      const ddPct = peak > 0 ? (ddUsd / peak) * 100 : 0;
      if (ddUsd > maxDdUsd) maxDdUsd = ddUsd;
      if (ddPct > maxDdPct) maxDdPct = ddPct;
      totalR += r;
      if (r > 0) {
        wins++;
        grossWinR += r;
      } else {
        losses++;
        grossLossR += Math.abs(r);
      }
      equityCurve.push({
        timestamp: s.exitAt ?? s.confirmedBarTime,
        balance: Number(bal.toFixed(2)),
        drawdownPct: Number(ddPct.toFixed(2)),
        pnlR: Number(r.toFixed(2)),
        symbol: s.symbol,
      });
    } else {
      voidCount++;
    }
  }

  const closedTrades = wins + losses;
  const bySymbol: OrbSymbolSummary[] = ORB_SYMBOLS.map((sym) => {
    const cfg = ORB_SYMBOL_CONFIG[sym];
    const sub = ordered.filter((s) => s.symbol === sym);
    let sBal = initialBalance;
    let sPeak = initialBalance;
    let sDdPct = 0;
    let sWins = 0;
    let sLosses = 0;
    let sOpen = 0;
    let sPend = 0;
    let sGw = 0;
    let sGl = 0;
    let sR = 0;
    let sUsd = 0;
    for (const s of sub) {
      if (s.status === "PENDING") { sPend++; continue; }
      if (s.status === "ACTIVE") { sOpen++; continue; }
      if (s.status === "TP_HIT" || s.status === "SL_HIT") {
        const r = s.realizedRr ?? (s.status === "TP_HIT" ? 2.0 : -1.0);
        const pnl = r * (sBal * (s.riskPercent / 100));
        sBal += pnl;
        sUsd += pnl;
        if (sBal > sPeak) sPeak = sBal;
        const dd = sPeak > 0 ? ((sPeak - sBal) / sPeak) * 100 : 0;
        if (dd > sDdPct) sDdPct = dd;
        sR += r;
        if (r > 0) { sWins++; sGw += r; } else { sLosses++; sGl += Math.abs(r); }
      }
    }
    const n = sWins + sLosses;
    return {
      symbol: sym,
      timeframe: cfg.timeframe,
      tradesCount: n,
      openCount: sOpen,
      pendingCount: sPend,
      wins: sWins,
      losses: sLosses,
      winRatePct: n > 0 ? Number(((sWins / n) * 100).toFixed(1)) : 0,
      profitFactor: sGl > 0 ? Number((sGw / sGl).toFixed(2)) : sWins > 0 ? 99 : 0,
      totalPnlR: Number(sR.toFixed(2)),
      totalPnlUsd: Number(sUsd.toFixed(2)),
      maxDrawdownPct: Number(sDdPct.toFixed(2)),
    };
  });

  return {
    initialBalance,
    finalBalance: Number(bal.toFixed(2)),
    netPnlUsd: Number((bal - initialBalance).toFixed(2)),
    returnPct: Number((((bal - initialBalance) / initialBalance) * 100).toFixed(2)),
    totalTrades: closedTrades,
    openCount,
    pendingCount,
    wins,
    losses,
    voidCount,
    winRatePct: closedTrades > 0 ? Number(((wins / closedTrades) * 100).toFixed(1)) : 0,
    profitFactor: grossLossR > 0 ? Number((grossWinR / grossLossR).toFixed(2)) : wins > 0 ? 99 : 0,
    expectancyR: closedTrades > 0 ? Number((totalR / closedTrades).toFixed(3)) : 0,
    totalPnlR: Number(totalR.toFixed(2)),
    maxDrawdownPct: Number(maxDdPct.toFixed(2)),
    maxDrawdownUsd: Number(maxDdUsd.toFixed(2)),
    equityCurve,
    bySymbol,
  };
}

export function getOrbTimeframeMs(tf: "m5" | "m15"): number {
  return TIMEFRAME_MS[tf] ?? (tf === "m15" ? 900_000 : 300_000);
}
