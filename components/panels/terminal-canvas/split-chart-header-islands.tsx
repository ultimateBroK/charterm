"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import type { SeriesStyle } from "@auroragl/core";
import {
  EyeIcon,
  EyeOffIcon,
  HistoryIcon,
  Maximize2Icon,
  Minimize2Icon,
  PenToolIcon,
  RulerIcon,
  SettingsIcon,
  SlidersHorizontalIcon,
} from "lucide-react";
import { ChartMarketStatusBadge } from "@/components/charts/chart-market-status-badge";
import { ChartStyleButton } from "@/components/desk/chart-style-button";
import { DeskSymbolPicker } from "@/components/desk/desk-symbol-picker";
import { getLegendRowLabel } from "@/components/desk/indicator-legend/constants";
import { TimeframeBar } from "@/components/desk/timeframe-bar";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { FROSTED_COCKPIT_ISLAND, FROSTED_POPOVER_SURFACE } from "@/components/panelui/frosted-surface";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/panelui/popover";
import { Toolbar } from "@/components/panelui/toolbar";
import { IconMorph } from "@/components/ui/icon-morph";
import {
  buildMutedMapForLens,
  detectFocusLens,
  type ChartCalmMode,
  type ChartFocusLens,
} from "@/lib/desk/chart-calm-mode";
import type { ChartPaneId } from "@/lib/desk/chart-layout";
import type { IndicatorMutedMap, IndicatorParams } from "@/lib/desk/indicator-params";
import {
  ACTIVE_INDICATOR_META_LIST,
  type IndicatorKey,
  type IndicatorVisibility,
} from "@/lib/desk/indicator-profiles";
import type { ForexDataSource } from "@/lib/forex/data-source";
import { cn } from "@/lib/utils";
import type { PaneSplitActions } from "./terminal-chart-pane";

export interface SplitChartHeaderIslandsProps {
  isVi: boolean;
  chartTheme: "light" | "dark";
  chartBackground: string;
  focusedPaneId: ChartPaneId;
  symbol: string;
  timeframe: string;
  leftTimeframe?: string;
  rightTimeframe?: string;
  onFocusPane?: (paneId: ChartPaneId) => void;
  dataSource: ForexDataSource;
  onSelectSymbol: (symbol: string) => void;
  onSelectTimeframe: (tf: string) => void;
  onOpenCommandPalette: () => void;
  seriesStyle: SeriesStyle;
  onSeriesStyleChange: (style: SeriesStyle) => void;
  indicators: IndicatorVisibility;
  onIndicatorsChange: (next: IndicatorVisibility) => void;
  showMarketBreaks?: boolean;
  onShowMarketBreaksChange?: (show: boolean) => void;
  muted: IndicatorMutedMap;
  onMutedChange: (next: IndicatorMutedMap) => void;
  params: IndicatorParams;
  activeIndicatorCount: number;
  calmMode: ChartCalmMode;
  onCalmModeChange: (next: ChartCalmMode) => void;
  onOpenIndicatorSettings: () => void;
  onOpenFeedSettings: () => void;
  layoutControlSlot?: ReactNode;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  brokerDeltaStr: string | null;
  autoRefreshSec: number;
  actions?: PaneSplitActions;
}

const LENS_OPTIONS: ReadonlyArray<{ id: Exclude<ChartFocusLens, "custom">; vi: string; en: string }> = [
  { id: "balanced", vi: "Cân bằng", en: "Balanced" },
  { id: "trend", vi: "Trend", en: "Trend" },
  { id: "levels", vi: "Mức giá", en: "Levels" },
  { id: "naked", vi: "Nến trơn", en: "Naked" },
];

/**
 * 3 seamless frosted floating islands sitting directly over the dual-chart canvas.
 * Polarity strictly matches the chart surface (`data-chart-theme`) instead of the dark outer shell.
 */
