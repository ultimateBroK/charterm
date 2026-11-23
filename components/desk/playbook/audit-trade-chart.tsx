"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  CameraIcon,
  CheckCircle2Icon,
  Loader2Icon,
  Maximize2Icon,
  RadioIcon,
  SparklesIcon,
} from "lucide-react";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Dialog } from "@/components/panelui/dialog";
import { Frame } from "@/components/panelui/frame";
import type { TradingCandle } from "@/lib/charts/types";
import type { OhlcBar } from "@/lib/forex/analyze";
import { sanitizeOhlcValues, toUnixSeconds } from "@/lib/forex/candle";
import type { BacktestTrade } from "@/lib/signals/price-action-backtester";
import {
  computeSignalRMultiples,
  isPlausibleBarForEntry,
  type TrackedSignalView,
} from "@/lib/signals/signal-lifecycle";
import {
  findBarIndexForTimestamp,
  getTimeframeMs,
  ohlcBarsToTradingCandles,
  resampleOhlcBars,
  selectPanoramicTimeframe,
  slicePanoramicWindow,
  SNAPSHOT_MAX_AUTO_BARS,
  SNAPSHOT_MAX_MANUAL_BARS,
  SNAPSHOT_MILESTONE_ORDER,
  SNAPSHOT_POST_BARS,
  SNAPSHOT_PRE_BARS,
  type SignalSnapshotBundle,
  type SnapshotMilestone,
} from "@/lib/signals/signal-snapshot";
import { cn } from "@/lib/utils";
import { formatPlaybookPrice } from "./format";
import { formatSignalClock, formatSignalDuration, formatSignedR } from "./signal-status";
import {
  TradeSnapshotSvg,
  type SnapshotEventNode,
  type SnapshotLevelDef,
  type SnapshotPositionBox,
} from "./trade-snapshot-svg";

interface AuditTradeChartProps {
  symbol: string;
  timeframe: string;
  decimals: number;
  isVi: boolean;
  anchorStartMs: number;
  anchorEndMs?: number | null;
  isTerminal: boolean;
  reportSymbol?: string;
  reportTimeframe?: string;
  initialCandles?: OhlcBar[];
  trackedSignal?: TrackedSignalView;
  backtestTrade?: BacktestTrade;
  /** Chart plot height in pixels, or "auto" to stretch vertically inside a flex container. */
  chartHeight?: number | "auto";
  /** CSS height/minHeight style applied to the chart slot when chartHeight="auto". */
  autoHeightCss?: string;
  /** Show bottom 3-cell telemetry strip (omit when parent displays dedicated Bento widgets). */
  showFooterStrip?: boolean;
  className?: string;
}

interface SnapshotApiData {
  signalId: string;
  symbol: string;
  baseTimeframe: string;
  timeframe: string;
  autoTimeframe: string;
  autoUpgraded: boolean;
  availableTimeframes: string[];
  activeMilestone: SnapshotMilestone | null;
  isLiveView: boolean;
  isPersistedCapture: boolean;
  truncatedStart: boolean;
  candles: TradingCandle[];
  bundle: SignalSnapshotBundle | null;
}

type MilestoneSelection = "auto" | "live" | SnapshotMilestone;

function parseSeriesCandles(raw: unknown): OhlcBar[] {
  if (!Array.isArray(raw)) return [];
  const out: OhlcBar[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const rawTime =
      typeof row.timestamp === "number"
        ? row.timestamp
        : typeof row.time === "number"
          ? row.time
          : NaN;
    const open = Number(row.open);
    const high = Number(row.high);
    const low = Number(row.low);
    const close = Number(row.close);
    if (!Number.isFinite(rawTime) || rawTime <= 0) continue;
    const clean = sanitizeOhlcValues(open, high, low, close);
    if (!clean) continue;
    out.push({
      timestamp: rawTime < 1e11 ? rawTime * 1000 : rawTime,
      open: clean.open,
      high: clean.high,
      low: clean.low,
      close: clean.close,
    });
  }
  return out;
}

function milestoneShortLabel(m: SnapshotMilestone, isVi: boolean): string {
  switch (m) {
    case "TP1_HIT":
      return "TP1";
    case "TP2_HIT":
      return "TP2";
    case "BE_HIT":
      return "BE";
    case "SL_HIT":
      return isVi ? "SL" : "SL";
  }
}

function parseTimestampMs(raw: number | string | null | undefined): number | null {
  if (raw == null) return null;
  const ms = typeof raw === "number" ? (raw < 1e11 ? raw * 1000 : raw) : Date.parse(raw);
  return Number.isFinite(ms) && ms > 0 ? ms : null;
}

/**
 * Institutional trade snapshot card with:
 * - Auto panoramic higher-timeframe upgrade when hold duration is long + manual TF override
 * - Persisted SQLite milestone snapshots (TP1_HIT -> updated on TP2_HIT / BE_HIT / SL_HIT)
 * - Collision-free right price rail, x-bounded Risk/Reward position box, trajectory & event pins
 * - Expandable fullscreen inspection modal
 */
