import { z } from "zod";
import type { BacktestSessionBucket } from "@/lib/signals/price-action-backtester";

export const ALGO_TIMEFRAMES = ["m5", "m15", "m30", "h1", "h4"] as const;
export type AlgoTimeframe = (typeof ALGO_TIMEFRAMES)[number];

export const ALGO_HTF_TIMEFRAMES = ["none", "m15", "h1", "h4", "d1"] as const;
export type AlgoHtfTimeframe = (typeof ALGO_HTF_TIMEFRAMES)[number];

export const ALGO_SESSIONS = ["asia", "london", "ny_am", "ny_pm"] as const;
export type AlgoSessionBucket = BacktestSessionBucket;

export const ALGO_ENTRY_TRIGGERS = [
  "bos_pullback",
  "choch_reversal",
  "fvg_retest",
  "ob_retest",
  "liquidity_sweep_reversal",
  "engulfing_at_structure",
  "pinbar_rejection",
  "range_breakout_retest",
] as const;
export type AlgoEntryTriggerType = (typeof ALGO_ENTRY_TRIGGERS)[number];

export const ALGO_TRIGGER_META: Record<
  AlgoEntryTriggerType,
  {
    labelVi: string;
    labelEn: string;
    shortVi: string;
    shortEn: string;
    descriptionVi: string;
    descriptionEn: string;
  }
> = {
  bos_pullback: {
    labelVi: "BOS Pullback (Thuận cấu trúc)",
    labelEn: "BOS Pullback",
    shortVi: "BOS Pullback",
    shortEn: "BOS Pullback",
    descriptionVi: "Phá vỡ cấu trúc BOS rồi hồi về vùng giá chiết khấu/cao cấp xác nhận nến tiếp diễn.",
    descriptionEn: "Break of Structure followed by a pullback and continuation close.",
  },
  choch_reversal: {
    labelVi: "CHoCH Đảo chiều cấu trúc",
    labelEn: "CHoCH Reversal",
    shortVi: "CHoCH",
    shortEn: "CHoCH",
    descriptionVi: "Thay đổi tính chất cấu trúc (Change of Character) sau khi tạo đỉnh/đáy swing mới.",
    descriptionEn: "Change of Character structural shift against prior swing trend.",
  },
  fvg_retest: {
    labelVi: "FVG Retest (Khoảng trống giá)",
    labelEn: "FVG Retest",
    shortVi: "FVG Retest",
    shortEn: "FVG",
    descriptionVi: "Giá quay lại chạm hoặc lấp 50% Fair Value Gap chưa được mitigate.",
    descriptionEn: "Price retests an unmitigated Fair Value Gap edge or CE 50%.",
  },
  ob_retest: {
    labelVi: "Order Block Retest",
    labelEn: "Order Block Retest",
    shortVi: "OB Retest",
    shortEn: "OB",
    descriptionVi: "Giá hồi về khối lệnh tổ chức (Order Block) tạo ra xung lực phá cấu trúc.",
    descriptionEn: "Price mitigates an unmitigated institutional Order Block zone.",
  },
  liquidity_sweep_reversal: {
    labelVi: "Quét thanh khoản Đảo chiều",
    labelEn: "Liquidity Sweep Reversal",
    shortVi: "Sweep",
    shortEn: "Sweep",
    descriptionVi: "Râu nến quét qua đỉnh/đáy thanh khoản N phiên trước rồi đóng cửa rút chân vào trong.",
    descriptionEn: "Wick pierces prior N-bar liquidity high/low and closes back inside.",
  },
  engulfing_at_structure: {
    labelVi: "Nến Nhấn chìm tại Cấu trúc",
    labelEn: "Engulfing at Structure",
    shortVi: "Engulfing",
    shortEn: "Engulfing",
    descriptionVi: "Nến nhấn chìm thân lớn xác nhận xung lực tại vùng swing hoặc vùng hồi quy.",
    descriptionEn: "Strong engulfing candle confirming momentum near swing structure.",
  },
  pinbar_rejection: {
    labelVi: "Pinbar Từ chối giá",
    labelEn: "Pinbar Rejection",
    shortVi: "Pinbar",
    shortEn: "Pinbar",
    descriptionVi: "Nến rút râu dài từ chối vùng cực giá theo tỷ lệ râu/thân.",
    descriptionEn: "Long rejection wick pinbar signaling orderflow absorption.",
  },
  range_breakout_retest: {
    labelVi: "Phá vỡ Range & Retest",
    labelEn: "Range Breakout Retest",
    shortVi: "Breakout",
    shortEn: "Breakout",
    descriptionVi: "Phá vỡ biên tích lũy N nến rồi kiểm tra lại mép range và đóng cửa đi tiếp.",
    descriptionEn: "Breaks N-bar consolidation range, retests boundary, and closes in trend.",
  },
};

