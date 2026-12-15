"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangleIcon,
  CandlestickChartIcon,
  ClockIcon,
  CrosshairIcon,
  GitBranchIcon,
  LayersIcon,
} from "lucide-react";
import type { PlaybookTelemetryReport } from "@/lib/playbook";
import { cn } from "@/lib/utils";
import { useTheme } from "@/components/theme-provider";
import { AuroraChart } from "@/components/charts/aurora-chart";
import type { ChartDrawingTool } from "@/components/charts/aurora/drawings";
import { DeskChartFrame } from "@/components/charts/desk-chart-frame";
import { Alert } from "@/components/panelui/alert";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { FROSTED_CARD_SURFACE, FROSTED_PANEL_CHROME } from "@/components/panelui/frosted-surface";
import { Inspector } from "@/components/panelui/inspector";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/panelui/popover";
import {
  metricTone,
  statusToBadgeVariant,
  toPlaybookTradingCandles,
} from "./format";
import { buildPlaybookChartOverlays, type PlaybookChartLayer } from "./playbook-chart-overlays";
import {
  DEFAULT_RIGHT_MARGIN_PRESET,
  chartDensity,
  effectiveVisibleBarsForWidth,
  loadRightMarginPreset,
  rightMarginBarsForWidth,
  type RightMarginPreset,
} from "@/lib/desk/chart-viewport";
import {
  DealingRangeMiniRibbon,
  PlaybookStageQuickStrip,
  PlaybookStageVisual,
} from "./playbook-stage-visuals";
import { signalStatusBadgeVariant, signalStatusShortLabel } from "./signal-status";

const LAYER_OPTIONS: Array<{ id: PlaybookChartLayer; vi: string; en: string }> = [
  { id: "all", vi: "Tất cả", en: "All" },
  { id: "structure", vi: "Cấu trúc", en: "Struct" },
  { id: "poi", vi: "POI", en: "POI" },
  { id: "execution", vi: "Lệnh", en: "Exec" },
];

export const MARKET_READ_MAX_STAGE = 5;

const GATE_META: Record<
  number,
  { vi: string; en: string; visualVi: string; visualEn: string; Icon: typeof GitBranchIcon }
> = {
  1: { vi: "Cấu trúc", en: "Struct", visualVi: "Bản đồ biên độ", visualEn: "Range Map", Icon: GitBranchIcon },
  2: { vi: "Vùng POI", en: "POI", visualVi: "Bản đồ vùng giá", visualEn: "Zone Map", Icon: LayersIcon },
  3: { vi: "Nến", en: "Candle", visualVi: "Cấu trúc nến", visualEn: "Candle Shape", Icon: CandlestickChartIcon },
  4: { vi: "Phiên", en: "Timing", visualVi: "Đồng hồ phiên", visualEn: "Session Clock", Icon: ClockIcon },
  5: { vi: "Setup", en: "Setups", visualVi: "Ma trận setup", visualEn: "Setup Matrix", Icon: CrosshairIcon },
};

function computePlaybookChartViewport(
  width: number,
  expanded: boolean,
  preset: RightMarginPreset,
): { visibleBars: number; extraRightBars: number } {
  if (expanded) {
    return {
      visibleBars: effectiveVisibleBarsForWidth(width, preset),
      extraRightBars: rightMarginBarsForWidth(width, preset),
    };
  }
  const density = chartDensity(width);
  if (density === "phone") {
    return {
      visibleBars: 52,
      extraRightBars: rightMarginBarsForWidth(width, preset),
    };
  }
  if (density === "tablet") {
    return {
      visibleBars: 80,
      extraRightBars: rightMarginBarsForWidth(width, preset),
    };
  }
  const extra = Math.max(34, rightMarginBarsForWidth(width, preset) - 6);
  return {
    visibleBars: 96 + Math.max(0, extra - 38),
    extraRightBars: extra,
  };
}