export function AuditTradeChart({
  symbol,
  timeframe,
  decimals,
  isVi,
  anchorStartMs,
  anchorEndMs,
  isTerminal,
  reportSymbol,
  reportTimeframe,
  initialCandles,
  trackedSignal,
  backtestTrade,
  chartHeight = 240,
  autoHeightCss,
  showFooterStrip = false,
  className,
}: AuditTradeChartProps) {
  const baseTfKey = timeframe.toLowerCase();

  // Identity key resets user TF/milestone overrides when opening a different signal/trade
  const tradeIdentity = trackedSignal
    ? `live:${trackedSignal.id}`
    : backtestTrade
      ? `bt:${symbol.toUpperCase()}:${baseTfKey}:${backtestTrade.id}`
      : `snap:${symbol.toUpperCase()}:${baseTfKey}:${anchorStartMs}`;

  // Lifecycle revision key refreshes snapshot automatically when an open signal hits TP1/TP2/BE/SL
  const lifecycleRev = trackedSignal
    ? `${trackedSignal.status}:${trackedSignal.tp1HitAt ?? ""}:${trackedSignal.hitTime ?? ""}:${trackedSignal.snapshotSummary?.updatedAt ?? ""}`
    : `${anchorEndMs ?? ""}`;

  const [selectedTf, setSelectedTf] = useState<string>("auto");
  const [selectedMilestone, setSelectedMilestone] = useState<MilestoneSelection>("auto");
  const [expanded, setExpanded] = useState(false);

  const [candles, setCandles] = useState<TradingCandle[]>([]);
  const [activeTf, setActiveTf] = useState<string>(baseTfKey);
  const [autoTf, setAutoTf] = useState<string>(baseTfKey);
  const [autoUpgraded, setAutoUpgraded] = useState(false);
  const [availableTfs, setAvailableTfs] = useState<string[]>(() =>
    selectPanoramicTimeframe(baseTfKey, anchorStartMs, anchorEndMs).availableTimeframes,
  );
  const [bundle, setBundle] = useState<SignalSnapshotBundle | null>(null);
  const [activeMilestone, setActiveMilestone] = useState<SnapshotMilestone | null>(null);
  const [isLiveView, setIsLiveView] = useState(false);
  const [isPersistedCapture, setIsPersistedCapture] = useState(false);
  const [truncatedStart, setTruncatedStart] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset overrides when switching to another trade
  useEffect(() => {
    setSelectedTf("auto");
    setSelectedMilestone("auto");
    setExpanded(false);
  }, [tradeIdentity]);

  // Keep latest initialCandles in a ref so live SSE ticks never cause unwanted re-fetches
  const initialCandlesRef = useRef(initialCandles);
  initialCandlesRef.current = initialCandles;

  const referenceEntryPrice =
    trackedSignal?.entryFilledPrice ?? trackedSignal?.entryPrice ?? backtestTrade?.entryPrice ?? null;

  // Fetch / resolve snapshot data
  useEffect(() => {
    const controller = new AbortController();

    if (trackedSignal) {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams({
        action: "snapshot",
        id: trackedSignal.id,
        timeframe: selectedTf,
        milestone: selectedMilestone,
      });

      fetch(`/api/desk/playbook/signals?${params.toString()}`, {
        cache: "no-store",
        signal: controller.signal,
      })
        .then((res) => res.json())
        .then((json) => {
          if (controller.signal.aborted) return;
          if (!json?.success || !json.data) {
            setError(json?.error || (isVi ? "Không tải được snapshot kèo." : "Failed to load trade snapshot."));
            setCandles([]);
            return;
          }
          const data = json.data as SnapshotApiData;
          setCandles(data.candles ?? []);
          setActiveTf(data.timeframe || baseTfKey);
          setAutoTf(data.autoTimeframe || baseTfKey);
          setAutoUpgraded(Boolean(data.autoUpgraded));
          setAvailableTfs(data.availableTimeframes?.length ? data.availableTimeframes : [baseTfKey]);
          setBundle(data.bundle ?? null);
          setActiveMilestone(data.activeMilestone ?? null);
          setIsLiveView(Boolean(data.isLiveView));
          setIsPersistedCapture(Boolean(data.isPersistedCapture));
          setTruncatedStart(Boolean(data.truncatedStart));
          if (!data.candles?.length) {
            setError(isVi ? "Chưa có dữ liệu nến cho kèo này." : "No candle bars available for this trade.");
          }
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted) return;
          setError(err instanceof Error ? err.message : "Failed to load snapshot");
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });

      return () => controller.abort();
    }

    // Backtest / generic trade snapshot with panoramic TF & local OHLC resampling
    const effectiveEndMs = anchorEndMs ?? Date.now();
    const panoramic = selectPanoramicTimeframe(baseTfKey, anchorStartMs, effectiveEndMs);
    const isManual = selectedTf !== "auto";
    const resolvedTf = isManual ? selectedTf.toLowerCase() : panoramic.timeframe;
    const resolvedTfMs = getTimeframeMs(resolvedTf);

    setAutoTf(panoramic.timeframe);
    setAvailableTfs(panoramic.availableTimeframes);
    setActiveTf(resolvedTf);
    setAutoUpgraded(!isManual && panoramic.autoUpgraded);
    setBundle(null);
    setActiveMilestone(null);
    setIsLiveView(!isTerminal);
    setIsPersistedCapture(false);

    const localRaw = initialCandlesRef.current;
    const localMatches =
      Boolean(localRaw?.length) &&
      reportSymbol?.toUpperCase() === symbol.toUpperCase() &&
      reportTimeframe?.toLowerCase() === baseTfKey &&
      anchorStartMs >= localRaw![0]!.timestamp - resolvedTfMs &&
      (!isTerminal || !anchorEndMs || anchorEndMs <= localRaw![localRaw!.length - 1]!.timestamp + resolvedTfMs);

    if (localMatches && localRaw) {
      const bars = resolvedTf === baseTfKey ? localRaw : resampleOhlcBars(localRaw, resolvedTf, symbol);
      const converted = ohlcBarsToTradingCandles(bars, referenceEntryPrice);
      const sliced = slicePanoramicWindow(converted, anchorStartMs, anchorEndMs, {
        isFrozenEnd: isTerminal,
        timeframe: resolvedTf,
        preBars: SNAPSHOT_PRE_BARS,
        postBars: SNAPSHOT_POST_BARS,
        maxBars: isManual ? SNAPSHOT_MAX_MANUAL_BARS : SNAPSHOT_MAX_AUTO_BARS,
      });
      setCandles(sliced.candles);
      setTruncatedStart(sliced.truncatedStart);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    const params = new URLSearchParams({
      symbol: symbol.toUpperCase(),
      timeframe: resolvedTf,
      limit: "160",
    });
    if (isTerminal && anchorEndMs && Date.now() - anchorEndMs > 12 * resolvedTfMs) {
      params.set("beforeTs", String(anchorEndMs + (SNAPSHOT_POST_BARS + 6) * resolvedTfMs));
    }

    fetch(`/api/desk/series?${params.toString()}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then((res) => res.json())
      .then((json) => {
        if (controller.signal.aborted) return;
        const parsedBars = parseSeriesCandles(json?.candle?.data).filter(
          (bar) => referenceEntryPrice == null || isPlausibleBarForEntry(bar, referenceEntryPrice),
        );
        const converted = ohlcBarsToTradingCandles(parsedBars, referenceEntryPrice);
        const sliced = slicePanoramicWindow(converted, anchorStartMs, anchorEndMs, {
          isFrozenEnd: isTerminal,
          timeframe: resolvedTf,
          preBars: SNAPSHOT_PRE_BARS,
          postBars: SNAPSHOT_POST_BARS,
          maxBars: isManual ? SNAPSHOT_MAX_MANUAL_BARS : SNAPSHOT_MAX_AUTO_BARS,
        });
        setCandles(sliced.candles);
        setTruncatedStart(sliced.truncatedStart);
        if (sliced.candles.length === 0) {
          setError(isVi ? "Chưa có dữ liệu nến cho kèo này." : "No candle bars available for this trade.");
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Failed to load snapshot");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [
    anchorEndMs,
    anchorStartMs,
    baseTfKey,
    isTerminal,
    isVi,
    lifecycleRev,
    referenceEntryPrice,
    reportSymbol,
    reportTimeframe,
    selectedMilestone,
    selectedTf,
    symbol,
    trackedSignal?.id,
  ]);

  // Build semantic levels, x-bounded position box, event pins, and active highlight span
  const visualModel = useMemo(() => {
    const levels: SnapshotLevelDef[] = [];
    const events: SnapshotEventNode[] = [];
    let positionBox: SnapshotPositionBox | null = null;
    let activeSpan: { startIndex: number; endIndex: number } | null = null;
    let riskDist: number | null = null;
    let stance: "buy" | "sell" | undefined;

    if (candles.length === 0) {
      return { levels, events, positionBox, activeSpan, riskDist, stance };
    }

    const activeCap = activeMilestone ? bundle?.captures[activeMilestone] ?? null : null;
    const isViewingTp1Only = activeMilestone === "TP1_HIT";

    if (trackedSignal) {
      stance = trackedSignal.stance;
      const entry = trackedSignal.entryFilledPrice ?? trackedSignal.entryPrice;
      const { riskDist: rd, rrTp1, rrTp2 } = computeSignalRMultiples(trackedSignal);
      riskDist = rd;

      const beActive =
        isViewingTp1Only ||
        Boolean(trackedSignal.tp1HitAt) ||
        trackedSignal.status === "TP1_HIT" ||
        trackedSignal.status === "BE_HIT";
      const activeSl = isViewingTp1Only ? entry : trackedSignal.activeStopLoss;
      const entryEqualsBe = beActive && Math.abs(activeSl - entry) <= Math.pow(10, -decimals) * 1.5;

      // Merge Entry & BE pill cleanly when SL has moved to Entry (prevents duplicate overlapping pills)
      if (entryEqualsBe) {
        levels.push({
          id: "entry-be",
          price: entry,
          tag: "E/BE",
          color: "warning",
          dashArray: "5 3",
          priority: 10,
        });
        if (Math.abs(trackedSignal.stopLoss - entry) > Math.pow(10, -decimals)) {
          levels.push({
            id: "orig-sl",
            price: trackedSignal.stopLoss,
            tag: "SL0",
            color: "muted",
            dashArray: "2 4",
            priority: 2,
            subdued: true,
          });
        }
      } else {
        levels.push({
          id: "entry",
          price: entry,
          tag: "E",
          color: "info",
          dashArray: "4 3",
          priority: 9,
        });
        levels.push({
          id: "sl",
          price: activeSl,
          tag: beActive ? "BE" : "SL",
          color: beActive ? "warning" : "bear",
          dashArray: "4 3",
          priority: 8,
        });
      }

      levels.push({
        id: "tp1",
        price: trackedSignal.takeProfit1,
        tag: "TP1",
        color: "bull",
        dashArray: "2 3",
        priority: 7,
      });
      levels.push({
        id: "tp2",
        price: trackedSignal.takeProfit2,
        tag: "TP2",
        color: "bull",
        dashArray: "6 2",
        priority: 8,
      });

      const confirmIdx = findBarIndexForTimestamp(candles, trackedSignal.confirmedBarTime, activeTf);
      const fillIdx = findBarIndexForTimestamp(candles, trackedSignal.entryFilledAt, activeTf);
      const tp1Idx = findBarIndexForTimestamp(candles, trackedSignal.tp1HitAt, activeTf);
      const hitIdx = !isViewingTp1Only
        ? findBarIndexForTimestamp(candles, trackedSignal.hitTime, activeTf)
        : -1;

      if (confirmIdx >= 0 && confirmIdx !== fillIdx) {
        events.push({
          id: "confirm",
          index: confirmIdx,
          price: trackedSignal.entryPrice,
          kind: "confirm",
          label: "",
          color: "info",
          direction: trackedSignal.stance,
        });
      }

      const effectiveEntryIdx = fillIdx >= 0 ? fillIdx : confirmIdx;
      if (effectiveEntryIdx >= 0) {
        events.push({
          id: "entry",
          index: effectiveEntryIdx,
          price: entry,
          kind: "entry",
          label: trackedSignal.stance === "buy" ? "▲ BUY" : "▼ SELL",
          sublabel: formatSignalClock(trackedSignal.entryFilledAt ?? trackedSignal.confirmedBarTime),
          color: "info",
          direction: trackedSignal.stance,
        });
      }

      if (tp1Idx >= 0) {
        events.push({
          id: "tp1-hit",
          index: tp1Idx,
          price: trackedSignal.takeProfit1,
          kind: "tp1",
          label: "TP1",
          sublabel: isViewingTp1Only ? `${formatSignedR(activeCap?.realizedRr ?? rrTp1)}` : undefined,
          color: "bull",
          direction: trackedSignal.stance,
        });
      }

      if (!isViewingTp1Only && hitIdx >= 0 && trackedSignal.isTerminal) {
        const isWin = trackedSignal.status === "TP2_HIT" || trackedSignal.status === "BE_HIT";
        const isSl = trackedSignal.status === "SL_HIT" || trackedSignal.status === "INVALIDATED";
        const kind =
          trackedSignal.status === "TP2_HIT"
            ? "tp2"
            : trackedSignal.status === "BE_HIT"
              ? "be"
              : trackedSignal.status === "SL_HIT"
                ? "sl"
                : "void";
        const exitTag =
          trackedSignal.status === "TP2_HIT"
            ? "TP2"
            : trackedSignal.status === "BE_HIT"
              ? "BE"
              : trackedSignal.status === "SL_HIT"
                ? "SL"
                : trackedSignal.status;
        const exitPrice =
          trackedSignal.hitPrice ??
          (trackedSignal.status === "TP2_HIT"
            ? trackedSignal.takeProfit2
            : trackedSignal.status === "BE_HIT"
              ? entry
              : trackedSignal.stopLoss);

        events.push({
          id: "exit",
          index: hitIdx,
          price: exitPrice,
          kind,
          label: exitTag,
          sublabel:
            trackedSignal.status === "TP2_HIT" ||
            trackedSignal.status === "BE_HIT" ||
            trackedSignal.status === "SL_HIT"
              ? formatSignedR(trackedSignal.realizedRr ?? trackedSignal.floatingRr)
              : undefined,
          color: isWin ? "bull" : isSl ? "bear" : "warning",
          direction: trackedSignal.stance,
        });
      }

      const boxStart = effectiveEntryIdx >= 0 ? effectiveEntryIdx : 0;
      const boxEnd = isViewingTp1Only
        ? tp1Idx >= 0
          ? tp1Idx
          : candles.length - 1
        : hitIdx >= 0 && trackedSignal.isTerminal
          ? hitIdx
          : candles.length - 1;

      positionBox = {
        startIndex: boxStart,
        endIndex: Math.max(boxStart, boxEnd),
        entryPrice: entry,
        stopLoss: activeSl,
        originalStopLoss: trackedSignal.stopLoss,
        beActive,
        takeProfit1: trackedSignal.takeProfit1,
        takeProfit2: trackedSignal.takeProfit2,
        rrTp1,
        rrTp2,
        direction: trackedSignal.stance,
      };
      activeSpan = { startIndex: boxStart, endIndex: Math.max(boxStart, boxEnd) };
    } else if (backtestTrade) {
      stance = backtestTrade.direction;
      riskDist = Math.abs(backtestTrade.entryPrice - backtestTrade.stopLoss);
      const rrTp1 =
        riskDist > 0 ? Math.abs(backtestTrade.takeProfit1 - backtestTrade.entryPrice) / riskDist : 1;
      const rrTp2 =
        riskDist > 0 ? Math.abs(backtestTrade.takeProfit2 - backtestTrade.entryPrice) / riskDist : 2;
      const beActive = Boolean(backtestTrade.tp1Hit) || backtestTrade.exitReason === "be_after_tp1";

      levels.push(
        {
          id: "bt-entry",
          price: backtestTrade.entryPrice,
          tag: beActive ? "E/BE" : "E",
          color: beActive ? "warning" : "info",
          dashArray: "4 3",
          priority: 9,
        },
        {
          id: "bt-sl",
          price: backtestTrade.stopLoss,
          tag: beActive ? "SL0" : "SL",
          color: beActive ? "muted" : "bear",
          dashArray: "4 3",
          priority: beActive ? 3 : 8,
          subdued: beActive,
        },
        {
          id: "bt-tp1",
          price: backtestTrade.takeProfit1,
          tag: "TP1",
          color: "bull",
          dashArray: "2 3",
          priority: 7,
        },
        {
          id: "bt-tp2",
          price: backtestTrade.takeProfit2,
          tag: "TP2",
          color: "bull",
          dashArray: "6 2",
          priority: 8,
        },
      );

      const entryIdx = findBarIndexForTimestamp(candles, backtestTrade.entryTimestamp, activeTf);
      const exitIdx = findBarIndexForTimestamp(candles, backtestTrade.exitTimestamp, activeTf);
      if (entryIdx >= 0) {
        events.push({
          id: "bt-entry",
          index: entryIdx,
          price: backtestTrade.entryPrice,
          kind: "entry",
          label: backtestTrade.direction === "buy" ? "▲ BUY" : "▼ SELL",
          sublabel: formatSignalClock(backtestTrade.entryTimestamp),
          color: "info",
          direction: backtestTrade.direction,
        });
      }
      if (exitIdx >= 0) {
        const isWin = backtestTrade.pnlR >= 0;
        const exitLabel =
          backtestTrade.exitReason === "tp2_hit"
            ? "TP2"
            : backtestTrade.exitReason === "be_after_tp1"
              ? "BE"
              : backtestTrade.exitReason === "stop_loss"
                ? "SL"
                : "TP1";
        events.push({
          id: "bt-exit",
          index: exitIdx,
          price: backtestTrade.exitPrice,
          kind: backtestTrade.exitReason === "stop_loss" ? "sl" : "tp2",
          label: exitLabel,
          sublabel: formatSignedR(backtestTrade.pnlR),
          color: isWin ? "bull" : "bear",
          direction: backtestTrade.direction,
        });
      }

      const boxStart = entryIdx >= 0 ? entryIdx : 0;
      const boxEnd = exitIdx >= 0 ? exitIdx : candles.length - 1;
      positionBox = {
        startIndex: boxStart,
        endIndex: Math.max(boxStart, boxEnd),
        entryPrice: backtestTrade.entryPrice,
        stopLoss: backtestTrade.stopLoss,
        originalStopLoss: backtestTrade.stopLoss,
        beActive,
        takeProfit1: backtestTrade.takeProfit1,
        takeProfit2: backtestTrade.takeProfit2,
        rrTp1,
        rrTp2,
        direction: backtestTrade.direction,
      };
      activeSpan = { startIndex: boxStart, endIndex: Math.max(boxStart, boxEnd) };
    }

    return { levels, events, positionBox, activeSpan, riskDist, stance };
  }, [activeMilestone, activeTf, backtestTrade, bundle, candles, decimals, trackedSignal]);

  // Available milestone tabs from persisted bundle (+ Live runner tab when trade is still open at TP1)
  const milestoneTabs = useMemo(() => {
    if (!trackedSignal || !bundle) return [];
    const tabs: Array<{
      id: MilestoneSelection;
      label: string;
      clock: string;
      rr: number | null;
      tf: string;
      isLive?: boolean;
    }> = [];
    for (const m of SNAPSHOT_MILESTONE_ORDER) {
      const cap = bundle.captures[m];
      if (!cap) continue;
      tabs.push({
        id: m,
        label: milestoneShortLabel(m, isVi),
        clock: formatSignalClock(cap.capturedAt),
        rr: cap.realizedRr,
        tf: cap.timeframe.toUpperCase(),
      });
    }
    if (!trackedSignal.isTerminal && tabs.length > 0) {
      tabs.push({
        id: "live",
        label: "Live",
        clock: "",
        rr: trackedSignal.floatingRr,
        tf: autoTf.toUpperCase(),
        isLive: true,
      });
    }
    return tabs;
  }, [autoTf, bundle, isVi, trackedSignal]);

  const currentTabId: MilestoneSelection = isLiveView
    ? "live"
    : activeMilestone ?? (selectedMilestone === "live" ? "live" : "auto");

  const handleMilestoneTabKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (milestoneTabs.length < 2) return;
      const idx = milestoneTabs.findIndex((t) => t.id === currentTabId);
      if (e.key === "ArrowRight") {
        e.preventDefault();
        const next = milestoneTabs[(idx + 1) % milestoneTabs.length]!;
        setSelectedMilestone(next.id);
        setSelectedTf("auto");
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        const next = milestoneTabs[(idx - 1 + milestoneTabs.length) % milestoneTabs.length]!;
        setSelectedMilestone(next.id);
        setSelectedTf("auto");
      }
    },
    [currentTabId, milestoneTabs],
  );

  // Compute summary metrics for header & footer strip
  const direction = trackedSignal?.stance ?? backtestTrade?.direction ?? null;
  const resultR = trackedSignal
    ? activeMilestone && bundle?.captures[activeMilestone]
      ? bundle.captures[activeMilestone]!.realizedRr
      : trackedSignal.floatingRr
    : backtestTrade?.pnlR ?? null;

  const holdEndForDisplay =
    activeMilestone && bundle?.captures[activeMilestone]
      ? bundle.captures[activeMilestone]!.capturedAt
      : parseTimestampMs(trackedSignal?.hitTime) ?? parseTimestampMs(backtestTrade?.exitTimestamp) ?? Date.now();
  const holdStartForDisplay =
    trackedSignal?.entryFilledAt ?? trackedSignal?.confirmedBarTime ?? backtestTrade?.entryTimestamp ?? anchorStartMs;
  const holdDurationText = formatSignalDuration(holdStartForDisplay, holdEndForDisplay);

  const captureStatusText = useMemo(() => {
    if (backtestTrade) {
      return isVi ? `Backtest · ${activeTf.toUpperCase()}` : `Backtest · ${activeTf.toUpperCase()}`;
    }
    if (!bundle) {
      return isLiveView
        ? isVi
          ? "Trực tiếp · chưa chạm TP"
          : "Live · awaiting TP"
        : isVi
          ? `Đã đóng · ${activeTf.toUpperCase()}`
          : `Closed · ${activeTf.toUpperCase()}`;
    }
    const captured = SNAPSHOT_MILESTONE_ORDER.filter((m) => Boolean(bundle.captures[m]));
    if (captured.length >= 2) {
      const chain = captured.map((m) => milestoneShortLabel(m, isVi)).join(" → ");
      return isVi ? `Đã cập nhật: ${chain}` : `Updated: ${chain}`;
    }
    const only = captured[0]!;
    return isVi
      ? `Chụp mốc ${milestoneShortLabel(only, isVi)} (${formatSignalClock(bundle.captures[only]!.capturedAt)})`
      : `Captured ${milestoneShortLabel(only, isVi)} (${formatSignalClock(bundle.captures[only]!.capturedAt)})`;
  }, [activeTf, backtestTrade, bundle, isLiveView, isVi]);

  const chartAriaLabel = `${symbol.toUpperCase()} ${activeTf.toUpperCase()} ${direction?.toUpperCase() ?? ""} trade snapshot`;

  const renderChartBody = (slotHeight: number | "auto", slotCss?: string) => {
    const isAuto = slotHeight === "auto";
    const boxStyle = isAuto
      ? slotCss
        ? { height: slotCss, minHeight: 190 }
        : { minHeight: 190 }
      : { height: slotHeight };
    return (
      <>
        {loading && candles.length === 0 ? (
          <div
            style={boxStyle}
            className={cn(
              "flex items-center justify-center gap-2 text-xs text-muted-foreground",
              isAuto && "flex-1 min-h-0",
            )}
          >
            <Loader2Icon className="size-4 animate-spin text-primary" aria-hidden="true" />
            <span>{isVi ? "Đang dựng snapshot toàn cảnh..." : "Building panoramic snapshot..."}</span>
          </div>
        ) : error && candles.length === 0 ? (
          <div
            style={boxStyle}
            className={cn(
              "flex items-center justify-center px-4 text-center text-xs text-muted-foreground",
              isAuto && "flex-1 min-h-0",
            )}
          >
            {error}
          </div>
        ) : candles.length > 0 ? (
          <div
            style={isAuto ? boxStyle : undefined}
            className={isAuto ? "relative flex flex-1 min-h-0 flex-col" : "relative"}
          >
            {loading ? (
              <div className="pointer-events-none absolute right-2 top-1.5 z-20 inline-flex items-center gap-1 rounded-md border border-border/70 bg-background/90 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                <Loader2Icon className="size-3 animate-spin text-primary" aria-hidden="true" />
                {activeTf.toUpperCase()}
              </div>
            ) : null}
            <TradeSnapshotSvg
              candles={candles}
              decimals={decimals}
              height={slotHeight}
              minHeight={190}
              isVi={isVi}
              symbol={symbol}
              timeframe={activeTf}
              levels={visualModel.levels}
              positionBox={visualModel.positionBox}
              events={visualModel.events}
              activeSpan={visualModel.activeSpan}
              referenceEntryPrice={referenceEntryPrice}
              referenceRiskDist={visualModel.riskDist}
              stance={visualModel.stance}
              ariaLabel={chartAriaLabel}
            />
          </div>
        ) : null}
      </>
    );
  };

  const renderTfSwitcher = () => (
    <div
      role="group"
      aria-label={isVi ? "Chọn khung thời gian snapshot" : "Snapshot timeframe"}
      className="flex items-center gap-0.5 overflow-x-auto rounded-lg border border-border/70 bg-muted/40 p-0.5"
    >
      <button
        type="button"
        aria-pressed={selectedTf === "auto"}
        onClick={() => setSelectedTf("auto")}
        title={
          isVi
            ? `Tự động chọn khung toàn cảnh (${autoTf.toUpperCase()})`
            : `Auto panoramic timeframe (${autoTf.toUpperCase()})`
        }
        className={cn(
          "relative min-h-6 shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10.5px] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-ring",
          selectedTf === "auto"
            ? "bg-background text-primary font-semibold after:absolute after:inset-x-1.5 after:bottom-0 after:border-b-2 after:border-primary"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        Auto
      </button>
      {availableTfs.map((tf) => {
        const isSelected = selectedTf !== "auto" && selectedTf.toLowerCase() === tf.toLowerCase();
        const isAutoMatch = selectedTf === "auto" && activeTf.toLowerCase() === tf.toLowerCase();
        return (
          <button
            key={tf}
            type="button"
            aria-pressed={isSelected}
            onClick={() => setSelectedTf(tf)}
            className={cn(
              "relative min-h-6 shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10.5px] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-ring",
              isSelected
                ? "bg-background text-foreground font-semibold after:absolute after:inset-x-1.5 after:bottom-0 after:border-b-2 after:border-primary"
                : isAutoMatch
                  ? "text-primary/90 font-medium"
                  : "text-muted-foreground hover:text-foreground",
            )}
          >
            {tf.toUpperCase()}
          </button>
        );
      })}
    </div>
  );

  const renderMilestoneBar = () => {
    if (milestoneTabs.length === 0) return null;
    return (
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-border/60 bg-muted/20 px-2.5 py-1">
        <div
          role="tablist"
          aria-label={isVi ? "Các mốc snapshot đã chụp" : "Captured milestone snapshots"}
          onKeyDown={handleMilestoneTabKeyDown}
          className="flex items-center gap-1 overflow-x-auto"
        >
          {milestoneTabs.map((tab) => {
            const isSelected = currentTabId === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  setSelectedMilestone(tab.id);
                  setSelectedTf("auto");
                }}
                className={cn(
                  "relative inline-flex min-h-6 shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10.5px] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-ring",
                  isSelected
                    ? "border-primary/50 bg-primary/15 text-foreground font-semibold after:absolute after:inset-x-2 after:bottom-0 after:border-b-2 after:border-primary"
                    : "border-border/60 bg-background/60 text-muted-foreground hover:text-foreground",
                )}
              >
                {tab.isLive ? (
                  <RadioIcon className="size-2.5 text-bull animate-pulse" aria-hidden="true" />
                ) : (
                  <CheckCircle2Icon className="size-2.5 text-bull" aria-hidden="true" />
                )}
                <span>{tab.label}</span>
                {tab.clock ? <span className="text-[10px] text-muted-foreground">{tab.clock}</span> : null}
                {tab.rr != null && Number.isFinite(tab.rr) ? (
                  <span className={cn("text-[10px]", tab.rr >= 0 ? "text-bull" : "text-bear")}>
                    {formatSignedR(tab.rr)}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <span className="font-mono text-[10px] text-muted-foreground whitespace-nowrap">
          {isPersistedCapture ? (isVi ? "Lưu SQLite" : "Saved") : isLiveView ? "Live" : activeTf.toUpperCase()}
        </span>
      </div>
    );
  };

  return (
    <>
      <Frame
        variant="band"
        data-testid="audit-trade-chart"
        className={cn(
          "overflow-hidden rounded-xl p-1",
          chartHeight === "auto" && "flex flex-1 min-h-0 flex-col",
          className,
        )}
      >
        {/* Compact single-row toolbar: panoramic TF tag + TF switcher + bar count + Expand */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 px-2 py-1 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <CameraIcon className="size-3.5 text-primary shrink-0" aria-hidden="true" />
            {autoUpgraded ? (
              <Badge
                variant="secondary"
                size="sm"
                title={
                  isVi
                    ? `Tự động nâng từ ${baseTfKey.toUpperCase()} lên ${activeTf.toUpperCase()} để chụp toàn cảnh lệnh hold lâu`
                    : `Auto-upgraded from ${baseTfKey.toUpperCase()} to ${activeTf.toUpperCase()} for full trade panorama`
                }
                className="font-mono text-[10px] gap-0.5 px-1.5 py-0 text-primary border border-primary/30 bg-primary/10"
              >
                <SparklesIcon className="size-2.5 shrink-0" aria-hidden="true" />
                <span>{baseTfKey.toUpperCase()}</span>
                <ArrowRightIcon className="size-2.5 shrink-0" aria-hidden="true" />
                <span>{activeTf.toUpperCase()}</span>
              </Badge>
            ) : (
              <Badge variant="outline" size="sm" className="font-mono text-[10px] px-1.5 py-0">
                {activeTf.toUpperCase()}
              </Badge>
            )}
            {candles.length > 0 ? (
              <span className="font-mono text-[10px] text-muted-foreground whitespace-nowrap">
                {candles.length} {isVi ? "nến" : "bars"}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-1 min-w-0">
            {renderTfSwitcher()}
            <Button
              variant="ghost"
              size="xs"
              type="button"
              onClick={() => setExpanded(true)}
              aria-label={isVi ? "Mở rộng snapshot toàn màn hình" : "Expand trade snapshot"}
              title={isVi ? "Mở rộng snapshot" : "Expand snapshot"}
              className="size-6 p-0 shrink-0 text-muted-foreground hover:text-foreground"
            >
              <Maximize2Icon className="size-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>

        <Frame.Panel
          className={cn(
            "relative overflow-hidden rounded-lg bg-background p-0",
            chartHeight === "auto" && "flex flex-1 min-h-0 flex-col",
          )}
          onTouchStart={(e) => e.stopPropagation()}
        >
          {renderMilestoneBar()}

          {/* Hint banner when user forced a small TF that truncates the trade's Entry */}
          {truncatedStart && selectedTf !== "auto" && autoTf !== activeTf ? (
            <div className="flex items-center justify-between gap-2 border-b border-warning/30 bg-warning/10 px-2.5 py-1 text-[11px] text-warning">
              <span className="inline-flex items-center gap-1 min-w-0 truncate">
                <AlertCircleIcon className="size-3 shrink-0" aria-hidden="true" />
                {isVi
                  ? `Lệnh giữ lâu hơn 140 nến ${activeTf.toUpperCase()} — phần Entry bị khuất.`
                  : `Hold exceeds 140 ${activeTf.toUpperCase()} bars — entry cropped.`}
              </span>
              <button
                type="button"
                onClick={() => setSelectedTf("auto")}
                className="shrink-0 rounded border border-warning/40 bg-warning/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold hover:bg-warning/25 cursor-pointer"
              >
                {isVi ? `Toàn cảnh ${autoTf.toUpperCase()}` : `Fit ${autoTf.toUpperCase()}`}
              </button>
            </div>
          ) : null}

          <div className={chartHeight === "auto" ? "flex flex-1 min-h-0 flex-col px-1 py-1" : "px-1 py-1"}>
            {renderChartBody(chartHeight, autoHeightCss)}
          </div>

          {showFooterStrip ? (
            <div className="grid grid-cols-3 divide-x divide-border/60 border-t border-border/60 bg-muted/20 font-mono text-[10.5px] tabular-nums">
              <div className="px-2.5 py-1 min-w-0">
                <div className="text-[9.5px] uppercase tracking-wider text-muted-foreground">
                  {isVi ? "Thời gian giữ" : "Hold span"}
                </div>
                <div className="truncate font-semibold text-foreground">
                  {holdDurationText || "—"} · {activeTf.toUpperCase()}
                </div>
              </div>
              <div className="px-2.5 py-1 min-w-0">
                <div className="text-[9.5px] uppercase tracking-wider text-muted-foreground">MFE / MAE</div>
                <div className="truncate font-semibold">
                  {trackedSignal ? (
                    <>
                      <span className="text-bull">+{(trackedSignal.maxFavorablePips ?? 0).toFixed(1)}p</span>
                      <span className="text-muted-foreground"> / </span>
                      <span className="text-bear">-{(trackedSignal.maxAdversePips ?? 0).toFixed(1)}p</span>
                    </>
                  ) : backtestTrade ? (
                    <>
                      <span className="text-bull">+{formatPlaybookPrice(backtestTrade.mfePoints, decimals)}</span>
                      <span className="text-muted-foreground"> / </span>
                      <span className="text-bear">-{formatPlaybookPrice(backtestTrade.maePoints, decimals)}</span>
                    </>
                  ) : (
                    "—"
                  )}
                </div>
              </div>
              <div className="px-2.5 py-1 min-w-0">
                <div className="text-[9.5px] uppercase tracking-wider text-muted-foreground">
                  {isVi ? "Mốc Snapshot" : "Capture"}
                </div>
                <div className="truncate font-semibold text-foreground" title={captureStatusText}>
                  {captureStatusText}
                </div>
              </div>
            </div>
          ) : null}
        </Frame.Panel>
      </Frame>

      {/* Fullscreen / Wide Inspection Dialog */}
      <Dialog open={expanded} onOpenChange={setExpanded}>
        <Dialog.Content variant="plain" size="lg" className="max-w-[min(94vw,980px)]">
          <Dialog.Header
            title={`${symbol.toUpperCase()} · ${activeTf.toUpperCase()} ${direction ? `(${direction.toUpperCase()})` : ""}`}
            description={`${captureStatusText}${holdDurationText ? ` · ${isVi ? "Giữ lệnh" : "Hold"} ${holdDurationText}` : ""}`}
          >
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              {renderTfSwitcher()}
              {resultR != null && Number.isFinite(resultR) ? (
                <Badge
                  variant={resultR > 0 ? "success" : resultR < 0 ? "destructive" : "outline"}
                  size="sm"
                  className="font-mono tabular-nums"
                >
                  {formatSignedR(resultR)}
                </Badge>
              ) : null}
            </div>
          </Dialog.Header>
          <Dialog.Body className="gap-2 pt-0">
            <div className="overflow-hidden rounded-xl border border-border/70 bg-background">
              {renderMilestoneBar()}
              <div className="p-2">{renderChartBody(420)}</div>
            </div>
          </Dialog.Body>
        </Dialog.Content>
      </Dialog>
    </>
  );
}
