import type { OhlcBar } from "@/lib/forex/analyze";
import { analyzePriceAction } from "@/lib/forex/price-action";
import { analyzeSmc, type SmcAnalysisExtended } from "@/lib/forex/smc/run";
import {
  activeWindows,
  FOREX_SESSIONS,
  ICT_KILLZONES,
} from "@/lib/forex/sessions/definitions";
import type { TradingCandle } from "@/lib/charts/types";
import type { Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";
import { callRustJsonFree, getChartermCore } from "@/lib/forex/native-core";
import {
  getNetTradePnl,
  getTradeDurationMinutes,
} from "@/lib/desk/behavioral-bias-engine";
import {
  detectBrokerOffsetHours,
  isMatchingSymbol,
  normalizeMt5Symbol,
  parseMt5TimeToUtcMs,
} from "@/lib/desk/trade-overlays";

export type StrategyArchetypeId =
  | "liquidity_sweep_reversal"
  | "smc_breaker_retest"
  | "trend_pullback_poi"
  | "breakout_retest"
  | "range_fade"
  | "momentum_breakout"
  | "unclassified";

export type TradeExitReason =
  | "TP"
  | "SL"
  | "TRAILING_OR_BE"
  | "MANUAL_PROFIT"
  | "MANUAL_LOSS";

export type StrategyTimeframe = "m1" | "m5" | "m15" | "h1" | "h4" | "d1";

export type CandlesByTimeframe = Partial<Record<StrategyTimeframe, OhlcBar[]>>;

export type TradeStrategyClassification = {
  ticket: number;
  symbol: string;
  type: "BUY" | "SELL";
  volume: number;
  openPrice: number;
  closePrice: number;
  sl: number;
  tp: number;
  openTimeUtcMs: number;
  closeTimeUtcMs: number;
  netPnl: number;
  durationMin: number;
  slDistance: number;
  tpDistance: number;
  plannedRR: number;
  realizedRR: number;
  mae: number;
  mfe: number;
  exitReason: TradeExitReason;
  sessionId: string;
  killzoneId: string;
  h4Bias: "bull" | "bear" | "none";
  h1Bias: "bull" | "bear" | "none";
  m15Bias: "bull" | "bear" | "none";
  alignedH1: boolean;
  alignedH4: boolean;
  pdZone: "premium" | "discount" | "equilibrium" | "unknown";
  pdPosition: number | null;
  nearPdhl: boolean;
  matchedZones: string[];
  candlestickTriggers: string[];
  archetype: StrategyArchetypeId;
  archetypeShortTag: string;
  archetypeLabelVi: string;
  archetypeLabelEn: string;
  confidence: number;
  isReEntryAfterLoss: boolean;
  isStackedWithPrev: boolean;
  candleMatched: boolean;
};

export type OpenPositionStrategyContext = {
  ticket: number;
  symbol: string;
  type: "BUY" | "SELL";
  volume: number;
  openPrice: number;
  currentPrice: number;
  sl: number;
  tp: number;
  openTimeUtcMs: number;
  slDistance: number;
  tpDistance: number;
  plannedRR: number;
  floatingProfit: number;
  sessionId: string;
  killzoneId: string;
  h4Bias: "bull" | "bear" | "none";
  h1Bias: "bull" | "bear" | "none";
  m15Bias: "bull" | "bear" | "none";
  alignedH1: boolean;
  alignedH4: boolean;
  archetype: StrategyArchetypeId;
  archetypeLabelVi: string;
  archetypeLabelEn: string;
  matchedZones: string[];
};

export type StrategyClusterSummary = {
  archetype: StrategyArchetypeId;
  shortTag: string;
  labelVi: string;
  labelEn: string;
  count: number;
  sharePct: number;
  wins: number;
  losses: number;
  winRate: number;
  netPnl: number;
  profitFactor: number;
  avgPlannedRR: number;
  avgRealizedRR: number;
  avgDurationMin: number;
  avgMae: number;
  avgMfe: number;
};

export type DimensionBucket = {
  key: string;
  labelVi: string;
  labelEn: string;
  trades: number;
  wins: number;
  winRate: number;
  netPnl: number;
  profitFactor: number;
};

export type StrategySizingDna = {
  dominantSymbol: string;
  singleSymbolPct: number;
  dominantLot: number;
  fixedLotPct: number;
  medianSlDistance: number;
  medianTpDistance: number;
  medianPlannedRR: number;
  fixedSlPct: number;
  trailingOrBeCount: number;
  reEntryAfterLossCount: number;
  reEntryNetPnl: number;
  freshEntryNetPnl: number;
  stackedCount: number;
  losersReachedOneRCount: number;
};

export type StrategyFingerprintReport = {
  symbol: string;
  brokerOffsetHours: number;
  totalTrades: number;
  candlesMatchedCount: number;
  netPnl: number;
  winRate: number;
  profitFactor: number;
  dominantStrategy: {
    archetype: StrategyArchetypeId;
    styleCode: string;
    titleVi: string;
    titleEn: string;
    subtitleVi: string;
    subtitleEn: string;
    confidence: number;
  };
  sizingDna: StrategySizingDna;
  clusters: StrategyClusterSummary[];
  dimensions: {
    byKillzone: DimensionBucket[];
    byH1Alignment: DimensionBucket[];
    byDirection: DimensionBucket[];
    byExitReason: DimensionBucket[];
    byEntryType: DimensionBucket[];
  };
  strengthsVi: string[];
  strengthsEn: string[];
  leaksVi: string[];
  leaksEn: string[];
  openPositions: OpenPositionStrategyContext[];
  trades: TradeStrategyClassification[];
};

const ARCHETYPE_META: Record<
  StrategyArchetypeId,
  { shortTag: string; vi: string; en: string }
> = {
  liquidity_sweep_reversal: {
    shortTag: "Sweep",
    vi: "Quét Thanh Khoản & Đảo Chiều (Liquidity Sweep)",
    en: "Liquidity Sweep Reversal",
  },
  smc_breaker_retest: {
    shortTag: "SMC/OB",
    vi: "Retest Breaker / OB / FVG (SMC POI)",
    en: "SMC Breaker / OB / FVG Retest",
  },
  trend_pullback_poi: {
    shortTag: "Pullback",
    vi: "Hồi Quy Thuận Xu Hướng H1 (Trend Pullback)",
    en: "H1 Trend Pullback to Discount/Premium",
  },
  breakout_retest: {
    shortTag: "Retest",
    vi: "Phá Vỡ Cấu Trúc + Retest (BOS Retest)",
    en: "Structure Break + Retest",
  },
  range_fade: {
    shortTag: "Fade",
    vi: "Đánh Biên Ngắn Hạn (Range Fade)",
    en: "Intraday Range Fade",
  },
  momentum_breakout: {
    shortTag: "Breakout",
    vi: "Đánh Phá Vỡ Xung Lực (Breakout)",
    en: "Momentum Breakout",
  },
  unclassified: {
    shortTag: "Other",
    vi: "Chưa Rõ Mẫu Hình / Nhiễu",
    en: "Unclassified / Discretionary",
  },
};

const KILLZONE_LABELS: Record<string, { vi: string; en: string }> = {
  asia: { vi: "Phiên Á (Asia KZ)", en: "Asia Killzone" },
  london_kz: { vi: "Mở Cửa London (London Open)", en: "London Open KZ" },
  ny_am: { vi: "Mỹ Sáng (NY AM KZ)", en: "NY AM Killzone" },
  london_close: { vi: "Đóng Cửa London (London Close)", en: "London Close KZ" },
  ny_lunch: { vi: "Nghỉ Trưa Mỹ (NY Lunch)", en: "NY Lunch" },
  ny_pm: { vi: "Mỹ Chiều (NY PM KZ)", en: "NY PM Killzone" },
  outside_kz: { vi: "Ngoài Killzone", en: "Outside Killzones" },
};

const EXIT_REASON_LABELS: Record<TradeExitReason, { vi: string; en: string }> = {
  TP: { vi: "Chạm TP", en: "Hit TP" },
  SL: { vi: "Chạm SL gốc", en: "Hit Initial SL" },
  TRAILING_OR_BE: { vi: "Dịch SL / Hòa vốn", en: "Trailing SL / BE" },
  MANUAL_PROFIT: { vi: "Chốt tay có lãi", en: "Manual Profit" },
  MANUAL_LOSS: { vi: "Cắt tay lỗ", en: "Manual Loss" },
};

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1]! + sorted[mid]!) / 2
    : sorted[mid]!;
}

