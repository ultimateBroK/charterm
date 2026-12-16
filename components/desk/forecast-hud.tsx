"use client";

import { memo, useState } from "react";
import { ArrowDownIcon, ArrowUpIcon, MinusIcon } from "lucide-react";
import { Button } from "@/components/panelui/button";
import { CollapsibleContent, ToggleChevron } from "@/components/panelui/collapsible-motion";
import { FROSTED_POPOVER_SURFACE } from "@/components/panelui/frosted-surface";
import {
  HudPositionGrid,
  HudPositionMiniIcon,
  getHudPositionClasses,
  getHudPositionLabel,
  useDockableHudPosition,
} from "@/components/desk/hud-position";
import type { ForecastDisplayMode, IndicatorParams } from "@/lib/desk/indicator-params";
import type { ForecastResult } from "@/lib/desk/forecast-indicator";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const FORECAST_HUD_POS_KEY = "charterm:forecast-hud-position";

export interface ForecastHudProps {
  visible: boolean;
  forecastResult: ForecastResult | null;
  forecastLoading: boolean;
  forecastError: string | null;
  params: IndicatorParams["forecast"];
  decimals?: number;
  onChangeDisplayMode?: (mode: ForecastDisplayMode) => void;
  chartTheme?: "light" | "dark";
  topOffset?: boolean;
  drawingRailOffset?: boolean;
  className?: string;
}

