"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangleIcon,
  ArrowUpRightIcon,
  CheckIcon,
  ChevronDownIcon,
  PlayIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  XIcon,
} from "lucide-react";
import type {
  BoxOverlay,
  Candle,
  MarkerOverlay,
  PriceScaleConfig,
  SegmentOverlay,
} from "@auroragl/core";
import { AuroraChart } from "@/components/charts/aurora-chart";
import { DeskSymbolPicker } from "@/components/desk/desk-symbol-picker";
import { TimeframeBar } from "@/components/desk/timeframe-bar";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Micro } from "@/components/panelui/micro";
import { Skeleton } from "@/components/ui/skeleton";
import {
  fetchDeskSignalDetail,
  parseDeskSignalsPayload,
  formatSetupLabel,
  formatSignalPrice,
  formatWinRatePct,
  hasLinkedVenueExecution,
  type ExecutionSplitStats,
  type SignalStateEvent,
  type TrackedSignalView,
} from "@/lib/desk/signals-client";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { hasCandleGap, parseCanonicalFeed, timeframeToMs, type CandleSource } from "./feed";
type ExecModel = "confirmation" | "retest" | "limit_ce";

const HTF_OPTIONS = ["h1", "h4", "d1"] as const;
const SOURCE_OPTIONS: ReadonlyArray<{ id: CandleSource; label: string }> = [
  { id: "gate", label: "Gate" },
  { id: "propr", label: "Propr" },
  { id: "mt5", label: "MT5" },
];
const MODEL_OPTIONS: ReadonlyArray<{ id: ExecModel; labelEn: string; labelVi: string }> = [
  { id: "confirmation", labelEn: "Confirm", labelVi: "Xác nhận" },
  { id: "retest", labelEn: "Retest", labelVi: "Kiểm lại" },
  { id: "limit_ce", labelEn: "Limit CE", labelVi: "Limit CE" },
];

const CORE_SETUPS: ReadonlyArray<{
  id: string;
  nameEn: string;
  nameVi: string;
  descEn: string;
  descVi: string;
}> = [
  {
    id: "trend_pullback",
    nameEn: "Trend Pullback",
    nameVi: "Hồi quy theo xu hướng",
    descEn: "Continuation off an untested HTF-aligned zone.",
    descVi: "Tiếp diễn từ vùng chưa kiểm định đồng pha HTF.",
  },
  {
    id: "breakout_retest",
    nameEn: "Breakout Retest",
    nameVi: "Phá vỡ & kiểm lại",
    descEn: "Structure break with displacement followed by retest.",
    descVi: "Phá cấu trúc có displacement rồi quay lại test.",
  },
  {
    id: "liquidity_sweep_reversal",
    nameEn: "Liquidity Sweep Reversal",
    nameVi: "Đảo chiều quét thanh khoản",
    descEn: "BSL/SSL raid with rejection close back inside range.",
    descVi: "Quét BSL/SSL rồi đóng nến từ chối vào trong biên.",
  },
  {
    id: "range_fade",
    nameEn: "Range Fade",
    nameVi: "Đánh biên hồi quy",
    descEn: "Fade range extremes when HTF context stays balanced.",
    descVi: "Đánh ngược từ biên trên/dưới khi HTF đi ngang.",
  },
  {
    id: "false_breakout",
    nameEn: "False Breakout",
    nameVi: "Phá vỡ giả",
    descEn: "Failed excursion past swing extreme trapped back in structure.",
    descVi: "Vượt đỉnh/đáy thất bại và bị kéo ngược vào cấu trúc.",
  },
  {
    id: "smc_a_sequence",
    nameEn: "SMC A-Sequence",
    nameVi: "Chuỗi A (SMC)",
    descEn: "Sweep -> displacement -> FVG/OB mitigation aligned with HTF.",
    descVi: "Quét -> displacement -> chạm FVG/OB thuận HTF.",
  },
];

interface ScorecardItem {
  id: string;
  name: string;
  nameVi: string;
  maxScore: number;
  score: number;
  reason: string;
  reasonVi: string;
}

interface PriceActionScorecard {
  totalScore: number;
  maxPossibleScore: number;
  grade: string;
  direction: string;
  htfBias: string;
  executable: boolean;
  suggestedRiskPct: number;
  actionVi: string;
  actionEn: string;
  items: ScorecardItem[];
}

interface PriceActionSignalData {
  symbol: string;
  timeframe: string;
  htfTimeframe: string;
  stance: string;
  setup: string;
  setupNameVi: string;
  setupNameEn: string;
  executionModel: string;
  executionStatus: string;
  confirmedBarTime: number;
  entryPrice: number;
  entryMin: number;
  entryMax: number;
  stopLoss: number;
  takeProfit1: number;
  takeProfit2: number;
  rrRatio: number;
  invalidation: string;
  invalidationVi: string;
  lotSize: number;
  riskUsd: number;
  riskPercent: number;
  accountBalance: number;
  scorecard: PriceActionScorecard;
  executable: boolean;
  notesVi: string[];
  notesEn: string[];
  timestamp: number;
}

interface SeriesState {
  candles: Candle[];
  last: number;
  changePct: number;
  decimals: number;
  source: string;
}

interface SetupStatsRow {
  setup: string;
  closedCount: number;
  winRatePct: number | null;
  expectancyR: number | null;
}

interface BacktestSummary {
  totalCandles: number;
  totalTrades: number;
  winRate: number;
  expectancyR: number;
  profitFactor: number;
  maxDrawdownPct: number;
  totalPnlR: number;
}

interface ChartFocusPlan {
  kind: "live" | "tracked";
  id?: string;
  symbol: string;
  timeframe: string;
  feedLabel: string;
  direction: "BUY" | "SELL" | "WAIT";
  setupLabel: string;
  statusLabel: string;
  executable: boolean;
  entryPrice: number;
  entryMin: number;
  entryMax: number;
  stopLoss: number;
  takeProfit1: number;
  takeProfit2: number;
  rrRatio: number;
  score: number;
  maxScore: number;
  grade: string;
  confirmedBarTime: number;
  lotSize: number | null;
  riskUsd: number | null;
  riskPercent: number | null;
  invalidation: string | null;
}

