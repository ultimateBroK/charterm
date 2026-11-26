"use client";

import * as React from "react";
import { useEffect, useRef, useState } from "react";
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
        "inline-flex items-center justify-center shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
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
}

/**
 * Native CSS grid-template-rows + GPU transform/opacity accordion.
 * Unmounts closed children on SSR and after exit transition to keep DOM lean.
 */
export function CollapsibleContent({
  open,
  children,
  className,
  innerClassName,
}: CollapsibleContentProps) {
  const [rendered, setRendered] = useState(open);
  const [expanded, setExpanded] = useState(open);

  if (open && !rendered) {
    setRendered(true);
  }

  useEffect(() => {
    if (open) {
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          setExpanded(true);
        });
      });
      return () => {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
      };
    }

    setExpanded(false);
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      setRendered(false);
      return;
    }

    const timer = window.setTimeout(() => {
      setRendered(false);
    }, 185);
    return () => window.clearTimeout(timer);
  }, [open]);

  if (!rendered) {
    return null;
  }

  return (
    <div
      className={cn(
        "grid transition-[grid-template-rows,opacity] duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
        expanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        className,
      )}
    >
      <div className="min-h-0 overflow-hidden [contain:layout_style]">
        <div
          className={cn(
            "transition-transform duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            expanded ? "translate-y-0" : "-translate-y-1",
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
            "animate-[charterm-panel-enter_180ms_cubic-bezier(0.22,1,0.36,1)_both] will-change-[transform,opacity] motion-reduce:animate-none",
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
  phaseRef.current = phase;

  useEffect(() => {
    if (prevOpenRef.current === open) return;
    prevOpenRef.current = open;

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
    let timer = 0;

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
      timer = window.setTimeout(() => {
        setPhase("open");
        setSlidIn(true);
      }, durationMs + 16);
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
      timer = window.setTimeout(() => {
        setPhase("closed");
        setSlidIn(false);
      }, durationMs + 16);
    }

    return () => {
      if (raf1) cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
      if (timer) window.clearTimeout(timer);
    };
  }, [open, durationMs, animateOnChange]);

  return {
    phase,
    slidIn,
    isMounted: phase !== "closed",
    isOverlay: phase === "opening" || phase === "closing",
  };
}
