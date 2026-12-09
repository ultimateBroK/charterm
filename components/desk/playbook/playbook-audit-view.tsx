"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ActivityIcon,
  AlertTriangleIcon,
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  BanIcon,
  BarChart3Icon,
  CameraIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  ChevronRightIcon,
  DatabaseIcon,
  HistoryIcon,
  LayoutGridIcon,
  ListOrderedIcon,
  LockIcon,
  RadarIcon,
  RefreshCwIcon,
  SearchIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  Volume2Icon,
  VolumeXIcon,
  XIcon,
} from "lucide-react";
import type { PlaybookTelemetryReport } from "@/lib/playbook";
import type { BacktestTrade } from "@/lib/signals/price-action-backtester";
import {
  SETUP_METADATA,
  type ExecutionModel,
  type PriceActionSetupType,
} from "@/lib/signals/price-action-engine";
import {
  computeAuditAnalytics,
  computeWilsonInterval,
} from "@/lib/signals/backtest-analytics";
import {
  computeSignalStats,
  type SignalStatsSummary,
  type TrackedSignalView,
} from "@/lib/signals/signal-lifecycle";
import { AreaChart, type AreaChartDatum } from "@/components/panelui/area-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Card } from "@/components/panelui/card";
import { Frame } from "@/components/panelui/frame";
import { FunnelChart, type FunnelDatum } from "@/components/panelui/funnel-chart";
import { CollapsibleContent } from "@/components/panelui/collapsible-motion";
import { Kpi } from "@/components/panelui/kpi";
import { MirrorAreaChart, type MirrorAreaChartDatum } from "@/components/panelui/mirror-area-chart";
import { Progress, type ProgressSegment } from "@/components/panelui/progress";
import { RadioGroup } from "@/components/panelui/radio-group";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Sheet } from "@/components/panelui/sheet";
import { Tabs } from "@/components/panelui/tabs";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/panelui/popover";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/panelui/table";
import { cn } from "@/lib/utils";
import {
  AuditLiveHeroTelemetry,
  BacktestTradeMobileCard,
  ForensicSignalRail,
  LiveSignalMobileCard,
} from "./audit-live-deck";
import {
  accuracyVerdictMeta,
  AuditAccuracySubpage,
  AuditAttributionSubpage,
  LedgerPaginationBar,
  OrderFateStrip,
  OverviewStreakMatrixCard,
  sqnGradeLabel,
  useAutoPageSize,
  useElementHeight,
} from "./audit-analytics-panels";
import { AuditTradeChart } from "./audit-trade-chart";
import { PlaybookSymbolPicker } from "./playbook-symbol-picker";
import { formatDateTimeRange, formatFullDateTimeParts } from "@/lib/time/display";
import { formatPlaybookPrice } from "./format";
import {
  formatBacktestExitBadge,
  formatSignalClock,
  formatSignalDuration,
  formatSignalTimestamp,
  formatSignalTimestampDetailed,
  formatSignedR,
  formatVoidReasonShort,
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
type BacktestSubPage = "overview" | "attribution" | "accuracy" | "trades";
type LiveSubPage = "ledger" | "analytics";
type BacktestExitFilter = "all" | "tp2" | "be" | "sl";

export interface PlaybookAuditModelOption {
  id: ExecutionModel;
  vi: string;
  en: string;
}

export interface PlaybookAuditViewProps {
  report: PlaybookTelemetryReport;
  isVi: boolean;
  symbol?: string;
  selectedSymbols?: string[];
  onSelectSymbol?: (nextSymbol: string) => void;
  onToggleSymbol?: (targetSymbol: string) => void;
  onResetSymbols?: () => void;
  timeframeLabel?: string;
  executionModel?: ExecutionModel;
  models?: PlaybookAuditModelOption[];
  onSelectModel?: (model: ExecutionModel) => void;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  reloading?: boolean;
  onReload?: () => void;
  mode?: AuditSourceMode;
  onOpenLive?: () => void;
  onOpenBacktest?: () => void;
  onLiveSignalsMutated?: (patch: {
    trackedSignal?: TrackedSignalView | null;
    liveStats?: SignalStatsSummary;
  }) => void;
}

export function PlaybookAuditView({
  report,
  isVi,
  symbol,
  selectedSymbols,
  onSelectSymbol,
  onToggleSymbol,
  onResetSymbols,
  timeframeLabel = "H4 → M5",
  executionModel,
  models,
  onSelectModel,
  soundEnabled,
  onToggleSound,
  reloading = false,
  onReload,
  mode = "backtest",
  onOpenLive,
  onLiveSignalsMutated,
}: PlaybookAuditViewProps) {
  const sourceMode: AuditSourceMode = mode;
  const [backtestSubPage, setBacktestSubPage] = useState<BacktestSubPage>("overview");
  const [liveSubPage, setLiveSubPage] = useState<LiveSubPage>("ledger");

  // Live SQLite tracker state — pair scope derives exclusively from `selectedSymbols`
  const [setupFilter, setSetupFilter] = useState<"all" | Exclude<PriceActionSetupType, "none">>("all");
  const [modelFilter, setModelFilter] = useState<"all" | ExecutionModel>("all");
  const [sourceFilter, setSourceFilter] = useState<"live" | "shadow" | "all">("live");
  const [selectedSymbolCard, setSelectedSymbolCard] = useState<string | null>(null);
  const [liveFiltersOpen, setLiveFiltersOpen] = useState(false);
  const [liveModelOpen, setLiveModelOpen] = useState(false);
  const [liveSignals, setLiveSignals] = useState<TrackedSignalView[]>([]);
  const [liveStats, setLiveStats] = useState<SignalStatsSummary | null>(report.liveStats ?? null);
  const [loadingLive, setLoadingLive] = useState(false);
  const [scanningAll, setScanningAll] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [selectedLiveSignal, setSelectedLiveSignal] = useState<TrackedSignalView | null>(null);

  // Backtest detail drawer state
  const [selectedTrade, setSelectedTrade] = useState<BacktestTrade | null>(null);
  const [expandedScoreId, setExpandedScoreId] = useState<string | null>(null);

  const scanSymbols = useMemo(() => {
    const raw = selectedSymbols && selectedSymbols.length > 0 ? selectedSymbols : [report.symbol];
    return Array.from(new Set(raw.map((s) => s.trim().toUpperCase()).filter(Boolean)));
  }, [report.symbol, selectedSymbols]);
  const scanSymbolsKey = scanSymbols.join(",");

  useEffect(() => {
    if (selectedSymbolCard && !scanSymbols.includes(selectedSymbolCard)) {
      setSelectedSymbolCard(null);
    }
  }, [scanSymbols, selectedSymbolCard]);

  const activeLiveFilterCount =
    (sourceFilter !== "live" ? 1 : 0) + (setupFilter !== "all" ? 1 : 0) + (modelFilter !== "all" ? 1 : 0);

  const fetchLiveSignals = useCallback(async () => {
    setLoadingLive(true);
    try {
      const params = new URLSearchParams({
        symbols: scanSymbolsKey,
        timeframe: "all",
        setup: setupFilter,
        executionModel: modelFilter,
        statusGroup: "all",
        source: sourceFilter,
        limit: "200",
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
  }, [modelFilter, scanSymbolsKey, setupFilter, sourceFilter]);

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
          symbols: scanSymbols,
          timeframe: report.timeframe,
          htf: report.htfTimeframe,
          executionModel: executionModel ?? report.executionModel,
          accountBalance: report.accountBalance,
          riskPercent: report.riskPercent,
          symbolsFilter: scanSymbols,
          timeframeFilter: "all",
          setupFilter,
          modelFilter,
          sourceFilter,
        }),
      });
      const json = await res.json();
      if (res.ok && json?.success && json.data) {
        setLiveSignals(json.data.signals as TrackedSignalView[]);
        setLiveStats(json.data.stats as SignalStatsSummary);
        onLiveSignalsMutated?.({ liveStats: json.data.stats as SignalStatsSummary });
      }
    } finally {
      setScanningAll(false);
    }
  }, [
    executionModel,
    modelFilter,
    onLiveSignalsMutated,
    report.accountBalance,
    report.executionModel,
    report.htfTimeframe,
    report.riskPercent,
    report.timeframe,
    scanSymbols,
    setupFilter,
    sourceFilter,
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
            symbolsFilter: scanSymbols,
            timeframeFilter: "all",
            setupFilter,
            modelFilter,
            sourceFilter,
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
    [
      fetchLiveSignals,
      modelFilter,
      onLiveSignalsMutated,
      report.trackedSignal?.id,
      scanSymbols,
      setupFilter,
      sourceFilter,
    ],
  );

  // Keyboard shortcuts 1–4 switch sub-pages instantly when not typing in an input
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (sourceMode === "backtest") {
        if (event.key === "1") setBacktestSubPage("overview");
        else if (event.key === "2") setBacktestSubPage("attribution");
        else if (event.key === "3") setBacktestSubPage("accuracy");
        else if (event.key === "4") setBacktestSubPage("trades");
      } else {
        if (event.key === "1") setLiveSubPage("ledger");
        else if (event.key === "2") setLiveSubPage("analytics");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sourceMode]);

  const activeExecModel = executionModel ?? report.executionModel;
  const activeModelMeta = models?.find((m) => m.id === activeExecModel);

  return (
    <div className="@container/audit flex flex-col gap-2 min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-hidden">
      {/* Unified Forensic Telemetry Command Bar */}
      <div
        data-testid="audit-command-bar"
        className="shrink-0 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/80 bg-card/95 px-2.5 py-1.5 min-w-0"
      >
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {sourceMode === "backtest" ? (
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-primary/35 bg-primary/10 px-2.5 h-7 text-[12.5px] font-semibold text-primary shrink-0">
              <HistoryIcon className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{isVi ? "Backtest 100 Lệnh" : "100-Trade Backtest"}</span>
              <Badge variant="secondary" size="sm" className="font-mono px-1 py-0 text-[11px] shrink-0">
                {report.stage8Audit.totalTrades}
              </Badge>
            </div>
          ) : (
            <>
              {onSelectSymbol ? (
                <PlaybookSymbolPicker
                  symbol={symbol ?? report.symbol}
                  isVi={isVi}
                  onSelect={onSelectSymbol}
                  selectedSymbols={scanSymbols}
                  onToggleSymbol={onToggleSymbol}
                  onResetSymbols={onResetSymbols}
                  className="h-7 @[1100px]/audit:h-7"
                />
              ) : null}

              {onSelectModel && models && models.length > 0 ? (
                <Popover open={liveModelOpen} onOpenChange={setLiveModelOpen}>
                <PopoverTrigger
                  render={
                    <Button
                      variant="outline"
                      size="xs"
                      className="h-7 gap-1.5 px-2 rounded-lg font-mono text-[10.5px] border-border bg-card hover:not-disabled:border-primary/50 touch-manipulation shrink-0"
                      aria-label={isVi ? "Cấu hình mô hình vào lệnh" : "Configure entry model"}
                    >
                      <SlidersHorizontalIcon className="size-3 text-primary shrink-0" aria-hidden="true" />
                      <span className="font-semibold text-foreground shrink-0">{timeframeLabel}</span>
                      <span className="text-muted-foreground/50 shrink-0" aria-hidden="true">·</span>
                      <span className="truncate text-muted-foreground">
                        {activeModelMeta ? (isVi ? activeModelMeta.vi : activeModelMeta.en) : activeExecModel}
                      </span>
                      <ChevronDownIcon className="size-3 text-muted-foreground shrink-0" aria-hidden="true" />
                    </Button>
                  }
                />
                  <PopoverContent align="start" className="w-[min(21rem,calc(100dvw-1rem))] p-3 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between border-b border-border/60 pb-2">
                      <span className="font-semibold text-foreground">
                        {isVi ? "Mô hình quét Live" : "Live Scan Model"}
                      </span>
                      <span className="font-mono text-[10px] text-muted-foreground">{timeframeLabel}</span>
                    </div>
                    <RadioGroup
                      value={activeExecModel}
                      onValueChange={(next) => {
                        onSelectModel(String(next) as ExecutionModel);
                        setLiveModelOpen(false);
                      }}
                      aria-label={isVi ? "Mô hình vào lệnh" : "Entry model"}
                      className="gap-1.5"
                    >
                      {models.map((model) => (
                        <RadioGroup.Card
                          key={model.id}
                          value={model.id}
                          appearance="filled"
                          color="primary"
                          className="p-2 rounded-lg items-center"
                        >
                          <RadioGroup.CardBody>
                            <RadioGroup.CardTitle className="font-mono text-xs font-medium">
                              {isVi ? model.vi : model.en}
                            </RadioGroup.CardTitle>
                          </RadioGroup.CardBody>
                        </RadioGroup.Card>
                      ))}
                    </RadioGroup>
                  </PopoverContent>
                </Popover>
              ) : null}
            </>
          )}

          {/* Zero-scroll Sub-page Navigation */}
          {sourceMode === "backtest" ? (
            <Tabs
              variant="segmented"
              value={backtestSubPage}
              onValueChange={(value) => setBacktestSubPage(value as BacktestSubPage)}
              className="gap-0 max-w-full"
            >
              <Tabs.List aria-label={isVi ? "Trang con Audit Backtest" : "Backtest Audit sub-pages"}>
                <Tabs.Trigger value="overview" className="h-7 px-2 text-xs gap-1">
                  <LayoutGridIcon className="size-3" aria-hidden="true" />
                  <span>{isVi ? "Tổng quan" : "Overview"}</span>
                  <kbd className="hidden xl:inline-flex items-center justify-center rounded bg-background/70 px-1 text-[9.5px] font-mono text-muted-foreground">
                    1
                  </kbd>
                </Tabs.Trigger>
                <Tabs.Trigger value="attribution" className="h-7 px-2 text-xs gap-1">
                  <BarChart3Icon className="size-3" aria-hidden="true" />
                  <span>{isVi ? "Phân tích" : "Attribution"}</span>
                  <kbd className="hidden xl:inline-flex items-center justify-center rounded bg-background/70 px-1 text-[9.5px] font-mono text-muted-foreground">
                    2
                  </kbd>
                </Tabs.Trigger>
                <Tabs.Trigger value="accuracy" className="h-7 px-2 text-xs gap-1">
                  <ShieldCheckIcon className="size-3" aria-hidden="true" />
                  <span>{isVi ? "Độ chính xác" : "Accuracy"}</span>
                  <kbd className="hidden xl:inline-flex items-center justify-center rounded bg-background/70 px-1 text-[9.5px] font-mono text-muted-foreground">
                    3
                  </kbd>
                </Tabs.Trigger>
                <Tabs.Trigger value="trades" className="h-7 px-2 text-xs gap-1">
                  <ListOrderedIcon className="size-3" aria-hidden="true" />
                  <span>
                    {isVi
                      ? `Sổ lệnh (${report.stage8Audit.totalTrades})`
                      : `Trades (${report.stage8Audit.totalTrades})`}
                  </span>
                  <kbd className="hidden xl:inline-flex items-center justify-center rounded bg-background/70 px-1 text-[9.5px] font-mono text-muted-foreground">
                    4
                  </kbd>
                </Tabs.Trigger>
              </Tabs.List>
            </Tabs>
          ) : (
            <Tabs
              variant="segmented"
              value={liveSubPage}
              onValueChange={(value) => setLiveSubPage(value as LiveSubPage)}
              className="gap-0 max-w-full"
            >
              <Tabs.List aria-label={isVi ? "Trang con Sổ lệnh Live" : "Live Tracker sub-pages"}>
                <Tabs.Trigger value="ledger" className="h-7 px-2 text-xs gap-1">
                  <ListOrderedIcon className="size-3" aria-hidden="true" />
                  <span>{isVi ? "Sổ lệnh" : "Ledger"}</span>
                  <kbd className="hidden xl:inline-flex items-center justify-center rounded bg-background/70 px-1 text-[9.5px] font-mono text-muted-foreground">
                    1
                  </kbd>
                </Tabs.Trigger>
                <Tabs.Trigger value="analytics" className="h-7 px-2 text-xs gap-1">
                  <ActivityIcon className="size-3" aria-hidden="true" />
                  <span>{isVi ? "Phân tích Live" : "Live Analytics"}</span>
                  <kbd className="hidden xl:inline-flex items-center justify-center rounded bg-background/70 px-1 text-[9.5px] font-mono text-muted-foreground">
                    2
                  </kbd>
                </Tabs.Trigger>
              </Tabs.List>
            </Tabs>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 w-full @[820px]/audit:w-auto min-w-0">
          {sourceMode === "live" ? (
            <>
              <Popover open={liveFiltersOpen} onOpenChange={setLiveFiltersOpen}>
                <PopoverTrigger
                  render={
                    <Button
                      variant="outline"
                      size="xs"
                      className={cn(
                        "h-8 @[1100px]/audit:h-7 gap-1.5 px-2.5 text-xs font-mono rounded-lg border transition-colors touch-manipulation",
                        activeLiveFilterCount > 0
                          ? "border-primary/45 bg-primary/10 text-primary hover:not-disabled:bg-primary/15"
                          : "border-border/75 bg-background/60 text-foreground hover:not-disabled:bg-muted/40",
                      )}
                      aria-label={isVi ? "Bộ lọc dữ liệu Live" : "Live audit filters"}
                    >
                      <SlidersHorizontalIcon className="size-3 shrink-0" aria-hidden="true" />
                      <span>{isVi ? "Bộ lọc" : "Filters"}</span>
                      {activeLiveFilterCount > 0 ? (
                        <Badge variant="default" size="sm" className="h-4 px-1 text-[10px] font-mono">
                          {activeLiveFilterCount}
                        </Badge>
                      ) : null}
                      <ChevronDownIcon className="size-3 text-muted-foreground shrink-0" aria-hidden="true" />
                    </Button>
                  }
                />
                <PopoverContent align="end" className="w-[min(23rem,calc(100dvw-1rem))] p-3 space-y-3 text-xs">
                  <div className="flex items-center justify-between border-b border-border/50 pb-2">
                    <span className="font-semibold text-foreground">
                      {isVi ? "Bộ lọc Sổ lệnh Live" : "Live Ledger Filters"}
                    </span>
                    {activeLiveFilterCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSourceFilter("live");
                          setSetupFilter("all");
                          setModelFilter("all");
                        }}
                        className="font-mono text-[10.5px] text-primary hover:underline cursor-pointer"
                      >
                        {isVi ? "Đặt lại" : "Reset"}
                      </button>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-muted-foreground">
                      {isVi ? "Nguồn tín hiệu" : "Signal source"}
                    </div>
                    <div className="flex flex-wrap gap-1 rounded-lg border border-border/60 bg-muted/40 p-1">
                      <MiniPill active={sourceFilter === "live"} onClick={() => setSourceFilter("live")}>
                        Live
                      </MiniPill>
                      <MiniPill active={sourceFilter === "shadow"} onClick={() => setSourceFilter("shadow")}>
                        Shadow
                      </MiniPill>
                      <MiniPill active={sourceFilter === "all"} onClick={() => setSourceFilter("all")}>
                        {isVi ? "Gộp" : "Both"}
                      </MiniPill>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-muted-foreground">
                      {isVi ? "Chiến lược (Setup)" : "Setup"}
                    </div>
                    <div className="flex flex-wrap gap-1 rounded-lg border border-border/60 bg-muted/40 p-1">
                      <MiniPill active={setupFilter === "all"} onClick={() => setSetupFilter("all")}>
                        {isVi ? "Tất cả" : "All"}
                      </MiniPill>
                      {SETUPS.map((s) => (
                        <MiniPill key={s} active={setupFilter === s} onClick={() => setSetupFilter(s)}>
                          {isVi ? SETUP_METADATA[s].vi : SETUP_METADATA[s].en}
                        </MiniPill>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-muted-foreground">
                      {isVi ? "Lọc mô hình vào lệnh" : "Filter entry model"}
                    </div>
                    <div className="flex flex-wrap gap-1 rounded-lg border border-border/60 bg-muted/40 p-1">
                      <MiniPill active={modelFilter === "all"} onClick={() => setModelFilter("all")}>
                        {isVi ? "Tất cả" : "All"}
                      </MiniPill>
                      <MiniPill active={modelFilter === "limit_ce"} onClick={() => setModelFilter("limit_ce")}>
                        Limit CE 50%
                      </MiniPill>
                      <MiniPill active={modelFilter === "confirmation"} onClick={() => setModelFilter("confirmation")}>
                        {isVi ? "Xác nhận" : "Confirmation"}
                      </MiniPill>
                      <MiniPill active={modelFilter === "retest"} onClick={() => setModelFilter("retest")}>
                        Retest
                      </MiniPill>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>

              <Button
                variant="outline"
                size="xs"
                disabled={scanningAll}
                onClick={() => void handleScanAllPairs()}
                className="h-8 @[1100px]/audit:h-7 gap-1.5 px-2.5 text-xs font-medium border-primary/40 bg-primary/10 text-primary hover:not-disabled:bg-primary/15 touch-manipulation"
              >
                <RadarIcon className={cn("size-3.5 text-primary", scanningAll && "animate-spin")} aria-hidden="true" />
                {scanningAll
                  ? scanSymbols.length === 1
                    ? isVi
                      ? `Đang quét ${scanSymbols[0]}...`
                      : `Scanning ${scanSymbols[0]}...`
                    : isVi
                      ? `Đang quét ${scanSymbols.length} cặp...`
                      : `Scanning ${scanSymbols.length} pairs...`
                  : scanSymbols.length === 1
                    ? isVi
                      ? `Quét ${scanSymbols[0]} Live`
                      : `Scan ${scanSymbols[0]} Live`
                    : isVi
                      ? `Quét ${scanSymbols.length} cặp Live`
                      : `Scan ${scanSymbols.length} Live Pairs`}
              </Button>

              {onToggleSound || onReload ? (
                <ButtonGroup aria-label={isVi ? "Âm thanh và tải lại" : "Sound and reload"}>
                  {onToggleSound ? (
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      onClick={onToggleSound}
                      aria-label={
                        soundEnabled
                          ? isVi
                            ? "Tắt âm thanh thông báo Playbook"
                            : "Mute Playbook alert sounds"
                          : isVi
                            ? "Bật âm thanh thông báo Playbook"
                            : "Unmute Playbook alert sounds"
                      }
                      aria-pressed={Boolean(soundEnabled)}
                      title={
                        soundEnabled
                          ? isVi
                            ? "Âm thanh Playbook: Đang bật"
                            : "Playbook alerts: ON"
                          : isVi
                            ? "Âm thanh Playbook: Đang tắt"
                            : "Playbook alerts: MUTED"
                      }
                      className={cn(
                        "size-8 @[1100px]/audit:size-7 touch-manipulation",
                        soundEnabled && "text-primary",
                      )}
                    >
                      {soundEnabled ? (
                        <Volume2Icon className="size-3.5" aria-hidden="true" />
                      ) : (
                        <VolumeXIcon className="size-3.5" aria-hidden="true" />
                      )}
                    </Button>
                  ) : null}

                  <Button
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => {
                      onReload?.();
                      void fetchLiveSignals();
                    }}
                    disabled={reloading || loadingLive}
                    aria-label={isVi ? "Tải lại dữ liệu Live" : "Reload live data"}
                    title={isVi ? "Tải lại dữ liệu Live" : "Reload live data"}
                    className="size-8 @[1100px]/audit:size-7 touch-manipulation"
                  >
                    <RefreshCwIcon
                      className={cn("size-3.5", (reloading || loadingLive) && "animate-spin")}
                      aria-hidden="true"
                    />
                  </Button>
                </ButtonGroup>
              ) : null}
            </>
          ) : null}

          {sourceMode === "backtest" && onOpenLive ? (
            <Button
              variant="outline"
              size="xs"
              onClick={onOpenLive}
              className="h-8 @[1100px]/audit:h-7 gap-1.5 px-2.5 text-xs font-medium border-border/75 bg-background/60 text-foreground hover:not-disabled:bg-muted/40 touch-manipulation"
            >
              <DatabaseIcon className="size-3.5 text-primary shrink-0" aria-hidden="true" />
              <span>{isVi ? "Trang Tín hiệu Live" : "Live Signals"}</span>
              {liveStats ? (
                <Badge variant="outline" size="sm" className="font-mono px-1 py-0 text-[10.5px]">
                  {liveStats.totalSignals}
                </Badge>
              ) : null}
            </Button>
          ) : null}
        </div>
      </div>

      {sourceMode === "live" ? (
        <>
          <LiveTrackerSection
            subPage={liveSubPage}
            stats={liveStats}
            signals={liveSignals}
            scanSymbols={scanSymbols}
            loading={loadingLive}
            decimals={report.decimals}
            isVi={isVi}
            selectedSymbolCard={selectedSymbolCard}
            onSelectSymbolCard={setSelectedSymbolCard}
            cancellingId={cancellingId}
            onCancelPending={(id) => void handleCancelPending(id)}
            onSelectSignal={setSelectedLiveSignal}
            onSelectSymbolForLedger={(sym) => {
              setSelectedSymbolCard(sym);
              setLiveSubPage("ledger");
            }}
          />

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
                      <div className="flex items-center justify-between text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                        <span>{isVi ? "Dòng thời gian" : "Lifecycle"}</span>
                        {holdDur ? <span className="font-mono text-foreground/80 normal-case">{isVi ? "Giữ" : "Hold"} {holdDur}</span> : null}
                      </div>
                      <div className="grid grid-cols-4 gap-1 tabular-nums">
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
                            <div className="truncate font-mono text-[11px] font-semibold text-foreground">{step.time}</div>
                            {step.meta ? (
                              <div className="truncate font-mono text-[9.5px] text-muted-foreground">{step.meta}</div>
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
                      <div className="flex items-center justify-between gap-2 text-[10.5px]">
                        <span className="font-medium uppercase tracking-wider text-muted-foreground">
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
                                "inline-flex items-center justify-between gap-1 rounded-md border px-1.5 py-0.5 text-[10.5px] transition-colors cursor-pointer min-w-0",
                                passed
                                  ? "border-bull/30 bg-bull/10 text-bull"
                                  : zero
                                    ? "border-bear/30 bg-bear/10 text-bear"
                                    : "border-warn/30 bg-warn/10 text-warn",
                                isSelected && "ring-1 ring-primary bg-primary/15",
                              )}
                            >
                              <span className="truncate">{isVi ? item.nameVi : item.name}</span>
                              <span className="font-mono text-[10px] font-bold shrink-0 opacity-90">{item.score}/{item.maxScore}</span>
                            </button>
                          );
                        })}
                      </div>
                      <CollapsibleContent open={Boolean(expandedCriterion)}>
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
                      </CollapsibleContent>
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
        </>
      ) : (
        <>
          <BacktestAuditSection
            subPage={backtestSubPage}
            onSubPageChange={setBacktestSubPage}
            report={report}
            isVi={isVi}
            onSelectTrade={setSelectedTrade}
          />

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
                      <div className="text-[12px] font-semibold text-bull">
                        +{formatPlaybookPrice(selectedTrade.mfePoints, report.decimals)}
                        {selectedTrade.mfeR != null ? (
                          <span className="text-[10px] opacity-80 ms-1">(+{selectedTrade.mfeR.toFixed(2)}R)</span>
                        ) : null}
                      </div>
                      <div className="text-[10.5px] text-bear">
                        -{formatPlaybookPrice(selectedTrade.maePoints, report.decimals)}
                        {selectedTrade.maeR != null ? (
                          <span className="text-[10px] opacity-80 ms-1">(-{selectedTrade.maeR.toFixed(2)}R)</span>
                        ) : null}
                      </div>
                    </div>
                    <div className="rounded-xl border border-border/70 bg-card/70 px-2.5 py-1.5">
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{isVi ? "Thời gian giữ" : "Hold"}</div>
                      <div className="text-[13px] font-semibold text-foreground">{btHold || `${selectedTrade.barsHeld}b`}</div>
                      <div className="text-[10px] text-muted-foreground">
                        {formatDateTimeRange(selectedTrade.entryTimestamp, selectedTrade.exitTimestamp)}
                      </div>
                    </div>
                  </div>
                </Sheet.Body>
              </>
            );
          })() : null}
        </Sheet.Content>
      </Sheet>
        </>
      )}
    </div>
  );
}

