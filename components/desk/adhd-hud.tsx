"use client";

import { useState, memo } from "react";
import {
  TrendingUpIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ActivityIcon,
  LineChartIcon,
  ArrowLeftRightIcon,
  AlertTriangleIcon,
  ZapIcon,
} from "lucide-react";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import type { DeskAdhdIndicators } from "@/lib/desk/types";
export function mapScaleToTimeframe(tf?: string, name?: string): string {
  const key = (name || tf || "").trim().toLowerCase();
  switch (key) {
    case "1m":
    case "1":
      return "m1";
    case "3m":
    case "3":
      return "m5";
    case "5m":
    case "5":
      return "m5";
    case "15m":
    case "15":
      return "m15";
    case "30m":
    case "30":
      return "m30";
    case "1h":
    case "60":
      return "h1";
    case "2h":
    case "120":
      return "h2";
    case "4h":
    case "240":
      return "h4";
    case "8h":
    case "480":
      return "h4";
    case "1d":
    case "d":
      return "d1";
    default:
      return key;
  }
}

export function isTimeframeActive(
  currentTimeframe?: string,
  scaleTf?: string,
  scaleName?: string
): boolean {
  if (!currentTimeframe) return false;
  const cur = currentTimeframe.trim().toLowerCase();
  const rawTf = (scaleTf || "").trim().toLowerCase();
  const rawName = (scaleName || "").trim().toLowerCase();

  if (cur === "m1") return rawName === "1m" || rawTf === "1" || rawTf === "m1";
  if (cur === "m3") return rawName === "3m" || rawTf === "3" || rawTf === "m3";
  if (cur === "m5") return rawName === "5m" || rawTf === "5" || rawTf === "m5";
  if (cur === "m15") return rawName === "15m" || rawTf === "15" || rawTf === "m15";
  if (cur === "m30") return rawName === "30m" || rawTf === "30" || rawTf === "m30";
  if (cur === "h1") return rawName === "1h" || rawTf === "60" || rawTf === "h1";
  if (cur === "h2") return rawName === "2h" || rawTf === "120" || rawTf === "h2";
  if (cur === "h4") return rawName === "4h" || rawTf === "240" || rawTf === "h4";
  if (cur === "h8") return rawName === "8h" || rawTf === "480" || rawTf === "h8";
  if (cur === "d1") return rawName === "1d" || rawTf === "d" || rawTf === "d1";

  return cur === rawTf || cur === rawName;
}

export type AdhdMtfHudProps = {
  adhd?: DeskAdhdIndicators;
  showMtfDash?: boolean;
  showPerfTable?: boolean; // kept for backwards compatibility
  currentTimeframe?: string;
  onSelectTimeframe?: (tf: string) => void;
  className?: string;
};