function modeNumber(values: number[]): number {
  if (values.length === 0) return 0;
  const counts = new Map<number, number>();
  let best = values[0]!;
  let bestCount = 0;
  for (const v of values) {
    const rounded = Number(v.toFixed(2));
    const c = (counts.get(rounded) ?? 0) + 1;
    counts.set(rounded, c);
    if (c > bestCount) {
      bestCount = c;
      best = rounded;
    }
  }
  return best;
}

function toTradingCandles(bars: OhlcBar[]): TradingCandle[] {
  return bars.map((b) => ({
    time: Math.floor(b.timestamp / 1000),
    open: b.open,
    high: b.high,
    low: b.low,
    close: b.close,
    volume: b.volume,
  }));
}

/**
 * Binary-search slice of closed bars ending at or before `utcMs`.
 * Guarantees zero lookahead into future candles.
 */
function sliceClosedBarsBefore(
  bars: OhlcBar[] | undefined,
  utcMs: number,
  maxBars: number,
): OhlcBar[] {
  if (!bars || bars.length === 0 || utcMs <= 0) return [];
  let lo = 0;
  let hi = bars.length - 1;
  let end = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (bars[mid]!.timestamp <= utcMs) {
      end = mid + 1;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  // Exclude the active unclosed bar at `end - 1` when we have enough history
  const closedEnd = end > 1 ? end - 1 : end;
  return bars.slice(Math.max(0, closedEnd - maxBars), closedEnd);
}

/**
 * Binary-search slice of bars covering `[startUtcMs, endUtcMs]` for MAE/MFE measurement.
 */
function sliceBarsInWindow(
  bars: OhlcBar[] | undefined,
  startUtcMs: number,
  endUtcMs: number,
  padBeforeMs: number,
): OhlcBar[] {
  if (!bars || bars.length === 0 || endUtcMs < startUtcMs) return [];
  const targetStart = startUtcMs - padBeforeMs;
  let lo = 0;
  let hi = bars.length - 1;
  let firstIdx = bars.length;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (bars[mid]!.timestamp >= targetStart) {
      firstIdx = mid;
      hi = mid - 1;
    } else {
      lo = mid + 1;
    }
  }
  const out: OhlcBar[] = [];
  for (let i = firstIdx; i < bars.length; i++) {
    const b = bars[i]!;
    if (b.timestamp > endUtcMs) break;
    out.push(b);
  }
  return out;
}

function getPriceTolerance(symbol: string, price: number): number {
  const sym = symbol.toUpperCase();
  if (sym.includes("XAU") || sym.includes("GOLD")) return Math.max(2.0, price * 0.0008);
  if (sym.includes("JPY")) return 0.15;
  if (sym.includes("BTC") || sym.includes("ETH")) return Math.max(25, price * 0.002);
  if (sym.includes("US30") || sym.includes("NAS") || sym.includes("SPX")) return 15;
  return 0.0015;
}

function classifyExitReason(trade: Mt5HistoryTrade, netPnl: number, symbol: string): TradeExitReason {
  const tol = Math.max(0.5, getPriceTolerance(symbol, trade.openPrice) * 0.55);
  const hitSl = Boolean(trade.sl && trade.sl > 0 && Math.abs(trade.closePrice - trade.sl) <= tol);
  const hitTp = Boolean(trade.tp && trade.tp > 0 && Math.abs(trade.closePrice - trade.tp) <= tol);

  if (hitTp && netPnl > 0) return "TP";
  if (hitSl) {
    // MT5 sets closePrice == modified SL when a trailing stop or BE stop is hit
    if (netPnl > -1.0) return "TRAILING_OR_BE";
    return "SL";
  }
  if (
    Math.abs(trade.closePrice - trade.openPrice) <= tol * 0.5 &&
    Math.abs(netPnl) <= Math.max(4, trade.volume * 100)
  ) {
    return "TRAILING_OR_BE";
  }
  return netPnl >= 0 ? "MANUAL_PROFIT" : "MANUAL_LOSS";
}

