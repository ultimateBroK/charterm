"use client";

import * as React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDownIcon, ChevronRightIcon, ChevronUpIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export interface ToggleChevronProps {
  open: boolean;
  direction?: "down" | "up" | "right";
  className?: string;
}

/**
 * Pure-CSS GPU-composited chevron rotation for expand/collapse triggers.
 * Zero JS animation loops; respects `prefers-reduced-motion`.
 */
export function ToggleChevron({
  open,
  direction = "down",
  className,
}: ToggleChevronProps) {
  const Icon =
    direction === "right"
      ? ChevronRightIcon
      : direction === "up"
        ? ChevronUpIcon
        : ChevronDownIcon;

  return (
    <span
      className={cn(
        "inline-flex items-center justify-center shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
        open && (direction === "right" ? "rotate-90" : "rotate-180"),
      )}
    >
      <Icon className={cn("size-3.5", className)} aria-hidden="true" />
    </span>
  );
}

export interface CollapsibleContentProps {
  open: boolean;
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
  keepMountedAfterOpen?: boolean;
  /** Uses a snappier 180ms transition for compact inline controls instead of 240ms. */
  fast?: boolean;
}

/**
 * Native CSS grid-template-rows + GPU transform/opacity accordion.
 * Unmounts closed children on SSR and after exit transition unless `keepMountedAfterOpen` is enabled.
 */