export function PlaybookFunnelView({
  report,
  isVi,
  isLive = false,
  onOpenPreTrade,
}: {
  report: PlaybookTelemetryReport;
  isVi: boolean;
  isLive?: boolean;
  onOpenPreTrade?: () => void;
}) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme !== "light";
  const [selectedStageNumber, setSelectedStageNumber] = useState<number>(1);
  const [layer, setLayer] = useState<PlaybookChartLayer>("all");
  const [showHistory, setShowHistory] = useState(false);
  const [chartExpanded, setChartExpanded] = useState(false);
  const [chartDrawingToolbarOpen, setChartDrawingToolbarOpen] = useState(false);
  const [chartActiveDrawingTool, setChartActiveDrawingTool] = useState<ChartDrawingTool>("cursor");
  const [chartDrawingCount, setChartDrawingCount] = useState(0);
  const [viewportWidth, setViewportWidth] = useState<number>(1440);
  const [rightMarginPreset, setRightMarginPreset] = useState<RightMarginPreset>(
    DEFAULT_RIGHT_MARGIN_PRESET,
  );

  useEffect(() => {
    setRightMarginPreset(loadRightMarginPreset());
    const onResize = () => {
      setViewportWidth(window.innerWidth);
    };
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const chartViewport = useMemo(
    () => computePlaybookChartViewport(viewportWidth, chartExpanded, rightMarginPreset),
    [viewportWidth, chartExpanded, rightMarginPreset],
  );

  const decimals = report.decimals;
  const structure = report.stage1Structure;
  const position = Math.min(100, Math.max(0, structure.positionInRangePct));
  const tradingCandles = useMemo(() => toPlaybookTradingCandles(report.recentCandles), [report.recentCandles]);
  const latestCandle = tradingCandles.length > 0 ? tradingCandles[tradingCandles.length - 1] : null;
  const overlays = useMemo(
    () =>
      buildPlaybookChartOverlays(report, tradingCandles, isVi, layer, {
        isDark,
        showTerminalHistory: showHistory,
      }),
    [isDark, isVi, layer, report, showHistory, tradingCandles],
  );

  const marketStages = useMemo(
    () => report.stages.filter((s) => s.stageNumber <= MARKET_READ_MAX_STAGE),
    [report.stages],
  );
  const passCount = marketStages.filter((s) => s.status === "pass").length;
  const activeStage =
    marketStages.find((s) => s.stageNumber === selectedStageNumber) ??
    marketStages[0];

  const biasBadgeVariant =
    structure.htfBias === "bullish"
      ? "success"
      : structure.htfBias === "bearish"
        ? "destructive"
        : "outline";

  const countdownTarget = useMemo(
    () => ({
      timeframe: report.timeframe,
      symbol: report.symbol,
      disabled: !isLive,
    }),
    [isLive, report.symbol, report.timeframe],
  );

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-1.5 min-w-0 w-full lg:flex-1 lg:min-h-0 lg:overflow-hidden",
        chartExpanded
          ? "lg:grid-cols-1"
          : "lg:grid-cols-[minmax(0,1fr)_23rem] xl:grid-cols-[minmax(0,1fr)_25.5rem] 2xl:grid-cols-[minmax(0,1fr)_28rem]",
      )}
    >
      {/* Centerpiece: Synchronized PanelUI Chart Frame + Interactive AuroraChart */}
      <DeskChartFrame
        isVi={isVi}
        panelTestId="playbook-chart-panel"
        toolbarTestId="playbook-chart-toolbar"
        className="lg:h-full"
        panelClassName="min-h-[300px] sm:min-h-[380px] lg:min-h-0"
        measureActive={chartActiveDrawingTool === "measure"}
        onToggleMeasure={() =>
          setChartActiveDrawingTool((prev) => (prev === "measure" ? "cursor" : "measure"))
        }
        drawingOpen={chartDrawingToolbarOpen}
        drawingActive={
          chartActiveDrawingTool !== "cursor" && chartActiveDrawingTool !== "measure"
        }
        drawingCount={chartDrawingCount}
        onToggleDrawing={() => setChartDrawingToolbarOpen((v) => !v)}
        expanded={chartExpanded}
        onToggleExpand={() => setChartExpanded((prev) => !prev)}
        expandLabel={
          chartExpanded
            ? isVi
              ? "Hiện bảng 5 tầng"
              : "Show 5-gate rail"
            : isVi
              ? "Mở rộng biểu đồ"
              : "Expand chart"
        }
        expandClassName="hidden lg:inline-flex"
        leftSlot={
          <>
            <span className="font-mono text-xs font-bold tracking-tight text-foreground mr-0.5">
              {report.symbol}·{report.timeframe.toUpperCase()}
            </span>
            {latestCandle ? (
              <Badge
                variant={latestCandle.close >= latestCandle.open ? "success" : "destructive"}
                size="sm"
                className="font-mono text-[11px] font-semibold px-1.5"
              >
                <RollingNumber
                  value={latestCandle.close}
                  format={{
                    minimumFractionDigits: decimals,
                    maximumFractionDigits: decimals,
                    useGrouping: false,
                  }}
                  duration={120}
                />
              </Badge>
            ) : null}
            <Badge variant={biasBadgeVariant} size="sm" className="font-sans text-[11px] font-semibold px-1.5">
              {structure.htfTimeframe.toUpperCase()} {structure.htfBias === "bullish" ? "BULL" : structure.htfBias === "bearish" ? "BEAR" : "FLAT"}
            </Badge>
            <Badge variant={structure.inOteZone ? "success" : "outline"} size="sm" className="font-sans text-[11px] font-medium px-1.5">
              {structure.inOteZone ? "OTE" : structure.zone.toUpperCase()}
            </Badge>
            {structure.lastBreakType !== "NONE" ? (
              <Badge variant="outline" size="sm" className="hidden sm:inline-flex font-mono text-[11px] px-1.5">
                {structure.lastBreakType}
              </Badge>
            ) : null}
            {report.trackedSignal && !report.trackedSignal.isTerminal ? (
              <Badge
                variant={signalStatusBadgeVariant(report.trackedSignal.status)}
                size="sm"
                dot={report.trackedSignal.status === "ACTIVE" || report.trackedSignal.status === "TP1_HIT" ? "pulse" : false}
                className="text-[11px] font-medium px-1.5"
              >
                {signalStatusShortLabel(report.trackedSignal.status, isVi)}
              </Badge>
            ) : null}
          </>
        }
        controlsSlot={
          <div className="flex items-center gap-1 min-w-0 max-w-full overflow-x-auto">
            <ButtonGroup
              aria-label={isVi ? "Lớp biểu đồ Playbook" : "Playbook chart overlays"}
              className="h-9 sm:h-7 rounded-lg border-border/75 bg-background/60 [&:not(:has(>[data-slot=button-group-separator],>[data-slot=button-group]))]:p-0.5 [&:not(:has(>[data-slot=button-group-separator],>[data-slot=button-group]))]:gap-0.5 [&>*]:rounded-md shrink-0"
            >
              {LAYER_OPTIONS.map((option) => (
                <Button
                  key={option.id}
                  type="button"
                  variant="ghost"
                  size="xs"
                  aria-pressed={layer === option.id}
                  onClick={() => setLayer(option.id)}
                  className={cn(
                    "h-8 sm:h-[22px] min-h-0 px-2.5 sm:px-2 text-xs font-medium touch-manipulation",
                    layer === option.id && "text-primary font-semibold",
                  )}
                >
                  {isVi ? option.vi : option.en}
                </Button>
              ))}
            </ButtonGroup>

            {report.trackedSignal?.isTerminal ? (
              <Button
                type="button"
                variant={showHistory ? "secondary" : "ghost"}
                size="xs"
                aria-pressed={showHistory}
                onClick={() => setShowHistory((v) => !v)}
                title={
                  isVi
                    ? "Bật hoặc tắt đường lệnh đã đóng (Tầng 4)"
                    : "Show or hide closed trade rays (Tier 4)"
                }
                className={cn(
                  "h-9 sm:h-7 px-2 rounded-lg border border-border/70 text-[11px] font-medium shrink-0 touch-manipulation",
                  showHistory ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {isVi ? "Lịch sử" : "Hist"}
              </Button>
            ) : null}
          </div>
        }
        footerSlot={
          <footer className="shrink-0 flex items-center justify-between gap-2 border-t border-border/60 bg-card/75 dark:border-white/[0.09] dark:bg-black px-2.5 py-1 min-h-8">
            <DealingRangeMiniRibbon
              low={structure.dealingRangeLow}
              high={structure.dealingRangeHigh}
              eq={structure.equilibrium}
              ote618={structure.ote618}
              ote79={structure.ote79}
              positionPct={position}
              inOteZone={structure.inOteZone}
              decimals={decimals}
            />

            <div className="flex items-center gap-1.5 shrink-0">
              <Badge
                variant={report.stage4Timing.isInKillzone ? "success" : "outline"}
                size="sm"
                dot={report.stage4Timing.isInKillzone ? "pulse" : false}
                className="text-[11px] font-medium"
              >
                {report.stage4Timing.activeKillzoneLabel ?? (isVi ? "Ngoài KZ" : "Out KZ")}
              </Badge>
              <Badge
                variant={report.stage4Timing.hasHighImpactNewsSoon ? "destructive" : "secondary"}
                size="sm"
                className="text-[11px] font-medium"
              >
                {report.stage4Timing.hasHighImpactNewsSoon
                  ? isVi
                    ? "Tin mạnh"
                    : "News!"
                  : isVi
                    ? "Tin sạch"
                    : "Clear"}
              </Badge>
              <span className="hidden md:inline font-mono text-[11px] text-muted-foreground tabular-nums">
                {report.stage4Timing.vnTimeFormatted} · {report.stage4Timing.nyTimeFormatted}
              </span>
            </div>
          </footer>
        }
      >
        <div className="relative h-[clamp(300px,44dvh,380px)] sm:h-[380px] lg:flex-1 lg:min-h-0">
          {tradingCandles.length > 0 ? (
            <AuroraChart
              candles={tradingCandles}
              symbol={report.symbol}
              timeframe={report.timeframe}
              enableDrawingTools={true}
              hideFloatingDrawingTriggers={true}
              drawingToolbarOpen={chartDrawingToolbarOpen}
              onDrawingToolbarOpenChange={setChartDrawingToolbarOpen}
              activeDrawingTool={chartActiveDrawingTool}
              onActiveDrawingToolChange={setChartActiveDrawingTool}
              onDrawingCountChange={setChartDrawingCount}
              boxes={overlays.boxes}
              bands={overlays.bands}
              segments={overlays.segments}
              levels={overlays.levels}
              markers={overlays.markers}
              fitContainerHeight={true}
              height={480}
              visibleBars={chartViewport.visibleBars}
              extraRightBars={chartViewport.extraRightBars}
              decimals={decimals}
              countdownTarget={countdownTarget}
              isDark={isDark}
              paneId={`playbook-${report.symbol}-${report.timeframe}`}
              className="h-full w-full"
            />
          ) : (
            <div className="flex h-full items-center justify-center p-4 text-xs text-muted-foreground">
              {isVi ? "Chưa có dữ liệu nến." : "No closed-bar candles available."}
            </div>
          )}
        </div>
      </DeskChartFrame>

      {/* PanelUI Inspector 5-Gate Live Market Read Dock */}
      {!chartExpanded && activeStage ? (
        <aside
          data-testid="playbook-funnel-dock"
          className="min-h-0 min-w-0 w-full lg:h-full flex flex-col gap-1.5 overflow-hidden"
        >
          <Inspector
            value={String(activeStage.stageNumber)}
            onValueChange={(next) => {
              const num = Number(next);
              if (Number.isFinite(num) && num >= 1 && num <= MARKET_READ_MAX_STAGE) {
                setSelectedStageNumber(num);
              }
            }}
            className="flex-1 min-h-0 w-full flex-col items-stretch gap-1.5"
          >
            <div className={cn("@container/inspector flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden rounded-2xl", FROSTED_CARD_SURFACE)}>
              <Inspector.Panel className="flex-1 min-h-0 min-w-0 w-auto flex flex-col rounded-none border-0 bg-transparent shadow-none ring-0">
                {marketStages.map((stage) => {
                  const meta = GATE_META[stage.stageNumber] ?? GATE_META[1];
                  const GateIcon = meta.Icon;
                  const sectionLabel = isVi
                    ? stage.playbookSection
                    : (stage.playbookSectionEn ?? stage.playbookSection.replace(/^Mục\s*/i, "Sec "));
                  return (
                    <Inspector.Page
                      key={stage.id}
                      value={String(stage.stageNumber)}
                      scrollable={false}
                      className="min-h-0 flex-1 flex flex-col"
                      contentClassName="flex-1 min-h-0 flex flex-col justify-start gap-[clamp(4px,0.7dvh,8px)] px-3.5 py-[clamp(8px,1.1dvh,12px)] max-lg:overflow-visible lg:overflow-y-auto overscroll-contain"
                    >
                      {/* Active Gate Header */}
                      <div className="shrink-0 space-y-1 pb-[clamp(2px,0.5dvh,6px)]">
                        <div className="flex items-center justify-between gap-2 min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <GateIcon className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                            <span className="font-mono text-xs font-bold text-primary shrink-0">
                              0{stage.stageNumber}
                            </span>
                            <span
                              title={
                                isLive
                                  ? isVi
                                    ? "Đang cập nhật theo dữ liệu giá trực tiếp"
                                    : "Live stream connected"
                                  : undefined
                              }
                              className="inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground shrink-0"
                            >
                              <span
                                className={cn(
                                  "size-1.5 rounded-full",
                                  isLive ? "bg-bull" : "bg-primary/70",
                                )}
                                aria-hidden="true"
                              />
                              {sectionLabel}
                            </span>
                          </div>

                          <Badge
                            variant={statusToBadgeVariant(stage.status)}
                            size="sm"
                            className="text-[11px] font-medium shrink-0"
                          >
                            {isVi ? stage.statusLabelVi : stage.statusLabelEn}
                          </Badge>
                        </div>

                        <h2 className="text-sm font-semibold leading-snug text-foreground">
                          {isVi ? stage.titleVi : stage.titleEn}
                        </h2>
                        <p className="text-xs leading-snug text-muted-foreground">
                          {isVi ? stage.questionVi : stage.questionEn}
                        </p>
                      </div>

                      <Inspector.Separator className="my-[clamp(2px,0.5dvh,6px)]" />

                      {/* Gate Visual */}
                      <Inspector.Section className="shrink-0 py-[clamp(2px,0.35dvh,4px)]">
                        <Inspector.SectionTitle className="min-h-5 text-[13px] font-medium text-foreground">
                          {isVi ? meta.visualVi : meta.visualEn}
                        </Inspector.SectionTitle>
                        <Inspector.SectionContent className="gap-1.5 pt-[clamp(3px,0.5dvh,6px)]">
                          <PlaybookStageVisual
                            report={report}
                            stageNumber={stage.stageNumber}
                            isVi={isVi}
                            isLive={isLive}
                          />
                        </Inspector.SectionContent>
                      </Inspector.Section>

                      <Inspector.Separator className="my-[clamp(2px,0.5dvh,6px)]" />

                      {/* Key Levels */}
                      <Inspector.Section className="shrink-0 py-[clamp(2px,0.35dvh,4px)]">
                        <Inspector.SectionTitle className="min-h-5 text-[13px] font-medium text-foreground">
                          {isVi ? "Thông số chính" : "Key Levels"}
                        </Inspector.SectionTitle>
                        <Inspector.SectionContent className="gap-1.5 pt-[clamp(3px,0.5dvh,6px)]">
                          <dl className="grid grid-cols-2 gap-x-3 gap-y-[clamp(4px,0.65dvh,8px)]">
                            {stage.metrics.slice(0, 4).map((item, idx, arr) => (
                              <div
                                key={item.id}
                                title={isVi ? item.subvalueVi : item.subvalueEn}
                                className={cn(
                                  "min-w-0",
                                  arr.length === 3 && idx === 2 && "col-span-2",
                                )}
                              >
                                <dt className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground leading-tight">
                                  {isVi ? item.labelVi : item.labelEn}
                                </dt>
                                <dd
                                  className={cn(
                                    "mt-0.5 font-mono text-xs font-semibold tabular-nums leading-snug break-words",
                                    metricTone(item.tone),
                                  )}
                                >
                                  {item.value}
                                </dd>
                              </div>
                            ))}
                          </dl>
                        </Inspector.SectionContent>
                      </Inspector.Section>

                      <Inspector.Separator className="my-[clamp(2px,0.5dvh,6px)]" />

                      {/* Rule Checks */}
                      <Inspector.Section className="shrink-0 flex flex-col items-stretch py-[clamp(2px,0.35dvh,4px)]">
                        <Inspector.SectionTitle className="shrink-0 min-h-5 text-[13px] font-medium text-foreground">
                          {isVi ? "Kiểm tra chi tiết" : "Rule Checks"}
                        </Inspector.SectionTitle>
                        <Inspector.SectionContent className="flex flex-col pt-[clamp(3px,0.5dvh,6px)]">
                          <PlaybookStageQuickStrip
                            report={report}
                            stageNumber={stage.stageNumber}
                            isVi={isVi}
                          />
                        </Inspector.SectionContent>
                      </Inspector.Section>
                    </Inspector.Page>
                  );
                })}
              </Inspector.Panel>

              {/* Compact Action Footer inside the inspector card */}
              <footer className={cn("shrink-0 border-t border-border/65 dark:border-white/[0.09] px-2.5 py-[clamp(5px,0.7dvh,7px)] flex flex-wrap items-center justify-between gap-1.5 min-w-0", FROSTED_PANEL_CHROME, "dark:bg-transparent")}>
                <Badge
                  variant={passCount === marketStages.length ? "success" : "outline"}
                  size="sm"
                  className="font-mono text-[10.5px] tabular-nums shrink-0"
                >
                  {isVi ? `Đạt ${passCount}/${marketStages.length}` : `Pass ${passCount}/${marketStages.length}`}
                </Badge>

                <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                  {onOpenPreTrade ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={onOpenPreTrade}
                      className="h-9 lg:h-7 px-2.5 lg:px-2 gap-1 text-[11px] font-medium shrink-0 touch-manipulation"
                    >
                      <span>{isVi ? "Cổng Vào Lệnh" : "Pre-Trade Gate"}</span>
                      <span className="font-mono text-[10px] text-primary">
                        {report.topVerdict.totalScore}/9
                      </span>
                    </Button>
                  ) : null}

                  <Popover>
                    <PopoverTrigger
                      render={
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          className="h-9 lg:h-7 gap-1.5 rounded-lg border-warn/35 bg-warn/10 px-2.5 lg:px-2 text-[11px] font-sans font-semibold text-warn hover:not-disabled:bg-warn/18 shrink-0 touch-manipulation"
                        >
                          <AlertTriangleIcon className="size-3 shrink-0" aria-hidden="true" />
                          <span>{isVi ? "Lỗi hay gặp" : "Common Miss"}</span>
                        </Button>
                      }
                    />
                    <PopoverContent
                      side="left"
                      align="end"
                      collisionPadding={12}
                      className="w-[min(20rem,calc(100vw-1.5rem))] p-3 space-y-2.5 text-xs"
                    >
                      <div className="font-semibold text-[13px] text-foreground">
                        {isVi ? activeStage.questionVi : activeStage.questionEn}
                      </div>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {isVi ? activeStage.verdictVi : activeStage.verdictEn}
                      </p>
                      <Alert tone="warning" variant="plain">
                        <Alert.Icon />
                        <Alert.Title className="text-xs">
                          {isVi ? "Lỗi hay gặp ở tầng này" : "Common miss on this gate"}
                        </Alert.Title>
                        <Alert.Description className="text-xs leading-snug">
                          {isVi
                            ? `${activeStage.commonMistakeVi} ${activeStage.fixAdviceVi}`
                            : `${activeStage.commonMistakeEn} ${activeStage.fixAdviceEn}`}
                        </Alert.Description>
                      </Alert>
                    </PopoverContent>
                  </Popover>
                </div>
              </footer>
            </div>

            {/* Bottom Sidebar Navigation Dock: 5 Market-Read Gates */}
            <Inspector.Rail
              aria-label={isVi ? "5 tầng đọc thị trường Price Action" : "5 Price Action market read gates"}
              className={cn("w-full flex-row justify-between rounded-2xl px-1.5 py-1.5 gap-1", FROSTED_CARD_SURFACE)}
            >
              {marketStages.map((stage) => {
                const meta = GATE_META[stage.stageNumber] ?? GATE_META[1];
                const GateIcon = meta.Icon;
                const isSelected = stage.stageNumber === activeStage.stageNumber;
                const dotTone =
                  stage.status === "pass"
                    ? "bg-bull"
                    : stage.status === "warn"
                      ? "bg-warn"
                      : "bg-bear";
                return (
                  <Inspector.Tab
                    key={stage.id}
                    value={String(stage.stageNumber)}
                    label={`0${stage.stageNumber} · ${isVi ? meta.vi : meta.en} (${isVi ? stage.statusLabelVi : stage.statusLabelEn})`}
                    className={cn(
                      "min-h-11 lg:min-h-9 h-auto w-auto px-2 rounded-xl relative gap-1.5 touch-manipulation",
                      isSelected ? "flex-[1.6]" : "flex-1",
                    )}
                  >
                    <GateIcon className="size-4 shrink-0" aria-hidden="true" />
                    <span className="font-mono text-[11px] font-semibold leading-none">
                      0{stage.stageNumber}
                    </span>
                    {isSelected ? (
                      <span className="text-[11px] font-medium truncate">
                        {isVi ? meta.vi : meta.en}
                      </span>
                    ) : null}
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute bottom-1 right-1 size-1.5 rounded-full ring-1 ring-background",
                        dotTone,
                      )}
                    />
                  </Inspector.Tab>
                );
              })}
            </Inspector.Rail>
          </Inspector>
        </aside>
      ) : null}
    </div>
  );
}
