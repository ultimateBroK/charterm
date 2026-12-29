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
import { CollapsibleContent, ToggleChevron } from "@/components/panelui/collapsible-motion";
import { FROSTED_CHART_HUD_CARD } from "@/components/panelui/frosted-surface";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import type { DeskIndicatorSuite } from "@/lib/desk/types";
import {
  HUD_POSITIONS,
  getHudPositionClasses,
  getHudPositionLabel,
  isHudPosition,
  HudPositionGrid,
  HudPositionMiniIcon,
  useIndicatorPresence,
  type HudPosition,
} from "@/components/desk/hud-position";

export type MtfHudPosition = HudPosition;
export const MTF_HUD_POSITIONS = HUD_POSITIONS;
export const isMtfHudPosition = isHudPosition;
export const getMtfHudPositionLabel = getHudPositionLabel;
export const getMtfHudPositionClasses = getHudPositionClasses;

const MTF_HUD_POSITION_KEY = "charterm:mtf-hud-position";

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
  /** Optional top-left dock offset on narrow chart containers */
  leftOffset?: boolean;
  /** Shift left-docked HUD clear of the 44px desktop left drawing rail */
  drawingRailOffset?: boolean;
  /** Lift bottom-docked HUD above the mobile bottom drawing toolbar */
  bottomOffset?: boolean;
  /** Lift bottom-docked HUD clear of the flat bottom decision strip */
  decisionStripOffset?: boolean;
  /** True when the bottom decision strip sits above the 24px timeline marks lane */
  decisionStripHasMarks?: boolean;
  /** Dynamic mobile-only (<640px) top offset to clear top chart overlays */
  /** Dynamic mobile-only (<640px) top offset to clear top chart overlays */
  mobileTopOffsetPx?: number;
  /** Dynamic mobile-only (<640px) bottom offset to clear bottom chart overlays */
  mobileBottomOffsetPx?: number;
  /** Relative desktop (>=640px) stacking offset away from the docked edge */
  stackOffsetPx?: number;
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
  drawingRailOffset = false,
  bottomOffset = false,
  decisionStripOffset = false,
  decisionStripHasMarks = false,
  mobileTopOffsetPx,
  mobileBottomOffsetPx,
  stackOffsetPx,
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

  const isVisible = Boolean(suite && showMtfDash && suite.mtfDashboard);
  const lastSuiteRef = useRef<DeskIndicatorSuite | undefined>(isVisible ? suite : undefined);
  if (isVisible && suite) {
    lastSuiteRef.current = suite;
  }
  const { rendered, shown } = useIndicatorPresence(isVisible, 200);
  const activeSuite = isVisible ? suite : lastSuiteRef.current;

  if (!rendered || !activeSuite || !activeSuite.mtfDashboard) {
    return null;
  }

  const isOpen = forcedOpen;
  const mtf = activeSuite.mtfDashboard;
  const currentKz = activeSuite.killzones && activeSuite.killzones.length > 0
    ? activeSuite.killzones[activeSuite.killzones.length - 1]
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
        : "HTF"
    : null;

  const isTopDocked = position.startsWith("top-");
  const mobileTopStyle =
    isTopDocked && typeof mobileTopOffsetPx === "number" && mobileTopOffsetPx > 0
      ? ({ "--hud-mobile-top": `${mobileTopOffsetPx}px` } as React.CSSProperties)
      : undefined;
  const mobileBottomStyle =
    !isTopDocked && typeof mobileBottomOffsetPx === "number" && mobileBottomOffsetPx > 0
      ? ({ "--hud-mobile-bottom": `${mobileBottomOffsetPx}px` } as React.CSSProperties)
      : undefined;

  const stackStyle: React.CSSProperties | undefined =
    typeof stackOffsetPx === "number" && stackOffsetPx > 0
      ? isTopDocked
        ? { marginTop: `${stackOffsetPx}px` }
        : { marginBottom: `${stackOffsetPx}px` }
      : undefined;

  return (
    <div
      ref={hudRef}
      data-testid="mtf-hud"
      data-hud-position={position}
      data-chart-theme={chartTheme}
      aria-hidden={!shown || undefined}
      style={{ ...mobileTopStyle, ...mobileBottomStyle, ...stackStyle }}
      className={cn(
        "absolute max-w-[calc(100vw-1.25rem)] hover:bg-card/85 dark:hover:bg-popover/78 overflow-hidden [contain:layout_style_paint] transition-[left,top,bottom,margin-top,margin-bottom,width,border-radius,background-color,border-color,box-shadow,opacity,scale,translate] duration-[220ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none select-none",
        shown
          ? "pointer-events-auto opacity-100 scale-100 translate-y-0"
          : "pointer-events-none opacity-0 scale-[0.96] translate-y-1",
        isOpen ? "z-[22]" : "z-20",
        FROSTED_CHART_HUD_CARD,
        getMtfHudPositionClasses(position, { topOffset, leftOffset, drawingRailOffset, bottomOffset, decisionStripOffset, decisionStripHasMarks }),
        mobileTopStyle && "max-sm:top-[var(--hud-mobile-top)]",
        mobileBottomStyle && "max-sm:bottom-[var(--hud-mobile-bottom)]",
        isOpen
          ? "w-[196px] sm:w-[244px] rounded-xl"
          : cn("rounded-xl", hasConflict ? "w-[154px] sm:w-[198px]" : "w-[144px] sm:w-[184px]"),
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
          "relative z-10 flex items-center gap-1 sm:gap-1.5 min-h-[1.75rem] pl-2 pr-1 sm:pl-2.5 sm:pr-1.5 border-b transition-colors duration-200 motion-reduce:transition-none",
          isOpen ? "border-border-subtle/70" : "border-transparent"
        )}
      >
        <button
          type="button"
          onClick={() => setForcedOpen((v) => !v)}
          aria-expanded={isOpen}
          aria-label={
            isOpen
              ? `${ratingLabel}: ${isVi ? "Thu gọn ma trận đa khung" : "Collapse timeframe matrix"}`
              : `${ratingLabel}${htfSummary ? ` (${htfSummary})` : ""}: ${isVi ? "Mở ma trận đa khung" : "Expand timeframe matrix"}`
          }
          title={
            isOpen
              ? `${ratingLabel}: ${isVi ? "Bấm để thu gọn" : "Click to collapse"}`
              : `${ratingLabel}${htfSummary ? ` (${htfSummary})` : ""}: ${isVi ? "Bấm để mở ma trận đa khung" : "Click to expand timeframe matrix"}`
          }
          className="flex-1 min-w-0 h-full flex items-center gap-1 sm:gap-1.5 font-mono text-[0.6875rem] cursor-pointer touch-manipulation rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          <span aria-hidden className={cn("size-1.5 rounded-full shrink-0", accentBarClass)} />
          <span className="text-muted-foreground font-semibold shrink-0">MTF</span>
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
                "absolute inset-y-0 left-0 inline-flex items-center gap-1 sm:gap-1.5 transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
                isOpen ? "opacity-0 -translate-y-0.5 scale-95 pointer-events-none" : "opacity-100 translate-y-0 scale-100"
              )}
            >
              <span className="inline-flex items-center gap-[1.5px] sm:gap-[2px]" aria-hidden>
                {mtf.timeframes.map((t) => (
                  <span
                    key={`pip-${t.tf}`}
                    className={cn(
                      "w-[2px] sm:w-[2.5px] h-2 rounded-full",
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
              <span className="text-[0.6875rem] font-medium text-muted-foreground tabular-nums">
                {`${scorePct}%`}
              </span>
              {htfSummary && (
                <span
                  className={cn(
                    "px-1 py-0.5 rounded font-mono text-micro font-bold uppercase leading-none shrink-0",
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
              <HudPositionMiniIcon position={position} />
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
        <div className="relative min-h-0">
          {/* Matrix & Session View */}
          <div
            aria-hidden={posMenuOpen || undefined}
            className={cn(
              "transition-[opacity,transform] duration-[150ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
              posMenuOpen
                ? "absolute inset-0 opacity-0 scale-[0.97] pointer-events-none"
                : "relative opacity-100 scale-100",
            )}
          >
            {/* Row 2: Compact 5x2 Horizontal Micro-Chips */}
            <div className="p-1 sm:p-1.5 grid grid-cols-5 gap-0.5 sm:gap-1">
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
                      "h-5.5 px-0.5 sm:px-1 rounded flex items-center justify-center gap-0.5 font-mono text-micro sm:text-[0.6875rem] font-medium leading-none tabular-nums shadow-[var(--hud-tile-sheen)] transition-[background-color,color] duration-150 touch-manipulation cursor-pointer disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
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
              <div className="mx-1.5 mb-1.5 flex items-center justify-between gap-1.5 rounded bg-warn/12 px-1.5 py-0.5 text-micro text-warn">
                <div className="flex items-center gap-1 min-w-0">
                  <AlertTriangleIcon className="size-2.5 text-warn shrink-0" />
                  <span className="font-medium truncate">{conflictMessage}</span>
                </div>
                {onSelectTimeframe && (
                  <button
                    type="button"
                    tabIndex={posMenuOpen ? -1 : 0}
                    onClick={() => onSelectTimeframe(suggestedTf)}
                    className="inline-flex items-center gap-0.5 h-4 px-1 rounded bg-warn/20 hover:bg-warn/30 text-warn font-mono font-bold text-micro shrink-0 cursor-pointer touch-manipulation"
                    title={isVi ? `Chuyển sang ${suggestedTf.toUpperCase()}` : `Switch to ${suggestedTf.toUpperCase()}`}
                  >
                    <ZapIcon className="size-2.5 shrink-0" />
                    <span>{suggestedTf.toUpperCase()}</span>
                  </button>
                )}
              </div>
            )}

            {currentKz && (
              <div className="px-2 pb-1.5 pt-0.5 flex items-center justify-between text-micro font-mono text-muted-foreground">
                <span>{isVi ? "Phiên" : "ICT"}</span>
                <span className="font-semibold text-info tabular-nums">
                  {currentKz.name} (Δ {currentKz.range})
                </span>
              </div>
            )}
          </div>

          {/* Inline Morphing Chart Position Selector (inherits light/dark chart theme) */}
          <HudPositionGrid
            position={position}
            isVi={isVi}
            visible={posMenuOpen}
            ariaLabel={isVi ? "Lưới vị trí bảng MTF" : "MTF position grid"}
            onSelect={handleSelectPosition}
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

export const MtfHud = memo(MtfHudImpl);
export const PerformanceHud = MtfHud;
