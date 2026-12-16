"use client";

import { useRef } from "react";
import { ChevronsRightIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Spinner } from "@/components/panelui/spinner";
import { FROSTED_TOOLTIP_SURFACE } from "@/components/panelui/frosted-surface";
import { toUnixSeconds } from "@/lib/forex/candle";
import { groupByDateAndTime } from "@/lib/time/display";
import { isMatchingCapturedPointer } from "./drawings";
import { colorToRgba } from "./primitives-renderer";
import { AuroraChartMarkModal } from "./aurora-chart-mark-modal";
import { AuroraChartContextMenu } from "./aurora-chart-context-menu";
import { AuroraCornerScaleMenu } from "./corner-scale-menu";
import {
  DEFAULT_SUBPANE_RATIO,
  clampSubPaneRatio,
  type AuroraChartRuntime,
  type ResolvedAuroraChartProps,
} from "./aurora-chart-state";
import type { AuroraDrawingActions } from "./use-aurora-drawing-actions";

export type AuroraChartOverlaysProps = {
  props: ResolvedAuroraChartProps;
  rt: AuroraChartRuntime;
  actions: AuroraDrawingActions;
  pointer: {
    cancelActiveDrawingInteraction: (pointerId?: number) => boolean;
    handleContainerKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => void;
    handleContainerKeyUp: (e: React.KeyboardEvent<HTMLDivElement>) => void;
    handleContainerPointerDown: (e: React.PointerEvent<HTMLDivElement>) => void;
    handleContainerPointerMove: (e: React.PointerEvent<HTMLDivElement>) => void;
    handleContainerPointerUp: (e: React.PointerEvent<HTMLDivElement>) => void;
    handleContainerPointerLeave: () => void;
    handleContainerContextMenu: (e: React.MouseEvent<HTMLDivElement>) => void;
    handleContainerDoubleClick: (e: React.MouseEvent<HTMLDivElement>) => void;
    handleContainerClick: (e: React.MouseEvent<HTMLDivElement>) => void;
  };
  scheduleHudDraw: () => void;
};

