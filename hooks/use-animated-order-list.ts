"use client";

import { useEffect, useMemo, useRef, useState } from "react";

export type OrderMotionPhase = "idle" | "entering" | "exiting";

export interface AnimatedOrderEntry<T> {
  item: T;
  key: string;
  phase: OrderMotionPhase;
  /** Per-item cascade delay (ms) for simultaneous multi-order bursts. */
  delayMs: number;
}

export interface OrderMotionMeta {
  phase: OrderMotionPhase;
  delayMs: number;
}

export interface UseAnimatedOrderListOptions<T> {
  items: readonly T[];
  getKey: (item: T) => string;
  /** Change this value (e.g. search term, view mode) to reset tracking without false animations. */
  resetKey?: string;
  /** Duration to keep the `"entering"` phase active (ms). */
  enterMs?: number;
  /** Duration to keep exiting items mounted while playing the slide-out animation (ms). */
  exitMs?: number;
  /** Stagger step between simultaneous arrivals/departures (ms). */
  staggerStepMs?: number;
  /** Cap on total stagger spread so large `close_all` bursts finish crisply (ms). */
  maxStaggerMs?: number;
  /** Cap on simultaneously animated cards/rows to keep 120Hz–240Hz frames dropped-free. */
  maxAnimatedBurst?: number;
}

export interface UseAnimatedOrderListResult<T> {
  entries: AnimatedOrderEntry<T>[];
  metaByKey: Map<string, OrderMotionMeta>;
  hasExiting: boolean;
}

export interface TrackedEntering {
  startAt: number;
  delayMs: number;
  expiresAt: number;
}

export interface TrackedExiting<T> {
  key: string;
  item: T;
  /** Nearest preceding key that existed at removal time, for stable slot anchoring. */
  afterKey: string | null;
  /** Fallback visual index when the anchor key is also absent. */
  index: number;
  startAt: number;
  delayMs: number;
  expiresAt: number;
}

export interface OrderListSnapshot<T> {
  keys: string[];
  itemsByKey: Map<string, T>;
  entering: Map<string, TrackedEntering>;
  exiting: Map<string, TrackedExiting<T>>;
}

export interface ReconcileParams<T> {
  prev: OrderListSnapshot<T>;
  nextItems: readonly T[];
  nextKeys: string[];
  now: number;
  enterMs: number;
  exitMs: number;
  staggerStepMs: number;
  maxStaggerMs: number;
  maxAnimatedBurst: number;
}

export const DEFAULT_MAX_ANIMATED_BURST = 12;
const DEFAULT_STAGGER_STEP_MS = 42;
const DEFAULT_MAX_STAGGER_MS = 210;
const EXPIRY_GRACE_MS = 120;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Pure state-machine transition for diffing two order snapshots.
 * Handles rapid bursts, `close_all`/`cancel_all` caps, re-opened keys,
 * and self-healing expiration after tab throttling.
 */