export const algoStrategySpecSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1).max(120),
  description: z.string().max(500).optional(),
  symbol: z.string().min(2).max(20).transform((s) => s.toUpperCase().trim()),
  timeframe: z.enum(ALGO_TIMEFRAMES),
  htfTimeframe: z.enum(ALGO_HTF_TIMEFRAMES).default("h1"),
  directionMode: z.enum(["both", "long_only", "short_only"]).default("both"),
  entry: z.object({
    trigger: z.enum(ALGO_ENTRY_TRIGGERS),
    swingLookback: z.number().int().min(3).max(50).default(12),
    fvgMinAtr: z.number().min(0.05).max(3).default(0.2),
    fvgEntryMode: z.enum(["edge", "ce50"]).default("edge"),
    sweepLookback: z.number().int().min(5).max(80).default(15),
    pinbarWickRatio: z.number().min(1.2).max(5).default(2.0),
    rangeLookback: z.number().int().min(8).max(80).default(20),
  }),
  filters: z.object({
    htfBiasAlignment: z.boolean().default(true),
    requireStructureConfirm: z.boolean().default(false),
    structureLookback: z.number().int().min(3).max(60).default(20),
    requireDisplacement: z.boolean().default(false),
    displacementAtr: z.number().min(0.5).max(3).default(1.0),
    discountPremiumZone: z.boolean().default(false),
    sessions: z.array(z.enum(ALGO_SESSIONS)).default([]),
    minAtrRatio: z.number().min(0).max(5).default(0.4),
    maxAtrRatio: z.number().min(0.5).max(10).default(3.5),
  }),
  exit: z.object({
    slMode: z.enum(["swing", "atr", "zone_edge"]).default("swing"),
    slAtrMult: z.number().min(0.5).max(6).default(1.5),
    slBufferAtr: z.number().min(0).max(2).default(0.25),
    tpRr: z.number().min(1.0).max(8.0).default(2.5),
    tp1Rr: z.number().min(0.5).max(4.0).nullable().default(1.0),
    tp1ClosePct: z.number().min(0).max(90).default(50),
    moveToBeAtTp1: z.boolean().default(true),
    maxHoldBars: z.number().int().min(5).max(500).default(96),
    riskPercent: z.number().min(0.1).max(5.0).default(0.5),
    cooldownBars: z.number().int().min(0).max(50).default(3),
  }),
});

export type AlgoStrategySpec = z.infer<typeof algoStrategySpecSchema>;

export const discoveryConfigSchema = z.object({
  symbol: z.string().min(2).max(20).transform((s) => s.toUpperCase().trim()),
  timeframe: z.enum(ALGO_TIMEFRAMES).default("m15"),
  htfTimeframe: z.enum(ALGO_HTF_TIMEFRAMES).default("h1"),
  barsCount: z.number().int().min(300).max(25000).default(3000),
  triggers: z.array(z.enum(ALGO_ENTRY_TRIGGERS)).min(1).default([...ALGO_ENTRY_TRIGGERS]),
  minTrades: z.number().int().min(5).max(200).default(15),
  maxDrawdownPct: z.number().min(1).max(50).default(12),
  minProfitFactor: z.number().min(0.8).max(5).default(1.2),
  riskPercent: z.number().min(0.1).max(3).default(0.5),
  searchDepth: z.enum(["fast", "balanced", "deep"]).default("balanced"),
});

export type DiscoveryConfig = z.infer<typeof discoveryConfigSchema>;

export interface AlgoBacktestTrade {
  id: number;
  direction: "buy" | "sell";
  trigger: AlgoEntryTriggerType;
  reason: string;
  entryIndex: number;
  entryTimestamp: number;
  entryPrice: number;
  stopLoss: number;
  takeProfit1: number | null;
  takeProfit2: number;
  exitIndex: number;
  exitTimestamp: number;
  exitPrice: number;
  exitReason: "tp2_hit" | "tp1_be_hit" | "stop_loss" | "time_stop" | "end_of_data";
  tp1Hit: boolean;
  pnlR: number;
  pnlUsd: number;
  maeR: number;
  mfeR: number;
  barsHeld: number;
  session: AlgoSessionBucket;
  balanceAfter: number;
}