export function AuroraChartOverlays({
  props: chartProps,
  rt,
  actions,
  pointer,
  scheduleHudDraw,
}: AuroraChartOverlaysProps) {
  const {
    candles,
    lines,
    segments,
    panes,
    marks,
    decimals,
    showScaleReset,
    isLoadingOlder,
    onReplayFromTime,
    onOpenChartSettings,
    theme: propTheme,
  } = chartProps;
  const {
    isDark,
    isVi,
    theme,
    chartTextScale,
    isWebGLSupported,
    glCanvasKey,
    chartStageRef,
    containerRef,
    plotLayersRef,
    calculatedHeight,
    timeScaleHeight,
    getMainPlotHeight,
    setSubPaneRatio,
    subPaneRatioRef,
    persistSubPaneRatio,
    backgroundCanvasRef,
    glCanvasRef,
    primitivesCanvasRef,
    scalesCanvasRef,
    hudCanvasRef,
    ohlcPillRef,
    legendTitleRef,
    legendOhlcContainerRef,
    legendModeDotRef,
    legendTimeRef,
    legendOpenRef,
    legendHighRef,
    legendLowRef,
    legendCloseRef,
    legendChangeRef,
    scaleOverlayRef,
    livePriceBadgeRef,
    livePriceTextRef,
    countdownBadgeRef,
    countdownTextRef,
    crosshairBadgeRef,
    crosshairTextRef,
    cornerScaleRef,
    hoveredMarkInfo,
    selectedMarkCluster,
    setSelectedMarkCluster,
    contextMenu,
    setContextMenu,
    drawings,
    drawingHistory,
    drawingRedoHistory,
    effectivePriceScale,
    updatePriceScale,
    isManualYScale,
    isAwayFromLive,
    setSelectedDrawingId,
    setActiveTool,
    announceStatus,
    dimensionsRef,
    activePointerIdRef,
    hoveredDrawingRef,
  } = rt;
  const {
    handleResetScale,
    handleJumpToLive,
    handleResetAutoYOnly,
    handleDownloadSnapshot,
    handleCopySnapshot,
    commitDrawings,
    handleUndoDrawing,
    handleRedoDrawing,
    handleUpdateDrawing,
    handleCloneDrawing,
    handleReorderDrawing,
    handleToggleHideAllDrawings,
    handleClearDrawings,
  } = actions;
  const {
    cancelActiveDrawingInteraction,
    handleContainerKeyDown,
    handleContainerKeyUp,
    handleContainerPointerDown,
    handleContainerPointerMove,
    handleContainerPointerUp,
    handleContainerPointerLeave,
    handleContainerContextMenu,
    handleContainerDoubleClick,
    handleContainerClick,
  } = pointer;

  const dividerRafRef = useRef<number | null>(null);
  const dividerDragRef = useRef<{ active: boolean; pointerId: number } | null>(null);
  const activeContainerH = dimensionsRef.current.height > 0 ? dimensionsRef.current.height : calculatedHeight;
  const subPaneDividerTop = panes.length > 0 ? getMainPlotHeight(activeContainerH) : 0;

  return (
      <div className="relative flex flex-1 min-w-0 min-h-0 flex-col">
      {/* Floating Non-Obstructing OHLC Telemetry Overlay (reclaims 24px of chart plot height) */}
      <div
        className="pointer-events-none absolute left-2 top-1 right-16 z-[6] flex h-5 items-center justify-between gap-2 font-mono text-[11px] leading-none"
        style={{ color: theme.text }}
      >
        <div
          ref={ohlcPillRef}
          className={cn(
            "inline-flex min-w-0 items-center gap-2 overflow-hidden rounded px-1.5 py-0.5",
            theme.isDark && "backdrop-blur-[2px]",
          )}
          style={{
            backgroundColor: colorToRgba(theme.background, theme.isDark ? 0.78 : 0.94),
            color: theme.text,
          }}
        >
          <span
            ref={legendTitleRef}
            className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-wider"
            style={{ color: theme.textMuted }}
          >
            <span
              className="size-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: theme.livePriceBull ?? theme.bull }}
              aria-hidden="true"
            />
            <span>OHLC</span>
          </span>
          <div
            ref={legendOhlcContainerRef}
            className="hidden min-w-0 items-center gap-x-2 overflow-hidden sm:gap-x-3"
          >
            <span
              ref={legendModeDotRef}
              className="size-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: theme.livePriceBull ?? theme.bull }}
              aria-hidden="true"
            />
            <span
              ref={legendTimeRef}
              className="hidden @[400px]/aurora:inline min-w-0 truncate leading-none tabular-nums"
              style={{ color: theme.textMuted }}
            />
            <span className="hidden @[540px]/aurora:inline-flex shrink-0 items-center leading-none">
              <span className="mr-1" style={{ color: theme.textMuted }}>O</span>
              <span
                ref={legendOpenRef}
                className="inline-flex items-center font-medium leading-none tabular-nums"
                style={{ color: theme.text }}
              />
            </span>
            <span className="hidden @[540px]/aurora:inline-flex shrink-0 items-center leading-none">
              <span className="mr-1" style={{ color: theme.textMuted }}>H</span>
              <span
                ref={legendHighRef}
                className="inline-flex items-center font-medium leading-none tabular-nums"
                style={{ color: theme.text }}
              />
            </span>
            <span className="hidden @[540px]/aurora:inline-flex shrink-0 items-center leading-none">
              <span className="mr-1" style={{ color: theme.textMuted }}>L</span>
              <span
                ref={legendLowRef}
                className="inline-flex items-center font-medium leading-none tabular-nums"
                style={{ color: theme.text }}
              />
            </span>
            <span className="inline-flex shrink-0 items-center leading-none">
              <span className="mr-1" style={{ color: theme.textMuted }}>C</span>
              <span
                ref={legendCloseRef}
                className="inline-flex items-center font-medium leading-none tabular-nums"
              />
            </span>
            <span
              ref={legendChangeRef}
              className="inline-flex shrink-0 items-center font-medium leading-none tabular-nums"
            />
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {isLoadingOlder ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-warn">
              <Spinner size="sm" variant="ring" className="size-2.5" />
              <span>Loading…</span>
            </span>
          ) : null}
        </div>
      </div>

      {/* Canvas Stage — containerRef stays strictly here so ResizeObserver & kinematics match 1:1 */}
      <div
        ref={containerRef}
        tabIndex={0}
        onPointerDown={handleContainerPointerDown}
        onPointerMove={handleContainerPointerMove}
        onPointerUp={handleContainerPointerUp}
        onPointerCancel={(e) => {
          if (!isMatchingCapturedPointer(activePointerIdRef.current, e.pointerId)) return;
          cancelActiveDrawingInteraction(e.pointerId);
        }}
        onPointerLeave={handleContainerPointerLeave}
        onClick={handleContainerClick}
        onDoubleClick={handleContainerDoubleClick}
        onContextMenu={handleContainerContextMenu}
        onKeyDown={handleContainerKeyDown}
        onKeyUp={handleContainerKeyUp}
        className="relative min-h-0 w-full flex-1 overflow-hidden [contain:layout_style_paint] outline-none focus-visible:ring-1 focus-visible:ring-primary/50"
        style={{
          backgroundColor: theme.background,
          touchAction: "none",
        }}
      >
        <div
          ref={chartStageRef}
          className="pointer-events-none absolute inset-0 origin-top-left transform-gpu"
        >
          <div
            ref={plotLayersRef}
            className="pointer-events-none absolute inset-0 z-[1] origin-top-left"
          >
            {/* Layer 0: Background Canvas 2D (Grid, Bands, Box Fills) (z-0) */}
            <canvas
              ref={backgroundCanvasRef}
              id="aurora-background-canvas"
              className="pointer-events-none absolute left-0 top-0 z-[0]"
            />

            {/* Layer 1: GPU Base WebGL2 Canvas (z-1) */}
            <canvas
              key={glCanvasKey}
              ref={glCanvasRef}
              id="aurora-gl-canvas"
              className={cn(
                "pointer-events-none absolute left-0 top-0 z-[1]",
                !isWebGLSupported && "hidden"
              )}
            />

            {/* Layer 2: Grid & Primitives Canvas 2D (z-2) */}
            <canvas
              ref={primitivesCanvasRef}
              id="aurora-primitives-canvas"
              className="pointer-events-none absolute left-0 top-0 z-[2]"
            />
          </div>

          {/* Layer 3: Scales Canvas 2D (z-3) */}
          <canvas
            ref={scalesCanvasRef}
            id="aurora-scales-canvas"
            className="pointer-events-none absolute left-0 top-0 z-[3]"
          />

          {/* Layer 4: HUD & Crosshairs Canvas 2D (z-4) */}
          <canvas
            ref={hudCanvasRef}
            id="aurora-hud-canvas"
            className="pointer-events-none absolute left-0 top-0 z-[4]"
          />

          {/* Layer 4.5: Right Price Scale Rolling Badges (Zero React re-renders) (z-5) */}
          <div
            ref={scaleOverlayRef}
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-0 z-[5] overflow-hidden"
          >
            <div
              ref={livePriceBadgeRef}
              style={{
                display: "none",
                fontSize: `${Math.round(10.5 * chartTextScale)}px`,
                height: `${Math.round(18 * Math.max(1, chartTextScale))}px`,
              }}
              className="absolute left-[2px] right-[2px] top-0 items-center justify-center overflow-hidden rounded-[3px] px-[2px] font-mono font-bold leading-none text-white select-none"
            >
              <span ref={livePriceTextRef} className="overflow-hidden whitespace-nowrap" />
            </div>
            <div
              ref={countdownBadgeRef}
              style={{
                display: "none",
                fontSize: `${Math.round(10.5 * chartTextScale)}px`,
                height: `${Math.round(16 * Math.max(1, chartTextScale))}px`,
              }}
              className="absolute left-[3px] right-[3px] top-0 items-center justify-center overflow-hidden rounded-[2px] border font-mono font-bold leading-none select-none"
            >
              <span ref={countdownTextRef} className="overflow-hidden whitespace-nowrap" />
            </div>
            <div
              ref={crosshairBadgeRef}
              style={{
                display: "none",
                fontSize: `${Math.round(10.5 * chartTextScale)}px`,
                height: `${Math.round(18 * Math.max(1, chartTextScale))}px`,
              }}
              className="absolute left-[2px] right-[2px] top-0 items-center justify-center overflow-hidden rounded-[2px] border px-[2px] font-mono font-medium leading-none select-none"
            >
              <span ref={crosshairTextRef} className="overflow-hidden whitespace-nowrap" />
            </div>
          </div>
        </div>

        {/* Draggable Main/Sub-pane Splitter Handle */}
        {panes.length > 0 && subPaneDividerTop > 0 && (
          <div
            role="separator"
            aria-orientation="horizontal"
            aria-label={isVi ? "Thay đổi chiều cao sub-pane" : "Resize sub-pane"}
            data-testid="aurora-subpane-divider"
            title={
              isVi
                ? "Kéo để chỉnh chiều cao sub-pane · Nháy đúp để đặt lại"
                : "Drag to resize sub-pane · Double-click to reset"
            }
            style={{ top: `${Math.max(36, subPaneDividerTop - 4)}px` }}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              dividerDragRef.current = { active: true, pointerId: e.pointerId };
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                /* ignore */
              }
            }}
            onPointerMove={(e) => {
              if (!dividerDragRef.current?.active || dividerDragRef.current.pointerId !== e.pointerId) {
                return;
              }
              e.stopPropagation();
              const rect = containerRef.current?.getBoundingClientRect();
              if (!rect) return;
              const totalPlotH = Math.max(40, rect.height - timeScaleHeight);
              const relY = Math.max(40, Math.min(totalPlotH - 24, e.clientY - rect.top));
              const nextRatio = clampSubPaneRatio((totalPlotH - relY) / totalPlotH);
              subPaneRatioRef.current = nextRatio;
              if (dividerRafRef.current === null && typeof window !== "undefined") {
                dividerRafRef.current = window.requestAnimationFrame(() => {
                  dividerRafRef.current = null;
                  setSubPaneRatio(subPaneRatioRef.current);
                });
              }
            }}
            onPointerUp={(e) => {
              if (!dividerDragRef.current?.active || dividerDragRef.current.pointerId !== e.pointerId) {
                return;
              }
              e.stopPropagation();
              dividerDragRef.current = null;
              if (dividerRafRef.current !== null && typeof window !== "undefined") {
                window.cancelAnimationFrame(dividerRafRef.current);
                dividerRafRef.current = null;
              }
              try {
                e.currentTarget.releasePointerCapture(e.pointerId);
              } catch {
                /* ignore */
              }
              persistSubPaneRatio(subPaneRatioRef.current);
            }}
            onDoubleClick={(e) => {
              e.stopPropagation();
              persistSubPaneRatio(DEFAULT_SUBPANE_RATIO);
            }}
            className="group/split pointer-events-auto absolute left-0 right-0 z-[12] flex h-[8px] cursor-row-resize items-center justify-center touch-none select-none"
          >
            <span className="h-[2px] w-full bg-transparent transition-colors duration-150 group-hover/split:bg-primary/65 group-active/split:bg-primary" />
          </div>
        )}

        {/* Floating Timeline Mark Hover Tooltip (z-15) */}
        {hoveredMarkInfo && (() => {
          const order: Record<string, number> = { news: 0, trade: 1, prop_reset: 2, killzone: 3, custom: 4 };
          const sortedMarks = [...hoveredMarkInfo.marks].sort(
            (a, b) => (order[a.group ?? "custom"] ?? 4) - (order[b.group ?? "custom"] ?? 4),
          );
          const newsItems = sortedMarks.filter((m) => m.group === "news");
          const tradeItems = sortedMarks.filter((m) => m.group === "trade");
          const otherItems = sortedMarks.filter((m) => m.group !== "news" && m.group !== "trade");

          const dividerRafRef = useRef<number | null>(null);
  const dividerDragRef = useRef<{ active: boolean; pointerId: number } | null>(null);
  const activeContainerH = dimensionsRef.current.height > 0 ? dimensionsRef.current.height : calculatedHeight;
  const subPaneDividerTop = panes.length > 0 ? getMainPlotHeight(activeContainerH) : 0;

  return (
            <div
              className="pointer-events-none absolute z-[15] -translate-x-1/2 -translate-y-full pb-2.5 animate-in fade-in zoom-in-95 duration-150"
              style={{
                left: Math.max(140, Math.min((dimensionsRef.current.width || 400) - 140, hoveredMarkInfo.x)),
                top: Math.max(82, hoveredMarkInfo.y - 12),
              }}
            >
              <div className={cn("flex flex-col gap-2 min-w-[230px] max-w-[290px] rounded-xl px-3 py-2.5 text-xs", FROSTED_TOOLTIP_SURFACE)}>
                {newsItems.length > 0 && (
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      <span>Tin tức ({newsItems.length})</span>
                      <span className="text-bear">News</span>
                    </div>
                    {groupByDateAndTime(newsItems.slice(0, 3), (m) => toUnixSeconds(m.time)).map((g) =>
                      g.slots.map((s) => (
                        <div key={`${g.date}-${s.time}`} className="flex flex-col gap-1">
                          {g.date !== "—" && (
                            <div className="flex items-center gap-1.5 font-mono tabular-nums text-[9.5px] text-muted-foreground/85 px-0.5">
                              <span>{g.date}</span>
                              <span className="opacity-45">·</span>
                              <span className="text-foreground/90 font-semibold">{s.time}</span>
                            </div>
                          )}
                          <div className="flex flex-col gap-1">
                            {s.items.map((m) => {
                              const imp = String(m.data?.impact ?? "").toUpperCase();
                              const impVariant = imp === "HIGH" ? "destructive" : imp === "MEDIUM" ? "warning" : "info";
                              const accent = m.glyph?.color || (isDark ? "#ff4660" : "#dc2626");
                              const dividerRafRef = useRef<number | null>(null);
  const dividerDragRef = useRef<{ active: boolean; pointerId: number } | null>(null);
  const activeContainerH = dimensionsRef.current.height > 0 ? dimensionsRef.current.height : calculatedHeight;
  const subPaneDividerTop = panes.length > 0 ? getMainPlotHeight(activeContainerH) : 0;

  return (
                                <div key={m.id} className="flex flex-col gap-0.5 rounded-lg bg-muted/45 px-2 py-1.5 border border-border-subtle">
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className="inline-block size-2 rounded-full shrink-0"
                                      style={{ background: accent }}
                                    />
                                    <span className="font-semibold text-[11px] text-foreground truncate flex-1">{m.title}</span>
                                    {imp && (
                                      <Badge variant={impVariant} size="sm" className="h-4 px-1 text-[9.5px] uppercase font-bold">
                                        {imp}
                                      </Badge>
                                    )}
                                  </div>
                                  {m.tooltip && (
                                    <p className="text-[10px] text-muted-foreground truncate">{m.tooltip}</p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )),
                    )}
                    {newsItems.length > 3 && (
                      <span className="text-[10px] text-muted-foreground">+{newsItems.length - 3} tin khác…</span>
                    )}
                  </div>
                )}

                {tradeItems.length > 0 && (
                  <div className={cn("flex flex-col gap-1", newsItems.length > 0 && "pt-1.5 border-t border-border-subtle")}>
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      <span>Lịch sử lệnh ({tradeItems.length})</span>
                      <span className="text-bull">MT5</span>
                    </div>
                    {tradeItems.slice(0, 3).map((m) => {
                      const pnlStr = m.data?.profit ? String(m.data.profit) : "";
                      const isLoss = pnlStr.startsWith("-");
                      const dividerRafRef = useRef<number | null>(null);
  const dividerDragRef = useRef<{ active: boolean; pointerId: number } | null>(null);
  const activeContainerH = dimensionsRef.current.height > 0 ? dimensionsRef.current.height : calculatedHeight;
  const subPaneDividerTop = panes.length > 0 ? getMainPlotHeight(activeContainerH) : 0;

  return (
                        <div key={m.id} className="flex items-center justify-between gap-2 rounded-lg bg-muted/45 px-2 py-1 border border-border-subtle text-[11px]">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className="inline-block size-1.5 rounded-full shrink-0"
                              style={{ background: m.glyph?.color || (isDark ? "#00d67d" : "#16a34a") }}
                            />
                            <span className="truncate text-foreground">{m.title}</span>
                          </div>
                          {pnlStr && (
                            <span className={cn("font-mono font-bold tabular-nums shrink-0", isLoss ? "text-bear" : "text-bull")}>
                              {pnlStr}
                            </span>
                          )}
                        </div>
                      );
                    })}
                    {tradeItems.length > 3 && (
                      <span className="text-[10px] text-muted-foreground">+{tradeItems.length - 3} lệnh khác…</span>
                    )}
                  </div>
                )}

                {otherItems.map((m) => (
                  <div key={m.id} className="flex items-center gap-1.5 text-[11px] text-muted-foreground pt-1 border-t border-border-subtle">
                    <span className="inline-block size-1.5 rounded-full shrink-0 bg-info" />
                    <span className="truncate text-foreground/90">{m.title}</span>
                  </div>
                ))}

                <div className="flex items-center justify-between text-[9px] text-primary/85 pt-0.5">
                  <span>Nhấn để mở chi tiết</span>
                  <span className="opacity-70">{sortedMarks.length} mục</span>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Timeline Mark Cluster / Event Detail Dialog (Zero-Duplication 2-Column Obsidian Bento) */}
        <AuroraChartMarkModal
          selectedMarkCluster={selectedMarkCluster}
          onClose={() => setSelectedMarkCluster(null)}
          decimals={decimals}
          isVi={isVi}
        />
          <AuroraChartContextMenu
            contextMenu={contextMenu}
            onClose={() => setContextMenu(null)}
            drawings={drawings}
            decimals={decimals}
            isVi={isVi}
            onReplayFromTime={onReplayFromTime}
            handleUpdateDrawing={handleUpdateDrawing}
            handleCloneDrawing={handleCloneDrawing}
            handleReorderDrawing={handleReorderDrawing}
            handleToggleHideAllDrawings={handleToggleHideAllDrawings}
            setSelectedDrawingId={setSelectedDrawingId}
            commitDrawings={commitDrawings}
            setActiveTool={(t) => setActiveTool(t)}
            handleUndoDrawing={handleUndoDrawing}
            handleRedoDrawing={handleRedoDrawing}
            canUndo={drawingHistory.length > 0}
            canRedo={drawingRedoHistory.length > 0}
            handleJumpToLive={handleJumpToLive}
            handleResetScale={handleResetScale}
            handleResetAutoYOnly={handleResetAutoYOnly}
            isManualYScale={isManualYScale}
            effectivePriceScale={effectivePriceScale}
            updatePriceScale={updatePriceScale}
            hoveredDrawingRef={hoveredDrawingRef}
            handleCopySnapshot={handleCopySnapshot}
            handleDownloadSnapshot={handleDownloadSnapshot}
            handleClearDrawings={handleClearDrawings}
            announceStatus={announceStatus}
            scheduleHudDraw={scheduleHudDraw}
            dimensions={dimensionsRef.current}
          />
        </div>
      {(() => {
        const legendLines = lines.filter((l) => !l.key.startsWith("pp-") && !l.key.startsWith("bb-"));
        const pivotSegs =
          lines.filter((l) => l.key.startsWith("pp-")).length +
          segments.filter((s) => s.id.startsWith("pp-")).length;
        const bbOn = lines.some((l) => l.key.startsWith("bb-"));
        const paneLabels = Array.from(
          new Set(panes.map((p) => p.label ?? p.id.toUpperCase())),
        );
        const hasLegend =
          legendLines.length > 0 ||
          pivotSegs > 0 ||
          bbOn ||
          paneLabels.length > 0;
        if (!showScaleReset && !hasLegend) return null;

        const hasMarksRail = marks.length > 0;
        const floatBottomCls = hasMarksRail ? "bottom-[54px]" : "bottom-[28px]";
        const hasDynamicChip =
          Boolean(effectivePriceScale.invertScale) || isManualYScale || isAwayFromLive;

        const dividerRafRef = useRef<number | null>(null);
  const dividerDragRef = useRef<{ active: boolean; pointerId: number } | null>(null);
  const activeContainerH = dimensionsRef.current.height > 0 ? dimensionsRef.current.height : calculatedHeight;
  const subPaneDividerTop = panes.length > 0 ? getMainPlotHeight(activeContainerH) : 0;

  return (
          <>
            {hasLegend ? (
              <div
                className={cn(
                  "pointer-events-none absolute left-2 z-[6] hidden max-w-[calc(100%-10rem)] items-center gap-x-2 overflow-hidden whitespace-nowrap rounded-md px-1.5 py-0.5 font-mono text-micro leading-none sm:inline-flex",
                  theme.isDark && "backdrop-blur-[2px]",
                  floatBottomCls,
                )}
                style={{
                  backgroundColor: colorToRgba(theme.background, theme.isDark ? 0.78 : 0.94),
                  color: theme.textMuted,
                }}
              >
                {legendLines.map((l) => (
                  <span key={l.key} className="inline-flex shrink-0 items-center gap-1">
                    <span
                      className="inline-block size-1.5 rounded-full"
                      style={{ background: l.color }}
                    />
                    {l.key.toUpperCase()}
                  </span>
                ))}
                {bbOn ? (
                  <span className="inline-flex shrink-0 items-center gap-1">
                    <span className="inline-block size-1.5 rounded-full bg-muted-foreground" />
                    BB
                  </span>
                ) : null}
                {pivotSegs > 0 ? (
                  <span className="inline-flex shrink-0 items-center gap-1">
                    <span className="inline-block size-1.5 rounded-full bg-warn" />
                    Fib pivots
                  </span>
                ) : null}
                {paneLabels.map((label) => (
                  <Badge key={label} variant="secondary" size="sm" className="h-4 px-1 text-micro uppercase">
                    {label}
                  </Badge>
                ))}
                <span className="shrink-0 tabular-nums opacity-80 font-medium">
                  {candles.length} bars
                </span>
              </div>
            ) : null}

            {showScaleReset ? (
              <>
                {hasDynamicChip ? (
                  <div
                    className={cn(
                      "absolute right-[66px] sm:right-[72px] z-[7] inline-flex items-center gap-0.5 rounded-md border px-1 py-0.5 font-mono text-micro leading-none shadow-xs",
                      theme.isDark && "backdrop-blur-md",
                      floatBottomCls,
                    )}
                    style={{
                      backgroundColor: colorToRgba(theme.background, theme.isDark ? 0.85 : 0.95),
                      borderColor: theme.border,
                      color: theme.textMuted,
                    }}
                  >
                    {effectivePriceScale.invertScale && (
                      <Button
                        variant="ghost"
                        size="xs"
                        aria-pressed={true}
                        onClick={() => updatePriceScale({ invertScale: false })}
                        title={isVi ? "Đảo ngược trục giá đang bật (Nhấn để tắt)" : "Inverted price scale active (Click to disable)"}
                        aria-label={isVi ? "Tắt đảo ngược trục giá" : "Disable inverted price scale"}
                        className="h-4 px-1 font-mono text-micro font-bold text-warn touch-manipulation"
                      >
                        Inv
                      </Button>
                    )}
                    {isManualYScale && (
                      <Button
                        variant="ghost"
                        size="xs"
                        aria-pressed={true}
                        onClick={handleResetAutoYOnly}
                        title={isVi ? "Khôi phục Auto-Scale trục giá" : "Restore Auto price scale"}
                        aria-label={isVi ? "Khôi phục Auto-Scale trục giá" : "Restore Auto price scale"}
                        className="h-4 px-1 font-mono text-[10px] font-semibold text-primary touch-manipulation"
                      >
                        Auto
                      </Button>
                    )}
                    {isAwayFromLive && (
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={handleJumpToLive}
                        title={isVi ? "Về nến mới nhất (G)" : "Jump to latest candle (G)"}
                        aria-label={isVi ? "Về nến mới nhất" : "Jump to latest candle"}
                        style={propTheme ? { color: theme.textMuted } : undefined}
                        className="size-4 p-0 touch-manipulation"
                      >
                        <ChevronsRightIcon className="size-3" />
                      </Button>
                    )}
                  </div>
                ) : null}

                {/* Corner Scale Settings button & frosted menu seated inside the canvas-drawn axis T-junction */}
                <AuroraCornerScaleMenu
                  cornerScaleRef={cornerScaleRef}
                  theme={theme}
                  isVi={isVi}
                  effectivePriceScale={effectivePriceScale}
                  isManualYScale={isManualYScale}
                  isAwayFromLive={isAwayFromLive}
                  updatePriceScale={updatePriceScale}
                  handleResetAutoYOnly={handleResetAutoYOnly}
                  handleResetScale={handleResetScale}
                  handleJumpToLive={handleJumpToLive}
                  onOpenChartSettings={onOpenChartSettings}
                />
              </>
            ) : null}
          </>
        );
      })()}
      </div>
  );
}
