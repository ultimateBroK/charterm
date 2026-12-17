"use client";

import { useCallback, useEffect, useRef, type Ref, type RefCallback, type RefObject } from "react";
import {
  scrollChildIntoContainer,
  type ScrollAlign,
  type ScrollAxis,
} from "@/lib/ui/scroll-into-view";

export const DEFAULT_ACTIVE_ITEM_SELECTOR =
  '[data-active], [aria-selected="true"], [aria-pressed="true"], [aria-current="true"], [aria-current="page"], [data-highlighted="true"]';

const FOCUSABLE_CHILD_SELECTOR = '[role="tab"], button, a[href], [tabindex]:not([tabindex="-1"])';

export interface UseActiveScrollIntoViewOptions {
  /** Disable auto-scrolling without removing the hook. Default `true`. */
  enabled?: boolean;
  /** CSS selector matching the active/selected element inside the container. */
  activeSelector?: string;
  /**
   * Scroll axis. `"auto"` reads `data-orientation` on the container
   * (`"vertical"` -> `"vertical"`, otherwise `"horizontal"`). Default `"auto"`.
   */
  axis?: ScrollAxis | "auto";
  /** Positioning mode when revealing the active element. Default `"center"`. */
  align?: ScrollAlign;
  /** Scroll behavior on subsequent updates after initial mount alignment. Default `"smooth"`. */
  behavior?: ScrollBehavior;
  /** Snap immediately (`"auto"`) on first measurable layout pass. Default `true`. */
  instantOnMount?: boolean;
  /** Also reveal keyboard-focused child controls on `focusin`. Default `true`. */
  followFocus?: boolean;
  /** Edge buffer (px) when `align` is `"nearest"` or on keyboard focus. Default `16`. */
  edgePadding?: number;
}

function resolveAxis(container: HTMLElement, axis: ScrollAxis | "auto"): ScrollAxis {
  if (axis !== "auto") return axis;
  return container.getAttribute("data-orientation") === "vertical"
    ? "vertical"
    : "horizontal";
}

/**
 * Keeps the active (or keyboard-focused) item inside a scrollable container
 * visible without scrolling outer page/popover containers.
 *
 * Designed for overflowing horizontal tab strips, filter pill bars, and
 * vertical/horizontal navigation rails.
 */
