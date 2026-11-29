"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";
import {
  computeHubDirection,
  HUB_TRANSITION_DURATION_MS,
  resolveHubKey,
  resolveSubtabDirection,
  SUBTAB_TRANSITION_DURATION_MS,
  type TransitionDirection,
} from "@/lib/shell/page-transition";
import type { ShellHubKey } from "@/lib/shell/nav";
import { cn } from "@/lib/utils";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function useStageTransition<K extends string>(
  stageKey: K,
  computeDirection: (prev: K, next: K) => TransitionDirection,
  durationMs: number,
) {
  const prevKeyRef = useRef<K>(stageKey);
  const [direction, setDirection] = useState<TransitionDirection>("none");
  const [isAnimating, setIsAnimating] = useState(false);
  const settleTimerRef = useRef<number | null>(null);

  if (prevKeyRef.current !== stageKey) {
    const nextDir = prefersReducedMotion()
      ? "none"
      : computeDirection(prevKeyRef.current, stageKey);
    prevKeyRef.current = stageKey;
    setDirection(nextDir);
    setIsAnimating(nextDir !== "none");
  }

  const settle = useCallback(() => {
    if (settleTimerRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    setIsAnimating(false);
  }, []);

  useEffect(() => {
    if (!isAnimating || typeof window === "undefined") return;
    settleTimerRef.current = window.setTimeout(settle, durationMs + 60);
    return () => {
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }
    };
  }, [stageKey, isAnimating, durationMs, settle]);

  return { direction, isAnimating, settle };
}

export interface PageTransitionStageProps {
  pathname: string;
  children: ReactNode;
  className?: string;
}

/**
 * Pure GPU-composited directional route stage for Charterm's 5 primary hubs.
 * - Keyed by canonical hub key (`terminal` | `macro` | `portfolio` | `playbook` | `ai`) so
 *   symbol/timeframe search changes and `/chat/$threadId` switches NEVER remount children.
 * - Zero `document.startViewTransition` readback (WebGL2 AuroraChart stays tear-free at 120Hz).
 * - Zero entrance animation on SSR / initial hydration (deterministic HTML, 0ms LCP penalty).
 * - Releases `will-change` immediately on `onAnimationEnd` so idle pages keep minimal VRAM.
 */
export function PageTransitionStage({
  pathname,
  children,
  className,
}: PageTransitionStageProps) {
  const hubKey = resolveHubKey(pathname);
  const { direction, isAnimating, settle } = useStageTransition<ShellHubKey>(
    hubKey,
    computeHubDirection,
    HUB_TRANSITION_DURATION_MS,
  );

  const animClass = !isAnimating
    ? undefined
    : direction === "forward"
      ? "animate-[charterm-page-enter-right_200ms_cubic-bezier(0.22,1,0.36,1)_both] will-change-[transform,opacity] motion-reduce:animate-none"
      : direction === "backward"
        ? "animate-[charterm-page-enter-left_200ms_cubic-bezier(0.22,1,0.36,1)_both] will-change-[transform,opacity] motion-reduce:animate-none"
        : "animate-[charterm-page-enter-fade_180ms_cubic-bezier(0.22,1,0.36,1)_both] will-change-[transform,opacity] motion-reduce:animate-none";

  return (
    <div
      key={hubKey}
      data-page-transition={hubKey}
      data-transition-direction={direction}
      data-transition-state={isAnimating ? "entering" : "idle"}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget) settle();
      }}
      className={cn("flex flex-1 min-h-0 min-w-0 flex-col", animClass, className)}
    >
      {children}
    </div>
  );
}

/**
 * Ultra-thin 2px GPU-composited top navigation progress sweep.
 * Waits 60ms before appearing so instant preloaded hub transitions show zero visual noise.
 */
export function RouteProgressBar() {
  const isPending = useRouterState({
    select: (state) => state.status === "pending",
  });
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!isPending) {
      setVisible(false);
      return;
    }
    if (typeof window === "undefined") return;
    const id = window.setTimeout(() => setVisible(true), 60);
    return () => window.clearTimeout(id);
  }, [isPending]);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      data-slot="route-progress-bar"
      className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-[2px] overflow-hidden bg-primary/15"
    >
      <div className="h-full w-1/2 origin-left bg-primary animate-[charterm-route-progress-sweep_700ms_cubic-bezier(0.22,1,0.36,1)_infinite] will-change-transform motion-reduce:animate-none" />
    </div>
  );
}

export interface SubtabTransitionStageProps {
  tabKey: string;
  order: readonly string[];
  children: ReactNode;
  className?: string;
}

/**
 * Directional GPU compositor stage for in-hub subtabs (Macro, Portfolio, Playbook).
 */
export function SubtabTransitionStage({
  tabKey,
  order,
  children,
  className,
}: SubtabTransitionStageProps) {
  const computeSubtabDir = useCallback(
    (prev: string, next: string) => resolveSubtabDirection(order, prev, next),
    [order],
  );
  const { direction, isAnimating, settle } = useStageTransition<string>(
    tabKey,
    computeSubtabDir,
    SUBTAB_TRANSITION_DURATION_MS,
  );

  const animClass = !isAnimating
    ? undefined
    : direction === "forward"
      ? "animate-[charterm-subtab-enter-right_170ms_cubic-bezier(0.22,1,0.36,1)_both] will-change-[transform,opacity] motion-reduce:animate-none"
      : direction === "backward"
        ? "animate-[charterm-subtab-enter-left_170ms_cubic-bezier(0.22,1,0.36,1)_both] will-change-[transform,opacity] motion-reduce:animate-none"
        : undefined;

  return (
    <div
      key={tabKey}
      data-subtab-transition={tabKey}
      data-transition-direction={direction}
      data-transition-state={isAnimating ? "entering" : "idle"}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget) settle();
      }}
      className={cn("min-w-0", animClass, className)}
    >
      {children}
    </div>
  );
}
