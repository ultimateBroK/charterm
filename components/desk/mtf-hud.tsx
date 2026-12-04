"use client";

import { useState, useEffect, useLayoutEffect, useRef, memo } from "react";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;
import {
  AlertTriangleIcon,
  ZapIcon,
  ArrowUpIcon,
  ArrowDownIcon,
} from "lucide-react";
import { Button } from "@/components/panelui/button";
import { CollapsibleContent, ToggleChevron } from "@/components/ui/collapsible-motion";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import type { DeskIndicatorSuite } from "@/lib/desk/types";

export type MtfHudPosition =
  | "top-left"
  | "top-center"
  | "top-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

export const MTF_HUD_POSITIONS: readonly MtfHudPosition[] = [
  "top-left",
  "top-center",
  "top-right",
  "bottom-left",
  "bottom-center",
  "bottom-right",
] as const;

const MTF_HUD_POSITION_KEY = "charterm:mtf-hud-position";

export function isMtfHudPosition(v: unknown): v is MtfHudPosition {
  return (
    v === "top-left" ||
    v === "top-center" ||
    v === "top-right" ||
    v === "bottom-left" ||
    v === "bottom-center" ||
    v === "bottom-right"
  );
}

export function getMtfHudPositionLabel(pos: MtfHudPosition, isVi: boolean): string {
  switch (pos) {
    case "top-left":
      return isVi ? "Trên trái" : "Top Left";
    case "top-center":
      return isVi ? "Trên giữa" : "Top Center";
    case "top-right":
      return isVi ? "Trên phải" : "Top Right";
    case "bottom-left":
      return isVi ? "Dưới trái" : "Bottom Left";
    case "bottom-center":
      return isVi ? "Dưới giữa" : "Bottom Center";
    case "bottom-right":
      return isVi ? "Dưới phải" : "Bottom Right";
  }
}

export function getMtfHudPositionClasses(
  pos: MtfHudPosition,
  opts: { topOffset?: boolean; leftOffset?: boolean } = {},
): string {
  const { topOffset = false, leftOffset = false } = opts;
  switch (pos) {
    case "top-left":
      return cn(
        "left-2.5 right-auto bottom-auto",
        leftOffset ? "top-[3.75rem] @[1160px]/chart:top-8" : "top-8",
      );
    case "top-center":
      return "left-1/2 -translate-x-1/2 right-auto bottom-auto top-7 @[1040px]/chart:top-2.5";
    case "top-right":
      return cn(
        "left-auto right-[64px] sm:right-[74px] bottom-auto",
        topOffset ? "top-11" : "top-7 @[1040px]/chart:top-2.5",
      );
    case "bottom-left":
      return "left-2.5 right-auto bottom-[54px] top-auto";
    case "bottom-center":
      return "left-1/2 -translate-x-1/2 right-auto bottom-[54px] top-auto";
    case "bottom-right":
      return "left-auto right-[64px] sm:right-[74px] bottom-[54px] top-auto";
  }
}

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

/** Formats the MTF confluence rating badge strictly in the active UI locale. */
export function formatMtfRatingLabel(
  bullCount: number,
  totalTfs: number,
  isVi: boolean,
): string {
  const denom = totalTfs > 0 ? totalTfs : 10;
  const pct = Math.round((bullCount / denom) * 100);
  if (pct >= 80) return isVi ? `SIÊU TĂNG (${pct}%)` : `STRONG BULL (${pct}%)`;
  if (pct >= 60) return isVi ? `TĂNG (${pct}%)` : `BULL (${pct}%)`;
  if (pct <= 20) return isVi ? `SIÊU GIẢM (${100 - pct}%)` : `STRONG BEAR (${100 - pct}%)`;
  if (pct <= 40) return isVi ? `GIẢM (${100 - pct}%)` : `BEAR (${100 - pct}%)`;
  return isVi ? "PHÂN KỲ / SIDEWAY" : "MIXED / RANGE";
}

