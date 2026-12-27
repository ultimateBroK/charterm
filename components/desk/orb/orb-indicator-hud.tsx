"use client";

import { memo, useRef, useState } from "react";
import { TargetIcon } from "lucide-react";
import type { OrbSignalRecord } from "@/lib/orb/orb-engine";
import type { OrbIndicatorStats } from "@/lib/orb/orb-chart-indicator";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { CollapsibleContent, ToggleChevron } from "@/components/panelui/collapsible-motion";
import {
  FROSTED_CHART_HUD_CARD,
  FROSTED_PANEL_CARD,
} from "@/components/panelui/frosted-surface";
import {
  getHudPositionClasses,
  getHudPositionLabel,
  HudPositionGrid,
  HudPositionMiniIcon,
  useDockableHudPosition,
  useIndicatorPresence,
} from "@/components/desk/hud-position";

function orbStatusBadgeVariant(
  status: OrbSignalRecord["status"],
): "success" | "destructive" | "warning" | "info" | "outline" {
  switch (status) {
    case "TP_HIT":
      return "success";
    case "SL_HIT":
      return "destructive";
    case "ACTIVE":
      return "info";
    case "PENDING":
      return "warning";
    default:
      return "outline";
  }
}

const ORB_HUD_POSITION_KEY = "charterm:orb-hud-position";

export interface OrbIndicatorHudProps {
  stats: OrbIndicatorStats | null;
  visible: boolean;
  isVi: boolean;
  onSelectTimeframe?: (tf: string) => void;
  topOffset?: boolean;
  leftOffset?: boolean;
  drawingRailOffset?: boolean;
  stackOffsetPx?: number;
  className?: string;
}

function shortStatusLabel(status: string, isVi: boolean): string {
  switch (status) {
    case "TP_HIT":
      return "TP 2R";
    case "SL_HIT":
      return "SL -1R";
    case "ACTIVE":
      return isVi ? "CHẠY" : "LIVE";
    case "PENDING":
      return isVi ? "CHỜ" : "PEND";
    case "EXPIRED":
      return isVi ? "HẾT HẠN" : "EXP";
    case "INVALIDATED":
      return isVi ? "HỦY" : "VOID";
    default:
      return status;
  }
}

