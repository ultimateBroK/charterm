"use client";

import type { CSSProperties, ReactNode } from "react";
import {
  Maximize2Icon,
  Minimize2Icon,
  PenToolIcon,
  RulerIcon,
} from "lucide-react";
import { Badge } from "@/components/panelui/badge";
import { Frame } from "@/components/panelui/frame";
import { Toolbar } from "@/components/panelui/toolbar";
import { IconMorph } from "@/components/ui/icon-morph";
import { PHONE_CHROME_TOOLBAR } from "@/lib/desk/chart-viewport";
import { cn } from "@/lib/utils";

export interface DeskChartFrameProps {
  isVi: boolean;
  /** Left header identity slot: symbol picker / badges. */
  leftSlot: ReactNode;
  /** Right controls before action toolbar (timeframes / layer switcher / countdown). */
  controlsSlot?: ReactNode;
  /** Optional mobile/narrow overflow slot rendered right before the action toolbar. */
  overflowSlot?: ReactNode;
  /** Optional feed/account telemetry pill rendered cleanly beside the action toolbar. */
  telemetrySlot?: ReactNode;
  /** Optional extra action buttons rendered inside the machined action toolbar before Expand/Maximize. */
  extraActionsSlot?: ReactNode;
  /** Optional secondary row below the main toolbar (e.g. narrow terminal timeframe row). */
  subHeaderSlot?: ReactNode;
  /** Optional bottom instrument strip inside the frame. */
  footerSlot?: ReactNode;
  /** Measure tool state & handler. */
  measureActive?: boolean;
  onToggleMeasure?: () => void;
  /** Drawing toolbar state & handler. */
  drawingOpen?: boolean;
  drawingActive?: boolean;
  drawingCount?: number;
  onToggleDrawing?: () => void;
  /** Hide Measure/Draw buttons on narrow viewports (e.g. moved into overflowSlot on Terminal phone). */
  hideDrawActionsOnNarrow?: boolean;
  /** Expand / Maximize button state & labels. */
  expanded?: boolean;
  onToggleExpand?: () => void;
  expandLabel?: string;
  expandTitle?: string;
  expandClassName?: string;
  /** Optional test IDs for outer panel and header toolbar. */
  panelTestId?: string;
  toolbarTestId?: string;
  /**
   * Outer surface style:
   * - `"framed"` (default): PanelUI `Frame` `variant="default"` tray (single outer border + borderless top strip + flush `Frame.Panel`).
   * - `"flush"`: PanelUI `Frame` `variant="plain"` for inside an already-bordered split pane (e.g. `TerminalCanvas`).
   */
  surface?: "framed" | "flush";
  /** Class overrides for outer Frame, header, and inner Frame.Panel canvas wrapper. */
  className?: string;
  headerClassName?: string;
  panelClassName?: string;
  /** Optional chart polarity ("light" | "dark") and background hex to scope floating chart HUD tokens. */
  chartTheme?: "light" | "dark";
  chartBackground?: string;
  children: ReactNode;
}

/**
 * Shared PanelUI chart workstation container synchronizing Terminal and Playbook.
 * Supports `"framed"` (PanelUI `Frame` two-surface tray) and `"flush"` (`Frame variant="plain"`
 * for nested panes that already own an outer border).
 */