export function CollapsibleContent({
  open,
  children,
  className,
  innerClassName,
  keepMountedAfterOpen = false,
  fast = false,
}: CollapsibleContentProps) {
  const settleDelayMs = fast ? 220 : 300;
  const [rendered, setRendered] = useState(open);
  const [expanded, setExpanded] = useState(open);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [isHiddenAfterClose, setIsHiddenAfterClose] = useState(false);
  const timerRef = useRef<number | null>(null);
  const prevOpenRef = useRef(open);
  const wasRenderedRef = useRef(open);
  const expandedRef = useRef(open);
  expandedRef.current = expanded;

  if (open && !rendered) {
    setRendered(true);
  }
  if (open && isHiddenAfterClose) {
    setIsHiddenAfterClose(false);
  }

  const settleClose = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setIsTransitioning(false);
    if (keepMountedAfterOpen) {
      setIsHiddenAfterClose(true);
    } else {
      setRendered(false);
    }
  }, [keepMountedAfterOpen]);

  useEffect(() => {
    const wasOpen = prevOpenRef.current;
    const wasAlreadyMounted = wasRenderedRef.current;
    prevOpenRef.current = open;
    wasRenderedRef.current = rendered;

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    const reduced =
      typeof window !== "undefined" &&
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

    if (open) {
      setIsHiddenAfterClose(false);
      if (reduced) {
        setExpanded(true);
        setIsTransitioning(false);
        return;
      }
      if (!wasOpen) {
        setIsTransitioning(true);
        if (wasAlreadyMounted) {
          // Warm DOM path: expand synchronously on Frame 0 matching PanelUI NavRail.Sub
          setExpanded(true);
          timerRef.current = window.setTimeout(() => {
            timerRef.current = null;
            setIsTransitioning(false);
          }, settleDelayMs);
          return () => {
            if (timerRef.current !== null) {
              window.clearTimeout(timerRef.current);
              timerRef.current = null;
            }
          };
        }

        let raf2 = 0;
        const raf1 = requestAnimationFrame(() => {
          raf2 = requestAnimationFrame(() => {
            setExpanded(true);
          });
        });
        timerRef.current = window.setTimeout(() => {
          timerRef.current = null;
          setIsTransitioning(false);
        }, settleDelayMs);
        return () => {
          cancelAnimationFrame(raf1);
          cancelAnimationFrame(raf2);
          if (timerRef.current !== null) {
            window.clearTimeout(timerRef.current);
            timerRef.current = null;
          }
        };
      }
      setExpanded(true);
      setIsTransitioning(false);
      return;
    }

    const wasExpanded = expandedRef.current;
    setExpanded(false);
    if (!wasOpen || !wasExpanded || reduced) {
      settleClose();
      return;
    }

    setIsTransitioning(true);
    timerRef.current = window.setTimeout(settleClose, settleDelayMs);
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [open, rendered, settleClose, settleDelayMs]);

  const handleTransitionEnd = useCallback<React.TransitionEventHandler<HTMLDivElement>>(
    (e) => {
      if (e.target !== e.currentTarget) return;
      if (e.propertyName !== "grid-template-rows") return;
      if (open) {
        if (timerRef.current !== null) {
          window.clearTimeout(timerRef.current);
          timerRef.current = null;
        }
        setIsTransitioning(false);
      } else {
        settleClose();
      }
    },
    [open, settleClose],
  );

  if (!rendered) {
    return null;
  }

  const isDormant = keepMountedAfterOpen && isHiddenAfterClose && !open;

  return (
    <div
      onTransitionEnd={handleTransitionEnd}
      aria-hidden={isDormant || undefined}
      inert={isDormant ? true : undefined}
      className={cn(
        "grid transition-[grid-template-rows,opacity] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
        fast ? "duration-[180ms]" : "duration-[240ms]",
        isTransitioning && "will-change-[opacity]",
        expanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        isDormant && "invisible pointer-events-none",
        className,
      )}
    >
      <div className="min-h-0 overflow-hidden [contain:layout_style_paint]">
        <div
          className={cn(
            "transition-transform ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
            fast ? "duration-[180ms]" : "duration-[240ms]",
            isTransitioning && "will-change-transform",
            expanded ? "translate-y-0" : "-translate-y-1.5",
            innerClassName,
          )}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

export interface AnimatedHeightSwitchProps {
  switchKey: string;
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
}

/**
 * Single-pass layout switch with GPU transform + opacity entrance.
 * Avoids multi-frame ResizeObserver/height thrashing on sibling charts.
 */
export function AnimatedHeightSwitch({
  switchKey,
  children,
  className,
  innerClassName,
}: AnimatedHeightSwitchProps) {
  const prevKeyRef = useRef(switchKey);
  const [animateEnter, setAnimateEnter] = useState(false);

  if (prevKeyRef.current !== switchKey) {
    prevKeyRef.current = switchKey;
    if (!animateEnter) {
      setAnimateEnter(true);
    }
  }

  return (
    <div className={cn("relative [contain:layout_style]", className)}>
      <div
        key={switchKey}
        className={cn(
          animateEnter &&
            "animate-[charterm-panel-enter_180ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none",
          innerClassName,
        )}
      >
        {children}
      </div>
    </div>
  );
}

export type SlidingDoorPhase = "closed" | "opening" | "open" | "closing";

export interface UseSlidingDoorOptions {
  durationMs?: number;
  animateOnChange?: boolean;
}

export interface UseSlidingDoorReturn {
  phase: SlidingDoorPhase;
  slidIn: boolean;
  isMounted: boolean;
  isOverlay: boolean;
  onTransitionEnd: React.TransitionEventHandler<HTMLElement>;
}

/**
 * Coordinates a GPU-only sliding-door lifecycle (`closed` -> `opening` -> `open` -> `closing`)
 * so sidebars/panels slide over the canvas with `translate3d` without resizing sibling WebGL canvases mid-flight.
 */
export function useSlidingDoor(
  open: boolean,
  options: UseSlidingDoorOptions = {},
): UseSlidingDoorReturn {
  const { durationMs = 300, animateOnChange = true } = options;
  const [phase, setPhase] = useState<SlidingDoorPhase>(open ? "open" : "closed");
  const [slidIn, setSlidIn] = useState<boolean>(open);
  const prevOpenRef = useRef<boolean>(open);
  const phaseRef = useRef<SlidingDoorPhase>(phase);
  const timerRef = useRef<number | null>(null);
  phaseRef.current = phase;

  const settle = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (phaseRef.current === "opening") {
      setPhase("open");
      setSlidIn(true);
    } else if (phaseRef.current === "closing") {
      setPhase("closed");
      setSlidIn(false);
    }
  }, []);

  const onTransitionEnd = useCallback<React.TransitionEventHandler<HTMLElement>>(
    (e) => {
      if (e.target !== e.currentTarget) return;
      if (e.propertyName !== "transform") return;
      settle();
    },
    [settle],
  );

  useEffect(() => {
    if (prevOpenRef.current === open) return;
    prevOpenRef.current = open;

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    const reduced =
      typeof window !== "undefined" &&
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

    if (!animateOnChange || reduced) {
      setPhase(open ? "open" : "closed");
      setSlidIn(open);
      return;
    }

    let raf1 = 0;
    let raf2 = 0;

    if (open) {
      if (phaseRef.current === "closing") {
        setPhase("opening");
        setSlidIn(true);
      } else {
        setPhase("opening");
        setSlidIn(false);
        raf1 = requestAnimationFrame(() => {
          raf2 = requestAnimationFrame(() => setSlidIn(true));
        });
      }
      timerRef.current = window.setTimeout(settle, durationMs + 80);
    } else {
      if (phaseRef.current === "opening") {
        setPhase("closing");
        setSlidIn(false);
      } else {
        setPhase("closing");
        setSlidIn(true);
        raf1 = requestAnimationFrame(() => {
          raf2 = requestAnimationFrame(() => setSlidIn(false));
        });
      }
      timerRef.current = window.setTimeout(settle, durationMs + 80);
    }

    return () => {
      if (raf1) cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [open, durationMs, animateOnChange, settle]);

  return {
    phase,
    slidIn,
    isMounted: phase !== "closed",
    isOverlay: phase === "opening" || phase === "closing",
    onTransitionEnd,
  };
}
