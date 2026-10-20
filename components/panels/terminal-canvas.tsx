"use client";

import { useMemo, useState, useEffect, lazy, Suspense } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { useDefaultLayout } from "react-resizable-panels";
import { OpenPositionsTable } from "@/components/mt5/open-positions-table";
import { HistoryTradesTable } from "@/components/mt5/history-trades-table";
import { analyzePriceAction } from "@/lib/forex/price-action";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type {
  DeskSeriesResponse,
  DeskSmcResponse,
  DeskSessionResponse,
} from "@/lib/desk";
import type { Mt5Position, Mt5AccountSummary, Mt5HistoryTrade } from "@/lib/mt5/types";
import type { TradingBox, TradingCandle, TradingLevel } from "@/components/charts/trading-chart";
import { LiquidScorecardHud } from "@/components/desk/liquid-scorecard-hud";
import {
  derivePriceActionScorecard,
  type PriceActionScorecardResult,
} from "@/lib/forex/price-action-scorecard";
import { FOREX_PAIRS } from "@/lib/forex/instruments";
import {
  CandlestickChartIcon,
  ChevronDownIcon,
  LayersIcon,
  HistoryIcon,
  SearchIcon,
  ShieldCheckIcon,
} from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  IndicatorToggles,
  type IndicatorVisibility,
  DEFAULT_INDICATORS,
} from "@/components/desk/indicator-toggles";
import {
  loadIndicatorPrefs,
  saveIndicatorPrefs,
} from "@/lib/desk/indicator-profiles";
const LazyTradingChart = lazy(() =>
  import("@/components/charts/trading-chart").then((m) => ({
    default: m.TradingChart,
  })),
);

function TradingChart(props: React.ComponentProps<typeof LazyTradingChart>) {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center h-full w-full bg-card/20 rounded-xl text-muted-foreground text-xs">
          Đang tải biểu đồ kỹ thuật...
        </div>
      }
    >
      <LazyTradingChart {...props} />
    </Suspense>
  );
}

type BottomTab = "positions" | "history" | "scorecard";

type TerminalCanvasProps = {
  symbol?: string;
  timeframe?: string;
  className?: string;
};

type Mt5AccountResponse = {
  account?: Mt5AccountSummary;
  positions?: Mt5Position[];
  history?: Mt5HistoryTrade[];
  connected?: boolean;
};

const PANEL_IDS = ["chart", "bottom"];

// SSR-safe storage: server không có localStorage (TanStack Start SSR),
// useDefaultLayout đọc ngay trong render → shim no-op trên server.
const layoutStorage = {
  getItem(key: string): string | null {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(key);
  },
  setItem(key: string, value: string): void {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(key, value);
  },
};

const INSTRUMENT_CATEGORIES: Record<string, string> = {
  XAUUSD: "Metals",
  XAGUSD: "Metals",
  BTCUSD: "Crypto",
  ETHUSD: "Crypto",
  NAS100: "Indices",
  US30: "Indices",
  US500: "Indices",
  GER40: "Indices",
  UK100: "Indices",
  JPN225: "Indices",
  USIDX: "Indices",
  XTIUSD: "Commodities",
  XBRUSD: "Commodities",
};

const ALL_SYMBOLS = Object.values(FOREX_PAIRS).map((p) => ({
  symbol: p.symbol,
  name: p.label,
  cat: INSTRUMENT_CATEGORIES[p.symbol] ?? "Forex",
}));
const TIMEFRAMES = [
  { id: "m1", label: "M1" },
  { id: "m5", label: "M5" },
  { id: "m15", label: "M15" },
  { id: "h1", label: "H1" },
  { id: "h4", label: "H4" },
  { id: "d1", label: "D1" },
];

