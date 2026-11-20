"use client";

import { useMemo, useState } from "react";
import { Maximize2Icon, Minimize2Icon } from "lucide-react";
import type { PlaybookTelemetryReport } from "@/lib/playbook";
import { cn } from "@/lib/utils";
import { AuroraChart } from "@/components/charts/aurora-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Card } from "@/components/panelui/card";
import { Frame } from "@/components/panelui/frame";
import { RangeMeter } from "@/components/panelui/range-meter";
import {
  formatPlaybookPrice,
  metricTone,
  statusToBadgeVariant,
  toPlaybookTradingCandles,
} from "./format";
import { buildPlaybookChartOverlays, type PlaybookChartLayer } from "./playbook-chart-overlays";
import { signalStatusBadgeVariant, signalStatusShortLabel } from "./signal-status";

const LAYER_OPTIONS: Array<{ id: PlaybookChartLayer; vi: string; en: string }> = [
  { id: "all", vi: "Tất cả", en: "All" },
  { id: "structure", vi: "Cấu trúc", en: "Struct" },
  { id: "poi", vi: "POI", en: "POI" },
  { id: "execution", vi: "Lệnh", en: "Exec" },
];

export function PlaybookFunnelView({
  report,
  isVi,
}: {
  report: PlaybookTelemetryReport;
  isVi: boolean;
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

  const activeStage =
    report.stages.find((stage) => stage.stageNumber === selectedStageNumber) ?? report.stages[0];

  const meterColor = useMemo(() => {
    if (structure.inOteZone) return "success" as const;
    if (structure.zone === "equilibrium") return "warning" as const;
    if (
      (structure.htfBias === "bullish" && structure.zone === "discount") ||
      (structure.htfBias === "bearish" && structure.zone === "premium")
    ) {
      return "success" as const;
    }
    return "primary" as const;
  }, [structure.htfBias, structure.inOteZone, structure.zone]);

  const biasBadgeVariant =
    structure.htfBias === "bullish"
      ? "success"
      : structure.htfBias === "bearish"
        ? "destructive"
        : "outline";

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-2 min-w-0 w-full lg:flex-1 lg:min-h-0",
        chartExpanded
          ? "lg:grid-cols-1"
          : "lg:grid-cols-[minmax(0,1fr)_22.5rem] xl:grid-cols-[minmax(0,1fr)_24.5rem] 2xl:grid-cols-[minmax(0,1fr)_26.5rem]",
      )}
    >
      {/* Primary Region: Full-height interactive Price Action Chart */}
      <Frame
        variant="band"
        data-testid="playbook-chart-panel"
        className="min-w-0 w-full lg:h-full lg:min-h-0 flex flex-col rounded-2xl"
      >
        <Frame.Header className="py-1.5 px-2.5 sm:px-3 shrink-0 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <Frame.Title className="text-xs font-semibold">
              {report.symbol} · {report.timeframe.toUpperCase()}
            </Frame.Title>
            <Badge variant={biasBadgeVariant} size="sm" className="font-mono">
              {structure.htfTimeframe.toUpperCase()} {structure.htfBias.toUpperCase()}
            </Badge>
            <Badge variant={structure.inOteZone ? "success" : "outline"} size="sm" className="font-mono">
              {structure.inOteZone ? "OTE 0.618–0.79" : structure.zone.toUpperCase()}
            </Badge>
            {structure.lastBreakType !== "NONE" ? (
              <Badge variant="outline" size="sm" className="hidden sm:inline-flex font-mono">
                {structure.lastBreakType}
              </Badge>
            ) : null}
            {report.trackedSignal ? (
              <Badge
                variant={signalStatusBadgeVariant(report.trackedSignal.status)}
                size="sm"
                dot={report.trackedSignal.status === "ACTIVE" || report.trackedSignal.status === "TP1_HIT" ? "pulse" : false}
                className="font-mono"
              >
                {signalStatusShortLabel(report.trackedSignal.status, isVi)}
              </Badge>
            ) : null}
          </div>

          <Frame.Action className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto justify-between sm:justify-end">
            <div
              role="group"
              aria-label={isVi ? "Lớp biểu đồ Playbook" : "Playbook chart overlays"}
              className="flex flex-wrap items-center gap-0.5 rounded-lg border border-border/60 bg-muted/50 dark:bg-white/[0.03] p-0.5"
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
                      "min-h-8 pointer-fine:min-h-0 pointer-fine:h-6 px-2 text-[11px] rounded-md border transition-colors touch-manipulation",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75",
                      active
                        ? "border-primary/40 bg-primary/15 text-primary font-semibold hover:not-disabled:bg-primary/20 hover:not-disabled:text-primary"
                        : "border-transparent text-muted-foreground hover:not-disabled:text-foreground hover:not-disabled:bg-background/70"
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
              className="hidden lg:inline-flex size-7 text-muted-foreground hover:not-disabled:text-foreground touch-manipulation"
            >
              {chartExpanded ? (
                <Minimize2Icon className="size-3.5" aria-hidden="true" />
              ) : (
                <Maximize2Icon className="size-3.5" aria-hidden="true" />
              )}
            </Button>
          </Frame.Action>
        </Frame.Header>

        <Frame.Panel className="h-[250px] sm:h-[320px] lg:h-auto lg:flex-1 lg:min-h-0 relative overflow-hidden p-0 bg-background">
          {tradingCandles.length > 0 ? (
            <AuroraChart
              candles={tradingCandles}
              boxes={overlays.boxes}
              bands={overlays.bands}
              levels={overlays.levels}
              markers={overlays.markers}
              fitContainerHeight={true}
              height={420}
              visibleBars={72}
              extraRightBars={10}
              decimals={decimals}
              paneId={`playbook-${report.symbol}-${report.timeframe}`}
              className="h-full w-full"
            />
          ) : (
            <div className="flex h-full items-center justify-center p-4 text-xs text-muted-foreground">
              {isVi ? "Chưa có dữ liệu nến để vẽ biểu đồ." : "No closed-bar candles available for chart."}
            </div>
          )}
        </Frame.Panel>

        <Frame.Footer className="py-1.5 px-2.5 sm:px-3 shrink-0 flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-1.5 sm:gap-x-3 text-[11px]">
          <div className="flex items-center justify-between sm:justify-start gap-2.5 min-w-0 w-full sm:w-auto">
            <span
              className="font-mono text-[10px] text-muted-foreground truncate"
              title={isVi ? structure.zoneRecommendationVi : structure.zoneRecommendationEn}
            >
              DR {formatPlaybookPrice(structure.dealingRangeLow, decimals)} · EQ{" "}
              <span className="text-foreground font-semibold">{formatPlaybookPrice(structure.equilibrium, decimals)}</span> ·{" "}
              {formatPlaybookPrice(structure.dealingRangeHigh, decimals)}
            </span>
            <Badge
              variant={meterColor === "success" ? "success" : meterColor === "warning" ? "warning" : "outline"}
              size="sm"
              className="sm:hidden font-mono shrink-0"
            >
              {position.toFixed(0)}%
            </Badge>
            <div className="hidden sm:flex items-center gap-1.5 w-32 lg:w-36 shrink-0">
              <RangeMeter.Label className="sr-only">
                {isVi ? "Vị trí trong dealing range" : "Position in the dealing range"}
              </RangeMeter.Label>
              <RangeMeter
                min={0}
                max={100}
                value={position}
                marker={50}
                ticks={11}
                color={meterColor}
                label={isVi ? "Vị trí trong dealing range" : "Position in the dealing range"}
                valueText={`${position.toFixed(0)}%`}
                formatValue={(value) => `${Math.round(value)}%`}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Badge
              variant={report.stage4Timing.isInKillzone ? "success" : "outline"}
              size="sm"
              dot={report.stage4Timing.isInKillzone ? "pulse" : false}
            >
              {report.stage4Timing.activeKillzoneLabel ?? (isVi ? "Ngoài KZ" : "Outside KZ")}
            </Badge>
            <Badge variant={report.stage4Timing.hasHighImpactNewsSoon ? "destructive" : "secondary"} size="sm">
              {report.stage4Timing.hasHighImpactNewsSoon
                ? isVi
                  ? "Có tin mạnh"
                  : "High-impact news"
                : isVi
                  ? "Đường tin sạch"
                  : "News clear"}
            </Badge>
            <span className="hidden sm:inline font-mono text-[10px] text-muted-foreground whitespace-nowrap">
              {report.stage4Timing.vnTimeFormatted} · {report.stage4Timing.nyTimeFormatted}
            </span>
          </div>
        </Frame.Footer>
      </Frame>

      {/* Secondary Region: Compact 8-Gate Navigator + Active Gate Detail */}
      {!chartExpanded ? (
        <aside className="flex flex-col gap-2 min-h-0 min-w-0 w-full lg:h-full">
          <Frame className="shrink-0 min-w-0 w-full overflow-hidden rounded-2xl">
            <Frame.Header className="py-1.5 px-3 shrink-0 min-w-0">
              <Frame.Title className="text-xs truncate">{isVi ? "8 tầng lọc quyết định" : "8 decision gates"}</Frame.Title>
              <Frame.Action className="font-mono text-[11px] shrink-0">
                {report.stages.filter((s) => s.status === "pass").length}/8 {isVi ? "đạt" : "pass"}
              </Frame.Action>
            </Frame.Header>
            <Frame.Panel className="p-1.5 rounded-t-xl min-w-0">
              <div className="grid grid-cols-2 gap-1 min-w-0 [&>*]:min-w-0">
                {report.stages.map((stage) => {
                  const selected = activeStage?.stageNumber === stage.stageNumber;
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      onClick={() => setSelectedStageNumber(stage.stageNumber)}
                      aria-pressed={selected}
                      className={cn(
                        "group flex w-full min-w-0 overflow-hidden items-center justify-between gap-1 rounded-lg border px-1.5 sm:px-2 py-1.5 text-left transition-colors min-h-10 pointer-fine:min-h-0 touch-manipulation",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75",
                        selected
                          ? "border-primary/50 bg-primary/12 text-foreground"
                          : "border-border/60 bg-background/60 text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                      )}
                    >
                      <span className="flex items-center gap-1.5 min-w-0 flex-1">
                        <span
                          className={cn(
                            "flex size-4.5 shrink-0 items-center justify-center rounded border font-mono text-[10px] font-semibold",
                            selected
                              ? "border-primary/50 bg-primary/15 text-primary"
                              : "border-border/80 bg-background text-foreground/80",
                          )}
                        >
                          {stage.stageNumber}
                        </span>
                        <span className="text-[11px] font-medium leading-tight truncate">
                          {isVi ? stage.titleVi : stage.titleEn}
                        </span>
                      </span>
                      <Badge
                        variant={statusToBadgeVariant(stage.status)}
                        size="sm"
                        className="shrink-0 font-mono px-1 py-0 text-[9px]"
                      >
                        {stage.status === "pass"
                          ? isVi
                            ? "ĐẠT"
                            : "PASS"
                          : stage.status === "warn"
                            ? isVi
                              ? "CHỜ"
                              : "WAIT"
                            : isVi
                              ? "LỖI"
                              : "FAIL"}
                      </Badge>
                    </button>
                  );
                })}
              </div>
            </Frame.Panel>
          </Frame>

          {activeStage ? (
            <Card size="sm" as="article" className="min-w-0 w-full overflow-hidden lg:flex-1 lg:min-h-0 flex flex-col rounded-2xl shadow-none">
              <Card.Header className="py-2 px-3 shrink-0">
                <div className="font-mono text-[10px] text-muted-foreground">
                  {isVi ? `Tầng ${activeStage.stageNumber}` : `Stage ${activeStage.stageNumber}`} · {activeStage.playbookSection}
                </div>
                <Card.Title as="h2" className="text-sm">
                  {isVi ? activeStage.titleVi : activeStage.titleEn}
                </Card.Title>
                <Card.Description className="text-xs">
                  {isVi ? activeStage.questionVi : activeStage.questionEn}
                </Card.Description>
                <Card.Action>
                  <Badge variant={statusToBadgeVariant(activeStage.status)} size="sm">
                    {isVi ? activeStage.statusLabelVi : activeStage.statusLabelEn}
                  </Badge>
                </Card.Action>
              </Card.Header>

              <Card.Content className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto scrollbar-thin px-3 pb-2 space-y-2.5 min-w-0">
                <p className="text-xs leading-relaxed text-foreground">
                  {isVi ? activeStage.verdictVi : activeStage.verdictEn}
                </p>

                <dl className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 min-w-0">
                  {activeStage.metrics.map((item) => (
                    <div key={item.id} className="min-w-0 rounded-lg border border-border/60 bg-muted/25 px-2.5 py-1.5">
                      <dt className="text-[10px] text-muted-foreground">
                        {isVi ? item.labelVi : item.labelEn}
                      </dt>
                      <dd className={cn("font-mono text-xs font-semibold tabular-nums break-words", metricTone(item.tone))}>
                        {item.value}
                      </dd>
                      {(isVi ? item.subvalueVi : item.subvalueEn) ? (
                        <p className="text-[10px] text-muted-foreground leading-snug break-words">
                          {isVi ? item.subvalueVi : item.subvalueEn}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </dl>

                {activeStage.stageNumber === 1 ? (
                  <Frame variant="plain">
                    <Frame.Header className="px-0 pb-1 pt-0">
                      <Frame.Title className="text-[11px]">
                        {isVi ? "Checklist phá vỡ cấu trúc" : "Structure break checklist"}
                      </Frame.Title>
                    </Frame.Header>
                    <Frame.Panel className="rounded-xl">
                      {report.stage1Structure.structureChecklist.map((item) => (
                        <Frame.Row key={item.id} className="px-2.5 py-1.5">
                          <Frame.Content>
                            <Frame.Title className="text-[11px] font-normal whitespace-normal">
                              {isVi ? item.questionVi : item.questionEn}
                            </Frame.Title>
                          </Frame.Content>
                          <Frame.Actions>
                            <Badge variant={item.passed ? "success" : "warning"} size="sm">
                              {item.passed ? (isVi ? "Đạt" : "Yes") : (isVi ? "Chưa" : "No")}
                            </Badge>
                          </Frame.Actions>
                        </Frame.Row>
                      ))}
                    </Frame.Panel>
                  </Frame>
                ) : null}

                {activeStage.stageNumber === 2 ? (
                  <Frame variant="plain">
                    <Frame.Header className="px-0 pb-1 pt-0">
                      <Frame.Title className="text-[11px]">
                        {isVi ? "Vùng POI đang hoạt động (tối đa 7)" : "Active POI zones (max 7)"}
                      </Frame.Title>
                    </Frame.Header>
                    <Frame.Panel className="rounded-xl">
                      {report.stage2Poi.activeZones.slice(0, 7).map((zone) => (
                        <Frame.Row key={zone.id} className="px-2.5 py-1.5">
                          <Frame.Content>
                            <Frame.Title className="text-[11px]">{isVi ? zone.labelVi : zone.labelEn}</Frame.Title>
                            <Frame.Description className="text-[10px]">
                              {isVi ? zone.noteVi : zone.noteEn}
                            </Frame.Description>
                          </Frame.Content>
                          <Frame.Actions className="font-mono text-[10px] text-muted-foreground">
                            <span>{formatPlaybookPrice(zone.midpoint, decimals)}</span>
                            <Badge
                              variant={zone.freshnessScore >= 2 ? "success" : zone.freshnessScore === 1 ? "warning" : "outline"}
                              size="sm"
                            >
                              {isVi ? zone.freshnessLabelVi : zone.freshnessLabelEn}
                            </Badge>
                          </Frame.Actions>
                        </Frame.Row>
                      ))}
                    </Frame.Panel>
                  </Frame>
                ) : null}

                {activeStage.stageNumber === 4 ? (
                  <Frame variant="plain">
                    <Frame.Header className="px-0 pb-1 pt-0">
                      <Frame.Title className="text-[11px]">{isVi ? "Các phiên Killzone" : "Killzone windows"}</Frame.Title>
                    </Frame.Header>
                    <Frame.Panel className="rounded-xl">
                      {report.stage4Timing.killzones
                        .filter((kz) => kz.id !== "ny_lunch")
                        .map((kz) => (
                          <Frame.Row key={kz.id} className="px-2.5 py-1.5">
                            <Frame.Content>
                              <Frame.Title className="text-[11px]">{kz.label}</Frame.Title>
                              <Frame.Description className="font-mono text-[10px]">
                                VN {kz.vnHours} · NY {kz.nyHours}
                              </Frame.Description>
                            </Frame.Content>
                            <Frame.Actions>
                              <Badge variant={kz.active ? "success" : "outline"} size="sm" dot={kz.active ? "pulse" : false}>
                                {kz.active ? (isVi ? "Đang mở" : "Active") : (isVi ? "Đóng" : "Closed")}
                              </Badge>
                            </Frame.Actions>
                          </Frame.Row>
                        ))}
                    </Frame.Panel>
                  </Frame>
                ) : null}

                {activeStage.stageNumber === 5 ? (
                  <Frame variant="plain">
                    <Frame.Header className="px-0 pb-1 pt-0">
                      <Frame.Title className="text-[11px]">{isVi ? "6 Setup cốt lõi" : "6 Core setups"}</Frame.Title>
                    </Frame.Header>
                    <Frame.Panel className="rounded-xl">
                      {report.stage5Setups.setups.map((row) => (
                        <Frame.Row key={row.setup} className="px-2.5 py-1.5">
                          <Frame.Content>
                            <Frame.Title className="text-[11px]">
                              {isVi ? row.nameVi : row.nameEn}
                            </Frame.Title>
                            <Frame.Description className="text-[10px] whitespace-normal">
                              {isVi ? row.reasonVi : row.reasonEn}
                            </Frame.Description>
                          </Frame.Content>
                          <Frame.Actions>
                            <Badge variant={row.matched ? "success" : "outline"} size="sm">
                              {row.grade} ({row.score}/9)
                            </Badge>
                          </Frame.Actions>
                        </Frame.Row>
                      ))}
                    </Frame.Panel>
                  </Frame>
                ) : null}
              </Card.Content>

              <Card.Footer variant="panel" className="py-2 px-3 shrink-0">
                <p className="text-[11px] leading-snug text-muted-foreground">
                  <span className="font-semibold text-warn">
                    {isVi ? "Lỗi thường gặp (Mục 13): " : "Common miss (Section 13): "}
                  </span>
                  {isVi
                    ? `${activeStage.commonMistakeVi} ${activeStage.fixAdviceVi}`
                    : `${activeStage.commonMistakeEn} ${activeStage.fixAdviceEn}`}
                </p>
              </Card.Footer>
            </Card>
          ) : null}
        </aside>
      ) : null}
    </div>
  );
}
