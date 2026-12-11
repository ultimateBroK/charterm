import type { OhlcBar } from "@/lib/forex/analyze";
import type {
  TradingBox,
  TradingCandle,
  TradingLevel,
  TradingMarker,
  TradingSegment,
} from "@/lib/charts/types";
import { toUnixSeconds } from "@/lib/forex/candle";
import {
  computeOrbAtrSeries,
  formatVnClock,
  getNyCalendarParts,
  ORB_SYMBOL_CONFIG,
  scanOrbHistoricalSignals,
  type OrbSessionPhase,
  type OrbSignalRecord,
  type OrbSymbol,
} from "@/lib/orb/orb-engine";

export type OrbChartSignalSummary = {
  id: string;
  sessionDate: string;
  stance: "buy" | "sell";
  status: OrbSignalRecord["status"];
  confirmedBarTime: number; // ms
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  fvgTop: number;
  fvgBottom: number;
  orHigh: number;
  orLow: number;
  barsElapsed: number;
  maxPendingBars: number;
  exitAt: number | null;
  exitPrice: number | null;
  realizedRr: number | null;
};

export type OrbIndicatorStats = {
  symbol: string;
  timeframe: string;
  decimals: number;
  unsupportedTimeframe: boolean;
  recommendedTimeframe: "m5" | "m15";
  sessionsScanned: number;
  signalsTotal: number;
  closedTrades: number;
  wins: number;
  losses: number;
  pendingCount: number;
  activeCount: number;
  voidCount: number;
  winRatePct: number;
  profitFactor: number;
  totalPnlR: number;
  expectancyR: number;
  maxDrawdownR: number;
  phase: OrbSessionPhase;
  phaseLabelVi: string;
  phaseLabelEn: string;
  nyDate: string;
  nyTimeFormatted: string;
  vnTimeFormatted: string;
  orHigh: number | null;
  orLow: number | null;
  orRange: number | null;
  atr14: number;
  latestSignal: OrbChartSignalSummary | null;
  recentSignals: OrbChartSignalSummary[];
};

export type OrbChartIndicatorResult = {
  boxes: TradingBox[];
  levels: TradingLevel[];
  segments: TradingSegment[];
  markers: TradingMarker[];
  stats: OrbIndicatorStats;
};

const SUPPORTED_TIMEFRAMES = new Set(["m1", "m3", "m5", "m15", "m30", "1m", "3m", "5m", "15m", "30m"]);

export function isOrbSupportedTimeframe(timeframe: string): boolean {
  return SUPPORTED_TIMEFRAMES.has(timeframe.trim().toLowerCase());
}

export function resolveKnownOrbSymbol(raw: string): OrbSymbol | null {
  const clean = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (clean === "XAUUSD" || clean === "GOLD" || clean === "XAUUSDT") return "XAUUSD";
  if (clean === "NAS100" || clean === "US100" || clean === "NDX" || clean === "USTEC") return "NAS100";
  if (clean === "US500" || clean === "SP500" || clean === "SPX500" || clean === "SPX") return "US500";
  if (clean === "US30" || clean === "DJ30" || clean === "WS30") return "US30";
  return null;
}

type SessionOrBox = {
  nyDate: string;
  orHigh: number;
  orLow: number;
  startSec: number;
  endSec: number;
  barCount: number;
};

const PHASE_LABELS: Record<OrbSessionPhase, { vi: string; en: string }> = {
  before_open: { vi: "Chờ mở Mỹ (09:30 NY)", en: "Pre-Open (09:30 NY)" },
  forming_or: { vi: "Đang đo OR 30m", en: "Forming 30m OR" },
  scanning_fvg: { vi: "Quét Break + FVG", en: "Scanning FVG" },
  after_window: { vi: "Ngoài cửa sổ vào", en: "Outside Window" },
};

function computePhase(minutesSinceMidnight: number): OrbSessionPhase {
  if (minutesSinceMidnight >= 570 && minutesSinceMidnight < 600) return "forming_or";
  if (minutesSinceMidnight >= 600 && minutesSinceMidnight < 750) return "scanning_fvg";
  if (minutesSinceMidnight >= 750) return "after_window";
  return "before_open";
}

/**
 * Adaptive causal NY 30m OR + FVG scanner for non-preset chart symbols
 * (e.g. EURUSD, GBPUSD, USDJPY, BTCUSD) using ATR-scaled minimum risk.
 */