function extractEntryContext(params: {
  symbol: string;
  direction: "BUY" | "SELL";
  openPrice: number;
  openUtcMs: number;
  candlesByTf: CandlesByTimeframe;
}) {
  const { symbol, direction, openPrice, openUtcMs, candlesByTf } = params;
  const tol = getPriceTolerance(symbol, openPrice);
  const dirKey = direction === "BUY" ? "bull" : "bear";

  const h4Bars = sliceClosedBarsBefore(candlesByTf.h4, openUtcMs, 120);
  const h1Bars = sliceClosedBarsBefore(candlesByTf.h1, openUtcMs, 160);
  const m15Bars = sliceClosedBarsBefore(candlesByTf.m15, openUtcMs, 160);
  const m5Bars = sliceClosedBarsBefore(candlesByTf.m5, openUtcMs, 160);
  const d1Bars = sliceClosedBarsBefore(candlesByTf.d1, openUtcMs, 10);

  const decimals = symbol.toUpperCase().includes("XAU") ? 2 : 5;
  const h4Smc = h4Bars.length >= 20 ? analyzeSmc(h4Bars, { swingLength: 5, decimals }) : null;
  const h1Smc = h1Bars.length >= 20 ? analyzeSmc(h1Bars, { swingLength: 5, decimals }) : null;
  const m15Smc = m15Bars.length >= 20 ? analyzeSmc(m15Bars, { swingLength: 4, decimals }) : null;
  const m5Smc = m5Bars.length >= 20 ? analyzeSmc(m5Bars, { swingLength: 3, decimals }) : null;

  const m15Pa = m15Bars.length >= 10 ? analyzePriceAction(m15Bars) : null;
  const m5Pa = m5Bars.length >= 10 ? analyzePriceAction(m5Bars) : null;

  const h4Bias: "bull" | "bear" | "none" = h4Smc?.structure[0]?.direction ?? "none";
  const h1Bias: "bull" | "bear" | "none" = h1Smc?.structure[0]?.direction ?? "none";
  const m15Bias: "bull" | "bear" | "none" = m15Smc?.structure[0]?.direction ?? "none";
  const alignedH1 = h1Bias === dirKey;
  const alignedH4 = h4Bias === dirKey;

  const pd = m15Smc?.premiumDiscount ?? h1Smc?.premiumDiscount ?? null;
  const pdZone: "premium" | "discount" | "equilibrium" | "unknown" = pd?.zone ?? "unknown";
  const pdPosition = pd?.position ?? null;

  const matchedZones: string[] = [];
  let hasActivePoi = false;
  let hasBreaker = false;
  let hasSweep = false;
  let hasBosRetest = false;

  const smcPairs: Array<[string, SmcAnalysisExtended | null]> = [
    ["H1", h1Smc],
    ["M15", m15Smc],
    ["M5", m5Smc],
  ];

  for (const [tfLabel, smc] of smcPairs) {
    if (!smc) continue;
    const fvgHit = smc.fvg.find(
      (f) => !f.mitigated && openPrice >= f.bottom - tol && openPrice <= f.top + tol,
    );
    if (fvgHit) {
      matchedZones.push(`${tfLabel}_FVG(${fvgHit.direction})`);
      if (fvgHit.direction === dirKey) hasActivePoi = true;
    }

    const obHit = smc.orderBlocks.find(
      (o) =>
        (o.status === "active" || o.status === "breaker") &&
        openPrice >= o.bottom - tol &&
        openPrice <= o.top + tol,
    );
    if (obHit) {
      matchedZones.push(`${tfLabel}_OB(${obHit.direction}/${obHit.status})`);
      if (obHit.status === "breaker") hasBreaker = true;
      if (obHit.direction === dirKey) hasActivePoi = true;
    }

    const liqHit = smc.liquidity.find((l) => Math.abs(openPrice - l.level) <= tol * 2.2);
    if (liqHit) {
      matchedZones.push(`${tfLabel}_LIQ(${liqHit.side})`);
      hasSweep = true;
    }

    const recentStruct = smc.structure[0];
    if (
      recentStruct &&
      recentStruct.direction === dirKey &&
      Math.abs(openPrice - recentStruct.level) <= tol * 2.5
    ) {
      matchedZones.push(`${tfLabel}_${recentStruct.type.toUpperCase()}_RETEST`);
      hasBosRetest = true;
    }
  }

  // Price Action sweeps & candlestick triggers
  const candlestickTriggers: string[] = [];
  if (m15Pa) {
    for (const s of m15Pa.sweeps) {
      if ((direction === "SELL" && s.type === "sweep_high") || (direction === "BUY" && s.type === "sweep_low")) {
        hasSweep = true;
      }
      matchedZones.push(`M15_${s.type}`);
    }
    for (const p of m15Pa.patterns) {
      if ((direction === "BUY" && p.type === "bullish") || (direction === "SELL" && p.type === "bearish")) {
        candlestickTriggers.push(`M15_${p.id}`);
      }
    }
  }
  if (m5Pa) {
    for (const s of m5Pa.sweeps) {
      if ((direction === "SELL" && s.type === "sweep_high") || (direction === "BUY" && s.type === "sweep_low")) {
        hasSweep = true;
      }
      matchedZones.push(`M5_${s.type}`);
    }
    for (const p of m5Pa.patterns) {
      if ((direction === "BUY" && p.type === "bullish") || (direction === "SELL" && p.type === "bearish")) {
        candlestickTriggers.push(`M5_${p.id}`);
      }
    }
  }

  // PDH / PDL proximity
  let nearPdhl = false;
  if (d1Bars.length >= 2) {
    const prevDay = d1Bars[d1Bars.length - 2]!;
    if (
      Math.abs(openPrice - prevDay.high) <= tol * 3.5 ||
      Math.abs(openPrice - prevDay.low) <= tol * 3.5
    ) {
      nearPdhl = true;
      matchedZones.push("PDHL_PROXIMITY");
    }
  }

  // Prior 3-bar M15 move & 10-bar range breakout check
  let isFadingRecentImpulse = false;
  let isBreakoutMomentum = false;
  if (m15Bars.length >= 12) {
    const prev3 = m15Bars.slice(-3);
    const move3 = prev3[2]!.close - prev3[0]!.open;
    const prev10 = m15Bars.slice(-11, -1);
    const hi10 = Math.max(...prev10.map((b) => b.high));
    const lo10 = Math.min(...prev10.map((b) => b.low));

    if ((direction === "SELL" && move3 > tol) || (direction === "BUY" && move3 < -tol)) {
      isFadingRecentImpulse = true;
    }
    if ((direction === "BUY" && openPrice >= hi10 - tol * 0.6) || (direction === "SELL" && openPrice <= lo10 + tol * 0.6)) {
      isBreakoutMomentum = true;
    }
  }

  // Score candidate archetypes
  const scores: Record<StrategyArchetypeId, number> = {
    liquidity_sweep_reversal: 0,
    smc_breaker_retest: 0,
    trend_pullback_poi: 0,
    breakout_retest: 0,
    range_fade: 0,
    momentum_breakout: 0,
    unclassified: 10,
  };

  if (hasSweep) scores.liquidity_sweep_reversal += 40;
  if (nearPdhl) scores.liquidity_sweep_reversal += 18;
  if (isFadingRecentImpulse) scores.liquidity_sweep_reversal += 16;
  if (candlestickTriggers.length > 0) scores.liquidity_sweep_reversal += 14;

  if (hasBreaker) scores.smc_breaker_retest += 34;
  if (hasActivePoi) scores.smc_breaker_retest += 34;
  if (candlestickTriggers.length > 0 && (hasBreaker || hasActivePoi)) {
    scores.smc_breaker_retest += 12;
  }

  if (alignedH1) scores.trend_pullback_poi += 30;
  if (alignedH4) scores.trend_pullback_poi += 14;
  if (pdPosition !== null) {
    const inFavorablePd =
      (direction === "BUY" && pdPosition <= 0.52) ||
      (direction === "SELL" && pdPosition >= 0.48);
    if (inFavorablePd) scores.trend_pullback_poi += 24;
    if (pdPosition >= 0.55 && pdPosition <= 0.85) scores.trend_pullback_poi += 10;
  }
  if (hasActivePoi && alignedH1) scores.trend_pullback_poi += 14;

  if (hasBosRetest) scores.breakout_retest += 42;
  if (alignedH1 && !isBreakoutMomentum) scores.breakout_retest += 12;

  if (isBreakoutMomentum) scores.momentum_breakout += 48;
  if (alignedH1 && isBreakoutMomentum) scores.momentum_breakout += 18;

  if (!alignedH1 && !hasSweep && !hasActivePoi && pdPosition !== null && pdPosition >= 0.25 && pdPosition <= 0.75) {
    scores.range_fade += 38;
  }

  let bestArch: StrategyArchetypeId = "unclassified";
  let bestScore = scores.unclassified;
  for (const [arch, sc] of Object.entries(scores) as Array<[StrategyArchetypeId, number]>) {
    if (arch === "unclassified") continue;
    if (sc > bestScore) {
      bestScore = sc;
      bestArch = arch;
    }
  }

  const confidence = Math.min(96, Math.max(30, bestScore));
  const fxSessions = activeWindows(openUtcMs, FOREX_SESSIONS);
  const kzs = activeWindows(openUtcMs, ICT_KILLZONES);

  return {
    sessionId: fxSessions[0]?.id ?? "off_hours",
    killzoneId: kzs[0]?.id ?? "outside_kz",
    h4Bias,
    h1Bias,
    m15Bias,
    alignedH1,
    alignedH4,
    pdZone,
    pdPosition,
    nearPdhl,
    matchedZones: Array.from(new Set(matchedZones)),
    candlestickTriggers: Array.from(new Set(candlestickTriggers)),
    archetype: bestArch,
    confidence,
  };
}