export function SplitChartHeaderIslands({
  isVi,
  chartTheme,
  chartBackground,
  focusedPaneId,
  symbol,
  timeframe,
  leftTimeframe,
  rightTimeframe,
  onFocusPane,
  dataSource,
  onSelectSymbol,
  onSelectTimeframe,
  onOpenCommandPalette,
  seriesStyle,
  onSeriesStyleChange,
  indicators,
  onIndicatorsChange,
  showMarketBreaks = true,
  onShowMarketBreaksChange,
  muted,
  onMutedChange,
  params,
  activeIndicatorCount,
  calmMode,
  onCalmModeChange,
  onOpenIndicatorSettings,
  onOpenFeedSettings,
  layoutControlSlot,
  isFullscreen,
  onToggleFullscreen,
  brokerDeltaStr,
  autoRefreshSec,
  actions,
}: SplitChartHeaderIslandsProps) {
  const [fxOpen, setFxOpen] = useState(false);

  const isLeft = focusedPaneId === "pane-0";
  const activeItems = ACTIVE_INDICATOR_META_LIST.filter((item) => Boolean(indicators[item.key]));
  const visibleCount = activeItems.filter((item) => !muted[item.key]).length;
  const allMuted = activeItems.length > 0 && visibleCount === 0;
  const calmActiveCount = [
    calmMode.compactLegend,
    calmMode.proximityFocus,
    calmMode.monochromeLevels,
    calmMode.alignLabelsRight,
    calmMode.quietBreaks,
    calmMode.showDecisionStrip,
    calmMode.hideBottomLegend,
  ].filter(Boolean).length;

  const handleToggleMuted = (key: IndicatorKey) => {
    const next: IndicatorMutedMap = { ...muted };
    if (next[key]) delete next[key];
    else next[key] = true;
    onMutedChange(next);
    onCalmModeChange({ ...calmMode, focusLens: detectFocusLens(indicators, next) });
  };

  const handleToggleMuteAll = () => {
    if (allMuted) {
      onMutedChange({});
      onCalmModeChange({ ...calmMode, focusLens: detectFocusLens(indicators, {}) });
      return;
    }
    const next: IndicatorMutedMap = {};
    for (const item of activeItems) {
      next[item.key] = true;
    }
    onMutedChange(next);
    onCalmModeChange({ ...calmMode, focusLens: detectFocusLens(indicators, next) });
  };

  const handleApplyLens = (lens: Exclude<ChartFocusLens, "custom">) => {
    onMutedChange(buildMutedMapForLens(lens, indicators, muted));
    onCalmModeChange({ ...calmMode, focusLens: lens });
  };

  const wrapperStyle = { "--chart-surface-bg": chartBackground } as CSSProperties;
  const drawingCount = actions?.drawingCount ?? 0;
  const marketSource = actions?.effectiveMarketSource ?? dataSource;
  const liveFeedActive = actions?.isLiveFeedActive ?? false;

  return (
    <div
      data-slot="split-seamless-header"
      data-chart-theme={chartTheme}
      style={wrapperStyle}
      className="pointer-events-none absolute inset-x-0 top-0 z-[36] grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2 px-1.5 pt-1.5 pb-2 animate-[charterm-panel-enter_240ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none"
    >
      {/* Island 1: Single Shared Symbol & Market Status */}
      <div
        data-slot="split-island-identity"
        className={cn(
          "pointer-events-auto justify-self-start inline-flex items-center rounded-xl p-0.5 gap-0.5 min-w-0 max-w-full shrink-0",
          FROSTED_COCKPIT_ISLAND,
        )}
      >
        <DeskSymbolPicker
          symbol={symbol}
          dataSource={dataSource}
          isVi={isVi}
          surface="island"
          livePrice={actions?.livePrice ?? null}
          priceTrend={actions?.priceTrend ?? "flat"}
          decimals={actions?.decimals ?? 2}
          onSelect={onSelectSymbol}
          onOpenCommandPalette={onOpenCommandPalette}
        />
        <span className="h-3.5 w-px shrink-0 bg-border/80 dark:bg-white/12" aria-hidden="true" />
        <ChartMarketStatusBadge
          symbol={symbol}
          dataSource={marketSource}
          showMarketBreaks={showMarketBreaks}
          onShowMarketBreaksChange={onShowMarketBreaksChange}
          isLiveFeedActive={liveFeedActive}
          surface="island"
        />
      </div>

      {/* Island 2: Single Shared Click-to-Focus Timeframe Bar (PA B: L/R TF endpoints) */}
      <div
        data-slot="split-island-timeframe"
        className={cn(
          "pointer-events-auto justify-self-center inline-flex items-center rounded-xl p-0.5 gap-1 min-w-0 max-w-full border-primary/40",
          FROSTED_COCKPIT_ISLAND,
        )}
      >
        <button
          type="button"
          data-slot="split-tf-endpoint-left"
          onClick={() => onFocusPane?.("pane-0")}
          title={
            isVi
              ? "Khung thời gian chart trái (bấm để focus)"
              : "Left pane timeframe (click to focus)"
          }
          className={cn(
            "inline-flex h-6 shrink-0 items-center rounded-lg px-1.5 font-mono text-micro font-semibold uppercase leading-none transition-colors cursor-pointer select-none",
            isLeft
              ? "bg-primary text-primary-foreground shadow-sm"
              : "bg-muted/60 text-muted-foreground hover:text-foreground",
          )}
        >
          L:{(leftTimeframe ?? timeframe).toUpperCase()}
        </button>
        <span className="h-3.5 w-px shrink-0 bg-border/80 dark:bg-white/12" aria-hidden="true" />
        <div
          role="group"
          aria-label={isVi ? "Khung thời gian (theo chart đang chọn)" : "Timeframes (follows active pane)"}
          className="inline-flex items-center min-w-0 overflow-x-auto scrollbar-none"
        >
          <TimeframeBar
            timeframe={timeframe}
            onTimeframeChange={onSelectTimeframe}
            surface="island"
          />
        </div>
        <span className="h-3.5 w-px shrink-0 bg-border/80 dark:bg-white/12" aria-hidden="true" />
        <button
          type="button"
          data-slot="split-tf-endpoint-right"
          onClick={() => onFocusPane?.("pane-1")}
          title={
            isVi
              ? "Khung thời gian chart phải (bấm để focus)"
              : "Right pane timeframe (click to focus)"
          }
          className={cn(
            "inline-flex h-6 shrink-0 items-center rounded-lg px-1.5 font-mono text-micro font-semibold uppercase leading-none transition-colors cursor-pointer select-none",
            !isLeft
              ? "bg-primary text-primary-foreground shadow-sm"
              : "bg-muted/60 text-muted-foreground hover:text-foreground",
          )}
        >
          R:{(rightTimeframe ?? timeframe).toUpperCase()}
        </button>
      </div>

      {/* Island 3: Unified fx+Calm Popover & Tools Dock */}
      <div
        data-slot="split-island-tools"
        className={cn(
          "pointer-events-auto justify-self-end inline-flex items-center rounded-xl p-0.5 gap-0.5 shrink-0",
          FROSTED_COCKPIT_ISLAND,
        )}
      >
        <ChartStyleButton
          seriesStyle={seriesStyle}
          onSeriesStyleChange={onSeriesStyleChange}
          surface="island"
        />

        <Popover open={fxOpen} onOpenChange={setFxOpen}>
          <PopoverTrigger
            render={
              <Button
                variant="ghost"
                size="xs"
                data-testid="split-fx-calm-trigger"
                title={
                  isVi
                    ? `Chỉ báo & Calm (${visibleCount}/${activeIndicatorCount}): ${isLeft ? "Trái" : "Phải"}`
                    : `Indicators & Calm (${visibleCount}/${activeIndicatorCount}): ${isLeft ? "Left" : "Right"}`
                }
                aria-label={isVi ? "Chỉ báo và chế độ Calm" : "Indicators and Calm mode"}
                className="gap-1 px-2 h-7 rounded-lg border border-transparent bg-transparent font-mono text-xs text-foreground/90 hover:not-disabled:bg-foreground/[0.06] dark:hover:not-disabled:bg-white/[0.08]"
              >
                <span className="font-medium text-xs leading-none text-foreground">fx</span>
                <span className="font-mono text-micro font-medium text-muted-foreground tabular-nums">
                  {activeIndicatorCount > 0 ? `${visibleCount}/${activeIndicatorCount}` : "0"}
                </span>
                {calmActiveCount > 0 ? (
                  <span
                    className="size-1.5 rounded-full bg-primary shrink-0"
                    title={`Calm ${calmActiveCount}/7`}
                    aria-hidden="true"
                  />
                ) : null}
              </Button>
            }
          />
          <PopoverContent
            align="end"
            sideOffset={6}
            data-chart-theme={chartTheme}
            className={cn(
              "w-[17rem] p-2.5 flex flex-col gap-2.5 rounded-2xl text-foreground",
              FROSTED_POPOVER_SURFACE,
            )}
          >
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-border/60">
              <span className="text-xs font-semibold">
                {isVi
                  ? `Chỉ báo (${isLeft ? "Trái" : "Phải"}, ${timeframe.toUpperCase()})`
                  : `Indicators (${isLeft ? "Left" : "Right"}, ${timeframe.toUpperCase()})`}
              </span>
              <span className="font-mono text-micro text-muted-foreground tabular-nums">
                Calm {calmActiveCount}/7
              </span>
            </div>

            {/* Focus Lens Pills */}
            <div className="space-y-1">
              <div className="text-micro font-medium text-muted-foreground">
                {isVi ? "Góc nhìn nhanh" : "Focus lens"}
              </div>
              <div className="grid grid-cols-4 gap-1">
                {LENS_OPTIONS.map((opt) => {
                  const selected = calmMode.focusLens === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleApplyLens(opt.id)}
                      className={cn(
                        "rounded-md px-1.5 py-1 text-micro font-medium transition-colors cursor-pointer whitespace-nowrap",
                        selected
                          ? "bg-primary text-primary-foreground"
                          : "border border-border/60 bg-background/60 text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {isVi ? opt.vi : opt.en}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Indicator Eye Toggles */}
            {activeItems.length > 0 ? (
              <div className="space-y-0.5 max-h-48 overflow-y-auto">
                {activeItems.map((item) => {
                  const isMuted = Boolean(muted[item.key]);
                  const title = getLegendRowLabel(item.key, params, isVi);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleToggleMuted(item.key)}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1 text-xs hover:bg-accent/60 transition-colors cursor-pointer",
                        isMuted && "opacity-55",
                      )}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="size-2 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                          aria-hidden="true"
                        />
                        <span className={cn("truncate font-medium", isMuted && "line-through")}>
                          {title}
                        </span>
                      </span>
                      {isMuted ? (
                        <EyeOffIcon className="size-3.5 shrink-0" />
                      ) : (
                        <EyeIcon className="size-3.5 shrink-0 text-muted-foreground" />
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="text-micro text-muted-foreground px-1">
                {isVi ? "Đang ở chế độ nến trơn." : "Naked chart mode."}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border/60 text-micro">
              <button
                type="button"
                onClick={handleToggleMuteAll}
                disabled={activeItems.length === 0}
                className="text-muted-foreground hover:text-foreground disabled:opacity-40 cursor-pointer"
              >
                {allMuted
                  ? isVi
                    ? "Hiện tất cả"
                    : "Show all"
                  : isVi
                    ? "Ẩn tạm (Alt+V)"
                    : "Hide all (Alt+V)"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setFxOpen(false);
                  onOpenIndicatorSettings();
                }}
                className="inline-flex items-center gap-1 font-semibold text-primary hover:underline cursor-pointer"
              >
                <SettingsIcon className="size-3" />
                <span>{isVi ? "Cài đặt" : "Settings"}</span>
              </button>
            </div>
          </PopoverContent>
        </Popover>

        <span className="mx-0.5 h-3.5 w-px shrink-0 bg-border/80 dark:bg-white/12" aria-hidden="true" />

        <Toolbar
          variant="inline"
          size="sm"
          aria-label={isVi ? "Công cụ biểu đồ" : "Chart tools"}
          className="h-7 gap-0.5 border-0 bg-transparent p-0 shadow-none [--toolbar-item:1.5rem] [--toolbar-radius:0.5rem]"
        >
          <Toolbar.Button
            label={isVi ? "Thước đo giá & nến" : "Measure price & bars"}
            aria-pressed={actions?.measureActive ?? false}
            onClick={() => actions?.toggleMeasure()}
            className={cn(
              "border border-transparent",
              actions?.measureActive && "border-info/45 bg-info/15 text-info",
            )}
          >
            <RulerIcon aria-hidden="true" />
          </Toolbar.Button>

          <Toolbar.Button
            label={isVi ? "Công cụ vẽ biểu đồ (Alt+D)" : "Chart drawing tools (Alt+D)"}
            aria-pressed={actions?.drawingOpen ?? false}
            onClick={() => actions?.toggleDraw()}
            className={cn(
              "relative border border-transparent",
              drawingCount > 0 && "mr-1",
              (actions?.drawingOpen || actions?.drawingActive) &&
                "border-primary/45 bg-primary/15 text-primary",
            )}
          >
            <PenToolIcon aria-hidden="true" />
            {drawingCount > 0 ? (
              <Badge
                variant="default"
                size="sm"
                className="pointer-events-none absolute -right-1 -top-1 h-3.5 min-w-3.5 px-0.5 justify-center rounded-full text-micro font-mono leading-none ring-1 ring-card"
              >
                {drawingCount}
              </Badge>
            ) : null}
          </Toolbar.Button>

          {layoutControlSlot}

          <Toolbar.Button
            label={
              isVi
                ? `Cài đặt biểu đồ (Nguồn: ${dataSource}${brokerDeltaStr ? `, ΔMT5: ${brokerDeltaStr}` : ""}; Làm mới: ${autoRefreshSec}s)`
                : `Chart Settings (Feed: ${dataSource}${brokerDeltaStr ? `, ΔMT5: ${brokerDeltaStr}` : ""}; Refresh: ${autoRefreshSec}s)`
            }
            onClick={onOpenFeedSettings}
            className="border border-transparent"
          >
            <SlidersHorizontalIcon aria-hidden="true" />
          </Toolbar.Button>

          <Toolbar.Button
            label={
              isVi
                ? "Vela Bar Replay: Tua lại nến lịch sử"
                : "Vela Bar Replay: Step through historical candles"
            }
            aria-pressed={actions?.replayActive ?? false}
            onClick={() => actions?.toggleReplay()}
            className={cn(
              "border border-transparent",
              actions?.replayActive && "border-warn/45 bg-warn/15 text-warn",
            )}
          >
            <HistoryIcon aria-hidden="true" />
          </Toolbar.Button>

          <Toolbar.Separator className="mx-0.5 h-3.5 bg-border/80 dark:bg-white/12" />

          <Toolbar.Button
            label={isFullscreen ? (isVi ? "Thu nhỏ biểu đồ" : "Exit fullscreen") : isVi ? "Toàn màn hình" : "Fullscreen"}
            aria-pressed={isFullscreen}
            onClick={onToggleFullscreen}
            className={cn(
              "border border-transparent",
              isFullscreen && "border-primary/45 bg-primary/15 text-primary",
            )}
          >
            <IconMorph
              active={isFullscreen}
              iconOn={<Minimize2Icon aria-hidden="true" />}
              iconOff={<Maximize2Icon aria-hidden="true" />}
            />
          </Toolbar.Button>
        </Toolbar>
      </div>
    </div>
  );
}