export function reconcileOrderList<T>({
  prev,
  nextItems,
  nextKeys,
  now,
  enterMs,
  exitMs,
  staggerStepMs,
  maxStaggerMs,
  maxAnimatedBurst,
}: ReconcileParams<T>): {
  snapshot: OrderListSnapshot<T>;
  changed: boolean;
  nextWakeAt: number | null;
} {
  const prevKeySet = new Set(prev.keys);
  const nextKeySet = new Set(nextKeys);
  const nextItemsByKey = new Map<string, T>();
  for (let i = 0; i < nextItems.length; i++) {
    nextItemsByKey.set(nextKeys[i], nextItems[i]);
  }

  const entering = new Map<string, TrackedEntering>();
  const exiting = new Map<string, TrackedExiting<T>>();
  let changed = false;

  // Carry over unexpired entering states that are still present
  for (const [key, state] of prev.entering) {
    if (nextKeySet.has(key) && state.expiresAt > now) {
      entering.set(key, state);
    } else if (state.expiresAt <= now) {
      changed = true;
    }
  }

  // Carry over unexpired exiting states that have NOT re-appeared
  for (const [key, state] of prev.exiting) {
    if (!nextKeySet.has(key) && state.expiresAt > now) {
      exiting.set(key, state);
    } else {
      changed = true;
    }
  }

  // Newly added keys (capped so huge bursts stay locked at high refresh rates)
  let enterBatchIdx = 0;
  for (let i = 0; i < nextKeys.length; i++) {
    const key = nextKeys[i];
    if (!prevKeySet.has(key)) {
      if (exiting.delete(key)) {
        changed = true;
      }
      if (enterBatchIdx < maxAnimatedBurst) {
        const delayMs =
          staggerStepMs > 0
            ? Math.min(enterBatchIdx * staggerStepMs, maxStaggerMs)
            : 0;
        entering.set(key, {
          startAt: now,
          delayMs,
          expiresAt: now + enterMs + delayMs,
        });
        enterBatchIdx += 1;
        changed = true;
      }
    }
  }

  // Newly removed keys (capped so `close_all` on 50 orders never drops frames)
  let exitBatchIdx = 0;
  const activeExitingCount = exiting.size;
  for (let i = 0; i < prev.keys.length; i++) {
    const key = prev.keys[i];
    if (!nextKeySet.has(key)) {
      entering.delete(key);
      if (activeExitingCount + exitBatchIdx >= maxAnimatedBurst) {
        continue;
      }
      const frozenItem = prev.itemsByKey.get(key);
      if (frozenItem !== undefined) {
        const delayMs =
          staggerStepMs > 0
            ? Math.min(exitBatchIdx * staggerStepMs, maxStaggerMs)
            : 0;
        exiting.set(key, {
          key,
          item: frozenItem,
          afterKey: i > 0 ? prev.keys[i - 1] : null,
          index: i,
          startAt: now,
          delayMs,
          expiresAt: now + exitMs + delayMs,
        });
        exitBatchIdx += 1;
        changed = true;
      }
    }
  }

  // Compute earliest upcoming expiry so we only schedule ONE timer instead of N timers per burst
  let nextWakeAt: number | null = null;
  for (const state of entering.values()) {
    if (nextWakeAt === null || state.expiresAt < nextWakeAt) {
      nextWakeAt = state.expiresAt;
    }
  }
  for (const state of exiting.values()) {
    if (nextWakeAt === null || state.expiresAt < nextWakeAt) {
      nextWakeAt = state.expiresAt;
    }
  }

  return {
    snapshot: {
      keys: nextKeys,
      itemsByKey: nextItemsByKey,
      entering,
      exiting,
    },
    changed,
    nextWakeAt,
  };
}

/**
 * Pure entry merger used during render so newly removed items remain mounted
 * on the exact same frame they leave `items` (zero 1-frame flash).
 */
