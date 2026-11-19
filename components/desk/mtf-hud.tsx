"use client";

import { useState, memo } from "react";
import {
  ChevronDownIcon,
  ChevronUpIcon,
  ActivityIcon,
  ArrowLeftRightIcon,
  AlertTriangleIcon,
  ZapIcon,
  ArrowUpIcon,
  ArrowDownIcon,
} from "lucide-react";
import { Button } from "@/components/panelui/button";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import type { DeskIndicatorSuite } from "@/lib/desk/types";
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

export type MtfHudProps = {
  suite?: DeskIndicatorSuite;
  showMtfDash?: boolean;
  showPerfTable?: boolean; // kept for backwards compatibility
  currentTimeframe?: string;
  onSelectTimeframe?: (tf: string) => void;
  className?: string;
};

function MtfHudImpl({
  suite,
  showMtfDash = true,
  currentTimeframe,
  onSelectTimeframe,
  className,
}: MtfHudProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  // null follows the viewport: open on a desk, closed on a phone so the
  // confluence card does not cover the last candles.
  const [forcedOpen, setForcedOpen] = useState<boolean | null>(null);
  const [dockLeft, setDockLeft] = useState(false);

  if (!suite || !showMtfDash || !suite.mtfDashboard) {
    return null;
  }

  const mtf = suite.mtfDashboard;
  const currentKz = suite.killzones && suite.killzones.length > 0
    ? suite.killzones[suite.killzones.length - 1]
    : null;

  const ema89 = mtf.ema89Trend;
  const totalTfs = mtf.timeframes.length || 10;
  const isOverallBull = mtf.bullCount >= Math.ceil(totalTfs * 0.6);
  const isOverallBear = mtf.bullCount <= Math.floor(totalTfs * 0.4);
  const accentColor = isOverallBull ? "#10b981" : isOverallBear ? "#f43f5e" : "#f59e0b";

  return (
    <div
      className={cn(
        "pointer-events-auto absolute z-20 flex flex-col overflow-hidden rounded-xl border border-border/60 dark:border-white/[0.1] bg-background/90 dark:bg-black/92 shadow-[0_20px_56px_rgba(0,0,0,0.85)] backdrop-blur-xl transition-all duration-200 select-none max-md:bottom-14 max-md:left-2 max-md:top-auto",
        dockLeft ? "md:left-4 md:right-auto md:top-12" : "md:left-auto md:right-[76px] md:top-10",
        forcedOpen === true && "w-[min(19.5rem,calc(100vw-1.25rem))]",
        forcedOpen === false && "w-auto",
        forcedOpen === null && "w-auto md:w-[304px]",
        className
      )}
    >
      {/* Semantic top glow hairline */}
      <div
        aria-hidden
        className="h-[1.5px] w-full shrink-0"
        style={{
          background: `linear-gradient(90deg, transparent 0%, ${accentColor} 50%, transparent 100%)`,
        }}
      />

      {/* Row 1: Compact Header (No overlapping controls) */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-border/40 dark:border-white/[0.07]">
        <div className="flex items-center gap-1.5 min-w-0">
          <ActivityIcon className="size-3.5 shrink-0" style={{ color: accentColor }} />
          <span className="font-mono text-[11px] font-bold tracking-wider uppercase text-foreground truncate">
            {isVi ? "Đồng Thuận MTF" : "MTF Confluence"}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {/* Compact rating pill when collapsed */}
          {(forcedOpen === false || forcedOpen === null) && (
            <span
              className={cn(
                "rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none inline-flex items-center gap-1 border border-white/[0.08]",
                forcedOpen === null && "md:hidden",
              )}
              style={{ backgroundColor: mtf.ratingBg, color: mtf.ratingColor }}
            >
              <span className="size-1.5 rounded-full shrink-0" style={{ backgroundColor: mtf.ratingColor }} />
              <span>{mtf.bullCount}/{totalTfs}</span>
            </span>
          )}

          <Button
            variant="ghost"
            size="icon-xs"
            onClick={() => setDockLeft((v) => !v)}
            className="size-8 md:pointer-fine:size-6 rounded-md text-muted-foreground hover:text-foreground hover:bg-white/[0.06] touch-manipulation"
            title={dockLeft ? (isVi ? "Chuyển sang góc phải" : "Switch to right side") : (isVi ? "Chuyển sang góc trái" : "Switch to left side")}
            aria-label="Switch side"
          >
            <ArrowLeftRightIcon className="size-3" />
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={() => {
              setForcedOpen((current) => {
                const wide = window.matchMedia("(min-width: 768px)").matches;
                const isOpen = current === true || (current === null && wide);
                return !isOpen;
              });
            }}
            className="size-8 md:pointer-fine:size-6 rounded-md text-muted-foreground hover:text-foreground hover:bg-white/[0.06] touch-manipulation"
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
        </div>
      </div>

      {/* Body */}
      <div
        className={cn(
          "flex flex-col gap-2.5 p-3 text-xs max-h-[min(65dvh,24rem)] overflow-y-auto scrollbar-thin",
          forcedOpen === null && "max-md:hidden",
          forcedOpen === false && "hidden",
        )}
      >
        {/* Hero Confluence Meter + 10-Segment Spectrum Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 font-mono text-[10px] font-bold tracking-wide border border-white/[0.08]"
              style={{ backgroundColor: mtf.ratingBg, color: mtf.ratingColor }}
            >
              <span
                className="size-1.5 rounded-full shrink-0"
                style={{ backgroundColor: mtf.ratingColor, boxShadow: `0 0 8px ${mtf.ratingColor}` }}
              />
              <span>{mtf.ratingText}</span>
            </span>
            <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
              <span className="font-bold text-foreground">
                <RollingNumber value={mtf.bullCount} format={{ maximumFractionDigits: 0 }} duration={260} />
                /{totalTfs}
              </span>{" "}
              {isVi ? "Tăng" : "Bull"}
            </span>
          </div>

          {/* 10-segment laser spectrum bar */}
          <div className="grid grid-cols-10 gap-1 pt-0.5" aria-hidden>
            {mtf.timeframes.map((t) => (
              <span
                key={`bar-${t.tf}`}
                className={cn(
                  "h-1 rounded-full transition-colors",
                  t.isBull
                    ? "bg-emerald-400/90 shadow-[0_0_6px_rgba(16,185,129,0.5)]"
                    : "bg-rose-500/90 shadow-[0_0_6px_rgba(244,63,94,0.5)]"
                )}
              />
            ))}
          </div>
        </div>

        {/* 2x5 Timeframe Matrix (Flat Obsidian Glass Tiles — No Nested Boxes) */}
        <div className="grid grid-cols-5 gap-1.5 pt-1 border-t border-border/40 dark:border-white/[0.06]">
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
                title={`${t.name}: ${t.isBull ? (isVi ? "Tăng (+Bullish)" : "Bullish") : (isVi ? "Giảm (-Bearish)" : "Bearish")}${isActive ? (isVi ? " (Đang xem)" : " (Viewing)") : onSelectTimeframe ? (isVi ? `: Bấm để chuyển sang ${targetTf.toUpperCase()}` : `: Click to switch to ${targetTf.toUpperCase()}`) : ""}`}
                className={cn(
                  "relative overflow-hidden h-auto flex-col items-center justify-center py-1.5 px-1 min-h-10 pointer-fine:min-h-0 gap-0.5 rounded-lg font-mono transition-all touch-manipulation",
                  !onSelectTimeframe && "cursor-default",
                  t.isBull
                    ? "bg-emerald-500/[0.08] border-emerald-500/25 text-emerald-300 hover:not-disabled:bg-emerald-500/[0.16] hover:not-disabled:border-emerald-400/45"
                    : "bg-rose-500/[0.08] border-rose-500/25 text-rose-300 hover:not-disabled:bg-rose-500/[0.16] hover:not-disabled:border-rose-400/45",
                  isActive && "border-white/55 dark:border-white/60 bg-white/[0.09] shadow-[0_0_12px_rgba(255,255,255,0.12)]"
                )}
              >
                {isActive && (
                  <span
                    aria-hidden
                    className="absolute right-1 top-1 size-1 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.9)]"
                  />
                )}
                <span className={cn("text-[10px] leading-none", isActive ? "font-black text-foreground" : "font-semibold")}>
                  {t.name}
                </span>
                {t.isBull ? (
                  <ArrowUpIcon className="size-2.5 text-emerald-400" />
                ) : (
                  <ArrowDownIcon className="size-2.5 text-rose-400" />
                )}
                <span
                  aria-hidden
                  className={cn(
                    "absolute inset-x-1.5 bottom-0 h-[1.5px] rounded-full",
                    t.isBull ? "bg-emerald-400/75" : "bg-rose-500/75"
                  )}
                />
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
              ? `Khung ${currentTimeframe ? currentTimeframe.toUpperCase() : "hiện tại"} lệch pha HTF`
              : `${currentTimeframe ? currentTimeframe.toUpperCase() : "Current"} contradicts HTF`);
          const suggestedTf = mtf.suggestedTf ? mapScaleToTimeframe(mtf.suggestedTf) : "h4";

          return (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-[10px] text-amber-200">
              <div className="flex items-center gap-1.5 min-w-0">
                <AlertTriangleIcon className="size-3 text-amber-400 shrink-0" />
                <span className="font-medium truncate">{conflictMessage}</span>
              </div>
              {onSelectTimeframe && (
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => onSelectTimeframe(suggestedTf)}
                  className="h-5 px-1.5 rounded bg-amber-500/20 hover:not-disabled:bg-amber-500/30 text-amber-100 text-[10px] font-mono font-bold border-amber-500/40 gap-1 shrink-0"
                  title={isVi ? `Chuyển sang ${suggestedTf.toUpperCase()}` : `Switch to ${suggestedTf.toUpperCase()}`}
                >
                  <ZapIcon className="size-2.5 text-amber-400 shrink-0" />
                  <span>{suggestedTf.toUpperCase()}</span>
                </Button>
              )}
            </div>
          );
        })()}

        {/* Compact Telemetry Footer: EMA 89 + ICT Session */}
        {(ema89 || currentKz) && (
          <div className="flex flex-col gap-1.5 pt-2 border-t border-border/40 dark:border-white/[0.07] font-mono text-[10px]">
            {ema89 && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground truncate">
                  EMA 89{currentTimeframe ? ` (${currentTimeframe.toUpperCase()})` : ""}{" "}
                  <span className="text-foreground font-semibold tabular-nums">
                    <RollingNumber
                      value={ema89.emaValue}
                      format={{ maximumFractionDigits: 2, useGrouping: false }}
                      duration={300}
                    />
                  </span>
                </span>
                <span
                  className={cn(
                    "px-1.5 py-0.5 rounded text-[10px] font-bold border shrink-0",
                    ema89.isAbove
                      ? "bg-emerald-500/12 text-emerald-400 border-emerald-500/30"
                      : "bg-rose-500/12 text-rose-400 border-rose-500/30"
                  )}
                >
                  {ema89.isAbove ? (isVi ? "Trên EMA (+)" : "Above (+)") : (isVi ? "Dưới EMA (-)" : "Below (-)")}
                </span>
              </div>
            )}
            {currentKz && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">{isVi ? "Phiên ICT" : "ICT Session"}</span>
                <span className="font-semibold text-cyan-700 dark:text-cyan-300 tabular-nums">
                  {currentKz.name} · Δ {currentKz.range}
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export const MtfHud = memo(MtfHudImpl);
export const PerformanceHud = MtfHud;
