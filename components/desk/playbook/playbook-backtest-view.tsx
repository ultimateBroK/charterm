"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangleIcon,
  BarChart3Icon,
  CheckCircle2Icon,
  ChevronDownIcon,
  DatabaseIcon,
  HistoryIcon,
  LayoutGridIcon,
  ListOrderedIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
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
import { AreaChart, type AreaChartDatum } from "@/components/panelui/area-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Card } from "@/components/panelui/card";
import {
  FROSTED_CARD_SURFACE,
  FROSTED_PANEL_CARD,
} from "@/components/panelui/frosted-surface";
import { Frame } from "@/components/panelui/frame";
import { FunnelChart, type FunnelDatum } from "@/components/panelui/funnel-chart";
import { Kpi } from "@/components/panelui/kpi";
import { MirrorAreaChart, type MirrorAreaChartDatum } from "@/components/panelui/mirror-area-chart";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/panelui/popover";
import { Progress, type ProgressSegment } from "@/components/panelui/progress";
import { RadioGroup } from "@/components/panelui/radio-group";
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
import { Tabs } from "@/components/panelui/tabs";
import { cn } from "@/lib/utils";
import { BacktestTradeMobileCard } from "./audit-live-deck";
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
  formatSignedR,
} from "./signal-status";
import {
  MetricCell,
  MiniPill,
  SETUPS,
  SortableHead,
  type PlaybookAuditModelOption,
} from "./playbook-audit-shared";

type BacktestSubPage = "overview" | "attribution" | "accuracy" | "trades";
type BacktestExitFilter = "all" | "tp2" | "be" | "sl";

export interface PlaybookBacktestViewProps {
  report: PlaybookTelemetryReport | null;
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
  loading?: boolean;
  error?: string | null;
  onReload?: () => void;
  onOpenLive?: () => void;
}