function ForecastHudImpl({
  visible,
  forecastResult,
  forecastLoading,
  forecastError,
  params,
  decimals = 2,
  onChangeDisplayMode,
  chartTheme,
  topOffset = false,
  drawingRailOffset = false,
  className,
}: ForecastHudProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [isOpen, setIsOpen] = useState(true);
  const { position, posMenuOpen, setPosMenuOpen, hudRef, selectPosition } =
    useDockableHudPosition(FORECAST_HUD_POS_KEY, "top-right");

  if (!visible || !params.showStatsHud) return null;

  const ready = Boolean(forecastResult?.ready);
  const pUpPct = ready ? Math.round((forecastResult?.latestPUp ?? 0.5) * 100) : 50;
  const dir = forecastResult?.latestDirection ?? "neutral";
  const isBull = dir === "bull";
  const isBear = dir === "bear";

  const accentBarClass = isBull
    ? "bg-bull"
    : isBear
      ? "bg-bear"
      : "bg-muted-foreground";
  const accentToneClass = isBull
    ? "text-bull"
    : isBear
      ? "text-bear"
      : "text-foreground";
  const dirLabel = isBull
    ? isVi
      ? `TĂNG ${pUpPct}%`
      : `BULL ${pUpPct}%`
    : isBear
      ? isVi
        ? `GIẢM ${100 - pUpPct}%`
        : `BEAR ${100 - pUpPct}%`
      : isVi
        ? `TRUNG TÍNH ${pUpPct}%`
        : `NEUTRAL ${pUpPct}%`;

  const trajPts = forecastResult?.trajectory?.points ?? [];
  const lastTraj = trajPts[trajPts.length - 1];
  const anchorPrice = forecastResult?.trajectory?.anchorPrice ?? 0;
  const trajUp = lastTraj ? lastTraj.p50 >= anchorPrice : null;
  const m = forecastResult?.metrics;
  const pinBetter = m ? m.pinballLossMean <= m.baselineRwPinballLoss : false;
  const latestTp = forecastResult?.turningPoints[forecastResult.turningPoints.length - 1];

  const toggleMode = (target: Exclude<ForecastDisplayMode, "all">) => {
    if (!onChangeDisplayMode) return;
    onChangeDisplayMode(params.displayMode === target ? "all" : target);
  };

  return (
    <div
      ref={hudRef as React.RefObject<HTMLDivElement>}
      data-testid="forecast-hud"
      data-chart-theme={chartTheme}
      className={cn(
        "pointer-events-auto absolute z-20 max-w-[calc(100vw-1.25rem)] overflow-hidden [contain:layout_style_paint] transition-[width,border-radius,background-color,border-color,box-shadow] duration-[240ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none select-none",
        FROSTED_POPOVER_SURFACE,
        "bg-card/95 dark:bg-popover/94 backdrop-blur-none shadow-none",
        getHudPositionClasses(position, { topOffset, drawingRailOffset }),
        isOpen ? "w-[268px] rounded-xl" : "w-[196px] rounded-[14px]",
        className,
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0 rounded-[inherit]"
        style={{ backgroundImage: "var(--hud-glass-sheen)" }}
      />

      {/* Row 1: Persistent 28px Morphing Header */}
      <div
        className={cn(
          "relative z-10 flex items-center gap-1.5 h-[28px] pl-2.5 pr-1.5 border-b transition-colors duration-200 motion-reduce:transition-none",
          isOpen ? "border-border-subtle/70" : "border-transparent",
        )}
      >
        <button
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          aria-expanded={isOpen}
          className="flex-1 min-w-0 h-full flex items-center gap-1.5 font-mono text-[0.6875rem] cursor-pointer touch-manipulation rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          <span aria-hidden className={cn("size-1.5 rounded-full shrink-0", accentBarClass)} />
          <span className="text-muted-foreground font-semibold tracking-wider uppercase shrink-0">
            ML
          </span>
          <span className={cn("font-bold tabular-nums truncate", accentToneClass)}>
            {dirLabel}
          </span>
          <span className="ml-auto px-1 py-0.5 rounded bg-muted/65 text-muted-foreground font-mono text-[0.625rem] font-semibold leading-none shrink-0">
            {`H${params.horizon}`}
          </span>
        </button>

        <div className="flex items-center shrink-0">
          <div
            aria-hidden={!isOpen || undefined}
            className={cn(
              "overflow-hidden transition-[width,opacity,transform] duration-[240ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
              isOpen ? "w-5 mr-0.5 opacity-100 scale-100" : "w-0 mr-0 opacity-0 scale-75 pointer-events-none",
            )}
          >
            <Button
              variant="ghost"
              size="icon-xs"
              tabIndex={isOpen ? 0 : -1}
              aria-expanded={isOpen && posMenuOpen}
              onClick={() => setPosMenuOpen((v) => !v)}
              className={cn(
                "size-5 rounded text-muted-foreground hover:text-foreground touch-manipulation transition-colors",
                posMenuOpen && "bg-primary/15 text-primary hover:text-primary",
              )}
              title={`${isVi ? "Vị trí" : "Position"}: ${getHudPositionLabel(position, isVi)}`}
              aria-label={isVi ? "Chọn vị trí bảng dự báo ML" : "Select ML forecast HUD position"}
            >
              <HudPositionMiniIcon position={position} />
            </Button>
          </div>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-expanded={isOpen}
            onClick={() => {
              setIsOpen((v) => {
                if (v) setPosMenuOpen(false);
                return !v;
              });
            }}
            className="size-5 rounded text-muted-foreground hover:text-foreground touch-manipulation"
            title={isOpen ? (isVi ? "Thu gọn" : "Collapse") : (isVi ? "Mở rộng" : "Expand")}
            aria-label={isOpen ? (isVi ? "Thu gọn bảng ML" : "Collapse ML HUD") : (isVi ? "Mở rộng bảng ML" : "Expand ML HUD")}
          >
            <ToggleChevron open={isOpen} className="size-3" />
          </Button>
        </div>
      </div>

      {/* Collapsible 3-Layer Matrix Body */}
      <CollapsibleContent open={isOpen} keepMountedAfterOpen className="relative z-10">
        <div className="relative min-h-0">
          <div
            aria-hidden={posMenuOpen || undefined}
            className={cn(
              "transition-[opacity,transform] duration-[150ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
              posMenuOpen
                ? "absolute inset-0 opacity-0 scale-[0.97] pointer-events-none"
                : "relative opacity-100 scale-100",
            )}
          >
            {forecastError ? (
              <div className="p-2 text-[10.5px] font-mono text-bear">{forecastError}</div>
            ) : !ready || !m ? (
              <div className="p-2 text-[10.5px] font-mono text-muted-foreground">
                {forecastLoading
                  ? isVi
                    ? "Đang chạy Walk-Forward ML..."
                    : "Running Walk-Forward ML..."
                  : isVi
                    ? "Cần thêm dữ liệu nến để dự báo"
                    : "Insufficient bars for forecast"}
              </div>
            ) : (
              <>
                {/* Row 2: 3 Clickable Layer Tiles matching MTF Matrix */}
                <div className="p-1.5 grid grid-cols-3 gap-1">
                  {/* Layer A: Trajectory */}
                  <button
                    type="button"
                    disabled={!onChangeDisplayMode || posMenuOpen}
                    onClick={() => toggleMode("trajectory")}
                    className={cn(
                      "rounded-md px-1.5 py-1 flex flex-col gap-0.5 text-left font-mono transition-colors cursor-pointer disabled:cursor-default focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring/40",
                      trajUp === true
                        ? "bg-bull/10 text-bull hover:not-disabled:bg-bull/18"
                        : trajUp === false
                          ? "bg-bear/10 text-bear hover:not-disabled:bg-bear/18"
                          : "bg-muted/50 text-muted-foreground",
                      params.displayMode === "trajectory" && "ring-1 ring-foreground/70",
                    )}
                    title={isVi ? "Bấm để chỉ xem lớp Quỹ đạo P25-P75" : "Click to isolate Trajectory Cone"}
                  >
                    <span className="flex items-center justify-between text-[9.5px] font-semibold uppercase tracking-wide opacity-85">
                      <span>{isVi ? "Quỹ đạo" : "Cone"}</span>
                      {trajUp === true ? (
                        <ArrowUpIcon className="size-2.5 shrink-0" />
                      ) : trajUp === false ? (
                        <ArrowDownIcon className="size-2.5 shrink-0" />
                      ) : (
                        <MinusIcon className="size-2.5 shrink-0" />
                      )}
                    </span>
                    <span className="text-[11px] font-bold tabular-nums text-foreground truncate">
                      {lastTraj ? lastTraj.p50.toFixed(decimals) : "—"}
                    </span>
                    <span className="text-[9.5px] tabular-nums opacity-85">
                      {pinBetter
                        ? isVi
                          ? "Pin < RW ✓"
                          : "Pin < RW ✓"
                        : `Pin ${m.pinballLossMean.toFixed(2)}`}
                    </span>
                  </button>

                  {/* Layer B: Signal + Sub-pane */}
                  <button
                    type="button"
                    disabled={!onChangeDisplayMode || posMenuOpen}
                    onClick={() => toggleMode("signal_pane")}
                    className={cn(
                      "rounded-md px-1.5 py-1 flex flex-col gap-0.5 text-left font-mono transition-colors cursor-pointer disabled:cursor-default focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring/40",
                      m.dirAccuracy >= 0.51
                        ? "bg-bull/10 text-bull hover:not-disabled:bg-bull/18"
                        : m.dirAccuracy < 0.49
                          ? "bg-bear/10 text-bear hover:not-disabled:bg-bear/18"
                          : "bg-muted/50 text-foreground",
                      params.displayMode === "signal_pane" && "ring-1 ring-foreground/70",
                    )}
                    title={isVi ? "Bấm để chỉ xem lớp Tín hiệu & Sub-pane" : "Click to isolate Signal + Pane"}
                  >
                    <span className="text-[9.5px] font-semibold uppercase tracking-wide opacity-85">
                      {isVi ? "Tín hiệu" : "Signal"}
                    </span>
                    <span className="text-[11px] font-bold tabular-nums text-foreground">
                      {`Acc ${(m.dirAccuracy * 100).toFixed(1)}%`}
                    </span>
                    <span className="text-[9.5px] tabular-nums opacity-85">
                      {`PF ${m.profitFactor.toFixed(2)} · ${m.signalCount}`}
                    </span>
                  </button>

                  {/* Layer C: Structure Turning-Point */}
                  <button
                    type="button"
                    disabled={!onChangeDisplayMode || posMenuOpen}
                    onClick={() => toggleMode("structure")}
                    className={cn(
                      "rounded-md px-1.5 py-1 flex flex-col gap-0.5 text-left font-mono transition-colors cursor-pointer disabled:cursor-default focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring/40",
                      m.turningPointExpectancyR > 0
                        ? "bg-bull/10 text-bull hover:not-disabled:bg-bull/18"
                        : m.turningPointExpectancyR < 0
                          ? "bg-bear/10 text-bear hover:not-disabled:bg-bear/18"
                          : "bg-muted/50 text-muted-foreground",
                      params.displayMode === "structure" && "ring-1 ring-foreground/70",
                    )}
                    title={isVi ? "Bấm để chỉ xem lớp Cấu trúc Turning-Point" : "Click to isolate Structure Setups"}
                  >
                    <span className="text-[9.5px] font-semibold uppercase tracking-wide opacity-85">
                      {isVi ? "Cấu trúc" : "Struct"}
                    </span>
                    <span className="text-[11px] font-bold tabular-nums text-foreground">
                      {latestTp
                        ? `${latestTp.setupKind === "reversal" ? "REV" : "CONT"} ${Math.round(latestTp.probability * 100)}%`
                        : `${m.turningPointCount} TP`}
                    </span>
                    <span className="text-[9.5px] tabular-nums opacity-85">
                      {`Exp ${m.turningPointExpectancyR >= 0 ? "+" : ""}${m.turningPointExpectancyR.toFixed(2)}R`}
                    </span>
                  </button>
                </div>

                {/* Row 3: Calibration & Mode Footer */}
                <div className="px-2 pb-1.5 pt-0.5 flex items-center justify-between gap-2 text-[0.625rem] font-mono text-muted-foreground">
                  <span className="tabular-nums truncate">
                    {`Brier ${m.brierScore.toFixed(3)} · N ${m.evaluatedBars}`}
                  </span>
                  {params.displayMode !== "all" && onChangeDisplayMode ? (
                    <button
                      type="button"
                      onClick={() => onChangeDisplayMode("all")}
                      className="px-1.5 py-0.5 rounded bg-primary/15 text-primary hover:bg-primary/25 font-semibold cursor-pointer shrink-0"
                    >
                      {isVi ? "Cả 3" : "All 3"}
                    </button>
                  ) : (
                    <span
                      className={cn(
                        "font-semibold shrink-0",
                        m.brierScore <= 0.25 ? "text-bull" : "text-warn",
                      )}
                    >
                      {m.brierScore <= 0.25
                        ? isVi
                          ? "Chuẩn xác"
                          : "Calibrated"
                        : isVi
                          ? "Biên yếu"
                          : "Weak Edge"}
                    </span>
                  )}
                </div>
              </>
            )}
          </div>

          <HudPositionGrid
            position={position}
            isVi={isVi}
            visible={posMenuOpen}
            ariaLabel={isVi ? "Lưới vị trí bảng dự báo ML" : "ML forecast HUD position grid"}
            onSelect={selectPosition}
            className={cn(
              "p-1.5 transition-[opacity,transform] duration-[150ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
              posMenuOpen
                ? "relative opacity-100 scale-100"
                : "absolute inset-0 opacity-0 scale-[0.97] pointer-events-none",
            )}
          />
        </div>
      </CollapsibleContent>
    </div>
  );
}

export const ForecastHud = memo(ForecastHudImpl);