function buildBucket(
  key: string,
  labelVi: string,
  labelEn: string,
  items: TradeStrategyClassification[],
): DimensionBucket {
  let wins = 0;
  let grossWin = 0;
  let grossLoss = 0;
  for (const t of items) {
    if (t.netPnl > 0.01) {
      wins++;
      grossWin += t.netPnl;
    } else if (t.netPnl < -0.01) {
      grossLoss += Math.abs(t.netPnl);
    }
  }
  const netPnl = Number((grossWin - grossLoss).toFixed(2));
  const winRate = items.length > 0 ? Number(((wins / items.length) * 100).toFixed(1)) : 0;
  const profitFactor =
    grossLoss > 0 ? Number((grossWin / grossLoss).toFixed(2)) : grossWin > 0 ? 99.99 : 0;
  return {
    key,
    labelVi,
    labelEn,
    trades: items.length,
    wins,
    winRate,
    netPnl,
    profitFactor,
  };
}

function inferDominantIdentity(params: {
  clusters: StrategyClusterSummary[];
  sizingDna: StrategySizingDna;
  h1Buckets: DimensionBucket[];
  dirBuckets: DimensionBucket[];
  killzoneBuckets: DimensionBucket[];
  winRate: number;
}): StrategyFingerprintReport["dominantStrategy"] {
  const { clusters, sizingDna, h1Buckets, dirBuckets, killzoneBuckets, winRate } = params;
  const nonEmpty = clusters.filter((c) => c.archetype !== "unclassified");
  const top = nonEmpty[0] ?? clusters[0];
  const second = nonEmpty[1];

  const withH1 = h1Buckets.find((b) => b.key === "aligned");
  const counterH1 = h1Buckets.find((b) => b.key === "counter");
  const sellBucket = dirBuckets.find((b) => b.key === "SELL");
  const buyBucket = dirBuckets.find((b) => b.key === "BUY");

  const isAsymmetricRR = sizingDna.medianPlannedRR >= 2.0;
  const isFixedRisk = sizingDna.fixedSlPct >= 65 && sizingDna.fixedLotPct >= 70;
  const bestKz = [...killzoneBuckets].sort((a, b) => b.netPnl - a.netPnl)[0];

  const h1EdgeVi =
    withH1 && counterH1 && withH1.netPnl > counterH1.netPnl + 100
      ? `có lợi thế rõ rệt khi thuận cấu trúc H1 (${withH1.netPnl >= 0 ? "+" : ""}$${withH1.netPnl} vs ngược H1 $${counterH1.netPnl})`
      : "đánh hai chiều quanh cấu trúc H1";
  const h1EdgeEn =
    withH1 && counterH1 && withH1.netPnl > counterH1.netPnl + 100
      ? `strong edge when aligned with H1 structure (${withH1.netPnl >= 0 ? "+" : ""}$${withH1.netPnl} vs counter-H1 $${counterH1.netPnl})`
      : "trading both sides around H1 structure";

  const dirBiasVi =
    sellBucket && buyBucket && sellBucket.trades >= buyBucket.trades * 1.6
      ? `thiên hướng Short (${sellBucket.trades}/${sellBucket.trades + buyBucket.trades} lệnh SELL)`
      : buyBucket && sellBucket && buyBucket.trades >= sellBucket.trades * 1.6
        ? `thiên hướng Long (${buyBucket.trades}/${sellBucket.trades + buyBucket.trades} lệnh BUY)`
        : "giao dịch cân bằng cả BUY và SELL";
  const dirBiasEn =
    sellBucket && buyBucket && sellBucket.trades >= buyBucket.trades * 1.6
      ? `short-biased (${sellBucket.trades}/${sellBucket.trades + buyBucket.trades} SELL)`
      : buyBucket && sellBucket && buyBucket.trades >= sellBucket.trades * 1.6
        ? `long-biased (${buyBucket.trades}/${sellBucket.trades + buyBucket.trades} BUY)`
        : "balanced long/short execution";

  const rrLabel = isAsymmetricRR
    ? `Asymmetric 1:${sizingDna.medianPlannedRR.toFixed(1)} Intraday`
    : `Intraday ${sizingDna.medianPlannedRR.toFixed(1)}R`;

  const topArch = top?.archetype ?? "liquidity_sweep_reversal";
  const archShort = ARCHETYPE_META[topArch].vi;
  const archShortEn = ARCHETYPE_META[topArch].en;
  const secondPartVi = second ? ` + ${ARCHETYPE_META[second.archetype].shortTag}` : "";
  const secondPartEn = second ? ` + ${ARCHETYPE_META[second.archetype].shortTag}` : "";

  return {
    archetype: topArch,
    styleCode: `${ARCHETYPE_META[topArch].shortTag.toUpperCase()}_${isFixedRisk ? "FIXED_RISK" : "DYNAMIC"}_${isAsymmetricRR ? "HIGH_RR" : "SCALP"}`,
    titleVi: `${archShort}${secondPartVi} (${rrLabel})`,
    titleEn: `${archShortEn}${secondPartEn} (${rrLabel})`,
    subtitleVi: `Chuyên ${sizingDna.dominantSymbol} (${sizingDna.singleSymbolPct}%), ${dirBiasVi}, ${isFixedRisk ? `quản trị rủi ro cố định (${sizingDna.dominantLot}L · SL $${sizingDna.medianSlDistance} · TP $${sizingDna.medianTpDistance})` : "khối lượng linh hoạt"}, win rate ${winRate}%, ${h1EdgeVi}${bestKz ? `, phiên hiệu quả nhất: ${bestKz.labelVi}` : ""}.`,
    subtitleEn: `${sizingDna.dominantSymbol} specialist (${sizingDna.singleSymbolPct}%), ${dirBiasEn}, ${isFixedRisk ? `fixed risk bracket (${sizingDna.dominantLot}L · SL $${sizingDna.medianSlDistance} · TP $${sizingDna.medianTpDistance})` : "variable sizing"}, ${winRate}% win rate, ${h1EdgeEn}${bestKz ? `, best window: ${bestKz.labelEn}` : ""}.`,
    confidence: top ? Math.min(95, Math.max(55, Math.round(top.sharePct + 45))) : 55,
  };
}

