"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { BanIcon, CheckCircle2Icon, DatabaseIcon, HistoryIcon, LockIcon, RadarIcon } from "lucide-react";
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
  formatSignalTimestamp,
  formatSignedR,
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
          onSelectSignal={setSelectedLiveSignal}
        />
      ) : (
        <BacktestAuditSection
          report={report}
          isVi={isVi}
          onSelectTrade={setSelectedTrade}
        />
      )}

      {/* Live tracked signal detail drawer */}
      <Sheet
        side="right"
        open={selectedLiveSignal !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedLiveSignal(null);
        }}
      >
        <Sheet.Content className="sm:w-[min(34rem,calc(100vw-2*var(--sheet-gap)))]">
          {selectedLiveSignal ? (
            <>
              <Sheet.Header
                title={`${selectedLiveSignal.symbol} · ${isVi ? selectedLiveSignal.setupNameVi : selectedLiveSignal.setupNameEn}`}
                description={`${selectedLiveSignal.stance.toUpperCase()} · ${selectedLiveSignal.htfTimeframe.toUpperCase()} → ${selectedLiveSignal.timeframe.toUpperCase()} · ${selectedLiveSignal.executionModel}`}
              />
              <Sheet.Body className="space-y-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant={signalStatusBadgeVariant(selectedLiveSignal.status)} size="sm" className="font-mono">
                    {isVi ? selectedLiveSignal.statusLabelVi : selectedLiveSignal.statusLabelEn}
                  </Badge>
                  <Badge variant="outline" size="sm" className="font-mono">
                    {selectedLiveSignal.scoreGrade} ({selectedLiveSignal.scoreTotal}/9)
                  </Badge>
                </div>

                <p className="text-xs text-muted-foreground leading-relaxed">
                  {isVi ? selectedLiveSignal.validitySummaryVi : selectedLiveSignal.validitySummaryEn}
                </p>

                <AuditTradeChart
                  symbol={selectedLiveSignal.symbol}
                  timeframe={selectedLiveSignal.timeframe}
                  decimals={priceDecimalsFor(selectedLiveSignal.symbol)}
                  isVi={isVi}
                  anchorStartMs={selectedLiveSignal.confirmedBarTime}
                  anchorEndMs={selectedLiveSignal.hitTime ? Date.parse(selectedLiveSignal.hitTime) : null}
                  isTerminal={selectedLiveSignal.isTerminal}
                  reportSymbol={report.symbol}
                  reportTimeframe={report.timeframe}
                  initialCandles={report.recentCandles}
                  trackedSignal={selectedLiveSignal}
                />

                <Frame variant="plain">
                  <Frame.Panel className="rounded-xl">
                    <TradeDetailRow label="Entry" value={formatPlaybookPrice(selectedLiveSignal.entryPrice, priceDecimalsFor(selectedLiveSignal.symbol))} />
                    <TradeDetailRow label={isVi ? "Stop Loss gốc" : "Original SL"} value={formatPlaybookPrice(selectedLiveSignal.stopLoss, priceDecimalsFor(selectedLiveSignal.symbol))} />
                    <TradeDetailRow label={isVi ? "SL đang hiệu lực" : "Active SL"} value={formatPlaybookPrice(selectedLiveSignal.activeStopLoss, priceDecimalsFor(selectedLiveSignal.symbol))} />
                    <TradeDetailRow label="TP1 (50% + BE)" value={formatPlaybookPrice(selectedLiveSignal.takeProfit1, priceDecimalsFor(selectedLiveSignal.symbol))} />
                    <TradeDetailRow label="TP2 (50%)" value={formatPlaybookPrice(selectedLiveSignal.takeProfit2, priceDecimalsFor(selectedLiveSignal.symbol))} />
                    <TradeDetailRow label={isVi ? "Kết quả (R)" : "Result (R)"} value={formatSignedR(selectedLiveSignal.floatingRr)} />
                    <TradeDetailRow
                      label="MFE / MAE (pips)"
                      value={`+${(selectedLiveSignal.maxFavorablePips ?? 0).toFixed(1)} / -${(selectedLiveSignal.maxAdversePips ?? 0).toFixed(1)}`}
                    />
                  </Frame.Panel>
                </Frame>

                <Frame variant="plain">
                  <Frame.Header className="px-0 pb-1 pt-0">
                    <Frame.Title className="text-[13px]">{isVi ? "Dòng thời gian kèo" : "Lifecycle timeline"}</Frame.Title>
                  </Frame.Header>
                  <Frame.Panel className="rounded-xl">
                    <TradeDetailRow label={isVi ? "Nến xác nhận" : "Confirmed bar"} value={formatSignalTimestamp(selectedLiveSignal.confirmedBarTime)} />
                    <TradeDetailRow label={isVi ? "Khớp Entry" : "Entry filled"} value={formatSignalTimestamp(selectedLiveSignal.entryFilledAt)} />
                    <TradeDetailRow label={isVi ? "Chạm TP1 (dời BE)" : "TP1 hit (BE)"} value={formatSignalTimestamp(selectedLiveSignal.tp1HitAt)} />
                    <TradeDetailRow label={isVi ? "Đóng / Vô hiệu" : "Closed / Void"} value={formatSignalTimestamp(selectedLiveSignal.hitTime)} />
                  </Frame.Panel>
                </Frame>

                {selectedLiveSignal.status === "PENDING" ? (
                  <Button
                    variant="destructive"
                    size="sm"
                    disabled={cancellingId === selectedLiveSignal.id}
                    onClick={() => void handleCancelPending(selectedLiveSignal.id)}
                    className="w-full gap-1.5"
                  >
                    <BanIcon className="size-3.5" aria-hidden="true" />
                    {isVi ? "Hủy lệnh chờ này" : "Cancel pending order"}
                  </Button>
                ) : (
                  <div className="flex items-center gap-1.5 rounded-lg border border-border/60 bg-muted/30 px-2.5 py-2 text-[13px] text-muted-foreground">
                    <LockIcon className="size-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {isVi
                        ? "Trạng thái đã khớp / TP / SL được khóa tự động để đảm bảo thống kê trung thực."
                        : "Filled / TP / SL outcomes are locked automatically for honest statistics."}
                    </span>
                  </div>
                )}
              </Sheet.Body>
              <Sheet.Footer>
                <Sheet.Close render={<Button variant="outline" className="w-full" />}>
                  {isVi ? "Đóng" : "Close"}
                </Sheet.Close>
              </Sheet.Footer>
            </>
          ) : null}
        </Sheet.Content>
      </Sheet>

      {/* Backtest trade detail drawer */}
      <Sheet side="right" open={selectedTrade !== null} onOpenChange={(open) => { if (!open) setSelectedTrade(null); }}>
        <Sheet.Content className="sm:w-[min(34rem,calc(100vw-2*var(--sheet-gap)))]">
          {selectedTrade ? (
            <>
              <Sheet.Header
                title={`#${selectedTrade.id} · ${isVi ? selectedTrade.setupNameVi : selectedTrade.setupNameEn}`}
                description={`${selectedTrade.direction.toUpperCase()} · ${formatBacktestExitBadge(selectedTrade.exitReason, isVi).label}`}
              />
              <Sheet.Body className="space-y-3">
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
                />
                <Frame variant="plain">
                  <Frame.Panel className="rounded-xl">
                    <TradeDetailRow label={isVi ? "Thời điểm vào lệnh" : "Entry time"} value={formatSignalTimestamp(selectedTrade.entryTimestamp)} />
                    <TradeDetailRow label={isVi ? "Thời điểm đóng lệnh" : "Exit time"} value={formatSignalTimestamp(selectedTrade.exitTimestamp)} />
                    <TradeDetailRow label="Entry" value={formatPlaybookPrice(selectedTrade.entryPrice, report.decimals)} />
                    <TradeDetailRow label="Stop Loss" value={formatPlaybookPrice(selectedTrade.stopLoss, report.decimals)} />
                    <TradeDetailRow label="Take Profit 1 (50% + BE)" value={formatPlaybookPrice(selectedTrade.takeProfit1, report.decimals)} />
                    <TradeDetailRow label="Take Profit 2 (50%)" value={formatPlaybookPrice(selectedTrade.takeProfit2, report.decimals)} />
                    <TradeDetailRow label={isVi ? "Giá thoát" : "Exit price"} value={formatPlaybookPrice(selectedTrade.exitPrice, report.decimals)} />
                    <TradeDetailRow label={isVi ? "Khối lượng" : "Volume"} value={`${selectedTrade.lotSize} lot`} />
                    <TradeDetailRow
                      label={isVi ? "Kết quả" : "Result"}
                      value={`${formatSignedR(selectedTrade.pnlR)} (${selectedTrade.pnlUsd >= 0 ? "+" : ""}${selectedTrade.pnlUsd.toFixed(2)} USD)`}
                    />
                    <TradeDetailRow label="MAE / MFE" value={`${formatPlaybookPrice(selectedTrade.maePoints, report.decimals)} / ${formatPlaybookPrice(selectedTrade.mfePoints, report.decimals)}`} />
                    <TradeDetailRow label={isVi ? "Số nến giữ" : "Bars held"} value={String(selectedTrade.barsHeld)} />
                  </Frame.Panel>
                </Frame>
              </Sheet.Body>
              <Sheet.Footer>
                <Sheet.Close render={<Button variant="outline" className="w-full" />}>
                  {isVi ? "Đóng" : "Close"}
                </Sheet.Close>
              </Sheet.Footer>
            </>
          ) : null}
        </Sheet.Content>
      </Sheet>
    </div>
  );
}