/** Formats the LTF-vs-HTF conflict warning strictly in the active UI locale. */
export function formatMtfConflictMessage(opts: {
  isVi: boolean;
  currentTimeframe?: string;
  activeName?: string;
  activeIsBull?: boolean;
  htfBias?: "bull" | "bear" | "neutral";
  rawConflictMessage?: string;
}): string {
  const { isVi, currentTimeframe, activeName, activeIsBull, htfBias, rawConflictMessage } = opts;
  const label = activeName || (currentTimeframe ? currentTimeframe.toUpperCase() : isVi ? "hiện tại" : "Current");

  if (isVi) {
    if (rawConflictMessage && rawConflictMessage.trim().length > 0) {
      return rawConflictMessage;
    }
    return `Khung ${label} lệch pha HTF`;
  }

  if (activeName && activeIsBull !== undefined && htfBias && htfBias !== "neutral") {
    return `${activeName} (${activeIsBull ? "Bull" : "Bear"}) vs HTF (${htfBias === "bear" ? "Bear" : "Bull"})`;
  }
  return `${label} contradicts HTF`;
}

export type MtfHudProps = {
  suite?: DeskIndicatorSuite;
  showMtfDash?: boolean;
  currentTimeframe?: string;
  onSelectTimeframe?: (tf: string) => void;
  chartTheme?: "light" | "dark";
  topOffset?: boolean;
  /** Shift top-left dock below floating Playbook pill when overlaid on <1160px chart containers */
  leftOffset?: boolean;
  className?: string;
};