interface LiveOrderTracking {
  state: "PENDING" | "ACTIVE" | "TP1_HIT" | "TP2_HIT" | "SL_HIT" | "CLOSED";
  label: string;
  variant: "info" | "success" | "destructive" | "warning" | "outline";
  fillBarIdx: number | null;
  fillPrice: number | null;
  unrealizedR: number | null;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function asNum(v: unknown, fallback = 0): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

function asOptNum(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function toUnixSec(rawTs: number | undefined): number {
  if (!rawTs || !Number.isFinite(rawTs) || rawTs <= 0) return 0;
  if (rawTs > 1e14) return Math.floor(rawTs / 1_000_000);
  if (rawTs > 1e11) return Math.floor(rawTs / 1000);
  return Math.floor(rawTs);
}

function toUnixMs(rawTs: number | undefined): number {
  if (!rawTs || !Number.isFinite(rawTs) || rawTs <= 0) return 0;
  if (rawTs > 1e14) return Math.floor(rawTs / 1000);
  if (rawTs > 1e11) return Math.floor(rawTs);
  return Math.floor(rawTs * 1000);
}

function parseSeriesCandles(json: unknown): Candle[] {
  if (!isRecord(json) || !isRecord(json.candle)) return [];
  const rawBars = Array.isArray(json.candle.data) ? json.candle.data : [];
  const candles: Candle[] = [];
  for (const b of rawBars) {
    if (!isRecord(b)) continue;
    const time = toUnixSec(asOptNum(b.time) ?? asOptNum(b.timestamp) ?? undefined);
    const open = asNum(b.open, NaN);
    const high = asNum(b.high, NaN);
    const low = asNum(b.low, NaN);
    const close = asNum(b.close, NaN);
    if (
      time <= 0 ||
      !Number.isFinite(open) ||
      !Number.isFinite(high) ||
      !Number.isFinite(low) ||
      !Number.isFinite(close)
    ) {
      continue;
    }
    candles.push({
      time,
      open,
      high,
      low,
      close,
      volume: asOptNum(b.volume) ?? undefined,
    });
  }
  return candles;
}

interface TrackedSeriesState {
  signalId: string | null;
  candles: Candle[];
  source: CandleSource | null;
  loading: boolean;
  error: string | null;
}

const EMPTY_TRACKED_SERIES: TrackedSeriesState = {
  signalId: null,
  candles: [],
  source: null,
  loading: false,
  error: null,
};

function formatTimeUtc7(ms: number | null | undefined): string {
  if (!ms || !Number.isFinite(ms) || ms <= 0) return "—";
  const sec = toUnixSec(ms);
  const d = new Date(sec * 1000 + 7 * 3_600_000);
  if (!Number.isFinite(d.getTime())) return "—";
  const mo = String(d.getUTCMonth() + 1).padStart(2, "0");
  const da = String(d.getUTCDate()).padStart(2, "0");
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${da}/${mo} ${hh}:${mm} UTC+7`;
}

function parseSetupBreakdown(rawPayload: unknown): Map<string, SetupStatsRow> {
  const map = new Map<string, SetupStatsRow>();
  if (!isRecord(rawPayload) || !isRecord(rawPayload.stats)) return map;
  const rows = rawPayload.stats.setupBreakdown;
  if (!Array.isArray(rows)) return map;
  for (const r of rows) {
    if (!isRecord(r) || typeof r.setup !== "string") continue;
    map.set(r.setup, {
      setup: r.setup,
      closedCount: asNum(r.closedCount, 0),
      winRatePct: asOptNum(r.winRatePct),
      expectancyR: asOptNum(r.expectancyR),
    });
  }
  return map;
}

function computeOrderTracking(
  plan: ChartFocusPlan | null,
  candles: Candle[],
  anchorIdx: number,
  execModel: ExecModel,
  isVi: boolean,
): LiveOrderTracking | null {
  if (!plan || plan.entryPrice <= 0 || plan.stopLoss <= 0 || plan.takeProfit1 <= 0) {
    return null;
  }
  if (plan.kind === "tracked") {
    const s = plan.statusLabel.toUpperCase();
    if (s === "TP2_HIT") {
      return { state: "TP2_HIT", label: "TP2 HIT", variant: "success", fillBarIdx: anchorIdx, fillPrice: plan.entryPrice, unrealizedR: null };
    }
    if (s === "TP1_HIT") {
      return { state: "TP1_HIT", label: "TP1 HIT", variant: "success", fillBarIdx: anchorIdx, fillPrice: plan.entryPrice, unrealizedR: null };
    }
    if (s === "SL_HIT") {
      return { state: "SL_HIT", label: "SL HIT", variant: "destructive", fillBarIdx: anchorIdx, fillPrice: plan.entryPrice, unrealizedR: null };
    }
    if (s === "ACTIVE") {
      return { state: "ACTIVE", label: isVi ? "ĐANG KHỚP" : "ACTIVE", variant: "info", fillBarIdx: anchorIdx, fillPrice: plan.entryPrice, unrealizedR: null };
    }
    if (s === "PENDING") {
      return { state: "PENDING", label: isVi ? "CHỜ KHỚP" : "PENDING FILL", variant: "warning", fillBarIdx: null, fillPrice: null, unrealizedR: null };
    }
    return { state: "CLOSED", label: s, variant: "outline", fillBarIdx: null, fillPrice: null, unrealizedR: null };
  }

  if (!plan.executable || plan.direction === "WAIT") return null;
  const riskDist = Math.abs(plan.entryPrice - plan.stopLoss);
  if (riskDist <= 1e-8 || candles.length === 0) {
    return { state: "PENDING", label: isVi ? "CHỜ KHỚP" : "PENDING FILL", variant: "warning", fillBarIdx: null, fillPrice: null, unrealizedR: null };
  }

  const isLong = plan.direction === "BUY";
  const zoneLo = Math.min(plan.entryMin > 0 ? plan.entryMin : plan.entryPrice, plan.entryMax > 0 ? plan.entryMax : plan.entryPrice);
  const zoneHi = Math.max(plan.entryMin > 0 ? plan.entryMin : plan.entryPrice, plan.entryMax > 0 ? plan.entryMax : plan.entryPrice);
  const tp2 = plan.takeProfit2 > 0 ? plan.takeProfit2 : plan.takeProfit1;

  let fillBarIdx: number | null = execModel === "confirmation" ? Math.max(0, Math.min(anchorIdx, candles.length - 1)) : null;
  let tp1Hit = false;
  // Never inspect the signal candle's own open/high/low against SL/TP — tracking begins on subsequent bars only.
  const start = Math.max(0, anchorIdx + 1);

  for (let i = start; i < candles.length; i++) {
    const bar = candles[i]!;
    if (hasCandleGap(plan.symbol, plan.timeframe, plan.feedLabel.toLowerCase(), candles[i - 1]!.time, bar.time)) {
      return { state: "PENDING", label: isVi ? "Thiếu nến" : "Missing bars", variant: "warning",
        fillBarIdx: null, fillPrice: null, unrealizedR: null };
    }
    if (fillBarIdx === null) {
      if (bar.low <= zoneHi && bar.high >= zoneLo) {
        fillBarIdx = i;
      } else {
        continue;
      }
    }
    if (isLong) {
      if (bar.low <= plan.stopLoss) {
        return { state: "SL_HIT", label: "SL HIT", variant: "destructive", fillBarIdx, fillPrice: plan.entryPrice, unrealizedR: -1 };
      }
      if (bar.high >= tp2) {
        const r = (tp2 - plan.entryPrice) / riskDist;
        return { state: "TP2_HIT", label: `TP2 HIT (+${r.toFixed(2)}R)`, variant: "success", fillBarIdx, fillPrice: plan.entryPrice, unrealizedR: r };
      }
      if (bar.high >= plan.takeProfit1) {
        tp1Hit = true;
      }
    } else {
      if (bar.high >= plan.stopLoss) {
        return { state: "SL_HIT", label: "SL HIT", variant: "destructive", fillBarIdx, fillPrice: plan.entryPrice, unrealizedR: -1 };
      }
      if (bar.low <= tp2) {
        const r = (plan.entryPrice - tp2) / riskDist;
        return { state: "TP2_HIT", label: `TP2 HIT (+${r.toFixed(2)}R)`, variant: "success", fillBarIdx, fillPrice: plan.entryPrice, unrealizedR: r };
      }
      if (bar.low <= plan.takeProfit1) {
        tp1Hit = true;
      }
    }
  }

  if (fillBarIdx === null) {
    return {
      state: "PENDING",
      label: isVi ? "CHỜ KHỚP" : "PENDING FILL",
      variant: "warning",
      fillBarIdx: null,
      fillPrice: null,
      unrealizedR: null,
    };
  }

  const lastClose = candles[candles.length - 1]!.close;
  const unrR = isLong
    ? (lastClose - plan.entryPrice) / riskDist
    : (plan.entryPrice - lastClose) / riskDist;
  const rText = `${unrR >= 0 ? "+" : ""}${unrR.toFixed(2)}R`;

  if (tp1Hit) {
    return {
      state: "TP1_HIT",
      label: `TP1 HIT · ${rText}`,
      variant: "success",
      fillBarIdx,
      fillPrice: plan.entryPrice,
      unrealizedR: unrR,
    };
  }
  return {
    state: "ACTIVE",
    label: `${isVi ? "KHỚP" : "FILLED"} · ${rText}`,
    variant: unrR >= 0 ? "success" : "destructive",
    fillBarIdx,
    fillPrice: plan.entryPrice,
    unrealizedR: unrR,
  };
}

function HtfPill({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <label className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
      <span>HTF</span>
      <span className="relative inline-flex h-7 items-center gap-1 rounded-[10px] border border-border/70 dark:border-white/[0.12] bg-card pl-2.5 pr-2 font-mono text-[11px] font-medium uppercase text-foreground focus-within:ring-2 focus-within:ring-primary">
        <span>{value.toUpperCase()}</span>
        <ChevronDownIcon className="size-3 text-muted-foreground shrink-0" />
        <select
          aria-label="HTF timeframe"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        >
          {HTF_OPTIONS.map((tf) => (
            <option key={tf} value={tf} className="bg-popover text-popover-foreground">
              {tf.toUpperCase()}
            </option>
          ))}
        </select>
      </span>
    </label>
  );
}

const FUTURE_PROJECTION_BARS = 18;

export function PlaybookPage() {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  const [mounted, setMounted] = useState(false);
  const [isCompactViewport, setIsCompactViewport] = useState(false);
  useEffect(() => {
    setMounted(true);
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(max-width: 639px)");
    const sync = () => setIsCompactViewport(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const [symbol, setSymbol] = useState<string>("BTCUSD");
  const [timeframe, setTimeframe] = useState<string>("m15");
  const [htf, setHtf] = useState<string>("h4");
  const [source, setSource] = useState<CandleSource>("gate");
  const [model, setModel] = useState<ExecModel>("confirmation");
  const [showLevels, setShowLevels] = useState(true);
  const [selectedTracked, setSelectedTracked] = useState<TrackedSignalView | null>(null);
  const [trackedDetail, setTrackedDetail] = useState<TrackedSignalView | null>(null);
  const [trackedEvents, setTrackedEvents] = useState<SignalStateEvent[]>([]);
  const [trackedDetailLoading, setTrackedDetailLoading] = useState(false);
  const [trackedSeries, setTrackedSeries] = useState<TrackedSeriesState>(EMPTY_TRACKED_SERIES);

  const [signal, setSignal] = useState<PriceActionSignalData | null>(null);
  const [signalLoading, setSignalLoading] = useState(true);
  const [signalError, setSignalError] = useState<string | null>(null);

  const [series, setSeries] = useState<SeriesState | null>(null);
  const [seriesLoading, setSeriesLoading] = useState(true);
  const [seriesError, setSeriesError] = useState<string | null>(null);
  const [feedStatus, setFeedStatus] = useState("DISCONNECTED");
  const [refresh, setRefresh] = useState(0);

  const [trackedSignals, setTrackedSignals] = useState<TrackedSignalView[]>([]);
  const [executionSplit, setExecutionSplit] = useState<ExecutionSplitStats>({
    liveLinkedCount: 0,
    unverifiedLinkedCount: 0,
    shadowOnlyCount: 0,
    avgLiveSlippagePoints: null,
    liveWinRate: null,
    signalWinRate: null,
    shadowWinRate: null,
  });
  const [setupStats, setSetupStats] = useState<Map<string, SetupStatsRow>>(() => new Map());
  const [ledgerLoading, setLedgerLoading] = useState(true);
  const [ledgerError, setLedgerError] = useState<string | null>(null);

  const [btResult, setBtResult] = useState<BacktestSummary | null>(null);
  const [btLoading, setBtLoading] = useState(false);
  const [btError, setBtError] = useState<string | null>(null);
  const btAbortRef = useRef<AbortController | null>(null);
  const chartSectionRef = useRef<HTMLElement | null>(null);

  const activeTracked =
    trackedDetail && selectedTracked && trackedDetail.id === selectedTracked.id
      ? trackedDetail
      : selectedTracked;

  const chartSymbol = activeTracked ? activeTracked.symbol : symbol;
  const chartTf = activeTracked?.snapshotCandles?.length
    ? activeTracked.snapshotTimeframe ?? activeTracked.timeframe
    : activeTracked?.timeframe ?? timeframe;

  const trackedSnapshotCandles = useMemo<Candle[]>(() => {
    if (!activeTracked?.snapshotCandles || activeTracked.snapshotCandles.length === 0) return [];
    const out: Candle[] = [];
    for (const c of activeTracked.snapshotCandles) {
      const sec = toUnixSec(c.time);
      if (sec <= 0 || !Number.isFinite(c.open) || !Number.isFinite(c.close)) continue;
      out.push({ time: sec, open: c.open, high: c.high, low: c.low, close: c.close });
    }
    return out;
  }, [activeTracked]);

  const usingTrackedSnapshot = Boolean(selectedTracked && trackedSnapshotCandles.length > 0);
  const usingTrackedHistory = Boolean(
    selectedTracked &&
      !usingTrackedSnapshot &&
      trackedSeries.signalId === selectedTracked.id &&
      trackedSeries.candles.length > 0,
  );

  const chartSource = useMemo<CandleSource>(() => {
    if (!activeTracked) return source;
    if (usingTrackedHistory && trackedSeries.source) return trackedSeries.source;
    return parseCanonicalFeed(activeTracked.signalSource) ?? source;
  }, [activeTracked, source, usingTrackedHistory, trackedSeries.source]);

  const loadLiveSignal = useCallback(
    async (abort?: AbortSignal) => {
      setSignal(null);
      setSignalLoading(true);
      setSignalError(null);
      try {
        const params = new URLSearchParams({
          symbol,
          tf: timeframe,
          htf,
          model,
          risk: "0.5",
          source,
          persist: "false",
          refresh: "1",
        });
        const res = await fetch(`/api/desk/price-action-signal?${params.toString()}`, {
          headers: { Accept: "application/json" },
          signal: abort,
        });
        const json: unknown = await res.json().catch(() => null);
        if (!res.ok || !isRecord(json) || !isRecord(json.data)) {
          const msg = isRecord(json) && typeof json.error === "string" ? json.error : `HTTP ${res.status}`;
          throw new Error(msg);
        }
        if (abort?.aborted) return;
        const data = json.data;
        if (parseCanonicalFeed(json.source) !== source || data.symbol !== symbol || data.timeframe !== timeframe) {
          throw new Error("Signal source, symbol or timeframe mismatch");
        }
        if (!isRecord(data.scorecard) || !Array.isArray(data.scorecard.items) ||
            !data.scorecard.items.every(isRecord) ||
            [data.entryPrice, data.stopLoss, data.takeProfit1, data.rrRatio, data.scorecard.totalScore,
              data.scorecard.maxPossibleScore].some((n) => asOptNum(n) === null)) {
          throw new Error("Incomplete signal data");
        }
        setSignal(data as unknown as PriceActionSignalData);
      } catch (err: unknown) {
        if (abort?.aborted || (err instanceof DOMException && err.name === "AbortError")) return;
        setSignal(null);
        setSignalError(err instanceof Error ? err.message : "Failed to evaluate signal");
      } finally {
        if (!abort?.aborted) setSignalLoading(false);
      }
    },
    [symbol, timeframe, htf, model, source],
  );

  const loadSeries = useCallback(
    async (abort?: AbortSignal) => {
      setSeries(null);
      setSeriesLoading(true);
      setSeriesError(null);
      try {
        const params = new URLSearchParams({
          symbol,
          tf: timeframe,
          source,
          limit: "180",
          candlesOnly: "1",
        });
        const res = await fetch(`/api/desk/series?${params.toString()}`, {
          headers: { Accept: "application/json" },
          signal: abort,
        });
        const json: unknown = await res.json().catch(() => null);
        if (!res.ok || !isRecord(json) || !isRecord(json.candle)) {
          const msg = isRecord(json) && typeof json.error === "string" ? json.error : `HTTP ${res.status}`;
          throw new Error(msg);
        }
        if (abort?.aborted) return;
        if (parseCanonicalFeed(json.source) !== source || json.symbol !== symbol || json.timeframe !== timeframe) {
          throw new Error("Candle source, symbol or timeframe mismatch");
        }
        const candles = parseSeriesCandles(json);
        const snap = isRecord(json.snapshot) ? json.snapshot : {};
        setSeries({
          candles,
          last: asNum(snap.last, candles.at(-1)?.close ?? 0),
          changePct: asNum(snap.changePct, 0),
          decimals: asNum(snap.decimals, symbol === "BTCUSD" || symbol === "XAUUSD" ? 2 : 5),
          source,
        });
      } catch (err: unknown) {
        if (abort?.aborted || (err instanceof DOMException && err.name === "AbortError")) return;
        setSeries(null);
        setSeriesError(err instanceof Error ? err.message : "Failed to load candles");
      } finally {
        if (!abort?.aborted) setSeriesLoading(false);
      }
    },
    [symbol, timeframe, source],
  );

  const loadLedger = useCallback(async (abort?: AbortSignal) => {
    setLedgerLoading(true);
    setLedgerError(null);
    try {
      const response = await fetch("/api/desk/signals?source=all&limit=24", {
        headers: { Accept: "application/json" },
        signal: abort,
      });
      const rawRes: unknown = await response.json().catch(() => null);
      if (abort?.aborted) return;
      const parsed = parseDeskSignalsPayload(rawRes);
      if (!response.ok || !parsed.success) throw new Error(parsed.error ?? "Failed to load signal ledger");
      setTrackedSignals(parsed.signals);
      setExecutionSplit(parsed.executionSplit);
      setSetupStats(parseSetupBreakdown(rawRes));
    } catch (err: unknown) {
      if (abort?.aborted || (err instanceof DOMException && err.name === "AbortError")) return;
      setLedgerError(err instanceof Error ? err.message : "Failed to load signal ledger");
    } finally {
      if (!abort?.aborted) setLedgerLoading(false);
    }
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    void loadLiveSignal(ctrl.signal);
    return () => ctrl.abort();
  }, [loadLiveSignal, refresh]);

  useEffect(() => {
    if (selectedTracked) return;
    const ctrl = new AbortController();
    void loadSeries(ctrl.signal);
    return () => ctrl.abort();
  }, [loadSeries, selectedTracked, refresh]);

  // Live SSE tick stream for tracking orders in real time on AuroraChart
  useEffect(() => {
    if (selectedTracked || typeof EventSource === "undefined") {
      setFeedStatus("DISCONNECTED");
      return;
    }
    const url = `/api/desk/candle-stream?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}&source=${encodeURIComponent(source)}`;
    const es = new EventSource(url);
    let mismatched = false;
    es.addEventListener("freshness", (evt) => {
      try {
        const data: unknown = JSON.parse(evt.data);
        if (mismatched) return;
        setFeedStatus(isRecord(data) && typeof data.status === "string" ? data.status : "UNKNOWN");
      } catch {
        setFeedStatus("UNKNOWN");
      }
    });
    es.onerror = () => setFeedStatus("DISCONNECTED");
    es.onmessage = (evt) => {
      try {
        const parsed: unknown = JSON.parse(evt.data);
        if (!isRecord(parsed)) return;
        if (parsed.symbol !== symbol || parsed.timeframe !== timeframe ||
            parseCanonicalFeed(parsed.source) !== source) {
          mismatched = true;
          setFeedStatus("SOURCE_MISMATCH");
          return;
        }
        mismatched = false;
        // LiveCandle.time is the bucket open. timestamp is the tick reception time.
        const barTime = toUnixSec(asOptNum(parsed.time) ?? undefined);
        const open = asNum(parsed.open, NaN);
        const high = asNum(parsed.high, NaN);
        const low = asNum(parsed.low, NaN);
        const close = asNum(parsed.close, NaN);
        if (barTime <= 0 || !Number.isFinite(open) || !Number.isFinite(high) || !Number.isFinite(low) || !Number.isFinite(close)) {
          return;
        }
        const liveBar: Candle = {
          time: barTime,
          open,
          high,
          low,
          close,
          volume: asOptNum(parsed.volume) ?? undefined,
        };
        setSeries((prev) => {
          if (!prev || prev.source !== source || prev.candles.length === 0) return prev;
          const next = [...prev.candles];
          const last = next[next.length - 1]!;
          if (barTime === last.time) {
            next[next.length - 1] = liveBar;
          } else if (barTime > last.time) {
            next.push(liveBar);
            if (next.length > 260) next.shift();
          } else {
            return prev;
          }
          const firstOpen = next[0]!.open;
          const nextChangePct =
            firstOpen > 0 && Number.isFinite(firstOpen)
              ? ((close - firstOpen) / firstOpen) * 100
              : prev.changePct;
          return { ...prev, candles: next, last: close, changePct: nextChangePct };
        });
      } catch {
        // Ignore malformed SSE payloads
      }
    };
    return () => {
      setFeedStatus("DISCONNECTED");
      es.close();
    };
  }, [symbol, timeframe, source, selectedTracked]);

  useEffect(() => {
    if (!selectedTracked) {
      setTrackedDetail(null);
      setTrackedEvents([]);
      setTrackedDetailLoading(false);
      return;
    }
    const ctrl = new AbortController();
    setTrackedEvents([]);
    setTrackedDetailLoading(true);
    fetchDeskSignalDetail(selectedTracked.id, ctrl.signal)
      .then((res) => {
        if (ctrl.signal.aborted) return;
        setTrackedDetail(res.signal?.id === selectedTracked.id ? res.signal : selectedTracked);
        setTrackedEvents(res.events);
      })
      .catch(() => {
        if (ctrl.signal.aborted) return;
        setTrackedDetail(selectedTracked);
        setTrackedEvents([]);
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setTrackedDetailLoading(false);
      });
    return () => ctrl.abort();
  }, [selectedTracked, refresh]);

  // When inspecting a tracked signal without a stored confirmation snapshot,
  // load a single-source historical candle slice centered around confirmedBarTime.
  useEffect(() => {
    if (!selectedTracked) {
      setTrackedSeries(EMPTY_TRACKED_SERIES);
      return;
    }
    if (trackedDetailLoading || trackedDetail?.id !== selectedTracked.id) {
      setTrackedSeries({ ...EMPTY_TRACKED_SERIES, signalId: selectedTracked.id, loading: true });
      return;
    }
    if (trackedSnapshotCandles.length > 0) {
      setTrackedSeries({
        signalId: selectedTracked.id,
        candles: [],
        source: parseCanonicalFeed(activeTracked?.signalSource),
        loading: false,
        error: null,
      });
      return;
    }

    const targetSig = activeTracked ?? selectedTracked;
    const tfMs = timeframeToMs(targetSig.timeframe);
    const confirmedMs = toUnixMs(targetSig.confirmedBarTime);
    if (confirmedMs <= 0) {
      setTrackedSeries({
        signalId: selectedTracked.id,
        candles: [],
        source: null,
        loading: false,
        error: isVi
          ? "Tín hiệu thiếu mốc thời gian nến xác nhận."
          : "Signal is missing a confirmation bar timestamp.",
      });
      return;
    }

    const canonical = parseCanonicalFeed(targetSig.signalSource);
    if (!canonical) {
      setTrackedSeries({ ...EMPTY_TRACKED_SERIES, signalId: targetSig.id,
        error: isVi ? "Thiếu nguồn giá gốc của tín hiệu." : "Original candle source is unknown." });
      return;
    }
    const postBars = 32;
    const endMs = Math.min(confirmedMs + postBars * tfMs, Date.now() + tfMs);
    const targetSec = Math.floor(confirmedMs / 1000);
    const ctrl = new AbortController();
    setTrackedSeries({
      signalId: selectedTracked.id,
      candles: [],
      source: canonical,
      loading: true,
      error: null,
    });

    void (async () => {
      try {
        const params = new URLSearchParams({
          symbol: targetSig.symbol, tf: targetSig.timeframe, source: canonical,
          beforeTs: String(Math.floor(endMs)), limit: "120", candlesOnly: "1",
        });
        const res = await fetch(`/api/desk/series?${params}`, { signal: ctrl.signal });
        const json: unknown = await res.json();
        if (ctrl.signal.aborted) return;
        if (!res.ok || !isRecord(json) || parseCanonicalFeed(json.source) !== canonical ||
            json.symbol !== targetSig.symbol || json.timeframe !== targetSig.timeframe) {
          throw new Error(isVi ? "Không có dữ liệu đúng nguồn." : "Original candle source unavailable.");
        }
        const candles = parseSeriesCandles(json);
        if (!candles.some((bar) => bar.time === targetSec)) {
          throw new Error(isVi ? "Thiếu nến xác nhận." : "Missing confirmation candle.");
        }
        setTrackedSeries({ ...EMPTY_TRACKED_SERIES, signalId: targetSig.id, candles, source: canonical });
      } catch (err) {
        if (ctrl.signal.aborted) return;
        setTrackedSeries({ ...EMPTY_TRACKED_SERIES, signalId: targetSig.id,
          error: err instanceof Error ? err.message : "History unavailable" });
      }
    })();

    return () => ctrl.abort();
  }, [selectedTracked, activeTracked, trackedDetail?.id, trackedDetailLoading, trackedSnapshotCandles.length, isVi]);

  useEffect(() => {
    const ctrl = new AbortController();
    void loadLedger(ctrl.signal);
    return () => ctrl.abort();
  }, [loadLedger, refresh]);

  useEffect(() => {
    btAbortRef.current?.abort();
    btAbortRef.current = null;
    setBtLoading(false);
    setBtResult(null);
    setBtError(null);
  }, [symbol, timeframe, htf, model, source]);

  const runBacktestProbe = useCallback(async () => {
    btAbortRef.current?.abort();
    const ctrl = new AbortController();
    btAbortRef.current = ctrl;
    setBtLoading(true);
    setBtError(null);
    try {
      const params = new URLSearchParams({
        symbol,
        tf: timeframe,
        htf,
        model,
        risk: "0.5",
        source,
        bars: "200",
      });
      const res = await fetch(`/api/desk/price-action-backtest?${params.toString()}`, {
        headers: { Accept: "application/json" },
        signal: ctrl.signal,
      });
      const json: unknown = await res.json().catch(() => null);
      if (ctrl.signal.aborted) return;
      if (!res.ok || !isRecord(json) || !isRecord(json.data)) {
        const msg = isRecord(json) && typeof json.error === "string" ? json.error : `HTTP ${res.status}`;
        throw new Error(msg);
      }
      const d = json.data;
      if (parseCanonicalFeed(json.source) !== source || d.symbol !== symbol ||
          [d.totalCandles, d.totalTrades, d.winRate, d.expectancyR, d.profitFactor,
            d.maxDrawdownPct, d.totalPnlR].some((n) => asOptNum(n) === null)) {
        throw new Error("Backtest data unavailable for selected source");
      }
      setBtResult({
        totalCandles: asNum(d.totalCandles, 0),
        totalTrades: asNum(d.totalTrades, 0),
        winRate: asNum(d.winRate, 0),
        expectancyR: asNum(d.expectancyR, 0),
        profitFactor: asNum(d.profitFactor, 0),
        maxDrawdownPct: asNum(d.maxDrawdownPct, 0),
        totalPnlR: asNum(d.totalPnlR, 0),
      });
    } catch (err: unknown) {
      if (ctrl.signal.aborted || (err instanceof DOMException && err.name === "AbortError")) return;
      setBtError(err instanceof Error ? err.message : "Backtest failed");
    } finally {
      if (!ctrl.signal.aborted) setBtLoading(false);
    }
  }, [symbol, timeframe, htf, model, source]);

  const activePlan = useMemo<ChartFocusPlan | null>(() => {
    if (activeTracked) {
      const feed = parseCanonicalFeed(activeTracked.signalSource);
      return {
        kind: "tracked",
        id: activeTracked.id,
        symbol: activeTracked.symbol,
        timeframe: activeTracked.timeframe,
        feedLabel: feed ? feed.toUpperCase() : "LEGACY",
        direction: activeTracked.direction,
        setupLabel: isVi
          ? (activeTracked.setupNameVi ?? formatSetupLabel(activeTracked.setup))
          : (activeTracked.setupNameEn ?? formatSetupLabel(activeTracked.setup)),
        statusLabel: activeTracked.status,
        executable: false,
        entryPrice: activeTracked.entryPrice,
        entryMin: activeTracked.entryPrice,
        entryMax: activeTracked.entryPrice,
        stopLoss: activeTracked.stopLoss,
        takeProfit1: activeTracked.takeProfit1,
        takeProfit2: activeTracked.takeProfit2 ?? activeTracked.takeProfit1,
        rrRatio: activeTracked.rr,
        score: activeTracked.score,
        maxScore: activeTracked.maxScore,
        grade: activeTracked.scoreGrade ?? (activeTracked.score >= 7 ? "A" : "B"),
        confirmedBarTime: activeTracked.confirmedBarTime,
        lotSize: null,
        riskUsd: null,
        riskPercent: null,
        invalidation: activeTracked.invalidation,
      };
    }
    if (!signal) return null;
    const ready = signal.executable && feedStatus === "LIVE" && series?.source === source;
    return {
      kind: "live",
      symbol: signal.symbol,
      timeframe: signal.timeframe,
      feedLabel: source.toUpperCase(),
      direction: signal.stance === "buy" ? "BUY" : signal.stance === "sell" ? "SELL" : "WAIT",
      setupLabel:
        signal.setup === "none"
          ? isVi
            ? "Chưa có setup đạt chuẩn"
            : "No qualified setup"
          : isVi
            ? signal.setupNameVi
            : signal.setupNameEn,
      statusLabel: ready
        ? isVi
          ? "ĐẠT CHUẨN A+"
          : "A+ SETUP"
        : isVi
          ? "CHỜ / BỎ QUA"
          : "WAIT / SKIP",
      executable: ready,
      entryPrice: signal.entryPrice,
      entryMin: signal.entryMin,
      entryMax: signal.entryMax,
      stopLoss: signal.stopLoss,
      takeProfit1: signal.takeProfit1,
      takeProfit2: signal.takeProfit2 > 0 ? signal.takeProfit2 : signal.takeProfit1,
      rrRatio: signal.rrRatio,
      score: signal.scorecard.totalScore,
      maxScore: signal.scorecard.maxPossibleScore,
      grade: signal.scorecard.grade,
      confirmedBarTime: signal.confirmedBarTime || signal.timestamp,
      lotSize: signal.lotSize > 0 ? signal.lotSize : null,
      riskUsd: signal.riskUsd > 0 ? signal.riskUsd : null,
      riskPercent: signal.riskPercent > 0 ? signal.riskPercent : null,
      invalidation: isVi ? signal.invalidationVi : signal.invalidation,
    };
  }, [activeTracked, signal, source, isVi, feedStatus, series?.source]);

  const chartDisplayCandles = useMemo<Candle[]>(() => {
    if (usingTrackedSnapshot) return trackedSnapshotCandles;
    if (usingTrackedHistory) return trackedSeries.candles;
    if (selectedTracked) return [];
    return series?.candles ?? [];
  }, [usingTrackedSnapshot, trackedSnapshotCandles, usingTrackedHistory, trackedSeries.candles, selectedTracked, series]);

  const anchorMatch = useMemo(() => {
    if (chartDisplayCandles.length === 0) return { idx: 0, diffSec: Infinity };
    const fallback = chartDisplayCandles.length - 1;
    const targetSec = toUnixSec(activePlan?.confirmedBarTime);
    if (targetSec <= 0) return { idx: fallback, diffSec: Infinity };
    let bestIdx = fallback;
    let bestDiff = Infinity;
    for (let i = 0; i < chartDisplayCandles.length; i++) {
      const diff = Math.abs(chartDisplayCandles[i]!.time - targetSec);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = i;
      }
    }
    return { idx: bestIdx, diffSec: bestDiff };
  }, [chartDisplayCandles, activePlan]);

  const anchorBarIdx = anchorMatch.idx;
  const anchorMisaligned = Boolean(activePlan && chartDisplayCandles.length && anchorMatch.diffSec !== 0);

  const liveTracking = useMemo(
    () => anchorMisaligned ? null : computeOrderTracking(activePlan, chartDisplayCandles, anchorBarIdx, model, isVi),
    [activePlan, chartDisplayCandles, anchorBarIdx, model, isVi, anchorMisaligned],
  );

  const hasFuturePosition =
    showLevels && !anchorMisaligned &&
    activePlan !== null && activePlan.direction !== "WAIT" &&
    chartDisplayCandles.length > 0 &&
    activePlan.entryPrice > 0 &&
    activePlan.stopLoss > 0 &&
    activePlan.takeProfit1 > 0;

  const positionEndBarIdx = useMemo(() => {
    const lastIdx = Math.max(0, chartDisplayCandles.length - 1);
    if (selectedTracked) {
      return Math.min(Math.max(lastIdx, anchorBarIdx + 12), anchorBarIdx + 24);
    }
    return Math.max(lastIdx + FUTURE_PROJECTION_BARS, anchorBarIdx + FUTURE_PROJECTION_BARS);
  }, [selectedTracked, chartDisplayCandles.length, anchorBarIdx]);

  // Include active Entry / SL / TP1 / TP2 levels in AuroraChart auto-scale so targets never clip off-screen.
  const chartPriceScale = useMemo<PriceScaleConfig>(() => {
    if (!hasFuturePosition || !activePlan) {
      return { autoScale: true, includeBounds: null };
    }
    const target = activePlan.takeProfit2 > 0 ? activePlan.takeProfit2 : activePlan.takeProfit1;
    const min = Math.min(activePlan.entryPrice, activePlan.stopLoss, activePlan.takeProfit1, target);
    const max = Math.max(activePlan.entryPrice, activePlan.stopLoss, activePlan.takeProfit1, target);
    if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) {
      return { autoScale: true, includeBounds: null };
    }
    return {
      autoScale: true,
      scaleMargins: { top: 0.12, bottom: 0.12 },
      includeBounds: { min, max },
    };
  }, [hasFuturePosition, activePlan]);

  // Project position box FORWARD into future bar space (never plastered across historical bars).
  const auroraBoxes = useMemo<BoxOverlay[]>(() => {
    if (!hasFuturePosition || !activePlan) return [];
    const target = activePlan.takeProfit2 > 0 ? activePlan.takeProfit2 : activePlan.takeProfit1;
    const startBarIndex = anchorBarIdx;
    const endBarIndex = positionEndBarIdx;
    const out: BoxOverlay[] = [
      {
        id: "playbook-position-rr",
        kind: "risk_reward",
        top: Math.max(activePlan.entryPrice, target, activePlan.stopLoss),
        bottom: Math.min(activePlan.entryPrice, target, activePlan.stopLoss),
        startBarIndex,
        endBarIndex,
        color: "#10B981",
        riskReward: {
          entry: activePlan.entryPrice,
          target,
          stop: activePlan.stopLoss,
          ratio: activePlan.rrRatio > 0 ? activePlan.rrRatio : 2,
        },
      },
    ];
    if (
      activePlan.entryMin > 0 &&
      activePlan.entryMax > 0 &&
      Math.abs(activePlan.entryMax - activePlan.entryMin) > 1e-6
    ) {
      out.push({
        id: "playbook-entry-zone",
        kind: "custom",
        top: Math.max(activePlan.entryMin, activePlan.entryMax),
        bottom: Math.min(activePlan.entryMin, activePlan.entryMax),
        startBarIndex,
        endBarIndex,
        color: "rgba(59, 130, 246, 0.22)",
        borderColor: "rgba(59, 130, 246, 0.55)",
        borderWidth: 1,
      });
    }
    return out;
  }, [hasFuturePosition, activePlan, anchorBarIdx, positionEndBarIdx]);

  const auroraSegments = useMemo<SegmentOverlay[]>(() => {
    if (!hasFuturePosition || !activePlan) return [];
    const x1 = anchorBarIdx;
    const x2 = positionEndBarIdx;
    const segs: SegmentOverlay[] = [
      {
        id: "pb-entry",
        x1,
        x2,
        y1: activePlan.entryPrice,
        y2: activePlan.entryPrice,
        color: "#3B82F6",
        lineWidth: 1.5,
        lineStyle: "solid",
        label: `ENTRY ${formatSignalPrice(activePlan.entryPrice, chartSymbol)}`,
        compactLabel: "ENTRY",
        labelPosition: "right",
        labelLane: "position",
        endpointStart: "hollow_circle",
      },
      {
        id: "pb-sl",
        x1,
        x2,
        y1: activePlan.stopLoss,
        y2: activePlan.stopLoss,
        color: "#EF4444",
        lineWidth: 1.25,
        lineStyle: "dashed",
        label: `SL ${formatSignalPrice(activePlan.stopLoss, chartSymbol)}`,
        compactLabel: "SL",
        labelPosition: "right",
        labelLane: "position",
      },
      {
        id: "pb-tp1",
        x1,
        x2,
        y1: activePlan.takeProfit1,
        y2: activePlan.takeProfit1,
        color: "#10B981",
        lineWidth: 1.25,
        lineStyle: "dashed",
        label: `TP1 ${formatSignalPrice(activePlan.takeProfit1, chartSymbol)}`,
        compactLabel: "TP1",
        labelPosition: "right",
        labelLane: "position",
      },
    ];
    if (
      activePlan.takeProfit2 > 0 &&
      Math.abs(activePlan.takeProfit2 - activePlan.takeProfit1) > 1e-6
    ) {
      segs.push({
        id: "pb-tp2",
        x1,
        x2,
        y1: activePlan.takeProfit2,
        y2: activePlan.takeProfit2,
        color: "#10B981",
        lineWidth: 1.25,
        lineStyle: "dotted",
        label: `TP2 ${formatSignalPrice(activePlan.takeProfit2, chartSymbol)}`,
        compactLabel: "TP2",
        labelPosition: "right",
        labelLane: "position",
      });
    }
    return segs;
  }, [hasFuturePosition, activePlan, anchorBarIdx, positionEndBarIdx, chartSymbol]);

  const auroraMarkers = useMemo<MarkerOverlay[]>(() => {
    if (!hasFuturePosition || !activePlan || chartDisplayCandles.length === 0) return [];
    const out: MarkerOverlay[] = [];
    const anchorBar = chartDisplayCandles[anchorBarIdx];
    if (anchorBar) {
      const isLong =
        activePlan.direction === "BUY" ||
        (activePlan.direction === "WAIT" && activePlan.takeProfit1 > activePlan.entryPrice);
      out.push({
        time: anchorBar.time,
        position: isLong ? "belowBar" : "aboveBar",
        color: isLong ? "#10B981" : "#EF4444",
        shape: isLong ? "arrowUp" : "arrowDown",
        text: activePlan.direction === "WAIT" ? "SETUP" : activePlan.direction,
        kind: "signal",
        variant: "solid",
        priority: 100,
      });
    }
    if (liveTracking && liveTracking.fillBarIdx !== null && liveTracking.fillBarIdx !== anchorBarIdx) {
      const fillBar = chartDisplayCandles[liveTracking.fillBarIdx];
      if (fillBar) {
        out.push({
          time: fillBar.time,
          position: "inBar",
          color: "#3B82F6",
          shape: "circle",
          text: isVi ? "KHỚP" : "FILL",
          kind: "position",
          variant: "solid",
          priority: 110,
        });
      }
    }
    return out;
  }, [hasFuturePosition, activePlan, chartDisplayCandles, anchorBarIdx, liveTracking, isVi]);

  const chartDecimals = useMemo(() => {
    if (selectedTracked) {
      if (chartSymbol.includes("JPY")) return 3;
      if (chartSymbol === "XAUUSD" || chartSymbol === "BTCUSD" || chartSymbol === "ETHUSD") return 2;
      return 5;
    }
    return series?.decimals ?? 2;
  }, [selectedTracked, chartSymbol, series]);

  const scorePct = useMemo(() => {
    if (!signal || signal.scorecard.maxPossibleScore <= 0) return 0;
    return Math.round((signal.scorecard.totalScore / signal.scorecard.maxPossibleScore) * 100);
  }, [signal]);

  useEffect(() => {
    return () => {
      btAbortRef.current?.abort();
    };
  }, []);

  const handleSelectTrackedRow = useCallback((sig: TrackedSignalView) => {
    setSelectedTracked((prev) => {
      const next = prev?.id === sig.id ? null : sig;
      if (next) {
        requestAnimationFrame(() => {
          chartSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      }
      return next;
    });
  }, []);
  const handleSelectSymbol = (next: string) => {
    setSelectedTracked(null);
    setSymbol(next);
  };
  const handleSelectTf = (next: string) => {
    setSelectedTracked(null);
    setTimeframe(next);
  };
  const handleSelectSource = (next: CandleSource) => {
    setSelectedTracked(null);
    setSource(next);
  };

  return (
    <main data-slot="playbook" className="flex-1 min-w-0 min-h-0 overflow-y-auto scrollbar-thin bg-background text-foreground">
      <div className="mx-auto w-full max-w-[1560px] px-3 sm:px-5 pt-3 pb-20 sm:pb-6 space-y-4">
        {/* Compact Dashboard Toolbar reusing Terminal DeskSymbolPicker & TimeframeBar */}
        <header className="flex flex-col gap-2.5 border-b border-border/70 dark:border-white/[0.08] pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
              <h1 className="text-lg font-semibold tracking-tight text-foreground">
                Playbook Dashboard
              </h1>
              <p className="text-xs text-muted-foreground">
                {isVi
                  ? "Mô phỏng theo nến và đối chiếu lịch sử tín hiệu."
                  : "Candle-based simulation and signal history."}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => setRefresh((n) => n + 1)}
                disabled={selectedTracked ? trackedDetailLoading : signalLoading || seriesLoading}
                className="h-7 gap-1.5 text-[11px]"
              >
                <RefreshCwIcon className={cn("size-3", (signalLoading || seriesLoading) && "animate-spin")} />
                <span>{isVi ? "Quét lại" : "Rescan"}</span>
              </Button>
              <Link
                to="/"
                className="inline-flex h-7 items-center gap-1 rounded-[10px] border border-border/70 dark:border-white/[0.12] px-2.5 text-[11px] font-medium text-foreground hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span>{isVi ? "Mở Terminal" : "Open Terminal"}</span>
                <ArrowUpRightIcon className="size-3" />
              </Link>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <DeskSymbolPicker
              symbol={symbol}
              isVi={isVi}
              dataSource={source}
              livePrice={!selectedTracked ? (series?.last ?? null) : null}
              decimals={chartDecimals}
              onSelect={handleSelectSymbol}
              surface="pill"
            />

            <TimeframeBar
              timeframe={timeframe}
              onTimeframeChange={handleSelectTf}
              compact
            />

            <HtfPill value={htf} onChange={(value) => { setSelectedTracked(null); setHtf(value); }} />

            <div className="inline-flex items-center rounded-[10px] border border-border/70 dark:border-white/[0.12] bg-card p-0.5">
              {SOURCE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectSource(opt.id)}
                  aria-pressed={source === opt.id}
                  className={cn(
                    "h-6 rounded-[8px] px-2.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                    source === opt.id
                      ? "bg-foreground text-background"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center rounded-[10px] border border-border/70 dark:border-white/[0.12] bg-card p-0.5">
              {MODEL_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setSelectedTracked(null);
                    setModel(opt.id);
                  }}
                  aria-pressed={model === opt.id}
                  className={cn(
                    "h-6 rounded-[8px] px-2.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                    model === opt.id
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {isVi ? opt.labelVi : opt.labelEn}
                </button>
              ))}
            </div>

            <span className="w-full sm:w-auto sm:ml-auto font-mono text-[10.5px] text-muted-foreground">
              {selectedTracked
                ? isVi
                  ? `Đang xem dòng sổ: ${chartSymbol} ${chartTf.toUpperCase()}`
                  : `Inspecting ledger: ${chartSymbol} ${chartTf.toUpperCase()}`
                : `${feedStatus} · ${isVi ? "Chỉ đọc" : "Read-only"}`}
            </span>
          </div>
        </header>

        {/* HERO DASHBOARD: AuroraChart (8/12) + Order Plan & Tracking Rail (4/12) */}
        <section
          ref={chartSectionRef}
          aria-label={isVi ? "Biểu đồ AuroraChart Playbook" : "Playbook AuroraChart Dashboard"}
          className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch scroll-mt-3"
        >
          <div className="lg:col-span-8 rounded-2xl border border-border/70 dark:border-white/[0.08] bg-card flex flex-col overflow-hidden">
            {/* Chart Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-border/60 dark:border-white/[0.08]">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="font-mono text-sm font-semibold text-foreground">
                  {chartSymbol}
                </span>
                <span className="font-mono text-[11px] uppercase text-muted-foreground">
                  {chartTf}
                </span>
                {!selectedTracked && series && (
                  <>
                    <span className="h-3.5 w-px bg-border/70 dark:bg-white/[0.12]" />
                    <span className="font-mono tabular-nums text-xs font-medium text-foreground">
                      {formatSignalPrice(series.last, chartSymbol)}
                    </span>
                    <span
                      className={cn(
                        "font-mono tabular-nums text-[11px]",
                        series.changePct >= 0 ? "text-primary" : "text-bear",
                      )}
                    >
                      {series.changePct >= 0 ? "+" : ""}
                      {series.changePct.toFixed(2)}%
                    </span>
                  </>
                )}
                <Badge variant="outline" size="sm" className="font-mono text-[9.5px] uppercase">
                  {activePlan ? activePlan.feedLabel : chartSource}
                </Badge>
                {anchorMisaligned && (
                  <Badge variant="warning" size="sm" className="text-[9.5px]">
                    {isVi ? "Lệch mốc nến" : "Nearest bar"}
                  </Badge>
                )}
                {liveTracking && (
                  <Badge variant={liveTracking.variant} size="sm" className="font-mono text-[9.5px]">
                    {!selectedTracked && (isVi ? "Mô phỏng · " : "Simulated · ")}{liveTracking.label}
                  </Badge>
                )}
                {selectedTracked && (
                  <Badge variant="info" size="sm" className="text-[9.5px]">
                    {usingTrackedSnapshot
                      ? isVi
                        ? "Ảnh nến tại mốc tín hiệu"
                        : "Milestone snapshot"
                      : isVi
                        ? "Lịch sử tín hiệu"
                        : "Historical slice"}
                  </Badge>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {selectedTracked && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => setSelectedTracked(null)}
                    className="h-6 px-2 text-[10.5px] gap-1"
                  >
                    <RotateCcwIcon className="size-3" />
                    <span>{isVi ? "Về Live" : "Back to Live"}</span>
                  </Button>
                )}
                <button
                  type="button"
                  onClick={() => setShowLevels((v) => !v)}
                  aria-pressed={showLevels}
                  className={cn(
                    "h-6 rounded-[8px] border px-2 text-[10.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                    showLevels
                      ? "border-primary/45 bg-primary/15 text-primary"
                      : "border-border/70 dark:border-white/[0.12] text-muted-foreground hover:text-foreground",
                  )}
                >
                  {isVi ? "Vị thế tương lai" : "Position Box"}
                </button>
              </div>
            </div>

            {/* WebGL2 AuroraChart Canvas */}
            <div className="flex-1 min-h-[360px] sm:min-h-[520px] relative bg-background flex flex-col justify-center">
              {!mounted ||
              (selectedTracked
                ? trackedDetailLoading || (trackedSeries.signalId === selectedTracked.id && trackedSeries.loading)
                : seriesLoading) ? (
                <div className="p-3">
                  <Skeleton className="h-[340px] sm:h-[490px] w-full rounded-xl" />
                </div>
              ) : !selectedTracked && seriesError ? (
                <div role="alert" className="flex flex-col items-center justify-center gap-2 py-24 text-center px-4">
                  <AlertTriangleIcon className="size-5 text-bear" />
                  <p className="text-sm font-medium text-foreground">
                    {isVi ? "Không tải được dữ liệu nến" : "Could not load candles"}
                  </p>
                  <p className="text-xs font-mono text-muted-foreground">{seriesError}</p>
                  <Button type="button" variant="outline" size="xs" onClick={() => setRefresh((n) => n + 1)}>
                    {isVi ? "Thử lại" : "Retry"}
                  </Button>
                </div>
              ) : chartDisplayCandles.length > 0 ? (
                <AuroraChart
                  candles={chartDisplayCandles}
                  boxes={auroraBoxes}
                  segments={auroraSegments}
                  markers={auroraMarkers}
                  height={isCompactViewport ? 360 : 520}
                  decimals={chartDecimals}
                  visibleBars={isCompactViewport ? 56 : 96}
                  extraRightBars={selectedTracked ? 10 : FUTURE_PROJECTION_BARS + 8}
                  priceScale={chartPriceScale}
                  symbol={chartSymbol}
                  timeframe={chartTf}
                  paneId="playbook-aurora"
                  enableDrawingTools={false}
                  hideFloatingDrawingTriggers={true}
                  showLatestOhlcLegend={true}
                  countdownTarget={
                    !selectedTracked
                      ? { symbol: chartSymbol, timeframe: chartTf, source: chartSource }
                      : undefined
                  }
                />
              ) : (
                <div className="flex flex-col items-center justify-center gap-2 py-24 text-center px-4">
                  <p className="text-sm font-medium text-foreground">
                    {selectedTracked
                      ? isVi
                        ? "Không có nến lịch sử quanh mốc xác nhận tín hiệu này"
                        : "No historical candles found near this signal's confirmation bar"
                      : isVi
                        ? `Không có nến ${chartSource.toUpperCase()} cho ${chartSymbol} ${chartTf.toUpperCase()}.`
                        : `No ${chartSource.toUpperCase()} candles available for ${chartSymbol} ${chartTf.toUpperCase()}.`}
                  </p>
                  {selectedTracked && trackedSeries.error && (
                    <p className="text-xs font-mono text-muted-foreground max-w-md">{trackedSeries.error}</p>
                  )}
                  {selectedTracked && (
                    <Button type="button" variant="outline" size="xs" onClick={() => setSelectedTracked(null)}>
                      {isVi ? "Quay về biểu đồ Live" : "Return to Live Chart"}
                    </Button>
                  )}
                </div>
              )}
            </div>

            {/* Bottom Levels Telemetry Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border/55 dark:divide-white/[0.07] border-t border-border/60 dark:border-white/[0.08] font-mono tabular-nums">
              <div className="px-4 py-2.5">
                <div className="text-[10px] font-sans uppercase text-muted-foreground">Entry</div>
                <div className="text-sm font-semibold text-info">
                  {activePlan && activePlan.entryPrice > 0
                    ? formatSignalPrice(activePlan.entryPrice, chartSymbol)
                    : "—"}
                </div>
              </div>
              <div className="px-4 py-2.5">
                <div className="text-[10px] font-sans uppercase text-muted-foreground">Stop Loss</div>
                <div className="text-sm font-semibold text-bear">
                  {activePlan && activePlan.stopLoss > 0
                    ? formatSignalPrice(activePlan.stopLoss, chartSymbol)
                    : "—"}
                </div>
              </div>
              <div className="px-4 py-2.5">
                <div className="text-[10px] font-sans uppercase text-muted-foreground">TP1 / TP2</div>
                <div className="text-sm font-semibold text-primary">
                  {activePlan && activePlan.takeProfit1 > 0
                    ? `${formatSignalPrice(activePlan.takeProfit1, chartSymbol)} / ${formatSignalPrice(activePlan.takeProfit2 || activePlan.takeProfit1, chartSymbol)}`
                    : "—"}
                </div>
              </div>
              <div className="px-4 py-2.5">
                <div className="text-[10px] font-sans uppercase text-muted-foreground">
                  {isVi ? "Khối lượng / Trạng thái" : "Lot / Status"}
                </div>
                <div className="text-sm font-semibold text-foreground">
                  {activePlan?.lotSize
                    ? `${activePlan.lotSize.toFixed(2)} · $${activePlan.riskUsd?.toFixed(0) ?? "—"}`
                    : liveTracking?.label ?? "—"}
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT RAIL: Verdict + Tracking + 9-Point Gates */}
          <aside className="lg:col-span-4 rounded-2xl border border-border/70 dark:border-white/[0.08] bg-card flex flex-col overflow-hidden">
            <div className="p-4 space-y-2.5 border-b border-border/60 dark:border-white/[0.08]">
              {activePlan ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-[8px] px-2 py-0.5 text-[11px] font-semibold font-mono",
                        activePlan.executable
                          ? "bg-primary/15 text-primary border border-primary/40"
                          : "bg-muted text-muted-foreground border border-border/70 dark:border-white/[0.1]",
                      )}
                    >
                      {activePlan.executable ? (
                        <ShieldCheckIcon className="size-3.5" />
                      ) : (
                        <ShieldAlertIcon className="size-3.5" />
                      )}
                      {activePlan.statusLabel}
                    </span>
                    <Badge
                      variant={
                        activePlan.direction === "BUY"
                          ? "success"
                          : activePlan.direction === "SELL"
                            ? "destructive"
                            : "outline"
                      }
                      size="sm"
                      className="font-mono text-[10.5px]"
                    >
                      {activePlan.direction}
                    </Badge>
                  </div>

                  <div>
                    <h2 className="text-base font-semibold text-foreground leading-snug">
                      {activePlan.setupLabel}
                    </h2>
                    <p className="text-[11px] font-mono text-muted-foreground mt-0.5">
                      {activePlan.feedLabel} · {formatTimeUtc7(activePlan.confirmedBarTime)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1 font-mono tabular-nums text-xs">
                    <div>
                      <span className="text-muted-foreground mr-1">{isVi ? "Điểm" : "Score"}</span>
                      <span className={cn("font-semibold", activePlan.score >= 8 ? "text-primary" : "text-foreground")}>
                        {activePlan.score}/{activePlan.maxScore}
                      </span>
                      <span className="ml-1 text-muted-foreground">({activePlan.grade})</span>
                    </div>
                    <div className="h-3.5 w-px bg-border/70 dark:bg-white/[0.12]" />
                    <div>
                      <span className="text-muted-foreground mr-1">R:R</span>
                      <span className="font-semibold text-foreground">
                        {activePlan.rrRatio > 0 ? `${activePlan.rrRatio.toFixed(2)}:1` : "—"}
                      </span>
                    </div>
                    {liveTracking && (
                      <>
                        <div className="h-3.5 w-px bg-border/70 dark:bg-white/[0.12]" />
                        <Badge variant={liveTracking.variant} size="sm" className="text-[9.5px] font-mono">
                          {!selectedTracked && (isVi ? "Mô phỏng · " : "Simulated · ")}{liveTracking.label}
                        </Badge>
                      </>
                    )}
                  </div>

                  {activePlan.invalidation && (
                    <p className="text-[11px] text-muted-foreground pt-1 border-t border-border/45 dark:border-white/[0.06]">
                      <span className="font-medium text-foreground">
                        {isVi ? "Vô hiệu: " : "Invalidation: "}
                      </span>
                      {activePlan.invalidation}
                    </p>
                  )}
                </>
              ) : signalLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-6 w-1/2" />
                  <Skeleton className="h-5 w-3/4" />
                </div>
              ) : (
                <p className="text-xs text-bear font-mono">{signalError ?? "No signal loaded"}</p>
              )}
            </div>

            <div className="p-4 space-y-2.5 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {selectedTracked
                    ? isVi
                      ? "Tiêu chí & lịch sử tín hiệu"
                      : "Signal Criteria & History"
                    : isVi
                      ? "Kiểm tra 9 điểm Playbook"
                      : "9-Point Playbook Gates"}
                </h3>
                <span className="font-mono tabular-nums text-[11px] text-muted-foreground">
                  {selectedTracked
                    ? activePlan && activePlan.maxScore > 0
                      ? `${Math.round((activePlan.score / activePlan.maxScore) * 100)}%`
                      : "—"
                    : `${scorePct}%`}
                </span>
              </div>

              <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className={cn(
                    "h-full transition-all duration-300",
                    (activePlan?.score ?? 0) >= 8 ? "bg-primary" : "bg-foreground/45",
                  )}
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(
                        0,
                        selectedTracked && activePlan && activePlan.maxScore > 0
                          ? Math.round((activePlan.score / activePlan.maxScore) * 100)
                          : scorePct,
                      ),
                    )}%`,
                  }}
                />
              </div>

              {selectedTracked ? (
                trackedDetailLoading ? (
                  <Skeleton className="h-44 w-full" />
                ) : activeTracked && activeTracked.criteria.length > 0 ? (
                  <div className="space-y-3">
                    <ul className="divide-y divide-border/40 dark:divide-white/[0.06]">
                      {activeTracked.criteria.map((item) => (
                        <li key={item.id} className="py-1.5 flex items-start gap-2">
                          <span
                            className={cn(
                              "mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-full border",
                              item.passed
                                ? "border-primary/50 bg-primary/15 text-primary"
                                : "border-border/70 dark:border-white/[0.12] text-muted-foreground",
                            )}
                          >
                            {item.passed ? <CheckIcon className="size-2.5" /> : <XIcon className="size-2.5" />}
                          </span>
                          <div className="min-w-0">
                            <div className="text-[11.5px] font-medium text-foreground leading-tight">
                              {item.label}
                            </div>
                            <div className="text-[10.5px] text-muted-foreground leading-snug break-words">
                              {item.reason}
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                    {trackedEvents.length > 0 && (
                      <div className="border-t border-border/50 dark:border-white/[0.07] pt-2 space-y-1">
                        <div className="text-[10px] font-semibold uppercase text-muted-foreground">
                          {isVi ? "Chuyển trạng thái" : "State Events"}
                        </div>
                        {trackedEvents.slice(-6).map((ev) => (
                          <div key={ev.id} className="flex items-center justify-between gap-2 text-[10.5px] font-mono">
                            <span className="text-foreground">
                              {ev.fromStatus ? `${ev.fromStatus} -> ${ev.toStatus}` : ev.toStatus}
                            </span>
                            <span className="text-muted-foreground">{formatTimeUtc7(ev.createdAtMs)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground pt-2">
                    {isVi
                      ? "Tín hiệu này không lưu chi tiết tiêu chí."
                      : "No stored gate criteria recorded for this signal."}
                  </p>
                )
              ) : signal ? (
                <ul className="divide-y divide-border/40 dark:divide-white/[0.06]">
                  {signal.scorecard.items.map((item) => {
                    const full = item.score >= item.maxScore && item.maxScore > 0;
                    const partial = item.score > 0 && item.score < item.maxScore;
                    return (
                      <li key={item.id} className="py-1.5 flex items-start justify-between gap-2.5">
                        <div className="flex items-start gap-2 min-w-0">
                          <span
                            className={cn(
                              "mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-full border",
                              full
                                ? "border-primary/50 bg-primary/15 text-primary"
                                : partial
                                  ? "border-warn/50 bg-warn/15 text-warn"
                                  : "border-border/70 dark:border-white/[0.12] text-muted-foreground",
                            )}
                          >
                            {full ? <CheckIcon className="size-2.5" /> : <XIcon className="size-2.5" />}
                          </span>
                          <div className="min-w-0">
                            <div className="text-[11.5px] font-medium text-foreground leading-tight">
                              {isVi ? item.nameVi : item.name}
                            </div>
                            <div className="text-[10.5px] text-muted-foreground leading-snug break-words">
                              {isVi ? item.reasonVi : item.reason}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono tabular-nums text-[11px] shrink-0 text-foreground">
                          {item.score}/{item.maxScore}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <Skeleton className="h-44 w-full" />
              )}
            </div>
          </aside>
        </section>

        {/* MIDDLE ANALYTICS: 6 Setups (7/12) + 200-Bar Probe (5/12) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 rounded-2xl border border-border/70 dark:border-white/[0.08] bg-card overflow-hidden">
            <div className="px-4 py-3 border-b border-border/60 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {isVi ? "6 Setup cốt lõi · Live vs Shadow" : "6 Core Setups · Live vs Shadow"}
              </h2>
              <div className="flex flex-wrap items-center gap-1.5">
                <Micro size="compact" className="h-5 px-2 shadow-none bg-background">
                  <Micro.Label className="text-[10px]">Live:</Micro.Label>
                  <Micro.Mono className="text-[10.5px] font-semibold text-primary">
                    {executionSplit.liveLinkedCount}
                  </Micro.Mono>
                  <Micro.Mono className="text-[10px]">WR {formatWinRatePct(executionSplit.liveWinRate)}</Micro.Mono>
                </Micro>
                <Micro size="compact" className="h-5 px-2 shadow-none bg-background">
                  <Micro.Label className="text-[10px]">{isVi ? "Tín hiệu" : "Signal"}</Micro.Label>
                  <Micro.Mono className="text-[10px]">WR {formatWinRatePct(executionSplit.signalWinRate ?? null)}</Micro.Mono>
                </Micro>
                <Micro size="compact" className="h-5 px-2 shadow-none bg-background">
                  <Micro.Label className="text-[10px]">Shadow:</Micro.Label>
                  <Micro.Mono className="text-[10.5px] font-semibold text-warn">
                    {executionSplit.shadowOnlyCount}
                  </Micro.Mono>
                  {executionSplit.shadowWinRate !== null && (
                    <>
                      <Micro.Separator className="h-2.5" />
                      <Micro.Mono className="text-[10px] text-muted-foreground">
                        {formatWinRatePct(executionSplit.shadowWinRate)}
                      </Micro.Mono>
                    </>
                  )}
                </Micro>
              </div>
            </div>
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-border/50 dark:border-white/[0.06] text-[10px] uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">Setup</th>
                  <th className="hidden sm:table-cell px-3 py-2 font-medium">
                    {isVi ? "Nguyên tắc" : "Thesis"}
                  </th>
                  <th className="px-2 py-2 font-medium text-right">{isVi ? "Đóng" : "N"}</th>
                  <th className="px-2 py-2 font-medium text-right">WR</th>
                  <th className="px-4 py-2 font-medium text-right">Exp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40 dark:divide-white/[0.05]">
                {CORE_SETUPS.map((row) => {
                  const stat = setupStats.get(row.id);
                  const isActive = signal?.setup === row.id && !selectedTracked;
                  return (
                    <tr key={row.id} className={isActive ? "bg-primary/5" : undefined}>
                      <td className="px-4 py-2 font-medium text-foreground">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span>{isVi ? row.nameVi : row.nameEn}</span>
                          {isActive && (
                            <Badge variant="success" size="sm" className="text-[9px]">
                              {isVi ? "Hiện tại" : "Active"}
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="hidden sm:table-cell px-3 py-2 text-[11px] text-muted-foreground">
                        {isVi ? row.descVi : row.descEn}
                      </td>
                      <td className="px-2 py-2 text-right font-mono tabular-nums text-foreground">
                        {ledgerLoading ? "—" : stat ? stat.closedCount : 0}
                      </td>
                      <td className="px-2 py-2 text-right font-mono tabular-nums text-foreground">
                        {ledgerLoading
                          ? "—"
                          : stat && stat.closedCount > 0 && stat.winRatePct !== null
                            ? `${stat.winRatePct.toFixed(1)}%`
                            : "—"}
                      </td>
                      <td
                        className={cn(
                          "px-4 py-2 text-right font-mono tabular-nums",
                          stat && stat.expectancyR !== null && stat.expectancyR > 0
                            ? "text-primary"
                            : "text-foreground",
                        )}
                      >
                        {ledgerLoading
                          ? "—"
                          : stat && stat.closedCount > 0 && stat.expectancyR !== null
                            ? `${stat.expectancyR >= 0 ? "+" : ""}${stat.expectancyR.toFixed(2)}R`
                            : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-border/70 dark:border-white/[0.08] bg-card p-4 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {isVi ? "Kiểm tra nhanh 200 nến" : "200-Bar Backtest Probe"}
                </h2>
                <p className="text-[11px] font-mono text-muted-foreground mt-0.5">
                  {source.toUpperCase()} · {symbol} {timeframe.toUpperCase()} · {model}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => void runBacktestProbe()}
                disabled={btLoading}
                className="h-7 gap-1.5 text-[11px]"
              >
                <PlayIcon className="size-3" />
                <span>{btLoading ? (isVi ? "Đang chạy..." : "Running...") : isVi ? "Chạy thử" : "Run Probe"}</span>
              </Button>
            </div>

            {btError ? (
              <p role="alert" className="text-xs font-mono text-bear">{btError}</p>
            ) : btResult ? (
              <div className="grid grid-cols-3 gap-3 font-mono tabular-nums py-2">
                <div>
                  <div className="text-[10px] font-sans uppercase text-muted-foreground">
                    {isVi ? "Số lệnh" : "Trades"}
                  </div>
                  <div className="text-lg font-semibold text-foreground">{btResult.totalTrades}</div>
                </div>
                <div>
                  <div className="text-[10px] font-sans uppercase text-muted-foreground">Win Rate</div>
                  <div className="text-lg font-semibold text-foreground">{btResult.winRate.toFixed(1)}%</div>
                </div>
                <div>
                  <div className="text-[10px] font-sans uppercase text-muted-foreground">Expectancy</div>
                  <div className={cn("text-lg font-semibold", btResult.expectancyR >= 0 ? "text-primary" : "text-bear")}>
                    {btResult.expectancyR >= 0 ? "+" : ""}
                    {btResult.expectancyR.toFixed(2)}R
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-sans uppercase text-muted-foreground">PF</div>
                  <div className="text-sm font-medium text-foreground">{btResult.profitFactor.toFixed(2)}</div>
                </div>
                <div>
                  <div className="text-[10px] font-sans uppercase text-muted-foreground">Max DD</div>
                  <div className="text-sm font-medium text-bear">{btResult.maxDrawdownPct.toFixed(2)}%</div>
                </div>
                <div>
                  <div className="text-[10px] font-sans uppercase text-muted-foreground">Total R</div>
                  <div className="text-sm font-medium text-foreground">
                    {btResult.totalPnlR >= 0 ? "+" : ""}
                    {btResult.totalPnlR.toFixed(2)}R
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground py-4">
                {isVi
                  ? "Bấm Chạy thử để kiểm định lại cấu hình đang chọn trên 200 nến cùng nguồn."
                  : "Click Run Probe to simulate the current pair/model across 200 single-source bars."}
              </p>
            )}

            <p className="text-[10.5px] text-muted-foreground border-t border-border/50 dark:border-white/[0.06] pt-2">
              {isVi
                ? "Mô phỏng lịch sử đơn nguồn (chưa trừ phí/swap). Không đại diện hiệu suất thật."
                : "Single-source historical simulation (excludes commission/swap). Not live performance."}
            </p>
          </div>
        </section>

        {/* INTERACTIVE SIGNAL LEDGER */}
        <section className="rounded-2xl border border-border/70 dark:border-white/[0.08] bg-card overflow-hidden">
          <div className="px-4 py-3 border-b border-border/60 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {isVi ? "Sổ tín hiệu (bấm dòng để theo dõi)" : "Signal Ledger (click a row to inspect)"}
            </h2>
            <span className="font-mono text-[10.5px] text-muted-foreground">
              {Math.min(10, trackedSignals.length)}/{trackedSignals.length} {isVi ? "bản ghi" : "rows"}
            </span>
          </div>

          {ledgerError ? (
            <div className="p-4 text-xs text-bear font-mono">{ledgerError}</div>
          ) : ledgerLoading ? (
            <div className="p-4 space-y-2">
              <Skeleton className="h-7 w-full" />
              <Skeleton className="h-7 w-full" />
              <Skeleton className="h-7 w-2/3" />
            </div>
          ) : trackedSignals.length === 0 ? (
            <p className="p-4 text-xs text-muted-foreground">
              {isVi ? "Chưa có tín hiệu nào." : "No tracked signals recorded yet."}
            </p>
          ) : (
            <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[11.5px]">
              <thead className="border-b border-border/50 dark:border-white/[0.06] text-[10px] uppercase text-muted-foreground">
                <tr>
                  <th className="px-3 sm:px-4 py-2 font-medium">Pair</th>
                  <th className="px-2 sm:px-3 py-2 font-medium">Setup</th>
                  <th className="hidden md:table-cell px-3 py-2 font-medium text-right">Entry</th>
                  <th className="hidden md:table-cell px-3 py-2 font-medium text-right">SL / TP1</th>
                  <th className="px-2 py-2 font-medium text-right">Score</th>
                  <th className="hidden sm:table-cell px-3 py-2 font-medium">Feed</th>
                  <th className="hidden sm:table-cell px-3 py-2 font-medium">Exec</th>
                  <th className="px-3 sm:px-4 py-2 font-medium text-right">State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40 dark:divide-white/[0.05]">
                {trackedSignals.slice(0, 10).map((sig) => {
                  const isSelected = selectedTracked?.id === sig.id;
                  const hasLink = hasLinkedVenueExecution(sig);
                  const execBadge =
                    hasLink && sig.verifiedByBroker
                      ? { label: "Verified", variant: "success" as const }
                      : hasLink
                        ? { label: "Unverified", variant: "info" as const }
                        : { label: "Simulated", variant: "warning" as const };
                  const feed = parseCanonicalFeed(sig.signalSource);
                  return (
                    <tr
                      key={sig.id}
                      data-signal-id={sig.id}
                      tabIndex={0}
                      onClick={() => handleSelectTrackedRow(sig)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleSelectTrackedRow(sig);
                        }
                      }}
                      className={cn(
                        "cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary",
                        isSelected ? "bg-primary/10" : "hover:bg-muted/35 dark:hover:bg-white/[0.03]",
                      )}
                    >
                      <td className="px-3 sm:px-4 py-2 font-mono font-medium text-foreground whitespace-nowrap">
                        {sig.symbol}{" "}
                        <span className="text-muted-foreground uppercase">{sig.timeframe}</span>
                      </td>
                      <td className="px-2 sm:px-3 py-2 text-muted-foreground">
                        <div className="text-foreground sm:text-muted-foreground">
                          {isVi
                            ? (sig.setupNameVi ?? formatSetupLabel(sig.setup))
                            : (sig.setupNameEn ?? formatSetupLabel(sig.setup))}
                        </div>
                        <span className="sm:hidden text-[9.5px] font-mono text-warn">
                          {execBadge.label}
                        </span>
                      </td>
                      <td className="hidden md:table-cell px-3 py-2 text-right font-mono tabular-nums text-foreground">
                        {formatSignalPrice(sig.entryPrice, sig.symbol)}
                      </td>
                      <td className="hidden md:table-cell px-3 py-2 text-right font-mono tabular-nums text-muted-foreground">
                        <span className="text-bear">{formatSignalPrice(sig.stopLoss, sig.symbol)}</span>
                        {" / "}
                        <span className="text-primary">{formatSignalPrice(sig.takeProfit1, sig.symbol)}</span>
                      </td>
                      <td className="px-2 py-2 text-right font-mono tabular-nums text-foreground whitespace-nowrap">
                        {sig.score}/{sig.maxScore}
                      </td>
                      <td className="hidden sm:table-cell px-3 py-2 font-mono uppercase text-muted-foreground">
                        {feed ? feed.toUpperCase() : "—"}
                      </td>
                      <td className="hidden sm:table-cell px-3 py-2">
                        <Badge variant={execBadge.variant} size="sm" className="text-[9.5px]">
                          {execBadge.label}
                        </Badge>
                      </td>
                      <td className="px-3 sm:px-4 py-2 text-right font-mono text-foreground whitespace-nowrap">
                        {sig.status}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
