"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  Maximize2Icon,
  Minimize2Icon,
  PenToolIcon,
  RulerIcon,
} from "lucide-react";
import { Badge } from "@/components/panelui/badge";
import { Frame } from "@/components/panelui/frame";
import { FROSTED_COCKPIT_ISLAND } from "@/components/panelui/frosted-surface";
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
  /** Float the top header seamlessly inside the chart canvas with atmospheric fade and `--desk-chart-top-inset`. */
  seamlessHeader?: boolean;
  /** Suppress the built-in header strip (e.g. when a parent split-view renders a shared floating header). */
  hideHeader?: boolean;
  /** Explicit top inset (px) applied to `--desk-chart-top-inset` when `hideHeader` is true. */
  forcedTopInsetPx?: number;
  /** Notifies host when the measured floating header height (`--desk-chart-top-inset`) changes. */
  onHeaderInsetChange?: (px: number) => void;
  children: ReactNode;
}

const DEFAULT_SEAMLESS_HEADER_HEIGHT = 44;
const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * Shared PanelUI chart workstation container for Terminal.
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
  seamlessHeader = false,
  hideHeader = false,
  forcedTopInsetPx,
  onHeaderInsetChange,
  children,
}: DeskChartFrameProps) {
  const isFlush = surface === "flush";
  const effectiveSeamlessHeader = seamlessHeader && !hideHeader;
  const effectiveTopInset =
    hideHeader && typeof forcedTopInsetPx === "number"
      ? forcedTopInsetPx
      : effectiveSeamlessHeader
        ? undefined
        : 0;
  const showMeasure = typeof onToggleMeasure === "function";
  const showDrawing = typeof onToggleDrawing === "function";
  const showExpand = typeof onToggleExpand === "function";
  const seamlessHeaderRef = useRef<HTMLDivElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const lastReportedInsetRef = useRef<number>(
    effectiveTopInset !== undefined ? effectiveTopInset : DEFAULT_SEAMLESS_HEADER_HEIGHT,
  );
  const [headerInsetPx, setHeaderInsetPx] = useState<number>(
    effectiveTopInset !== undefined ? effectiveTopInset : DEFAULT_SEAMLESS_HEADER_HEIGHT,
  );

  useEffect(() => {
    if (hideHeader) {
      const next = typeof forcedTopInsetPx === "number" ? forcedTopInsetPx : 0;
      if (lastReportedInsetRef.current !== next) {
        lastReportedInsetRef.current = next;
        setHeaderInsetPx(next);
        onHeaderInsetChange?.(next);
      }
      return;
    }

    if (!seamlessHeader) {
      if (lastReportedInsetRef.current !== 0) {
        lastReportedInsetRef.current = 0;
        setHeaderInsetPx(0);
        onHeaderInsetChange?.(0);
      }
      return;
    }

    const node = seamlessHeaderRef.current;
    if (!node) return;

    const measure = () => {
      const next = Math.max(36, Math.ceil(node.getBoundingClientRect().height));
      if (next !== lastReportedInsetRef.current) {
        lastReportedInsetRef.current = next;
        setHeaderInsetPx(next);
        onHeaderInsetChange?.(next);
      }
    };

    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(node);
    return () => ro.disconnect();
  }, [seamlessHeader, hideHeader, forcedTopInsetPx, onHeaderInsetChange]);

  // Keep chart-scoped polarity and CSS surface variables synced even if SSR hydrated before client theme/appearance prefs resolved
  useIsomorphicLayoutEffect(() => {
    const node = canvasHostRef.current;
    if (!node) return;
    if (chartTheme) {
      node.setAttribute("data-chart-theme", chartTheme);
    } else {
      node.removeAttribute("data-chart-theme");
    }
    if (chartBackground) {
      node.style.setProperty("--chart-surface-bg", chartBackground);
    } else {
      node.style.removeProperty("--chart-surface-bg");
    }
    if (effectiveSeamlessHeader || (hideHeader && typeof forcedTopInsetPx === "number")) {
      node.style.setProperty("--desk-chart-top-inset", `${headerInsetPx}px`);
    } else {
      node.style.removeProperty("--desk-chart-top-inset");
    }
  }, [chartTheme, chartBackground, effectiveSeamlessHeader, hideHeader, forcedTopInsetPx, headerInsetPx]);
  const resolvedExpandLabel =
    expandLabel ??
    (expanded
      ? isVi
        ? "Thu gọn biểu đồ"
        : "Restore chart"
      : isVi
        ? "Mở rộng biểu đồ"
        : "Expand chart");

  const headerStrip = (
      <div
        ref={seamlessHeader ? seamlessHeaderRef : undefined}
        data-slot={seamlessHeader ? "desk-chart-seamless-header" : undefined}
        className={cn(
          "@container/toolbar",
          seamlessHeader
            ? "pointer-events-none absolute left-0 right-0 top-0 z-[28] bg-gradient-to-b from-[var(--chart-surface-bg,var(--background))]/82 via-[var(--chart-surface-bg,var(--background))]/36 to-transparent"
            : cn(
                "shrink-0",
                isFlush && "border-b border-border/65 bg-card/55 dark:bg-black/60 backdrop-blur-md",
              ),
          headerClassName,
        )}
      >
        <div
          data-testid={toolbarTestId}
          role="toolbar"
          aria-label={isVi ? "Thanh công cụ biểu đồ" : "Chart toolbar"}
          className={cn(
            "flex flex-wrap items-center justify-between gap-1.5 px-1.5 min-w-0",
            seamlessHeader ? "py-1 min-h-9" : "py-1 min-h-9",
          )}
        >
          {/* Left Identity & Status Group */}
          <div className={cn("flex flex-wrap items-center gap-1.5 min-w-0", seamlessHeader && "pointer-events-auto")}>
            {leftSlot}
          </div>

          {/* Right Controls & Frosted Cockpit Action Dock */}
          <div className={cn("flex flex-wrap items-center justify-end gap-1.5 ml-auto min-w-0 max-w-full", seamlessHeader && "pointer-events-auto")}>
            {controlsSlot}

            {telemetrySlot}

            {overflowSlot}

            {(showMeasure || showDrawing || extraActionsSlot || showExpand) ? (
              <Toolbar
                variant="inline"
                size="sm"
                aria-label={isVi ? "Công cụ tương tác biểu đồ" : "Chart interaction tools"}
                className={cn(
                  "shrink-0 h-8 pointer-coarse:h-11 gap-0.5 rounded-xl p-0.5 [--toolbar-item:1.5rem] pointer-coarse:[--toolbar-item:2.375rem] [--toolbar-radius:0.5rem]",
                  FROSTED_COCKPIT_ISLAND,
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
                        "border-info/45 bg-info/15 text-info shadow-[inset_0_1px_0_rgb(255_255_255/0.16),0_0_12px_-4px_var(--info)] hover:bg-info/20 hover:text-info",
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
                      drawingCount > 0 && "mr-1",
                      hideDrawActionsOnNarrow && "hidden @[700px]/toolbar:inline-flex",
                      (drawingOpen || drawingActive) &&
                        "border-primary/45 bg-primary/15 text-primary shadow-[inset_0_1px_0_rgb(255_255_255/0.16),0_0_12px_-4px_var(--primary)] hover:bg-primary/20 hover:text-primary",
                    )}
                  >
                    <PenToolIcon aria-hidden="true" />
                    {drawingCount > 0 ? (
                      <Badge
                        variant="default"
                        size="sm"
                        className="pointer-events-none absolute -right-1 -top-1 h-3.5 min-w-3.5 px-0.5 justify-center rounded-full text-[9px] font-mono leading-none ring-1 ring-card"
                      >
                        {drawingCount}
                      </Badge>
                    ) : null}
                  </Toolbar.Button>
                ) : null}

                {extraActionsSlot}

                {showExpand && (showMeasure || showDrawing || extraActionsSlot) ? (
                  <Toolbar.Separator className="hidden @[430px]/toolbar:block mx-0.5 h-3.5 bg-border/80 dark:bg-white/12" />
                ) : null}

                {showExpand ? (
                  <Toolbar.Button
                    label={resolvedExpandLabel}
                    title={expandTitle ?? resolvedExpandLabel}
                    aria-pressed={expanded}
                    onClick={onToggleExpand}
                    className={cn(
                      "border border-transparent transition-[color,background-color,border-color,box-shadow] duration-200",
                      expanded &&
                        "border-primary/45 bg-primary/15 text-primary shadow-[inset_0_1px_0_rgb(255_255_255/0.16),0_0_12px_-4px_var(--primary)] hover:bg-primary/20 hover:text-primary",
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

        {subHeaderSlot ? (
          <div className={seamlessHeader ? "pointer-events-auto" : undefined}>{subHeaderSlot}</div>
        ) : null}
      </div>
  );

  const canvasStyle: CSSProperties | undefined =
    chartBackground || effectiveSeamlessHeader || (hideHeader && typeof forcedTopInsetPx === "number")
      ? ({
          ...(chartBackground ? { "--chart-surface-bg": chartBackground } : {}),
          ...(effectiveSeamlessHeader || (hideHeader && typeof forcedTopInsetPx === "number")
            ? { "--desk-chart-top-inset": `${headerInsetPx}px` }
            : {}),
        } as CSSProperties)
      : undefined;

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
      {!hideHeader && !seamlessHeader && headerStrip}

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
          ref={canvasHostRef}
          data-slot="desk-chart-canvas"
          data-chart-theme={chartTheme}
          suppressHydrationWarning
          style={canvasStyle}
          className="relative flex-1 min-h-0 flex flex-col text-foreground"
        >
          {!hideHeader && seamlessHeader && headerStrip}
          {children}
        </div>
        {footerSlot}
      </Frame.Panel>
    </Frame>
  );
}