function AdhdMtfHudImpl({
  adhd,
  showMtfDash = true,
  currentTimeframe,
  onSelectTimeframe,
  className,
}: AdhdMtfHudProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  // null follows the viewport: open on a desk, closed on a phone so the
  // confluence card does not cover the last candles.
  const [forcedOpen, setForcedOpen] = useState<boolean | null>(null);
  const [dockLeft, setDockLeft] = useState(false);

  if (!adhd || !showMtfDash || !adhd.mtfDashboard) {
    return null;
  }

  const mtf = adhd.mtfDashboard;
  const currentKz = adhd.killzones && adhd.killzones.length > 0
    ? adhd.killzones[adhd.killzones.length - 1]
    : null;

  const ema89 = mtf.ema89Trend;

  return (
    <div
      className={cn(
        "pointer-events-auto absolute z-20 flex flex-col gap-2 rounded-xl border border-border/60 bg-background/90 p-2 shadow-[var(--glass-shadow-elevated)] backdrop-blur-md transition-all duration-200 select-none max-md:bottom-8 max-md:left-2 max-md:top-auto",
        dockLeft ? "md:left-4 md:right-auto md:top-2" : "md:left-auto md:right-[76px] md:top-10",
        forcedOpen === true && "w-[min(18rem,calc(100vw-1.25rem))]",
        forcedOpen === false && "w-auto",
        forcedOpen === null && "w-auto md:w-[270px]",
        className
      )}
    >
      {/* Header bar with collapse & dock toggle */}
      <div className="flex items-center justify-between border-b border-border/40 pb-1.5 gap-2">
        <div className="flex items-center gap-1.5 shrink-0">
          <ActivityIcon className="size-3.5 text-primary" />
          <span className="text-[11px] font-bold tracking-wide uppercase text-foreground">
            {isVi ? "Đồng Thuận MTF" : "MTF Confluence"}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <span
            className="rounded px-1.5 py-0.5 text-[9.5px] font-bold leading-none shrink-0 inline-flex items-center gap-1"
            style={{ backgroundColor: mtf.ratingBg, color: mtf.ratingColor }}
          >
            <span className="size-1.5 rounded-full shrink-0" style={{ backgroundColor: mtf.ratingColor }} />
            <span>{mtf.ratingText}</span>
          </span>
          <ButtonGroup aria-label={isVi ? "Điều khiển bảng đồng thuận" : "Confluence panel controls"}>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setDockLeft((v) => !v)}
              className="size-11 md:pointer-fine:size-7 touch-manipulation"
              title={dockLeft ? (isVi ? "Chuyển sang góc phải" : "Switch to right side") : (isVi ? "Chuyển sang góc trái" : "Switch to left side")}
              aria-label="Switch side"
            >
              <ArrowLeftRightIcon className="size-2.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => {
                setForcedOpen((current) => {
                  const wide = window.matchMedia("(min-width: 768px)").matches;
                  const isOpen = current === true || (current === null && wide);
                  return !isOpen;
                });
              }}
              className="size-11 md:pointer-fine:size-7 touch-manipulation"
              title={isVi ? "Thu gọn hoặc mở bảng đồng thuận" : "Collapse or expand confluence"}
              aria-label={isVi ? "Thu gọn hoặc mở bảng đồng thuận" : "Collapse or expand confluence"}
            >
              {forcedOpen === null ? (
                <>
                  <ChevronUpIcon className="hidden size-3.5 md:block" />
                  <ChevronDownIcon className="size-3.5 md:hidden" />
                </>
              ) : forcedOpen ? (
                <ChevronUpIcon className="size-3.5" />
              ) : (
                <ChevronDownIcon className="size-3.5" />
              )}
            </Button>
          </ButtonGroup>
        </div>
      </div>

      <div
        className={cn(
          "flex flex-col gap-2 pt-0.5 text-xs max-h-[min(65dvh,24rem)] overflow-y-auto scrollbar-thin",
          forcedOpen === null && "max-md:hidden",
          forcedOpen === false && "hidden",
        )}
      >
          {/* EMA 89 Trend Context */}
          {ema89 && (
            <div className="flex items-center justify-between rounded-lg border border-border/30 bg-muted/20 px-2 py-1.5 text-[10px]">
              <div className="flex items-center gap-1 text-muted-foreground">
                <LineChartIcon className="size-3 text-red-500" />
                <span className="font-semibold text-foreground">
                  EMA 89{currentTimeframe ? ` (${currentTimeframe.toUpperCase()})` : ""}:
                </span>
                <span className="font-mono">
                  <RollingNumber
                    value={ema89.emaValue}
                    format={{ maximumFractionDigits: 4, useGrouping: false }}
                    duration={300}
                  />
                </span>
              </div>
              <div className="flex items-center gap-1 font-mono font-bold">
                <span
                  className={cn(
                    "px-1.5 py-0.5 rounded text-[9px]",
                    ema89.isAbove
                      ? "bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-400 dark:border-emerald-800/40"
                      : "bg-rose-100 text-rose-900 border-rose-300 dark:bg-rose-950/50 dark:text-rose-400 dark:border-rose-800/40"
                  )}
                >
                  {ema89.isAbove ? (isVi ? "Trên EMA (+Bullish)" : "Above EMA (+Bullish)") : (isVi ? "Dưới EMA (-Bearish)" : "Below EMA (-Bearish)")}
                </span>
              </div>
            </div>
          )}

          {/* 10 Timeframe Badges Grid */}
          <div className="flex flex-col gap-1 rounded-lg border border-border/30 bg-muted/20 p-2">
            <div className="flex items-center justify-between text-[10px] text-muted-foreground font-medium pb-1 border-b border-border/20">
              <span className="flex items-center gap-1">
                <TrendingUpIcon className="size-3 text-cyan-700 dark:text-cyan-400" />
                {isVi ? "10 Khung Thời Gian" : "10 Timeframes"}
              </span>
              <span className="font-mono font-bold text-foreground inline-flex items-baseline">
                <RollingNumber value={mtf.bullCount} format={{ maximumFractionDigits: 0 }} duration={260} />
                <span>/10 {isVi ? "Tăng" : "Bullish"}</span>
              </span>
            </div>

            <div className="grid grid-cols-5 gap-1 pt-1">
              {mtf.timeframes.map((t) => {
                const isActive = isTimeframeActive(currentTimeframe, t.tf, t.name);
                const targetTf = mapScaleToTimeframe(t.tf, t.name);
                return (
                  <Button
                    key={t.tf}
                    variant="outline"
                    size="sm"
                    disabled={!onSelectTimeframe}
                    onClick={() => onSelectTimeframe?.(targetTf)}
                    title={`${t.name}: ${t.isBull ? (isVi ? "Tăng (+Bullish)" : "Bullish") : (isVi ? "Giảm (-Bearish)" : "Bearish")}${isActive ? (isVi ? " (Đang xem)" : " (Viewing)") : onSelectTimeframe ? (isVi ? `: Bấm để chuyển biểu đồ sang ${targetTf.toUpperCase()}` : `: Click to switch to ${targetTf.toUpperCase()}`) : ""}`}
                    className={cn(
                      "h-auto flex-col items-center justify-center py-1 px-0.5 min-h-10 pointer-fine:min-h-0 gap-0 text-[9px] font-mono font-bold leading-tight touch-manipulation",
                      !onSelectTimeframe && "cursor-default",
                      t.isBull
                        ? "bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800/40 hover:not-disabled:bg-emerald-100 dark:hover:not-disabled:bg-emerald-950/50 hover:not-disabled:text-emerald-900 dark:hover:not-disabled:text-emerald-400"
                        : "bg-rose-100 text-rose-900 border-rose-300 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800/40 hover:not-disabled:bg-rose-100 dark:hover:not-disabled:bg-rose-950/50 hover:not-disabled:text-rose-900 dark:hover:not-disabled:text-rose-400",
                      isActive &&
                        "ring-2 ring-primary ring-offset-1 ring-offset-background font-black shadow-md border-primary"
                    )}
                  >
                    <span className="flex items-center gap-0.5">
                      {t.name}
                      {isActive && <span className="text-[7px] text-primary leading-none">●</span>}
                    </span>
                    <span className={cn("size-2 rounded-full shrink-0 mt-0.5", t.isBull ? "bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.5)]" : "bg-rose-500 shadow-[0_0_6px_rgba(244,63,94,0.5)]")} />
                  </Button>
                );
              })}
            </div>

            {/* Signal Conflict Warning Banner & 1-Click HTF Sync */}
            {(() => {
              const activeBadge = mtf.timeframes.find((t) =>
                isTimeframeActive(currentTimeframe, t.tf, t.name)
              );
              const isLtfContradiction =
                mtf.htfBias &&
                mtf.htfBias !== "neutral" &&
                activeBadge &&
                (mtf.htfBias === "bear" ? activeBadge.isBull : !activeBadge.isBull);
              const hasConflict = Boolean(mtf.hasConflict || isLtfContradiction);

              if (!hasConflict) return null;

              const conflictMessage =
                mtf.conflictMessage ||
                (isVi
                  ? `Khung ${currentTimeframe ? currentTimeframe.toUpperCase() : "hiện tại"} lệch pha xu hướng HTF`
                  : `${currentTimeframe ? currentTimeframe.toUpperCase() : "Current"} timeframe contradicts HTF trend`);
              const suggestedTf = mtf.suggestedTf ? mapScaleToTimeframe(mtf.suggestedTf) : "h4";

              return (
                <div className="flex flex-col gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2 text-[10px] text-amber-900 dark:text-amber-200 mt-1">
                  <div className="flex items-center gap-1.5 leading-tight">
                    <AlertTriangleIcon className="size-3 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span className="font-semibold line-clamp-2">{conflictMessage}</span>
                  </div>
                  {onSelectTimeframe && (
                    <div className="flex justify-end pt-0.5">
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => onSelectTimeframe(suggestedTf)}
                        className="h-6 bg-amber-500/20 hover:not-disabled:bg-amber-500/30 text-amber-950 dark:text-amber-100 hover:not-disabled:text-amber-950 dark:hover:not-disabled:text-amber-100 px-2 text-[9px] font-bold border-amber-500/40 gap-1"
                        title={isVi ? `Chuyển ngay sang khung ${suggestedTf.toUpperCase()} đồng thuận HTF` : `Switch to ${suggestedTf.toUpperCase()} to align with HTF`}
                      >
                        <ZapIcon className="size-2.5 text-amber-500 shrink-0" />
                        <span>{isVi ? `Đồng bộ HTF (${suggestedTf.toUpperCase()})` : `Sync HTF (${suggestedTf.toUpperCase()})`}</span>
                      </Button>
                    </div>
                  )}
                </div>
              );
            })()}
            {/* Current Active Killzone */}
            {currentKz && (
              <div className="flex items-center justify-between text-[9.5px] text-muted-foreground pt-1 border-t border-border/20">
                <span>{isVi ? "Phiên ICT:" : "ICT Session:"}</span>
                <span className="font-semibold text-cyan-800 dark:text-cyan-300 font-mono">
                  {currentKz.name} ({currentKz.range} giá)
                </span>
              </div>
            )}
          </div>
        </div>
    </div>
  );
}

export const AdhdMtfHud = memo(AdhdMtfHudImpl);
export const AdhdPerformanceHud = AdhdMtfHud;
