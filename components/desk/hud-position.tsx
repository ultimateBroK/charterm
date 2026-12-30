"use client";

import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * Coordinates smooth GPU enter/exit visibility via CSS individual properties
 * (`opacity`, `scale`, `translate`) so it never clobbers Tailwind `-translate-x-1/2`
 * centering or FLIP `transform` animations.
 */
export function useIndicatorPresence(visible: boolean, exitMs = 200) {
  const [rendered, setRendered] = useState(visible);
  const [shown, setShown] = useState(visible);
  const prevRef = useRef(visible);

  if (visible && !rendered) {
    setRendered(true);
  }

  useEffect(() => {
    const wasVisible = prevRef.current;
    prevRef.current = visible;

    const reduced =
      typeof window !== "undefined" &&
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

    if (visible) {
      if (reduced || wasVisible) {
        setShown(true);
        return;
      }
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => setShown(true));
      });
      return () => {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
      };
    }

    if (!wasVisible) {
      setShown(false);
      setRendered(false);
      return;
    }

    if (reduced) {
      setShown(false);
      setRendered(false);
      return;
    }

    setShown(false);
    const timer = window.setTimeout(() => setRendered(false), exitMs);
    return () => window.clearTimeout(timer);
  }, [visible, exitMs]);

  return { rendered, shown };
}

export type HudPosition =
  | "top-left"
  | "top-center"
  | "top-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

export const HUD_POSITIONS: readonly HudPosition[] = [
  "top-left",
  "top-center",
  "top-right",
  "bottom-left",
  "bottom-center",
  "bottom-right",
] as const;

export function isHudPosition(v: unknown): v is HudPosition {
  return (
    v === "top-left" ||
    v === "top-center" ||
    v === "top-right" ||
    v === "bottom-left" ||
    v === "bottom-center" ||
    v === "bottom-right"
  );
}

export function getHudPositionLabel(pos: HudPosition, isVi: boolean): string {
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

export function getHudPositionClasses(
  pos: HudPosition,
  opts: {
    topOffset?: boolean;
    leftOffset?: boolean;
    drawingRailOffset?: boolean;
    bottomOffset?: boolean;
    /** Extra clearance above the flat bottom ChartDecisionStrip on desktop */
    decisionStripOffset?: boolean;
    /** True when the bottom decision strip itself sits above the 24px timeline marks lane. */
    decisionStripHasMarks?: boolean;
  } = {},
): string {
  const {
    topOffset = false,
    leftOffset = false,
    drawingRailOffset = false,
    bottomOffset = false,
    decisionStripOffset = false,
    decisionStripHasMarks = false,
  } = opts;
  const leftInsetCls = drawingRailOffset
    ? "left-1.5 sm:left-[50px]"
    : "left-1.5";
  const rightInsetCls = "right-[calc(var(--aurora-price-scale-width,64px)+4px)]";
  const flushBottomCls = bottomOffset
    ? "bottom-[80px] sm:bottom-[calc(var(--aurora-time-scale-height,22px)+6px)]"
    : "bottom-[calc(var(--aurora-time-scale-height,22px)+6px)]";
  const leftStripClearance = decisionStripHasMarks
    ? "bottom-[calc(var(--aurora-time-scale-height,22px)+58px)]"
    : "bottom-[calc(var(--aurora-time-scale-height,22px)+36px)]";
  const desktopLeftStripClearance = decisionStripHasMarks
    ? "sm:bottom-[calc(var(--aurora-time-scale-height,22px)+58px)]"
    : "sm:bottom-[calc(var(--aurora-time-scale-height,22px)+36px)]";
  const leftBottomCls = bottomOffset
    ? decisionStripOffset
      ? `bottom-[80px] ${desktopLeftStripClearance}`
      : "bottom-[80px] sm:bottom-[calc(var(--aurora-time-scale-height,22px)+6px)]"
    : decisionStripOffset
      ? leftStripClearance
      : "bottom-[calc(var(--aurora-time-scale-height,22px)+6px)]";
  switch (pos) {
    case "top-left":
      return cn(
        leftInsetCls,
        "right-auto bottom-auto",
        leftOffset
          ? "top-[calc(var(--desk-chart-top-inset,0px)+3.25rem)] @[1160px]/chart:top-[calc(var(--desk-chart-top-inset,0px)+1.875rem)]"
          : "top-[calc(var(--desk-chart-top-inset,0px)+1.875rem)]",
      );
    case "top-center":
      return "left-1/2 -translate-x-1/2 right-auto bottom-auto top-[calc(var(--desk-chart-top-inset,0px)+1.875rem)] @[1040px]/chart:top-[calc(var(--desk-chart-top-inset,0px)+0.125rem)]";
    case "top-right":
      return cn(
        "left-auto bottom-auto",
        rightInsetCls,
        topOffset
          ? "top-[calc(var(--desk-chart-top-inset,0px)+1.875rem)] sm:top-[calc(var(--desk-chart-top-inset,0px)+2.25rem)]"
          : "top-[calc(var(--desk-chart-top-inset,0px)+1.875rem)] @[1040px]/chart:top-[calc(var(--desk-chart-top-inset,0px)+0.125rem)]",
      );
    case "bottom-left":
      return cn(leftInsetCls, "right-auto top-auto", leftBottomCls);
    case "bottom-center":
      return cn("left-1/2 -translate-x-1/2 right-auto top-auto", flushBottomCls);
    case "bottom-right":
      return cn("left-auto top-auto", rightInsetCls, flushBottomCls);
  }
}

/**
 * Persisted dockable HUD position with smooth FLIP glide and Escape/outside-click dismiss.
 */
export function useDockableHudPosition<T extends HTMLElement = HTMLElement>(
  storageKey: string,
  defaultPosition: HudPosition,
  glideDelayMs = 110,
) {
  const [position, setPosition] = useState<HudPosition>(defaultPosition);
  const [posMenuOpen, setPosMenuOpen] = useState(false);
  const hudRef = useRef<T>(null);
  const flipRectRef = useRef<DOMRect | null>(null);
  const activeAnimRef = useRef<Animation | null>(null);
  const glideTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (isHudPosition(saved)) {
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
  }, [storageKey]);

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

  const selectPosition = (nextPos: HudPosition) => {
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
        window.localStorage.setItem(storageKey, nextPos);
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

    glideTimerRef.current = window.setTimeout(() => {
      glideTimerRef.current = null;
      commitGlide();
    }, glideDelayMs);
  };

  return {
    hudRef,
    position,
    posMenuOpen,
    setPosMenuOpen,
    selectPosition,
  };
}