function MtfHudImpl({
  suite,
  showMtfDash = true,
  currentTimeframe,
  onSelectTimeframe,
  chartTheme,
  topOffset = false,
  leftOffset = false,
  className,
}: MtfHudProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [forcedOpen, setForcedOpen] = useState<boolean>(false);
  const [position, setPosition] = useState<MtfHudPosition>("top-right");
  const [posMenuOpen, setPosMenuOpen] = useState<boolean>(false);
  const hudRef = useRef<HTMLDivElement>(null);
  const flipRectRef = useRef<DOMRect | null>(null);
  const activeAnimRef = useRef<Animation | null>(null);
  const glideTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(MTF_HUD_POSITION_KEY);
      if (isMtfHudPosition(saved)) {
        setPosition(saved);
      }
    } catch {
      /* ignore storage access errors */
    }
    return () => {
      if (glideTimerRef.current !== null && typeof window !== "undefined") {
        window.clearTimeout(glideTimerRef.current);
        glideTimerRef.current = null;
      }
      activeAnimRef.current?.cancel();
      activeAnimRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!posMenuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && hudRef.current?.contains(target)) return;
      setPosMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPosMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [posMenuOpen]);

  useIsomorphicLayoutEffect(() => {
    const prev = flipRectRef.current;
    flipRectRef.current = null;
    const el = hudRef.current;
    if (!prev || !el) return;

    activeAnimRef.current?.cancel();
    activeAnimRef.current = null;

    const prefersReduced =
      typeof window !== "undefined" &&
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    if (prefersReduced || typeof el.animate !== "function") return;

    const next = el.getBoundingClientRect();
    const dx = prev.left - next.left;
    const dy = prev.top - next.top;
    if (Math.abs(dx) <= 0.5 && Math.abs(dy) <= 0.5) return;

    const anim = el.animate(
      [
        { transform: `translate3d(${dx}px, ${dy}px, 0) scale(0.975)` },
        { transform: "translate3d(0, 0, 0) scale(1)" },
      ],
      {
        duration: 360,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
    );
    activeAnimRef.current = anim;
    const clear = () => {
      if (activeAnimRef.current === anim) {
        activeAnimRef.current = null;
      }
    };
    anim.onfinish = clear;
    anim.oncancel = clear;
  }, [position]);

  const handleSelectPosition = (nextPos: MtfHudPosition) => {
    if (glideTimerRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(glideTimerRef.current);
      glideTimerRef.current = null;
    }
    setPosMenuOpen(false);
    if (nextPos === position) return;

    const commitGlide = () => {
      flipRectRef.current = hudRef.current?.getBoundingClientRect() ?? null;
      setPosition(nextPos);
      try {
        window.localStorage.setItem(MTF_HUD_POSITION_KEY, nextPos);
      } catch {
        /* ignore */
      }
    };

    const prefersReduced =
      typeof window !== "undefined" &&
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    if (prefersReduced || typeof window === "undefined") {
      commitGlide();
      return;
    }

    // Let the inline position selector close cleanly before gliding the panel
    glideTimerRef.current = window.setTimeout(() => {
      glideTimerRef.current = null;
      commitGlide();
    }, 135);
  };

  if (!suite || !showMtfDash || !suite.mtfDashboard) {
    return null;
  }

  const isOpen = forcedOpen;
  const mtf = suite.mtfDashboard;
  const currentKz = suite.killzones && suite.killzones.length > 0
    ? suite.killzones[suite.killzones.length - 1]
    : null;

  const totalTfs = mtf.timeframes.length || 10;
  const scorePct = Math.round((mtf.bullCount / totalTfs) * 100);
  const isOverallBull = mtf.bullCount >= Math.ceil(totalTfs * 0.6);
  const isOverallBear = mtf.bullCount <= Math.floor(totalTfs * 0.4);
  const accentToneClass = isOverallBull ? "text-bull" : isOverallBear ? "text-bear" : "text-warn";
  const accentBarClass = isOverallBull ? "bg-bull" : isOverallBear ? "bg-bear" : "bg-warn";
  const ratingLabel = formatMtfRatingLabel(mtf.bullCount, totalTfs, isVi);

  const activeBadge = mtf.timeframes.find((t) =>
    isTimeframeActive(currentTimeframe, t.tf, t.name)
  );
  const isLtfContradiction =
    mtf.htfBias &&
    mtf.htfBias !== "neutral" &&
    activeBadge &&
    (mtf.htfBias === "bear" ? activeBadge.isBull : !activeBadge.isBull);
  const hasConflict = Boolean(mtf.hasConflict || isLtfContradiction);

  const conflictMessage = hasConflict
    ? formatMtfConflictMessage({
        isVi,
        currentTimeframe,
        activeName: activeBadge?.name,
        activeIsBull: activeBadge?.isBull,
        htfBias: mtf.htfBias,
        rawConflictMessage: mtf.conflictMessage,
      })
    : "";
  const suggestedTf = mtf.suggestedTf ? mapScaleToTimeframe(mtf.suggestedTf) : "h4";

  const htfSummary = mtf.htfBias
    ? mtf.htfBias === "bull"
      ? "HTF ↑"
      : mtf.htfBias === "bear"
        ? "HTF ↓"
        : "HTF ·"
    : null;

  return (
    <div
      ref={hudRef}
      data-chart-theme={chartTheme}
      className={cn(
        "pointer-events-auto absolute z-20 max-w-[calc(100vw-1.25rem)] border border-border/60 bg-popover/65 hover:bg-popover/85 backdrop-blur-xl backdrop-saturate-150 text-popover-foreground shadow-[var(--hud-glass-shadow)] overflow-hidden [contain:layout_style_paint] transition-[width,border-radius,background-color,border-color,box-shadow] duration-[240ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none select-none",
        getMtfHudPositionClasses(position, { topOffset, leftOffset }),
        isOpen
          ? "w-[232px] rounded-xl"
          : cn("rounded-[14px]", hasConflict ? "w-[190px]" : "w-[176px]"),
        className
      )}
    >
      {/* Frosted satin top-down sheen */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0 rounded-[inherit]"
        style={{ backgroundImage: "var(--hud-glass-sheen)" }}
      />

      {/* Row 1: Persistent Morphing 28px Header Bar */}
      <div
        className={cn(
          "relative z-10 flex items-center gap-1.5 h-[28px] pl-2.5 pr-1.5 border-b transition-colors duration-200 motion-reduce:transition-none",
          isOpen ? "border-border-subtle/70" : "border-transparent"
        )}
      >
        <button
          type="button"
          onClick={() => setForcedOpen((v) => !v)}
          aria-expanded={isOpen}
          title={
            isOpen
              ? `${ratingLabel} — ${isVi ? "Bấm để thu gọn" : "Click to collapse"}`
              : `${ratingLabel}${htfSummary ? ` · ${htfSummary}` : ""} — ${isVi ? "Bấm để mở ma trận đa khung" : "Click to expand timeframe matrix"}`
          }
          className="flex-1 min-w-0 h-full flex items-center gap-1.5 font-mono text-[10px] cursor-pointer touch-manipulation rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          <span aria-hidden className={cn("size-1.5 rounded-full shrink-0", accentBarClass)} />
          <span className="text-muted-foreground font-semibold tracking-wider uppercase shrink-0">MTF</span>
          <span
            className={cn(
              "font-bold tabular-nums shrink-0 transition-colors duration-200 motion-reduce:transition-none",
              isOpen ? accentToneClass : "text-foreground"
            )}
          >
            {`${mtf.bullCount}/${totalTfs}`}
          </span>

          <span className="relative flex-1 min-w-0 h-5 overflow-hidden">
            <span
              aria-hidden={isOpen || undefined}
              className={cn(
                "absolute inset-y-0 left-0 inline-flex items-center gap-1.5 transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
                isOpen ? "opacity-0 -translate-y-0.5 scale-95 pointer-events-none" : "opacity-100 translate-y-0 scale-100"
              )}
            >
              <span className="inline-flex items-center gap-[2px]" aria-hidden>
                {mtf.timeframes.map((t) => (
                  <span
                    key={`pip-${t.tf}`}
                    className={cn(
                      "w-[2.5px] h-2 rounded-full",
                      t.isBull ? "bg-bull/85" : "bg-bear/85"
                    )}
                  />
                ))}
              </span>
              {hasConflict && (
                <AlertTriangleIcon className="size-2.5 text-warn shrink-0" aria-hidden />
              )}
            </span>

            <span
              aria-hidden={!isOpen || undefined}
              className={cn(
                "absolute inset-y-0 left-0 inline-flex items-center gap-1.5 transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
                isOpen ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-0.5 scale-95 pointer-events-none"
              )}
            >
              <span className="text-[10px] text-muted-foreground tabular-nums">
                {`${scorePct}%`}
              </span>
              {htfSummary && (
                <span
                  className={cn(
                    "px-1 py-0.5 rounded font-mono text-[9px] font-bold uppercase leading-none shrink-0",
                    mtf.htfBias === "bull"
                      ? "text-bull bg-bull/12"
                      : mtf.htfBias === "bear"
                        ? "text-bear bg-bear/12"
                        : "text-muted-foreground bg-muted/60"
                  )}
                >
                  {htfSummary}
                </span>
              )}
            </span>
          </span>
        </button>

        <div className="flex items-center shrink-0">
          <div
            aria-hidden={!isOpen || undefined}
            className={cn(
              "overflow-hidden transition-[width,opacity,transform] duration-[240ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
              isOpen ? "w-5 mr-0.5 opacity-100 scale-100" : "w-0 mr-0 opacity-0 scale-75 pointer-events-none"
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
              title={`${isVi ? "Vị trí" : "Position"}: ${getMtfHudPositionLabel(position, isVi)}`}
              aria-label={isVi ? "Chọn vị trí bảng MTF" : "Select MTF panel position"}
            >
              <MtfPositionMiniIcon position={position} />
            </Button>
          </div>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-expanded={isOpen}
            onClick={() => {
              setForcedOpen((v) => {
                if (v) setPosMenuOpen(false);
                return !v;
              });
            }}
            className="size-5 rounded text-muted-foreground hover:text-foreground touch-manipulation"
            title={isOpen ? (isVi ? "Thu gọn" : "Collapse") : (isVi ? "Mở rộng" : "Expand")}
            aria-label={isOpen ? (isVi ? "Thu gọn bảng đồng thuận" : "Collapse confluence") : (isVi ? "Mở rộng bảng đồng thuận" : "Expand confluence")}
          >
            <ToggleChevron open={isOpen} className="size-3" />
          </Button>
        </div>
      </div>

      {/* Smooth grid-rows collapsible matrix body */}
      <CollapsibleContent open={isOpen} keepMountedAfterOpen className="relative z-10">
        <div className="relative">
          {/* Matrix & Session View */}
          <div
            aria-hidden={posMenuOpen || undefined}
            className={cn(
              "transition-[opacity,transform] duration-[150ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
              posMenuOpen
                ? "opacity-0 scale-[0.97] pointer-events-none"
                : "opacity-100 scale-100",
            )}
          >
            {/* Row 2: Compact 5x2 Horizontal Micro-Chips */}
            <div className="p-1.5 grid grid-cols-5 gap-1">
              {mtf.timeframes.map((t) => {
                const isActive = isTimeframeActive(currentTimeframe, t.tf, t.name);
                const targetTf = mapScaleToTimeframe(t.tf, t.name);
                return (
                  <button
                    key={t.tf}
                    type="button"
                    disabled={!onSelectTimeframe || posMenuOpen}
                    tabIndex={posMenuOpen ? -1 : 0}
                    onClick={() => onSelectTimeframe?.(targetTf)}
                    title={`${t.name}: ${t.isBull ? (isVi ? "Tăng (+Bullish)" : "Bullish") : (isVi ? "Giảm (-Bearish)" : "Bearish")}${isActive ? (isVi ? " (Đang xem)" : " (Viewing)") : onSelectTimeframe ? (isVi ? `: Bấm để chuyển sang ${targetTf.toUpperCase()}` : `: Click to switch to ${targetTf.toUpperCase()}`) : ""}`}
                    className={cn(
                      "h-5 px-1 rounded flex items-center justify-center gap-0.5 font-mono text-[10px] leading-none tabular-nums shadow-[var(--hud-tile-sheen)] transition-[background-color,color,transform] duration-150 active:scale-[0.97] touch-manipulation cursor-pointer disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                      t.isBull
                        ? "bg-bull/10 text-bull hover:not-disabled:bg-bull/20"
                        : "bg-bear/10 text-bear hover:not-disabled:bg-bear/20",
                      isActive && "ring-1 ring-foreground/65 bg-foreground/12 text-foreground font-bold"
                    )}
                  >
                    <span>{t.name}</span>
                    {t.isBull ? (
                      <ArrowUpIcon className="size-2.5 shrink-0 text-bull" />
                    ) : (
                      <ArrowDownIcon className="size-2.5 shrink-0 text-bear" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Row 3: Optional Slim Conflict & Session Footer */}
            {hasConflict && (
              <div className="mx-1.5 mb-1.5 flex items-center justify-between gap-1.5 rounded bg-warn/12 px-1.5 py-0.5 text-[10px] text-warn">
                <div className="flex items-center gap-1 min-w-0">
                  <AlertTriangleIcon className="size-2.5 text-warn shrink-0" />
                  <span className="font-medium truncate">{conflictMessage}</span>
                </div>
                {onSelectTimeframe && (
                  <button
                    type="button"
                    tabIndex={posMenuOpen ? -1 : 0}
                    onClick={() => onSelectTimeframe(suggestedTf)}
                    className="inline-flex items-center gap-0.5 h-4 px-1 rounded bg-warn/20 hover:bg-warn/30 text-warn font-mono font-bold text-[9px] shrink-0 cursor-pointer touch-manipulation"
                    title={isVi ? `Chuyển sang ${suggestedTf.toUpperCase()}` : `Switch to ${suggestedTf.toUpperCase()}`}
                  >
                    <ZapIcon className="size-2.5 shrink-0" />
                    <span>{suggestedTf.toUpperCase()}</span>
                  </button>
                )}
              </div>
            )}

            {currentKz && (
              <div className="px-2 pb-1.5 pt-0.5 flex items-center justify-between text-[9px] font-mono text-muted-foreground">
                <span>{isVi ? "Phiên" : "ICT"}</span>
                <span className="font-semibold text-info tabular-nums">
                  {currentKz.name} · Δ {currentKz.range}
                </span>
              </div>
            )}
          </div>

          {/* Inline Morphing Chart Position Selector (inherits light/dark chart theme) */}
          <div
            aria-hidden={!posMenuOpen || undefined}
            className={cn(
              "absolute inset-0 flex flex-col justify-between p-1.5 transition-[opacity,transform] duration-[150ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
              posMenuOpen
                ? "opacity-100 scale-100"
                : "opacity-0 scale-[0.97] pointer-events-none",
            )}
          >
            <div className="flex items-center justify-between px-0.5 text-[9.5px] font-mono leading-none">
              <span className="uppercase tracking-wider text-muted-foreground">
                {isVi ? "Vị trí neo" : "Dock Anchor"}
              </span>
              <span className="font-semibold text-primary">
                {getMtfHudPositionLabel(position, isVi)}
              </span>
            </div>

            <div
              role="group"
              aria-label={isVi ? "Lưới vị trí bảng MTF" : "MTF position grid"}
              className="mt-1 flex-1 min-h-0 grid grid-cols-3 grid-rows-2 gap-1 rounded-lg border border-border/55 bg-foreground/[0.03] p-1"
            >
              {MTF_HUD_POSITIONS.map((pos) => {
                const active = position === pos;
                const posLabel = getMtfHudPositionLabel(pos, isVi);
                return (
                  <button
                    key={pos}
                    type="button"
                    tabIndex={posMenuOpen ? 0 : -1}
                    aria-pressed={active}
                    aria-label={posLabel}
                    title={posLabel}
                    onClick={() => handleSelectPosition(pos)}
                    className={cn(
                      "min-h-[20px] rounded-[5px] border flex items-center justify-center transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                      active
                        ? "border-primary/50 bg-primary/14 text-primary shadow-[inset_0_1px_0_oklch(1_0_0/0.18)]"
                        : "border-border/35 bg-background/55 text-muted-foreground hover:bg-background/85 hover:border-border/75 hover:text-foreground",
                    )}
                  >
                    <MtfPositionCellGlyph position={pos} active={active} />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </CollapsibleContent>
    </div>
  );
}

function MtfPositionMiniIcon({ position }: { position: MtfHudPosition }) {
  const isBottom = position.startsWith("bottom-");
  const isCenter = position.endsWith("-center");
  const isRight = position.endsWith("-right");
  const dotX = isCenter ? 4.5 : isRight ? 7.5 : 1.5;
  const dotY = isBottom ? 6.5 : 1.5;

  return (
    <svg
      viewBox="0 0 12 10"
      className="size-3 shrink-0"
      aria-hidden="true"
      fill="none"
    >
      <rect
        x="0.75"
        y="0.75"
        width="10.5"
        height="8.5"
        rx="1.75"
        stroke="currentColor"
        strokeOpacity="0.45"
        strokeWidth="1"
      />
      <rect
        x={dotX}
        y={dotY}
        width="3"
        height="2"
        rx="0.75"
        fill="currentColor"
      />
    </svg>
  );
}

function MtfPositionCellGlyph({
  position,
  active,
}: {
  position: MtfHudPosition;
  active: boolean;
}) {
  const alignRow = position.startsWith("bottom-") ? "items-end" : "items-start";
  const alignCol = position.endsWith("-center")
    ? "justify-center"
    : position.endsWith("-right")
      ? "justify-end"
      : "justify-start";

  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex w-full h-full p-1 rounded-[4px]",
        alignRow,
        alignCol,
      )}
    >
      <span
        className={cn(
          "h-1.5 w-3 rounded-[2px] transition-colors",
          active ? "bg-primary" : "bg-current opacity-55",
        )}
      />
    </span>
  );
}

export const MtfHud = memo(MtfHudImpl);
export const PerformanceHud = MtfHud;
