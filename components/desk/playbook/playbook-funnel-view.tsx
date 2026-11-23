"use client";

import { useMemo, useState } from "react";
import {
  ActivityIcon,
  AlertTriangleIcon,
  AwardIcon,
  CandlestickChartIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  CrosshairIcon,
  GitBranchIcon,
  LayersIcon,
  Maximize2Icon,
  Minimize2Icon,
  ScaleIcon,
} from "lucide-react";
import type { PlaybookTelemetryReport } from "@/lib/playbook";
import { cn } from "@/lib/utils";
import { AuroraChart } from "@/components/charts/aurora-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  metricTone,
  statusToBadgeVariant,
  toPlaybookTradingCandles,
} from "./format";
import { buildPlaybookChartOverlays, type PlaybookChartLayer } from "./playbook-chart-overlays";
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

const GATE_META: Record<
  number,
  { vi: string; en: string; Icon: typeof GitBranchIcon }
> = {
  1: { vi: "Cấu trúc", en: "Struct", Icon: GitBranchIcon },
  2: { vi: "Vùng POI", en: "POI", Icon: LayersIcon },
  3: { vi: "Nến", en: "Candle", Icon: CandlestickChartIcon },
  4: { vi: "Phiên", en: "Timing", Icon: ClockIcon },
  5: { vi: "Setup", en: "Setups", Icon: CrosshairIcon },
  6: { vi: "Điểm A+", en: "Score", Icon: AwardIcon },
  7: { vi: "Rủi ro", en: "Sizing", Icon: ScaleIcon },
  8: { vi: "Audit", en: "Audit", Icon: ActivityIcon },
};