export function PlaybookBacktestView(props: Omit<PlaybookAuditViewProps, "mode">) {
  return <PlaybookAuditView {...props} mode="backtest" />;
}

export function PlaybookLiveView(props: Omit<PlaybookAuditViewProps, "mode">) {
  return <PlaybookAuditView {...props} mode="live" />;
}

type LedgerSortKey = "time" | "symbol" | "score" | "status" | "r" | "mfe";
type LedgerQuickTab = "executed" | "open" | "wins" | "sl" | "void" | "all";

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
      return "border-l-2 border-l-bull/80";
    case "SL_HIT":
      return "border-l-2 border-l-bear/80";
    case "ACTIVE":
    case "PENDING":
      return "border-l-2 border-l-warn/80";
    default:
      return "border-l-2 border-l-border/50 opacity-75 hover:opacity-100";
  }
}

function LiveTrackerSection({
  subPage,
  stats,
  signals,
  scanSymbols,
  loading,
  isVi,
  selectedSymbolCard,
  onSelectSymbolCard,
  cancellingId,
  onCancelPending,
  onSelectSignal,
  onSelectSymbolForLedger,
}: {
  subPage: LiveSubPage;
  stats: SignalStatsSummary | null;
  signals: TrackedSignalView[];
  scanSymbols: string[];
  loading: boolean;
  decimals: number;
  isVi: boolean;
  selectedSymbolCard: string | null;
  onSelectSymbolCard: (symbol: string | null | ((prev: string | null) => string | null)) => void;
  cancellingId: string | null;
  onCancelPending: (signalId: string) => void;
  onSelectSignal: (sig: TrackedSignalView) => void;
  onSelectSymbolForLedger: (symbol: string) => void;
}) {
  const [quickTab, setQuickTab] = useState<LedgerQuickTab>("executed");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortKey, setSortKey] = useState<LedgerSortKey>("time");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const liveTableWrapRef = useRef<HTMLDivElement>(null);
  const pageSize = useAutoPageSize(liveTableWrapRef, 46, 30, 10, 4, signals.length > 0);

  const scopedSignals = useMemo(() => {
    if (!selectedSymbolCard) return signals;
    return signals.filter((sig) => sig.symbol.toUpperCase() === selectedSymbolCard.toUpperCase());
  }, [selectedSymbolCard, signals]);

  const effectiveStats = useMemo(
    () => (selectedSymbolCard ? computeSignalStats(scopedSignals) : stats),
    [scopedSignals, selectedSymbolCard, stats],
  );

  const s = effectiveStats;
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

  const symbolCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const sym of scanSymbols) counts.set(sym, 0);
    for (const sig of signals) {
      const sym = sig.symbol.toUpperCase();
      counts.set(sym, (counts.get(sym) ?? 0) + 1);
    }
    return counts;
  }, [scanSymbols, signals]);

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
    return {
      executed: open + wins + sl,
      open,
      wins,
      sl,
      void: voidCount,
      all: scopedSignals.length,
    };
  }, [scopedSignals]);

  const visibleSignals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = scopedSignals.filter((sig) => {
      if (quickTab === "executed" && isVoidSignalStatus(sig.status)) return false;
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
          formatVoidReasonShort(sig, isVi),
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
  }, [isVi, quickTab, scopedSignals, searchQuery, sortDir, sortKey]);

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

  const totalPages = Math.max(1, Math.ceil(visibleSignals.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedSignals = useMemo(
    () => visibleSignals.slice((safePage - 1) * pageSize, safePage * pageSize),
    [pageSize, safePage, visibleSignals],
  );
  const groupSignalsByDate = sortKey === "time";
  const signalDateCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const sig of pagedSignals) {
      const fmt = formatSignalTimestampDetailed(sig.entryFilledAt ?? sig.confirmedBarTime, {
        timeframe: sig.timeframe,
        markBarReplay: sig.entryFilledAt != null,
      });
      counts.set(fmt.date, (counts.get(fmt.date) ?? 0) + 1);
    }
    return counts;
  }, [pagedSignals]);

  const startItem = visibleSignals.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endItem = Math.min(visibleSignals.length, safePage * pageSize);

  useEffect(() => {
    setPage(1);
  }, [quickTab, searchQuery, selectedSymbolCard, sortDir, sortKey]);

  return (
    <div className="flex flex-col gap-2 min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-hidden">
      <AuditLiveHeroTelemetry stats={s} isVi={isVi} />

      {subPage === "analytics" ? (
        <div
          data-testid="live-subpage-analytics"
          className="grid grid-cols-1 gap-2 min-w-0 lg:flex-1 lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:overflow-hidden"
        >
          {/* Left: Outcome Distribution + Wilson CI + 5-Symbol Performance Cards */}
          <div className="flex flex-col gap-2 min-w-0 lg:h-full lg:min-h-0">
            <Card size="sm" as="section" className="shrink-0 rounded-2xl shadow-none">
              <Card.Header className="py-2 px-3 border-b border-border/50">
                <Card.Title as="h2" className="text-xs font-semibold">
                  {isVi ? "Phân bổ kết quả & Độ tin cậy Live" : "Live Outcome Distribution & Confidence"}
                </Card.Title>
                <Card.Action className="font-mono text-xs text-muted-foreground">
                  {total} {isVi ? "tín hiệu" : "signals"}
                </Card.Action>
              </Card.Header>
              <Card.Content className="p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs tabular-nums">
                  <span className="text-bull">TP2: {s?.tp2HitCount ?? 0}</span>
                  <span className="text-primary">TP1+BE: {s?.beHitCount ?? 0}</span>
                  <span className="text-warn">{isVi ? "Đang mở" : "Open"}: {s?.openCount ?? 0}</span>
                  <span className="text-bear">SL: {s?.slHitCount ?? 0}</span>
                  <span className="text-muted-foreground">Void: {voidTotal}</span>
                </div>
                {total > 0 ? (
                  <Progress
                    value={total}
                    maxValue={total}
                    size="sm"
                    segments={outcomeSegments}
                    aria-label={isVi ? "Tỷ trọng TP2, TP1+BE, SL và hủy" : "Distribution of TP2, TP1+BE, SL, and void signals"}
                  />
                ) : null}
                {s && s.closedTradesCount > 0 ? (() => {
                  const liveCi = computeWilsonInterval(s.winTrades, s.closedTradesCount);
                  const livePayoff = s.avgLossR > 0 ? s.avgWinR / s.avgLossR : s.avgWinR > 0 ? 9.99 : 0;
                  return (
                    <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-xs tabular-nums">
                      <div className="rounded-xl border border-border/60 bg-muted/15 px-2.5 py-2">
                        <div className="text-[10px] uppercase text-muted-foreground">95% Wilson CI (WR)</div>
                        <div className="font-bold text-foreground">
                          {liveCi.lowerPct}% – {liveCi.upperPct}%
                        </div>
                        <div className="text-[10.5px] text-muted-foreground">±{liveCi.halfWidthPct}% ({s.closedTradesCount} cls)</div>
                      </div>
                      <div className="rounded-xl border border-border/60 bg-muted/15 px-2.5 py-2">
                        <div className="text-[10px] uppercase text-muted-foreground">Avg Win / Loss</div>
                        <div className="font-bold">
                          <span className="text-bull">+{s.avgWinR.toFixed(2)}R</span> /{" "}
                          <span className="text-bear">-{s.avgLossR.toFixed(2)}R</span>
                        </div>
                        <div className="text-[10.5px] text-muted-foreground">Payoff {livePayoff.toFixed(2)}:1</div>
                      </div>
                    </div>
                  );
                })() : null}
              </Card.Content>
            </Card>

            <Card size="sm" as="section" className="min-w-0 lg:flex-1 lg:min-h-0 flex flex-col rounded-2xl shadow-none overflow-hidden">
              <Card.Header className="py-2 px-3 shrink-0 border-b border-border/50">
                <Card.Title as="h2" className="text-xs font-semibold">
                  {isVi ? "Hiệu suất theo cặp tiền" : "Performance by Pair"}
                </Card.Title>
                <Card.Action className="font-mono text-[11px] text-muted-foreground">
                  {isVi ? "Bấm cặp để mở sổ lệnh" : "Click pair for ledger"}
                </Card.Action>
              </Card.Header>
              <Card.Content className="min-w-0 flex-1 min-h-0 p-3 grid grid-cols-2 sm:grid-cols-3 gap-2 content-start overflow-hidden">
                {s && s.symbolBreakdown.length > 0 ? (
                  s.symbolBreakdown.map((sym) => (
                    <button
                      type="button"
                      key={sym.symbol}
                      onClick={() => {
                        onSelectSymbolCard(sym.symbol);
                        onSelectSymbolForLedger(sym.symbol);
                      }}
                      className="min-w-0 text-left rounded-xl border border-border/70 bg-muted/15 hover:border-primary/50 hover:bg-muted/30 px-3 py-2 font-mono tabular-nums transition-colors cursor-pointer"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-bold text-foreground">{sym.symbol}</span>
                        <span
                          className={cn(
                            "text-xs font-bold",
                            sym.totalPnlR > 0 ? "text-bull" : sym.totalPnlR < 0 ? "text-bear" : "text-muted-foreground",
                          )}
                        >
                          {sym.closedCount === 0 ? "—" : formatSignedR(sym.totalPnlR)}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-muted-foreground">
                        {sym.openCount} {isVi ? "mở" : "open"} · {sym.closedCount} {isVi ? "đóng" : "cls"}
                      </div>
                      <div className="mt-0.5 text-[11px] text-foreground/85">
                        {sym.closedCount === 0 ? "—" : `WR ${sym.winRatePct.toFixed(0)}% · TP1 ${sym.tp1HitRatePct.toFixed(0)}%`}
                      </div>
                    </button>
                  ))
                ) : (
                  <p className="text-xs text-muted-foreground col-span-full">
                    {isVi ? "Chưa có dữ liệu cặp tiền trong SQLite." : "No symbol records in SQLite yet."}
                  </p>
                )}
              </Card.Content>
            </Card>
          </div>

          {/* Right: Full 6-Setup Live Performance Table (Always Visible, Zero Scroll) */}
          <Card size="sm" as="section" className="min-w-0 lg:h-full lg:min-h-0 flex flex-col rounded-2xl shadow-none overflow-hidden">
            <Card.Header className="py-2 px-3 shrink-0 border-b border-border/50">
              <Card.Title as="h2" className="text-xs font-semibold">
                {isVi ? "Hiệu suất Live theo 6 chiến lược" : "Live Performance by 6 Setups"}
              </Card.Title>
              <Card.Action className="font-mono text-xs text-muted-foreground">
                {s?.closedTradesCount ?? 0} {isVi ? "đóng" : "closed"}
              </Card.Action>
            </Card.Header>
            <Card.Content className="min-w-0 flex-1 min-h-0 p-3 overflow-hidden">
              <Table density="compact" striped className="w-full text-[12.5px]">
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="h-7 py-1 pr-2 font-medium">{isVi ? "Chiến lược" : "Setup"}</TableHead>
                    <TableHead align="end" className="h-7 py-1 px-1.5 font-medium">{isVi ? "Tổng" : "Tot"}</TableHead>
                    <TableHead align="end" className="h-7 py-1 px-1.5 font-medium">{isVi ? "Đóng" : "Cls"}</TableHead>
                    <TableHead align="end" className="h-7 py-1 px-1.5 font-medium">WR</TableHead>
                    <TableHead align="end" className="h-7 py-1 px-1.5 font-medium">TP1%</TableHead>
                    <TableHead align="end" className="h-7 py-1 px-1.5 font-medium">SL%</TableHead>
                    <TableHead align="end" className="h-7 py-1 px-1.5 font-medium">E(R)</TableHead>
                    <TableHead align="end" className="h-7 py-1 pl-1.5 font-medium">Net R</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activeSetupsSummary.map(({ setup, meta, row }) => {
                    const exp = row?.expectancyR ?? 0;
                    const netR = row?.totalPnlR ?? 0;
                    const empty = (row?.closedCount ?? 0) === 0;
                    const dash = <span className="text-muted-foreground">—</span>;
                    return (
                      <TableRow key={setup}>
                        <TableCell className={cn("py-2 pr-2 truncate max-w-[12rem]", empty && "text-muted-foreground")} title={isVi ? meta.vi : meta.en}>
                          {isVi ? meta.vi : meta.en}
                        </TableCell>
                        <TableCell align="end" className="py-2 px-1.5 font-mono tabular-nums text-muted-foreground">{row?.totalSignals ?? 0}</TableCell>
                        <TableCell align="end" className="py-2 px-1.5 font-mono tabular-nums">{row?.closedCount ?? 0}</TableCell>
                        <TableCell align="end" className="py-2 px-1.5 font-mono tabular-nums">{empty ? dash : `${(row?.winRatePct ?? 0).toFixed(0)}%`}</TableCell>
                        <TableCell align="end" className="py-2 px-1.5 font-mono tabular-nums text-bull">{empty ? dash : `${(row?.tp1HitRatePct ?? 0).toFixed(0)}%`}</TableCell>
                        <TableCell align="end" className="py-2 px-1.5 font-mono tabular-nums text-bear">{empty ? dash : `${(row?.slHitRatePct ?? 0).toFixed(0)}%`}</TableCell>
                        <TableCell align="end" className={cn("py-2 px-1.5 font-mono tabular-nums", exp > 0 ? "text-bull" : exp < 0 ? "text-bear" : "text-foreground")}>
                          {empty ? dash : formatSignedR(exp)}
                        </TableCell>
                        <TableCell align="end" className={cn("py-2 pl-1.5 font-mono font-semibold tabular-nums", netR > 0 ? "text-bull" : netR < 0 ? "text-bear" : "text-foreground")}>
                          {empty ? dash : formatSignedR(netR)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Card.Content>
          </Card>
        </div>
      ) : (
      /* Sub-page 1 (Live): Auto-Paginated Forensic Grade A Tracked Signals Ledger */
      <Card
        size="sm"
        as="section"
        data-testid="audit-live-ledger"
        className="min-w-0 overflow-hidden lg:flex-1 lg:min-h-0 flex flex-col rounded-2xl shadow-none"
      >
        <Card.Header className="py-2 px-3 shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-border/60">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
            <Card.Title as="h2" className="text-xs font-semibold">
              {isVi ? "Sổ lệnh Kèo Hạng A" : "Grade A Tracked Signals Ledger"}
            </Card.Title>
            <Badge variant="outline" size="sm" className="font-mono text-xs">
              {visibleSignals.length}/{scopedSignals.length}
            </Badge>
            {scanSymbols.length > 1 ? (
              <div className="flex items-center gap-0.5 overflow-x-auto max-w-full rounded-lg border border-border/60 bg-muted/40 p-0.5">
                <MiniPill active={selectedSymbolCard === null} onClick={() => onSelectSymbolCard(null)}>
                  {isVi ? `Mọi cặp (${scanSymbols.length})` : `All (${scanSymbols.length})`}
                </MiniPill>
                {scanSymbols.map((sym) => (
                  <MiniPill
                    key={sym}
                    active={selectedSymbolCard === sym}
                    onClick={() => onSelectSymbolCard((prev) => (prev === sym ? null : sym))}
                  >
                    {sym} {symbolCounts.get(sym) ?? 0}
                  </MiniPill>
                ))}
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
            {/* Quick status tabs with mutually exclusive executed vs void groups */}
            <div className="flex flex-wrap items-center gap-0.5 rounded-lg border border-border/60 bg-muted/40 p-0.5">
              <MiniPill active={quickTab === "executed"} onClick={() => setQuickTab("executed")}>
                {isVi ? "Kèo thực" : "Executed"} {tabCounts.executed}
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
                {isVi ? "Bỏ qua" : "Void"} {tabCounts.void}
              </MiniPill>
              <MiniPill active={quickTab === "all"} onClick={() => setQuickTab("all")}>
                {isVi ? "Tất cả" : "All"} {tabCounts.all}
              </MiniPill>
            </div>

            {/* Quick search */}
            <div className="relative flex-1 @[520px]/audit:flex-none">
              <SearchIcon className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 size-3 text-muted-foreground" aria-hidden="true" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label={isVi ? "Tìm kèo trong sổ lệnh" : "Search signals ledger"}
                placeholder={
                  scanSymbols.length > 1
                    ? isVi
                      ? "Tìm cặp, setup..."
                      : "Filter pair, setup..."
                    : isVi
                      ? "Tìm setup..."
                      : "Filter setup..."
                }
                className="h-7 w-full @[520px]/audit:w-44 rounded-md border border-border bg-background pl-6 pr-6 text-xs font-mono text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-1 focus:ring-primary/50"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label={isVi ? "Xóa tìm kiếm" : "Clear search"}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex size-4 items-center justify-center rounded text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <XIcon className="size-3" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>
        </Card.Header>

        <Card.Content className="min-w-0 lg:flex-1 lg:min-h-0 px-2.5 py-1.5 flex flex-col gap-1.5 overflow-hidden">
          <div ref={liveTableWrapRef} className="min-w-0 flex-1 min-h-0 overflow-hidden flex flex-col">
          {loading && signals.length === 0 ? (
            <p className="text-xs text-muted-foreground px-3 py-4">
              {isVi ? "Đang tải sổ kèo từ SQLite..." : "Loading tracked signals from SQLite..."}
            </p>
          ) : visibleSignals.length === 0 ? (
            <div className="px-3 py-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground leading-relaxed">
              <span>
                {signals.length === 0
                  ? isVi
                    ? "Chưa có kèo Hạng A nào cho các cặp đã chọn. Bấm nút Quét Live ở góc trên để đồng bộ."
                    : "No Grade A tracked signals for the selected pairs yet. Click Scan Live above to sync."
                  : quickTab === "executed" && tabCounts.executed === 0 && tabCounts.void > 0
                    ? isVi
                      ? "Chưa có kèo khớp hoặc đang mở trong phạm vi này."
                      : "No filled or open signals in this scope."
                    : isVi
                      ? "Không có kèo nào khớp bộ lọc hiện tại. Thử xóa tìm kiếm hoặc chuyển sang tab 'Tất cả'."
                      : "No signals match the current ledger filter. Try clearing search or switching to 'All'."}
              </span>
              {quickTab === "executed" && tabCounts.executed === 0 && tabCounts.void > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => setQuickTab("void")}
                  className="h-6 px-2 font-mono text-[11px]"
                >
                  {isVi ? `Xem ${tabCounts.void} kèo bỏ qua` : `View ${tabCounts.void} void/chased signals`}
                </Button>
              ) : null}
            </div>
          ) : (
            <>
            <div className="@[920px]/audit:hidden space-y-1.5 overflow-y-auto pr-0.5 flex-1 min-h-0">
              {pagedSignals.map((sig, idx) => {
                const primaryFmt = formatSignalTimestampDetailed(sig.entryFilledAt ?? sig.confirmedBarTime, {
                  timeframe: sig.timeframe,
                  markBarReplay: sig.entryFilledAt != null,
                });
                const prevSig = idx > 0 ? pagedSignals[idx - 1] : null;
                const prevFmt = prevSig
                  ? formatSignalTimestampDetailed(prevSig.entryFilledAt ?? prevSig.confirmedBarTime, {
                      timeframe: prevSig.timeframe,
                      markBarReplay: prevSig.entryFilledAt != null,
                    })
                  : null;
                const showDateHeader = groupSignalsByDate && (!prevFmt || prevFmt.date !== primaryFmt.date);
                return (
                  <Fragment key={sig.id}>
                    {showDateHeader ? (
                      <div className="flex items-center gap-2 px-1 pt-1 first:pt-0 font-mono tabular-nums">
                        <span className="text-[10.5px] font-semibold text-foreground/80 whitespace-nowrap">
                          {primaryFmt.date}
                        </span>
                        <span className="h-px flex-1 bg-border/50" aria-hidden="true" />
                        <span className="text-[10px] text-muted-foreground/75">
                          {signalDateCounts.get(primaryFmt.date) ?? 1}
                        </span>
                      </div>
                    ) : null}
                    <LiveSignalMobileCard
                      signal={sig}
                      isVi={isVi}
                      hideDate={groupSignalsByDate}
                      cancellingId={cancellingId}
                      onCancelPending={onCancelPending}
                      onSelect={onSelectSignal}
                    />
                  </Fragment>
                );
              })}
            </div>

            <Table
              density="compact"
              striped
              stickyHeader
              containerClassName="hidden @[920px]/audit:block min-w-0 flex-1 min-h-0 h-full rounded-xl border border-border/65 bg-background/35"
              className="min-w-[60rem] table-fixed text-[12.5px] [&_th:first-child]:ps-3.5 [&_td:first-child]:ps-3.5 [&_th:last-child]:pe-3.5 [&_td:last-child]:pe-3.5"
            >
              <TableHeader className="bg-card">
                <TableRow className="hover:bg-transparent">
                  <SortableHead
                    label={isVi ? "Cặp / Hạng" : "Pair / Grade"}
                    active={sortKey === "symbol"}
                    dir={sortDir}
                    onClick={() => toggleSort("symbol")}
                    className="w-[11%] whitespace-nowrap"
                  />
                  <TableHead className="h-7 w-[15%] py-1 pr-2 font-medium whitespace-nowrap">{isVi ? "Chiến lược" : "Setup"}</TableHead>
                  <SortableHead
                    label={isVi ? "Hướng & Trạng thái" : "Side & Status"}
                    active={sortKey === "status"}
                    dir={sortDir}
                    onClick={() => toggleSort("status")}
                    className="w-[14%] whitespace-nowrap"
                  />
                  <TableHead align="end" className="h-7 w-[22%] py-1 pr-2 font-medium whitespace-nowrap">
                    {isVi ? "Entry · SL / TP1" : "Entry · SL / TP1"}
                  </TableHead>
                  <SortableHead
                    label={isVi ? "Tiến độ & MFE/MAE" : "Rail & MFE/MAE"}
                    align="end"
                    active={sortKey === "mfe"}
                    dir={sortDir}
                    onClick={() => toggleSort("mfe")}
                    className="w-[13%] whitespace-nowrap"
                  />
                  <SortableHead
                    label={isVi ? "Kết quả" : "Result"}
                    align="end"
                    active={sortKey === "r"}
                    dir={sortDir}
                    onClick={() => toggleSort("r")}
                    className="w-[8%] whitespace-nowrap"
                  />
                  <SortableHead
                    label={isVi ? "Thời gian" : "Timeline"}
                    align="end"
                    active={sortKey === "time"}
                    dir={sortDir}
                    onClick={() => toggleSort("time")}
                    className="w-[13%] whitespace-nowrap"
                  />
                  <TableHead align="end" className="h-7 w-[4%] py-1 font-medium">
                    <span className="sr-only">{isVi ? "Thao tác" : "Action"}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagedSignals.map((sig, idx) => {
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
                  const prevSig = idx > 0 ? pagedSignals[idx - 1] : null;
                  const prevFmt = prevSig
                    ? formatSignalTimestampDetailed(prevSig.entryFilledAt ?? prevSig.confirmedBarTime, {
                        timeframe: prevSig.timeframe,
                        markBarReplay: prevSig.entryFilledAt != null,
                      })
                    : null;
                  const showDateHeader = groupSignalsByDate && (!prevFmt || prevFmt.date !== primaryFmt.date);
                  const curKind = sig.entryFilledAt ? "in" : "sig";
                  const prevKind = prevSig?.entryFilledAt ? "in" : "sig";
                  const isSameTimeAsPrev =
                    groupSignalsByDate &&
                    Boolean(
                      prevFmt &&
                        prevFmt.date === primaryFmt.date &&
                        prevFmt.time === primaryFmt.time &&
                        prevKind === curKind,
                    );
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
                    <Fragment key={sig.id}>
                      {showDateHeader ? (
                        <TableRow className="bg-muted/25 hover:bg-muted/25 border-b border-border/50">
                          <TableCell colSpan={8} className="py-1 px-3.5">
                            <div className="flex items-center gap-2 font-mono tabular-nums">
                              <span className="text-[11px] font-semibold text-foreground/85 whitespace-nowrap">
                                {primaryFmt.date}
                              </span>
                              <span className="h-px flex-1 bg-border/50" aria-hidden="true" />
                              <span className="text-[10.5px] text-muted-foreground">
                                {signalDateCounts.get(primaryFmt.date) ?? 1}
                              </span>
                            </div>
                          </TableCell>
                        </TableRow>
                      ) : null}
                      <TableRow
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
                                ? "text-warn font-semibold"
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
                          {isVoidSignalStatus(sig.status) ? ` · ${formatVoidReasonShort(sig, isVi)}` : ""}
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
                            <span className="text-[11px] text-warn ms-1" title={isVi ? "Giá khớp thực tế" : "Actual fill price"}>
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

                      {/* 5. Forensic Progress Rail & MFE / MAE */}
                      <TableCell align="end" className="py-1.5 pr-2 whitespace-nowrap">
                        {sig.isFilled ? (
                          <div className="flex flex-col items-end gap-1">
                            <ForensicSignalRail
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
                        ) : sig.status === "PENDING" ? (
                          <span className="text-xs text-muted-foreground">
                            {Math.min(sig.barsElapsed, sig.maxPendingBars)}/{sig.maxPendingBars} {isVi ? "nến" : "bars"}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>

                      {/* 6. Result (R & Pips Pill Well) */}
                      <TableCell align="end" className="py-1.5 pr-2 whitespace-nowrap">
                        <span
                          className={cn(
                            "inline-flex flex-col items-end rounded-lg border px-2 py-0.5 tabular-nums",
                            !sig.isFilled
                              ? "border-transparent text-muted-foreground"
                              : sig.floatingRr > 0
                                ? "border-bull/30 bg-bull/10 text-bull"
                                : sig.floatingRr < 0
                                  ? "border-bear/30 bg-bear/10 text-bear"
                                  : "border-border/60 bg-background/60 text-foreground",
                          )}
                        >
                          <span className="font-semibold leading-tight">
                            {sig.isFilled ? formatSignedR(sig.floatingRr) : "—"}
                          </span>
                          {sig.isFilled && sig.floatingPips !== 0 ? (
                            <span className="text-[10px] text-muted-foreground leading-none mt-0.5">
                              {sig.floatingPips > 0 ? "+" : ""}
                              {sig.floatingPips.toFixed(1)}p
                            </span>
                          ) : null}
                        </span>
                      </TableCell>

                      {/* 7. Timeline (Live tick vs bar replay + localized duration) */}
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
                          {isSameTimeAsPrev ? (
                            <span className="text-muted-foreground/55">↳</span>
                          ) : (
                            <>
                              <span className="text-[10.5px] text-muted-foreground/75 mr-1.5">
                                {sig.entryFilledAt ? (isVi ? "Vào" : "In") : (isVi ? "Chờ" : "Sig")}
                              </span>
                              {!groupSignalsByDate ? (
                                <>
                                  <span className="text-muted-foreground/80">{primaryFmt.date}</span>
                                  <span className="mx-1 text-muted-foreground/40">·</span>
                                </>
                              ) : null}
                              <span className={primaryFmt.isLiveTick ? "text-foreground font-medium" : "text-muted-foreground"}>
                                {primaryFmt.time}
                              </span>
                            </>
                          )}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {sig.entryFilledAt && holdDur
                            ? `${waitDur ? `${isVi ? "chờ" : "wait"} ${waitDur} · ` : ""}${isVi ? "giữ" : "hold"} ${holdDur}`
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
                    </Fragment>
                  );
                })}
              </TableBody>
            </Table>
            </>
          )}
          </div>
          {visibleSignals.length > 0 ? (
            <LedgerPaginationBar
              page={safePage}
              totalPages={totalPages}
              startItem={startItem}
              endItem={endItem}
              totalItems={visibleSignals.length}
              onPageChange={setPage}
              isVi={isVi}
            />
          ) : null}
        </Card.Content>
      </Card>
      )}
    </div>
  );
}

function SortableHead({
  label,
  align = "start",
  active,
  dir,
  onClick,
  className,
}: {
  label: string;
  align?: "start" | "end";
  active: boolean;
  dir: "asc" | "desc";
  onClick: () => void;
  className?: string;
}) {
  return (
    <TableHead
      align={align}
      aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : "none"}
      className={cn("h-7 py-1 pr-2 font-medium", className)}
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

type EquityChartMode = "usd" | "r" | "dd";
type ExcursionUnitMode = "r" | "pts";
type BacktestSortKey = "id" | "r" | "hold" | "mfe";

function BacktestAuditSection({
  subPage,
  onSubPageChange,
  report,
  isVi,
  onSelectTrade,
}: {
  subPage: BacktestSubPage;
  onSubPageChange: (next: BacktestSubPage) => void;
  report: PlaybookTelemetryReport;
  isVi: boolean;
  onSelectTrade: (trade: BacktestTrade) => void;
}) {
  const audit = report.stage8Audit;
  const decimals = report.decimals;
  const ob = audit.outcomeBreakdown;
  const analytics = useMemo(
    () => audit.analytics ?? computeAuditAnalytics(report.backtest),
    [audit.analytics, report.backtest],
  );

  const [equityMode, setEquityMode] = useState<EquityChartMode>("usd");
  const [excursionUnit, setExcursionUnit] = useState<ExcursionUnitMode>("r");
  const [exitFilter, setExitFilter] = useState<BacktestExitFilter>("all");
  const [directionFilter, setDirectionFilter] = useState<"all" | "buy" | "sell">("all");
  const [setupFilter, setSetupFilter] = useState<"all" | Exclude<PriceActionSetupType, "none">>("all");
  const [sortKey, setSortKey] = useState<BacktestSortKey>("id");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [tradePage, setTradePage] = useState(1);

  const equitySlotRef = useRef<HTMLDivElement>(null);
  const excursionSlotRef = useRef<HTMLDivElement>(null);
  const funnelSlotRef = useRef<HTMLDivElement>(null);
  const tradeTableWrapRef = useRef<HTMLDivElement>(null);

  const equityChartHeight = useElementHeight(equitySlotRef, 160, 100, 320);
  const excursionChartHeight = useElementHeight(excursionSlotRef, 160, 100, 320);
  const funnelChartHeight = useElementHeight(funnelSlotRef, 130, 92, 280);
  const tradePageSize = useAutoPageSize(tradeTableWrapRef, 32, 30, 12, 6, audit.recentTrades.length > 0);

  const toggleSort = useCallback((nextKey: BacktestSortKey) => {
    setSortKey((prev) => {
      if (prev === nextKey) {
        setSortDir((d) => (d === "desc" ? "asc" : "desc"));
        return prev;
      }
      setSortDir("desc");
      return nextKey;
    });
  }, []);

  const adaptiveProfileLabel =
    analytics.avgStopDistance > 0
      ? `Avg SL ${formatPlaybookPrice(analytics.avgStopDistance, decimals)} · 1R : 2R (50% + BE) : 3R · ${report.riskPercent}%/tr`
      : `1R : 2R (50% + BE) : 3R · Adaptive ATR · ${report.riskPercent}%/tr`;

  const periodRange =
    audit.periodStartMs && audit.periodEndMs
      ? formatDateTimeRange(audit.periodStartMs, audit.periodEndMs)
      : null;

  const filteredTrades = useMemo(() => {
    const base = audit.recentTrades.filter((trade) => {
      if (setupFilter !== "all" && trade.setup !== setupFilter) return false;
      if (directionFilter !== "all" && trade.direction !== directionFilter) return false;
      if (exitFilter === "tp2") return trade.exitReason === "tp2_hit" || trade.exitReason === "take_profit";
      if (exitFilter === "be") return trade.exitReason === "be_after_tp1" || trade.exitReason === "be_early";
      if (exitFilter === "sl") return trade.exitReason === "stop_loss";
      return true;
    });
    const mult = sortDir === "asc" ? 1 : -1;
    return [...base].sort((a, b) => {
      switch (sortKey) {
        case "r":
          return (a.pnlR - b.pnlR) * mult;
        case "hold":
          return (a.barsHeld - b.barsHeld) * mult;
        case "mfe":
          return ((a.mfeR ?? a.mfePoints) - (b.mfeR ?? b.mfePoints)) * mult;
        case "id":
        default:
          return (a.id - b.id) * mult;
      }
    });
  }, [audit.recentTrades, directionFilter, exitFilter, setupFilter, sortDir, sortKey]);

  const totalTradePages = Math.max(1, Math.ceil(filteredTrades.length / tradePageSize));
  const safeTradePage = Math.min(tradePage, totalTradePages);
  const pagedTrades = useMemo(
    () =>
      filteredTrades.slice(
        (safeTradePage - 1) * tradePageSize,
        safeTradePage * tradePageSize,
      ),
    [filteredTrades, safeTradePage, tradePageSize],
  );
  const groupTradesByDate = sortKey === "id";
  const tradeDateCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const trade of pagedTrades) {
      const dateKey = formatFullDateTimeParts(trade.entryTimestamp)?.date ?? "—";
      counts.set(dateKey, (counts.get(dateKey) ?? 0) + 1);
    }
    return counts;
  }, [pagedTrades]);

  const tradeStartItem = filteredTrades.length === 0 ? 0 : (safeTradePage - 1) * tradePageSize + 1;
  const tradeEndItem = Math.min(filteredTrades.length, safeTradePage * tradePageSize);

  useEffect(() => {
    setTradePage(1);
  }, [directionFilter, exitFilter, setupFilter, sortDir, sortKey]);

  const filteredSummary = useMemo(() => {
    const count = filteredTrades.length;
    const wins = filteredTrades.filter((t) => t.pnlR > 0).length;
    const netR = filteredTrades.reduce((acc, t) => acc + t.pnlR, 0);
    const netUsd = filteredTrades.reduce((acc, t) => acc + t.pnlUsd, 0);
    const avgHold = count > 0 ? Math.round(filteredTrades.reduce((acc, t) => acc + t.barsHeld, 0) / count) : 0;
    return {
      count,
      wrPct: count > 0 ? (wins / count) * 100 : 0,
      netR,
      netUsd,
      avgHold,
    };
  }, [filteredTrades]);

  // Equity / Cumulative R / Underwater DD% series (#0 = Initial balance before trade #1)
  const { equityData, equityYDomain, peakBalance } = useMemo(() => {
    let runningR = 0;
    let peak = report.backtest.initialBalance;
    const rows: AreaChartDatum[] = report.backtest.equityCurve.map((point, index) => {
      runningR = index === 0 ? 0 : Number((runningR + point.pnlR).toFixed(2));
      if (point.balance > peak) peak = point.balance;
      return {
        step: index === 0 ? "#0" : `#${index}`,
        balance: Number(point.balance.toFixed(2)),
        cumR: runningR,
        dd: Number(point.drawdownPct.toFixed(2)),
      };
    });

    if (rows.length < 2) {
      return { equityData: rows, equityYDomain: undefined as [number, number] | undefined, peakBalance: peak };
    }

    if (equityMode === "usd") {
      const vals = rows.map((r) => Number(r.balance ?? report.backtest.initialBalance));
      const minV = Math.min(...vals, report.backtest.initialBalance);
      const maxV = Math.max(...vals, report.backtest.initialBalance);
      const span = Math.max(maxV - minV, report.backtest.initialBalance * 0.015);
      const pad = span * 0.14;
      return {
        equityData: rows,
        equityYDomain: [Math.floor(minV - pad), Math.ceil(maxV + pad)] as [number, number],
        peakBalance: peak,
      };
    }
    if (equityMode === "r") {
      const vals = rows.map((r) => Number(r.cumR ?? 0));
      const minV = Math.min(...vals, 0);
      const maxV = Math.max(...vals, 0);
      const span = Math.max(maxV - minV, 2);
      const pad = span * 0.14;
      return {
        equityData: rows,
        equityYDomain: [Number((minV - pad).toFixed(1)), Number((maxV + pad).toFixed(1))] as [number, number],
        peakBalance: peak,
      };
    }
    const maxDd = Math.max(1, ...rows.map((r) => Number(r.dd ?? 0)));
    return {
      equityData: rows,
      equityYDomain: [0, Number((maxDd * 1.18).toFixed(1))] as [number, number],
      peakBalance: peak,
    };
  }, [equityMode, report.backtest.equityCurve, report.backtest.initialBalance]);

  const excursionData = useMemo<MirrorAreaChartDatum[]>(
    () =>
      [...audit.recentTrades]
        .slice(0, 40)
        .reverse()
        .map((trade) => {
          const riskDist =
            trade.initialRiskDist && trade.initialRiskDist > 0
              ? trade.initialRiskDist
              : Math.max(0.00001, Math.abs(trade.entryPrice - trade.stopLoss));
          const mfeVal =
            excursionUnit === "r"
              ? Number((trade.mfeR ?? trade.mfePoints / riskDist).toFixed(2))
              : Number(trade.mfePoints.toFixed(decimals));
          const maeVal =
            excursionUnit === "r"
              ? Number((trade.maeR ?? trade.maePoints / riskDist).toFixed(2))
              : Number(trade.maePoints.toFixed(decimals));
          return {
            trade: `#${trade.id}`,
            mfe: mfeVal,
            mae: maeVal,
          };
        }),
    [audit.recentTrades, decimals, excursionUnit],
  );

  const evaluatedTotal =
    audit.gradeDistribution.gradeA + audit.gradeDistribution.gradeB + audit.gradeDistribution.gradeC;
  const execGradeA = Math.max(
    audit.totalTrades,
    audit.executableGradeACount || audit.gradeDistribution.gradeA,
  );
  const filledCount = Math.max(audit.totalTrades, ob?.filledOrdersCount ?? audit.totalTrades);

  const funnelData = useMemo<FunnelDatum[]>(() => {
    const base = Math.max(evaluatedTotal, execGradeA, filledCount);
    if (base <= 0) return [];
    return [
      { label: isVi ? "Đánh giá" : "Evaluated", value: base, color: "info" },
      { label: isVi ? "Hạng A" : "Exec A", value: execGradeA, color: "primary" },
      { label: isVi ? "Đã khớp" : "Filled", value: filledCount, color: "warning" },
      { label: isVi ? "Thắng" : "Wins", value: audit.winTrades, color: "success" },
    ];
  }, [audit.winTrades, evaluatedTotal, execGradeA, filledCount, isVi]);

  const netPositive = audit.netPnlUsd >= 0;
  const accuracyMeta = accuracyVerdictMeta(analytics.accuracy.verdict, isVi);
  const hasActiveFilter = exitFilter !== "all" || directionFilter !== "all" || setupFilter !== "all";

  return (
    <div className="flex flex-col gap-1.5 min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-hidden">
      {/* Pinned 1: Proof Verification & Accuracy Banner */}
      <div className="shrink-0 min-w-0 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/80 bg-muted/25 px-3 py-1 text-[12px]">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1 font-semibold text-foreground">
            <CheckCircle2Icon className="size-3.5 text-bull shrink-0" aria-hidden="true" />
            {isVi ? "Kiểm chứng lịch sử thực tế" : "Verified historical proof"}
          </span>
          <Badge variant="outline" size="sm" className="font-mono">
            {report.symbol} · {report.htfTimeframe.toUpperCase()} → {report.timeframe.toUpperCase()}
          </Badge>
          <span className="font-mono text-[11.5px] text-muted-foreground">
            {audit.sampleCandles.toLocaleString()} {isVi ? "nến đóng" : "closed bars"}
            {periodRange ? ` · ${periodRange}` : ""}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11.5px]">
          <span className="text-muted-foreground hidden 2xl:inline">{adaptiveProfileLabel}</span>
          <button
            type="button"
            onClick={() => onSubPageChange("accuracy")}
            className="cursor-pointer"
            title={isVi ? "Mở trang Đánh giá độ chính xác" : "Open Accuracy Audit sub-page"}
          >
            <Badge variant={accuracyMeta.variant} size="sm" className="font-mono">
              CI ±{analytics.accuracy.wilsonCi95.halfWidthPct.toFixed(1)}% · SQN {analytics.sqn.toFixed(2)}
            </Badge>
          </button>
          <Badge variant={netPositive ? "success" : "destructive"} size="sm" className="font-mono">
            {netPositive ? "+" : ""}{audit.netPnlUsd.toFixed(0)} USD ({netPositive ? "+" : ""}{audit.returnPct.toFixed(1)}%)
          </Badge>
          <Badge variant="outline" size="sm" className="font-mono">
            DD {audit.maxDrawdownPct.toFixed(1)}%
          </Badge>
        </div>
      </div>

      {/* Pinned 2: 6-Column Institutional KPI Ribbon */}
      <Kpi.Group
        orientation="horizontal"
        surface
        className="shrink-0 grid grid-cols-2 gap-x-3 gap-y-1.5 rounded-2xl px-3 py-1.5 divide-x-0 *:px-0 sm:grid-cols-3 xl:grid-cols-6 xl:gap-0 xl:divide-x xl:*:px-3 xl:*:first:ps-0 xl:*:last:pe-0"
      >
        <MetricCell
          label="Win rate"
          value={
            <RollingNumber
              value={audit.winRatePct / 100}
              format={{ style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }}
            />
          }
          detail={`${audit.winTrades}/${audit.totalTrades} · CI ${analytics.accuracy.wilsonCi95.lowerPct.toFixed(0)}–${analytics.accuracy.wilsonCi95.upperPct.toFixed(0)}%`}
        />
        <MetricCell
          label={isVi ? "Tỉ lệ TP1 / TP2 / SL" : "TP1 / TP2 / SL"}
          value={
            <span className="font-mono text-sm">
              <span className="text-bull">{(ob?.tp1HitRatePct ?? 0).toFixed(0)}%</span>
              <span className="text-muted-foreground mx-1">/</span>
              <span className="text-bear">{(ob?.slHitRatePct ?? 0).toFixed(0)}%</span>
            </span>
          }
          detail={`TP2 ${ob?.tp2HitCount ?? 0} (${(ob?.tp2HitRatePct ?? 0).toFixed(0)}%) · BE ${ob?.beHitCount ?? 0} · SL ${ob?.slHitCount ?? 0}`}
        />
        <MetricCell
          label="Expectancy & PF"
          value={
            <span
              className={cn(
                "inline-flex items-baseline font-mono",
                audit.expectancyR > 0 ? "text-bull" : audit.expectancyR < 0 ? "text-bear" : "text-foreground",
              )}
            >
              {formatSignedR(audit.expectancyR)}
            </span>
          }
          detail={`PF ${audit.profitFactor.toFixed(2)} · Net ${formatSignedR(audit.totalPnlR)}`}
        />
        <MetricCell
          label={isVi ? "Payoff & Chất lượng" : "Payoff & SQN"}
          value={<span className="font-mono">{analytics.payoffRatio.toFixed(2)}:1</span>}
          detail={`SQN ${analytics.sqn.toFixed(2)} (${sqnGradeLabel(analytics.sqnGrade, isVi)}) · Edge ${analytics.edgeOverBreakevenPct >= 0 ? "+" : ""}${analytics.edgeOverBreakevenPct.toFixed(1)}%`}
        />
        <MetricCell
          label={isVi ? "Drawdown & Phục hồi" : "Max DD & Recovery"}
          value={<span className="font-mono text-bear">-{audit.maxDrawdownPct.toFixed(1)}%</span>}
          detail={`RF ${analytics.recoveryFactor.toFixed(2)} · -${analytics.maxDrawdownR.toFixed(1)}R · L-Strk ${analytics.maxLossStreak}`}
        />
        <MetricCell
          label={isVi ? "Biên độ MFE / MAE" : "Excursion (R)"}
          value={
            <span className="font-mono text-sm">
              <span className="text-bull">+{analytics.avgMfeR.toFixed(2)}R</span>
              <span className="text-muted-foreground mx-1">/</span>
              <span className="text-bear">-{analytics.avgMaeR.toFixed(2)}R</span>
            </span>
          }
          detail={`Win MAE -${analytics.avgWinnerMaeR.toFixed(2)}R · Loss MFE +${analytics.avgLoserMfeR.toFixed(2)}R`}
        />
      </Kpi.Group>

      {/* Active Zero-Scroll Sub-page Canvas */}
      {subPage === "overview" ? (
        <div
          data-testid="audit-subpage-overview"
          className="grid grid-cols-1 gap-2 min-w-0 lg:flex-1 lg:min-h-0 lg:grid-cols-2 lg:grid-rows-2 lg:overflow-hidden"
        >
          {/* Top-Left: Full-Cell Equity / Cumulative R / DD% */}
          <Frame variant="band" className="min-w-0 overflow-hidden h-full min-h-0 flex flex-col">
            <Frame.Header className="py-1 px-3 gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Frame.Title className="text-xs truncate">
                  {equityMode === "usd"
                    ? isVi
                      ? "Đường vốn kiểm chứng (USD)"
                      : "Equity curve (USD)"
                    : equityMode === "r"
                      ? isVi
                        ? "Lũy kế bội số R"
                        : "Cumulative R"
                      : isVi
                        ? "Đường sụt giảm (DD%)"
                        : "Drawdown (%)"}
                </Frame.Title>
                <div className="inline-flex items-center gap-0.5 rounded-md border border-border/60 bg-muted/40 p-0.5 shrink-0">
                  <MiniPill active={equityMode === "usd"} onClick={() => setEquityMode("usd")}>USD</MiniPill>
                  <MiniPill active={equityMode === "r"} onClick={() => setEquityMode("r")}>R</MiniPill>
                  <MiniPill active={equityMode === "dd"} onClick={() => setEquityMode("dd")}>DD%</MiniPill>
                </div>
              </div>
              <Frame.Action className="font-mono text-xs shrink-0">
                {equityMode === "usd"
                  ? `${report.backtest.finalBalance.toFixed(0)} USD`
                  : equityMode === "r"
                    ? formatSignedR(audit.totalPnlR)
                    : `-${audit.maxDrawdownPct.toFixed(1)}%`}
              </Frame.Action>
            </Frame.Header>
            <Frame.Panel className="px-2.5 pt-1.5 pb-1.5 flex-1 min-h-0 flex flex-col justify-between overflow-hidden">
              <div ref={equitySlotRef} className="flex-1 min-h-[120px] w-full overflow-hidden">
                {equityData.length >= 2 ? (
                  <AreaChart
                    data={equityData}
                    xDataKey="step"
                    height={equityChartHeight}
                    yDomain={equityYDomain}
                    label={isVi ? "Đường vốn kiểm chứng theo lệnh" : "Backtest equity curve across trades"}
                  >
                    <AreaChart.Grid rows={4} />
                    <AreaChart.Area
                      dataKey={equityMode === "usd" ? "balance" : equityMode === "r" ? "cumR" : "dd"}
                      color={
                        equityMode === "dd"
                          ? "destructive"
                          : report.backtest.finalBalance >= report.backtest.initialBalance
                            ? "success"
                            : "destructive"
                      }
                    />
                    {equityMode === "usd" ? (
                      <AreaChart.ReferenceLine
                        y={report.backtest.initialBalance}
                        color="muted-foreground"
                        label={isVi ? "Gốc" : "Init"}
                      />
                    ) : equityMode === "r" ? (
                      <AreaChart.ReferenceLine y={0} color="muted-foreground" label="0R" />
                    ) : null}
                    <AreaChart.XAxis ticks={5} />
                    <AreaChart.YAxis
                      ticks={4}
                      format={(v) =>
                        equityMode === "usd"
                          ? `${Math.round(v)}`
                          : equityMode === "r"
                            ? `${v >= 0 ? "+" : ""}${v.toFixed(0)}R`
                            : `${v.toFixed(1)}%`
                      }
                    />
                    <AreaChart.Tooltip
                      labels={{
                        balance: isVi ? "Số dư" : "Balance",
                        cumR: isVi ? "Tổng R" : "Cum R",
                        dd: "Drawdown",
                      }}
                      formatValue={(v) =>
                        equityMode === "usd"
                          ? `${v.toFixed(2)} USD`
                          : equityMode === "r"
                            ? `${v >= 0 ? "+" : ""}${v.toFixed(2)}R`
                            : `-${v.toFixed(2)}%`
                      }
                    />
                  </AreaChart>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                    {isVi ? "Cần tối thiểu 2 lệnh để vẽ đường vốn." : "At least 2 trades required for equity curve."}
                  </div>
                )}
              </div>
              <div className="shrink-0 pt-1 mt-1 border-t border-border/50 flex flex-wrap items-center justify-between gap-2 font-mono text-[10.5px] text-muted-foreground tabular-nums">
                <span>
                  Peak <strong className="text-foreground">{peakBalance.toFixed(0)} USD</strong>
                </span>
                <span>
                  DD Dur <strong className="text-foreground">{analytics.maxDrawdownDurationTrades}</strong> {isVi ? "lệnh" : "tr"}
                </span>
                <span>
                  Sharpe <strong className="text-foreground">{analytics.sharpeR.toFixed(2)}</strong> · Sortino{" "}
                  <strong className="text-foreground">{analytics.sortinoR.toFixed(2)}</strong>
                </span>
              </div>
            </Frame.Panel>
          </Frame>

          {/* Top-Right: Full-Cell MFE vs MAE Excursion */}
          <Frame variant="band" className="min-w-0 overflow-hidden h-full min-h-0 flex flex-col">
            <Frame.Header className="py-1 px-3 gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Frame.Title className="text-xs truncate">
                  {isVi ? "MFE vs MAE từng lệnh" : "MFE vs MAE excursion"}
                </Frame.Title>
                <div className="inline-flex items-center gap-0.5 rounded-md border border-border/60 bg-muted/40 p-0.5 shrink-0">
                  <MiniPill active={excursionUnit === "r"} onClick={() => setExcursionUnit("r")}>R</MiniPill>
                  <MiniPill active={excursionUnit === "pts"} onClick={() => setExcursionUnit("pts")}>
                    {isVi ? "Giá" : "Pts"}
                  </MiniPill>
                </div>
              </div>
              <Frame.Action className="font-mono text-xs shrink-0">
                {excursionData.length} {isVi ? "lệnh gần nhất" : "recent"}
              </Frame.Action>
            </Frame.Header>
            <Frame.Panel className="px-2.5 pt-1.5 pb-1.5 flex-1 min-h-0 flex flex-col justify-between overflow-hidden">
              <div ref={excursionSlotRef} className="flex-1 min-h-[120px] w-full overflow-hidden">
                {excursionData.length >= 2 ? (
                  <MirrorAreaChart
                    data={excursionData}
                    xDataKey="trade"
                    height={excursionChartHeight}
                    label={isVi ? "So sánh MFE và MAE từng lệnh" : "MFE above baseline vs MAE below baseline"}
                  >
                    <MirrorAreaChart.Grid variant="lines" spacing={2} />
                    <MirrorAreaChart.Area dataKey="mfe" side="top" label="MFE" color="success" />
                    <MirrorAreaChart.Area dataKey="mae" side="bottom" label="MAE" color="destructive" />
                    <MirrorAreaChart.Baseline />
                    <MirrorAreaChart.XAxis ticks={6} />
                    <MirrorAreaChart.YAxis
                      formatTop={(v) => (excursionUnit === "r" ? `+${v.toFixed(1)}R` : `+${v.toFixed(decimals)}`)}
                      formatBottom={(v) => (excursionUnit === "r" ? `-${v.toFixed(1)}R` : `-${v.toFixed(decimals)}`)}
                    />
                    <MirrorAreaChart.Tooltip
                      formatValue={(v) => (excursionUnit === "r" ? `${v.toFixed(2)}R` : v.toFixed(decimals))}
                    />
                  </MirrorAreaChart>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                    {isVi ? "Chưa đủ mẫu để đo biên độ MFE/MAE." : "Not enough trades for MFE/MAE excursion."}
                  </div>
                )}
              </div>
              <div className="shrink-0 pt-1 mt-1 border-t border-border/50 flex flex-wrap items-center justify-between gap-2 font-mono text-[10.5px] text-muted-foreground tabular-nums">
                <span>
                  Win MAE <strong className="text-bear">-{analytics.avgWinnerMaeR.toFixed(2)}R</strong>
                </span>
                <span>
                  Loss MFE <strong className="text-warn">+{analytics.avgLoserMfeR.toFixed(2)}R</strong>
                </span>
                <span>
                  {isVi ? "Hấp thụ MFE" : "Capture"}{" "}
                  <strong className="text-bull">{analytics.winnerCaptureEfficiencyPct.toFixed(0)}%</strong>
                </span>
              </div>
            </Frame.Panel>
          </Frame>

          {/* Bottom-Left: Full-Cell 4-Stage Execution Funnel + Order Fate */}
          <Frame variant="band" className="min-w-0 overflow-hidden h-full min-h-0 flex flex-col">
            <Frame.Header className="py-1 px-3 shrink-0">
              <Frame.Title className="text-xs">
                {isVi ? "Phễu thực thi 4 tầng (Đánh giá → Thắng)" : "4-Stage execution funnel"}
              </Frame.Title>
              <Frame.Action className="font-mono text-xs">
                {audit.gradeDistribution.skippedTrades} {isVi ? "bỏ B/C" : "B/C skip"}
              </Frame.Action>
            </Frame.Header>
            <Frame.Panel className="px-2.5 pt-1.5 pb-1.5 flex-1 min-h-0 flex flex-col justify-between overflow-hidden">
              <div ref={funnelSlotRef} className="flex-1 min-h-[100px] w-full overflow-hidden">
                {funnelData.length > 0 ? (
                  <FunnelChart
                    data={funnelData}
                    height={funnelChartHeight}
                    label={isVi ? "Phễu chuyển đổi tín hiệu kiểm chứng" : "Backtest qualification funnel"}
                  >
                    <FunnelChart.Stages />
                    <FunnelChart.Labels share="top" />
                  </FunnelChart>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                    {isVi ? "Chưa có tín hiệu nào được đánh giá." : "No evaluated signals yet."}
                  </div>
                )}
              </div>
              <OrderFateStrip
                filled={filledCount}
                chased={ob?.chasedOrdersCount ?? 0}
                expired={ob?.expiredOrdersCount ?? 0}
                invalidated={ob?.invalidatedOrdersCount ?? 0}
                fillRatePct={ob?.fillRatePct ?? 0}
                isVi={isVi}
              />
            </Frame.Panel>
          </Frame>

          {/* Bottom-Right: Losing-Streak Probability Matrix (Live WR + 50/45/40%) + Observed Streaks */}
          <OverviewStreakMatrixCard
            totalTrades={audit.totalTrades}
            losingStreakTable={audit.losingStreakTable}
            analytics={analytics}
            isVi={isVi}
            onOpenAccuracy={() => onSubPageChange("accuracy")}
          />
        </div>
      ) : subPage === "attribution" ? (
        <AuditAttributionSubpage
          audit={audit}
          analytics={analytics}
          isVi={isVi}
          onDrillSetup={(setup) => {
            setSetupFilter(setup);
            setDirectionFilter("all");
            setExitFilter("all");
            onSubPageChange("trades");
          }}
          onDrillDirection={(dir) => {
            setDirectionFilter(dir);
            setSetupFilter("all");
            setExitFilter("all");
            onSubPageChange("trades");
          }}
        />
      ) : subPage === "accuracy" ? (
        <AuditAccuracySubpage
          audit={audit}
          analytics={analytics}
          decimals={decimals}
          riskPercent={report.riskPercent}
          isVi={isVi}
        />
      ) : (
        /* Sub-page 4: Full-Viewport Auto-Paginated Backtest Trade Proof (Zero Scroll) */
        <Card
          size="sm"
          as="section"
          data-testid="audit-subpage-trades"
          className="min-w-0 overflow-hidden lg:flex-1 lg:min-h-0 flex flex-col rounded-2xl shadow-none"
        >
          <Card.Header className="py-1.5 px-3 shrink-0 flex flex-wrap items-center justify-between gap-1.5 min-w-0 border-b border-border/50">
            <div className="flex items-center gap-2 min-w-0">
              <Card.Title as="h2" className="text-xs font-semibold truncate">
                {isVi
                  ? `Nhật ký Backtest (${filteredTrades.length}/${audit.totalTrades} lệnh)`
                  : `Backtest Trade Proof (${filteredTrades.length}/${audit.totalTrades})`}
              </Card.Title>
              {hasActiveFilter ? (
                <button
                  type="button"
                  onClick={() => {
                    setExitFilter("all");
                    setDirectionFilter("all");
                    setSetupFilter("all");
                  }}
                  className="inline-flex items-center gap-0.5 rounded border border-primary/40 bg-primary/15 px-1.5 py-0.5 text-[10.5px] font-medium text-primary cursor-pointer"
                >
                  {isVi ? "Xóa lọc" : "Reset"}
                  <XIcon className="size-2.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
              <div className="flex flex-wrap items-center gap-0.5 rounded-md border border-border/60 bg-muted/40 p-0.5">
                <MiniPill active={exitFilter === "all"} onClick={() => setExitFilter("all")}>
                  {isVi ? "Tất cả" : "All"}
                </MiniPill>
                <MiniPill active={exitFilter === "tp2"} onClick={() => setExitFilter("tp2")}>TP2</MiniPill>
                <MiniPill active={exitFilter === "be"} onClick={() => setExitFilter("be")}>TP1+BE</MiniPill>
                <MiniPill active={exitFilter === "sl"} onClick={() => setExitFilter("sl")}>SL</MiniPill>
              </div>
              <div className="flex items-center gap-0.5 rounded-md border border-border/60 bg-muted/40 p-0.5">
                <MiniPill
                  active={directionFilter === "buy"}
                  onClick={() => setDirectionFilter((prev) => (prev === "buy" ? "all" : "buy"))}
                >
                  BUY
                </MiniPill>
                <MiniPill
                  active={directionFilter === "sell"}
                  onClick={() => setDirectionFilter((prev) => (prev === "sell" ? "all" : "sell"))}
                >
                  SELL
                </MiniPill>
              </div>
              <Popover>
                <PopoverTrigger
                  render={
                    <Button
                      variant="outline"
                      size="xs"
                      aria-label={isVi ? "Lọc chiến lược backtest" : "Filter backtest setup"}
                      className={cn(
                        "h-6 gap-1 px-2 text-[11.5px] font-mono rounded-md border",
                        setupFilter !== "all"
                          ? "border-primary/45 bg-primary/10 text-primary"
                          : "border-border bg-background text-foreground",
                      )}
                    >
                      <span className="truncate max-w-[9rem]">
                        {setupFilter === "all"
                          ? isVi
                            ? "Mọi chiến lược"
                            : "All setups"
                          : isVi
                            ? SETUP_METADATA[setupFilter].vi
                            : SETUP_METADATA[setupFilter].en}
                      </span>
                      <ChevronDownIcon className="size-3 text-muted-foreground shrink-0" aria-hidden="true" />
                    </Button>
                  }
                />
                <PopoverContent align="end" className="w-64 p-2 space-y-1.5 text-xs">
                  <div className="text-[11px] font-medium text-muted-foreground px-1">
                    {isVi ? "Lọc chiến lược backtest" : "Filter backtest setup"}
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <MiniPill active={setupFilter === "all"} onClick={() => setSetupFilter("all")}>
                      {isVi ? "Mọi chiến lược" : "All setups"}
                    </MiniPill>
                    {SETUPS.map((s) => (
                      <MiniPill key={s} active={setupFilter === s} onClick={() => setSetupFilter(s)}>
                        {isVi ? SETUP_METADATA[s].vi : SETUP_METADATA[s].en}
                      </MiniPill>
                    ))}
                  </div>
                </PopoverContent>
              </Popover>
            </div>
          </Card.Header>

          <Card.Content className="min-w-0 lg:flex-1 lg:min-h-0 px-2.5 py-1.5 flex flex-col gap-1.5 overflow-hidden">
            <div ref={tradeTableWrapRef} className="min-w-0 flex-1 min-h-0 overflow-hidden flex flex-col">
              {filteredTrades.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 px-2">
                  {isVi ? "Chưa có lệnh khớp bộ lọc này." : "No backtested trades match this filter."}
                </p>
              ) : (
                <>
                <div className="@[820px]/audit:hidden space-y-1.5 overflow-y-auto pr-0.5 flex-1 min-h-0">
                  {pagedTrades.map((trade, idx) => {
                    const entryDate = formatFullDateTimeParts(trade.entryTimestamp)?.date ?? "—";
                    const prevDate =
                      idx > 0
                        ? (formatFullDateTimeParts(pagedTrades[idx - 1]!.entryTimestamp)?.date ?? "—")
                        : null;
                    const showDateHeader = groupTradesByDate && prevDate !== entryDate;
                    return (
                      <Fragment key={trade.id}>
                        {showDateHeader ? (
                          <div className="flex items-center gap-2 px-1 pt-1 first:pt-0 font-mono tabular-nums">
                            <span className="text-[10.5px] font-semibold text-foreground/80 whitespace-nowrap">
                              {entryDate}
                            </span>
                            <span className="h-px flex-1 bg-border/50" aria-hidden="true" />
                            <span className="text-[10px] text-muted-foreground/75">
                              {tradeDateCounts.get(entryDate) ?? 1}
                            </span>
                          </div>
                        ) : null}
                        <BacktestTradeMobileCard
                          trade={trade}
                          decimals={decimals}
                          isVi={isVi}
                          hideDate={groupTradesByDate}
                          onSelect={onSelectTrade}
                        />
                      </Fragment>
                    );
                  })}
                </div>
                <Table
                  density="compact"
                  striped
                  stickyHeader
                  containerClassName="hidden @[820px]/audit:block min-w-0 flex-1 min-h-0 h-full rounded-xl border border-border/65 bg-background/35"
                  className="min-w-[52rem] table-fixed text-[12px] [&_th:first-child]:ps-3.5 [&_td:first-child]:ps-3.5 [&_th:last-child]:pe-3.5 [&_td:last-child]:pe-3.5"
                >
                  <TableHeader className="bg-card">
                    <TableRow className="hover:bg-transparent">
                      <SortableHead
                        label="#"
                        active={sortKey === "id"}
                        dir={sortDir}
                        onClick={() => toggleSort("id")}
                        className="w-[5%] whitespace-nowrap"
                      />
                      <TableHead className="h-7 w-[12%] py-1 pr-2 font-medium whitespace-nowrap">{isVi ? "Vào lệnh" : "Entered"}</TableHead>
                      <TableHead className="h-7 w-[15%] py-1 pr-2 font-medium whitespace-nowrap">{isVi ? "Chiến lược" : "Setup"}</TableHead>
                      <TableHead className="h-7 w-[8%] py-1 pr-2 font-medium whitespace-nowrap">{isVi ? "Hướng" : "Side"}</TableHead>
                      <TableHead className="h-7 w-[9%] py-1 pr-2 font-medium whitespace-nowrap">{isVi ? "Kết quả" : "Exit"}</TableHead>
                      <TableHead align="end" className="h-7 w-[21%] py-1 pr-2 font-medium whitespace-nowrap">Entry → Exit</TableHead>
                      <SortableHead
                        label="MFE / MAE (R)"
                        align="end"
                        active={sortKey === "mfe"}
                        dir={sortDir}
                        onClick={() => toggleSort("mfe")}
                        className="w-[11%] whitespace-nowrap"
                      />
                      <SortableHead
                        label={isVi ? "Giữ" : "Hold"}
                        align="end"
                        active={sortKey === "hold"}
                        dir={sortDir}
                        onClick={() => toggleSort("hold")}
                        className="w-[6%] whitespace-nowrap"
                      />
                      <SortableHead
                        label="R"
                        align="end"
                        active={sortKey === "r"}
                        dir={sortDir}
                        onClick={() => toggleSort("r")}
                        className="w-[6%] whitespace-nowrap"
                      />
                      <TableHead align="end" className="h-7 w-[7%] py-1 font-medium whitespace-nowrap">USD</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pagedTrades.map((trade, idx) => {
                      const exitBadge = formatBacktestExitBadge(trade.exitReason, isVi);
                      const riskDist =
                        trade.initialRiskDist && trade.initialRiskDist > 0
                          ? trade.initialRiskDist
                          : Math.max(0.00001, Math.abs(trade.entryPrice - trade.stopLoss));
                      const mfeR = trade.mfeR ?? trade.mfePoints / riskDist;
                      const maeR = trade.maeR ?? trade.maePoints / riskDist;
                      const entryParts = formatFullDateTimeParts(trade.entryTimestamp);
                      const entryDate = entryParts?.date ?? "—";
                      const entryTime = entryParts?.time ?? "—";
                      const prevParts =
                        idx > 0
                          ? formatFullDateTimeParts(pagedTrades[idx - 1]!.entryTimestamp)
                          : null;
                      const showDateHeader =
                        groupTradesByDate && (!prevParts || prevParts.date !== entryDate);
                      const isSameTimeAsPrev =
                        groupTradesByDate &&
                        Boolean(
                          prevParts &&
                            prevParts.date === entryDate &&
                            prevParts.time === entryTime,
                        );
                      return (
                        <Fragment key={trade.id}>
                          {showDateHeader ? (
                            <TableRow className="bg-muted/25 hover:bg-muted/25 border-b border-border/50">
                              <TableCell colSpan={10} className="py-1 px-3.5">
                                <div className="flex items-center gap-2 font-mono tabular-nums">
                                  <span className="text-[11px] font-semibold text-foreground/85 whitespace-nowrap">
                                    {entryDate}
                                  </span>
                                  <span className="h-px flex-1 bg-border/50" aria-hidden="true" />
                                  <span className="text-[10.5px] text-muted-foreground">
                                    {tradeDateCounts.get(entryDate) ?? 1}
                                  </span>
                                </div>
                              </TableCell>
                            </TableRow>
                          ) : null}
                        <TableRow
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
                          <TableCell className="py-1 pr-2 text-[11.5px] text-muted-foreground whitespace-nowrap">
                            {isSameTimeAsPrev ? (
                              <span className="text-muted-foreground/55">↳</span>
                            ) : groupTradesByDate ? (
                              <span className="text-foreground/90 font-medium">{entryTime}</span>
                            ) : (
                              <>
                                <span className="text-muted-foreground/75">{entryDate}</span>
                                <span className="mx-1 text-muted-foreground/40">·</span>
                                <span className="text-foreground/90 font-medium">{entryTime}</span>
                              </>
                            )}
                          </TableCell>
                          <TableCell
                            className="py-1 pr-2 font-sans truncate max-w-[11rem]"
                            title={isVi ? trade.setupNameVi : trade.setupNameEn}
                          >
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
                          <TableCell align="end" className="py-1 pr-2 text-[11.5px] text-muted-foreground whitespace-nowrap tabular-nums">
                            {formatPlaybookPrice(trade.entryPrice, decimals)} → {formatPlaybookPrice(trade.exitPrice, decimals)}
                          </TableCell>
                          <TableCell align="end" className="py-1 pr-2 text-[11.5px] whitespace-nowrap tabular-nums">
                            <span className="text-bull">+{mfeR.toFixed(2)}R</span>
                            <span className="text-muted-foreground mx-0.5">/</span>
                            <span className="text-bear">-{maeR.toFixed(2)}R</span>
                          </TableCell>
                          <TableCell align="end" className="py-1 pr-2 text-[11.5px] text-muted-foreground tabular-nums">
                            {trade.barsHeld}b
                          </TableCell>
                          <TableCell
                            align="end"
                            className={cn("py-1 pr-2 font-semibold tabular-nums", trade.pnlR >= 0 ? "text-bull" : "text-bear")}
                          >
                            {formatSignedR(trade.pnlR)}
                          </TableCell>
                          <TableCell
                            align="end"
                            className={cn("py-1 tabular-nums", trade.pnlUsd >= 0 ? "text-bull" : "text-bear")}
                          >
                            {trade.pnlUsd >= 0 ? "+" : ""}{trade.pnlUsd.toFixed(0)}
                          </TableCell>
                        </TableRow>
                        </Fragment>
                      );
                    })}
                  </TableBody>
                </Table>
                </>
              )}
            </div>

            <LedgerPaginationBar
              page={safeTradePage}
              totalPages={totalTradePages}
              startItem={tradeStartItem}
              endItem={tradeEndItem}
              totalItems={filteredTrades.length}
              onPageChange={setTradePage}
              isVi={isVi}
              summaryNode={
                filteredSummary.count > 0 ? (
                  <span className="inline-flex items-center gap-2">
                    <span>
                      WR <strong className="text-foreground">{filteredSummary.wrPct.toFixed(1)}%</strong>
                    </span>
                    <span>
                      {isVi ? "Giữ TB" : "Avg"} {filteredSummary.avgHold}b
                    </span>
                    <span className={cn("font-semibold", filteredSummary.netR >= 0 ? "text-bull" : "text-bear")}>
                      {formatSignedR(filteredSummary.netR)}
                    </span>
                    <span className={cn("font-semibold", filteredSummary.netUsd >= 0 ? "text-bull" : "text-bear")}>
                      {filteredSummary.netUsd >= 0 ? "+" : ""}{filteredSummary.netUsd.toFixed(0)} USD
                    </span>
                  </span>
                ) : null
              }
            />
          </Card.Content>
        </Card>
      )}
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
        "h-6 px-2 text-xs font-medium rounded-md border transition-colors",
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