export function buildAnimatedOrderEntries<T>(params: {
  initialized: boolean;
  isFreshReset: boolean;
  snapshot: OrderListSnapshot<T>;
  items: readonly T[];
  keys: string[];
  now: number;
  staggerStepMs: number;
  maxStaggerMs: number;
  maxAnimatedBurst: number;
}): UseAnimatedOrderListResult<T> {
  const {
    initialized,
    isFreshReset,
    snapshot,
    items,
    keys,
    now,
    staggerStepMs,
    maxStaggerMs,
    maxAnimatedBurst,
  } = params;

  const entries: AnimatedOrderEntry<T>[] = [];
  const metaByKey = new Map<string, OrderMotionMeta>();
  const currentKeySet = new Set(keys);
  const prevKeySet = new Set(snapshot.keys);

  // Build exiting map (filtering out stale items that outlived throttled timers)
  const exitingMap = new Map<string, { key: string; item: T; afterKey: string | null; index: number; delayMs: number }>();
  if (initialized && !isFreshReset) {
    for (const [key, ext] of snapshot.exiting) {
      if (!currentKeySet.has(key) && now < ext.expiresAt + EXPIRY_GRACE_MS) {
        exitingMap.set(key, {
          key,
          item: ext.item,
          afterKey: ext.afterKey,
          index: ext.index,
          delayMs: ext.delayMs,
        });
      }
    }

    // Detect keys that vanished between the last committed snapshot and this render frame
    let exitBatchIdx = 0;
    const baseExitingCount = exitingMap.size;
    for (let i = 0; i < snapshot.keys.length; i++) {
      const key = snapshot.keys[i];
      if (!currentKeySet.has(key) && !exitingMap.has(key)) {
        if (baseExitingCount + exitBatchIdx >= maxAnimatedBurst) continue;
        const item = snapshot.itemsByKey.get(key);
        if (item !== undefined) {
          const delayMs =
            staggerStepMs > 0
              ? Math.min(exitBatchIdx * staggerStepMs, maxStaggerMs)
              : 0;
          exitingMap.set(key, {
            key,
            item,
            afterKey: i > 0 ? snapshot.keys[i - 1] : null,
            index: i,
            delayMs,
          });
          exitBatchIdx += 1;
        }
      }
    }
  }

  // Merge live items + detect synchronous first-frame additions
  let enterBatchIdx = 0;
  for (let i = 0; i < items.length; i++) {
    const key = keys[i];
    const trackedEnter = snapshot.entering.get(key);
    const isJustAdded =
      initialized && !isFreshReset && !prevKeySet.has(key);

    let phase: OrderMotionPhase = "idle";
    let delayMs = 0;

    if (isJustAdded) {
      if (enterBatchIdx < maxAnimatedBurst) {
        phase = "entering";
        delayMs =
          staggerStepMs > 0
            ? Math.min(enterBatchIdx * staggerStepMs, maxStaggerMs)
            : 0;
        enterBatchIdx += 1;
      }
    } else if (trackedEnter && trackedEnter.expiresAt > now) {
      phase = "entering";
      delayMs = trackedEnter.delayMs;
    }

    entries.push({ item: items[i], key, phase, delayMs });
    metaByKey.set(key, { phase, delayMs });
  }

  // Splice exiting entries back near their prior anchor (order-preserving across multi-exits)
  const sortedExiting = Array.from(exitingMap.values()).sort(
    (a, b) => a.index - b.index,
  );
  for (const ext of sortedExiting) {
    let insertAt = -1;
    if (ext.afterKey !== null) {
      const afterIdx = entries.findIndex((e) => e.key === ext.afterKey);
      if (afterIdx >= 0) insertAt = afterIdx + 1;
    }
    if (insertAt < 0) {
      insertAt = Math.min(entries.length, Math.max(0, ext.index));
    }
    entries.splice(insertAt, 0, {
      item: ext.item,
      key: ext.key,
      phase: "exiting",
      delayMs: ext.delayMs,
    });
    metaByKey.set(ext.key, { phase: "exiting", delayMs: ext.delayMs });
  }

  return {
    entries,
    metaByKey,
    hasExiting: sortedExiting.length > 0,
  };
}

function emptySnapshot<T>(): OrderListSnapshot<T> {
  return {
    keys: [],
    itemsByKey: new Map(),
    entering: new Map(),
    exiting: new Map(),
  };
}

/**
 * Tracks live additions and removals on an order/position list so new rows
 * cascade in and closed/cancelled rows stay mounted long enough to slide out
 * and collapse cleanly. Single-timer design + burst cap keeps 120–240Hz smooth.
 */
