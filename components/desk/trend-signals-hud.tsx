"use client";

import { memo, useRef, useState, type CSSProperties } from "react";
import { CompassIcon } from "lucide-react";
import { CollapsibleContent, ToggleChevron } from "@/components/panelui/collapsible-motion";
import { FROSTED_CHART_HUD_CARD } from "@/components/panelui/frosted-surface";
import {
  getHudPositionClasses,
  getHudPositionLabel,
  HudPositionGrid,
  HudPositionMiniIcon,
  useDockableHudPosition,
  useIndicatorPresence,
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
  chartTheme?: "light" | "dark";
  /** Smaller footprint tuned for split 2-chart panes. */
  compact?: boolean;
  /** Optional localStorage key so split panes dock independently. */
  positionStorageKey?: string;
  topOffset?: boolean;
  leftOffset?: boolean;
  drawingRailOffset?: boolean;
  bottomOffset?: boolean;
  decisionStripOffset?: boolean;
  decisionStripHasMarks?: boolean;
  mobileTopOffsetPx?: number;
  mobileBottomOffsetPx?: number;
  stackOffsetPx?: number;
  className?: string;
}

function getCredMeta(credibility: TrendSignalsChartResult["result"]["stats"]["credibility"], isVi: boolean) {
  const label =
    credibility === "excellent"
      ? isVi
        ? "XUẤT SẮC"
        : "EXCELLENT"
      : credibility === "profitable"
        ? isVi
          ? "HIỆU QUẢ"
          : "PROFITABLE"
        : isVi
          ? "CẦN TỐI ƯU"
          : "UNDERPERFORMING";

  const pillClass =
    credibility === "excellent"
      ? "bg-bull/15 text-bull border-bull/45"
      : credibility === "profitable"
        ? "bg-info/15 text-info border-info/45"
        : "bg-bear/15 text-bear border-bear/45";

  const dotClass =
    credibility === "excellent"
      ? "bg-bull"
      : credibility === "profitable"
        ? "bg-info"
        : "bg-bear";

  return { label, pillClass, dotClass };
}

function formatSignedR(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return rounded >= 0 ? `+${rounded}R` : `${rounded}R`;
}