export const OrbIndicatorHud = memo(function OrbIndicatorHud({
  stats: statsProp,
  visible,
  isVi,
  onSelectTimeframe,
  topOffset = false,
  leftOffset = false,
  drawingRailOffset = false,
  stackOffsetPx,
  className,
}: OrbIndicatorHudProps) {
  const [expanded, setExpanded] = useState(true);
  const {
    hudRef,
    position,
    posMenuOpen,
    setPosMenuOpen,
    selectPosition,
  } = useDockableHudPosition(ORB_HUD_POSITION_KEY, "bottom-right");

  const isVisible = Boolean(visible && statsProp);
  const lastStatsRef = useRef<OrbIndicatorStats | null>(isVisible ? statsProp : null);
  if (isVisible && statsProp) {
    lastStatsRef.current = statsProp;
  }
  const { rendered, shown } = useIndicatorPresence(isVisible, 200);
  const stats = isVisible ? statsProp : lastStatsRef.current;

  if (!rendered || !stats) return null;

  const dec = stats.decimals;
  const fmtPx = (v: number | null) =>
    typeof v === "number" && Number.isFinite(v) ? v.toFixed(dec) : "—";

  const phaseDotClass =
    stats.phase === "scanning_fvg"
      ? "bg-bull"
      : stats.phase === "forming_or"
        ? "bg-warn"
        : "bg-muted-foreground/50";

  const pnlColor =
    stats.totalPnlR > 0
      ? "text-bull"
      : stats.totalPnlR < 0
        ? "text-bear"
        : "text-foreground";

  const isTopDocked = position.startsWith("top-");
  const stackStyle =
    typeof stackOffsetPx === "number" && stackOffsetPx > 0
      ? isTopDocked
        ? { marginTop: `${stackOffsetPx}px` }
        : { marginBottom: `${stackOffsetPx}px` }
      : undefined;

  return (
    <section
      ref={hudRef}
      data-testid="orb-indicator-hud"
      data-hud-position={position}
      aria-hidden={!shown || undefined}
      aria-label={isVi ? "Thống kê chỉ báo NY ORB + FVG" : "NY ORB + FVG Indicator Stats"}
      style={stackStyle}
      className={cn(
        "absolute z-20 select-none transition-[left,top,bottom,margin-top,margin-bottom,opacity,scale,translate] duration-[220ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
        shown
          ? "pointer-events-auto opacity-100 scale-100 translate-y-0"
          : "pointer-events-none opacity-0 scale-[0.96] translate-y-1",
        getHudPositionClasses(position, { topOffset, leftOffset, drawingRailOffset }),
        expanded ? "w-[min(21rem,calc(100%-5.25rem))]" : "w-auto max-w-[calc(100%-5.25rem)]",
        "rounded-xl",
        FROSTED_CHART_HUD_CARD,
        className,
      )}
    >
      {/* Compact Header / Collapsed Trigger */}
      <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
        <button
          type="button"
          onClick={() => {
            setExpanded((v) => {
              if (v) setPosMenuOpen(false);
              return !v;
            });
          }}
          aria-expanded={expanded}
          className="flex items-center gap-1.5 min-w-0 text-left touch-manipulation"
        >
          <span className={cn("size-1.5 rounded-full shrink-0", phaseDotClass)} aria-hidden="true" />
          <TargetIcon className="size-3.5 text-warn shrink-0" aria-hidden="true" />
          <span className="font-mono text-xs font-bold tracking-tight text-foreground truncate">
            ORB + FVG
          </span>
          {!expanded ? (
            stats.unsupportedTimeframe ? (
              <span className="font-mono text-[0.6875rem] font-medium text-warn whitespace-nowrap">
                · {isVi ? `Cần ${stats.recommendedTimeframe.toUpperCase()}` : `Use ${stats.recommendedTimeframe.toUpperCase()}`}
              </span>
            ) : (
              <span className="flex items-center gap-1.5 font-mono text-[0.6875rem] tabular-nums whitespace-nowrap">
                <span className={cn("font-semibold", pnlColor)}>
                  {stats.totalPnlR >= 0 ? `+${stats.totalPnlR}R` : `${stats.totalPnlR}R`}
                </span>
                <span className="text-muted-foreground font-medium">
                  WR {stats.winRatePct}% · PF {stats.profitFactor}
                </span>
              </span>
            )
          ) : (
            <span className="font-mono text-[0.6875rem] font-medium text-muted-foreground uppercase">
              {stats.scanTimeframe && stats.scanTimeframe !== stats.timeframe
                ? `${stats.timeframe} → ${stats.scanTimeframe}`
                : stats.timeframe}
            </span>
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
            aria-label={isVi ? "Chọn vị trí bảng ORB" : "Select ORB HUD position"}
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
              setExpanded((v) => {
                if (v) setPosMenuOpen(false);
                return !v;
              });
            }}
            aria-label={expanded ? (isVi ? "Thu gọn bảng ORB" : "Collapse ORB HUD") : (isVi ? "Mở rộng bảng ORB" : "Expand ORB HUD")}
            className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors"
          >
            <ToggleChevron open={expanded} className="size-3.5" />
          </button>
        </div>
      </div>

      <CollapsibleContent open={expanded}>
        <div className={cn("relative border-t border-border/60 px-2.5 py-2", posMenuOpen && "min-h-[104px]")}>
          <div
            aria-hidden={posMenuOpen || undefined}
            className={cn(
              "space-y-2 transition-[opacity,transform] duration-[150ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
              posMenuOpen
                ? "opacity-0 scale-[0.97] pointer-events-none"
                : "opacity-100 scale-100",
            )}
          >
          {stats.unsupportedTimeframe ? (
            <div className="space-y-2">
              <p className="text-[11px] text-muted-foreground leading-snug">
                {isVi
                  ? `Chiến thuật ORB(30m) + FVG cần khung nến ≤ M30 để đo hộp 09:30–10:00 NY (đề xuất ${stats.recommendedTimeframe.toUpperCase()} cho ${stats.symbol}).`
                  : `ORB(30m) + FVG requires intraday candles ≤ M30 to measure the 09:30–10:00 NY range (recommended ${stats.recommendedTimeframe.toUpperCase()} for ${stats.symbol}).`}
              </p>
              {onSelectTimeframe ? (
                <div className="flex items-center gap-1.5">
                  {(["m5", "m15"] as const).map((tf) => {
                    const isRec = tf === stats.recommendedTimeframe;
                    return (
                      <Button
                        key={tf}
                        type="button"
                        size="xs"
                        variant={isRec ? "default" : "outline"}
                        onClick={() => onSelectTimeframe(tf)}
                        className="h-7 px-2.5 font-mono text-[11px] touch-manipulation"
                      >
                        {isVi ? `Chuyển ${tf.toUpperCase()}` : `Switch ${tf.toUpperCase()}`}
                        {isRec ? (isVi ? " (Đề xuất)" : " (Best)") : ""}
                      </Button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          ) : (
            <>
              {/* 4-Cell Causal Performance Strip */}
              <div className="grid grid-cols-4 gap-1 font-mono tabular-nums">
                <div className={cn("rounded-lg px-1.5 py-1", FROSTED_PANEL_CARD)}>
                  <div className="text-[0.625rem] font-medium uppercase text-muted-foreground">
                    {isVi ? "Tổng R" : "Net R"}
                  </div>
                  <div className={cn("text-xs font-bold leading-tight", pnlColor)}>
                    {stats.totalPnlR >= 0 ? `+${stats.totalPnlR}R` : `${stats.totalPnlR}R`}
                  </div>
                  <div className="text-[0.625rem] text-muted-foreground truncate">
                    Exp {stats.expectancyR >= 0 ? `+${stats.expectancyR}` : stats.expectancyR}R
                  </div>
                </div>

                <div className={cn("rounded-lg px-1.5 py-1", FROSTED_PANEL_CARD)}>
                  <div className="text-[0.625rem] font-medium uppercase text-muted-foreground">WR</div>
                  <div className="text-xs font-bold leading-tight text-foreground">
                    {stats.winRatePct}%
                  </div>
                  <div className="text-[0.625rem] text-muted-foreground truncate">
                    {stats.wins}W/{stats.losses}L
                  </div>
                </div>

                <div className={cn("rounded-lg px-1.5 py-1", FROSTED_PANEL_CARD)}>
                  <div className="text-[0.625rem] font-medium uppercase text-muted-foreground">PF</div>
                  <div className="text-xs font-bold leading-tight text-foreground">
                    {stats.profitFactor}
                  </div>
                  <div className="text-[0.625rem] text-muted-foreground truncate">
                    {stats.closedTrades} {isVi ? "lệnh" : "trd"}
                  </div>
                </div>

                <div className={cn("rounded-lg px-1.5 py-1", FROSTED_PANEL_CARD)}>
                  <div className="text-[0.625rem] font-medium uppercase text-muted-foreground">Max DD</div>
                  <div className="text-xs font-bold leading-tight text-warn">
                    -{stats.maxDrawdownR}R
                  </div>
                  <div className="text-[0.625rem] text-muted-foreground truncate">
                    {stats.sessionsScanned} {isVi ? "phiên" : "sess"}
                  </div>
                </div>
              </div>

              {/* Session OR 30m + Clock Row */}
              <div className="flex items-center justify-between gap-2 text-[0.6875rem] font-mono tabular-nums">
                <span className="text-muted-foreground truncate">
                  OR30:{" "}
                  <strong className="text-warn">
                    {stats.orLow !== null && stats.orHigh !== null
                      ? `${fmtPx(stats.orLow)}–${fmtPx(stats.orHigh)}`
                      : isVi
                        ? "Chưa có"
                        : "None"}
                  </strong>
                </span>
                <span className="text-muted-foreground shrink-0">
                  NY {stats.nyTimeFormatted}
                </span>
              </div>

              {/* Latest Signal Strip */}
              {stats.latestSignal ? (
                <div className={cn("rounded-lg px-2 py-1.5 space-y-1 font-mono text-[0.6875rem] tabular-nums", FROSTED_PANEL_CARD)}>
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1">
                      <Badge
                        variant={stats.latestSignal.stance === "buy" ? "success" : "destructive"}
                        size="sm"
                        className="font-mono text-[0.625rem] px-1.5 py-0"
                      >
                        {stats.latestSignal.stance === "buy" ? "BUY" : "SELL"}
                      </Badge>
                      <Badge
                        variant={orbStatusBadgeVariant(stats.latestSignal.status)}
                        size="sm"
                        className="font-mono text-[0.625rem] px-1.5 py-0"
                      >
                        {shortStatusLabel(stats.latestSignal.status, isVi)}
                      </Badge>
                    </div>
                    <span className="text-muted-foreground">{stats.latestSignal.sessionDate}</span>
                  </div>
                  <div className="flex items-center justify-between gap-1.5 text-[0.6875rem]">
                    <span>E <strong>{fmtPx(stats.latestSignal.entryPrice)}</strong></span>
                    <span className="text-bear font-medium">SL {fmtPx(stats.latestSignal.stopLoss)}</span>
                    <span className="text-bull font-medium">TP {fmtPx(stats.latestSignal.takeProfit)}</span>
                  </div>
                </div>
              ) : (
                <div className="text-[0.6875rem] text-muted-foreground">
                  {isVi
                    ? `Đã quét ${stats.sessionsScanned} phiên NY trên biểu đồ — chưa có tín hiệu ORB+FVG.`
                    : `Scanned ${stats.sessionsScanned} NY sessions on chart — no ORB+FVG signals yet.`}
                </div>
              )}

              {/* Recent 5 Signals Outcome Micro-Strip */}
              {stats.recentSignals.length > 0 ? (
                <div className="flex items-center justify-between gap-1.5 pt-0.5 border-t border-border/50">
                  <span className="text-[0.625rem] font-medium uppercase tracking-wider text-muted-foreground">
                    {isVi ? "Gần nhất" : "Recent"}
                  </span>
                  <div className="flex items-center gap-1">
                    {stats.recentSignals.map((s) => {
                      const tone =
                        s.status === "TP_HIT"
                          ? "bg-bull/18 text-bull border-bull/40"
                          : s.status === "SL_HIT"
                            ? "bg-bear/18 text-bear border-bear/40"
                            : s.status === "ACTIVE" || s.status === "PENDING"
                              ? "bg-warn/18 text-warn border-warn/40"
                              : "bg-muted/50 text-muted-foreground border-border/60";
                      const tag =
                        s.status === "TP_HIT"
                          ? "W"
                          : s.status === "SL_HIT"
                            ? "L"
                            : s.status === "ACTIVE"
                              ? "A"
                              : s.status === "PENDING"
                                ? "P"
                                : "V";
                      return (
                        <span
                          key={s.id}
                          title={`${s.sessionDate} · ${s.stance.toUpperCase()} · ${shortStatusLabel(s.status, isVi)}`}
                          className={cn(
                            "inline-flex h-4 min-w-4 items-center justify-center rounded border px-1 font-mono text-[9px] font-bold",
                            tone,
                          )}
                        >
                          {tag}
                        </span>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </>
          )}
          </div>

          <HudPositionGrid
            position={position}
            isVi={isVi}
            visible={posMenuOpen}
            ariaLabel={isVi ? "Lưới vị trí bảng ORB" : "ORB HUD position grid"}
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