function LiveTrackerSection({
  stats,
  signals,
  loading,
  isVi,
  onSelectSignal,
}: {
  stats: SignalStatsSummary | null;
  signals: TrackedSignalView[];
  loading: boolean;
  decimals: number;
  isVi: boolean;
  onSelectSignal: (sig: TrackedSignalView) => void;
}) {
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
            {s.symbolBreakdown.map((sym) => (
              <div
                key={sym.symbol}
                className="min-w-0 rounded-lg border border-border bg-card px-2.5 py-1.5 font-mono tabular-nums"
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
              </div>
            ))}
          </div>
        ) : null}
      </div>


      <div className="grid grid-cols-1 gap-2 min-w-0 lg:flex-1 lg:min-h-0 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.45fr)]">
        <Card size="sm" as="section" className="min-w-0 overflow-hidden lg:h-full lg:min-h-0 flex flex-col rounded-2xl shadow-none">
          <Card.Header className="py-1.5 px-3 shrink-0">
            <Card.Title as="h2" className="text-xs font-semibold">
              {isVi ? "Thống kê theo chiến lược (Live)" : "Live performance by setup"}
            </Card.Title>
            <Card.Action className="font-mono text-xs text-muted-foreground">
              {total} {isVi ? "kèo" : "signals"}
            </Card.Action>
          </Card.Header>
          <Card.Content className="min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-y-auto scrollbar-thin px-3 pb-2 space-y-3">
            <Table density="compact" striped className="min-w-[26rem] text-[13px]">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="h-6 py-1 pr-2 font-medium">{isVi ? "Chiến lược" : "Setup"}</TableHead>
                  <TableHead align="end" className="h-6 py-1 pr-2 font-medium">{isVi ? "Đóng" : "Cls"}</TableHead>
                  <TableHead align="end" className="h-6 py-1 pr-2 font-medium">WR</TableHead>
                  <TableHead align="end" className="h-6 py-1 pr-2 font-medium">TP1%</TableHead>
                  <TableHead align="end" className="h-6 py-1 pr-2 font-medium">SL%</TableHead>
                  <TableHead align="end" className="h-6 py-1 font-medium">E(R)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[...SETUPS]
                  .sort((a, b) => (s?.setupBreakdown.find((i) => i.setup === b)?.closedCount ?? 0) - (s?.setupBreakdown.find((i) => i.setup === a)?.closedCount ?? 0))
                  .map((setup) => {
                  const row = s?.setupBreakdown.find((item) => item.setup === setup);
                  const meta = SETUP_METADATA[setup];
                  const exp = row?.expectancyR ?? 0;
                  const empty = (row?.closedCount ?? 0) === 0;
                  const dash = <span className="text-muted-foreground">—</span>;
                  return (
                    <TableRow key={setup}>
                      <TableCell className={cn("py-1.5 pr-2 truncate max-w-[11rem]", empty && "text-muted-foreground")} title={isVi ? meta.vi : meta.en}>
                        {isVi ? meta.vi : meta.en}
                      </TableCell>
                      <TableCell align="end" className="py-1.5 pr-2 font-mono tabular-nums">{row?.closedCount ?? 0}</TableCell>
                      <TableCell align="end" className="py-1.5 pr-2 font-mono tabular-nums">{empty ? dash : `${(row?.winRatePct ?? 0).toFixed(0)}%`}</TableCell>
                      <TableCell align="end" className="py-1.5 pr-2 font-mono tabular-nums text-bull">{empty ? dash : `${(row?.tp1HitRatePct ?? 0).toFixed(0)}%`}</TableCell>
                      <TableCell align="end" className="py-1.5 pr-2 font-mono tabular-nums text-bear">{empty ? dash : `${(row?.slHitRatePct ?? 0).toFixed(0)}%`}</TableCell>
                      <TableCell align="end" className={cn("py-1.5 font-mono tabular-nums", exp > 0 ? "text-bull" : exp < 0 ? "text-bear" : "text-foreground")}>
                        {empty ? dash : exp.toFixed(2)}
                      </TableCell>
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
              {isVi ? "Sổ lệnh Kèo Hạng A (SQLite)" : "Grade A Tracked Signals Ledger"}
            </Card.Title>
            <Card.Description className="text-xs">
              {isVi
                ? "Bấm vào từng dòng để xem mốc khớp Entry / TP1 / BE / SL và lý do hủy."
                : "Click a row to inspect fill, TP1/BE/SL timestamps, and invalidation reason."}
            </Card.Description>
          </Card.Header>
          <Card.Content className="min-w-0 lg:flex-1 lg:min-h-0 px-3 pb-2 flex flex-col">
            {loading && signals.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4">
                {isVi ? "Đang tải sổ kèo từ SQLite..." : "Loading tracked signals from SQLite..."}
              </p>
            ) : signals.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 leading-relaxed">
                {isVi
                  ? "Chưa có kèo Hạng A nào khớp bộ lọc trong SQLite. Bấm 'Quét 5 cặp Live' ở góc trên để đồng bộ các kèo mới nhất."
                  : "No Grade A tracked signals match this filter yet. Click 'Scan 5 Live Pairs' above to sync live setups."}
              </p>
            ) : (
              <Table
                density="compact"
                striped
                framed
                maxHeight="100%"
                containerClassName="flex-1 min-h-0"
                className="min-w-[38rem] text-[13px]"
              >
                <TableHeader className="in-data-[sticky]:bg-card">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="h-6 py-1 pr-2 font-medium">{isVi ? "Cặp / TF" : "Pair / TF"}</TableHead>
                    <TableHead className="h-6 py-1 pr-2 font-medium">{isVi ? "Chiến lược" : "Setup"}</TableHead>
                    <TableHead className="h-6 py-1 pr-2 font-medium">{isVi ? "Hướng" : "Side"}</TableHead>
                    <TableHead className="h-6 py-1 pr-2 font-medium">{isVi ? "Trạng thái" : "Status"}</TableHead>
                    <TableHead align="end" className="h-6 py-1 pr-2 font-medium">Entry</TableHead>
                    <TableHead align="end" className="h-6 py-1 pr-2 font-medium">R</TableHead>
                    <TableHead align="end" className="h-6 py-1 font-medium">{isVi ? "Thời gian" : "Time"}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {signals.map((sig) => {
                    const dec = priceDecimalsFor(sig.symbol);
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
                        className="font-mono cursor-pointer focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        <TableCell className="py-1 pr-2 whitespace-nowrap">
                          <span className="font-semibold text-foreground">{sig.symbol}</span>
                          <span className="text-xs text-muted-foreground ms-1">{sig.timeframe.toUpperCase()}</span>
                        </TableCell>
                        <TableCell className="py-1 pr-2 font-sans truncate max-w-[10rem]" title={isVi ? sig.setupNameVi : sig.setupNameEn}>
                          {isVi ? sig.setupNameVi : sig.setupNameEn}
                        </TableCell>
                        <TableCell className="py-1 pr-2">
                          <Badge variant={sig.stance === "buy" ? "success" : "destructive"} size="sm">
                            {sig.stance.toUpperCase()}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-1 pr-2">
                          <Badge
                            variant={signalStatusBadgeVariant(sig.status)}
                            size="sm"
                            dot={sig.status === "ACTIVE" || sig.status === "TP1_HIT" ? "pulse" : false}
                          >
                            {signalStatusShortLabel(sig.status, isVi)}
                          </Badge>
                        </TableCell>
                        <TableCell align="end" className="py-1 pr-2">
                          {formatPlaybookPrice(sig.entryPrice, dec)}
                        </TableCell>
                        <TableCell
                          align="end"
                          className={cn(
                            "py-1 pr-2 font-semibold",
                            sig.floatingRr > 0 ? "text-bull" : sig.floatingRr < 0 ? "text-bear" : "text-muted-foreground",
                          )}
                        >
                          {sig.isFilled ? formatSignedR(sig.floatingRr) : "—"}
                        </TableCell>
                        <TableCell align="end" className="py-1 text-xs text-muted-foreground whitespace-nowrap">
                          {sig.entryFilledAt
                            ? `${isVi ? "Vào" : "In"} ${formatSignalTimestamp(sig.entryFilledAt)}`
                            : `${isVi ? "Chờ" : "Sig"} ${formatSignalTimestamp(sig.confirmedBarTime)}`}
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
