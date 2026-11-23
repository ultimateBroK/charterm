"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangleIcon,
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  BanIcon,
  CameraIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  ChevronRightIcon,
  DatabaseIcon,
  EyeOffIcon,
  HistoryIcon,
  LockIcon,
  RadarIcon,
  SearchIcon,
  XIcon,
} from "lucide-react";
import type { PlaybookTelemetryReport } from "@/lib/playbook";
import type { BacktestTrade } from "@/lib/signals/price-action-backtester";
import {
  computeFixedLotForBalance,
  getAPlusRiskProfile,
  SETUP_METADATA,
  type ExecutionModel,
  type PriceActionSetupType,
} from "@/lib/signals/price-action-engine";
import type { SignalStatsSummary, TrackedSignalView } from "@/lib/signals/signal-lifecycle";
import { AreaChart, type AreaChartDatum } from "@/components/panelui/area-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Card } from "@/components/panelui/card";
import { Frame } from "@/components/panelui/frame";
import { FunnelChart, type FunnelDatum } from "@/components/panelui/funnel-chart";
import { Kpi } from "@/components/panelui/kpi";
import { MirrorAreaChart, type MirrorAreaChartDatum } from "@/components/panelui/mirror-area-chart";
import { Progress, type ProgressSegment } from "@/components/panelui/progress";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Sheet } from "@/components/panelui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/panelui/table";
import { cn } from "@/lib/utils";
import { AuditTradeChart } from "./audit-trade-chart";
import { formatPlaybookPrice } from "./format";
import {
  formatBacktestExitBadge,
  formatSignalClock,
  formatSignalDuration,
  formatSignalTimestamp,
  formatSignalTimestampDetailed,
  formatSignedR,
  parseScorecardSummary,
  signalStatusBadgeVariant,
  signalStatusShortLabel,
} from "./signal-status";

const SETUPS: Array<Exclude<PriceActionSetupType, "none">> = [
  "trend_pullback",
  "breakout_retest",
  "liquidity_sweep_reversal",
  "range_fade",
  "false_breakout",
  "smc_a_sequence",
];

type AuditSourceMode = "backtest" | "live";
type ScopeMode = "pair" | "all";
type StatusGroupFilter = "all" | "open" | "closed" | "invalidated";
type BacktestExitFilter = "all" | "tp2" | "be" | "sl";