function packMultiTfCandles(candlesByTf: CandlesByTimeframe): {
  barsBuf: Float64Array;
  countsBuf: BigUint64Array;
} {
  const lists = [
    candlesByTf.m1 ?? [],
    candlesByTf.m5 ?? [],
    candlesByTf.m15 ?? [],
    candlesByTf.h1 ?? [],
    candlesByTf.h4 ?? [],
    candlesByTf.d1 ?? [],
  ];
  const countsBuf = new BigUint64Array(6);
  let totalBars = 0;
  for (let idx = 0; idx < 6; idx++) {
    const len = lists[idx]!.length;
    countsBuf[idx] = BigInt(len);
    totalBars += len;
  }
  const barsBuf = new Float64Array(Math.max(1, totalBars) * 6);
  let cursor = 0;
  for (const list of lists) {
    for (let i = 0; i < list.length; i++) {
      const b = list[i]!;
      barsBuf[cursor++] = Number.isFinite(b.timestamp) ? b.timestamp : i;
      barsBuf[cursor++] = b.open;
      barsBuf[cursor++] = b.high;
      barsBuf[cursor++] = b.low;
      barsBuf[cursor++] = b.close;
      barsBuf[cursor++] = typeof b.volume === "number" && Number.isFinite(b.volume) ? b.volume : Number.NaN;
    }
  }
  return { barsBuf, countsBuf };
}

/**
 * Reverse-engineers the dominant trading strategy from MT5 trade history
 * overlaid onto multi-timeframe OHLC candles (zero lagging indicators, no lookahead).
 */
