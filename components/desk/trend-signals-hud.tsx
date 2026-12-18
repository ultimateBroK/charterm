"use client";

import { memo, useState, type CSSProperties } from "react";
import { CompassIcon } from "lucide-react";
import { Badge } from "@/components/panelui/badge";
import { CollapsibleContent, ToggleChevron } from "@/components/panelui/collapsible-motion";
import {
  FROSTED_PANEL_CARD,
  FROSTED_POPOVER_SURFACE,
} from "@/components/panelui/frosted-surface";
import {
  getHudPositionClasses,
  getHudPositionLabel,
  HudPositionGrid,
  HudPositionMiniIcon,
  useDockableHudPosition,
} from "@/components/desk/hud-position";
import {
  TREND_ENGINE_LABELS,
  type TrendSignalsChartResult,
} from "@/lib/desk/trend-signals-indicator";
import type { IndicatorParams } from "@/lib/desk/indicator-params";
import { cn } from "@/lib/utils";

const TREND_SIGNALS_HUD_POS_KEY = "charterm:trend-signals-hud-position";

export interface TrendSignalsHudProps {
  visible: boolean;
  indicator: TrendSignalsChartResult | null;
  params: IndicatorParams["trend_signals"];
  isVi: boolean;
  topOffset?: boolean;
  leftOffset?: boolean;
  drawingRailOffset?: boolean;
  bottomOffset?: boolean;
  mobileTopOffsetPx?: number;
  mobileBottomOffsetPx?: number;
  className?: string;
}