export function PlaybookAuditView({
  report,
  isVi,
  onLiveSignalsMutated,
}: {
  report: PlaybookTelemetryReport;
  isVi: boolean;
  onLiveSignalsMutated?: (patch: {
    trackedSignal?: TrackedSignalView | null;
    liveStats?: SignalStatsSummary;
  }) => void;
}) {
  // Always default to Historical Backtest Proof so traders immediately see real verified strategy performance
  const [sourceMode, setSourceMode] = useState<AuditSourceMode>("backtest");

  // Live SQLite tracker state
  const [scope, setScope] = useState<ScopeMode>("all");
  const [setupFilter, setSetupFilter] = useState<"all" | Exclude<PriceActionSetupType, "none">>("all");
  const [modelFilter, setModelFilter] = useState<"all" | ExecutionModel>("all");
  const [statusGroup, setStatusGroup] = useState<StatusGroupFilter>("all");
  const [sourceFilter, setSourceFilter] = useState<"live" | "shadow" | "all">("live");
  const [liveSignals, setLiveSignals] = useState<TrackedSignalView[]>([]);
  const [liveStats, setLiveStats] = useState<SignalStatsSummary | null>(report.liveStats ?? null);
  const [loadingLive, setLoadingLive] = useState(false);
  const [scanningAll, setScanningAll] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [selectedLiveSignal, setSelectedLiveSignal] = useState<TrackedSignalView | null>(null);

  // Backtest detail drawer state
  const [selectedTrade, setSelectedTrade] = useState<BacktestTrade | null>(null);
  const [expandedScoreId, setExpandedScoreId] = useState<string | null>(null);

  const fetchLiveSignals = useCallback(async () => {
    setLoadingLive(true);
    try {
      const params = new URLSearchParams({
        symbol: scope === "pair" ? report.symbol : "ALL",
        timeframe: scope === "pair" ? report.timeframe : "all",
        setup: setupFilter,
        executionModel: modelFilter,
        statusGroup,
        source: sourceFilter,
        limit: "100",
      });
      const res = await fetch(`/api/desk/playbook/signals?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (res.ok && json?.success && json.data) {
        setLiveSignals(json.data.signals as TrackedSignalView[]);
        setLiveStats(json.data.stats as SignalStatsSummary);
      }
    } catch {
      /* keep previous state */
    } finally {
      setLoadingLive(false);
    }
  }, [modelFilter, report.symbol, report.timeframe, scope, setupFilter, sourceFilter, statusGroup]);

  useEffect(() => {
    if (sourceMode !== "live") return;
    void fetchLiveSignals();
  }, [fetchLiveSignals, sourceMode]);

  // Keep open signal detail drawer synced when SSE or ledger refresh advances status (e.g. TP1 -> TP2)
  useEffect(() => {
    if (!selectedLiveSignal) return;
    const fromLedger = liveSignals.find((s) => s.id === selectedLiveSignal.id);
    const fromReport =
      report.trackedSignal?.id === selectedLiveSignal.id ? report.trackedSignal : undefined;
    const latest = fromReport ?? fromLedger;
    if (!latest) return;
    if (
      latest.status !== selectedLiveSignal.status ||
      latest.tp1HitAt !== selectedLiveSignal.tp1HitAt ||
      latest.hitTime !== selectedLiveSignal.hitTime ||
      latest.snapshotSummary?.updatedAt !== selectedLiveSignal.snapshotSummary?.updatedAt
    ) {
      setSelectedLiveSignal(latest);
    }
  }, [liveSignals, report.trackedSignal, selectedLiveSignal]);

  const handleScanAllPairs = useCallback(async () => {
    setScanningAll(true);
    try {
      const res = await fetch("/api/desk/playbook/signals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "scan_all",
          timeframe: report.timeframe,
          htf: report.htfTimeframe,
          executionModel: report.executionModel,
          accountBalance: report.accountBalance,
          riskPercent: report.riskPercent,
          symbolFilter: scope === "pair" ? report.symbol : "ALL",
          timeframeFilter: scope === "pair" ? report.timeframe : "all",
        }),
      });
      const json = await res.json();
      if (res.ok && json?.success && json.data) {
        setLiveSignals(json.data.signals as TrackedSignalView[]);
        setLiveStats(json.data.stats as SignalStatsSummary);
        onLiveSignalsMutated?.({ liveStats: json.data.stats as SignalStatsSummary });
        if (sourceMode !== "live") setSourceMode("live");
      }
    } finally {
      setScanningAll(false);
    }
  }, [
    onLiveSignalsMutated,
    report.accountBalance,
    report.executionModel,
    report.htfTimeframe,
    report.riskPercent,
    report.symbol,
    report.timeframe,
    scope,
    sourceMode,
  ]);

  const handleCancelPending = useCallback(
    async (signalId: string) => {
      setCancellingId(signalId);
      try {
        const res = await fetch("/api/desk/playbook/signals", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "cancel",
            id: signalId,
            symbolFilter: scope === "pair" ? report.symbol : "ALL",
            timeframeFilter: scope === "pair" ? report.timeframe : "all",
          }),
        });
        const json = await res.json();
        if (res.ok && json?.success && json.data) {
          const updated = json.data.signal as TrackedSignalView;
          setSelectedLiveSignal(updated);
          if (report.trackedSignal?.id === updated.id) {
            onLiveSignalsMutated?.({
              trackedSignal: updated,
              liveStats: json.data.stats as SignalStatsSummary,
            });
          } else {
            onLiveSignalsMutated?.({ liveStats: json.data.stats as SignalStatsSummary });
          }
          await fetchLiveSignals();
        }
      } finally {
        setCancellingId(null);
      }
    },
    [fetchLiveSignals, onLiveSignalsMutated, report.symbol, report.timeframe, report.trackedSignal?.id, scope],
  );

  return (
    <div className="flex flex-col gap-2 min-w-0 lg:flex-1 lg:min-h-0">
      {/* Mode switcher bar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-2.5 py-1.5 min-w-0">
        <div
          role="group"
          aria-label={isVi ? "Nguồn dữ liệu kiểm chứng" : "Audit data source"}
          className="grid grid-cols-2 sm:flex items-center gap-1 w-full sm:w-auto min-w-0 rounded-lg border border-border/60 bg-muted/40 p-0.5"
        >
          <Button
            variant="ghost"
            size="xs"
            aria-pressed={sourceMode === "backtest"}
            onClick={() => setSourceMode("backtest")}
            className={cn(
              "h-8 sm:h-7 min-w-0 w-full sm:w-auto justify-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 text-[13px] rounded-md border transition-colors touch-manipulation",
              sourceMode === "backtest"
                ? "border-primary/40 bg-primary/15 text-primary font-semibold"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            <HistoryIcon className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="sm:hidden truncate">{isVi ? "Backtest" : "Backtest"}</span>
            <span className="hidden sm:inline">{isVi ? "Backtest Quá Khứ (Proof)" : "Historical Backtest (Proof)"}</span>
            <Badge variant="secondary" size="sm" className="font-mono px-1 py-0 text-xs shrink-0">
              {report.stage8Audit.totalTrades}
            </Badge>
          </Button>
          <Button
            variant="ghost"
            size="xs"
            aria-pressed={sourceMode === "live"}
            onClick={() => setSourceMode("live")}
            className={cn(
              "h-8 sm:h-7 min-w-0 w-full sm:w-auto justify-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 text-[13px] rounded-md border transition-colors touch-manipulation",
              sourceMode === "live"
                ? "border-primary/40 bg-primary/15 text-primary font-semibold"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            <DatabaseIcon className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="sm:hidden truncate">{isVi ? "Sổ lệnh Live" : "Live SQLite"}</span>
            <span className="hidden sm:inline">{isVi ? "Sổ lệnh Live (SQLite)" : "Live Tracker (SQLite)"}</span>
            {liveStats ? (
              <Badge variant="outline" size="sm" className="font-mono px-1 py-0 text-xs shrink-0">
                {liveStats.totalSignals}
              </Badge>
            ) : null}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto min-w-0">
          {sourceMode === "live" ? (
            <>
              <div className="flex flex-wrap items-center gap-0.5 max-w-full rounded-lg border border-border/60 bg-muted/40 p-0.5">
                <MiniPill active={scope === "pair"} onClick={() => setScope("pair")}>
                  {report.symbol}
                </MiniPill>
                <MiniPill active={scope === "all"} onClick={() => setScope("all")}>
                  {isVi ? "Tất cả 5 cặp" : "All 5 pairs"}
                </MiniPill>
              </div>
              <div className="flex flex-wrap items-center gap-0.5 max-w-full rounded-lg border border-border/60 bg-muted/40 p-0.5">
                <MiniPill active={sourceFilter === "live"} onClick={() => setSourceFilter("live")}>
                  Live
                </MiniPill>
                <MiniPill active={sourceFilter === "shadow"} onClick={() => setSourceFilter("shadow")}>
                  {isVi ? "Shadow (thua xếp hạng)" : "Shadow (lost ranking)"}
                </MiniPill>
                <MiniPill active={sourceFilter === "all"} onClick={() => setSourceFilter("all")}>
                  {isVi ? "Gộp" : "Both"}
                </MiniPill>
              </div>
              <div className="flex flex-wrap items-center gap-0.5 max-w-full rounded-lg border border-border/60 bg-muted/40 p-0.5">
                <MiniPill active={statusGroup === "all"} onClick={() => setStatusGroup("all")}>
                  {isVi ? "Tất cả" : "All"}
                </MiniPill>
                <MiniPill active={statusGroup === "open"} onClick={() => setStatusGroup("open")}>
                  {isVi ? "Đang mở" : "Open"}
                </MiniPill>
                <MiniPill active={statusGroup === "closed"} onClick={() => setStatusGroup("closed")}>
                  {isVi ? "Đã đóng" : "Closed"}
                </MiniPill>
                <MiniPill active={statusGroup === "invalidated"} onClick={() => setStatusGroup("invalidated")}>
                  {isVi ? "Hủy/Hết hạn" : "Void"}
                </MiniPill>
              </div>
              <div className="grid grid-cols-2 gap-1.5 w-full sm:w-auto sm:flex sm:items-center min-w-0">
                <select
                  aria-label={isVi ? "Lọc theo setup" : "Filter by setup"}
                  value={setupFilter}
                  onChange={(e) => setSetupFilter(e.target.value as "all" | Exclude<PriceActionSetupType, "none">)}
                  className="h-8 sm:h-7 w-full sm:w-auto min-w-0 rounded-md border border-border bg-background px-2 text-[13px] font-mono text-foreground"
                >
                  <option value="all">{isVi ? "Tất cả Setup" : "All Setups"}</option>
                  {SETUPS.map((s) => (
                    <option key={s} value={s}>
                      {isVi ? SETUP_METADATA[s].vi : SETUP_METADATA[s].en}
                    </option>
                  ))}
                </select>
                <select
                  aria-label={isVi ? "Lọc theo mô hình vào lệnh" : "Filter by entry model"}
                  value={modelFilter}
                  onChange={(e) => setModelFilter(e.target.value as "all" | ExecutionModel)}
                  className="h-8 sm:h-7 w-full sm:w-auto min-w-0 rounded-md border border-border bg-background px-2 text-[13px] font-mono text-foreground"
                >
                  <option value="all">{isVi ? "Mọi Model" : "All Models"}</option>
                  <option value="limit_ce">Limit CE 50%</option>
                  <option value="confirmation">{isVi ? "Xác nhận" : "Confirmation"}</option>
                  <option value="retest">Retest</option>
                </select>
              </div>
            </>
          ) : null}

          <Button
            variant="outline"
            size="xs"
            disabled={scanningAll}
            onClick={() => void handleScanAllPairs()}
            className="h-8 sm:h-7 gap-1.5 px-2.5 text-[13px] font-mono touch-manipulation"
          >
            <RadarIcon className={cn("size-3.5 text-primary", scanningAll && "animate-spin")} aria-hidden="true" />
            {scanningAll
              ? isVi
                ? "Đang quét 5 cặp..."
                : "Scanning 5 pairs..."
              : isVi
                ? "Quét 5 cặp Live"
                : "Scan 5 Live Pairs"}
          </Button>
        </div>
      </div>

      {sourceMode === "live" ? (
        <LiveTrackerSection
          stats={liveStats}
          signals={liveSignals}
          loading={loadingLive}
          decimals={report.decimals}
          isVi={isVi}
          cancellingId={cancellingId}
          onCancelPending={(id) => void handleCancelPending(id)}
          onSelectSignal={setSelectedLiveSignal}
        />
      ) : (
        <BacktestAuditSection
          report={report}
          isVi={isVi}
          onSelectTrade={setSelectedTrade}
        />
      )}

      {/* Live tracked signal detail drawer — zero-scroll lightweight widget layout */}
      <Sheet
        side="right"
        open={selectedLiveSignal !== null}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedLiveSignal(null);
            setExpandedScoreId(null);
          }
        }}
      >
        <Sheet.Content className="sm:w-[min(40rem,calc(100vw-2*var(--sheet-gap)))]">
          {selectedLiveSignal ? (() => {
            const parsedSc = parseScorecardSummary(selectedLiveSignal.scorecardJson);
            const dec = priceDecimalsFor(selectedLiveSignal.symbol);
            const hasFillSlippage =
              selectedLiveSignal.entryFilledPrice != null &&
              Math.abs(selectedLiveSignal.entryFilledPrice - selectedLiveSignal.entryPrice) > Math.pow(10, -dec);
            const beActive =
              Boolean(selectedLiveSignal.tp1HitAt) ||
              selectedLiveSignal.status === "TP1_HIT" ||
              selectedLiveSignal.status === "BE_HIT";
            const waitDur = selectedLiveSignal.entryFilledAt
              ? formatSignalDuration(selectedLiveSignal.confirmedBarTime, selectedLiveSignal.entryFilledAt)
              : "";
            const holdDur = selectedLiveSignal.hitTime
              ? formatSignalDuration(
                  selectedLiveSignal.entryFilledAt ?? selectedLiveSignal.confirmedBarTime,
                  selectedLiveSignal.hitTime,
                )
              : selectedLiveSignal.entryFilledAt
                ? formatSignalDuration(selectedLiveSignal.entryFilledAt, Date.now())
                : "";
            const mfe = selectedLiveSignal.maxFavorablePips ?? 0;
            const mae = selectedLiveSignal.maxAdversePips ?? 0;
            const mfeShare = mfe + mae > 0 ? Math.round((mfe / (mfe + mae)) * 100) : 50;
            const expandedCriterion = expandedScoreId
              ? parsedSc.items.find((item) => item.id === expandedScoreId) ?? null
              : null;

            const timelineSteps: Array<{
              key: string;
              label: string;
              time: string;
              meta?: string;
              state: "done" | "active" | "fail" | "idle";
            }> = [
              {
                key: "confirm",
                label: isVi ? "Tín hiệu" : "Signal",
                time: formatSignalClock(selectedLiveSignal.confirmedBarTime) || "—",
                state: "done",
              },
              {
                key: "fill",
                label: isVi ? "Khớp" : "Fill",
                time: selectedLiveSignal.entryFilledAt ? formatSignalClock(selectedLiveSignal.entryFilledAt) : "—",
                meta: waitDur ? `+${waitDur}` : undefined,
                state: selectedLiveSignal.entryFilledAt
                  ? "done"
                  : selectedLiveSignal.status === "PENDING"
                    ? "active"
                    : "idle",
              },
              {
                key: "tp1",
                label: "TP1",
                time: selectedLiveSignal.tp1HitAt ? formatSignalClock(selectedLiveSignal.tp1HitAt) : "—",
                meta: selectedLiveSignal.tp1HitAt ? "BE" : undefined,
                state: selectedLiveSignal.tp1HitAt ? "done" : selectedLiveSignal.status === "ACTIVE" ? "active" : "idle",
              },
              {
                key: "close",
                label:
                  selectedLiveSignal.status === "TP2_HIT"
                    ? "TP2"
                    : selectedLiveSignal.status === "BE_HIT"
                      ? "BE"
                      : selectedLiveSignal.status === "SL_HIT"
                        ? "SL"
                        : isVi
                          ? "Đóng"
                          : "Close",
                time: selectedLiveSignal.hitTime ? formatSignalClock(selectedLiveSignal.hitTime) : "—",
                meta: holdDur || undefined,
                state:
                  selectedLiveSignal.status === "TP2_HIT" || selectedLiveSignal.status === "BE_HIT"
                    ? "done"
                    : selectedLiveSignal.status === "SL_HIT" || selectedLiveSignal.status === "INVALIDATED"
                      ? "fail"
                      : selectedLiveSignal.status === "TP1_HIT"
                        ? "active"
                        : "idle",
              },
            ];

            return (
              <>
                <Sheet.Header className="px-4 pt-3.5 pb-2 gap-1">
                  <div className="flex flex-wrap items-center gap-1.5 pr-8">
                    <span className="font-mono text-[15px] font-bold tracking-tight text-foreground">
                      {selectedLiveSignal.symbol}
                    </span>
                    <Badge
                      variant={selectedLiveSignal.stance === "buy" ? "success" : "destructive"}
                      size="sm"
                      className="font-mono text-[10px] px-1.5 py-0"
                    >
                      {selectedLiveSignal.stance.toUpperCase()}
                    </Badge>
                    <Badge
                      variant={signalStatusBadgeVariant(selectedLiveSignal.status)}
                      size="sm"
                      className="font-mono text-[10.5px] px-1.5 py-0"
                    >
                      {signalStatusShortLabel(selectedLiveSignal.status, isVi)} · {formatSignedR(selectedLiveSignal.floatingRr)}
                    </Badge>
                    <Badge variant="outline" size="sm" className="font-mono text-[10px] px-1.5 py-0">
                      {selectedLiveSignal.scoreGrade} {selectedLiveSignal.scoreTotal}/9
                    </Badge>
                    {parsedSc.htfScore === 0 ? (
                      <Badge variant="warning" size="sm" className="font-mono text-[10px] px-1.5 py-0 gap-0.5">
                        <AlertTriangleIcon className="size-2.5" aria-hidden="true" />
                        {isVi ? `Ngược ${selectedLiveSignal.htfTimeframe.toUpperCase()}` : `Counter ${selectedLiveSignal.htfTimeframe.toUpperCase()}`}
                      </Badge>
                    ) : null}
                  </div>
                  <p
                    className="truncate text-[11.5px] text-muted-foreground"
                    title={isVi ? selectedLiveSignal.validitySummaryVi : selectedLiveSignal.validitySummaryEn}
                  >
                    <span className="font-medium text-foreground/85">
                      {isVi ? selectedLiveSignal.setupNameVi : selectedLiveSignal.setupNameEn}
                    </span>
                    {" · "}
                    <span className="font-mono text-[11px]">
                      {selectedLiveSignal.htfTimeframe.toUpperCase()}→{selectedLiveSignal.timeframe.toUpperCase()} · {executionModelShortLabel(selectedLiveSignal.executionModel, isVi)}
                    </span>
                  </p>
                </Sheet.Header>

                <Sheet.Body className="px-4 pb-3 h-full min-h-[560px] flex flex-col gap-2">
                  {/* 1. Visual Panoramic Snapshot Widget — flexes automatically as sibling widgets expand/collapse */}
                  <AuditTradeChart
                    symbol={selectedLiveSignal.symbol}
                    timeframe={selectedLiveSignal.timeframe}
                    decimals={dec}
                    isVi={isVi}
                    anchorStartMs={selectedLiveSignal.confirmedBarTime}
                    anchorEndMs={selectedLiveSignal.hitTime ? Date.parse(selectedLiveSignal.hitTime) : null}
                    isTerminal={selectedLiveSignal.isTerminal}
                    reportSymbol={report.symbol}
                    reportTimeframe={report.timeframe}
                    initialCandles={report.recentCandles}
                    trackedSignal={selectedLiveSignal}
                    chartHeight="auto"
                    showFooterStrip={false}
                  />

                  {/* 2. Price Levels 4-Tile Bento Widget */}
                  <div className="shrink-0 grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono tabular-nums">
                    <div className="rounded-xl border border-border/70 bg-card/70 px-2.5 py-1.5 min-w-0">
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Entry</div>
                      <div className="truncate text-[13px] font-semibold text-foreground">
                        {formatPlaybookPrice(selectedLiveSignal.entryFilledPrice ?? selectedLiveSignal.entryPrice, dec)}
                      </div>
                      <div className="truncate text-[10px] text-muted-foreground">
                        {hasFillSlippage
                          ? `Plan ${formatPlaybookPrice(selectedLiveSignal.entryPrice, dec)}`
                          : executionModelShortLabel(selectedLiveSignal.executionModel, isVi)}
                      </div>
                    </div>

                    <div className="rounded-xl border border-border/70 bg-card/70 px-2.5 py-1.5 min-w-0">
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        {beActive ? "Active BE" : "Stop Loss"}
                      </div>
                      <div className={cn("truncate text-[13px] font-semibold", beActive ? "text-warn" : "text-bear")}>
                        {formatPlaybookPrice(selectedLiveSignal.activeStopLoss, dec)}
                      </div>
                      <div className="truncate text-[10px] text-muted-foreground">
                        {beActive
                          ? `SL0 ${formatPlaybookPrice(selectedLiveSignal.stopLoss, dec)}`
                          : "-1.00R"}
                      </div>
                    </div>

                    <div className="rounded-xl border border-border/70 bg-card/70 px-2.5 py-1.5 min-w-0">
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">TP1 · 50%</div>
                      <div className="truncate text-[13px] font-semibold text-bull">
                        {formatPlaybookPrice(selectedLiveSignal.takeProfit1, dec)}
                      </div>
                      <div className="truncate text-[10px] text-muted-foreground">
                        +{selectedLiveSignal.rrTp1.toFixed(1)}R · BE
                      </div>
                    </div>

                    <div className="rounded-xl border border-border/70 bg-card/70 px-2.5 py-1.5 min-w-0">
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">TP2 · 50%</div>
                      <div className="truncate text-[13px] font-semibold text-bull">
                        {formatPlaybookPrice(selectedLiveSignal.takeProfit2, dec)}
                      </div>
                      <div className="truncate text-[10px] text-muted-foreground">
                        +{selectedLiveSignal.rrTp2.toFixed(1)}R
                      </div>
                    </div>
                  </div>

                  {/* 3. Result/Excursion + Lifecycle Horizontal Stepper (2-column widget row) */}
                  <div className="shrink-0 grid grid-cols-1 sm:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] gap-1.5">
                    <div className="rounded-xl border border-border/70 bg-card/70 px-2.5 py-2 flex flex-col justify-between gap-1.5 font-mono tabular-nums">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                          {isVi ? "Kết quả & Biên độ" : "Outcome & Excursion"}
                        </span>
                        <span
                          className={cn(
                            "text-[14px] font-bold",
                            selectedLiveSignal.floatingRr > 0
                              ? "text-bull"
                              : selectedLiveSignal.floatingRr < 0
                                ? "text-bear"
                                : "text-foreground",
                          )}
                        >
                          {formatSignedR(selectedLiveSignal.floatingRr)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-bull">MFE +{mfe.toFixed(1)}p</span>
                        <span className="text-bear">MAE -{mae.toFixed(1)}p</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-bear/35 flex">
                        <div className="h-full bg-bull" style={{ width: `${mfeShare}%` }} />
                      </div>
                    </div>

                    <div className="rounded-xl border border-border/70 bg-card/70 px-2.5 py-2 flex flex-col justify-between gap-1.5">
                      <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                        <span>{isVi ? "Dòng thời gian" : "Lifecycle"}</span>
                        {holdDur ? <span className="text-foreground/80 normal-case">{isVi ? "Giữ" : "Hold"} {holdDur}</span> : null}
                      </div>
                      <div className="grid grid-cols-4 gap-1 font-mono tabular-nums">
                        {timelineSteps.map((step) => (
                          <div key={step.key} className="min-w-0">
                            <div className="flex items-center gap-1">
                              <span
                                className={cn(
                                  "size-1.5 rounded-full shrink-0",
                                  step.state === "done"
                                    ? "bg-bull"
                                    : step.state === "fail"
                                      ? "bg-bear"
                                      : step.state === "active"
                                        ? "bg-warn animate-pulse"
                                        : "bg-muted-foreground/30",
                                )}
                              />
                              <span className="truncate text-[10px] text-muted-foreground">{step.label}</span>
                            </div>
                            <div className="truncate text-[11px] font-semibold text-foreground">{step.time}</div>
                            {step.meta ? (
                              <div className="truncate text-[9.5px] text-muted-foreground">{step.meta}</div>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* 4. Compact 9-Point Scorecard Chip Widget — inline detail expands smoothly while chart flex-shrinks to fit */}
                  {parsedSc.items.length > 0 ? (
                    <div
                      className="shrink-0 rounded-xl border border-border/70 bg-card/70 px-2.5 py-1.5 space-y-1.5"
                      onKeyDown={(e) => {
                        if (e.key === "Escape" && expandedScoreId) {
                          e.stopPropagation();
                          setExpandedScoreId(null);
                        }
                      }}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono">
                        <span className="uppercase tracking-wider text-muted-foreground">
                          {isVi ? `Điểm 9 tiêu chí (${selectedLiveSignal.scoreTotal}/9)` : `9-Pt Scorecard (${selectedLiveSignal.scoreTotal}/9)`}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          {isVi ? "Bấm tiêu chí để xem lý do" : "Click chip for reason"}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1">
                        {parsedSc.items.map((item) => {
                          const passed = item.score === item.maxScore;
                          const zero = item.score === 0;
                          const isSelected = expandedScoreId === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              aria-pressed={isSelected}
                              aria-expanded={isSelected}
                              onClick={() => setExpandedScoreId((prev) => (prev === item.id ? null : item.id))}
                              title={`${isVi ? item.nameVi : item.name}: ${isVi ? item.reasonVi : item.reason}`}
                              className={cn(
                                "inline-flex items-center justify-between gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-mono transition-colors cursor-pointer min-w-0",
                                passed
                                  ? "border-bull/30 bg-bull/10 text-bull"
                                  : zero
                                    ? "border-bear/30 bg-bear/10 text-bear"
                                    : "border-warn/30 bg-warn/10 text-warn",
                                isSelected && "ring-1 ring-primary bg-primary/15",
                              )}
                            >
                              <span className="truncate">{isVi ? item.nameVi : item.name}</span>
                              <span className="font-bold shrink-0 opacity-90">{item.score}/{item.maxScore}</span>
                            </button>
                          );
                        })}
                      </div>
                      {expandedCriterion ? (
                        <div className="flex items-start justify-between gap-2 rounded-lg border border-border/60 bg-background/80 px-2 py-1 text-[11px] leading-snug">
                          <div className="min-w-0 text-muted-foreground">
                            <span className="font-semibold text-foreground">
                              {isVi ? expandedCriterion.nameVi : expandedCriterion.name}:
                            </span>{" "}
                            {isVi ? expandedCriterion.reasonVi : expandedCriterion.reason}
                          </div>
                          <button
                            type="button"
                            onClick={() => setExpandedScoreId(null)}
                            aria-label={isVi ? "Đóng chi tiết tiêu chí" : "Close criterion detail"}
                            className="inline-flex size-4 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer shrink-0 mt-0.5"
                          >
                            <XIcon className="size-3" aria-hidden="true" />
                          </button>
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  {/* 5. Compact bottom action / lock strip */}
                  {selectedLiveSignal.status === "PENDING" ? (
                    <Button
                      variant="destructive"
                      size="xs"
                      disabled={cancellingId === selectedLiveSignal.id}
                      onClick={() => void handleCancelPending(selectedLiveSignal.id)}
                      className="shrink-0 w-full h-8 gap-1.5"
                    >
                      <BanIcon className="size-3.5" aria-hidden="true" />
                      {isVi ? "Hủy lệnh chờ này" : "Cancel pending order"}
                    </Button>
                  ) : (
                    <div className="shrink-0 flex items-center justify-between gap-2 px-1 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1 min-w-0 truncate">
                        <LockIcon className="size-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {isVi
                            ? "Kết quả đã khóa tự động để đảm bảo thống kê trung thực."
                            : "Outcome locked automatically for honest statistics."}
                        </span>
                      </span>
                      <span className="font-mono text-[10px] shrink-0">
                        {formatSignalTimestamp(selectedLiveSignal.confirmedBarTime)}
                      </span>
                    </div>
                  )}
                </Sheet.Body>
              </>
            );
          })() : null}
        </Sheet.Content>
      </Sheet>

      {/* Backtest trade detail drawer — zero-scroll lightweight widget layout */}
      <Sheet side="right" open={selectedTrade !== null} onOpenChange={(open) => { if (!open) setSelectedTrade(null); }}>
        <Sheet.Content className="sm:w-[min(40rem,calc(100vw-2*var(--sheet-gap)))]">
          {selectedTrade ? (() => {
            const exitBadge = formatBacktestExitBadge(selectedTrade.exitReason, isVi);
            const btHold = formatSignalDuration(selectedTrade.entryTimestamp, selectedTrade.exitTimestamp);
            return (
              <>
                <Sheet.Header className="px-4 pt-3.5 pb-2 gap-1">
                  <div className="flex flex-wrap items-center gap-1.5 pr-8">
                    <span className="font-mono text-[15px] font-bold text-foreground">
                      #{selectedTrade.id} · {report.symbol}
                    </span>
                    <Badge
                      variant={selectedTrade.direction === "buy" ? "success" : "destructive"}
                      size="sm"
                      className="font-mono text-[10px] px-1.5 py-0"
                    >
                      {selectedTrade.direction.toUpperCase()}
                    </Badge>
                    <Badge variant={exitBadge.variant} size="sm" className="font-mono text-[10.5px] px-1.5 py-0">
                      {exitBadge.label} · {formatSignedR(selectedTrade.pnlR)}
                    </Badge>
                  </div>
                  <p className="truncate text-[11.5px] text-muted-foreground">
                    {isVi ? selectedTrade.setupNameVi : selectedTrade.setupNameEn} · {selectedTrade.lotSize} lot · {selectedTrade.barsHeld} {isVi ? "nến" : "bars"}
                  </p>
                </Sheet.Header>

                <Sheet.Body className="px-4 pb-3 h-full min-h-[520px] flex flex-col gap-2">
                  <AuditTradeChart
                    symbol={report.symbol}
                    timeframe={report.timeframe}
                    decimals={report.decimals}
                    isVi={isVi}
                    anchorStartMs={selectedTrade.entryTimestamp}
                    anchorEndMs={selectedTrade.exitTimestamp}
                    isTerminal={true}
                    reportSymbol={report.symbol}
                    reportTimeframe={report.timeframe}
                    initialCandles={report.recentCandles}
                    backtestTrade={selectedTrade}
                    chartHeight="auto"
                    showFooterStrip={false}
                  />

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono tabular-nums">
                    <div className="rounded-xl border border-border/70 bg-card/70 px-2.5 py-1.5">
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Entry</div>
                      <div className="text-[13px] font-semibold text-foreground">{formatPlaybookPrice(selectedTrade.entryPrice, report.decimals)}</div>
                      <div className="text-[10px] text-muted-foreground">{formatSignalClock(selectedTrade.entryTimestamp)}</div>
                    </div>
                    <div className="rounded-xl border border-border/70 bg-card/70 px-2.5 py-1.5">
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Stop Loss</div>
                      <div className="text-[13px] font-semibold text-bear">{formatPlaybookPrice(selectedTrade.stopLoss, report.decimals)}</div>
                      <div className="text-[10px] text-muted-foreground">{selectedTrade.lotSize} lot</div>
                    </div>
                    <div className="rounded-xl border border-border/70 bg-card/70 px-2.5 py-1.5">
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">TP1 · 50%</div>
                      <div className="text-[13px] font-semibold text-bull">{formatPlaybookPrice(selectedTrade.takeProfit1, report.decimals)}</div>
                      <div className="text-[10px] text-muted-foreground">+BE</div>
                    </div>
                    <div className="rounded-xl border border-border/70 bg-card/70 px-2.5 py-1.5">
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">TP2 · 50%</div>
                      <div className="text-[13px] font-semibold text-bull">{formatPlaybookPrice(selectedTrade.takeProfit2, report.decimals)}</div>
                      <div className="text-[10px] text-muted-foreground">{isVi ? "Thoát" : "Exit"} {formatPlaybookPrice(selectedTrade.exitPrice, report.decimals)}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 font-mono tabular-nums">
                    <div className="rounded-xl border border-border/70 bg-card/70 px-2.5 py-1.5">
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{isVi ? "Kết quả" : "Result"}</div>
                      <div className={cn("text-[13px] font-bold", selectedTrade.pnlR >= 0 ? "text-bull" : "text-bear")}>
                        {formatSignedR(selectedTrade.pnlR)}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        {selectedTrade.pnlUsd >= 0 ? "+" : ""}{selectedTrade.pnlUsd.toFixed(2)} USD
                      </div>
                    </div>
                    <div className="rounded-xl border border-border/70 bg-card/70 px-2.5 py-1.5">
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">MFE / MAE</div>
                      <div className="text-[12px] font-semibold text-bull">+{formatPlaybookPrice(selectedTrade.mfePoints, report.decimals)}</div>
                      <div className="text-[10.5px] text-bear">-{formatPlaybookPrice(selectedTrade.maePoints, report.decimals)}</div>
                    </div>
                    <div className="rounded-xl border border-border/70 bg-card/70 px-2.5 py-1.5">
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{isVi ? "Thời gian giữ" : "Hold"}</div>
                      <div className="text-[13px] font-semibold text-foreground">{btHold || `${selectedTrade.barsHeld}b`}</div>
                      <div className="text-[10px] text-muted-foreground">
                        {formatSignalTimestamp(selectedTrade.entryTimestamp)} → {formatSignalClock(selectedTrade.exitTimestamp)}
                      </div>
                    </div>
                  </div>
                </Sheet.Body>
              </>
            );
          })() : null}
        </Sheet.Content>
      </Sheet>
    </div>
  );
}

type LedgerSortKey = "time" | "symbol" | "score" | "status" | "r" | "mfe";
type LedgerQuickTab = "all" | "open" | "wins" | "sl" | "void";

const STATUS_SORT_WEIGHT: Record<TrackedSignalView["status"], number> = {
  TP1_HIT: 8,
  ACTIVE: 7,
  PENDING: 6,
  TP2_HIT: 5,
  BE_HIT: 4,
  SL_HIT: 3,
  CHASED: 2,
  INVALIDATED: 1,
  EXPIRED: 0,
  CANCELLED: -1,
};

function isVoidSignalStatus(status: TrackedSignalView["status"]): boolean {
  return status === "INVALIDATED" || status === "CHASED" || status === "EXPIRED" || status === "CANCELLED";
}

function executionModelShortLabel(model: ExecutionModel, isVi: boolean): string {
  if (model === "limit_ce") return "Limit CE";
  if (model === "retest") return "Retest";
  return isVi ? "Xác nhận" : "Confirm";
}

function rowAccentClass(status: TrackedSignalView["status"]): string {
  switch (status) {
    case "TP2_HIT":
    case "TP1_HIT":
    case "BE_HIT":
      return "border-l-2 border-l-emerald-500/80";
    case "SL_HIT":
      return "border-l-2 border-l-rose-500/80";
    case "ACTIVE":
    case "PENDING":
      return "border-l-2 border-l-amber-400/80";
    default:
      return "border-l-2 border-l-border/50 opacity-75 hover:opacity-100";
  }
}

function LiveTrackerSection({
  stats,
  signals,
  loading,
  isVi,
  cancellingId,
  onCancelPending,
  onSelectSignal,
}: {
  stats: SignalStatsSummary | null;
  signals: TrackedSignalView[];
  loading: boolean;
  decimals: number;
  isVi: boolean;
  cancellingId: string | null;
  onCancelPending: (signalId: string) => void;
  onSelectSignal: (sig: TrackedSignalView) => void;
}) {
  const [selectedSymbolCard, setSelectedSymbolCard] = useState<string | null>(null);
  const [quickTab, setQuickTab] = useState<LedgerQuickTab>("all");
  const [hideVoid, setHideVoid] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortKey, setSortKey] = useState<LedgerSortKey>("time");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [showSetupBreakdown, setShowSetupBreakdown] = useState(false);

  const s = stats;
  const total = s?.totalSignals ?? 0;
  const voidTotal =
    (s?.invalidatedCount ?? 0) +
    (s?.chasedCount ?? 0) +
    (s?.expiredCount ?? 0) +
    (s?.cancelledCount ?? 0);

  const outcomeSegments = useMemo<ProgressSegment[]>(() => {
    if (!s || total === 0) return [];
    const segs: ProgressSegment[] = [];
    if (s.tp2HitCount > 0) segs.push({ value: (s.tp2HitCount / total) * 100, color: "success", label: "TP2" });
    if (s.beHitCount > 0) segs.push({ value: (s.beHitCount / total) * 100, color: "primary", label: "TP1+BE" });
    if (s.openCount > 0) segs.push({ value: (s.openCount / total) * 100, color: "warning", label: isVi ? "Đang mở" : "Open" });
    if (s.slHitCount > 0) segs.push({ value: (s.slHitCount / total) * 100, color: "destructive", label: "SL" });
    if (voidTotal > 0) segs.push({ value: (voidTotal / total) * 100, color: "muted", label: isVi ? "Hủy/Hết hạn" : "Void" });
    return segs;
  }, [isVi, s, total, voidTotal]);

  const toggleSort = useCallback((nextKey: LedgerSortKey) => {
    setSortKey((prevKey) => {
      if (prevKey === nextKey) {
        setSortDir((prevDir) => (prevDir === "desc" ? "asc" : "desc"));
        return prevKey;
      }
      setSortDir("desc");
      return nextKey;
    });
  }, []);

  const scopedSignals = useMemo(() => {
    if (!selectedSymbolCard) return signals;
    return signals.filter((sig) => sig.symbol.toUpperCase() === selectedSymbolCard.toUpperCase());
  }, [selectedSymbolCard, signals]);

  const tabCounts = useMemo(() => {
    let open = 0;
    let wins = 0;
    let sl = 0;
    let voidCount = 0;
    for (const sig of scopedSignals) {
      if (sig.status === "PENDING" || sig.status === "ACTIVE" || sig.status === "TP1_HIT") open++;
      else if (sig.status === "TP2_HIT" || sig.status === "BE_HIT") wins++;
      else if (sig.status === "SL_HIT") sl++;
      else if (isVoidSignalStatus(sig.status)) voidCount++;
    }
    return { all: scopedSignals.length, open, wins, sl, void: voidCount };
  }, [scopedSignals]);

  const visibleSignals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = scopedSignals.filter((sig) => {
      if (hideVoid && isVoidSignalStatus(sig.status)) return false;
      if (quickTab === "open" && !(sig.status === "PENDING" || sig.status === "ACTIVE" || sig.status === "TP1_HIT")) return false;
      if (quickTab === "wins" && !(sig.status === "TP2_HIT" || sig.status === "BE_HIT")) return false;
      if (quickTab === "sl" && sig.status !== "SL_HIT") return false;
      if (quickTab === "void" && !isVoidSignalStatus(sig.status)) return false;
      if (q) {
        const haystack = [
          sig.symbol,
          sig.timeframe,
          sig.setupNameEn,
          sig.setupNameVi,
          sig.status,
          sig.executionModel,
          sig.invalidationReason ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const dir = sortDir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      switch (sortKey) {
        case "symbol":
          return a.symbol.localeCompare(b.symbol) * dir;
        case "score":
          return (a.scoreTotal - b.scoreTotal) * dir;
        case "status":
          return (STATUS_SORT_WEIGHT[a.status] - STATUS_SORT_WEIGHT[b.status]) * dir;
        case "r": {
          const ar = a.isFilled ? a.floatingRr : -999;
          const br = b.isFilled ? b.floatingRr : -999;
          return (ar - br) * dir;
        }
        case "mfe":
          return ((a.maxFavorablePips ?? 0) - (b.maxFavorablePips ?? 0)) * dir;
        case "time":
        default: {
          const at = a.entryFilledAt ?? a.confirmedBarTime;
          const bt = b.entryFilledAt ?? b.confirmedBarTime;
          return (at - bt) * dir;
        }
      }
    });
  }, [hideVoid, quickTab, scopedSignals, searchQuery, sortDir, sortKey]);

  const activeSetupsSummary = useMemo(
    () =>
      [...SETUPS]
        .map((setup) => ({
          setup,
          meta: SETUP_METADATA[setup],
          row: s?.setupBreakdown.find((item) => item.setup === setup),
        }))
        .sort((a, b) => (b.row?.closedCount ?? 0) - (a.row?.closedCount ?? 0)),
    [s?.setupBreakdown],
  );

  return (
    <div className="flex flex-col gap-2 min-w-0 lg:flex-1 lg:min-h-0">
      <Kpi.Group
        orientation="horizontal"
        surface
        className="shrink-0 grid grid-cols-2 gap-x-3 gap-y-2.5 rounded-2xl p-2.5 divide-x-0 *:px-0 sm:grid-cols-3 lg:flex lg:flex-row lg:gap-0 lg:divide-x lg:*:px-3 lg:*:first:ps-0 lg:*:last:pe-0"
      >
        <MetricCell
          label="Win rate"
          value={
            <RollingNumber
              value={(s?.winRatePct ?? 0) / 100}
              format={{ style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }}
            />
          }
          detail={`${s?.winTrades ?? 0}/${s?.closedTradesCount ?? 0} ${isVi ? "lệnh đóng" : "closed"}`}
        />
        <MetricCell
          label={isVi ? "Tỉ lệ cắn TP1 / TP2" : "TP1 / TP2 hit rate"}
          value={<span className="text-bull font-mono">{(s?.tp1HitRatePct ?? 0).toFixed(1)}%</span>}
          detail={`TP2 ${(s?.tp2HitRatePct ?? 0).toFixed(1)}% (${s?.tp2HitCount ?? 0}) · BE ${(s?.beHitRatePct ?? 0).toFixed(1)}% (${s?.beHitCount ?? 0})`}
        />
        <MetricCell
          label={isVi ? "Tỉ lệ dính SL" : "SL hit rate"}
          value={<span className="text-bear font-mono">{(s?.slHitRatePct ?? 0).toFixed(1)}%</span>}
          detail={`${s?.slHitCount ?? 0} SL · MFE +${(s?.avgMfePips ?? 0).toFixed(1)}p / MAE -${(s?.avgMaePips ?? 0).toFixed(1)}p`}
        />
        <MetricCell
          label={isVi ? "Tỉ lệ khớp (Fill)" : "Entry fill rate"}
          value={<span className="font-mono">{(s?.fillRatePct ?? 0).toFixed(1)}%</span>}
          detail={`${s?.filledCount ?? 0} ${isVi ? "khớp" : "filled"} · ${voidTotal} ${isVi ? "hụt/hủy" : "void"} · ${s?.openCount ?? 0} ${isVi ? "mở" : "open"}`}
        />
        <MetricCell
          className="col-span-2 sm:col-span-1"
          label="Expectancy"
          value={
            <span className={cn("font-mono", (s?.expectancyR ?? 0) > 0 ? "text-bull" : (s?.expectancyR ?? 0) < 0 ? "text-bear" : "text-foreground")}>
              {formatSignedR(s?.expectancyR ?? 0)}
            </span>
          }
          detail={`PF ${(s?.profitFactor ?? 0).toFixed(2)} · ${isVi ? "Tổng" : "Net"} ${formatSignedR(s?.totalPnlR ?? 0)}`}
        />
      </Kpi.Group>

      <div className="shrink-0 grid grid-cols-1 gap-2 min-w-0 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.45fr)]">
        {total > 0 ? (
          <div className="shrink-0 min-w-0 rounded-xl border border-border bg-card px-3 py-2 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
              <span className="font-medium text-foreground">
                {isVi ? "Phân bổ kết quả kèo thực tế" : "Live signal outcome distribution"}
              </span>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-xs">
                <span className="text-bull">TP2: {s?.tp2HitCount ?? 0}</span>
                <span className="text-primary">TP1+BE: {s?.beHitCount ?? 0}</span>
                <span className="text-warn">{isVi ? "Đang mở" : "Open"}: {s?.openCount ?? 0}</span>
                <span className="text-bear">SL: {s?.slHitCount ?? 0}</span>
                <span className="text-muted-foreground">
                  {isVi ? "Hủy/Đuổi/Hết hạn" : "Void/Chased/Exp"}: {voidTotal}
                </span>
              </div>
            </div>
            <Progress
              value={total}
              maxValue={total}
              size="xs"
              segments={outcomeSegments}
              aria-label={isVi ? "Tỷ trọng TP2, TP1+BE, SL và hủy" : "Distribution of TP2, TP1+BE, SL, and void signals"}
            />
          </div>
        ) : null}
        {s && s.symbolBreakdown.length > 0 ? (
          <div className="grid grid-cols-2 gap-1.5 min-w-0 sm:grid-cols-3 xl:grid-cols-5">
            {s.symbolBreakdown.map((sym) => {
              const isSelected = selectedSymbolCard === sym.symbol;
              return (
                <button
                  type="button"
                  key={sym.symbol}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedSymbolCard((prev) => (prev === sym.symbol ? null : sym.symbol))}
                  title={isVi ? `Lọc sổ lệnh theo ${sym.symbol}` : `Filter ledger by ${sym.symbol}`}
                  className={cn(
                    "min-w-0 text-left rounded-lg border px-2.5 py-1.5 font-mono tabular-nums transition-colors cursor-pointer",
                    isSelected
                      ? "border-primary/60 bg-primary/10 ring-1 ring-primary/25"
                      : "border-border bg-card hover:border-border/80 hover:bg-muted/40",
                  )}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[13px] font-semibold text-foreground">{sym.symbol}</span>
                    <span
                      className={cn(
                        "text-[13px] font-semibold",
                        sym.totalPnlR > 0 ? "text-bull" : sym.totalPnlR < 0 ? "text-bear" : "text-muted-foreground",
                      )}
                    >
                      {sym.closedCount === 0 ? "—" : formatSignedR(sym.totalPnlR)}
                    </span>
                  </div>
                  <div className="truncate text-xs text-muted-foreground">
                    {sym.openCount} {isVi ? "mở" : "open"} · {sym.closedCount} {isVi ? "đóng" : "cls"} ·{" "}
                    {sym.closedCount === 0 ? "—" : `${sym.winRatePct.toFixed(0)}% WR`}
                  </div>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {/* Collapsible Setup Performance Strip (gives full width to the Signal Ledger below) */}
      <div className="shrink-0 rounded-xl border border-border bg-card overflow-hidden">
        <button
          type="button"
          onClick={() => setShowSetupBreakdown((prev) => !prev)}
          aria-expanded={showSetupBreakdown}
          className="w-full flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-left hover:bg-muted/30 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            {showSetupBreakdown ? (
              <ChevronDownIcon className="size-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
            ) : (
              <ChevronRightIcon className="size-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
            )}
            <span className="text-xs font-semibold text-foreground">
              {isVi ? "Hiệu suất theo 6 chiến lược" : "Live performance by setup"}
            </span>
            <span className="font-mono text-xs text-muted-foreground">({total})</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums">
            {activeSetupsSummary
              .filter((item) => (item.row?.closedCount ?? 0) > 0)
              .slice(0, 3)
              .map(({ setup, meta, row }) => {
                const exp = row?.expectancyR ?? 0;
                return (
                  <span key={setup} className="inline-flex items-center gap-1 text-muted-foreground">
                    <span className="text-foreground/90">{isVi ? meta.vi : meta.en}:</span>
                    <span>{(row?.winRatePct ?? 0).toFixed(0)}%</span>
                    <span className={cn(exp > 0 ? "text-bull" : exp < 0 ? "text-bear" : "text-muted-foreground")}>
                      ({exp >= 0 ? "+" : ""}{exp.toFixed(2)}R)
                    </span>
                  </span>
                );
              })}
          </div>
        </button>
        {showSetupBreakdown ? (
          <div className="border-t border-border/60 px-3 py-2 overflow-x-auto">
            <Table density="compact" striped className="min-w-[34rem] text-[13px]">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="h-6 py-1 pr-2 font-medium">{isVi ? "Chiến lược" : "Setup"}</TableHead>
                  <TableHead align="end" className="h-6 py-1 pr-2 font-medium">{isVi ? "Tổng" : "Tot"}</TableHead>
                  <TableHead align="end" className="h-6 py-1 pr-2 font-medium">{isVi ? "Đóng" : "Cls"}</TableHead>
                  <TableHead align="end" className="h-6 py-1 pr-2 font-medium">WR</TableHead>
                  <TableHead align="end" className="h-6 py-1 pr-2 font-medium">TP1%</TableHead>
                  <TableHead align="end" className="h-6 py-1 pr-2 font-medium">SL%</TableHead>
                  <TableHead align="end" className="h-6 py-1 font-medium">E(R)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activeSetupsSummary.map(({ setup, meta, row }) => {
                  const exp = row?.expectancyR ?? 0;
                  const empty = (row?.closedCount ?? 0) === 0;
                  const dash = <span className="text-muted-foreground">—</span>;
                  return (
                    <TableRow key={setup}>
                      <TableCell className={cn("py-1 pr-2 truncate max-w-[14rem]", empty && "text-muted-foreground")} title={isVi ? meta.vi : meta.en}>
                        {isVi ? meta.vi : meta.en}
                      </TableCell>
                      <TableCell align="end" className="py-1 pr-2 font-mono tabular-nums text-muted-foreground">{row?.totalSignals ?? 0}</TableCell>
                      <TableCell align="end" className="py-1 pr-2 font-mono tabular-nums">{row?.closedCount ?? 0}</TableCell>
                      <TableCell align="end" className="py-1 pr-2 font-mono tabular-nums">{empty ? dash : `${(row?.winRatePct ?? 0).toFixed(0)}%`}</TableCell>
                      <TableCell align="end" className="py-1 pr-2 font-mono tabular-nums text-bull">{empty ? dash : `${(row?.tp1HitRatePct ?? 0).toFixed(0)}%`}</TableCell>
                      <TableCell align="end" className="py-1 pr-2 font-mono tabular-nums text-bear">{empty ? dash : `${(row?.slHitRatePct ?? 0).toFixed(0)}%`}</TableCell>
                      <TableCell align="end" className={cn("py-1 font-mono tabular-nums", exp > 0 ? "text-bull" : exp < 0 ? "text-bear" : "text-foreground")}>
                        {empty ? dash : exp.toFixed(2)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        ) : null}
      </div>

      {/* Full-width Upgraded Grade A Tracked Signals Ledger */}
      <Card size="sm" as="section" className="min-w-0 overflow-hidden lg:flex-1 lg:min-h-0 flex flex-col rounded-2xl shadow-none">
        <Card.Header className="py-2 px-3 shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-border/60">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <Card.Title as="h2" className="text-xs font-semibold">
              {isVi ? "Sổ lệnh Kèo Hạng A (SQLite)" : "Grade A Tracked Signals Ledger"}
            </Card.Title>
            <Badge variant="outline" size="sm" className="font-mono text-xs">
              {visibleSignals.length}/{scopedSignals.length}
            </Badge>
            {selectedSymbolCard ? (
              <button
                type="button"
                onClick={() => setSelectedSymbolCard(null)}
                className="inline-flex items-center gap-1 rounded-md border border-primary/40 bg-primary/15 px-1.5 py-0.5 text-xs font-mono text-primary cursor-pointer"
              >
                {selectedSymbolCard}
                <XIcon className="size-3" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {/* Quick status tabs with counts */}
            <div className="flex flex-wrap items-center gap-0.5 rounded-lg border border-border/60 bg-muted/40 p-0.5">
              <MiniPill active={quickTab === "all"} onClick={() => setQuickTab("all")}>
                {isVi ? "Tất cả" : "All"} {tabCounts.all}
              </MiniPill>
              <MiniPill active={quickTab === "open"} onClick={() => setQuickTab("open")}>
                {isVi ? "Mở" : "Open"} {tabCounts.open}
              </MiniPill>
              <MiniPill active={quickTab === "wins"} onClick={() => setQuickTab("wins")}>
                {isVi ? "Thắng" : "Win"} {tabCounts.wins}
              </MiniPill>
              <MiniPill active={quickTab === "sl"} onClick={() => setQuickTab("sl")}>
                SL {tabCounts.sl}
              </MiniPill>
              <MiniPill active={quickTab === "void"} onClick={() => setQuickTab("void")}>
                Void {tabCounts.void}
              </MiniPill>
            </div>

            {/* Hide void quick toggle */}
            <Button
              variant="ghost"
              size="xs"
              aria-pressed={hideVoid}
              onClick={() => setHideVoid((prev) => !prev)}
              className={cn(
                "h-7 gap-1 px-2 text-xs font-mono rounded-md border",
                hideVoid
                  ? "border-primary/40 bg-primary/15 text-primary font-semibold"
                  : "border-border/60 text-muted-foreground hover:text-foreground",
              )}
            >
              <EyeOffIcon className="size-3" aria-hidden="true" />
              {isVi ? "Ẩn Void" : "Hide Void"}
            </Button>

            {/* Quick search */}
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 size-3 text-muted-foreground" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label={isVi ? "Tìm kèo trong sổ lệnh" : "Search signals ledger"}
                placeholder={isVi ? "Tìm cặp, setup..." : "Filter pair, setup..."}
                className="h-7 w-36 sm:w-44 rounded-md border border-border bg-background pl-6 pr-2 text-xs font-mono text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-1 focus:ring-primary/50"
              />
            </div>
          </div>
        </Card.Header>

        <Card.Content className="min-w-0 lg:flex-1 lg:min-h-0 px-0 pb-1 flex flex-col">
          {loading && signals.length === 0 ? (
            <p className="text-xs text-muted-foreground px-3 py-4">
              {isVi ? "Đang tải sổ kèo từ SQLite..." : "Loading tracked signals from SQLite..."}
            </p>
          ) : visibleSignals.length === 0 ? (
            <p className="text-xs text-muted-foreground px-3 py-4 leading-relaxed">
              {signals.length === 0
                ? isVi
                  ? "Chưa có kèo Hạng A nào khớp bộ lọc trong SQLite. Bấm 'Quét 5 cặp Live' ở góc trên để đồng bộ các kèo mới nhất."
                  : "No Grade A tracked signals match this filter yet. Click 'Scan 5 Live Pairs' above to sync live setups."
                : isVi
                  ? "Không có kèo nào khớp bộ lọc hiện tại. Thử tắt 'Ẩn Void' hoặc chọn tab 'Tất cả'."
                  : "No signals match the current ledger filter. Try clearing search or toggling 'Hide Void'."}
            </p>
          ) : (
            <Table
              density="compact"
              striped
              framed
              maxHeight="100%"
              containerClassName="flex-1 min-h-0"
              className="min-w-[58rem] text-[13px]"
            >
              <TableHeader className="in-data-[sticky]:bg-card">
                <TableRow className="hover:bg-transparent">
                  <SortableHead
                    label={isVi ? "Cặp / Hạng" : "Pair / Grade"}
                    active={sortKey === "symbol"}
                    dir={sortDir}
                    onClick={() => toggleSort("symbol")}
                  />
                  <TableHead className="h-7 py-1 pr-2 font-medium">{isVi ? "Chiến lược" : "Setup"}</TableHead>
                  <SortableHead
                    label={isVi ? "Hướng & Trạng thái" : "Side & Status"}
                    active={sortKey === "status"}
                    dir={sortDir}
                    onClick={() => toggleSort("status")}
                  />
                  <TableHead align="end" className="h-7 py-1 pr-2 font-medium">
                    {isVi ? "Entry · SL / TP1" : "Entry · SL / TP1"}
                  </TableHead>
                  <SortableHead
                    label={isVi ? "Tiến độ & MFE/MAE" : "Rail & MFE/MAE"}
                    align="end"
                    active={sortKey === "mfe"}
                    dir={sortDir}
                    onClick={() => toggleSort("mfe")}
                  />
                  <SortableHead
                    label={isVi ? "Kết quả" : "Result"}
                    align="end"
                    active={sortKey === "r"}
                    dir={sortDir}
                    onClick={() => toggleSort("r")}
                  />
                  <SortableHead
                    label={isVi ? "Thời gian" : "Timeline"}
                    align="end"
                    active={sortKey === "time"}
                    dir={sortDir}
                    onClick={() => toggleSort("time")}
                  />
                  <TableHead align="end" className="h-7 py-1 w-8 font-medium">
                    <span className="sr-only">{isVi ? "Thao tác" : "Action"}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleSignals.map((sig) => {
                  const dec = priceDecimalsFor(sig.symbol);
                  const parsedSc = parseScorecardSummary(sig.scorecardJson);
                  const isCounterHtf = parsedSc.htfScore === 0;
                  const htfArrow =
                    parsedSc.htfBias === "bullish" ? "↑" : parsedSc.htfBias === "bearish" ? "↓" : "⇄";
                  const primaryTs = sig.entryFilledAt ?? sig.confirmedBarTime;
                  const primaryFmt = formatSignalTimestampDetailed(primaryTs, {
                    timeframe: sig.timeframe,
                    markBarReplay: sig.entryFilledAt != null,
                  });
                  const waitDur = sig.entryFilledAt
                    ? formatSignalDuration(sig.confirmedBarTime, sig.entryFilledAt)
                    : "";
                  const holdDur = sig.hitTime
                    ? formatSignalDuration(sig.entryFilledAt ?? sig.confirmedBarTime, sig.hitTime)
                    : "";
                  const hasFillDiff =
                    sig.entryFilledPrice != null &&
                    Math.abs(sig.entryFilledPrice - sig.entryPrice) > Math.pow(10, -dec);

                  return (
                    <TableRow
                      key={sig.id}
                      tabIndex={0}
                      role="button"
                      onClick={() => onSelectSignal(sig)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          onSelectSignal(sig);
                        }
                      }}
                      className={cn(
                        "font-mono cursor-pointer focus-visible:outline-2 focus-visible:outline-ring",
                        rowAccentClass(sig.status),
                      )}
                    >
                      {/* 1. Pair / TF / Score / HTF */}
                      <TableCell className="py-1.5 pr-2 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-foreground">{sig.symbol}</span>
                          <span className="text-[11px] text-muted-foreground">{sig.timeframe.toUpperCase()}</span>
                        </div>
                        <div className="flex items-center gap-1 mt-0.5 text-[11px] text-muted-foreground">
                          <span className="text-foreground/80">
                            {sig.scoreGrade} {sig.scoreTotal}/9
                          </span>
                          <span>·</span>
                          <span
                            className={cn(
                              isCounterHtf
                                ? "text-amber-400 font-semibold"
                                : parsedSc.htfScore === 2
                                  ? "text-bull"
                                  : "text-muted-foreground",
                            )}
                            title={
                              isCounterHtf
                                ? isVi
                                  ? "Ngược xu hướng khung lớn (HTF)"
                                  : "Counter-trend against HTF"
                                : `${sig.htfTimeframe.toUpperCase()} ${parsedSc.htfBias ?? ""}`
                            }
                          >
                            {sig.htfTimeframe.toUpperCase()} {htfArrow}
                            {isCounterHtf ? " !" : ""}
                          </span>
                        </div>
                      </TableCell>

                      {/* 2. Setup & Execution Model */}
                      <TableCell className="py-1.5 pr-2 max-w-[11.5rem]">
                        <div className="font-sans text-[12.5px] text-foreground truncate" title={isVi ? sig.setupNameVi : sig.setupNameEn}>
                          {isVi ? sig.setupNameVi : sig.setupNameEn}
                        </div>
                        <div className="text-[11px] text-muted-foreground truncate">
                          {executionModelShortLabel(sig.executionModel, isVi)}
                          {isVoidSignalStatus(sig.status) && sig.invalidationReason ? ` · ${sig.invalidationReason}` : ""}
                        </div>
                      </TableCell>

                      {/* 3. Side & Status */}
                      <TableCell className="py-1.5 pr-2 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Badge variant={sig.stance === "buy" ? "success" : "destructive"} size="sm">
                            {sig.stance.toUpperCase()}
                          </Badge>
                          <Badge
                            variant={signalStatusBadgeVariant(sig.status)}
                            size="sm"
                            dot={sig.status === "ACTIVE" || sig.status === "TP1_HIT" ? "pulse" : false}
                          >
                            {signalStatusShortLabel(sig.status, isVi)}
                          </Badge>
                          {sig.snapshotSummary ? (
                            <span
                              title={
                                isVi
                                  ? `Snapshot đã lưu: ${sig.snapshotSummary.capturedMilestones.join(" → ")} (${sig.snapshotSummary.timeframe.toUpperCase()})`
                                  : `Saved snapshot: ${sig.snapshotSummary.capturedMilestones.join(" → ")} (${sig.snapshotSummary.timeframe.toUpperCase()})`
                              }
                              className="inline-flex items-center gap-0.5 rounded border border-primary/30 bg-primary/10 px-1 py-0 text-[10px] font-mono text-primary"
                            >
                              <CameraIcon className="size-2.5" aria-hidden="true" />
                              {sig.snapshotSummary.timeframe.toUpperCase()}
                            </span>
                          ) : null}
                        </div>
                      </TableCell>

                      {/* 4. Entry / SL / TP1 */}
                      <TableCell align="end" className="py-1.5 pr-2 whitespace-nowrap">
                        <div className="text-foreground font-medium">
                          {formatPlaybookPrice(sig.entryPrice, dec)}
                          {hasFillDiff && sig.entryFilledPrice != null ? (
                            <span className="text-[11px] text-amber-400 ms-1" title={isVi ? "Giá khớp thực tế" : "Actual fill price"}>
                              ({formatPlaybookPrice(sig.entryFilledPrice, dec)})
                            </span>
                          ) : null}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          <span className="text-bear/80">SL {formatPlaybookPrice(sig.stopLoss, dec)}</span>
                          <span className="mx-1">·</span>
                          <span className="text-bull/80">TP1 {formatPlaybookPrice(sig.takeProfit1, dec)}</span>
                        </div>
                      </TableCell>

                      {/* 5. Mini Progress Rail & MFE / MAE */}
                      <TableCell align="end" className="py-1.5 pr-2 whitespace-nowrap">
                        {sig.isFilled ? (
                          <div className="flex flex-col items-end gap-1">
                            <MiniSignalRail
                              currentPct={sig.progress.currentPct}
                              entryPct={sig.progress.entryPct}
                              tp1Pct={sig.progress.tp1Pct}
                              status={sig.status}
                            />
                            <div className="text-[11px] text-muted-foreground">
                              <span className="text-bull">+{(sig.maxFavorablePips ?? 0).toFixed(0)}p</span>
                              <span className="mx-1">/</span>
                              <span className="text-bear">-{(sig.maxAdversePips ?? 0).toFixed(0)}p</span>
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            {sig.barsElapsed}/{sig.maxPendingBars} {isVi ? "nến" : "bars"}
                          </span>
                        )}
                      </TableCell>

                      {/* 6. Result (R & Pips) */}
                      <TableCell align="end" className="py-1.5 pr-2 whitespace-nowrap">
                        <div
                          className={cn(
                            "font-semibold",
                            !sig.isFilled
                              ? "text-muted-foreground"
                              : sig.floatingRr > 0
                                ? "text-bull"
                                : sig.floatingRr < 0
                                  ? "text-bear"
                                  : "text-foreground",
                          )}
                        >
                          {sig.isFilled ? formatSignedR(sig.floatingRr) : "—"}
                        </div>
                        {sig.isFilled && sig.floatingPips !== 0 ? (
                          <div className="text-[11px] text-muted-foreground">
                            {sig.floatingPips > 0 ? "+" : ""}
                            {sig.floatingPips.toFixed(1)}p
                          </div>
                        ) : null}
                      </TableCell>

                      {/* 7. Timeline (Live tick vs bar replay + duration) */}
                      <TableCell align="end" className="py-1.5 pr-2 whitespace-nowrap">
                        <div
                          className={cn(
                            "text-xs",
                            primaryFmt.isLiveTick ? "text-foreground" : "text-muted-foreground",
                          )}
                          title={
                            primaryFmt.isLiveTick
                              ? isVi
                                ? "Khớp theo tick live (giây thực)"
                                : "Live tick timestamp (exact second)"
                              : isVi
                                ? "Mốc mở nến đóng (bar replay)"
                                : "Closed-bar open timestamp (bar replay)"
                          }
                        >
                          {sig.entryFilledAt
                            ? `${isVi ? "Vào" : "In"} ${primaryFmt.text}`
                            : `${isVi ? "Chờ" : "Sig"} ${primaryFmt.text}`}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {sig.entryFilledAt && holdDur
                            ? `${waitDur ? `chờ ${waitDur} · ` : ""}${isVi ? "giữ" : "hold"} ${holdDur}`
                            : sig.entryFilledAt && waitDur
                              ? `${isVi ? "khớp sau" : "filled"} +${waitDur}`
                              : holdDur
                                ? `${isVi ? "sau" : "after"} ${holdDur}`
                                : "—"}
                        </div>
                      </TableCell>

                      {/* 8. Inline Quick Action */}
                      <TableCell align="end" className="py-1.5 w-8">
                        {sig.status === "PENDING" ? (
                          <Button
                            variant="ghost"
                            size="xs"
                            disabled={cancellingId === sig.id}
                            aria-label={isVi ? `Hủy lệnh chờ ${sig.symbol}` : `Cancel pending ${sig.symbol}`}
                            title={isVi ? "Hủy lệnh chờ" : "Cancel pending order"}
                            onClick={(e) => {
                              e.stopPropagation();
                              onCancelPending(sig.id);
                            }}
                            className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          >
                            <BanIcon className="size-3.5" aria-hidden="true" />
                          </Button>
                        ) : (
                          <ChevronRightIcon className="size-3.5 text-muted-foreground/50 inline-block" aria-hidden="true" />
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </Card.Content>
      </Card>
    </div>
  );
}

function SortableHead({
  label,
  align = "start",
  active,
  dir,
  onClick,
}: {
  label: string;
  align?: "start" | "end";
  active: boolean;
  dir: "asc" | "desc";
  onClick: () => void;
}) {
  return (
    <TableHead
      align={align}
      aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : "none"}
      className="h-7 py-1 pr-2 font-medium"
    >
      <button
        type="button"
        onClick={onClick}
        className={cn(
          "inline-flex items-center gap-1 cursor-pointer transition-colors hover:text-foreground",
          align === "end" && "flex-row-reverse",
          active ? "text-foreground font-semibold" : "text-muted-foreground",
        )}
      >
        <span>{label}</span>
        {active ? (
          dir === "asc" ? (
            <ArrowUpIcon className="size-3 shrink-0" aria-hidden="true" />
          ) : (
            <ArrowDownIcon className="size-3 shrink-0" aria-hidden="true" />
          )
        ) : (
          <ArrowUpDownIcon className="size-2.5 opacity-50 shrink-0" aria-hidden="true" />
        )}
      </button>
    </TableHead>
  );
}

function MiniSignalRail({
  currentPct,
  entryPct,
  tp1Pct,
  status,
}: {
  currentPct: number;
  entryPct: number;
  tp1Pct: number;
  status: TrackedSignalView["status"];
}) {
  const fillStart = Math.min(entryPct, currentPct);
  const fillWidth = Math.max(2, Math.abs(currentPct - entryPct));
  const isPositive = currentPct >= entryPct;
  const barColor =
    status === "SL_HIT"
      ? "bg-rose-500"
      : status === "TP2_HIT" || status === "TP1_HIT" || status === "BE_HIT" || isPositive
        ? "bg-emerald-500"
        : "bg-rose-500/80";

  return (
    <div
      className="relative h-1.5 w-24 rounded-full bg-muted/70 overflow-hidden"
      aria-hidden="true"
    >
      {/* Entry anchor tick */}
      <span
        className="absolute top-0 bottom-0 w-px bg-foreground/50 z-10"
        style={{ left: `${entryPct}%` }}
      />
      {/* TP1 tick */}
      <span
        className="absolute top-0 bottom-0 w-px bg-emerald-400/60 z-10"
        style={{ left: `${tp1Pct}%` }}
      />
      {/* Progress segment */}
      <span
        className={cn("absolute top-0 bottom-0 rounded-full", barColor)}
        style={{ left: `${fillStart}%`, width: `${fillWidth}%` }}
      />
    </div>
  );
}

function BacktestAuditSection({
  report,
  isVi,
  onSelectTrade,
}: {
  report: PlaybookTelemetryReport;
  isVi: boolean;
  onSelectTrade: (trade: BacktestTrade) => void;
}) {
  const audit = report.stage8Audit;
  const decimals = report.decimals;
  const ob = audit.outcomeBreakdown;
  const [exitFilter, setExitFilter] = useState<BacktestExitFilter>("all");
  const [setupFilter, setSetupFilter] = useState<"all" | Exclude<PriceActionSetupType, "none">>("all");

  const profile = getAPlusRiskProfile(report.symbol);
  const fixedLot = computeFixedLotForBalance(report.accountBalance);
  const unit = isVi ? profile.unitVi : profile.unitEn;
  const sep = unit === "p" ? "" : " ";
  const profileLabel = `SL ${profile.displaySl}${sep}${unit} · TP1 ${profile.displayTp1}${sep}${unit} (50% + BE) · TP2 ${profile.displayTp2}${sep}${unit} · ${fixedLot} lot`;

  const periodRange =
    audit.periodStartMs && audit.periodEndMs
      ? `${formatSignalTimestamp(audit.periodStartMs)} → ${formatSignalTimestamp(audit.periodEndMs)}`
      : null;

  const filteredTrades = useMemo(() => {
    return audit.recentTrades.filter((trade) => {
      if (setupFilter !== "all" && trade.setup !== setupFilter) return false;
      if (exitFilter === "tp2") return trade.exitReason === "tp2_hit" || trade.exitReason === "take_profit";
      if (exitFilter === "be") return trade.exitReason === "be_after_tp1";
      if (exitFilter === "sl") return trade.exitReason === "stop_loss";
      return true;
    });
  }, [audit.recentTrades, exitFilter, setupFilter]);

  const equityData = useMemo<AreaChartDatum[]>(
    () =>
      report.backtest.equityCurve.map((point, index) => ({
        step: `#${index + 1}`,
        balance: Number(point.balance.toFixed(2)),
      })),
    [report.backtest.equityCurve],
  );

  const excursionData = useMemo<MirrorAreaChartDatum[]>(
    () =>
      [...audit.recentTrades]
        .slice(0, 40)
        .reverse()
        .map((trade) => ({
          trade: `#${trade.id}`,
          mfe: Number(trade.mfePoints.toFixed(decimals)),
          mae: Number(trade.maePoints.toFixed(decimals)),
        })),
    [audit.recentTrades, decimals],
  );

  const evaluatedTotal =
    audit.gradeDistribution.gradeA + audit.gradeDistribution.gradeB + audit.gradeDistribution.gradeC;

  const funnelData = useMemo<FunnelDatum[]>(() => {
    const base = Math.max(evaluatedTotal, audit.totalTrades);
    if (base <= 0) return [];
    return [
      { label: isVi ? "Tín hiệu" : "Evaluated", value: base, color: "info" },
      { label: isVi ? "Hạng A vào" : "Grade A", value: audit.gradeDistribution.gradeA, color: "primary" },
      { label: isVi ? "Lệnh thắng" : "Wins", value: audit.winTrades, color: "success" },
    ];
  }, [audit.gradeDistribution.gradeA, audit.totalTrades, audit.winTrades, evaluatedTotal, isVi]);

  const netPositive = audit.netPnlUsd >= 0;

  return (
    <div className="flex flex-col gap-2 min-w-0 lg:flex-1 lg:min-h-0">
      {/* Proof Verification Strip */}
      <div className="shrink-0 min-w-0 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/80 bg-muted/25 px-3 py-1.5 text-[13px]">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1 font-semibold text-foreground">
            <CheckCircle2Icon className="size-3.5 text-bull shrink-0" aria-hidden="true" />
            {isVi ? "Kiểm chứng lịch sử thực tế" : "Verified historical proof"}
          </span>
          <Badge variant="outline" size="sm" className="font-mono">
            {report.symbol} · {report.htfTimeframe.toUpperCase()} → {report.timeframe.toUpperCase()}
          </Badge>
          <span className="font-mono text-xs text-muted-foreground">
            {audit.sampleCandles.toLocaleString()} {isVi ? "nến đóng" : "closed bars"}
            {periodRange ? ` · ${periodRange}` : ""}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <span className="text-muted-foreground hidden xl:inline">{profileLabel}</span>
          <Badge variant={netPositive ? "success" : "destructive"} size="sm" className="font-mono">
            {netPositive ? "+" : ""}{audit.netPnlUsd.toFixed(0)} USD ({netPositive ? "+" : ""}{audit.returnPct.toFixed(1)}%)
          </Badge>
          <Badge variant="outline" size="sm" className="font-mono">
            DD {audit.maxDrawdownPct.toFixed(1)}%
          </Badge>
        </div>
      </div>

      <Kpi.Group
        orientation="horizontal"
        surface
        className="shrink-0 grid grid-cols-2 gap-x-3 gap-y-2.5 rounded-2xl p-2.5 divide-x-0 *:px-0 sm:grid-cols-3 lg:flex lg:flex-row lg:gap-0 lg:divide-x lg:*:px-3 lg:*:first:ps-0 lg:*:last:pe-0"
      >
        <MetricCell
          label="Win rate"
          value={<RollingNumber value={audit.winRatePct / 100} format={{ style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }} />}
          detail={`${audit.winTrades}/${audit.totalTrades || 0} ${isVi ? "lệnh thắng" : "wins"} · ${isVi ? "Tổng" : "Net"} ${formatSignedR(audit.totalPnlR)}`}
        />
        <MetricCell
          label={isVi ? "Tỉ lệ cắn TP1 / TP2 / SL" : "TP1 / TP2 / SL rate"}
          value={
            <span className="font-mono text-sm">
              <span className="text-bull">{(ob?.tp1HitRatePct ?? 0).toFixed(0)}%</span>
              <span className="text-muted-foreground mx-1">/</span>
              <span className="text-bear">{(ob?.slHitRatePct ?? 0).toFixed(0)}%</span>
            </span>
          }
          detail={`TP2 ${(ob?.tp2HitRatePct ?? 0).toFixed(0)}% (${ob?.tp2HitCount ?? 0}) · TP1+BE ${ob?.beHitCount ?? 0} · SL ${ob?.slHitCount ?? 0}`}
        />
        <MetricCell
          label="Expectancy & PF"
          value={
            <span className={cn("inline-flex items-baseline", audit.expectancyR > 0 ? "text-bull" : audit.expectancyR < 0 ? "text-bear" : "text-foreground")}>
              <RollingNumber value={audit.expectancyR} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} />
              R
            </span>
          }
          detail={`PF ${audit.profitFactor} · Fill ${(ob?.fillRatePct ?? 0).toFixed(0)}% · Max DD ${audit.maxDrawdownPct.toFixed(1)}%`}
        />
        <MetricCell
          label={isVi ? "MAE trung bình" : "Average MAE"}
          value={<RollingNumber value={audit.avgMaePoints} format={{ minimumFractionDigits: decimals, maximumFractionDigits: decimals }} />}
          detail={isVi ? audit.maeDiagnosticVi : audit.maeDiagnosticEn}
        />
        <MetricCell
          className="col-span-2 sm:col-span-1"
          label={isVi ? "MFE trung bình" : "Average MFE"}
          value={<RollingNumber value={audit.avgMfePoints} format={{ minimumFractionDigits: decimals, maximumFractionDigits: decimals }} />}
          detail={isVi ? audit.mfeDiagnosticVi : audit.mfeDiagnosticEn}
        />
      </Kpi.Group>

      {(equityData.length >= 2 || excursionData.length >= 2 || funnelData.length > 0) ? (
        <div className="shrink-0 grid grid-cols-1 gap-2 min-w-0 md:grid-cols-2 lg:grid-cols-3">
          {equityData.length >= 2 ? (
            <Frame variant="band" className="min-w-0 overflow-hidden">
              <Frame.Header className="py-1 px-3">
                <Frame.Title className="text-[13px]">{isVi ? "Đường vốn kiểm chứng" : "Backtest equity curve"}</Frame.Title>
                <Frame.Action className="font-mono text-[13px]">
                  {report.backtest.finalBalance.toFixed(0)} USD
                </Frame.Action>
              </Frame.Header>
              <Frame.Panel className="p-2">
                <AreaChart
                  data={equityData}
                  xDataKey="step"
                  height={115}
                  label={isVi ? "Đường vốn kiểm chứng theo lệnh" : "Backtest equity curve across trades"}
                >
                  <AreaChart.Grid rows={3} />
                  <AreaChart.Area dataKey="balance" color={report.backtest.finalBalance >= report.backtest.initialBalance ? "success" : "destructive"} />
                  <AreaChart.ReferenceLine
                    y={report.backtest.initialBalance}
                    color="muted-foreground"
                    label={isVi ? "Vốn gốc" : "Initial"}
                  />
                  <AreaChart.XAxis ticks={4} />
                  <AreaChart.YAxis ticks={3} format={(v) => `${Math.round(v)}`} />
                  <AreaChart.Tooltip
                    labels={{ balance: isVi ? "Số dư" : "Balance" }}
                    formatValue={(v) => `${v.toFixed(2)} USD`}
                  />
                </AreaChart>
              </Frame.Panel>
            </Frame>
          ) : null}

          {excursionData.length >= 2 ? (
            <Frame variant="band" className="min-w-0 overflow-hidden">
              <Frame.Header className="py-1 px-3">
                <Frame.Title className="text-[13px]">{isVi ? "MFE vs MAE từng lệnh" : "MFE vs MAE excursion"}</Frame.Title>
                <Frame.Action className="font-mono text-[13px]">
                  {excursionData.length} {isVi ? "lệnh gần nhất" : "recent"}
                </Frame.Action>
              </Frame.Header>
              <Frame.Panel className="p-2">
                <MirrorAreaChart
                  data={excursionData}
                  xDataKey="trade"
                  aspectRatio={2.85}
                  label={isVi ? "So sánh MFE và MAE từng lệnh" : "MFE above baseline vs MAE below baseline"}
                >
                  <MirrorAreaChart.Grid variant="lines" spacing={2} />
                  <MirrorAreaChart.Area dataKey="mfe" side="top" label="MFE" color="success" />
                  <MirrorAreaChart.Area dataKey="mae" side="bottom" label="MAE" color="destructive" />
                  <MirrorAreaChart.Baseline />
                  <MirrorAreaChart.XAxis ticks={5} />
                  <MirrorAreaChart.YAxis
                    formatTop={(v) => `+${v.toFixed(decimals)}`}
                    formatBottom={(v) => `-${v.toFixed(decimals)}`}
                  />
                  <MirrorAreaChart.Tooltip formatValue={(v) => v.toFixed(decimals)} />
                </MirrorAreaChart>
              </Frame.Panel>
            </Frame>
          ) : null}

          {funnelData.length > 0 ? (
            <Frame variant="band" className="min-w-0 overflow-hidden md:col-span-2 lg:col-span-1">
              <Frame.Header className="py-1 px-3">
                <Frame.Title className="text-[13px]">{isVi ? "Phễu tín hiệu → thắng" : "Qualification funnel"}</Frame.Title>
                <Frame.Action className="font-mono text-[13px]">
                  {audit.gradeDistribution.skippedTrades} {isVi ? "bỏ" : "skip"}
                </Frame.Action>
              </Frame.Header>
              <Frame.Panel className="p-2">
                <FunnelChart
                  data={funnelData}
                  height={115}
                  label={isVi ? "Phễu chuyển đổi tín hiệu kiểm chứng" : "Backtest qualification funnel"}
                >
                  <FunnelChart.Stages />
                  <FunnelChart.Labels share="top" />
                </FunnelChart>
              </Frame.Panel>
            </Frame>
          ) : null}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-2 min-w-0 lg:flex-1 lg:min-h-0 lg:grid-cols-[minmax(0,1.0fr)_minmax(0,0.78fr)_minmax(0,1.35fr)]">
        <Card size="sm" as="section" className="min-w-0 overflow-hidden lg:h-full lg:min-h-0 flex flex-col rounded-2xl shadow-none">
          <Card.Header className="py-1.5 px-3 shrink-0">
            <Card.Title as="h2" className="text-xs font-semibold">{isVi ? "Hiệu suất theo chiến lược" : "Performance by setup"}</Card.Title>
            <Card.Action className="font-mono text-xs text-muted-foreground">
              A: {audit.gradeDistribution.gradeA} · B/C: {audit.gradeDistribution.skippedTrades}
            </Card.Action>
          </Card.Header>
          <Card.Content className="min-w-0 lg:flex-1 lg:min-h-0 overflow-auto scrollbar-thin px-3 pb-2">
            <Table density="compact" striped className="w-full text-[12.5px]">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="h-6 py-1 pr-1.5 font-medium">{isVi ? "Chiến lược" : "Setup"}</TableHead>
                  <TableHead align="end" className="h-6 py-1 px-1.5 font-medium">{isVi ? "Lệnh" : "Tr"}</TableHead>
                  <TableHead align="end" className="h-6 py-1 px-1.5 font-medium">WR</TableHead>
                  <TableHead align="end" className="h-6 py-1 px-1.5 font-medium">E(R)</TableHead>
                  <TableHead align="end" className="h-6 py-1 pl-1.5 font-medium">PF</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {SETUPS.map((setup) => {
                  const stat = audit.setupBreakdown.find((row) => row.setup === setup);
                  const meta = SETUP_METADATA[setup];
                  const exp = stat?.expectancyR ?? 0;
                  return (
                    <TableRow key={setup}>
                      <TableCell className="py-1 pr-1.5 truncate max-w-[8.5rem]" title={isVi ? meta.vi : meta.en}>
                        {isVi ? meta.vi : meta.en}
                      </TableCell>
                      <TableCell align="end" className="py-1 px-1.5 font-mono tabular-nums">{stat?.tradesCount ?? 0}</TableCell>
                      <TableCell align="end" className="py-1 px-1.5 font-mono tabular-nums">{(stat?.winRate ?? 0).toFixed(1)}%</TableCell>
                      <TableCell align="end" className={cn("py-1 px-1.5 font-mono tabular-nums", exp > 0 ? "text-bull" : exp < 0 ? "text-bear" : "text-foreground")}>
                        {exp.toFixed(2)}
                      </TableCell>
                      <TableCell align="end" className="py-1 pl-1.5 font-mono tabular-nums">{(stat?.profitFactor ?? 0).toFixed(2)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card.Content>
        </Card>

        <Card size="sm" as="section" className="min-w-0 overflow-hidden lg:h-full lg:min-h-0 flex flex-col rounded-2xl shadow-none">
          <Card.Header className="py-1.5 px-3 shrink-0">
            <Card.Title as="h2" className="text-xs font-semibold">
              {isVi ? "Xác suất chuỗi thua trong 100 lệnh" : "Losing-streak probability in 100 trades"}
            </Card.Title>
            <Card.Description className="text-xs">
              {isVi ? "Chuỗi thua là xác suất toán học, không phải hệ thống hỏng." : "A losing streak is math, not a broken system."}
            </Card.Description>
          </Card.Header>
          <Card.Content className="min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-y-auto scrollbar-thin px-3 pb-2">
            <Table density="compact" striped className="min-w-[16rem] text-[13px]">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="h-6 py-1 pr-2 font-medium">WR</TableHead>
                  <TableHead align="end" className="h-6 py-1 pr-2 font-medium">≥5</TableHead>
                  <TableHead align="end" className="h-6 py-1 pr-2 font-medium">≥8</TableHead>
                  <TableHead align="end" className="h-6 py-1 pr-2 font-medium">≥10</TableHead>
                  <TableHead align="end" className="h-6 py-1 font-medium">≥12</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {audit.losingStreakTable.map((row) => (
                  <TableRow key={row.winRatePct} className="font-mono">
                    <TableCell className="py-1.5 pr-2 tabular-nums">{row.winRatePct}%</TableCell>
                    <TableCell align="end" className="py-1.5 pr-2">{row.streak5Pct.toFixed(1)}%</TableCell>
                    <TableCell align="end" className="py-1.5 pr-2">{row.streak8Pct.toFixed(1)}%</TableCell>
                    <TableCell align="end" className="py-1.5 pr-2">{row.streak10Pct.toFixed(1)}%</TableCell>
                    <TableCell align="end" className="py-1.5">{row.streak12Pct.toFixed(1)}%</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card.Content>
        </Card>

        <Card size="sm" as="section" className="min-w-0 overflow-hidden lg:h-full lg:min-h-0 flex flex-col rounded-2xl shadow-none">
          <Card.Header className="py-1.5 px-3 shrink-0 flex flex-wrap items-center justify-between gap-1.5 min-w-0">
            <div className="min-w-0">
              <Card.Title as="h2" className="text-xs font-semibold">
                {isVi ? `Nhật ký Backtest (${filteredTrades.length}/${audit.totalTrades} lệnh)` : `Backtest Trade Proof (${filteredTrades.length}/${audit.totalTrades})`}
              </Card.Title>
            </div>
            <div className="flex flex-wrap items-center gap-1 min-w-0 max-w-full">
              <div className="flex flex-wrap items-center gap-0.5 rounded-md border border-border/60 bg-muted/40 p-0.5">
                <MiniPill active={exitFilter === "all"} onClick={() => setExitFilter("all")}>{isVi ? "Tất cả" : "All"}</MiniPill>
                <MiniPill active={exitFilter === "tp2"} onClick={() => setExitFilter("tp2")}>TP2</MiniPill>
                <MiniPill active={exitFilter === "be"} onClick={() => setExitFilter("be")}>TP1+BE</MiniPill>
                <MiniPill active={exitFilter === "sl"} onClick={() => setExitFilter("sl")}>SL</MiniPill>
              </div>
              <select
                aria-label={isVi ? "Lọc chiến lược backtest" : "Filter backtest setup"}
                value={setupFilter}
                onChange={(e) => setSetupFilter(e.target.value as "all" | Exclude<PriceActionSetupType, "none">)}
                className="h-7 sm:h-6 min-w-0 max-w-full rounded-md border border-border bg-background px-1.5 text-xs font-mono text-foreground"
              >
                <option value="all">{isVi ? "Mọi chiến lược" : "All setups"}</option>
                {SETUPS.map((s) => (
                  <option key={s} value={s}>
                    {isVi ? SETUP_METADATA[s].vi : SETUP_METADATA[s].en}
                  </option>
                ))}
              </select>
            </div>
          </Card.Header>
          <Card.Content className="min-w-0 lg:flex-1 lg:min-h-0 px-3 pb-2 flex flex-col">
            {filteredTrades.length === 0 ? (
              <p className="text-xs text-muted-foreground py-3">
                {isVi ? "Chưa có lệnh khớp bộ lọc này." : "No backtested trades match this filter."}
              </p>
            ) : (
              <Table density="compact" striped framed maxHeight="100%" containerClassName="flex-1 min-h-0" className="min-w-[32rem] text-[13px]">
                <TableHeader className="in-data-[sticky]:bg-card">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="h-6 py-1 pr-2 font-medium">#</TableHead>
                    <TableHead className="h-6 py-1 pr-2 font-medium">{isVi ? "Vào lệnh" : "Entered"}</TableHead>
                    <TableHead className="h-6 py-1 pr-2 font-medium">{isVi ? "Chiến lược" : "Setup"}</TableHead>
                    <TableHead className="h-6 py-1 pr-2 font-medium">{isVi ? "Hướng" : "Side"}</TableHead>
                    <TableHead className="h-6 py-1 pr-2 font-medium">{isVi ? "Kết quả" : "Exit"}</TableHead>
                    <TableHead align="end" className="h-6 py-1 pr-2 font-medium">R</TableHead>
                    <TableHead align="end" className="h-6 py-1 font-medium">USD</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTrades.map((trade) => {
                    const exitBadge = formatBacktestExitBadge(trade.exitReason, isVi);
                    return (
                      <TableRow
                        key={trade.id}
                        tabIndex={0}
                        role="button"
                        onClick={() => onSelectTrade(trade)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            onSelectTrade(trade);
                          }
                        }}
                        className="font-mono cursor-pointer focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        <TableCell className="py-1 pr-2 text-muted-foreground">{trade.id}</TableCell>
                        <TableCell className="py-1 pr-2 text-xs text-muted-foreground whitespace-nowrap">
                          {formatSignalTimestamp(trade.entryTimestamp)}
                        </TableCell>
                        <TableCell className="py-1 pr-2 font-sans truncate max-w-[9rem]" title={isVi ? trade.setupNameVi : trade.setupNameEn}>
                          {isVi ? trade.setupNameVi : trade.setupNameEn}
                        </TableCell>
                        <TableCell className="py-1 pr-2">
                          <Badge variant={trade.direction === "buy" ? "success" : "destructive"} size="sm">
                            {trade.direction.toUpperCase()}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-1 pr-2">
                          <Badge variant={exitBadge.variant} size="sm">
                            {exitBadge.label}
                          </Badge>
                        </TableCell>
                        <TableCell align="end" className={cn("py-1 pr-2 font-semibold", trade.pnlR >= 0 ? "text-bull" : "text-bear")}>
                          {formatSignedR(trade.pnlR)}
                        </TableCell>
                        <TableCell align="end" className={cn("py-1", trade.pnlUsd >= 0 ? "text-bull" : "text-bear")}>
                          {trade.pnlUsd >= 0 ? "+" : ""}{trade.pnlUsd.toFixed(0)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </Card.Content>
        </Card>
      </div>
    </div>
  );
}

function priceDecimalsFor(symbol: string): number {
  const s = symbol.toUpperCase();
  if (s.includes("JPY")) return 3;
  if (s.includes("XAU") || s.includes("BTC") || s.includes("ETH")) return 2;
  return 5;
}

function MiniPill({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <Button
      variant="ghost"
      size="xs"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "h-6 px-2 text-xs font-mono rounded-md border transition-colors",
        active
          ? "border-primary/40 bg-primary/15 text-primary font-semibold"
          : "border-transparent text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </Button>
  );
}

function MetricCell({
  label,
  value,
  detail,
  className,
}: {
  label: string;
  value: ReactNode;
  detail: string;
  className?: string;
}) {
  return (
    <Kpi className={cn("gap-0.5 min-w-0 lg:px-3 lg:first:ps-0 lg:last:pe-0", className)}>
      <Kpi.Header>
        <Kpi.Title className="text-xs uppercase tracking-wider whitespace-normal leading-tight">{label}</Kpi.Title>
      </Kpi.Header>
      <Kpi.Content>
        <Kpi.Value className="font-sans text-base leading-tight">{value}</Kpi.Value>
      </Kpi.Content>
      <Kpi.Footer className="block text-xs leading-snug whitespace-normal break-words lg:truncate" title={detail}>
        {detail}
      </Kpi.Footer>
    </Kpi>
  );
}

function TradeDetailRow({ label, value }: { label: string; value: string }) {
  return (
    <Frame.Row className="px-3 py-2">
      <Frame.Content>
        <Frame.Title className="text-xs text-muted-foreground">{label}</Frame.Title>
      </Frame.Content>
      <Frame.Actions className="font-mono text-xs font-medium">{value}</Frame.Actions>
    </Frame.Row>
  );
}