function scanGenericOrbSignals(
  bars: OhlcBar[],
  decimals: number,
  maxPendingBars = 10,
): OrbChartSignalSummary[] {
  if (bars.length < 25) return [];
  const atr = computeOrbAtrSeries(bars, 14);
  const out: OrbChartSignalSummary[] = [];
  const round = (v: number) => Number(v.toFixed(decimals));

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

    if (ny.minutesSinceMidnight >= 570 && ny.minutesSinceMidnight < 600) {
      if (b.high > orHigh) orHigh = b.high;
      if (b.low < orLow) orLow = b.low;
      continue;
    }

    if (
      ny.minutesSinceMidnight < 600 ||
      ny.minutesSinceMidnight >= 750 ||
      triggeredDay ||
      i <= blockUntilIdx
    ) {
      continue;
    }
    if (!(orHigh > orLow && Number.isFinite(orHigh) && Number.isFinite(orLow))) continue;

    const prev2 = bars[i - 2]!;
    const mid1 = bars[i - 1]!;
    const a = atr[i] || (b.high - b.low) || 1e-4;
    const minRisk = a * 0.25;

    let candidate: OrbChartSignalSummary | null = null;
    if (
      mid1.close > mid1.open &&
      prev2.high < b.low &&
      b.close > orHigh &&
      prev2.low <= orHigh * 1.005
    ) {
      const entry = round(b.low);
      const sl = round(Math.min(prev2.low, mid1.low) - a * 0.25);
      const risk = entry - sl;
      if (risk > minRisk && risk < a * 4.5) {
        candidate = {
          id: `orb_gen_${b.timestamp}_buy`,
          sessionDate: ny.nyDate,
          stance: "buy",
          status: "PENDING",
          confirmedBarTime: b.timestamp,
          entryPrice: entry,
          stopLoss: sl,
          takeProfit: round(entry + 2.0 * risk),
          fvgTop: round(b.low),
          fvgBottom: round(prev2.high),
          orHigh: round(orHigh),
          orLow: round(orLow),
          barsElapsed: 0,
          maxPendingBars,
          exitAt: null,
          exitPrice: null,
          realizedRr: null,
        };
      }
    } else if (
      mid1.close < mid1.open &&
      prev2.low > b.high &&
      b.close < orLow &&
      prev2.high >= orLow * 0.995
    ) {
      const entry = round(b.high);
      const sl = round(Math.max(prev2.high, mid1.high) + a * 0.25);
      const risk = sl - entry;
      if (risk > minRisk && risk < a * 4.5) {
        candidate = {
          id: `orb_gen_${b.timestamp}_sell`,
          sessionDate: ny.nyDate,
          stance: "sell",
          status: "PENDING",
          confirmedBarTime: b.timestamp,
          entryPrice: entry,
          stopLoss: sl,
          takeProfit: round(entry - 2.0 * risk),
          fvgTop: round(prev2.low),
          fvgBottom: round(b.high),
          orHigh: round(orHigh),
          orLow: round(orLow),
          barsElapsed: 0,
          maxPendingBars,
          exitAt: null,
          exitPrice: null,
          realizedRr: null,
        };
      }
    }

    if (!candidate) continue;

    // Causal forward evaluation on subsequent closed bars
    let status: OrbSignalRecord["status"] = "PENDING";
    let barsElapsed = 0;
    let fillPrice: number | null = null;
    let exitAt: number | null = null;
    let exitPrice: number | null = null;
    let realizedRr: number | null = null;

    for (let j = i + 1; j < bars.length; j++) {
      const nb = bars[j]!;
      if (status === "PENDING") {
        barsElapsed++;
        if (candidate.stance === "buy") {
          if (nb.low <= candidate.entryPrice) {
            fillPrice = nb.open < candidate.entryPrice ? nb.open : candidate.entryPrice;
            if (fillPrice <= candidate.stopLoss) {
              status = "INVALIDATED";
              exitAt = nb.timestamp;
              exitPrice = fillPrice;
              realizedRr = 0;
              break;
            }
            status = "ACTIVE";
            if (nb.low <= candidate.stopLoss) {
              status = "SL_HIT";
              exitAt = nb.timestamp;
              exitPrice = candidate.stopLoss;
              realizedRr = -1;
              break;
            }
            continue;
          }
        } else {
          if (nb.high >= candidate.entryPrice) {
            fillPrice = nb.open > candidate.entryPrice ? nb.open : candidate.entryPrice;
            if (fillPrice >= candidate.stopLoss) {
              status = "INVALIDATED";
              exitAt = nb.timestamp;
              exitPrice = fillPrice;
              realizedRr = 0;
              break;
            }
            status = "ACTIVE";
            if (nb.high >= candidate.stopLoss) {
              status = "SL_HIT";
              exitAt = nb.timestamp;
              exitPrice = candidate.stopLoss;
              realizedRr = -1;
              break;
            }
            continue;
          }
        }
        if (barsElapsed >= maxPendingBars) {
          status = "EXPIRED";
          exitAt = nb.timestamp;
          exitPrice = nb.close;
          realizedRr = 0;
          break;
        }
      } else if (status === "ACTIVE") {
        const fp = fillPrice ?? candidate.entryPrice;
        const effRisk = candidate.stance === "buy" ? fp - candidate.stopLoss : candidate.stopLoss - fp;
        if (candidate.stance === "buy") {
          if (nb.low <= candidate.stopLoss) {
            status = "SL_HIT";
            exitAt = nb.timestamp;
            exitPrice = candidate.stopLoss;
            realizedRr = -1;
            break;
          }
          if (nb.high >= candidate.takeProfit) {
            status = "TP_HIT";
            exitAt = nb.timestamp;
            exitPrice = candidate.takeProfit;
            realizedRr = effRisk > 0 ? Number(((candidate.takeProfit - fp) / effRisk).toFixed(2)) : 2;
            break;
          }
        } else {
          if (nb.high >= candidate.stopLoss) {
            status = "SL_HIT";
            exitAt = nb.timestamp;
            exitPrice = candidate.stopLoss;
            realizedRr = -1;
            break;
          }
          if (nb.low <= candidate.takeProfit) {
            status = "TP_HIT";
            exitAt = nb.timestamp;
            exitPrice = candidate.takeProfit;
            realizedRr = effRisk > 0 ? Number(((fp - candidate.takeProfit) / effRisk).toFixed(2)) : 2;
            break;
          }
        }
      }
    }

    candidate.status = status;
    candidate.barsElapsed = barsElapsed;
    candidate.exitAt = exitAt;
    candidate.exitPrice = exitPrice;
    candidate.realizedRr = realizedRr;
    out.push(candidate);
    triggeredDay = true;
    if (exitAt !== null) {
      const exitIdx = bars.findIndex((x) => x.timestamp >= exitAt!);
      if (exitIdx > i) blockUntilIdx = exitIdx;
    }
  }

  return out;
}