export function analyzeAccountStrategyFingerprint(params: {
  history: Mt5HistoryTrade[];
  positions?: Mt5Position[];
  candlesByTf: CandlesByTimeframe;
  symbol?: string;
  brokerOffsetHours?: number;
}): StrategyFingerprintReport {
  const { history = [], positions = [], candlesByTf } = params;

  // Determine dominant symbol in history
  const symbolCounts = new Map<string, number>();
  for (const h of history) {
    const norm = normalizeMt5Symbol(h.symbol);
    symbolCounts.set(norm, (symbolCounts.get(norm) ?? 0) + 1);
  }
  let dominantSymbol = params.symbol ? normalizeMt5Symbol(params.symbol) : "XAUUSD";
  if (!params.symbol && symbolCounts.size > 0) {
    dominantSymbol = [...symbolCounts.entries()].sort((a, b) => b[1] - a[1])[0]![0];
  }

  const targetHistory = history
    .filter((h) => isMatchingSymbol(h.symbol, dominantSymbol))
    .sort((a, b) => (a.openTime || a.closeTime).localeCompare(b.openTime || b.closeTime));

  const targetPositions = positions.filter((p) => isMatchingSymbol(p.symbol, dominantSymbol));
  const refBars = candlesByTf.m5 ?? candlesByTf.m15 ?? candlesByTf.h1 ?? [];
  const refTrading = toTradingCandles(refBars);

  const brokerOffsetHours =
    params.brokerOffsetHours ??
    (refTrading.length > 0
      ? detectBrokerOffsetHours(targetPositions, targetHistory, refTrading, dominantSymbol)
      : 2);

  if (process.env.CHARTERM_FORCE_TS !== "1") {
    const core = getChartermCore();
    if (core) {
      try {
        const nowFallback = Date.now();
        const normalizedHistory = targetHistory.map((t) => {
          const openTimeUtcMs =
            parseMt5TimeToUtcMs(
              t.openTime || t.closeTime,
              refTrading,
              t.openPrice,
              brokerOffsetHours,
              t.symbol,
            ) ?? nowFallback;
          const closeTimeUtcMs =
            parseMt5TimeToUtcMs(
              t.closeTime,
              refTrading,
              t.closePrice,
              brokerOffsetHours,
              t.symbol,
            ) ?? openTimeUtcMs;
          return {
            ticket: t.ticket,
            symbol: t.symbol,
            type: t.type,
            volume: t.volume,
            openPrice: t.openPrice,
            closePrice: t.closePrice,
            sl: t.sl ?? 0,
            tp: t.tp ?? 0,
            openTimeUtcMs,
            closeTimeUtcMs,
            netPnl: getNetTradePnl(t),
            durationMin: getTradeDurationMinutes(t),
          };
        });
        const normalizedPositions = targetPositions.map((p) => ({
          ticket: p.ticket,
          symbol: p.symbol,
          type: p.type,
          volume: p.volume,
          openPrice: p.openPrice,
          currentPrice: p.currentPrice,
          sl: p.sl,
          tp: p.tp,
          openTimeUtcMs:
            parseMt5TimeToUtcMs(p.openTime, refTrading, p.openPrice, brokerOffsetHours, p.symbol) ??
            nowFallback,
          floatingProfit: p.profit,
        }));

        const { barsBuf, countsBuf } = packMultiTfCandles(candlesByTf);
        const payloadBytes = Buffer.from(
          JSON.stringify({
            dominantSymbol,
            totalHistoryCount: history.length,
            dominantSymbolCount: symbolCounts.get(dominantSymbol) ?? targetHistory.length,
            brokerOffsetHours,
            history: normalizedHistory,
            positions: normalizedPositions,
          }),
          "utf8",
        );

        const barsPtr = core.ffi.ptr(barsBuf);
        const countsPtr = core.ffi.ptr(countsBuf as unknown as Uint8Array);
        const payloadPtr = core.ffi.ptr(payloadBytes);

        return callRustJsonFree<StrategyFingerprintReport & { error?: string }>(
          core.ffi,
          core.symbols.charterm_free_string,
          () =>
            core.symbols.charterm_strategy_fingerprint_binary(
              barsPtr,
              countsPtr,
              payloadPtr,
              BigInt(payloadBytes.byteLength),
            ),
        );
      } catch {
        // Fallback cleanly to TypeScript implementation below
      }
    }
  }

  const classifications: TradeStrategyClassification[] = [];
  let candlesMatchedCount = 0;

  for (let i = 0; i < targetHistory.length; i++) {
    const t = targetHistory[i]!;
    const openUtcMs =
      parseMt5TimeToUtcMs(t.openTime || t.closeTime, refTrading, t.openPrice, brokerOffsetHours, t.symbol) ??
      Date.now();
    const closeUtcMs =
      parseMt5TimeToUtcMs(t.closeTime, refTrading, t.closePrice, brokerOffsetHours, t.symbol) ??
      openUtcMs;

    const netPnl = Number(getNetTradePnl(t).toFixed(2));
    const durationMin = getTradeDurationMinutes(t);
    const slDist = t.sl && t.sl > 0 ? Number(Math.abs(t.openPrice - t.sl).toFixed(2)) : 0;
    const tpDist = t.tp && t.tp > 0 ? Number(Math.abs(t.tp - t.openPrice).toFixed(2)) : 0;
    const plannedRR = slDist > 0 && tpDist > 0 ? Number((tpDist / slDist).toFixed(2)) : 0;
    const moveCaptured =
      t.type === "BUY" ? t.closePrice - t.openPrice : t.openPrice - t.closePrice;
    const realizedRR = slDist > 0 ? Number((moveCaptured / slDist).toFixed(2)) : 0;

    // Check candle containment for verification + MAE/MFE (fallback m1 -> m5 -> m15)
    let execBars = sliceBarsInWindow(candlesByTf.m1, openUtcMs, closeUtcMs, 60_000);
    if (execBars.length === 0) {
      execBars = sliceBarsInWindow(candlesByTf.m5, openUtcMs, closeUtcMs, 300_000);
    }
    if (execBars.length === 0) {
      execBars = sliceBarsInWindow(candlesByTf.m15, openUtcMs, closeUtcMs, 900_000);
    }
    let maxHigh = Math.max(t.openPrice, t.closePrice);
    let minLow = Math.min(t.openPrice, t.closePrice);
    if (execBars.length > 0) {
      candlesMatchedCount++;
      for (const b of execBars) {
        if (b.high > maxHigh) maxHigh = b.high;
        if (b.low < minLow) minLow = b.low;
      }
    }
    const mae = Number(
      Math.max(0, t.type === "BUY" ? t.openPrice - minLow : maxHigh - t.openPrice).toFixed(2),
    );
    const mfe = Number(
      Math.max(0, t.type === "BUY" ? maxHigh - t.openPrice : t.openPrice - minLow).toFixed(2),
    );

    const exitReason = classifyExitReason(t, netPnl, dominantSymbol);
    const ctx = extractEntryContext({
      symbol: dominantSymbol,
      direction: t.type,
      openPrice: t.openPrice,
      openUtcMs,
      candlesByTf,
    });

    // Check re-entry after loss (most recent closed trade in same symbol & direction within 120m was a loss)
    // and stacking (opened while prior same-dir trade still open)
    let isReEntryAfterLoss = false;
    let isStackedWithPrev = false;
    let mostRecentSameDirCloseMs = -1;
    let mostRecentSameDirNet = 0;

    for (let j = i - 1; j >= 0; j--) {
      const prev = classifications[j]!;
      if (prev.closeTimeUtcMs > openUtcMs && prev.type === t.type) {
        isStackedWithPrev = true;
      }
      if (
        prev.type === t.type &&
        prev.closeTimeUtcMs <= openUtcMs &&
        prev.closeTimeUtcMs > mostRecentSameDirCloseMs
      ) {
        mostRecentSameDirCloseMs = prev.closeTimeUtcMs;
        mostRecentSameDirNet = prev.netPnl;
      }
      if (openUtcMs - prev.openTimeUtcMs > 24 * 3600_000) break;
    }
    if (mostRecentSameDirCloseMs > 0) {
      const gapMin = (openUtcMs - mostRecentSameDirCloseMs) / 60_000;
      if (gapMin >= 0 && gapMin <= 120 && mostRecentSameDirNet < -0.5) {
        isReEntryAfterLoss = true;
      }
    }

    const meta = ARCHETYPE_META[ctx.archetype];
    classifications.push({
      ticket: t.ticket,
      symbol: t.symbol,
      type: t.type,
      volume: t.volume,
      openPrice: t.openPrice,
      closePrice: t.closePrice,
      sl: t.sl ?? 0,
      tp: t.tp ?? 0,
      openTimeUtcMs: openUtcMs,
      closeTimeUtcMs: closeUtcMs,
      netPnl,
      durationMin,
      slDistance: slDist,
      tpDistance: tpDist,
      plannedRR,
      realizedRR,
      mae,
      mfe,
      exitReason,
      sessionId: ctx.sessionId,
      killzoneId: ctx.killzoneId,
      h4Bias: ctx.h4Bias,
      h1Bias: ctx.h1Bias,
      m15Bias: ctx.m15Bias,
      alignedH1: ctx.alignedH1,
      alignedH4: ctx.alignedH4,
      pdZone: ctx.pdZone,
      pdPosition: ctx.pdPosition,
      nearPdhl: ctx.nearPdhl,
      matchedZones: ctx.matchedZones,
      candlestickTriggers: ctx.candlestickTriggers,
      archetype: ctx.archetype,
      archetypeShortTag: meta.shortTag,
      archetypeLabelVi: meta.vi,
      archetypeLabelEn: meta.en,
      confidence: ctx.confidence,
      isReEntryAfterLoss,
      isStackedWithPrev,
      candleMatched: execBars.length > 0,
    });
  }

  // Open positions context
  const openPositions: OpenPositionStrategyContext[] = targetPositions.map((p) => {
    const openUtcMs =
      parseMt5TimeToUtcMs(p.openTime, refTrading, p.openPrice, brokerOffsetHours, p.symbol) ??
      Date.now();
    const slDist = p.sl > 0 ? Number(Math.abs(p.openPrice - p.sl).toFixed(2)) : 0;
    const tpDist = p.tp > 0 ? Number(Math.abs(p.tp - p.openPrice).toFixed(2)) : 0;
    const plannedRR = slDist > 0 && tpDist > 0 ? Number((tpDist / slDist).toFixed(2)) : 0;
    const ctx = extractEntryContext({
      symbol: dominantSymbol,
      direction: p.type,
      openPrice: p.openPrice,
      openUtcMs,
      candlesByTf,
    });
    const meta = ARCHETYPE_META[ctx.archetype];
    return {
      ticket: p.ticket,
      symbol: p.symbol,
      type: p.type,
      volume: p.volume,
      openPrice: p.openPrice,
      currentPrice: p.currentPrice,
      sl: p.sl,
      tp: p.tp,
      openTimeUtcMs: openUtcMs,
      slDistance: slDist,
      tpDistance: tpDist,
      plannedRR,
      floatingProfit: p.profit,
      sessionId: ctx.sessionId,
      killzoneId: ctx.killzoneId,
      h4Bias: ctx.h4Bias,
      h1Bias: ctx.h1Bias,
      m15Bias: ctx.m15Bias,
      alignedH1: ctx.alignedH1,
      alignedH4: ctx.alignedH4,
      archetype: ctx.archetype,
      archetypeLabelVi: meta.vi,
      archetypeLabelEn: meta.en,
      matchedZones: ctx.matchedZones,
    };
  });

  // Aggregate clusters
  const byArch = new Map<StrategyArchetypeId, TradeStrategyClassification[]>();
  for (const c of classifications) {
    const list = byArch.get(c.archetype) ?? [];
    list.push(c);
    byArch.set(c.archetype, list);
  }

  const clusters: StrategyClusterSummary[] = [...byArch.entries()]
    .map(([archetype, items]) => {
      const meta = ARCHETYPE_META[archetype];
      let wins = 0;
      let losses = 0;
      let grossWin = 0;
      let grossLoss = 0;
      for (const item of items) {
        if (item.netPnl > 0.01) {
          wins++;
          grossWin += item.netPnl;
        } else if (item.netPnl < -0.01) {
          losses++;
          grossLoss += Math.abs(item.netPnl);
        }
      }
      const n = items.length;
      const validPlannedRRs = items.map((x) => x.plannedRR).filter((r) => r > 0 && r <= 15);
      const validRealizedRRs = items.map((x) => x.realizedRR).filter((r) => Math.abs(r) <= 15);
      return {
        archetype,
        shortTag: meta.shortTag,
        labelVi: meta.vi,
        labelEn: meta.en,
        count: n,
        sharePct: Number(((n / Math.max(1, classifications.length)) * 100).toFixed(1)),
        wins,
        losses,
        winRate: Number(((wins / Math.max(1, n)) * 100).toFixed(1)),
        netPnl: Number((grossWin - grossLoss).toFixed(2)),
        profitFactor:
          grossLoss > 0 ? Number((grossWin / grossLoss).toFixed(2)) : grossWin > 0 ? 99.99 : 0,
        avgPlannedRR: Number(
          (validPlannedRRs.reduce((s, x) => s + x, 0) / Math.max(1, validPlannedRRs.length)).toFixed(2),
        ),
        avgRealizedRR: Number(
          (validRealizedRRs.reduce((s, x) => s + x, 0) / Math.max(1, validRealizedRRs.length)).toFixed(2),
        ),
        avgDurationMin: Math.round(items.reduce((s, x) => s + x.durationMin, 0) / Math.max(1, n)),
        avgMae: Number((items.reduce((s, x) => s + x.mae, 0) / Math.max(1, n)).toFixed(2)),
        avgMfe: Number((items.reduce((s, x) => s + x.mfe, 0) / Math.max(1, n)).toFixed(2)),
      };
    })
    .sort((a, b) => b.count - a.count || b.netPnl - a.netPnl);

  // Sizing & Risk DNA
  const lots = classifications.map((c) => c.volume).filter((v) => v > 0);
  const dominantLot = modeNumber(lots);
  const fixedLotCount = lots.filter((l) => Math.abs(l - dominantLot) < 0.005).length;

  const slDists = classifications.map((c) => c.slDistance).filter((v) => v > 0);
  const tpDists = classifications.map((c) => c.tpDistance).filter((v) => v > 0);
  const plannedRRs = classifications.map((c) => c.plannedRR).filter((v) => v > 0 && v < 20);
  const medianSlDistance = Number(median(slDists).toFixed(2));
  const medianTpDistance = Number(median(tpDists).toFixed(2));
  const medianPlannedRR = Number(median(plannedRRs).toFixed(2));
  const fixedSlCount = slDists.filter((s) => Math.abs(s - medianSlDistance) <= 1.2).length;

  const reEntries = classifications.filter((c) => c.isReEntryAfterLoss);
  const freshEntries = classifications.filter((c) => !c.isReEntryAfterLoss);
  const losersReachedOneRCount = classifications.filter(
    (c) => c.netPnl < 0 && c.slDistance > 0 && c.mfe >= c.slDistance,
  ).length;

  const sizingDna: StrategySizingDna = {
    dominantSymbol,
    singleSymbolPct: Number(
      (((symbolCounts.get(dominantSymbol) ?? targetHistory.length) / Math.max(1, history.length)) * 100).toFixed(1),
    ),
    dominantLot,
    fixedLotPct: Number(((fixedLotCount / Math.max(1, lots.length)) * 100).toFixed(1)),
    medianSlDistance,
    medianTpDistance,
    medianPlannedRR,
    fixedSlPct: Number(((fixedSlCount / Math.max(1, slDists.length)) * 100).toFixed(1)),
    trailingOrBeCount: classifications.filter((c) => c.exitReason === "TRAILING_OR_BE").length,
    reEntryAfterLossCount: reEntries.length,
    reEntryNetPnl: Number(reEntries.reduce((s, c) => s + c.netPnl, 0).toFixed(2)),
    freshEntryNetPnl: Number(freshEntries.reduce((s, c) => s + c.netPnl, 0).toFixed(2)),
    stackedCount: classifications.filter((c) => c.isStackedWithPrev).length,
    losersReachedOneRCount,
  };

  // Dimension breakdowns
  const kzMap = new Map<string, TradeStrategyClassification[]>();
  for (const c of classifications) {
    const arr = kzMap.get(c.killzoneId) ?? [];
    arr.push(c);
    kzMap.set(c.killzoneId, arr);
  }
  const byKillzone = [...kzMap.entries()]
    .map(([key, items]) => {
      const lbl = KILLZONE_LABELS[key] ?? { vi: key, en: key };
      return buildBucket(key, lbl.vi, lbl.en, items);
    })
    .sort((a, b) => b.netPnl - a.netPnl);

  const byH1Alignment = [
    buildBucket(
      "aligned",
      "Thuận cấu trúc H1",
      "Aligned with H1",
      classifications.filter((c) => c.alignedH1),
    ),
    buildBucket(
      "counter",
      "Ngược cấu trúc H1",
      "Counter H1",
      classifications.filter((c) => !c.alignedH1),
    ),
  ];

  const byDirection = [
    buildBucket("SELL", "SELL (Short)", "SELL (Short)", classifications.filter((c) => c.type === "SELL")),
    buildBucket("BUY", "BUY (Long)", "BUY (Long)", classifications.filter((c) => c.type === "BUY")),
  ];

  const exitMap = new Map<TradeExitReason, TradeStrategyClassification[]>();
  for (const c of classifications) {
    const arr = exitMap.get(c.exitReason) ?? [];
    arr.push(c);
    exitMap.set(c.exitReason, arr);
  }
  const byExitReason = [...exitMap.entries()]
    .map(([key, items]) => {
      const lbl = EXIT_REASON_LABELS[key];
      return buildBucket(key, lbl.vi, lbl.en, items);
    })
    .sort((a, b) => b.trades - a.trades);

  const byEntryType = [
    buildBucket("fresh", "Lệnh mới (Fresh Setup)", "Fresh Setup", freshEntries),
    buildBucket("reentry", "Vào lại sau SL (<2h)", "Re-entry Post-SL (<2h)", reEntries),
  ];

  // Overall totals
  let grossWin = 0;
  let grossLoss = 0;
  let totalWins = 0;
  for (const c of classifications) {
    if (c.netPnl > 0.01) {
      totalWins++;
      grossWin += c.netPnl;
    } else if (c.netPnl < -0.01) {
      grossLoss += Math.abs(c.netPnl);
    }
  }
  const netPnl = Number((grossWin - grossLoss).toFixed(2));
  const winRate = Number(((totalWins / Math.max(1, classifications.length)) * 100).toFixed(1));
  const profitFactor =
    grossLoss > 0 ? Number((grossWin / grossLoss).toFixed(2)) : grossWin > 0 ? 99.99 : 0;

  const dominantStrategy = inferDominantIdentity({
    clusters,
    sizingDna,
    h1Buckets: byH1Alignment,
    dirBuckets: byDirection,
    killzoneBuckets: byKillzone,
    winRate,
  });

  // Strengths & Leaks insights
  const strengthsVi: string[] = [];
  const strengthsEn: string[] = [];
  const leaksVi: string[] = [];
  const leaksEn: string[] = [];

  if (sizingDna.fixedLotPct >= 70 && sizingDna.fixedSlPct >= 65) {
    strengthsVi.push(
      `Kỷ luật quản trị vốn cực cao: ${sizingDna.fixedLotPct}% lệnh dùng lot cố định ${sizingDna.dominantLot}L và ${sizingDna.fixedSlPct}% đặt SL cứng ~$${sizingDna.medianSlDistance} (tỷ lệ R:R kế hoạch 1:${sizingDna.medianPlannedRR}).`,
    );
    strengthsEn.push(
      `High sizing discipline: ${sizingDna.fixedLotPct}% fixed ${sizingDna.dominantLot}L volume and ${sizingDna.fixedSlPct}% fixed ~$${sizingDna.medianSlDistance} SL (planned 1:${sizingDna.medianPlannedRR} R:R).`,
    );
  }

  const alignedH1Bucket = byH1Alignment[0]!;
  const counterH1Bucket = byH1Alignment[1]!;
  if (alignedH1Bucket.netPnl > 0 && counterH1Bucket.netPnl < 0) {
    strengthsVi.push(
      `Lợi thế rõ ràng khi đánh thuận cấu trúc H1: ${alignedH1Bucket.trades} lệnh thuận H1 tạo ra +$${alignedH1Bucket.netPnl} (PF ${alignedH1Bucket.profitFactor}).`,
    );
    strengthsEn.push(
      `Clear H1 structure edge: ${alignedH1Bucket.trades} H1-aligned trades generated +$${alignedH1Bucket.netPnl} (PF ${alignedH1Bucket.profitFactor}).`,
    );
    leaksVi.push(
      `Rò rỉ từ lệnh ngược H1: ${counterH1Bucket.trades} lệnh ngược cấu trúc H1 đang âm $${counterH1Bucket.netPnl} (Winrate ${counterH1Bucket.winRate}%).`,
    );
    leaksEn.push(
      `Counter-H1 drag: ${counterH1Bucket.trades} counter-H1 trades netted $${counterH1Bucket.netPnl} (${counterH1Bucket.winRate}% WR).`,
    );
  }

  if (reEntries.length >= 3) {
    if (sizingDna.reEntryNetPnl < 0) {
      leaksVi.push(
        `Thói quen "bắn đúp" sau SL: ${reEntries.length} lệnh vào lại cùng chiều trong 2h sau lệnh thua làm mất $${Math.abs(sizingDna.reEntryNetPnl).toFixed(2)}, trong khi lệnh mới (Fresh) lãi +$${sizingDna.freshEntryNetPnl.toFixed(2)}.`,
      );
      leaksEn.push(
        `Post-SL re-entry leak: ${reEntries.length} same-direction re-entries within 2h after a loss cost $${Math.abs(sizingDna.reEntryNetPnl).toFixed(2)}, while fresh setups netted +$${sizingDna.freshEntryNetPnl.toFixed(2)}.`,
      );
    } else if (sizingDna.reEntryNetPnl > 50) {
      strengthsVi.push(
        `Kỹ năng "Sniper Re-entry" hiệu quả: ${reEntries.length} lệnh vào lại sau khi bị quét SL (<2h) đạt Net +$${sizingDna.reEntryNetPnl.toFixed(2)} (cao hơn nhóm lệnh mới +$${sizingDna.freshEntryNetPnl.toFixed(2)}).`,
      );
      strengthsEn.push(
        `Effective Second-Chance Re-entries: ${reEntries.length} post-SL re-entries (<2h) netted +$${sizingDna.reEntryNetPnl.toFixed(2)} (outperforming fresh setups at +$${sizingDna.freshEntryNetPnl.toFixed(2)}).`,
      );
    }
  }

  if (losersReachedOneRCount >= 3) {
    leaksVi.push(
      `Có ${losersReachedOneRCount} lệnh thua từng chạy đúng hướng >= +1R (MFE >= SL $${sizingDna.medianSlDistance}) nhưng không dời BE/chốt bớt nên quay đầu dính SL.`,
    );
    leaksEn.push(
      `${losersReachedOneRCount} losing trades reached >= +1R unrealized profit (MFE >= $${sizingDna.medianSlDistance} SL) before reversing to a loss.`,
    );
  }

  const worstKz = [...byKillzone].sort((a, b) => a.netPnl - b.netPnl)[0];
  if (worstKz && worstKz.netPnl < -40) {
    leaksVi.push(
      `Khung giờ rò rỉ nặng nhất là ${worstKz.labelVi}: ${worstKz.trades} lệnh, Net $${worstKz.netPnl} (WR ${worstKz.winRate}%).`,
    );
    leaksEn.push(
      `Weakest timing window is ${worstKz.labelEn}: ${worstKz.trades} trades, Net $${worstKz.netPnl} (${worstKz.winRate}% WR).`,
    );
  }

  return {
    symbol: dominantSymbol,
    brokerOffsetHours,
    totalTrades: classifications.length,
    candlesMatchedCount,
    netPnl,
    winRate,
    profitFactor,
    dominantStrategy,
    sizingDna,
    clusters,
    dimensions: {
      byKillzone,
      byH1Alignment,
      byDirection,
      byExitReason,
      byEntryType,
    },
    strengthsVi,
    strengthsEn,
    leaksVi,
    leaksEn,
    openPositions,
    trades: classifications,
  };
}