export function HudPositionMiniIcon({ position }: { position: HudPosition }) {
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

function HudPositionCellGlyph({
  position,
  active,
}: {
  position: HudPosition;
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
        "flex w-full h-full p-1 rounded-sm",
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

export function HudPositionGrid({
  position,
  isVi,
  visible = true,
  ariaLabel,
  onSelect,
  className,
}: {
  position: HudPosition;
  isVi: boolean;
  visible?: boolean;
  ariaLabel: string;
  onSelect: (nextPos: HudPosition) => void;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col justify-between", className)}>
      <div className="flex items-center justify-between px-0.5 text-micro font-mono leading-none">
        <span className=" text-muted-foreground">
          {isVi ? "Vị trí neo" : "Dock Anchor"}
        </span>
        <span className="font-semibold text-primary">
          {getHudPositionLabel(position, isVi)}
        </span>
      </div>

      <div
        role="group"
        aria-label={ariaLabel}
        className="mt-1.5 flex-1 min-h-[64px] grid grid-cols-3 grid-rows-2 gap-1 rounded-lg border border-border/55 bg-foreground/[0.03] p-1"
      >
        {HUD_POSITIONS.map((pos) => {
          const active = position === pos;
          const posLabel = getHudPositionLabel(pos, isVi);
          return (
            <button
              key={pos}
              type="button"
              tabIndex={visible ? 0 : -1}
              aria-pressed={active}
              aria-label={posLabel}
              title={posLabel}
              onClick={() => onSelect(pos)}
              className={cn(
                "min-h-[24px] rounded-sm border flex items-center justify-center transition-[background-color,border-color,color] duration-150 cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                active
                  ? "border-primary/50 bg-primary/14 text-primary shadow-[inset_0_1px_0_oklch(1_0_0/0.18)]"
                  : "border-border/35 bg-background/55 text-muted-foreground hover:bg-background/85 hover:border-border/75 hover:text-foreground",
              )}
            >
              <HudPositionCellGlyph position={pos} active={active} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