export function useActiveScrollIntoView<T extends HTMLElement>(
  containerRef: RefObject<T | null>,
  {
    enabled = true,
    activeSelector = DEFAULT_ACTIVE_ITEM_SELECTOR,
    axis = "auto",
    align = "center",
    behavior = "smooth",
    instantOnMount = true,
    followFocus = true,
    edgePadding = 16,
  }: UseActiveScrollIntoViewOptions = {},
): void {
  const hasAlignedRef = useRef(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!enabled || !container) return;

    const doc = container.ownerDocument;
    let rafId: number | null = null;
    let pendingBehavior: ScrollBehavior | null = null;
    let focusedTarget: HTMLElement | null = null;
    let isPointerPressing = false;
    let lastInputWasKeyboard = false;
    let deferredWhilePressing = false;

    const flush = () => {
      rafId = null;
      if (isPointerPressing) {
        deferredWhilePressing = true;
        return;
      }
      deferredWhilePressing = false;
      const targetContainer = containerRef.current;
      if (!targetContainer) return;

      // Defer until layout dimensions exist (handles hidden tabs / opening popovers).
      if (targetContainer.clientWidth === 0 && targetContainer.clientHeight === 0) {
        return;
      }

      const activeEl = targetContainer.querySelector<HTMLElement>(activeSelector);
      const targetEl = focusedTarget ?? activeEl;
      const resolvedAlign: ScrollAlign = focusedTarget ? "nearest" : align;
      focusedTarget = null;
      if (!targetEl) return;

      const resolvedBehavior: ScrollBehavior =
        !hasAlignedRef.current && instantOnMount
          ? "auto"
          : (pendingBehavior ?? behavior);
      pendingBehavior = null;

      scrollChildIntoContainer(targetContainer, targetEl, {
        axis: resolveAxis(targetContainer, axis),
        align: resolvedAlign,
        behavior: resolvedBehavior,
        edgePadding,
      });

      hasAlignedRef.current = true;
    };

    const schedule = (requestedBehavior?: ScrollBehavior) => {
      if (requestedBehavior) {
        pendingBehavior = requestedBehavior;
      }
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(flush);
    };

    // Initial mount alignment.
    schedule(instantOnMount ? "auto" : behavior);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === "Shift" ||
        event.key === "Control" ||
        event.key === "Alt" ||
        event.key === "Meta"
      ) {
        return;
      }
      lastInputWasKeyboard = true;
    };

    const handlePointerDown = (event: PointerEvent) => {
      lastInputWasKeyboard = false;
      if (event.pointerType === "mouse" && event.button !== 0) {
        return;
      }
      isPointerPressing = true;
    };

    const handlePointerEnd = () => {
      if (!isPointerPressing) return;
      isPointerPressing = false;
      if (deferredWhilePressing) {
        deferredWhilePressing = false;
        schedule();
      }
    };

    const mutationObserver = new MutationObserver(() => {
      // Selection/DOM update supersedes any earlier non-activating focus change.
      focusedTarget = null;
      schedule();
    });
    mutationObserver.observe(container, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: [
        "data-active",
        "aria-selected",
        "aria-pressed",
        "aria-current",
        "data-highlighted",
        "data-orientation",
      ],
    });

    const resizeObserver = new ResizeObserver(() => {
      schedule();
    });
    resizeObserver.observe(container);

    const handleFocusIn = (event: FocusEvent) => {
      // Only scroll on keyboard-driven focus; pointer focus must wait for click/selection
      // so the target never shifts out from under the cursor before pointerup.
      if (!followFocus || isPointerPressing || !lastInputWasKeyboard) return;
      const rawTarget = event.target;
      if (!(rawTarget instanceof HTMLElement) || rawTarget === container) return;
      const control = rawTarget.closest<HTMLElement>(FOCUSABLE_CHILD_SELECTOR);
      if (!control || !container.contains(control)) return;
      focusedTarget = control;
      schedule(behavior);
    };

    doc.addEventListener("keydown", handleKeyDown, true);
    doc.addEventListener("pointerdown", handlePointerDown, true);
    doc.addEventListener("pointerup", handlePointerEnd, true);
    doc.addEventListener("pointercancel", handlePointerEnd, true);
    doc.addEventListener("contextmenu", handlePointerEnd, true);
    if (followFocus) {
      container.addEventListener("focusin", handleFocusIn);
    }

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      mutationObserver.disconnect();
      resizeObserver.disconnect();
      doc.removeEventListener("keydown", handleKeyDown, true);
      doc.removeEventListener("pointerdown", handlePointerDown, true);
      doc.removeEventListener("pointerup", handlePointerEnd, true);
      doc.removeEventListener("pointercancel", handlePointerEnd, true);
      doc.removeEventListener("contextmenu", handlePointerEnd, true);
      if (followFocus) {
        container.removeEventListener("focusin", handleFocusIn);
      }
    };
  }, [
    containerRef,
    enabled,
    activeSelector,
    axis,
    align,
    behavior,
    instantOnMount,
    followFocus,
    edgePadding,
  ]);
}

/**
 * Merges a required internal `RefObject` with an optional external `Ref` (e.g.
 * React 19 `ref` prop) without duplicating callback-ref boilerplate.
 */
export function useMergedRef<T>(
  localRef: RefObject<T | null>,
  forwardedRef?: Ref<T>,
): RefCallback<T> {
  return useCallback(
    (node: T | null) => {
      localRef.current = node;
      if (typeof forwardedRef === "function") {
        forwardedRef(node);
      } else if (forwardedRef && "current" in forwardedRef) {
        forwardedRef.current = node;
      }
    },
    [localRef, forwardedRef],
  );
}
