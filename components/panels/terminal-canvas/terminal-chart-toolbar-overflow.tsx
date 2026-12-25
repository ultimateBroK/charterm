"use client";

import type { SeriesStyle } from "@auroragl/core";
import type { ChartDrawingTool } from "@auroragl/core";
import { ChartStyleButton } from "@/components/desk/chart-style-button";
import { Button } from "@/components/panelui/button";
import { FROSTED_COCKPIT_ISLAND } from "@/components/panelui/frosted-surface";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/panelui/popover";
import { PHONE_CHROME_SIZE } from "@/lib/desk/chart-viewport";
import { cn } from "@/lib/utils";
import {
  EllipsisIcon,
  HistoryIcon,
  LayersIcon,
  PenToolIcon,
  RulerIcon,
} from "lucide-react";

export type TerminalChartToolbarOverflowProps = {
  isVi: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  seriesStyle: SeriesStyle;
  onSeriesStyleChange: (style: SeriesStyle) => void;
  activeIndicatorCount: number;
  onOpenAdvancedSettings: () => void;
  chartActiveDrawingTool: ChartDrawingTool;
  onToggleMeasure: () => void;
  chartDrawingToolbarOpen: boolean;
  onToggleDrawingToolbar: () => void;
  chartDrawingCount: number;
  isReplayActive: boolean;
  onToggleReplay: () => void;
};

export function TerminalChartToolbarOverflow({
  isVi,
  open,
  onOpenChange,
  seriesStyle,
  onSeriesStyleChange,
  activeIndicatorCount,
  onOpenAdvancedSettings,
  chartActiveDrawingTool,
  onToggleMeasure,
  chartDrawingToolbarOpen,
  onToggleDrawingToolbar,
  chartDrawingCount,
  isReplayActive,
  onToggleReplay,
}: TerminalChartToolbarOverflowProps) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon-xs"
            className={cn(
              `@[700px]/toolbar:hidden size-8 pointer-coarse:size-11 ${PHONE_CHROME_SIZE} rounded-xl touch-manipulation`,
              FROSTED_COCKPIT_ISLAND,
            )}
            aria-label={isVi ? "Công cụ biểu đồ" : "Chart tools"}
            title={isVi ? "Kiểu nến, chỉ báo, tua nến" : "Style, indicators, replay"}
          >
            <EllipsisIcon className="size-3.5" />
          </Button>
        }
      />
      <PopoverContent
        align="end"
        initialFocus={false}
        className="w-[min(19rem,calc(100dvw-1rem))] p-2.5 flex flex-col gap-2 rounded-2xl"
      >
        <ChartStyleButton
          seriesStyle={seriesStyle}
          onSeriesStyleChange={(style) => {
            onSeriesStyleChange(style);
            onOpenChange(false);
          }}
          placement="menu"
        />
        <Button
          variant="outline"
          size="md"
          fullWidth
          onClick={() => {
            onOpenChange(false);
            onOpenAdvancedSettings();
          }}
          className="w-full justify-between px-3 rounded-lg border-border/75 bg-background/60 font-mono text-xs font-semibold touch-manipulation"
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <LayersIcon className="size-3.5 text-muted-foreground shrink-0" />
            <span className="truncate">{isVi ? "Chỉ báo" : "Indicators"}</span>
          </span>
          {activeIndicatorCount > 0 ? (
            <span className="text-[11px] text-muted-foreground tabular-nums">
              {activeIndicatorCount}
            </span>
          ) : null}
        </Button>
        <div className="grid grid-cols-2 gap-1.5">
          <Button
            variant="outline"
            size="md"
            fullWidth
            onClick={() => {
              onOpenChange(false);
              onToggleMeasure();
            }}
            className={cn(
              "justify-start gap-2 px-3 font-mono text-xs font-semibold touch-manipulation",
              chartActiveDrawingTool === "measure" &&
                "border-info/50 bg-info/15 text-info hover:not-disabled:bg-info/25 hover:not-disabled:text-info",
            )}
          >
            <RulerIcon className="size-3.5 shrink-0" />
            <span className="truncate">{isVi ? "Đo giá" : "Measure"}</span>
          </Button>
          <Button
            variant="outline"
            size="md"
            fullWidth
            onClick={() => {
              onOpenChange(false);
              onToggleDrawingToolbar();
            }}
            className={cn(
              "justify-start gap-2 px-3 font-mono text-xs font-semibold touch-manipulation",
              (chartDrawingToolbarOpen || chartActiveDrawingTool !== "cursor") &&
                "border-primary/50 bg-primary/15 text-primary hover:not-disabled:bg-primary/25 hover:not-disabled:text-primary",
            )}
          >
            <PenToolIcon className="size-3.5 shrink-0" />
            <span className="truncate">
              {isVi ? "Vẽ" : "Draw"}
              {chartDrawingCount > 0 ? ` (${chartDrawingCount})` : ""}
            </span>
          </Button>
          <Button
            variant="outline"
            size="md"
            fullWidth
            onClick={() => {
              onOpenChange(false);
              onToggleReplay();
            }}
            className={cn(
              "justify-start gap-2 px-3 font-mono text-xs font-semibold touch-manipulation",
              isReplayActive &&
                "border-warn/50 bg-warn/20 text-warn hover:not-disabled:bg-warn/30 hover:not-disabled:text-warn",
            )}
          >
            <HistoryIcon className="size-3.5 shrink-0" />
            <span className="truncate">{isVi ? "Tua nến" : "Replay"}</span>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
