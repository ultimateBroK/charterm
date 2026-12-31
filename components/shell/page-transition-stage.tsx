"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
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

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

const STAGE_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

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
  const genRef = useRef(0);
  const [state, setState] = useState<{
    direction: TransitionDirection;
    isAnimating: boolean;
    tick: number;
  }>({ direction: "none", isAnimating: false, tick: 0 });
  const settleTimerRef = useRef<number | null>(null);

  const clearTimer = useCallback(() => {
    if (settleTimerRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  }, []);

  const settle = useCallback(
    (expectedGen?: number) => {
      if (expectedGen !== undefined && expectedGen !== genRef.current) return;
      clearTimer();
      setState((prev) => (prev.isAnimating ? { ...prev, isAnimating: false } : prev));
    },
    [clearTimer],
  );

  useIsomorphicLayoutEffect(() => {
    if (prevKeyRef.current === stageKey) return;
    const prevKey = prevKeyRef.current;
    prevKeyRef.current = stageKey;
    clearTimer();

    const nextGen = ++genRef.current;
    const nextDir = prefersReducedMotion()
      ? "none"
      : computeDirection(prevKey, stageKey);

    if (nextDir === "none") {
      setState({ direction: "none", isAnimating: false, tick: nextGen });
      return;
    }

    setState({ direction: nextDir, isAnimating: true, tick: nextGen });
    settleTimerRef.current = window.setTimeout(() => settle(nextGen), durationMs + 60);
    return clearTimer;
  }, [stageKey, computeDirection, durationMs, clearTimer, settle]);

  useEffect(() => clearTimer, [clearTimer]);

  return {
    direction: state.direction,
    isAnimating: state.isAnimating,
    tick: state.tick,
    genRef,
    settle,
  };
}

export interface PageTransitionStageProps {
  pathname: string;
  children: ReactNode;
  className?: string;
}

/**
 * Pure GPU-composited directional route stage for Charterm's primary hubs.
 * - Keep the outlet mounted. The URL can change before the next match commits,
 *   so keying this wrapper by hub would briefly mount the outgoing route again.
 * - Uses WAAPI to replay smoothly even on consecutive same-direction switches (forward -> forward).
 * - Zero `document.startViewTransition` readback (WebGL2 AuroraChart stays tear-free at 120Hz).
 * - Zero entrance animation on SSR / initial hydration (deterministic HTML, 0ms LCP penalty).
 * - Releases `will-change` immediately when finished or cancelled so idle pages keep minimal VRAM.
 */
export function PageTransitionStage({
  pathname,
  children,
  className,
}: PageTransitionStageProps) {
  const hubKey = resolveHubKey(pathname);
  const stageRef = useRef<HTMLDivElement>(null);
  const animRef = useRef<Animation | null>(null);
  const { direction, isAnimating, tick, genRef, settle } = useStageTransition<ShellHubKey>(
    hubKey,
    computeHubDirection,
    HUB_TRANSITION_DURATION_MS,
  );

  useIsomorphicLayoutEffect(() => {
    const el = stageRef.current;
    if (!el || tick === 0) return;

    animRef.current?.cancel();
    animRef.current = null;

    if (!isAnimating || prefersReducedMotion() || typeof el.animate !== "function") {
      el.style.willChange = "";
      return;
    }

    const activeGen = genRef.current;
    const keyframes: Keyframe[] =
      direction === "forward"
        ? [
            { opacity: 0, transform: "translate3d(14px, 0, 0) scale(0.996)" },
            { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" },
          ]
        : direction === "backward"
          ? [
              { opacity: 0, transform: "translate3d(-14px, 0, 0) scale(0.996)" },
              { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" },
            ]
          : [
              { opacity: 0, transform: "translate3d(0, 4px, 0)" },
              { opacity: 1, transform: "translate3d(0, 0, 0)" },
            ];

    el.style.willChange = "transform, opacity";
    const anim = el.animate(keyframes, {
      duration: direction === "none" ? 180 : HUB_TRANSITION_DURATION_MS,
      easing: STAGE_EASING,
    });
    animRef.current = anim;

    const cleanup = () => {
      if (animRef.current === anim) {
        animRef.current = null;
      }
      el.style.willChange = "";
      settle(activeGen);
    };

    anim.onfinish = cleanup;
    anim.oncancel = () => {
      if (animRef.current === anim) {
        animRef.current = null;
      }
      el.style.willChange = "";
    };

    return () => {
      anim.cancel();
      if (animRef.current === anim) {
        animRef.current = null;
      }
      el.style.willChange = "";
    };
  }, [tick, direction, isAnimating, genRef, settle]);

  const fallbackAnimClass =
    !isAnimating || (typeof window !== "undefined" && typeof HTMLElement !== "undefined" && typeof HTMLElement.prototype.animate === "function")
      ? undefined
      : direction === "forward"
        ? "animate-[charterm-page-enter-right_200ms_cubic-bezier(0.22,1,0.36,1)_both] will-change-[transform,opacity] motion-reduce:animate-none"
        : direction === "backward"
          ? "animate-[charterm-page-enter-left_200ms_cubic-bezier(0.22,1,0.36,1)_both] will-change-[transform,opacity] motion-reduce:animate-none"
          : "animate-[charterm-page-enter-fade_180ms_cubic-bezier(0.22,1,0.36,1)_both] will-change-[transform,opacity] motion-reduce:animate-none";

  return (
    <div
      ref={stageRef}
      data-page-transition={hubKey}
      data-transition-direction={direction}
      data-transition-state={isAnimating ? "entering" : "idle"}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget) settle(genRef.current);
      }}
      className={cn("flex flex-1 min-h-0 min-w-0 flex-col", fallbackAnimClass, className)}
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
 * Directional GPU compositor stage for in-hub subtabs (Macro, Portfolio).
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
  const { direction, isAnimating, genRef, settle } = useStageTransition<string>(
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
        if (e.target === e.currentTarget) settle(genRef.current);
      }}
      className={cn("min-w-0", animClass, className)}
    >
      {children}
    </div>
  );
}
