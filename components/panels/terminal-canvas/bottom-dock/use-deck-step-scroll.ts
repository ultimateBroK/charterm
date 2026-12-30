"use client";

import { useCallback, useEffect, useRef, type KeyboardEvent, type RefObject } from "react";

export function resolveDeckStepScrollTop(params: {
  snapTops: number[];
  currentTop: number;
  maxScroll: number;
  direction: 1 | -1;
}): number | null {
  const { snapTops, currentTop, maxScroll, direction } = params;
  if (maxScroll <= 1 || snapTops.length < 2) return null;
  const clamped = snapTops.map((t) => Math.min(maxScroll, Math.max(0, t)));
  let currentIdx = 0;
  for (let i = 0; i < clamped.length; i++) {
    if (clamped[i] <= currentTop + 4) {
      currentIdx = i;
    } else {
      break;
    }
  }
  const targetIdx =
    direction > 0
      ? clamped.findIndex((t, i) => i > currentIdx && t > currentTop + 2)
      : (() => {
          for (let i = currentIdx; i >= 0; i--) {
            if (clamped[i] < currentTop - 2) return i;
          }
          return -1;
        })();
  if (targetIdx === -1) {
    return direction > 0 ? maxScroll : 0;
  }
  return clamped[targetIdx];
}

export interface UseDeckStepScrollOptions {
  enabled: boolean;
  itemSelector: string;
  itemCount: number;
}

export interface UseDeckStepScrollResult {
  scrollRef: RefObject<HTMLDivElement | null>;
  isMulti: boolean;
  onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => void;
}

export function useDeckStepScroll({
  enabled,
  itemSelector,
  itemCount,
}: UseDeckStepScrollOptions): UseDeckStepScrollResult {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const wheelLockRef = useRef<{ until: number; lastDir: 1 | -1 | 0 }>({
    until: 0,
    lastDir: 0,
  });

  const isMulti = itemCount >= 2;

  const stepDeckScroll = useCallback(
    (direction: 1 | -1): boolean => {
      const el = scrollRef.current;
      if (!el) return false;
      const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
      if (maxScroll <= 1) return false;
      const cards = Array.from(el.querySelectorAll<HTMLElement>(itemSelector));
      if (cards.length < 2) return false;
      const containerTop = el.getBoundingClientRect().top;
      const padTop = Number.parseFloat(getComputedStyle(el).paddingTop) || 0;
      const snapTops = cards.map(
        (card) => card.getBoundingClientRect().top - containerTop + el.scrollTop - padTop,
      );
      const nextTop = resolveDeckStepScrollTop({
        snapTops,
        currentTop: el.scrollTop,
        maxScroll,
        direction,
      });
      if (nextTop === null) return false;
      const reduced =
        typeof window !== "undefined" &&
        Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
      el.scrollTo({ top: nextTop, behavior: reduced ? "auto" : "smooth" });
      return true;
    },
    [itemSelector],
  );

  useEffect(() => {
    if (!enabled) return;
    const el = scrollRef.current;
    if (!el) return;
    if (!isMulti) {
      el.scrollTop = 0;
      wheelLockRef.current = { until: 0, lastDir: 0 };
      return;
    }
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
      if (maxScroll <= 1) return;
      const dy =
        e.deltaMode === 1
          ? e.deltaY * 16
          : e.deltaMode === 2
            ? e.deltaY * el.clientHeight
            : e.deltaY;
      if (Math.abs(dy) < 2) return;
      e.preventDefault();
      const direction: 1 | -1 = dy > 0 ? 1 : -1;
      const now = performance.now();
      const lock = wheelLockRef.current;
      if (now < lock.until && direction === lock.lastDir) return;
      lock.until = now + 260;
      lock.lastDir = direction;
      stepDeckScroll(direction);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onWheel);
    };
  }, [enabled, isMulti, stepDeckScroll]);

  const onKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (!isMulti || e.target !== e.currentTarget) return;
      const el = scrollRef.current;
      if (!el) return;
      const reduced =
        typeof window !== "undefined" &&
        Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
      const behavior: ScrollBehavior = reduced ? "auto" : "smooth";
      if (e.key === "ArrowDown" || e.key === "PageDown") {
        if (stepDeckScroll(1)) e.preventDefault();
      } else if (e.key === "ArrowUp" || e.key === "PageUp") {
        if (stepDeckScroll(-1)) e.preventDefault();
      } else if (e.key === "Home") {
        e.preventDefault();
        el.scrollTo({ top: 0, behavior });
      } else if (e.key === "End") {
        e.preventDefault();
        el.scrollTo({ top: Math.max(0, el.scrollHeight - el.clientHeight), behavior });
      }
    },
    [isMulti, stepDeckScroll],
  );

  return { scrollRef, isMulti, onKeyDown };
}