export function useAnimatedOrderList<T>({
  items,
  getKey,
  resetKey = "",
  enterMs = 620,
  exitMs = 440,
  staggerStepMs = DEFAULT_STAGGER_STEP_MS,
  maxStaggerMs = DEFAULT_MAX_STAGGER_MS,
  maxAnimatedBurst = DEFAULT_MAX_ANIMATED_BURST,
}: UseAnimatedOrderListOptions<T>): UseAnimatedOrderListResult<T> {
  const [, setTick] = useState(0);
  const initializedRef = useRef(false);
  const prevResetKeyRef = useRef(resetKey);
  const snapshotRef = useRef<OrderListSnapshot<T>>(emptySnapshot<T>());
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentKeys = useMemo(() => items.map(getKey), [items, getKey]);

  const scheduleExpiry = (wakeAt: number | null) => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (wakeAt === null) return;
    const delay = Math.max(16, wakeAt - Date.now() + 16);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      const now = Date.now();
      const snap = snapshotRef.current;
      let pruned = false;
      let nextWake: number | null = null;

      for (const [key, state] of snap.entering) {
        if (state.expiresAt <= now) {
          snap.entering.delete(key);
          pruned = true;
        } else if (nextWake === null || state.expiresAt < nextWake) {
          nextWake = state.expiresAt;
        }
      }
      for (const [key, state] of snap.exiting) {
        if (state.expiresAt <= now) {
          snap.exiting.delete(key);
          pruned = true;
        } else if (nextWake === null || state.expiresAt < nextWake) {
          nextWake = state.expiresAt;
        }
      }

      if (pruned) {
        setTick((t) => t + 1);
      }
      if (nextWake !== null) {
        scheduleExpiry(nextWake);
      }
    }, delay);
  };

  // Cleanup timer + self-heal expired ghosts when tab regains visibility
  useEffect(() => {
    const onVisibility = () => {
      if (typeof document !== "undefined" && document.hidden) return;
      const now = Date.now();
      const snap = snapshotRef.current;
      let pruned = false;
      for (const [key, state] of snap.entering) {
        if (state.expiresAt <= now) {
          snap.entering.delete(key);
          pruned = true;
        }
      }
      for (const [key, state] of snap.exiting) {
        if (state.expiresAt <= now) {
          snap.exiting.delete(key);
          pruned = true;
        }
      }
      if (pruned) setTick((t) => t + 1);
    };

    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onVisibility);
    }
    return () => {
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibility);
      }
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  // Reconcile after each committed change (never during SSR)
  useEffect(() => {
    const resetChanged = prevResetKeyRef.current !== resetKey;
    prevResetKeyRef.current = resetKey;

    if (!initializedRef.current || resetChanged) {
      initializedRef.current = true;
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      const itemsByKey = new Map<string, T>();
      for (let i = 0; i < items.length; i++) {
        itemsByKey.set(currentKeys[i], items[i]);
      }
      snapshotRef.current = {
        keys: currentKeys,
        itemsByKey,
        entering: new Map(),
        exiting: new Map(),
      };
      if (resetChanged) {
        setTick((t) => t + 1);
      }
      return;
    }

    const reduced = prefersReducedMotion();
    const { snapshot, changed, nextWakeAt } = reconcileOrderList({
      prev: snapshotRef.current,
      nextItems: items,
      nextKeys: currentKeys,
      now: Date.now(),
      enterMs: reduced ? 160 : enterMs,
      exitMs: reduced ? 140 : exitMs,
      staggerStepMs: reduced ? 0 : staggerStepMs,
      maxStaggerMs: reduced ? 0 : maxStaggerMs,
      maxAnimatedBurst,
    });

    snapshotRef.current = snapshot;
    scheduleExpiry(nextWakeAt);
    if (changed) {
      setTick((t) => t + 1);
    }
  }, [
    items,
    currentKeys,
    resetKey,
    enterMs,
    exitMs,
    staggerStepMs,
    maxStaggerMs,
    maxAnimatedBurst,
  ]);

  const now = Date.now();
  const isFreshReset = prevResetKeyRef.current !== resetKey;

  return useMemo(
    () =>
      buildAnimatedOrderEntries({
        initialized: initializedRef.current,
        isFreshReset,
        snapshot: snapshotRef.current,
        items,
        keys: currentKeys,
        now,
        staggerStepMs,
        maxStaggerMs,
        maxAnimatedBurst,
      }),
    [items, currentKeys, isFreshReset, now, staggerStepMs, maxStaggerMs, maxAnimatedBurst],
  );
}