export function DeskChartFrame({
  isVi,
  leftSlot,
  controlsSlot,
  overflowSlot,
  telemetrySlot,
  extraActionsSlot,
  subHeaderSlot,
  footerSlot,
  measureActive = false,
  onToggleMeasure,
  drawingOpen = false,
  drawingActive = false,
  drawingCount = 0,
  onToggleDrawing,
  hideDrawActionsOnNarrow = false,
  expanded = false,
  onToggleExpand,
  expandLabel,
  expandTitle,
  expandClassName,
  panelTestId,
  toolbarTestId,
  surface = "framed",
  className,
  headerClassName,
  panelClassName,
  chartTheme,
  chartBackground,
  children,
}: DeskChartFrameProps) {
  const isFlush = surface === "flush";
  const showMeasure = typeof onToggleMeasure === "function";
  const showDrawing = typeof onToggleDrawing === "function";
  const showExpand = typeof onToggleExpand === "function";
  const resolvedExpandLabel =
    expandLabel ??
    (expanded
      ? isVi
        ? "Thu gọn biểu đồ"
        : "Restore chart"
      : isVi
        ? "Mở rộng biểu đồ"
        : "Expand chart");

  return (
    <Frame
      variant={isFlush ? "plain" : "default"}
      data-testid={panelTestId}
      className={cn(
        "min-w-0 w-full flex flex-col min-h-0 overflow-hidden",
        isFlush
          ? "bg-transparent"
          : "rounded-2xl border border-border/80 bg-muted/45",
        className,
      )}
    >
      {/* Unified PanelUI Chart Header Strip */}
      <div
        className={cn(
          "@container/toolbar shrink-0",
          isFlush && "border-b border-border/65 bg-card/80",
          headerClassName,
        )}
      >
        <div
          data-testid={toolbarTestId}
          role="toolbar"
          aria-label={isVi ? "Thanh công cụ biểu đồ" : "Chart toolbar"}
          className="flex flex-wrap items-center justify-between gap-1.5 px-2 py-0.5 min-w-0"
        >
          {/* Left Identity & Status Group */}
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {leftSlot}
          </div>

          {/* Right Controls & Machined Chart Action Dock */}
          <div className="flex flex-wrap items-center justify-end gap-1.5 ml-auto min-w-0 max-w-full">
            {controlsSlot}

            {telemetrySlot}

            {overflowSlot}

            {(showMeasure || showDrawing || extraActionsSlot || showExpand) ? (
              <Toolbar
                variant="inline"
                size="sm"
                aria-label={isVi ? "Công cụ tương tác biểu đồ" : "Chart interaction tools"}
                className={cn(
                  "shrink-0 h-7 pointer-coarse:h-11 gap-0.5 rounded-lg border border-border/75 bg-background/60 p-0.5 shadow-[inset_0_1px_0_rgb(255_255_255/0.04)] [--toolbar-item:1.375rem] pointer-coarse:[--toolbar-item:2.375rem] [--toolbar-radius:0.375rem]",
                  PHONE_CHROME_TOOLBAR,
                )}
              >
                {showMeasure ? (
                  <Toolbar.Button
                    label={
                      isVi
                        ? "Thước đo giá & nến (giữ Shift + kéo)"
                        : "Measure price & bars (hold Shift + drag)"
                    }
                    aria-pressed={measureActive}
                    onClick={onToggleMeasure}
                    className={cn(
                      "border border-transparent",
                      hideDrawActionsOnNarrow && "hidden @[700px]/toolbar:inline-flex",
                      measureActive &&
                        "border-info/45 bg-info/15 text-info hover:bg-info/20 hover:text-info",
                    )}
                  >
                    <RulerIcon aria-hidden="true" />
                  </Toolbar.Button>
                ) : null}

                {showDrawing ? (
                  <Toolbar.Button
                    label={
                      isVi
                        ? "Công cụ vẽ biểu đồ (Alt+D)"
                        : "Chart drawing tools (Alt+D)"
                    }
                    aria-pressed={drawingOpen}
                    onClick={onToggleDrawing}
                    className={cn(
                      "relative border border-transparent",
                      hideDrawActionsOnNarrow && "hidden @[700px]/toolbar:inline-flex",
                      (drawingOpen || drawingActive) &&
                        "border-primary/45 bg-primary/15 text-primary hover:bg-primary/20 hover:text-primary",
                    )}
                  >
                    <PenToolIcon aria-hidden="true" />
                    {drawingCount > 0 ? (
                      <Badge
                        variant="default"
                        size="sm"
                        className="absolute -right-1 -top-1 h-3.5 min-w-3.5 px-0.5 justify-center rounded-full text-[9px] font-mono leading-none"
                      >
                        {drawingCount}
                      </Badge>
                    ) : null}
                  </Toolbar.Button>
                ) : null}

                {extraActionsSlot}

                {showExpand ? (
                  <Toolbar.Button
                    label={resolvedExpandLabel}
                    title={expandTitle ?? resolvedExpandLabel}
                    aria-pressed={expanded}
                    onClick={onToggleExpand}
                    className={cn(
                      "border border-transparent transition-[color,background-color,border-color,transform] duration-200 active:scale-95",
                      expanded &&
                        "border-primary/45 bg-primary/12 text-primary hover:bg-primary/18 hover:text-primary",
                      expandClassName,
                    )}
                  >
                    <IconMorph
                      active={expanded}
                      iconOn={<Minimize2Icon aria-hidden="true" />}
                      iconOff={<Maximize2Icon aria-hidden="true" />}
                    />
                  </Toolbar.Button>
                ) : null}
              </Toolbar>
            ) : null}
          </div>
        </div>

        {subHeaderSlot}
      </div>

      {/* Concentric Inner Chart Panel */}
      <Frame.Panel
        className={cn(
          "relative flex-1 min-h-0 divide-y-0 bg-background overflow-hidden flex flex-col",
          isFlush
            ? "rounded-none border-0 shadow-none group-data-[variant=plain]/frame:rounded-none group-data-[variant=plain]/frame:border-0 group-data-[variant=plain]/frame:shadow-none"
            : "rounded-t-xl border-t border-border/75",
          panelClassName,
        )}
      >
        <div
          data-slot="desk-chart-canvas"
          data-chart-theme={chartTheme}
          style={chartBackground ? ({ "--chart-surface-bg": chartBackground } as CSSProperties) : undefined}
          className="relative flex-1 min-h-0 flex flex-col"
        >
          {children}
        </div>
        {footerSlot}
      </Frame.Panel>
    </Frame>
  );
}