export const TrendSignalsHud = memo(function TrendSignalsHud({
  visible,
  indicator,
  params,
  isVi,
  topOffset = false,
  leftOffset = false,
  drawingRailOffset = false,
  bottomOffset = false,
  mobileTopOffsetPx,
  mobileBottomOffsetPx,
  className,
}: TrendSignalsHudProps) {
  const [expanded, setExpanded] = useState(true);
  const {
    hudRef,
    position,
    posMenuOpen,
    setPosMenuOpen,
    selectPosition,
  } = useDockableHudPosition(TREND_SIGNALS_HUD_POS_KEY, "bottom-right");

  if (!visible || !params.showPerfTable || !indicator) return null;

  const { result, decimals } = indicator;
  const { stats, currentTrade } = result;
  const fmtPx = (v: number | null | undefined) =>
    typeof v === "number" && Number.isFinite(v) ? v.toFixed(decimals) : "—";

  const credLabel =
    stats.credibility === "excellent"
      ? isVi
        ? "XUẤT SẮC"
        : "EXCELLENT"
      : stats.credibility === "profitable"
        ? isVi
          ? "HIỆU QUẢ"
          : "PROFITABLE"
        : isVi
          ? "CẦN TỐI ƯU"
          : "UNDERPERFORMING";

  const credVariant: "success" | "info" | "destructive" =
    stats.credibility === "excellent"
      ? "success"
      : stats.credibility === "profitable"
        ? "info"
        : "destructive";

  const statusDotClass =
    stats.credibility === "excellent"
      ? "bg-bull"
      : stats.credibility === "profitable"
        ? "bg-info"
        : "bg-bear";

  const netColor =
    stats.netR > 0 ? "text-bull" : stats.netR < 0 ? "text-bear" : "text-foreground";
  const wrGood = stats.netR > 0 || stats.winRatePct >= 45;

  const engineMeta = TREND_ENGINE_LABELS[params.engine];
  const isTopDocked = position.startsWith("top-");
  const mobileTopStyle =
    isTopDocked && typeof mobileTopOffsetPx === "number" && mobileTopOffsetPx > 0
      ? ({ "--hud-mobile-top": `${mobileTopOffsetPx}px` } as CSSProperties)
      : undefined;
  const mobileBottomStyle =
    !isTopDocked && typeof mobileBottomOffsetPx === "number" && mobileBottomOffsetPx > 0
      ? ({ "--hud-mobile-bottom": `${mobileBottomOffsetPx}px` } as CSSProperties)
      : undefined;

  return (
    <section
      ref={hudRef}
      data-testid="trend-signals-hud"
      data-hud-position={position}
      aria-label={isVi ? "Độ uy tín tín hiệu Trend Signals Pro" : "Trend Signals Pro Credibility & Win Rate Stats"}
      style={{ ...mobileTopStyle, ...mobileBottomStyle }}
      className={cn(
        "absolute z-20 pointer-events-auto select-none transition-[top,bottom] duration-[220ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
        getHudPositionClasses(position, { topOffset, leftOffset, drawingRailOffset, bottomOffset }),
        mobileTopStyle && "max-sm:top-[var(--hud-mobile-top)]",
        mobileBottomStyle && "max-sm:bottom-[var(--hud-mobile-bottom)]",
        expanded ? "w-[min(21.5rem,calc(100%-5.25rem))]" : "w-auto max-w-[calc(100%-5.25rem)]",
        "rounded-xl",
        FROSTED_POPOVER_SURFACE,
        "bg-card/95 dark:bg-popover/94 backdrop-blur-none shadow-none",
        className,
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
        <button
          type="button"
          onClick={() => {
            const next = !expanded;
            setExpanded(next);
            if (!next) setPosMenuOpen(false);
          }}
          aria-expanded={expanded}
          className="flex items-center gap-1.5 min-w-0 text-left touch-manipulation"
        >
          <span className={cn("size-1.5 rounded-full shrink-0", statusDotClass)} aria-hidden="true" />
          <CompassIcon className="size-3.5 text-info shrink-0" aria-hidden="true" />
          <span className="font-mono text-xs font-bold tracking-tight text-foreground truncate">
            {isVi ? "UY TÍN TÍN HIỆU" : "SIGNAL STATS"}
          </span>
          {!expanded ? (
            <span className="flex items-center gap-1.5 font-mono text-[0.6875rem] tabular-nums whitespace-nowrap">
              <span className={cn("font-semibold", netColor)}>
                {stats.netR >= 0 ? `+${stats.netR}R` : `${stats.netR}R`}
              </span>
              <span className="text-muted-foreground font-medium">
                WR {stats.winRatePct}% · {stats.totalSignals}
              </span>
            </span>
          ) : (
            <Badge
              variant={credVariant}
              size="sm"
              className="font-mono text-[0.625rem] px-1.5 py-0 shrink-0"
            >
              {credLabel}
            </Badge>
          )}
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            aria-expanded={expanded && posMenuOpen}
            onClick={() => {
              if (!expanded) {
                setExpanded(true);
                setPosMenuOpen(true);
              } else {
                setPosMenuOpen((v) => !v);
              }
            }}
            title={`${isVi ? "Vị trí" : "Position"}: ${getHudPositionLabel(position, isVi)}`}
            aria-label={isVi ? "Chọn vị trí bảng tín hiệu" : "Select Signal Stats HUD position"}
            className={cn(
              "inline-flex size-6 items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors cursor-pointer touch-manipulation",
              expanded && posMenuOpen && "bg-primary/15 text-primary hover:text-primary",
            )}
          >
            <HudPositionMiniIcon position={position} />
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !expanded;
              setExpanded(next);
              if (!next) setPosMenuOpen(false);
            }}
            aria-label={
              expanded
                ? isVi
                  ? "Thu gọn bảng tín hiệu"
                  : "Collapse Signal Stats HUD"
                : isVi
                  ? "Mở rộng bảng tín hiệu"
                  : "Expand Signal Stats HUD"
            }
            className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors"
          >
            <ToggleChevron open={expanded} className="size-3.5" />
          </button>
        </div>
      </div>

      <CollapsibleContent open={expanded}>
        <div
          className={cn(
            "relative border-t border-border/60 px-2.5 py-2",
            posMenuOpen && "min-h-[104px]",
          )}
        >
          <div
            aria-hidden={posMenuOpen || undefined}
            className={cn(
              "space-y-2 transition-[opacity,transform] duration-[150ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
              posMenuOpen
                ? "opacity-0 scale-[0.97] pointer-events-none"
                : "relative opacity-100 scale-100",
            )}
          >
            {/* Top 4-cell Summary Strip */}
            <div className="grid grid-cols-4 gap-1 font-mono tabular-nums">
              <div className={cn("rounded-lg px-1.5 py-1", FROSTED_PANEL_CARD)}>
                <div className="text-[0.625rem] font-medium uppercase text-muted-foreground">
                  {isVi ? "Tổng R" : "Net R"}
                </div>
                <div className={cn("text-xs font-bold leading-tight", netColor)}>
                  {stats.netR >= 0 ? `+${stats.netR}R` : `${stats.netR}R`}
                </div>
                <div className="text-[0.625rem] text-muted-foreground truncate">
                  {stats.totalSignals} {isVi ? "lệnh" : "sig"}
                </div>
              </div>

              <div className={cn("rounded-lg px-1.5 py-1", FROSTED_PANEL_CARD)}>
                <div className="text-[0.625rem] font-medium uppercase text-muted-foreground">
                  {isVi ? "Thắng" : "WR TP1+"}
                </div>
                <div className={cn("text-xs font-bold leading-tight", wrGood ? "text-bull" : "text-bear")}>
                  {stats.winRatePct}%
                </div>
                <div className="text-[0.625rem] text-muted-foreground truncate">
                  {stats.tp1Hits}/{stats.totalSignals}
                </div>
              </div>

              <div className={cn("rounded-lg px-1.5 py-1", FROSTED_PANEL_CARD)}>
                <div className="text-[0.625rem] font-medium uppercase text-muted-foreground">
                  TP2 / TP3
                </div>
                <div className="text-xs font-bold leading-tight text-foreground">
                  {stats.tp2RatePct}%
                </div>
                <div className="text-[0.625rem] text-muted-foreground truncate">
                  TP3 {stats.tp3RatePct}%
                </div>
              </div>

              <div className={cn("rounded-lg px-1.5 py-1", FROSTED_PANEL_CARD)}>
                <div className="text-[0.625rem] font-medium uppercase text-muted-foreground">
                  BE / SL
                </div>
                <div className="text-xs font-bold leading-tight text-bear">
                  {stats.slRatePct}%
                </div>
                <div className="text-[0.625rem] text-info truncate">
                  BE {stats.beRatePct}%
                </div>
              </div>
            </div>

            {/* Detailed Pine-parity Performance Table */}
            <div
              className={cn(
                "rounded-lg divide-y divide-border/50 font-mono text-[0.6875rem] tabular-nums overflow-hidden",
                FROSTED_PANEL_CARD,
              )}
            >
              <div className="flex items-center justify-between px-2 py-1">
                <span className="text-muted-foreground">
                  {isVi ? "Đạt mục tiêu TP1 (1R)" : "Target TP1 Hit"}
                </span>
                <span className="font-semibold text-bull">
                  {stats.tp1Hits} ({stats.winRatePct}%)
                </span>
              </div>
              <div className="flex items-center justify-between px-2 py-1">
                <span className="text-muted-foreground">
                  {isVi ? "Đạt mục tiêu TP2 (2R)" : "Target TP2 Hit"}
                </span>
                <span className="font-semibold text-bull">
                  {stats.tp2Hits} ({stats.tp2RatePct}%)
                </span>
              </div>
              <div className="flex items-center justify-between px-2 py-1">
                <span className="text-muted-foreground">
                  {isVi ? "Đạt mục tiêu TP3 (3R)" : "Target TP3 Hit"}
                </span>
                <span className="font-semibold text-bull">
                  {stats.tp3Hits} ({stats.tp3RatePct}%)
                </span>
              </div>
              <div className="flex items-center justify-between px-2 py-1">
                <span className="text-muted-foreground">
                  {isVi ? "Bảo toàn Hòa Vốn (BE)" : "Breakeven Exit (BE)"}
                </span>
                <span className="font-semibold text-info">
                  {stats.beExits} ({stats.beRatePct}%)
                </span>
              </div>
              <div className="flex items-center justify-between px-2 py-1">
                <span className="text-muted-foreground">
                  {isVi ? "Chạm Dừng Lỗ (Full SL)" : "Stop Loss Hit (SL)"}
                </span>
                <span className="font-semibold text-bear">
                  {stats.slHits} ({stats.slRatePct}%)
                </span>
              </div>
            </div>

            {/* Active / Latest TP-SL Plan Card */}
            {currentTrade ? (
              <div
                className={cn(
                  "rounded-lg px-2 py-1.5 space-y-1 font-mono text-[0.6875rem] tabular-nums",
                  FROSTED_PANEL_CARD,
                )}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1">
                    <Badge
                      variant={currentTrade.isLong ? "success" : "destructive"}
                      size="sm"
                      className="font-mono text-[0.625rem] px-1.5 py-0"
                    >
                      {currentTrade.isLong ? "BUY" : "SELL"}
                    </Badge>
                    <Badge
                      variant={
                        currentTrade.isActive
                          ? "info"
                          : currentTrade.slHit
                            ? "destructive"
                            : "outline"
                      }
                      size="sm"
                      className="font-mono text-[0.625rem] px-1.5 py-0"
                    >
                      {currentTrade.isActive
                        ? isVi
                          ? "ĐANG CHẠY"
                          : "ACTIVE"
                        : currentTrade.slHit
                          ? "SL"
                          : currentTrade.beHit
                            ? "BE"
                            : currentTrade.exitReason.toUpperCase()}
                    </Badge>
                  </div>
                  <span className="text-[0.625rem] text-muted-foreground truncate">
                    {engineMeta.short} · {params.sensitivity.toFixed(1)}x
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1.5">
                  <span>
                    E <strong>{fmtPx(currentTrade.entryPrice)}</strong>
                  </span>
                  <span className="text-bear font-medium">
                    SL {fmtPx(currentTrade.slPrice)}
                  </span>
                  <span className="text-bull font-medium">
                    TP1 {fmtPx(currentTrade.tp1Price)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1.5 text-[0.625rem] text-muted-foreground">
                  <span className="text-bull">TP2 {fmtPx(currentTrade.tp2Price)}</span>
                  <span className="text-bull">TP3 {fmtPx(currentTrade.tp3Price)}</span>
                  <span>
                    Split {stats.splitNetR >= 0 ? `+${stats.splitNetR}R` : `${stats.splitNetR}R`} · PF{" "}
                    {stats.splitProfitFactor}
                  </span>
                </div>
              </div>
            ) : (
              <div className="text-[0.6875rem] font-mono text-muted-foreground">
                {isVi
                  ? `Động cơ ${engineMeta.short}: chưa có tín hiệu đảo chiều trên khung này.`
                  : `${engineMeta.short} engine: no crossover signals on loaded bars.`}
              </div>
            )}
          </div>

          <HudPositionGrid
            position={position}
            isVi={isVi}
            visible={posMenuOpen}
            ariaLabel={isVi ? "Lưới vị trí bảng tín hiệu" : "Signal Stats HUD position grid"}
            onSelect={selectPosition}
            className={cn(
              "absolute inset-0 px-2.5 py-2 transition-[opacity,transform] duration-[150ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
              posMenuOpen
                ? "opacity-100 scale-100"
                : "opacity-0 scale-[0.97] pointer-events-none",
            )}
          />
        </div>
      </CollapsibleContent>
    </section>
  );
});