export const TrendSignalsHud = memo(function TrendSignalsHud({
  visible,
  indicator,
  params,
  isVi,
  chartTheme,
  compact = false,
  positionStorageKey = TREND_SIGNALS_HUD_POS_KEY,
  topOffset = false,
  leftOffset = false,
  drawingRailOffset = false,
  bottomOffset = false,
  decisionStripOffset = false,
  decisionStripHasMarks = false,
  mobileTopOffsetPx,
  mobileBottomOffsetPx,
  stackOffsetPx,
  className,
}: TrendSignalsHudProps) {
  const [expanded, setExpanded] = useState(true);
  const {
    hudRef,
    position,
    posMenuOpen,
    setPosMenuOpen,
    selectPosition,
  } = useDockableHudPosition(positionStorageKey, "bottom-right");

  const isVisible = Boolean(visible && params.showPerfTable && indicator);
  const lastIndicatorRef = useRef<TrendSignalsChartResult | null>(isVisible ? indicator : null);
  if (isVisible && indicator) {
    lastIndicatorRef.current = indicator;
  }
  const { rendered, shown } = useIndicatorPresence(isVisible, 200);
  const activeIndicator = isVisible ? indicator : lastIndicatorRef.current;

  if (!rendered || !activeIndicator) return null;

  const { result, decimals } = activeIndicator;
  const { stats, currentTrade } = result;
  const fmtPx = (v: number | null | undefined) =>
    typeof v === "number" && Number.isFinite(v) ? v.toFixed(decimals) : "—";

  const cred = getCredMeta(stats.credibility, isVi);
  const netColor =
    stats.netR > 0 ? "text-bull" : stats.netR < 0 ? "text-bear" : "text-foreground";
  const splitColor =
    stats.splitNetR > 0 ? "text-bull" : stats.splitNetR < 0 ? "text-bear" : "text-foreground";
  const wrGood = stats.netR > 0 || stats.winRatePct >= 45;
  const winBarPct =
    stats.totalSignals > 0
      ? Math.min(100, Math.max(0, (stats.tp1Hits / stats.totalSignals) * 100))
      : 0;
  const slBarPct =
    stats.totalSignals > 0
      ? Math.min(100 - winBarPct, Math.max(0, (stats.slHits / stats.totalSignals) * 100))
      : 0;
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

  const stackStyle: CSSProperties | undefined =
    typeof stackOffsetPx === "number" && stackOffsetPx > 0
      ? isTopDocked
        ? { marginTop: `${stackOffsetPx}px` }
        : { marginBottom: `${stackOffsetPx}px` }
      : undefined;

  return (
    <section
      ref={hudRef}
      data-testid="trend-signals-hud"
      data-hud-position={position}
      data-hud-compact={compact ? "true" : "false"}
      data-chart-theme={chartTheme}
      aria-hidden={!shown || undefined}
      aria-label={isVi ? "Độ uy tín tín hiệu Trend Signals Pro" : "Trend Signals Pro Credibility & Win Rate Stats"}
      style={{ ...mobileTopStyle, ...mobileBottomStyle, ...stackStyle }}
      className={cn(
        "absolute z-20 select-none transition-[left,top,bottom,margin-top,margin-bottom,width,opacity,scale,translate] duration-[220ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
        shown
          ? "pointer-events-auto opacity-100 scale-100 translate-y-0"
          : "pointer-events-none opacity-0 scale-[0.96] translate-y-1",
        getHudPositionClasses(position, {
          topOffset,
          leftOffset,
          drawingRailOffset,
          bottomOffset,
          decisionStripOffset,
          decisionStripHasMarks,
        }),
        mobileTopStyle && "max-sm:top-[var(--hud-mobile-top)]",
        mobileBottomStyle && "max-sm:bottom-[var(--hud-mobile-bottom)]",
        expanded
          ? compact
            ? "w-[min(278px,calc(100%-4.25rem))]"
            : "w-[min(308px,calc(100%-4.5rem))]"
          : "w-auto max-w-[calc(100%-4.5rem)]",
        "rounded-xl overflow-hidden",
        FROSTED_CHART_HUD_CARD,
        className,
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-2.5 py-1">
        <button
          type="button"
          onClick={() => {
            const next = !expanded;
            setExpanded(next);
            if (!next) setPosMenuOpen(false);
          }}
          aria-expanded={expanded}
          className="flex items-center gap-1.5 min-w-0 text-left touch-manipulation cursor-pointer"
        >
          <span className={cn("size-1.5 rounded-full shrink-0", cred.dotClass)} aria-hidden="true" />
          <CompassIcon className={cn("text-info shrink-0", compact ? "size-3" : "size-3.5")} aria-hidden="true" />
          <span
            className={cn(
              "font-mono font-bold tracking-tight text-foreground truncate",
              compact ? "text-[0.65625rem]" : "text-[0.6875rem]",
            )}
          >
            {isVi ? "UY TÍN TÍN HIỆU" : "SIGNAL STATS"}
          </span>
          {!expanded ? (
            <span className="flex items-center gap-1 font-mono text-[0.625rem] tabular-nums whitespace-nowrap">
              <span className={cn("font-bold", netColor)}>{formatSignedR(stats.netR)}</span>
              <span className="text-muted-foreground font-semibold">
                {stats.winRatePct}% · {stats.totalSignals}
              </span>
            </span>
          ) : (
            <span
              className={cn(
                "inline-flex items-center rounded border px-1 py-0.5 font-mono text-[0.5rem] font-bold leading-none tracking-wide shrink-0",
                cred.pillClass,
              )}
            >
              {cred.label}
            </span>
          )}
        </button>

        <div className="flex items-center gap-0.5 shrink-0">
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
              "inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/70 transition-colors cursor-pointer touch-manipulation",
              compact ? "size-5" : "size-6",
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
            className={cn(
              "inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/70 transition-colors cursor-pointer",
              compact ? "size-5" : "size-6",
            )}
          >
            <ToggleChevron open={expanded} className={compact ? "size-3" : "size-3.5"} />
          </button>
        </div>
      </div>

      <CollapsibleContent open={expanded}>
        <div
          className={cn(
            "relative border-t border-border/80 dark:border-white/[0.07]",
            posMenuOpen && "min-h-[104px]",
          )}
        >
          <div
            aria-hidden={posMenuOpen || undefined}
            className={cn(
              "divide-y divide-border/80 dark:divide-white/12 transition-[opacity,transform] duration-[150ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
              posMenuOpen
                ? "opacity-0 scale-[0.97] pointer-events-none"
                : "relative opacity-100 scale-100",
            )}
          >
            {/* Band 1: 4-cell KPI strip */}
            <div className="grid grid-cols-4 divide-x divide-border/75 dark:divide-white/10 font-mono tabular-nums">
              <div className="px-2 py-1">
                <div className="text-[0.53125rem] font-semibold uppercase tracking-wide text-muted-foreground leading-tight">
                  {isVi ? "Tổng R" : "Net R"}
                </div>
                <div className={cn("font-bold leading-tight whitespace-nowrap", compact ? "text-[0.71875rem]" : "text-[0.75rem]", netColor)}>
                  {formatSignedR(stats.netR)}
                </div>
                <div className="text-[0.53125rem] font-medium text-muted-foreground truncate leading-tight">
                  {stats.totalSignals} {isVi ? "lệnh" : "sig"}
                </div>
              </div>

              <div className="px-2 py-1">
                <div className="text-[0.53125rem] font-semibold uppercase tracking-wide text-muted-foreground leading-tight">
                  {isVi ? "Thắng" : "WR TP1+"}
                </div>
                <div className={cn("font-bold leading-tight whitespace-nowrap", compact ? "text-[0.71875rem]" : "text-[0.75rem]", wrGood ? "text-bull" : "text-bear")}>
                  {stats.winRatePct}%
                </div>
                <div className="text-[0.53125rem] font-medium text-muted-foreground truncate leading-tight">
                  {stats.tp1Hits}/{stats.totalSignals}
                </div>
              </div>

              <div className="px-2 py-1">
                <div className="text-[0.53125rem] font-semibold uppercase tracking-wide text-muted-foreground leading-tight">
                  Split
                </div>
                <div className={cn("font-bold leading-tight whitespace-nowrap", compact ? "text-[0.71875rem]" : "text-[0.75rem]", splitColor)}>
                  {formatSignedR(stats.splitNetR)}
                </div>
                <div className="text-[0.53125rem] font-semibold text-foreground/85 truncate leading-tight">
                  PF {stats.splitProfitFactor}
                </div>
              </div>

              <div className="px-2 py-1">
                <div className="text-[0.53125rem] font-semibold uppercase tracking-wide text-muted-foreground leading-tight">
                  SL / BE
                </div>
                <div className={cn("font-bold leading-tight text-bear whitespace-nowrap", compact ? "text-[0.71875rem]" : "text-[0.75rem]")}>
                  {stats.slRatePct}%
                </div>
                <div className="text-[0.53125rem] font-semibold text-info truncate leading-tight">
                  BE {stats.beRatePct}%
                </div>
              </div>
            </div>

            {/* Band 2: Ratio bar + compact TP/SL breakdown */}
            <div className={cn("px-2.5 py-1 font-mono tabular-nums", compact ? "text-[0.59375rem]" : "text-[0.625rem]")}>
              {stats.totalSignals > 0 ? (
                <div
                  className="mb-1 flex h-1 w-full overflow-hidden rounded-full bg-muted"
                  aria-hidden="true"
                >
                  <div className="h-full bg-bull" style={{ width: `${winBarPct}%` }} />
                  <div className="h-full bg-bear" style={{ width: `${slBarPct}%` }} />
                </div>
              ) : null}

              <div className="grid grid-cols-[1.08fr_0.92fr] gap-x-2 leading-snug">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center justify-between gap-1 whitespace-nowrap">
                    <span className="text-muted-foreground font-medium">TP1 (1R)</span>
                    <span className="font-bold text-bull">
                      {stats.tp1Hits} ({stats.winRatePct}%)
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1 whitespace-nowrap">
                    <span className="text-muted-foreground font-medium">TP2 (2R)</span>
                    <span className="font-bold text-bull">
                      {stats.tp2Hits} ({stats.tp2RatePct}%)
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1 whitespace-nowrap">
                    <span className="text-muted-foreground font-medium">TP3 (3R)</span>
                    <span className="font-bold text-bull">
                      {stats.tp3Hits} ({stats.tp3RatePct}%)
                    </span>
                  </div>
                </div>

                <div className="space-y-0.5 border-l border-border/75 dark:border-white/[0.06] pl-2 min-w-0">
                  <div className="flex items-center justify-between gap-1 whitespace-nowrap">
                    <span className="text-muted-foreground font-medium">{isVi ? "Hòa (BE)" : "BE"}</span>
                    <span className="font-bold text-info">
                      {stats.beExits} ({stats.beRatePct}%)
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1 whitespace-nowrap">
                    <span className="text-muted-foreground font-medium">{isVi ? "Lỗ (SL)" : "SL"}</span>
                    <span className="font-bold text-bear">
                      {stats.slHits} ({stats.slRatePct}%)
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1 whitespace-nowrap">
                    <span className="text-muted-foreground font-medium">{isVi ? "Lọc" : "Eng"}</span>
                    <span className="font-semibold text-foreground truncate">
                      {engineMeta.short} · {params.sensitivity.toFixed(1)}x
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Band 3: Active / Latest TP-SL Plan */}
            {currentTrade ? (
              <div className={cn("px-2.5 py-1 font-mono tabular-nums", compact ? "text-[0.59375rem]" : "text-[0.625rem]")}>
                <div className="flex items-center justify-between gap-1.5 whitespace-nowrap">
                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      className={cn(
                        "inline-flex items-center rounded px-1 py-0.5 text-[0.5rem] font-bold leading-none tracking-wide",
                        currentTrade.isLong
                          ? "bg-bull text-bull-foreground"
                          : "bg-bear text-bear-foreground",
                      )}
                    >
                      {currentTrade.isLong ? "BUY" : "SELL"}
                    </span>
                    <span
                      className={cn(
                        "inline-flex items-center rounded border px-1 py-0.5 text-[0.5rem] font-bold leading-none",
                        currentTrade.isActive
                          ? "bg-info/15 text-info border-info/45"
                          : currentTrade.slHit
                            ? "bg-bear/15 text-bear border-bear/45"
                            : "bg-muted text-foreground border-border-strong",
                      )}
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
                    </span>
                  </div>
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="text-foreground">
                      <span className="text-muted-foreground font-medium">E</span>{" "}
                      <strong className="font-bold">{fmtPx(currentTrade.entryPrice)}</strong>
                    </span>
                    <span className="text-border-strong" aria-hidden="true">·</span>
                    <span className="text-bear font-bold">
                      SL {fmtPx(currentTrade.slPrice)}
                    </span>
                  </div>
                </div>
                <div className="mt-0.5 grid grid-cols-3 gap-1 font-bold text-bull whitespace-nowrap">
                  <span className="text-left">TP1 {fmtPx(currentTrade.tp1Price)}</span>
                  <span className="text-center">TP2 {fmtPx(currentTrade.tp2Price)}</span>
                  <span className="text-right">TP3 {fmtPx(currentTrade.tp3Price)}</span>
                </div>
              </div>
            ) : (
              <div className={cn("font-mono text-muted-foreground", compact ? "px-2 py-1 text-[0.5625rem]" : "px-2.5 py-1.5 text-[0.6875rem]")}>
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
              "absolute inset-0 bg-card/98 dark:bg-card/98 px-2.5 py-2 transition-[opacity,transform] duration-[150ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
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
