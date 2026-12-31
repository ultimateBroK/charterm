"use client";

import { ChevronsRightIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Spinner } from "@/components/panelui/spinner";
import { FROSTED_CHART_HUD_CARD, FROSTED_COCKPIT_ISLAND } from "@/components/panelui/frosted-surface";
import { toUnixSeconds, groupItemsByDateAndTime } from "@auroragl/core";
import { isMatchingCapturedPointer } from "@auroragl/core";
import { colorToRgba } from "@auroragl/core";
import { AuroraChartMarkModal } from "./aurora-chart-mark-modal";
import { AuroraChartContextMenu } from "./aurora-chart-context-menu";
import { AuroraCornerScaleMenu } from "./corner-scale-menu";
import type { AuroraChartRuntime, ResolvedAuroraChartProps } from "@auroragl/react";
import type { AuroraDrawingActions } from "@auroragl/react";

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
  hideBottomLegend?: boolean;
};

export function AuroraChartOverlays({
  props: chartProps,
  rt,
  actions,
  pointer,
  scheduleHudDraw,
  hideBottomLegend = false,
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
    enableDrawingTools,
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
    legendVolumeRef,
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
    selectedDrawingIds,
    setSelectedDrawingId,
    setActiveTool,
    announceStatus,
    dimensionsRef,
    activePointerIdRef,
    hoveredDrawingRef,
    drawingToolbarOpen,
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
    handleUpdateDrawings,
    handleCloneDrawing,
    handleReorderDrawing,
    handleReorderSelectedDrawings,
    handleDeleteSelectedDrawing,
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

  return (
      <div className="relative flex flex-1 min-w-0 min-h-0 flex-col">
      {/* Floating Non-Obstructing OHLC Telemetry Overlay (reclaims 24px of chart plot height) */}
      <div
        data-slot="aurora-ohlc-bar"
        className={cn(
          "pointer-events-none absolute left-1.5 top-[calc(var(--desk-chart-top-inset,0px)+2px)] right-[calc(var(--aurora-price-scale-width,64px)+4px)] z-[6] flex h-6 items-center justify-between gap-2 font-mono text-micro leading-none transition-[left,top] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
          enableDrawingTools && drawingToolbarOpen && "sm:left-[50px]",
        )}
        style={{ color: theme.text }}
      >
        <div
          ref={ohlcPillRef}
          className="relative overflow-hidden inline-flex h-[22px] min-w-0 items-center gap-2 rounded px-1.5 backdrop-blur-[2px]"
          style={{ color: theme.text }}
        >
          <span
            ref={legendTitleRef}
            className="inline-flex items-center gap-1.5 text-micro"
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
            className="hidden min-w-0 items-center gap-x-2 overflow-hidden sm:gap-x-2.5"
          >
            <span
              ref={legendModeDotRef}
              className="size-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: theme.livePriceBull ?? theme.bull }}
              aria-hidden="true"
            />
            <span
              ref={legendTimeRef}
              className="hidden @[420px]/aurora:inline shrink-0 whitespace-nowrap leading-none tabular-nums"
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
            <span
              ref={legendVolumeRef}
              className="hidden @[720px]/aurora:inline shrink-0 leading-none tabular-nums"
              style={{ color: theme.textMuted }}
            />
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {isLoadingOlder ? (
            <span className="inline-flex items-center gap-1 text-micro font-medium text-warn">
              <Spinner size="sm" variant="dither" className="size-2.5" />
              <span>{isVi ? "Đang tải…" : "Loading…"}</span>
            </span>
          ) : null}
        </div>
      </div>

      {/* Canvas stage: containerRef stays here so ResizeObserver & kinematics match 1:1 */}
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
        className="relative min-h-0 w-full flex-1 overflow-hidden [contain:layout_style_paint] outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring/40"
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
              className="absolute left-[2px] right-[2px] top-0 items-center justify-center overflow-hidden rounded-sm px-1 font-mono font-bold leading-none text-white select-none"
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
              className="absolute left-[2px] right-[2px] top-0 items-center justify-center overflow-hidden rounded-[2px] border font-mono font-bold leading-none select-none"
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
              className="absolute left-px right-px top-0 items-center justify-center overflow-hidden rounded-[2px] border px-px font-mono font-medium leading-none select-none"
            >
              <span ref={crosshairTextRef} className="overflow-hidden whitespace-nowrap" />
            </div>
          </div>
        </div>

        {/* Floating Timeline Mark Hover Tooltip (z-15) */}
        {hoveredMarkInfo && (() => {
          const order: Record<string, number> = { news: 0, trade: 1, prop_reset: 2, killzone: 3, custom: 4 };
          const sortedMarks = [...hoveredMarkInfo.marks].sort(
            (a, b) => (order[a.group ?? "custom"] ?? 4) - (order[b.group ?? "custom"] ?? 4),
          );
          const newsItems = sortedMarks.filter((m) => m.group === "news");
          const tradeItems = sortedMarks.filter((m) => m.group === "trade");
          const otherItems = sortedMarks.filter((m) => m.group !== "news" && m.group !== "trade");

          return (
            <div
              className="pointer-events-none absolute z-[40] -translate-x-1/2 -translate-y-full pb-2.5 animate-in fade-in zoom-in-95 duration-150"
              style={{
                left: Math.max(140, Math.min((dimensionsRef.current.width || 400) - 140, hoveredMarkInfo.x)),
                top: Math.max(82, hoveredMarkInfo.y - 12),
              }}
            >
              <div className={cn("flex flex-col gap-2 min-w-[230px] max-w-[290px] rounded-xl px-3 py-2.5 text-xs", FROSTED_CHART_HUD_CARD)}>
                {newsItems.length > 0 && (
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-micro font-bold text-muted-foreground">
                      <span>Tin tức ({newsItems.length})</span>
                      <span className="text-bear">News</span>
                    </div>
                    {groupItemsByDateAndTime(newsItems.slice(0, 3), (m) => toUnixSeconds(m.time), { timeZone: chartProps.timeZone }).map((g) =>
                      g.slots.map((s) => (
                        <div key={`${g.date}-${s.time}`} className="flex flex-col gap-1">
                          {g.date !== "—" && (
                            <div className="flex items-center gap-1.5 font-mono tabular-nums text-micro text-muted-foreground/85 px-0.5">
                              <span>{g.date}</span>
                              <span className="text-foreground/90 font-semibold">{s.time}</span>
                            </div>
                          )}
                          <div className="flex flex-col gap-1">
                            {s.items.map((m) => {
                              const imp = String(m.data?.impact ?? "").toUpperCase();
                              const impVariant = imp === "HIGH" ? "destructive" : imp === "MEDIUM" ? "warning" : "info";
                              const accent = m.glyph?.color || (isDark ? "#ff4660" : "#dc2626");
                              return (
                                <div key={m.id} className="flex flex-col gap-0.5 rounded-lg bg-muted/45 px-2 py-1.5 border border-border-subtle">
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className="inline-block size-2 rounded-full shrink-0"
                                      style={{ background: accent }}
                                    />
                                    <span className="font-semibold text-micro text-foreground truncate flex-1">{m.title}</span>
                                    {imp && (
                                      <Badge variant={impVariant} size="sm" className="h-4 px-1 text-micro uppercase font-bold">
                                        {imp}
                                      </Badge>
                                    )}
                                  </div>
                                  {m.tooltip && (
                                    <p className="text-micro text-muted-foreground truncate">{m.tooltip}</p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )),
                    )}
                    {newsItems.length > 3 && (
                      <span className="text-micro text-muted-foreground">+{newsItems.length - 3} tin khác…</span>
                    )}
                  </div>
                )}

                {tradeItems.length > 0 && (
                  <div className={cn("flex flex-col gap-1", newsItems.length > 0 && "pt-1.5 border-t border-border-subtle")}>
                    <div className="flex items-center justify-between text-micro font-bold text-muted-foreground">
                      <span>{isVi ? `Lịch sử lệnh (${tradeItems.length})` : `Trades (${tradeItems.length})`}</span>
                      <span className="text-muted-foreground font-mono">
                        {(() => {
                          const labels = Array.from(
                            new Set(
                              tradeItems
                                .map((m) => (typeof m.data?.sourceLabel === "string" ? m.data.sourceLabel.trim() : ""))
                                .filter(Boolean),
                            ),
                          );
                          return labels.length > 0 ? labels.join(" · ") : isVi ? "Khớp lệnh" : "Execution";
                        })()}
                      </span>
                    </div>
                    {tradeItems.slice(0, 3).map((m) => {
                      const pnlStr = m.data?.profit ? String(m.data.profit) : "";
                      const isLoss = pnlStr.startsWith("-");
                      return (
                        <div key={m.id} className="flex items-center justify-between gap-2 rounded-lg bg-muted/45 px-2 py-1 border border-border-subtle text-micro">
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
                      <span className="text-micro text-muted-foreground">+{tradeItems.length - 3} lệnh khác…</span>
                    )}
                  </div>
                )}

                {otherItems.map((m) => (
                  <div key={m.id} className="flex items-center gap-1.5 text-micro text-muted-foreground pt-1 border-t border-border-subtle">
                    <span className="inline-block size-1.5 rounded-full shrink-0 bg-info" />
                    <span className="truncate text-foreground/90">{m.title}</span>
                  </div>
                ))}

                <div className="flex items-center justify-between text-micro text-muted-foreground pt-0.5">
                  <span>{isVi ? "Nhấn để mở chi tiết" : "Click for details"}</span>
                  <span className="opacity-75 font-mono">
                    {sortedMarks.length} {isVi ? "mục" : sortedMarks.length === 1 ? "item" : "items"}
                  </span>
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
          timeZone={chartProps.timeZone}
        />
          <AuroraChartContextMenu
            contextMenu={contextMenu}
            onClose={() => setContextMenu(null)}
            drawings={drawings}
            decimals={decimals}
            isVi={isVi}
            onReplayFromTime={onReplayFromTime}
            handleUpdateDrawing={handleUpdateDrawing}
            handleUpdateDrawings={handleUpdateDrawings}
            handleCloneDrawing={handleCloneDrawing}
            handleReorderDrawing={handleReorderDrawing}
            handleReorderSelectedDrawings={handleReorderSelectedDrawings}
            handleDeleteSelectedDrawing={handleDeleteSelectedDrawing}
            selectedDrawingIds={selectedDrawingIds}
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
        const floatBottomCls = hasMarksRail
          ? "bottom-[calc(var(--aurora-time-scale-height,22px)+24px)]"
          : "bottom-[calc(var(--aurora-time-scale-height,22px)+4px)]";
        const dynamicChipBottomCls =
          enableDrawingTools && drawingToolbarOpen
            ? hasMarksRail
              ? "bottom-[80px] sm:bottom-[calc(var(--aurora-time-scale-height,22px)+24px)]"
              : "bottom-[80px] sm:bottom-[calc(var(--aurora-time-scale-height,22px)+4px)]"
            : floatBottomCls;
        const hasDynamicChip =
          Boolean(effectivePriceScale.invertScale) || isManualYScale || isAwayFromLive;

        return (
          <>
            {hasLegend && !hideBottomLegend ? (
              <div
                className={cn(
                  "pointer-events-none absolute left-1.5 z-[6] hidden max-w-[calc(100%-10rem)] items-center gap-x-2 overflow-hidden whitespace-nowrap rounded-xl px-2.5 py-1 font-mono text-micro leading-none transition-[left,max-width] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none sm:inline-flex",
                  FROSTED_COCKPIT_ISLAND,
                  enableDrawingTools && drawingToolbarOpen && "sm:left-[50px] sm:max-w-[calc(100%-12.5rem)]",
                  floatBottomCls,
                )}
                style={{ color: theme.textMuted }}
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
                      "absolute right-[calc(var(--aurora-price-scale-width,64px)+4px)] z-[7] inline-flex items-center gap-0.5 rounded-xl px-1.5 py-0.5 font-mono text-micro leading-none",
                      FROSTED_COCKPIT_ISLAND,
                      dynamicChipBottomCls,
                    )}
                    style={{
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
                        className="h-4 px-1 font-mono text-micro font-semibold text-primary touch-manipulation"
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