/**
 * Pure client/server-safe builder for the NY ORB(30m) + FVG chart indicator.
 * Produces chart primitives (`boxes`, `levels`, `segments`, `markers`) and causal
 * performance statistics calculated strictly over the supplied `candles` array
 * (making it 100% no-repaint and Bar Replay compatible).
 */
export function buildOrbChartIndicator(opts: {
  candles: TradingCandle[];
  symbol: string;
  timeframe: string;
  decimals: number;
  isDark?: boolean;
}): OrbChartIndicatorResult {
  const { candles, symbol, timeframe, decimals, isDark = true } = opts;
  const knownSym = resolveKnownOrbSymbol(symbol);
  const recommendedTimeframe: "m5" | "m15" =
    knownSym ? ORB_SYMBOL_CONFIG[knownSym].timeframe : "m5";
  const unsupportedTimeframe = !isOrbSupportedTimeframe(timeframe);

  const lastBar = candles.at(-1);
  const nowMs = lastBar ? lastBar.time * 1000 : Date.now();
  const nyNow = getNyCalendarParts(nowMs);
  const vnTimeFormatted = formatVnClock(nowMs);
  const nyTimeFormatted = `${nyNow.hhmm} ${nyNow.isEdt ? "EDT" : "EST"}`;
  const phase = computePhase(nyNow.minutesSinceMidnight);

  const emptyStats: OrbIndicatorStats = {
    symbol: symbol.toUpperCase(),
    timeframe: timeframe.toLowerCase(),
    decimals,
    unsupportedTimeframe,
    recommendedTimeframe,
    sessionsScanned: 0,
    signalsTotal: 0,
    closedTrades: 0,
    wins: 0,
    losses: 0,
    pendingCount: 0,
    activeCount: 0,
    voidCount: 0,
    winRatePct: 0,
    profitFactor: 0,
    totalPnlR: 0,
    expectancyR: 0,
    maxDrawdownR: 0,
    phase,
    phaseLabelVi: PHASE_LABELS[phase].vi,
    phaseLabelEn: PHASE_LABELS[phase].en,
    nyDate: nyNow.nyDate,
    nyTimeFormatted,
    vnTimeFormatted,
    orHigh: null,
    orLow: null,
    orRange: null,
    atr14: 0,
    latestSignal: null,
    recentSignals: [],
  };

  if (unsupportedTimeframe || candles.length < 25) {
    return { boxes: [], levels: [], segments: [], markers: [], stats: emptyStats };
  }

  const ohlcBars: OhlcBar[] = candles.map((c) => ({
    timestamp: c.time * 1000,
    open: c.open,
    high: c.high,
    low: c.low,
    close: c.close,
    volume: c.volume ?? 0,
  }));

  const atrSeries = computeOrbAtrSeries(ohlcBars, 14);
  const atr14 = Number((atrSeries.at(-1) ?? 0).toFixed(decimals));

  // Collect NY 30m Opening Range sessions across the visible dataset
  const sessionMap = new Map<string, SessionOrBox>();
  for (const bar of ohlcBars) {
    const ny = getNyCalendarParts(bar.timestamp);
    const sec = toUnixSeconds(bar.timestamp);
    if (ny.minutesSinceMidnight >= 570 && ny.minutesSinceMidnight < 600) {
      const existing = sessionMap.get(ny.nyDate);
      if (!existing) {
        sessionMap.set(ny.nyDate, {
          nyDate: ny.nyDate,
          orHigh: bar.high,
          orLow: bar.low,
          startSec: sec,
          endSec: sec,
          barCount: 1,
        });
      } else {
        if (bar.high > existing.orHigh) existing.orHigh = bar.high;
        if (bar.low < existing.orLow) existing.orLow = bar.low;
        existing.endSec = sec;
        existing.barCount += 1;
      }
    } else if (ny.minutesSinceMidnight >= 600 && ny.minutesSinceMidnight <= 750) {
      const existing = sessionMap.get(ny.nyDate);
      if (existing) {
        existing.endSec = sec;
      }
    }
  }

  const sessions = Array.from(sessionMap.values()).filter(
    (s) => s.orHigh > s.orLow && s.barCount > 0,
  );
  const activeSession = sessions.at(-1) ?? null;

  // Scan causal signals using exact preset config when symbol is one of the 4 ORB assets,
  // or adaptive ATR-based scanner on any other symbol.
  const signals: OrbChartSignalSummary[] = knownSym
    ? scanOrbHistoricalSignals(ohlcBars, knownSym).map((s) => ({
        id: s.id,
        sessionDate: s.sessionDate,
        stance: s.stance,
        status: s.status,
        confirmedBarTime: s.confirmedBarTime,
        entryPrice: s.entryPrice,
        stopLoss: s.stopLoss,
        takeProfit: s.takeProfit,
        fvgTop: s.fvgTop,
        fvgBottom: s.fvgBottom,
        orHigh: s.orHigh,
        orLow: s.orLow,
        barsElapsed: s.barsElapsed,
        maxPendingBars: s.maxPendingBars,
        exitAt: s.exitAt,
        exitPrice: s.exitPrice,
        realizedRr: s.realizedRr,
      }))
    : scanGenericOrbSignals(ohlcBars, decimals);

  // Aggregate causal statistics
  let wins = 0;
  let losses = 0;
  let pendingCount = 0;
  let activeCount = 0;
  let voidCount = 0;
  let grossWinR = 0;
  let grossLossR = 0;
  let cumR = 0;
  let peakR = 0;
  let maxDrawdownR = 0;

  for (const s of signals) {
    if (s.status === "TP_HIT") {
      wins++;
      const r = s.realizedRr ?? 2;
      grossWinR += Math.max(0, r);
      cumR += r;
    } else if (s.status === "SL_HIT") {
      losses++;
      const r = s.realizedRr ?? -1;
      grossLossR += Math.abs(Math.min(0, r));
      cumR += r;
    } else if (s.status === "PENDING") {
      pendingCount++;
    } else if (s.status === "ACTIVE") {
      activeCount++;
    } else {
      voidCount++;
    }
    if (cumR > peakR) peakR = cumR;
    const dd = peakR - cumR;
    if (dd > maxDrawdownR) maxDrawdownR = dd;
  }

  const closedTrades = wins + losses;
  const winRatePct = closedTrades > 0 ? Number(((wins / closedTrades) * 100).toFixed(1)) : 0;
  const profitFactor =
    grossLossR > 0
      ? Number((grossWinR / grossLossR).toFixed(2))
      : grossWinR > 0
        ? 9.99
        : 0;
  const totalPnlR = Number(cumR.toFixed(2));
  const expectancyR = closedTrades > 0 ? Number((cumR / closedTrades).toFixed(2)) : 0;

  // Build chart primitives
  const boxes: TradingBox[] = [];
  const levels: TradingLevel[] = [];
  const segments: TradingSegment[] = [];
  const markers: TradingMarker[] = [];

  const lastSec = candles.at(-1)!.time;
  const approxBarSec =
    candles.length >= 2
      ? Math.max(60, candles.at(-1)!.time - candles.at(-2)!.time)
      : 300;

  // 1. Last 4 NY 30m Opening Range boxes
  const recentSessions = sessions.slice(-4);
  for (let idx = 0; idx < recentSessions.length; idx++) {
    const sess = recentSessions[idx]!;
    const isLatest = idx === recentSessions.length - 1;
    const boxEnd =
      isLatest && sess.nyDate === nyNow.nyDate && nyNow.minutesSinceMidnight <= 750
        ? lastSec
        : Math.max(sess.endSec, sess.startSec + approxBarSec * 3);

    boxes.push({
      id: `orb-ind-or-${sess.nyDate}`,
      kind: "session",
      top: Number(sess.orHigh.toFixed(decimals)),
      bottom: Number(sess.orLow.toFixed(decimals)),
      startTime: sess.startSec,
      endTime: boxEnd,
      color: isDark
        ? isLatest
          ? "rgba(245, 158, 11, 0.11)"
          : "rgba(245, 158, 11, 0.06)"
        : isLatest
          ? "rgba(217, 119, 6, 0.12)"
          : "rgba(217, 119, 6, 0.06)",
      borderColor: isLatest
        ? "rgba(245, 158, 11, 0.55)"
        : "rgba(245, 158, 11, 0.28)",
      borderStyle: "dashed",
      midline: isLatest,
      midlineColor: "rgba(245, 158, 11, 0.35)",
      midlineLabel: isLatest ? "OR 50%" : undefined,
      label: isLatest
        ? `NY 30m OR (${sess.orLow.toFixed(decimals)}–${sess.orHigh.toFixed(decimals)})`
        : "OR30",
      compactLabel: "OR30",
    });
  }

  // 2. FVG boxes (last 4 signals) + Markers (all signals) + R:R Segments
  const recentForBoxes = new Set(signals.slice(-4).map((s) => s.id));
  const latestSignal = signals.at(-1) ?? null;

  for (const sig of signals) {
    const isBuy = sig.stance === "buy";
    const sigSec = toUnixSeconds(sig.confirmedBarTime);
    const exitSec = sig.exitAt ? toUnixSeconds(sig.exitAt) : null;
    const isLatest = latestSignal?.id === sig.id;
    const spanEndSec = exitSec
      ? Math.max(exitSec, sigSec + approxBarSec * 2)
      : Math.min(lastSec, sigSec + approxBarSec * 14);

    markers.push({
      time: sigSec,
      position: isBuy ? "belowBar" : "aboveBar",
      color: isBuy ? "#10b981" : "#ef4444",
      shape: isBuy ? "arrowUp" : "arrowDown",
      text: isBuy ? "ORB BUY" : "ORB SELL",
      kind: "playbook",
      priority: isLatest ? 12 : 8,
    });

    if (exitSec && (sig.status === "TP_HIT" || sig.status === "SL_HIT")) {
      const won = sig.status === "TP_HIT";
      markers.push({
        time: exitSec,
        position: won ? (isBuy ? "aboveBar" : "belowBar") : isBuy ? "belowBar" : "aboveBar",
        color: won ? "#10b981" : "#ef4444",
        shape: "circle",
        text: won
          ? `TP +${(sig.realizedRr ?? 2).toFixed(1)}R`
          : `SL ${(sig.realizedRr ?? -1).toFixed(1)}R`,
        kind: "history",
        priority: 7,
      });
    }

    if (recentForBoxes.has(sig.id)) {
      boxes.push({
        id: `orb-ind-fvg-${sig.id}`,
        kind: "fvg",
        direction: isBuy ? "bull" : "bear",
        top: sig.fvgTop,
        bottom: sig.fvgBottom,
        startTime: sigSec,
        endTime: spanEndSec,
        color: isBuy ? "rgba(16, 185, 129, 0.16)" : "rgba(239, 68, 68, 0.16)",
        borderColor: isBuy ? "rgba(16, 185, 129, 0.65)" : "rgba(239, 68, 68, 0.65)",
        label: isLatest ? "ORB FVG" : undefined,
        compactLabel: "FVG",
      });

      // Draw bounded Entry / SL / TP segments on the chart for recent setups
      const segEnd = isLatest && (sig.status === "PENDING" || sig.status === "ACTIVE")
        ? lastSec
        : spanEndSec;

      segments.push(
        {
          id: `orb-seg-entry-${sig.id}`,
          t1: sigSec,
          y1: sig.entryPrice,
          t2: segEnd,
          y2: sig.entryPrice,
          color: "#3b82f6",
          lineWidth: isLatest ? 1.5 : 1,
          lineStyle: "solid",
          label: isLatest ? `ORB Limit ${sig.entryPrice.toFixed(decimals)}` : undefined,
        },
        {
          id: `orb-seg-sl-${sig.id}`,
          t1: sigSec,
          y1: sig.stopLoss,
          t2: segEnd,
          y2: sig.stopLoss,
          color: "#ef4444",
          lineWidth: isLatest ? 1.25 : 1,
          lineStyle: "dashed",
          label: isLatest ? `SL ${sig.stopLoss.toFixed(decimals)}` : undefined,
        },
        {
          id: `orb-seg-tp-${sig.id}`,
          t1: sigSec,
          y1: sig.takeProfit,
          t2: segEnd,
          y2: sig.takeProfit,
          color: "#10b981",
          lineWidth: isLatest ? 1.25 : 1,
          lineStyle: "solid",
          label: isLatest ? `TP 2R ${sig.takeProfit.toFixed(decimals)}` : undefined,
        },
      );
    }
  }

  // Only show full-width price axis levels if the latest signal is still open/pending
  if (latestSignal && (latestSignal.status === "PENDING" || latestSignal.status === "ACTIVE")) {
    levels.push(
      {
        id: "orb-ind-active-entry",
        price: latestSignal.entryPrice,
        title: `ORB ${latestSignal.stance === "buy" ? "BUY" : "SELL"} ${latestSignal.entryPrice.toFixed(decimals)}`,
        color: "#3b82f6",
        lineStyle: "solid",
      },
      {
        id: "orb-ind-active-sl",
        price: latestSignal.stopLoss,
        title: `ORB SL ${latestSignal.stopLoss.toFixed(decimals)}`,
        color: "#ef4444",
        lineStyle: "dashed",
      },
      {
        id: "orb-ind-active-tp",
        price: latestSignal.takeProfit,
        title: `ORB TP2R ${latestSignal.takeProfit.toFixed(decimals)}`,
        color: "#10b981",
        lineStyle: "solid",
      },
    );
  }

  const orHigh = activeSession ? Number(activeSession.orHigh.toFixed(decimals)) : null;
  const orLow = activeSession ? Number(activeSession.orLow.toFixed(decimals)) : null;
  const orRange =
    orHigh !== null && orLow !== null ? Number((orHigh - orLow).toFixed(decimals)) : null;

  return {
    boxes,
    levels,
    segments,
    markers,
    stats: {
      symbol: symbol.toUpperCase(),
      timeframe: timeframe.toLowerCase(),
      decimals,
      unsupportedTimeframe: false,
      recommendedTimeframe,
      sessionsScanned: sessions.length,
      signalsTotal: signals.length,
      closedTrades,
      wins,
      losses,
      pendingCount,
      activeCount,
      voidCount,
      winRatePct,
      profitFactor,
      totalPnlR,
      expectancyR,
      maxDrawdownR: Number(maxDrawdownR.toFixed(2)),
      phase,
      phaseLabelVi: PHASE_LABELS[phase].vi,
      phaseLabelEn: PHASE_LABELS[phase].en,
      nyDate: nyNow.nyDate,
      nyTimeFormatted,
      vnTimeFormatted,
      orHigh,
      orLow,
      orRange,
      atr14,
      latestSignal,
      recentSignals: signals.slice(-5).reverse(),
    },
  };
}