export function PlaybookBacktestView({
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
  loading = false,
  error = null,
  onReload,
  onOpenLive,
}: PlaybookBacktestViewProps) {
  const [backtestSubPage, setBacktestSubPage] = useState<BacktestSubPage>("overview");
  const [modelOpen, setModelOpen] = useState(false);
  const [selectedTrade, setSelectedTrade] = useState<BacktestTrade | null>(null);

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
      if (event.key === "1") setBacktestSubPage("overview");
      else if (event.key === "2") setBacktestSubPage("attribution");
      else if (event.key === "3") setBacktestSubPage("accuracy");
      else if (event.key === "4") setBacktestSubPage("trades");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const activeSymbol = (symbol ?? report?.symbol ?? "XAUUSD").toUpperCase();
  const activeExecModel = executionModel ?? report?.executionModel ?? "limit_ce";
  const activeModelMeta = models?.find((m) => m.id === activeExecModel);
  const totalTrades = report?.stage8Audit.totalTrades ?? 0;

  useEffect(() => {
    setSelectedTrade(null);
  }, [activeSymbol, activeExecModel]);

  return (
    <div className="@container/audit flex flex-col gap-2 min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-hidden">
      {/* Dedicated Historical Audit Command Bar */}
      <div
        data-testid="audit-command-bar"
        className={cn("shrink-0 flex flex-wrap items-center justify-between gap-2 rounded-2xl px-2.5 py-1.5 min-w-0", FROSTED_CARD_SURFACE)}
      >
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-primary/35 bg-primary/10 px-2.5 h-7 text-[12.5px] font-semibold text-primary shrink-0">
            <HistoryIcon className="size-3.5 shrink-0" aria-hidden="true" />
            <span>{isVi ? "Backtest 100 Lệnh" : "100-Trade Backtest"}</span>
            <Badge variant="secondary" size="sm" className="font-mono px-1 py-0 text-[11px] shrink-0">
              {totalTrades}
            </Badge>
          </div>

          {onSelectSymbol ? (
            <PlaybookSymbolPicker
              symbol={activeSymbol}
              isVi={isVi}
              onSelect={onSelectSymbol}
              selectedSymbols={selectedSymbols}
              onToggleSymbol={onToggleSymbol}
              onResetSymbols={onResetSymbols}
              className="h-7 @[1100px]/audit:h-7"
            />
          ) : null}

          {onSelectModel && models && models.length > 0 ? (
            <Popover open={modelOpen} onOpenChange={setModelOpen}>
              <PopoverTrigger
                render={
                  <Button
                    variant="outline"
                    size="xs"
                    className="h-7 gap-1.5 px-2 rounded-lg font-mono text-[10.5px] border-border bg-card hover:not-disabled:border-primary/50 touch-manipulation shrink-0"
                    aria-label={isVi ? "Cấu hình mô hình kiểm chứng" : "Configure backtest entry model"}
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
                    {isVi ? "Mô hình Backtest 100T" : "100T Backtest Model"}
                  </span>
                  <span className="font-mono text-[10px] text-muted-foreground">{timeframeLabel}</span>
                </div>
                <RadioGroup
                  value={activeExecModel}
                  onValueChange={(next) => {
                    onSelectModel(String(next) as ExecutionModel);
                    setModelOpen(false);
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
                  {isVi ? `Sổ lệnh (${totalTrades})` : `Trades (${totalTrades})`}
                </span>
                <kbd className="hidden xl:inline-flex items-center justify-center rounded bg-background/70 px-1 text-[9.5px] font-mono text-muted-foreground">
                  4
                </kbd>
              </Tabs.Trigger>
            </Tabs.List>
          </Tabs>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 w-full @[820px]/audit:w-auto min-w-0">
          {onReload ? (
            <Button
              variant="outline"
              size="icon-xs"
              disabled={loading}
              onClick={onReload}
              aria-label={isVi ? "Chạy lại Backtest 100 lệnh" : "Reload 100-trade backtest"}
              title={isVi ? "Chạy lại Backtest 100 lệnh" : "Reload 100-trade backtest"}
              className="size-8 @[1100px]/audit:size-7 touch-manipulation"
            >
              <RefreshCwIcon className={cn("size-3.5", loading && "animate-spin")} aria-hidden="true" />
            </Button>
          ) : null}

          {onOpenLive ? (
            <Button
              variant="outline"
              size="xs"
              onClick={onOpenLive}
              className="h-8 @[1100px]/audit:h-7 gap-1.5 px-2.5 text-xs font-medium border-border/75 bg-background/60 text-foreground hover:not-disabled:bg-muted/40 touch-manipulation"
            >
              <DatabaseIcon className="size-3.5 text-primary shrink-0" aria-hidden="true" />
              <span>{isVi ? "Trang Tín hiệu Live" : "Live Signals"}</span>
              {report?.liveStats ? (
                <Badge variant="outline" size="sm" className="font-mono px-1 py-0 text-[10.5px]">
                  {report.liveStats.totalSignals}
                </Badge>
              ) : null}
            </Button>
          ) : null}
        </div>
      </div>

      {loading && !report ? (
        <Frame variant="band" className="shrink-0">
          <Frame.Header>
            <Frame.Title>
              {isVi
                ? `Đang chạy Backtest 100 lệnh cho ${activeSymbol}...`
                : `Running 100-trade backtest on ${activeSymbol}...`}
            </Frame.Title>
            <Frame.Description>
              {isVi
                ? `Đang quét 2.500 nến M5 + 600 nến H4 từ SQLite (${timeframeLabel}) để tính MAE/MFE, Wilson CI và SQN.`
                : `Scanning 2,500 M5 + 600 H4 SQLite bars (${timeframeLabel}) for MAE/MFE, Wilson CI, and SQN.`}
            </Frame.Description>
          </Frame.Header>
          <Frame.Panel className="p-4">
            <Progress
              indeterminate
              size="sm"
              color="primary"
              aria-label={isVi ? "Đang tải Backtest 100 lệnh" : "Loading 100-trade backtest"}
            />
          </Frame.Panel>
        </Frame>
      ) : null}

      {error ? (
        <Frame role="alert" className="shrink-0 border-bear/40">
          <Frame.Panel>
            <Frame.Row>
              <Frame.Media className="text-bear">
                <AlertTriangleIcon className="size-4" aria-hidden="true" />
              </Frame.Media>
              <Frame.Content>
                <Frame.Title>
                  {isVi ? "Không thể tải Backtest 100 lệnh" : "Unable to load 100-trade backtest"}
                </Frame.Title>
                <Frame.Description className="whitespace-normal text-bear">{error}</Frame.Description>
              </Frame.Content>
              {onReload ? (
                <Frame.Actions>
                  <Button variant="outline" size="sm" onClick={onReload}>
                    {isVi ? "Thử lại" : "Retry"}
                  </Button>
                </Frame.Actions>
              ) : null}
            </Frame.Row>
          </Frame.Panel>
        </Frame>
      ) : null}

      {report ? (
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
                    <div className={cn("rounded-xl px-2.5 py-1.5", FROSTED_PANEL_CARD)}>
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Entry</div>
                      <div className="text-[13px] font-semibold text-foreground">{formatPlaybookPrice(selectedTrade.entryPrice, report.decimals)}</div>
                      <div className="text-[10px] text-muted-foreground">{formatSignalClock(selectedTrade.entryTimestamp)}</div>
                    </div>
                    <div className={cn("rounded-xl px-2.5 py-1.5", FROSTED_PANEL_CARD)}>
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Stop Loss</div>
                      <div className="text-[13px] font-semibold text-bear">{formatPlaybookPrice(selectedTrade.stopLoss, report.decimals)}</div>
                      <div className="text-[10px] text-muted-foreground">{selectedTrade.lotSize} lot</div>
                    </div>
                    <div className={cn("rounded-xl px-2.5 py-1.5", FROSTED_PANEL_CARD)}>
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">TP1 · 50%</div>
                      <div className="text-[13px] font-semibold text-bull">{formatPlaybookPrice(selectedTrade.takeProfit1, report.decimals)}</div>
                      <div className="text-[10px] text-muted-foreground">+BE</div>
                    </div>
                    <div className={cn("rounded-xl px-2.5 py-1.5", FROSTED_PANEL_CARD)}>
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">TP2 · 50%</div>
                      <div className="text-[13px] font-semibold text-bull">{formatPlaybookPrice(selectedTrade.takeProfit2, report.decimals)}</div>
                      <div className="text-[10px] text-muted-foreground">{isVi ? "Thoát" : "Exit"} {formatPlaybookPrice(selectedTrade.exitPrice, report.decimals)}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 font-mono tabular-nums">
                    <div className={cn("rounded-xl px-2.5 py-1.5", FROSTED_PANEL_CARD)}>
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{isVi ? "Kết quả" : "Result"}</div>
                      <div className={cn("text-[13px] font-bold", selectedTrade.pnlR >= 0 ? "text-bull" : "text-bear")}>
                        {formatSignedR(selectedTrade.pnlR)}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        {selectedTrade.pnlUsd >= 0 ? "+" : ""}{selectedTrade.pnlUsd.toFixed(2)} USD
                      </div>
                    </div>
                    <div className={cn("rounded-xl px-2.5 py-1.5", FROSTED_PANEL_CARD)}>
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
                    <div className={cn("rounded-xl px-2.5 py-1.5", FROSTED_PANEL_CARD)}>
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
      ) : null}
    </div>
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

  useEffect(() => {
    setTradePage(1);
  }, [report.symbol, report.executionModel]);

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
      <div className="shrink-0 min-w-0 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/80 bg-muted/25 dark:border-white/[0.11] dark:bg-black px-3 py-1 text-[12px]">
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
