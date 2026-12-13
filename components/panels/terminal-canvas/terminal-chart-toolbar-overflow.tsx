"use client";

import type { IndicatorVisibility } from "@/lib/desk/indicator-profiles";
import type { ChartSeriesStyle } from "@/components/charts/aurora/types";
import type { ChartDrawingTool } from "@/components/charts/aurora/drawings";
import { ChartStyleButton } from "@/components/desk/chart-style-button";
import { ChartTemplateButton } from "@/components/desk/chart-template-button";
import { Button } from "@/components/panelui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/panelui/popover";
import { PHONE_CHROME_SIZE } from "@/lib/desk/chart-viewport";
import { cn } from "@/lib/utils";
import {
  BookOpenCheckIcon,
  EllipsisIcon,
  HistoryIcon,
  PenToolIcon,
  RulerIcon,
} from "lucide-react";

export type TerminalChartToolbarOverflowProps = {
  isVi: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  seriesStyle: ChartSeriesStyle;
  onSeriesStyleChange: (style: ChartSeriesStyle) => void;
  indicators: IndicatorVisibility;
  onIndicatorsChange: (next: IndicatorVisibility) => void;
  onOpenAdvancedSettings: () => void;
  chartActiveDrawingTool: ChartDrawingTool;
  onToggleMeasure: () => void;
  chartDrawingToolbarOpen: boolean;
  onToggleDrawingToolbar: () => void;
  chartDrawingCount: number;
  isReplayActive: boolean;
  onToggleReplay: () => void;
  playbookOverlayEnabled: boolean;
  onTogglePlaybookOverlay: () => void;
};

export function TerminalChartToolbarOverflow({
  isVi,
  open,
  onOpenChange,
  seriesStyle,
  onSeriesStyleChange,
  indicators,
  onIndicatorsChange,
  onOpenAdvancedSettings,
  chartActiveDrawingTool,
  onToggleMeasure,
  chartDrawingToolbarOpen,
  onToggleDrawingToolbar,
  chartDrawingCount,
  isReplayActive,
  onToggleReplay,
  playbookOverlayEnabled,
  onTogglePlaybookOverlay,
}: TerminalChartToolbarOverflowProps) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            size="icon-xs"
            className={`@[700px]/toolbar:hidden size-7 pointer-coarse:size-11 ${PHONE_CHROME_SIZE} rounded-lg border-border/75 bg-background/60 touch-manipulation`}
            aria-label={isVi ? "Công cụ biểu đồ" : "Chart tools"}
            title={isVi ? "Mẫu biểu đồ, tua nến" : "Template, replay"}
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
        <ChartTemplateButton
          indicators={indicators}
          onIndicatorsChange={onIndicatorsChange}
          onOpenAdvancedSettings={() => {
            onOpenChange(false);
            onOpenAdvancedSettings();
          }}
          openOnHover={false}
          placement="menu"
        />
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
          <Button
            variant="outline"
            size="md"
            fullWidth
            aria-pressed={playbookOverlayEnabled}
            onClick={() => {
              onOpenChange(false);
              onTogglePlaybookOverlay();
            }}
            className={cn(
              "justify-start gap-2 px-3 font-mono text-xs font-semibold touch-manipulation",
              playbookOverlayEnabled &&
                "border-primary/50 bg-primary/15 text-primary hover:not-disabled:bg-primary/25 hover:not-disabled:text-primary",
            )}
          >
            <BookOpenCheckIcon className="size-3.5 shrink-0" />
            <span className="truncate">Playbook</span>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