export interface AlgoEquityPoint {
  timestamp: number;
  balance: number;
  drawdownPct: number;
  pnlR: number;
  split?: "is" | "oos";
}

export interface AlgoSessionStat {
  session: AlgoSessionBucket;
  tradesCount: number;
  winCount: number;
  winRatePct: number;
  totalPnlR: number;
  expectancyR: number;
}

export interface AlgoBacktestMetrics {
  totalTrades: number;
  winTrades: number;
  lossTrades: number;
  winRatePct: number;
  expectancyR: number;
  profitFactor: number;
  totalPnlR: number;
  totalPnlUsd: number;
  returnPct: number;
  initialBalance: number;
  finalBalance: number;
  maxDrawdownPct: number;
  maxDrawdownUsd: number;
  sqn: number;
  sharpeR: number;
  sortinoR: number;
  recoveryFactor: number;
  avgWinR: number;
  avgLossR: number;
  avgMaeR: number;
  avgMfeR: number;
  avgHoldBars: number;
  wilsonLowerPct: number;
  wilsonUpperPct: number;
  maxWinStreak: number;
  maxLossStreak: number;
}

export interface AlgoBacktestResult {
  symbol: string;
  timeframe: AlgoTimeframe;
  htfTimeframe: AlgoHtfTimeframe;
  totalCandles: number;
  spreadPoints: number;
  slippagePoints: number;
  metrics: AlgoBacktestMetrics;
  trades: AlgoBacktestTrade[];
  equityCurve: AlgoEquityPoint[];
  sessionBreakdown: AlgoSessionStat[];
  directionBreakdown: Array<{
    direction: "buy" | "sell";
    tradesCount: number;
    winRatePct: number;
    expectancyR: number;
    totalPnlR: number;
  }>;
}

export interface AlgoWalkForwardSummary {
  splitIndex: number;
  splitTimestamp: number;
  isCandles: number;
  oosCandles: number;
  inSample: AlgoBacktestMetrics;
  outOfSample: AlgoBacktestMetrics;
  oosRetentionRatio: number;
  overfitRisk: "low" | "medium" | "high";
}

export interface AlgoMonteCarloPoint {
  step: number;
  p5: number;
  p25: number;
  p50: number;
  p75: number;
  p95: number;
}

export interface AlgoMonteCarloResult {
  iterations: number;
  seed: number;
  medianReturnPct: number;
  p5ReturnPct: number;
  p95ReturnPct: number;
  medianMaxDdPct: number;
  p95MaxDdPct: number;
  p99MaxDdPct: number;
  profitProbPct: number;
  ruinProbPct: number;
  fanCurves: AlgoMonteCarloPoint[];
}

export interface DiscoveryCandidate {
  rank: number;
  compositeScore: number;
  strictMatch: boolean;
  spec: AlgoStrategySpec;
  fullMetrics: AlgoBacktestMetrics;
  walkForward: AlgoWalkForwardSummary;
  monteCarlo: AlgoMonteCarloResult | null;
}

export interface DiscoveryResult {
  symbol: string;
  timeframe: AlgoTimeframe;
  htfTimeframe: AlgoHtfTimeframe;
  totalCandles: number;
  evaluatedCount: number;
  isSurvivorsCount: number;
  oosSurvivorsCount: number;
  strictMatchesCount: number;
  elapsedMs: number;
  splitTimestamp: number;
  candidates: DiscoveryCandidate[];
}