export function TerminalCanvas({
  symbol: propSymbol,
  timeframe: propTimeframe,
  className,
}: TerminalCanvasProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const searchParams = useMemo(
    () => new URLSearchParams(location.searchStr),
    [location.searchStr],
  );
  const symbol = (
    propSymbol || searchParams?.get("symbol") || "XAUUSD"
  ).toUpperCase();
  const timeframe = (
    propTimeframe ||
    searchParams?.get("tf") ||
    searchParams?.get("timeframe") ||
    "h1"
  ).toLowerCase();

  const [activeBottomTab, setActiveBottomTab] = useState<BottomTab>("positions");
  const [symbolPopoverOpen, setSymbolPopoverOpen] = useState(false);
  const [symbolSearch, setSymbolSearch] = useState("");
  const [tfPopoverOpen, setTfPopoverOpen] = useState(false);
  const [indicators, setIndicators] =
    useState<IndicatorVisibility>(DEFAULT_INDICATORS);

  useEffect(() => {
    setIndicators(loadIndicatorPrefs());
  }, []);

  const handleIndicatorsChange = (next: IndicatorVisibility) => {
    setIndicators(next);
    saveIndicatorPrefs(next);
  };

  const filteredSymbols = useMemo(() => {
    const q = symbolSearch.trim().toLowerCase();
    if (!q) return ALL_SYMBOLS;
    return ALL_SYMBOLS.filter(
      (s) =>
        s.symbol.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.cat.toLowerCase().includes(q)
    );
  }, [symbolSearch]);

  const handleSymbolChange = (newSymbol: string) => {
    navigate({
      to: ".",
      search: (prev: any) => {
        const next = {
          ...prev,
          symbol: newSymbol.toUpperCase(),
          tf: timeframe,
        };
        delete next.timeframe;
        return next;
      },
    });
    setSymbolPopoverOpen(false);
    setSymbolSearch("");
  };

  // P2 gate: layout persistence. react-resizable-panels owns the
  // localStorage key ("react-resizable-panels:desk-terminal-layout") and only
  // writes after real user drags/keyboard resizes.
  const { defaultLayout, onLayoutChanged } = useDefaultLayout({
    id: "desk-terminal-layout",
    panelIds: PANEL_IDS,
    storage: layoutStorage,
    onlySaveAfterUserInteractions: true,
  });

  const handleTimeframeChange = (newTf: string) => {
    const cleanTf = newTf.toLowerCase();
    navigate({
      to: ".",
      search: (prev: any) => {
        const next = { ...prev, symbol, tf: cleanTf };
        delete next.timeframe;
        return next;
      },
    });
  };

  // Fetch candle series
  const refreshIntervalMs =
    timeframe === "m5"  ? 180_000
    : timeframe === "m15" ? 300_000
    : timeframe === "m30" ? 600_000
    : 900_000;

  const { data: seriesData, loading: chartLoading } = useDeskFetch<DeskSeriesResponse>(
    `/api/desk/series?symbol=${symbol}&timeframe=${timeframe}`,
    { refreshIntervalMs }
  );

  // Fetch SMC structure for the insight tab
  const { data: smcData, loading: smcLoading } = useDeskFetch<DeskSmcResponse>(
    `/api/desk/smc?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}`,
    { refreshIntervalMs }
  );

  // Fetch session state for the killzone chip
  const { data: sessionData } = useDeskFetch<DeskSessionResponse>(
    "/api/desk/session",
    { refreshIntervalMs: 30_000 }
  );

  // Fetch MT5 live account + positions through the shared hook
  // (auto-refresh, abort-on-unmount, request de-dup) — replaces the
  // hand-rolled setInterval + mock fallback from P1.
  const { data: mt5Data } = useDeskFetch<Mt5AccountResponse>(
    "/api/mt5/account",
    { refreshIntervalMs: 5_000, autoRefresh: true }
  );
  const positions = mt5Data?.positions ?? [];
  const history = mt5Data?.history ?? [];
  const account = mt5Data?.account;

  // Lọc vị thế khớp với mã symbol hiện tại trên biểu đồ
  const currentSymbolPositions = useMemo(() => {
    return positions.filter(
      (p) => p.symbol.toUpperCase() === symbol.toUpperCase()
    );
  }, [positions, symbol]);

  // Đường giá vào lệnh (Entry), Cắt lỗ (SL), Chốt lời (TP) hiển thị trên biểu đồ
  const positionLevels: TradingLevel[] = useMemo(() => {
    const levels: TradingLevel[] = [];
    for (const pos of currentSymbolPositions) {
      const isBuy = pos.type === "BUY";
      // Đường giá vào lệnh (Entry Level) - đường liền nét nổi bật
      levels.push({
        price: pos.openPrice,
        title: `${pos.type} #${pos.ticket} (${pos.volume}L)`,
        color: isBuy ? "#10b981" : "#f43f5e",
        dashed: false,
      });
      // Đường Cắt lỗ (SL) - đường nét đứt đỏ
      if (pos.sl && pos.sl > 0) {
        levels.push({
          price: pos.sl,
          title: `SL #${pos.ticket}`,
          color: "#f43f5e",
          dashed: true,
        });
      }
      // Đường Chốt lời (TP) - đường nét đứt xanh
      if (pos.tp && pos.tp > 0) {
        levels.push({
          price: pos.tp,
          title: `TP #${pos.ticket}`,
          color: "#10b981",
          dashed: true,
        });
      }
    }
    return levels;
  }, [currentSymbolPositions]);


  const killzoneLabel = useMemo(() => {
    const active = sessionData?.killzones?.[0]?.label;
    if (active) return active;
    if (sessionData?.isClosed) return "Thị trường đóng";
    return "Giờ giữa phiên";
  }, [sessionData]);
  const candles: TradingCandle[] = (seriesData?.candle?.data ?? [])
    .filter(
      (d) =>
        d != null &&
        typeof d.time === "number" &&
        Number.isFinite(d.time) &&
        typeof d.open === "number" &&
        typeof d.high === "number" &&
        typeof d.low === "number" &&
        typeof d.close === "number"
    )
    .map((d) => ({
      time: d.time as number,
      open: d.open,
      high: d.high,
      low: d.low,
      close: d.close,
    }));

  const decimals = seriesData?.snapshot?.decimals ?? 2;
  // Phân tích Price Action trực tiếp từ chuỗi nến hiện tại
  const priceActionAnalysis = useMemo(() => {
    if (candles && candles.length >= 5) {
      return analyzePriceAction(candles, decimals);
    }
    return null;
  }, [candles, decimals]);

  const trend = seriesData?.snapshot?.trend;
  const bias = trend === "up" ? "bullish" : trend === "down" ? "bearish" : "neutral";
  const atr = seriesData?.indicators?.atr?.value;

  // 1. Structure & Bias Chip (Mục 3.2 Playbook)
  const structureBias = useMemo(() => {
    const lastStruct = smcData?.structure?.[smcData.structure.length - 1];
    if (lastStruct) {
      if (lastStruct.direction === "bull") return { text: "HH-HL BULLISH", type: "bull" as const };
      if (lastStruct.direction === "bear") return { text: "LH-LL BEARISH", type: "bear" as const };
    }
    if (bias === "bullish") return { text: "HH-HL BULLISH", type: "bull" as const };
    if (bias === "bearish") return { text: "LH-LL BEARISH", type: "bear" as const };
    return { text: "RANGE / EQ", type: "neutral" as const };
  }, [smcData, bias]);

  // 2. Nearest Liquidity Chip (Mục 4.4 Playbook)
  const nearestLiquidity = useMemo(() => {
    if (smcData?.drawOnLiquidity?.bsl) {
      const bsl = smcData.drawOnLiquidity.bsl;
      return `BSL ${bsl.level.toFixed(decimals)} Chưa Lấy`;
    }
    if (smcData?.drawOnLiquidity?.ssl) {
      const ssl = smcData.drawOnLiquidity.ssl;
      return `SSL ${ssl.level.toFixed(decimals)} Chưa Lấy`;
    }
    if (smcData?.liquidity && smcData.liquidity.length > 0) {
      const l = smcData.liquidity[0];
      const type = l.side === "buy_side" ? "BSL" : "SSL";
      return `${type} ${l.level.toFixed(decimals)} ${l.swept ? "Quét" : "Chưa Lấy"}`;
    }
    return "Thanh khoản: Chờ xác nhận";
  }, [smcData, decimals]);

  // 3. ATR Volatility Chip (Mục 2.3 Playbook: Nén / Bình thường / Displacement)
  const atrVolatility = useMemo(() => {
    if (!atr || candles.length === 0) return { label: "ATR: —", rel: 1, type: "normal" as const };
    const lastBar = candles[candles.length - 1];
    const range = Math.abs(lastBar.high - lastBar.low);
    const rel = range / atr;
    if (rel < 0.5) return { label: `Nén (<0.5 ATR: ${rel.toFixed(2)}x)`, rel, type: "compressed" as const };
    if (rel > 1.2) return { label: `Displacement (>1.2 ATR: ${rel.toFixed(2)}x)`, rel, type: "displacement" as const };
    return { label: `Bình thường (${rel.toFixed(2)}x ATR)`, rel, type: "normal" as const };
  }, [atr, candles]);

  // 4. Killzone & Silver Bullet Chip
  const sessionBadge = useMemo(() => {
    const isSb = sessionData?.silverBullets?.some((sb: { active: boolean }) => sb.active);
    if (isSb) return { text: "Silver Bullet", active: true, isSb: true };
    const activeKz = sessionData?.killzones?.[0]?.label;
    if (activeKz) return { text: `Killzone: ${activeKz}`, active: true, isSb: false };
    if (sessionData?.isClosed) return { text: "Thị trường đóng", active: false, isSb: false };
    return { text: "Giữa phiên ICT", active: false, isSb: false };
  }, [sessionData]);

  // 5. SMC Boxes (FVG & Order Block Optics) for TradingChart
  const chartBoxes: TradingBox[] = useMemo(() => {
    if (!smcData) return [];
    const boxes: TradingBox[] = [];

    const toSec = (ts?: number) => {
      if (!ts) return undefined;
      return ts > 1e11 ? Math.floor(ts / 1000) : ts;
    };

    const currentPrice =
      smcData?.last ??
      seriesData?.snapshot?.last ??
      (candles.length > 0 ? candles[candles.length - 1]?.close : 0) ??
      0;

    const byPriceProximity = <T extends { top: number; bottom: number }>(a: T, b: T) => {
      if (!currentPrice) return 0;
      return (
        Math.abs((a.top + a.bottom) / 2 - currentPrice) -
        Math.abs((b.top + b.bottom) / 2 - currentPrice)
      );
    };

    // FVG Zones (BISI / SIBI) with Consequent Encroachment (50% CE)
    if (indicators.fvg && smcData.fvg) {
      const activeFvgs = smcData.fvg
        .filter((f) => !f.mitigated)
        .sort(byPriceProximity)
        .slice(0, 3);
      const mitigatedFvgs = smcData.fvg
        .filter((f) => f.mitigated)
        .sort((a, b) => (b.mitigatedTimestamp ?? b.timestamp ?? 0) - (a.mitigatedTimestamp ?? a.timestamp ?? 0))
        .slice(0, 1);

      for (let i = 0; i < activeFvgs.length; i++) {
        const f = activeFvgs[i];
        const isBull = f.direction === "bull";
        boxes.push({
          id: `fvg-act-${i}-${f.top}-${f.bottom}`,
          top: f.top,
          bottom: f.bottom,
          startTime: toSec(f.timestamp),
          endTime: toSec(f.mitigatedTimestamp),
          startBarIndex: f.index,
          extendRight: true,
          color: isBull ? "rgba(0, 223, 129, 0.12)" : "rgba(244, 63, 94, 0.12)",
          borderColor: isBull ? "rgba(0, 223, 129, 0.55)" : "rgba(244, 63, 94, 0.55)",
          label: isBull ? "+FVG (BISI)" : "-FVG (SIBI)",
          midline: true,
          midlineColor: isBull ? "rgba(0, 223, 129, 0.85)" : "rgba(244, 63, 94, 0.85)",
          midlineLabel: "CE 50%",
          dashed: false,
          glassStyle: true,
          kind: "fvg",
        });
      }

      for (let i = 0; i < mitigatedFvgs.length; i++) {
        const f = mitigatedFvgs[i];
        const isBull = f.direction === "bull";
        boxes.push({
          id: `fvg-mit-${i}-${f.top}-${f.bottom}`,
          top: f.top,
          bottom: f.bottom,
          startTime: toSec(f.timestamp),
          endTime: toSec(f.mitigatedTimestamp),
          startBarIndex: f.index,
          extendRight: false,
          color: isBull ? "rgba(0, 223, 129, 0.05)" : "rgba(244, 63, 94, 0.05)",
          borderColor: isBull ? "rgba(0, 223, 129, 0.25)" : "rgba(244, 63, 94, 0.25)",
          label: isBull ? "+FVG (Mitigated)" : "-FVG (Mitigated)",
          midline: true,
          midlineColor: isBull ? "rgba(0, 223, 129, 0.4)" : "rgba(244, 63, 94, 0.4)",
          midlineLabel: "CE 50%",
          dashed: true,
          glassStyle: true,
          kind: "fvg",
        });
      }
    }

    // Order Blocks & Breakers with Mean Threshold (50% MT)
    if (indicators.ob && smcData.orderBlocks) {
      const activeObs = smcData.orderBlocks
        .filter((ob) => ob.status === "active" && !ob.isBreaker)
        .sort(byPriceProximity)
        .slice(0, 2);
      const breakerObs = smcData.orderBlocks
        .filter((ob) => ob.isBreaker || ob.status === "breaker")
        .sort(byPriceProximity)
        .slice(0, 1);
      const mitigatedObs = smcData.orderBlocks
        .filter((ob) => (ob.status === "mitigated" || ob.status === "invalidated") && !ob.isBreaker)
        .sort((a, b) => (b.mitigatedTimestamp ?? b.timestamp ?? 0) - (a.mitigatedTimestamp ?? a.timestamp ?? 0))
        .slice(0, 1);

      for (let i = 0; i < activeObs.length; i++) {
        const ob = activeObs[i];
        const isBull = ob.direction === "bull";
        boxes.push({
          id: `ob-act-${i}-${ob.top}-${ob.bottom}`,
          top: ob.top,
          bottom: ob.bottom,
          startTime: toSec(ob.timestamp),
          endTime: toSec(ob.mitigatedTimestamp),
          startBarIndex: ob.index,
          extendRight: true,
          color: isBull ? "rgba(16, 185, 129, 0.14)" : "rgba(239, 68, 68, 0.14)",
          borderColor: isBull ? "rgba(16, 185, 129, 0.6)" : "rgba(239, 68, 68, 0.6)",
          label: isBull ? "+OB" : "-OB",
          midline: true,
          midlineColor: isBull ? "rgba(16, 185, 129, 0.85)" : "rgba(239, 68, 68, 0.85)",
          midlineLabel: "MT 50%",
          dashed: false,
          glassStyle: true,
          kind: "ob",
        });
      }

      for (let i = 0; i < breakerObs.length; i++) {
        const ob = breakerObs[i];
        boxes.push({
          id: `ob-brk-${i}-${ob.top}-${ob.bottom}`,
          top: ob.top,
          bottom: ob.bottom,
          startTime: toSec(ob.timestamp),
          endTime: toSec(ob.mitigatedTimestamp),
          startBarIndex: ob.index,
          extendRight: true,
          color: "rgba(168, 85, 247, 0.12)",
          borderColor: "rgba(168, 85, 247, 0.6)",
          label: "Breaker Block",
          midline: true,
          midlineColor: "rgba(168, 85, 247, 0.85)",
          midlineLabel: "MT 50%",
          dashed: true,
          glassStyle: true,
          kind: "breaker",
        });
      }

      for (let i = 0; i < mitigatedObs.length; i++) {
        const ob = mitigatedObs[i];
        const isBull = ob.direction === "bull";
        boxes.push({
          id: `ob-mit-${i}-${ob.top}-${ob.bottom}`,
          top: ob.top,
          bottom: ob.bottom,
          startTime: toSec(ob.timestamp),
          endTime: toSec(ob.mitigatedTimestamp),
          startBarIndex: ob.index,
          extendRight: false,
          color: isBull ? "rgba(16, 185, 129, 0.05)" : "rgba(239, 68, 68, 0.05)",
          borderColor: isBull ? "rgba(16, 185, 129, 0.25)" : "rgba(239, 68, 68, 0.25)",
          label: isBull ? "+OB (Mitigated)" : "-OB (Mitigated)",
          midline: true,
          midlineColor: isBull ? "rgba(16, 185, 129, 0.4)" : "rgba(239, 68, 68, 0.4)",
          midlineLabel: "MT 50%",
          dashed: true,
          glassStyle: true,
          kind: "ob",
        });
      }
    }

    return boxes;
  }, [smcData, indicators.fvg, indicators.ob, seriesData?.snapshot?.last, candles]);

  // 6. SMC Levels: Dealing Range Equilibrium (50% EQ) and Liquidity Targets
  const chartLevels: TradingLevel[] = useMemo(() => {
    const levels: TradingLevel[] = [];
    if (indicators.range && smcData?.premiumDiscount) {
      levels.push({
        price: smcData.premiumDiscount.equilibrium,
        title: "50% EQ (Cân Bằng)",
        color: "rgba(255, 255, 255, 0.45)",
        dashed: true,
      });
      if (smcData.premiumDiscount.levels) {
        levels.push({
          price: smcData.premiumDiscount.levels.ote618,
          title: "OTE 0.618",
          color: "rgba(245, 158, 11, 0.6)",
          dashed: true,
        });
        levels.push({
          price: smcData.premiumDiscount.levels.ote705,
          title: "OTE 0.705",
          color: "rgba(245, 158, 11, 0.85)",
          dashed: true,
        });
      }
    }

    if (indicators.liq && smcData?.drawOnLiquidity?.bsl) {
      levels.push({
        price: smcData.drawOnLiquidity.bsl.level,
        title: `BSL ${smcData.drawOnLiquidity.bsl.description || ""}`,
        color: "rgba(244, 63, 94, 0.75)",
        dashed: true,
      });
    }
    if (indicators.liq && smcData?.drawOnLiquidity?.ssl) {
      levels.push({
        price: smcData.drawOnLiquidity.ssl.level,
        title: `SSL ${smcData.drawOnLiquidity.ssl.description || ""}`,
        color: "rgba(16, 185, 129, 0.75)",
        dashed: true,
      });
    }

    return levels;
  }, [smcData, indicators.range, indicators.liq]);

  // Gộp các mức SMC/Pivot cùng các đường vị thế thực tế
  const combinedLevels = useMemo(() => {
    return [...chartLevels, ...positionLevels];
  }, [chartLevels, positionLevels]);

  // 7. 9-Point Scorecard (Mục 9.2 Playbook)
  const scorecardResult = useMemo(() => {
    const lastStruct = smcData?.structure?.[smcData.structure.length - 1];
    const mtf = smcData?.mtf;
    const paBias = priceActionAnalysis?.structure?.bias;
    const currentPrice =
      smcData?.last ??
      seriesData?.snapshot?.last ??
      (candles.length > 0 ? candles[candles.length - 1]?.close : 0) ??
      0;

    // 1. Xác định hướng tín hiệu chuẩn xác theo Timeframe đang chọn
    let direction: "buy" | "sell" | "wait" = "wait";
    if (mtf?.confluence === "aligned_bear") {
      direction = "sell";
    } else if (mtf?.confluence === "aligned_bull") {
      direction = "buy";
    } else if (mtf?.ltfBias === "bearish") {
      direction = "sell";
    } else if (mtf?.ltfBias === "bullish") {
      direction = "buy";
    } else if (lastStruct?.direction === "bear") {
      direction = "sell";
    } else if (lastStruct?.direction === "bull") {
      direction = "buy";
    } else if (paBias === "bearish") {
      direction = "sell";
    } else if (paBias === "bullish") {
      direction = "buy";
    } else if (bias === "bearish") {
      direction = "sell";
    } else if (bias === "bullish") {
      direction = "buy";
    }

    // 2. Tính toán thông số vào lệnh cụ thể (Entry, SL, TP, R:R, Tên mô hình)
    let setupName = "Thị trường đi ngang / Chờ phá vỡ cấu trúc";
    let entryPrice: number | undefined = undefined;
    let stopLoss: number | undefined = undefined;
    let takeProfit: number | undefined = undefined;
    let riskRewardRatio = 2.2;

    if (currentPrice > 0 && direction !== "wait") {
      entryPrice = currentPrice;
      const atrBuffer = atr && atr > 0 ? atr : currentPrice * 0.003;

      if (direction === "sell") {
        setupName = lastStruct
          ? `Bearish ${lastStruct.type.toUpperCase()}${lastStruct.hasFvg ? " + FVG" : ""}`
          : "Bearish Breakdown Continuation";

        // Stop loss: recent swing high or structural resistance
        const structHigh = lastStruct && lastStruct.level > currentPrice ? lastStruct.level : null;
        stopLoss = structHigh
          ? Number((structHigh + atrBuffer * 0.2).toFixed(decimals))
          : Number((currentPrice + atrBuffer * 1.5).toFixed(decimals));

        // Take profit: SSL liquidity or 2.5R projection
        const sslTarget = smcData?.drawOnLiquidity?.ssl?.level;
        if (sslTarget && sslTarget < currentPrice) {
          takeProfit = Number(sslTarget.toFixed(decimals));
        } else {
          const slDistance = Math.abs(stopLoss - entryPrice);
          takeProfit = Number((currentPrice - slDistance * 2.5).toFixed(decimals));
        }
      } else {
        setupName = lastStruct
          ? `Bullish ${lastStruct.type.toUpperCase()}${lastStruct.hasFvg ? " + FVG" : ""}`
          : "Bullish Breakout Continuation";

        // Stop loss: recent swing low or structural support
        const structLow = lastStruct && lastStruct.level < currentPrice ? lastStruct.level : null;
        stopLoss = structLow
          ? Number((structLow - atrBuffer * 0.2).toFixed(decimals))
          : Number((currentPrice - atrBuffer * 1.5).toFixed(decimals));

        // Take profit: BSL liquidity or 2.5R projection
        const bslTarget = smcData?.drawOnLiquidity?.bsl?.level;
        if (bslTarget && bslTarget > currentPrice) {
          takeProfit = Number(bslTarget.toFixed(decimals));
        } else {
          const slDistance = Math.abs(entryPrice - stopLoss);
          takeProfit = Number((currentPrice + slDistance * 2.5).toFixed(decimals));
        }
      }

      const risk = Math.abs(entryPrice - stopLoss);
      const reward = Math.abs(takeProfit - entryPrice);
      if (risk > 0) {
        riskRewardRatio = Number((reward / risk).toFixed(1));
      }
    }

    return derivePriceActionScorecard(
      {
        last: currentPrice,
        priceAction: priceActionAnalysis,
        smc: smcData,
        sessions: sessionData
          ? {
              activeKillzones: sessionData.killzones.map((k: { label: string }) => k.label),
              silverBulletActive: sessionData.silverBullets.some((sb: { active: boolean }) => sb.active),
            }
          : null,
      },
      direction,
      riskRewardRatio,
      {
        setupName,
        entryPrice,
        stopLoss,
        takeProfit,
      }
    );
  }, [smcData, seriesData, sessionData, priceActionAnalysis, candles, decimals, bias, atr]);

  return (
    <div
      className={cn(
        "liquid-glass-panel h-full w-full overflow-hidden flex flex-col rounded-xl",
        className
      )}
    >
      <ResizablePanelGroup
        orientation="vertical"
        className="h-full w-full"
        defaultLayout={defaultLayout}
        onLayoutChanged={onLayoutChanged}
      >
        {/* TẦNG 1: TRADING CHART (>= 58%) */}
        <ResizablePanel
          id="chart"
          defaultSize={62}
          minSize={40}
          className="flex flex-col min-h-0"
        >
          {/* Header Bar với 3 Chip tinh gọn (Bias, ATR, Killzone) & Timeframe Selector */}
          {/* Header Bar với 4 Chip Liquid Glass & Timeframe Selector */}
          <div className="flex items-center justify-between px-3 py-1.5 border-b border-border/50 shrink-0 bg-background/50">
            <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto scrollbar-none py-0.5">
              {/* Interactive Symbol Quick Selector Popover */}
              <Popover
                open={symbolPopoverOpen}
                onOpenChange={(open) => {
                  setSymbolPopoverOpen(open);
                  if (!open) setSymbolSearch("");
                }}
              >
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 py-1 px-2.5 rounded-lg border border-border/60 bg-muted/40 text-xs font-mono hover:bg-muted/70 hover:border-primary/40 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary cursor-pointer shrink-0"
                    title="Đổi cặp giao dịch"
                  >
                    <CandlestickChartIcon className="size-3.5 text-primary shrink-0" />
                    <span className="font-bold text-foreground">{symbol}</span>
                    <ChevronDownIcon className="size-3 text-muted-foreground" />
                  </button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-64 sm:w-72 p-2 rounded-xl border border-border/70 bg-popover/95 shadow-2xl backdrop-blur-2xl z-50">
                  {/* Search Input Bar */}
                  <div className="relative flex items-center mb-2 px-2 py-1.5 rounded-lg bg-muted/40 border border-border/60 focus-within:border-primary/50 focus-within:ring-1 focus-within:ring-primary/30 transition-all">
                    <SearchIcon className="size-3.5 text-muted-foreground shrink-0 mr-1.5" />
                    <input
                      type="text"
                      value={symbolSearch}
                      onChange={(e) => setSymbolSearch(e.target.value)}
                      placeholder="Tìm cặp (XAU, EUR, BTC...)"
                      className="w-full bg-transparent text-xs font-mono text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
                      autoFocus
                    />
                    {symbolSearch && (
                      <button
                        type="button"
                        onClick={() => setSymbolSearch("")}
                        className="text-muted-foreground hover:text-foreground text-[10px] px-1 py-0.5 rounded cursor-pointer"
                        title="Xóa tìm kiếm"
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between pb-1 px-1 border-b border-border/50 mb-1 text-[10.5px] font-semibold text-muted-foreground">
                    <span>Danh sách cặp ({filteredSymbols.length})</span>
                    <span className="text-[9px] font-mono">Cuộn để xem thêm</span>
                  </div>

                  {/* Scrollable Symbol List */}
                  <div className="flex flex-col gap-0.5 max-h-64 overflow-y-auto scrollbar-thin pr-0.5">
                    {filteredSymbols.length > 0 ? (
                      filteredSymbols.map((item) => (
                        <button
                          key={item.symbol}
                          type="button"
                          onClick={() => handleSymbolChange(item.symbol)}
                          className={cn(
                            "flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors text-left cursor-pointer",
                            item.symbol === symbol
                              ? "bg-primary/15 text-primary font-bold border border-primary/30"
                              : "text-foreground hover:bg-muted/60"
                          )}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono font-semibold">{item.symbol}</span>
                            <span className="text-[10px] text-muted-foreground truncate">{item.name}</span>
                          </div>
                          <span className="text-[9px] font-mono text-muted-foreground/80 shrink-0 bg-muted/50 px-1.5 py-0.5 rounded border border-border/40">
                            {item.cat}
                          </span>
                        </button>
                      ))
                    ) : (
                      <div className="py-6 text-center text-xs text-muted-foreground">
                        Không tìm thấy cặp &quot;{symbolSearch}&quot;
                      </div>
                    )}
                  </div>

                  {/* Quick Shortcut to Command Palette */}
                  <button
                    type="button"
                    onClick={() => {
                      setSymbolPopoverOpen(false);
                      setSymbolSearch("");
                      window.dispatchEvent(
                        new KeyboardEvent("keydown", { key: "k", metaKey: true, bubbles: true })
                      );
                    }}
                    className="w-full mt-2 pt-1.5 border-t border-border/60 flex items-center justify-center gap-1.5 text-[11px] text-primary hover:underline cursor-pointer"
                  >
                    <SearchIcon className="size-3" />
                    <span>Mở Command Palette (⌘K)</span>
                  </button>
                </PopoverContent>
              </Popover>

              {/* Timeframe Dropdown Popover for Mobile/Tablet (< sm) */}
              <Popover open={tfPopoverOpen} onOpenChange={setTfPopoverOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className="sm:hidden inline-flex items-center gap-1 py-1 px-2 rounded-lg border border-border/60 bg-muted/40 text-[11px] font-mono hover:bg-muted/70 hover:border-primary/40 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary cursor-pointer shrink-0"
                    title="Đổi khung thời gian"
                  >
                    <span className="text-foreground font-semibold uppercase">{timeframe}</span>
                    <ChevronDownIcon className="size-3 text-muted-foreground" />
                  </button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-48 p-2 rounded-xl border border-border/70 bg-card/95 shadow-xl backdrop-blur-xl z-50">
                  <div className="pb-1.5 px-1 border-b border-border/60 mb-1.5 text-[11px] font-semibold text-muted-foreground">
                    Khung thời gian (SMC)
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {TIMEFRAMES.map((tf) => (
                      <button
                        key={tf.id}
                        type="button"
                        onClick={() => {
                          handleTimeframeChange(tf.id);
                          setTfPopoverOpen(false);
                        }}
                        className={cn(
                          "py-1.5 px-2 rounded-lg text-xs font-mono font-bold uppercase text-center transition-colors cursor-pointer",
                          tf.id.toLowerCase() === timeframe.toLowerCase()
                            ? "bg-primary text-primary-foreground font-bold shadow-xs"
                            : "text-foreground hover:bg-muted/60 bg-muted/20 border border-border/40"
                        )}
                      >
                        {tf.label}
                      </button>
                    ))}
                  </div>
                </PopoverContent>
              </Popover>

              {/* 4 Chip Kính Lỏng Thế Hệ Mới */}
              <div className="flex items-center gap-1.5 ml-1">
                {/* 1. Cấu trúc & Bias */}
                <span
                  className={cn(
                    "text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 transition-all font-mono",
                    structureBias.type === "bull"
                      ? "text-bull border-bull/40 bg-bull/10 shadow-[0_0_8px_rgba(0,223,129,0.15)]"
                      : structureBias.type === "bear"
                        ? "text-bear border-bear/40 bg-bear/10 shadow-[0_0_8px_rgba(244,63,94,0.15)]"
                        : "text-muted-foreground border-border/50 bg-muted/40"
                  )}
                  title="Cấu trúc & Bias theo mục 3.2 Playbook"
                >
                  {structureBias.text}
                </span>

                {/* 2. Thanh khoản gần nhất */}
                <span
                  className="hidden md:inline-flex text-[10px] font-mono px-2 py-0.5 rounded-full border border-border/50 bg-muted/30 text-foreground/80 shrink-0"
                  title="Thanh khoản mục tiêu theo mục 4.4 Playbook"
                >
                  {nearestLiquidity}
                </span>

                {/* 3. ATR Volatility */}
                <span
                  className={cn(
                    "hidden sm:inline-flex text-[10px] font-mono px-2 py-0.5 rounded-full border shrink-0",
                    atrVolatility.type === "displacement"
                      ? "text-primary border-primary/40 bg-primary/10 font-bold"
                      : atrVolatility.type === "compressed"
                        ? "text-amber-300 border-amber-500/40 bg-amber-500/10"
                        : "text-muted-foreground border-border/50 bg-muted/30"
                  )}
                  title="Biến động ATR(14) theo mục 2.3 Playbook"
                >
                  {atrVolatility.label}
                </span>

                {/* 4. Killzone & Silver Bullet */}
                <span
                  className={cn(
                    "hidden lg:inline-flex text-[10px] px-2 py-0.5 rounded-full border shrink-0 font-mono items-center gap-1",
                    sessionBadge.isSb
                      ? "border-primary/50 bg-primary/15 text-primary font-bold shadow-[0_0_10px_rgba(0,223,129,0.25)]"
                      : sessionBadge.active
                        ? "border-primary/35 bg-primary/10 text-primary font-medium"
                        : "border-border/50 bg-muted/30 text-muted-foreground"
                  )}
                  title="Trạng thái phiên giao dịch và Silver Bullet theo mục 5 Playbook"
                >
                  {sessionBadge.active && <span className="size-1.5 rounded-full bg-primary animate-pulse" />}
                  {sessionBadge.text}
                </span>
              </div>
            </div>

            {/* Indicator Presets & Quick Timeframe Pills */}
            <div className="flex items-center gap-2 shrink-0">
              <IndicatorToggles
                value={indicators}
                onChange={handleIndicatorsChange}
                compact
              />
              <div className="hidden sm:flex items-center gap-0.5 bg-muted/40 p-0.5 rounded-lg border border-border/40 shrink-0">
                {TIMEFRAMES.map((tf) => (
                  <button
                    key={tf.id}
                    type="button"
                    onClick={() => handleTimeframeChange(tf.id)}
                    className={cn(
                      "px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase transition-colors cursor-pointer",
                      timeframe.toLowerCase() === tf.id.toLowerCase()
                        ? "bg-primary text-primary-foreground font-bold shadow-xs"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                    )}
                  >
                    {tf.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Chart Canvas */}
          <div className="flex-1 w-full min-h-0 relative p-1">
            {/* On-Chart Position HUD Overlay khi có vị thế mở trên cặp hiện tại */}
            {currentSymbolPositions.length > 0 && (
              <div className="absolute top-3 left-3 z-20 pointer-events-auto flex flex-col gap-1.5 max-w-[calc(100%-2rem)]">
                {currentSymbolPositions.map((pos) => {
                  const isBuy = pos.type === "BUY";
                  const isProfit = pos.profit >= 0;
                  return (
                    <div
                      key={`chart-pos-hud-${pos.ticket}`}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-border/60 bg-background/85 backdrop-blur-md shadow-md text-xs font-mono select-none"
                    >
                      <span
                        className={cn(
                          "px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider",
                          isBuy
                            ? "bg-bull/20 text-bull border border-bull/30"
                            : "bg-bear/20 text-bear border border-bear/30"
                        )}
                      >
                        {pos.type} {pos.volume}L
                      </span>
                      <span className="text-muted-foreground text-[11px]">
                        @{pos.openPrice}
                      </span>
                      <span
                        className={cn(
                          "font-bold text-[11px] tabular-nums",
                          isProfit ? "text-bull" : "text-bear"
                        )}
                      >
                        {isProfit ? "+" : ""}${pos.profit.toFixed(2)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {candles.length > 0 ? (
              <TradingChart
                key={`${symbol}-${timeframe}`}
                candles={candles}
                boxes={chartBoxes}
                levels={combinedLevels}
                height={400}
                fitContainerHeight={true}
                decimals={decimals}
                visibleBars={140}
                className="h-full w-full"
              />
            ) : (
              <div className="flex items-center justify-center h-full text-xs text-muted-foreground">
                {chartLoading ? "Đang tải dữ liệu biểu đồ..." : "Chưa có dữ liệu nến."}
              </div>
            )}
          </div>
        </ResizablePanel>

        {/* HANDLE PHÂN CHIA CO GIÃN */}
        <ResizableHandle withHandle className="bg-border/60 hover:bg-primary transition-colors" />

        {/* TẦNG 2: PANEL PHỤ (VỊ THẾ / WATCHLIST / INSIGHT) */}
        <ResizablePanel
          id="bottom"
          defaultSize={38}
          minSize={20}
          className="flex flex-col min-h-0 bg-background/40"
        >
          {/* Tab Selection Header */}
          {/* Tab Selection Header — Liquid Glass Segmented Pills */}
          <div className="flex items-center justify-between px-3 border-b border-border/50 shrink-0 h-9 bg-card/50">
            <div className="flex items-center gap-1 overflow-x-auto scrollbar-none py-0.5">
              <button
                type="button"
                onClick={() => setActiveBottomTab("positions")}
                className={cn(
                  "flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md text-xs font-semibold transition-all shrink-0 whitespace-nowrap cursor-pointer",
                  activeBottomTab === "positions"
                    ? "liquid-glass-chip bg-primary/15 text-primary border-primary/40 shadow-xs"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                )}
              >
                <LayersIcon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Vị Thế Đang Mở ({positions.length})</span>
                <span className="sm:hidden">Vị Thế ({positions.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveBottomTab("history")}
                className={cn(
                  "flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md text-xs font-semibold transition-all shrink-0 whitespace-nowrap cursor-pointer",
                  activeBottomTab === "history"
                    ? "liquid-glass-chip bg-primary/15 text-primary border-primary/40 shadow-xs"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                )}
              >
                <HistoryIcon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Lịch Sử Vị Thế ({history.length})</span>
                <span className="sm:hidden">Lịch Sử ({history.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveBottomTab("scorecard")}
                className={cn(
                  "flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md text-xs font-semibold transition-all shrink-0 whitespace-nowrap cursor-pointer",
                  activeBottomTab === "scorecard"
                    ? "liquid-glass-chip bg-primary/15 text-primary border-primary/40 shadow-xs"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                )}
              >
                <ShieldCheckIcon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  9 Tiêu Chí A+ ({scorecardResult.totalScore}/9 · Grade {scorecardResult.grade})
                </span>
                <span className="sm:hidden">9-Điểm A+ ({scorecardResult.totalScore}/9)</span>
              </button>
            </div>


            <span className="text-[10px] text-muted-foreground hidden sm:inline font-mono">
              Co giãn: Kéo thanh chia
            </span>
          </div>

          {/* Tab Content with Localized Scroll / Flattened Container */}
          {activeBottomTab === "positions" && (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <OpenPositionsTable
                positions={positions}
                variant="terminal"
                onSelectSymbol={handleSymbolChange}
              />
            </div>
          )}

          {activeBottomTab === "history" && (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <HistoryTradesTable
                history={history}
                account={account}
                variant="terminal"
                onSelectSymbol={handleSymbolChange}
              />
            </div>
          )}

          {activeBottomTab === "scorecard" && (
            <div className="flex-1 min-h-0 overflow-y-auto p-3 scrollbar-thin">
              <LiquidScorecardHud
                scorecard={scorecardResult}
                symbol={symbol}
                timeframe={timeframe}
              />
            </div>
          )}
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}