export function PlaybookFunnelView({
  report,
  isVi,
  isLive = false,
}: {
  report: PlaybookTelemetryReport;
  isVi: boolean;
  isLive?: boolean;
}) {
  const [selectedStageNumber, setSelectedStageNumber] = useState<number>(1);
  const [layer, setLayer] = useState<PlaybookChartLayer>("all");
  const [chartExpanded, setChartExpanded] = useState(false);

  const decimals = report.decimals;
  const structure = report.stage1Structure;
  const position = Math.min(100, Math.max(0, structure.positionInRangePct));
  const tradingCandles = useMemo(() => toPlaybookTradingCandles(report.recentCandles), [report.recentCandles]);
  const overlays = useMemo(
    () => buildPlaybookChartOverlays(report, tradingCandles, isVi, layer),
    [isVi, layer, report, tradingCandles],
  );

  const passCount = report.stages.filter((s) => s.status === "pass").length;
  const activeStage =
    report.stages.find((s) => s.stageNumber === selectedStageNumber) ??
    report.stages[0];
  const activeMeta = activeStage ? (GATE_META[activeStage.stageNumber] ?? GATE_META[1]) : GATE_META[1];
  const ActiveGateIcon = activeMeta.Icon;

  const biasBadgeVariant =
    structure.htfBias === "bullish"
      ? "success"
      : structure.htfBias === "bearish"
        ? "destructive"
        : "outline";

  const stepStage = (delta: -1 | 1) => {
    setSelectedStageNumber((prev) => {
      const next = prev + delta;
      if (next < 1) return report.stages.length || 8;
      if (next > (report.stages.length || 8)) return 1;
      return next;
    });
  };

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-1.5 min-w-0 w-full lg:flex-1 lg:min-h-0 lg:overflow-hidden",
        chartExpanded
          ? "lg:grid-cols-1"
          : "lg:grid-cols-[minmax(0,1fr)_19.5rem] xl:grid-cols-[minmax(0,1fr)_21rem]",
      )}
    >
      {/* Centerpiece: Full-bleed Interactive Price Action Canvas with Floating Edge HUD */}
      <section
        data-testid="playbook-chart-panel"
        className="min-w-0 w-full lg:h-full lg:min-h-0 flex flex-col rounded-2xl border border-border/80 bg-background overflow-hidden"
      >
        <div className="relative flex flex-col lg:flex-1 lg:min-h-0 overflow-hidden bg-background">
          {/* Mobile header strip (< sm) prevents Telemetry Pill and Layer Switcher from colliding over candles; sm+ floats at top */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-border/50 bg-background/95 px-2 py-1.5 sm:pointer-events-none sm:absolute sm:inset-x-2 sm:top-2 sm:z-10 sm:flex-nowrap sm:border-0 sm:bg-transparent sm:p-0">
            {/* Top-left Floating Telemetry Pill */}
            <div className="pointer-events-auto inline-flex flex-wrap items-center gap-1 rounded-lg border border-border/60 bg-background/78 backdrop-blur-sm px-2 py-1 min-w-0">
              <span className="font-mono text-[11px] font-bold tracking-tight text-foreground">
                {report.symbol}·{report.timeframe.toUpperCase()}
              </span>
              <Badge variant={biasBadgeVariant} size="sm" className="font-mono text-[10px] px-1.5 py-0">
                {structure.htfTimeframe.toUpperCase()} {structure.htfBias === "bullish" ? "BULL" : structure.htfBias === "bearish" ? "BEAR" : "FLAT"}
              </Badge>
              <Badge variant={structure.inOteZone ? "success" : "outline"} size="sm" className="font-mono text-[10px] px-1.5 py-0">
                {structure.inOteZone ? "OTE" : structure.zone.toUpperCase()}
              </Badge>
              {structure.lastBreakType !== "NONE" ? (
                <Badge variant="outline" size="sm" className="hidden sm:inline-flex font-mono text-[10px] px-1.5 py-0">
                  {structure.lastBreakType}
                </Badge>
              ) : null}
              {report.trackedSignal ? (
                <Badge
                  variant={signalStatusBadgeVariant(report.trackedSignal.status)}
                  size="sm"
                  dot={report.trackedSignal.status === "ACTIVE" || report.trackedSignal.status === "TP1_HIT" ? "pulse" : false}
                  className="font-mono text-[10px] px-1.5 py-0"
                >
                  {signalStatusShortLabel(report.trackedSignal.status, isVi)}
                </Badge>
              ) : null}
            </div>

            {/* Top-right Floating Layer Switcher + Expand Button */}
            <div className="flex items-center gap-1 shrink-0">
              <div
                role="group"
                aria-label={isVi ? "Lớp biểu đồ Playbook" : "Playbook chart overlays"}
                className="pointer-events-auto flex items-center gap-0.5 rounded-lg border border-border/60 bg-background/78 backdrop-blur-sm p-0.5"
              >
                {LAYER_OPTIONS.map((option) => {
                  const active = layer === option.id;
                  return (
                    <Button
                      key={option.id}
                      variant="ghost"
                      size="xs"
                      aria-pressed={active}
                      onClick={() => setLayer(option.id)}
                      className={cn(
                        "h-6 px-2 text-[11px] font-mono rounded-md border transition-colors touch-manipulation",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75",
                        active
                          ? "border-primary/45 bg-primary/18 text-primary font-semibold hover:not-disabled:bg-primary/24 hover:not-disabled:text-primary"
                          : "border-transparent text-muted-foreground hover:not-disabled:text-foreground hover:not-disabled:bg-muted/40",
                      )}
                    >
                      {isVi ? option.vi : option.en}
                    </Button>
                  );
                })}
              </div>

              <Button
                variant="outline"
                size="icon-xs"
                aria-pressed={chartExpanded}
                aria-label={
                  chartExpanded
                    ? isVi
                      ? "Hiện bảng 8 tầng"
                      : "Show 8-gate rail"
                    : isVi
                      ? "Mở rộng biểu đồ"
                      : "Expand chart"
                }
                title={
                  chartExpanded
                    ? isVi
                      ? "Hiện bảng 8 tầng"
                      : "Show 8-gate rail"
                    : isVi
                      ? "Mở rộng biểu đồ"
                      : "Expand chart"
                }
                onClick={() => setChartExpanded((prev) => !prev)}
                className="pointer-events-auto hidden lg:inline-flex size-7 bg-background/78 backdrop-blur-sm border-border/60 text-muted-foreground hover:not-disabled:text-foreground touch-manipulation"
              >
                {chartExpanded ? (
                  <Minimize2Icon className="size-3.5" aria-hidden="true" />
                ) : (
                  <Maximize2Icon className="size-3.5" aria-hidden="true" />
                )}
              </Button>
            </div>
          </div>

          <div className="relative h-[280px] sm:h-[380px] lg:h-full lg:flex-1 lg:min-h-0">

          {tradingCandles.length > 0 ? (
            <AuroraChart
              candles={tradingCandles}
              boxes={overlays.boxes}
              bands={overlays.bands}
              levels={overlays.levels}
              markers={overlays.markers}
              fitContainerHeight={true}
              height={480}
              visibleBars={76}
              extraRightBars={12}
              decimals={decimals}
              paneId={`playbook-${report.symbol}-${report.timeframe}`}
              className="h-full w-full"
            />
          ) : (
            <div className="flex h-full items-center justify-center p-4 text-xs text-muted-foreground">
              {isVi ? "Chưa có dữ liệu nến." : "No closed-bar candles available."}
            </div>
          )}
          </div>
        </div>

        {/* Slim Bottom Instrument Strip (~32px) */}
        <footer className="shrink-0 flex items-center justify-between gap-2 border-t border-border/60 bg-card/70 px-2.5 py-1 min-h-8">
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
              className="font-mono text-[10px]"
            >
              {report.stage4Timing.activeKillzoneLabel ?? (isVi ? "Ngoài KZ" : "Out KZ")}
            </Badge>
            <Badge
              variant={report.stage4Timing.hasHighImpactNewsSoon ? "destructive" : "secondary"}
              size="sm"
              className="font-mono text-[10px]"
            >
              {report.stage4Timing.hasHighImpactNewsSoon
                ? isVi
                  ? "Tin mạnh"
                  : "News!"
                : isVi
                  ? "Tin sạch"
                  : "Clear"}
            </Badge>
            <span className="hidden md:inline font-mono text-[10px] text-muted-foreground tabular-nums">
              {report.stage4Timing.vnTimeFormatted} · {report.stage4Timing.nyTimeFormatted}
            </span>
          </div>
        </footer>
      </section>

      {/* Redesigned Sleek Single-Container 8-Gate Inspector Dock */}
      {!chartExpanded && activeStage ? (
        <aside
          data-testid="playbook-funnel-dock"
          className="min-h-0 min-w-0 w-full lg:h-full flex flex-col rounded-2xl border border-border/80 bg-card/90 overflow-hidden"
        >
          {/* Compact Top Stepper + Active Stage Header */}
          <header className="shrink-0 border-b border-border/55 px-3 py-2.5 space-y-2.5">
            {/* 8-Gate Micro-Stepper (replaces bulky side rail + bottom LED bar) */}
            <div
              role="tablist"
              aria-label={isVi ? "8 tầng lọc Price Action" : "8 Price Action decision gates"}
              className="grid grid-cols-8 gap-1"
            >
              {report.stages.map((stage) => {
                const active = stage.stageNumber === activeStage.stageNumber;
                const meta = GATE_META[stage.stageNumber] ?? GATE_META[1];
                const barTone =
                  stage.status === "pass"
                    ? "bg-bull"
                    : stage.status === "warn"
                      ? "bg-warn"
                      : "bg-bear";
                return (
                  <button
                    key={stage.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    title={`0${stage.stageNumber} · ${isVi ? meta.vi : meta.en} (${isVi ? stage.statusLabelVi : stage.statusLabelEn})`}
                    onClick={() => setSelectedStageNumber(stage.stageNumber)}
                    className={cn(
                      "group relative flex h-7 flex-col items-center justify-center gap-0.5 rounded-lg border transition-colors touch-manipulation",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
                      active
                        ? "border-primary/55 bg-primary/14 text-primary"
                        : "border-border/45 bg-background/45 text-muted-foreground hover:border-border hover:text-foreground",
                    )}
                  >
                    <span className="font-mono text-[10px] font-semibold leading-none tabular-nums">
                      {stage.stageNumber}
                    </span>
                    <span
                      className={cn(
                        "h-[2px] w-3.5 rounded-full transition-opacity",
                        barTone,
                        active ? "opacity-100" : "opacity-65 group-hover:opacity-95",
                      )}
                    />
                  </button>
                );
              })}
            </div>

            {/* Active Gate Title + Status Badge (untruncated wrapping, zero clipping) */}
            <div className="space-y-1 min-w-0">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <ActiveGateIcon className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                  <span className="font-mono text-[10px] font-bold text-primary shrink-0">
                    0{activeStage.stageNumber}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-wider text-muted-foreground shrink-0">
                    <span
                      className={cn(
                        "size-1.5 rounded-full",
                        isLive ? "bg-bull motion-safe:animate-pulse" : "bg-primary/70",
                      )}
                      aria-hidden="true"
                    />
                    {isLive ? "LIVE" : activeStage.playbookSection}
                  </span>
                </div>

                <Badge
                  variant={statusToBadgeVariant(activeStage.status)}
                  size="sm"
                  className="font-mono text-[9.5px] shrink-0"
                >
                  {isVi ? activeStage.statusLabelVi : activeStage.statusLabelEn}
                </Badge>
              </div>

              <h2 className="text-[12.5px] font-semibold leading-snug text-foreground">
                {isVi ? activeStage.titleVi : activeStage.titleEn}
              </h2>
              <p className="text-[11px] leading-snug text-muted-foreground">
                {isVi ? activeStage.questionVi : activeStage.questionEn}
              </p>
            </div>
          </header>

          {/* Scrollable Telemetry Body (strict overflow-x-hidden, flat hairline hierarchy) */}
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-3 py-2.5 space-y-3">
            {/* Live Schematic */}
            <PlaybookStageVisual
              report={report}
              stageNumber={activeStage.stageNumber}
              isVi={isVi}
              isLive={isLive}
            />

            {/* Flat Hairline Key-Value Telemetry Strip */}
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2 border-y border-border/45 py-2">
              {activeStage.metrics.slice(0, 4).map((item, idx, arr) => (
                <div
                  key={item.id}
                  title={isVi ? item.subvalueVi : item.subvalueEn}
                  className={cn(
                    "min-w-0",
                    arr.length === 3 && idx === 2 && "col-span-2",
                  )}
                >
                  <dt className="text-[9.5px] uppercase tracking-wider text-muted-foreground leading-tight">
                    {isVi ? item.labelVi : item.labelEn}
                  </dt>
                  <dd
                    className={cn(
                      "mt-0.5 font-mono text-[11px] font-semibold tabular-nums leading-snug break-words",
                      metricTone(item.tone),
                    )}
                  >
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>

            {/* Stage Breakdown Rows */}
            <PlaybookStageQuickStrip
              report={report}
              stageNumber={activeStage.stageNumber}
              isVi={isVi}
            />
          </div>

          {/* Slim Sticky Footer: Step Navigation + Pass Count + Sec 13 Tip Popover */}
          <footer className="shrink-0 border-t border-border/55 bg-background/40 px-2.5 py-1.5 flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-1 min-w-0">
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={() => stepStage(-1)}
                aria-label={isVi ? "Tầng trước" : "Previous gate"}
                className="size-6 rounded-md text-muted-foreground hover:not-disabled:text-foreground"
              >
                <ChevronLeftIcon className="size-3.5" aria-hidden="true" />
              </Button>
              <span className="font-mono text-[10px] font-semibold text-foreground tabular-nums px-1">
                {passCount}/{report.stages.length}
              </span>
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={() => stepStage(1)}
                aria-label={isVi ? "Tầng tiếp theo" : "Next gate"}
                className="size-6 rounded-md text-muted-foreground hover:not-disabled:text-foreground"
              >
                <ChevronRightIcon className="size-3.5" aria-hidden="true" />
              </Button>
            </div>

            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 rounded-md border border-warn/35 bg-warn/10 px-2 py-1 text-[10px] font-mono font-medium text-warn hover:bg-warn/16 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warn/60"
                >
                  <AlertTriangleIcon className="size-3 shrink-0" aria-hidden="true" />
                  <span>{isVi ? "Mục 13 · Lỗi" : "Sec 13 · Tip"}</span>
                </button>
              </PopoverTrigger>
              <PopoverContent side="left" align="end" className="w-72 p-3 space-y-2 text-xs">
                <div className="font-semibold text-foreground">
                  {isVi ? activeStage.questionVi : activeStage.questionEn}
                </div>
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  {isVi ? activeStage.verdictVi : activeStage.verdictEn}
                </p>
                <div className="rounded-lg border border-warn/30 bg-warn/8 p-2 text-[11px] leading-snug text-foreground/90">
                  <span className="font-semibold text-warn">
                    {isVi ? "Lỗi (Mục 13): " : "Miss (Sec 13): "}
                  </span>
                  {isVi
                    ? `${activeStage.commonMistakeVi} ${activeStage.fixAdviceVi}`
                    : `${activeStage.commonMistakeEn} ${activeStage.fixAdviceEn}`}
                </div>
              </PopoverContent>
            </Popover>
          </footer>
        </aside>
      ) : null}
    </div>
  );
}