export interface SavedAlgoStrategy {
  id: string;
  name: string;
  description: string;
  symbol: string;
  timeframe: AlgoTimeframe;
  htfTimeframe: AlgoHtfTimeframe;
  spec: AlgoStrategySpec;
  metrics: {
    returnPct: number;
    expectancyR: number;
    profitFactor: number;
    winRatePct: number;
    maxDrawdownPct: number;
    totalTrades: number;
    oosExpectancyR?: number;
    overfitRisk?: "low" | "medium" | "high";
  } | null;
  pinnedToTerminal: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AlgoDataCatalogItem {
  symbol: string;
  timeframes: Array<{
    timeframe: string;
    count: number;
  }>;
  totalCandles: number;
}

export function getAlgoPriceDecimals(symbol: string): number {
  const sym = symbol.toUpperCase().trim();
  if (
    sym.includes("XAU") ||
    sym.includes("XAG") ||
    sym.includes("BTC") ||
    sym.includes("ETH") ||
    sym.includes("SOL") ||
    sym.includes("NAS") ||
    sym.includes("US500") ||
    sym.includes("US30") ||
    sym.includes("GER40")
  ) {
    return 2;
  }
  if (sym.endsWith("JPY") && sym.length === 6) {
    return 3;
  }
  const fx = ["EUR", "GBP", "AUD", "NZD", "USD", "CAD", "CHF", "JPY"];
  if (sym.length === 6 && fx.some((c) => sym.startsWith(c)) && fx.some((c) => sym.endsWith(c))) {
    return 5;
  }
  return 2;
}

export function createDefaultStrategySpec(
  symbol = "XAUUSD",
  timeframe: AlgoTimeframe = "m15",
  htfTimeframe: AlgoHtfTimeframe = "h1",
): AlgoStrategySpec {
  return {
    name: `${symbol.toUpperCase()} London Sweep + HTF Bias`,
    description: "Quét thanh khoản đỉnh/đáy ngắn hạn thuận bias H1 trong phiên London & NY AM.",
    symbol: symbol.toUpperCase(),
    timeframe,
    htfTimeframe,
    directionMode: "both",
    entry: {
      trigger: "liquidity_sweep_reversal",
      swingLookback: 12,
      fvgMinAtr: 0.2,
      fvgEntryMode: "edge",
      sweepLookback: 15,
      pinbarWickRatio: 2.0,
      rangeLookback: 20,
    },
    filters: {
      htfBiasAlignment: true,
      requireStructureConfirm: false,
      structureLookback: 20,
      requireDisplacement: false,
      displacementAtr: 1.0,
      discountPremiumZone: false,
      sessions: ["london", "ny_am"],
      minAtrRatio: 0.4,
      maxAtrRatio: 3.5,
    },
    exit: {
      slMode: "swing",
      slAtrMult: 1.5,
      slBufferAtr: 0.25,
      tpRr: 2.5,
      tp1Rr: 1.0,
      tp1ClosePct: 50,
      moveToBeAtTp1: true,
      maxHoldBars: 96,
      riskPercent: 0.5,
      cooldownBars: 3,
    },
  };
}

export const ALGO_PRESET_STRATEGIES: Array<{
  id: string;
  labelVi: string;
  labelEn: string;
  build: (symbol: string, timeframe: AlgoTimeframe, htfTimeframe: AlgoHtfTimeframe) => AlgoStrategySpec;
}> = [
  {
    id: "preset_sweep_htf",
    labelVi: "Quét thanh khoản + HTF Bias",
    labelEn: "Liquidity Sweep + HTF Bias",
    build: (symbol, timeframe, htfTimeframe) => createDefaultStrategySpec(symbol, timeframe, htfTimeframe),
  },
  {
    id: "preset_fvg_ict",
    labelVi: "ICT FVG Retest + Discount/Premium",
    labelEn: "ICT FVG Retest + Discount/Premium",
    build: (symbol, timeframe, htfTimeframe) => ({
      name: `${symbol.toUpperCase()} ICT FVG Retest`,
      description: "Vào lệnh khi giá hồi về FVG trong vùng Discount/Premium thuận cấu trúc HTF.",
      symbol: symbol.toUpperCase(),
      timeframe,
      htfTimeframe,
      directionMode: "both",
      entry: {
        trigger: "fvg_retest",
        swingLookback: 12,
        fvgMinAtr: 0.25,
        fvgEntryMode: "edge",
        sweepLookback: 15,
        pinbarWickRatio: 2.0,
        rangeLookback: 20,
      },
      filters: {
        htfBiasAlignment: true,
        requireStructureConfirm: true,
        structureLookback: 24,
        requireDisplacement: false,
        displacementAtr: 1.0,
        discountPremiumZone: true,
        sessions: ["london", "ny_am"],
        minAtrRatio: 0.45,
        maxAtrRatio: 3.2,
      },
      exit: {
        slMode: "zone_edge",
        slAtrMult: 1.4,
        slBufferAtr: 0.25,
        tpRr: 2.5,
        tp1Rr: 1.0,
        tp1ClosePct: 50,
        moveToBeAtTp1: true,
        maxHoldBars: 96,
        riskPercent: 0.5,
        cooldownBars: 3,
      },
    }),
  },
  {
    id: "preset_ob_bos",
    labelVi: "Order Block + BOS Pullback",
    labelEn: "Order Block + BOS Pullback",
    build: (symbol, timeframe, htfTimeframe) => ({
      name: `${symbol.toUpperCase()} OB Retest + BOS`,
      description: "Hồi về Order Block chưa mitigate sau cú BOS xác nhận xu hướng.",
      symbol: symbol.toUpperCase(),
      timeframe,
      htfTimeframe,
      directionMode: "both",
      entry: {
        trigger: "ob_retest",
        swingLookback: 12,
        fvgMinAtr: 0.2,
        fvgEntryMode: "edge",
        sweepLookback: 15,
        pinbarWickRatio: 2.0,
        rangeLookback: 20,
      },
      filters: {
        htfBiasAlignment: true,
        requireStructureConfirm: true,
        structureLookback: 20,
        requireDisplacement: false,
        displacementAtr: 1.0,
        discountPremiumZone: false,
        sessions: ["london", "ny_am"],
        minAtrRatio: 0.4,
        maxAtrRatio: 3.5,
      },
      exit: {
        slMode: "zone_edge",
        slAtrMult: 1.5,
        slBufferAtr: 0.3,
        tpRr: 2.0,
        tp1Rr: 1.0,
        tp1ClosePct: 50,
        moveToBeAtTp1: true,
        maxHoldBars: 96,
        riskPercent: 0.5,
        cooldownBars: 4,
      },
    }),
  },
  {
    id: "preset_choch_reversal",
    labelVi: "CHoCH Đảo chiều Phiên NY AM",
    labelEn: "NY AM CHoCH Reversal",
    build: (symbol, timeframe, htfTimeframe) => ({
      name: `${symbol.toUpperCase()} CHoCH Reversal`,
      description: "Bắt điểm chuyển đổi cấu trúc CHoCH với xung lực mạnh tại đầu phiên Mỹ.",
      symbol: symbol.toUpperCase(),
      timeframe,
      htfTimeframe,
      directionMode: "both",
      entry: {
        trigger: "choch_reversal",
        swingLookback: 10,
        fvgMinAtr: 0.2,
        fvgEntryMode: "edge",
        sweepLookback: 15,
        pinbarWickRatio: 2.0,
        rangeLookback: 20,
      },
      filters: {
        htfBiasAlignment: false,
        requireStructureConfirm: false,
        structureLookback: 18,
        requireDisplacement: true,
        displacementAtr: 0.9,
        discountPremiumZone: false,
        sessions: ["london", "ny_am"],
        minAtrRatio: 0.5,
        maxAtrRatio: 3.5,
      },
      exit: {
        slMode: "swing",
        slAtrMult: 1.5,
        slBufferAtr: 0.25,
        tpRr: 2.5,
        tp1Rr: 1.2,
        tp1ClosePct: 50,
        moveToBeAtTp1: true,
        maxHoldBars: 80,
        riskPercent: 0.5,
        cooldownBars: 4,
      },
    }),
  },
  {
    id: "preset_range_breakout",
    labelVi: "Range Breakout Retest",
    labelEn: "Range Breakout Retest",
    build: (symbol, timeframe, htfTimeframe) => ({
      name: `${symbol.toUpperCase()} Range Breakout Retest`,
      description: "Phá vỡ hộp tích lũy 20 nến, kiểm tra lại mép hộp và đóng cửa tiếp diễn.",
      symbol: symbol.toUpperCase(),
      timeframe,
      htfTimeframe,
      directionMode: "both",
      entry: {
        trigger: "range_breakout_retest",
        swingLookback: 12,
        fvgMinAtr: 0.2,
        fvgEntryMode: "edge",
        sweepLookback: 15,
        pinbarWickRatio: 2.0,
        rangeLookback: 20,
      },
      filters: {
        htfBiasAlignment: true,
        requireStructureConfirm: false,
        structureLookback: 20,
        requireDisplacement: false,
        displacementAtr: 0.85,
        discountPremiumZone: false,
        sessions: [],
        minAtrRatio: 0.45,
        maxAtrRatio: 3.5,
      },
      exit: {
        slMode: "atr",
        slAtrMult: 1.5,
        slBufferAtr: 0.2,
        tpRr: 2.0,
        tp1Rr: 1.0,
        tp1ClosePct: 50,
        moveToBeAtTp1: true,
        maxHoldBars: 72,
        riskPercent: 0.5,
        cooldownBars: 4,
      },
    }),
  },
];
