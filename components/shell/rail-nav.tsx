"use client";

import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
} from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { motion, useReducedMotion } from "motion/react";
import { ChevronUpIcon, PinIcon, PinOffIcon } from "lucide-react";
import { HUB_SUBTABS, SHELL_HUBS, isSubtabActive, resolveDemoAwareHref } from "@/lib/shell/nav";
import { preloadHubRoute } from "@/lib/shell/preload-hub";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { NavigationMenu } from "@/components/panelui/navigation-menu";
import {
  FROSTED_DOCK_SURFACE,
  FROSTED_GLASS_FILL,
} from "@/components/panelui/frosted-surface";
import { NavAnchor } from "./nav-anchor";

export const NAV_DOCK_PINNED_KEY = "charterm:nav-dock-pinned";
export const NAV_DOCK_PINNED_EVENT = "charterm:nav-dock-pinned-changed";

const DOCK_TRANSITION_EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
const DOCK_TRANSITION_DURATION_MS = 300;
const DOCK_PIN_GHOST_FADE_MS = 180;
const DOCK_UNPIN_GHOST_FADE_MS = 170;
const DOCK_HANDLE_REVEAL_MS = 220;
const DOCK_HANDLE_REVEAL_DELAY_MS = 55;
const PIN_TRANSLATE_FALLBACK_PX = 40;

type PinPhase = "idle" | "pinning" | "unpinning";

type PinAction = {
  kind: "pin" | "unpin";
  fromRect: DOMRect | null;
};

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

type RailNavProps = {
  onOpenSettings?: () => void;
  embedded?: boolean;
  className?: string;
};

/**
 * Auto-hide floating bottom-center workspace dock for desktop viewports (`md+`).
 * Rests as a minimal edge pill (fixed or embedded inside StatusBar) and glides open smoothly
 * on hover/focus/click, with upward subtab popups for multi-view hubs and an optional Pin toggle.
 */
export const RailNav = memo(function RailNav({ embedded = false, className }: RailNavProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const navigate = useNavigate();
  const { pathname: rawPathname = "/", searchStr = "" } = useLocation();
  const searchParams = useMemo(() => new URLSearchParams(searchStr), [searchStr]);
  const isDemo =
    rawPathname === "/demo" ||
    ((rawPathname === "/portfolio" || rawPathname.startsWith("/portfolio/")) &&
      searchParams.get("mode") === "demo");
  const pathname = rawPathname === "/demo" ? "/" : rawPathname;
  const currentTab = searchParams.get("tab");

  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [openSubmenu, setOpenSubmenu] = useState<string | null>(null);
  const [pinPhase, setPinPhase] = useState<PinPhase>("idle");
  const prefersReducedMotion = useReducedMotion();
  const dockZoneRef = useRef<HTMLDivElement>(null);
  const handleButtonRef = useRef<HTMLButtonElement>(null);
  const pinGlideLayerRef = useRef<HTMLDivElement>(null);
  const pinGhostRef = useRef<HTMLDivElement>(null);
  const pinFlipAnimRef = useRef<Animation | null>(null);
  const pinGhostAnimRef = useRef<Animation | null>(null);
  const handleRevealAnimRef = useRef<Animation | null>(null);
  const pinSettleTimerRef = useRef<number | null>(null);
  const pinActionRef = useRef<PinAction | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const submenuCloseTimerRef = useRef<number | null>(null);
  const pinnedRef = useRef(false);
  pinnedRef.current = pinned;
  const openSubmenuRef = useRef<string | null>(null);
  openSubmenuRef.current = openSubmenu;
  const isRevealedRef = useRef(false);
  const suppressOpenUntilRef = useRef(0);
  const lastRouteKeyRef = useRef(`${pathname}${searchStr}`);
  const isUnpinning = pinPhase === "unpinning";
  const isPinning = pinPhase === "pinning";

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(NAV_DOCK_PINNED_KEY);
      if (stored === "1" || stored === "true") {
        setPinned(true);
        window.dispatchEvent(
          new CustomEvent(NAV_DOCK_PINNED_EVENT, { detail: true }),
        );
      }
    } catch {
      /* ignore storage access errors */
    }
  }, []);

  const clearCloseTimer = useCallback(() => {
    if (typeof window === "undefined") return;
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (submenuCloseTimerRef.current !== null) {
      window.clearTimeout(submenuCloseTimerRef.current);
      submenuCloseTimerRef.current = null;
    }
  }, []);

  const clearPinTransition = useCallback(() => {
    if (typeof window !== "undefined" && pinSettleTimerRef.current !== null) {
      window.clearTimeout(pinSettleTimerRef.current);
      pinSettleTimerRef.current = null;
    }
    pinFlipAnimRef.current?.cancel();
    pinFlipAnimRef.current = null;
    pinGhostAnimRef.current?.cancel();
    pinGhostAnimRef.current = null;
    handleRevealAnimRef.current?.cancel();
    handleRevealAnimRef.current = null;
    if (pinGlideLayerRef.current) {
      pinGlideLayerRef.current.style.willChange = "";
    }
    if (pinGhostRef.current) {
      pinGhostRef.current.style.willChange = "";
    }
    if (handleButtonRef.current) {
      handleButtonRef.current.style.willChange = "";
    }
  }, []);

  useEffect(() => {
    if (pinPhase === "idle" || typeof window === "undefined") return;
    const timer = window.setTimeout(() => {
      pinSettleTimerRef.current = null;
      setPinPhase("idle");
    }, DOCK_TRANSITION_DURATION_MS + 20);
    pinSettleTimerRef.current = timer;
    return () => {
      window.clearTimeout(timer);
      if (pinSettleTimerRef.current === timer) {
        pinSettleTimerRef.current = null;
      }
    };
  }, [pinPhase]);

  useEffect(() => {
    return () => {
      clearCloseTimer();
      clearPinTransition();
    };
  }, [clearCloseTimer, clearPinTransition]);

  const isRevealed =
    pinned || hovered || focusWithin || manualOpen || openSubmenu !== null;
  isRevealedRef.current = isRevealed;

  const activeHubMeta = useMemo(() => {
    const matched =
      SHELL_HUBS.find((hub) =>
        hub.href === "/" ? pathname === "/" : pathname.startsWith(hub.href),
      ) ?? SHELL_HUBS[0];
    const subtabs = HUB_SUBTABS[matched.href] ?? [];
    const activeSub =
      subtabs.length > 1
        ? subtabs.find((tab) => isSubtabActive(pathname, currentTab, tab))
        : undefined;
    const hubLabel = isVi ? matched.labelVi : matched.labelEn;
    const subLabel = activeSub
      ? isVi
        ? (activeSub.shortLabelVi ?? activeSub.labelVi)
        : (activeSub.shortLabelEn ?? activeSub.labelEn)
      : null;
    return {
      hub: matched,
      hubLabel,
      subLabel,
    };
  }, [currentTab, isVi, pathname]);

  const handlePointerEnter = useCallback(() => {
    if (Date.now() < suppressOpenUntilRef.current) return;
    clearCloseTimer();
    setHovered(true);
  }, [clearCloseTimer]);

  const handlePointerLeave = useCallback(() => {
    clearCloseTimer();
    if (typeof window === "undefined") {
      setHovered(false);
      if (!pinnedRef.current) setOpenSubmenu(null);
      return;
    }
    if (openSubmenuRef.current !== null && !pinnedRef.current) {
      submenuCloseTimerRef.current = window.setTimeout(() => {
        submenuCloseTimerRef.current = null;
        setOpenSubmenu(null);
      }, 110);
      closeTimerRef.current = window.setTimeout(() => {
        closeTimerRef.current = null;
        setHovered(false);
      }, 300);
      return;
    }
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setHovered(false);
      if (!pinnedRef.current) setOpenSubmenu(null);
    }, 180);
  }, [clearCloseTimer]);

  const handleFocusCapture = useCallback(() => {
    if (Date.now() < suppressOpenUntilRef.current) return;
    clearCloseTimer();
    setFocusWithin(true);
  }, [clearCloseTimer]);

  const handleBlurCapture = useCallback((event: FocusEvent<HTMLDivElement>) => {
    const nextTarget = event.relatedTarget as Node | null;
    if (nextTarget && dockZoneRef.current?.contains(nextTarget)) return;
    setFocusWithin(false);
  }, []);

  const blurDockFocus = useCallback(() => {
    if (
      typeof document !== "undefined" &&
      document.activeElement instanceof HTMLElement &&
      dockZoneRef.current?.contains(document.activeElement)
    ) {
      document.activeElement.blur();
    }
  }, []);

  const collapseDock = useCallback(
    (suppressMs = 0) => {
      clearCloseTimer();
      if (suppressMs > 0) {
        suppressOpenUntilRef.current = Date.now() + suppressMs;
      }
      isRevealedRef.current = false;
      setOpenSubmenu(null);
      setHovered(false);
      setManualOpen(false);
      setFocusWithin(false);
      blurDockFocus();
    },
    [blurDockFocus, clearCloseTimer],
  );

  const dismissAfterNavigation = useCallback(() => {
    suppressOpenUntilRef.current = Date.now() + 400;
    if (pinnedRef.current) {
      setOpenSubmenu(null);
      blurDockFocus();
      return;
    }
    collapseDock(400);
  }, [blurDockFocus, collapseDock]);

  useEffect(() => {
    const routeKey = `${pathname}${searchStr}`;
    if (lastRouteKeyRef.current === routeKey) return;
    lastRouteKeyRef.current = routeKey;
    dismissAfterNavigation();
  }, [dismissAfterNavigation, pathname, searchStr]);

  useEffect(() => {
    if (!isRevealed) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !pinned) {
        collapseDock();
      }
    };
    const onPointerDownOutside = (event: PointerEvent) => {
      if (pinned) return;
      const target = event.target as Node | null;
      if (target && dockZoneRef.current?.contains(target)) return;
      collapseDock();
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDownOutside, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDownOutside, true);
    };
  }, [collapseDock, isRevealed, pinned]);

  const togglePinned = useCallback(() => {
    const next = !pinnedRef.current;
    clearCloseTimer();
    clearPinTransition();
    const fromRect = pinGlideLayerRef.current?.getBoundingClientRect() ?? null;
    const shouldAnimate = !prefersReducedMotion && embedded && typeof window !== "undefined";
    pinActionRef.current = shouldAnimate
      ? { kind: next ? "pin" : "unpin", fromRect }
      : null;
    setOpenSubmenu(null);
    setPinned(next);
    try {
      window.localStorage.setItem(NAV_DOCK_PINNED_KEY, next ? "1" : "0");
    } catch {
      /* ignore */
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent(NAV_DOCK_PINNED_EVENT, { detail: next }),
      );
    }
    if (!next) {
      // Collapse back into the compact 5-dot Workspace Compass handle and briefly
      // suppress pointer hover so the cursor on the unpin button does not immediately re-open it.
      suppressOpenUntilRef.current = Date.now() + 420;
      setManualOpen(false);
      setHovered(false);
      setFocusWithin(false);
      blurDockFocus();
      setPinPhase(shouldAnimate ? "unpinning" : "idle");
    } else {
      suppressOpenUntilRef.current = 0;
      setManualOpen(false);
      setPinPhase(shouldAnimate ? "pinning" : "idle");
    }
  }, [blurDockFocus, clearCloseTimer, clearPinTransition, embedded, prefersReducedMotion]);

  const ActiveIcon = activeHubMeta.hub.icon;
  const isInlinePinned = embedded && pinned;
  const isDockedVisual = isInlinePinned;

  useIsomorphicLayoutEffect(() => {
    const pending = pinActionRef.current;
    if (!pending) return;
    pinActionRef.current = null;

    if (prefersReducedMotion || !embedded) {
      clearPinTransition();
      return;
    }

    const layerEl = pinGlideLayerRef.current;
    const ghostEl = pinGhostRef.current;
    const handleEl = handleButtonRef.current;

    if (pending.kind === "pin") {
      if (layerEl && typeof layerEl.animate === "function") {
        const toRect = layerEl.getBoundingClientRect();
        const rawDy = pending.fromRect
          ? pending.fromRect.top +
            pending.fromRect.height / 2 -
            (toRect.top + toRect.height / 2)
          : -PIN_TRANSLATE_FALLBACK_PX;
        const dy = Math.abs(rawDy) > 1 ? rawDy : -PIN_TRANSLATE_FALLBACK_PX;

        layerEl.style.willChange = "transform, opacity";
        pinFlipAnimRef.current = layerEl.animate(
          [
            {
              opacity: 0,
              transform: `translate3d(0px, ${dy.toFixed(2)}px, 0) scale(0.92)`,
            },
            {
              opacity: 0.78,
              offset: 0.3,
            },
            {
              opacity: 1,
              offset: 0.6,
            },
            {
              opacity: 1,
              transform: "translate3d(0px, 0px, 0) scale(1)",
            },
          ],
          {
            duration: DOCK_TRANSITION_DURATION_MS,
            easing: DOCK_TRANSITION_EASE,
          },
        );
        pinFlipAnimRef.current.onfinish = () => {
          pinFlipAnimRef.current = null;
          layerEl.style.willChange = "";
        };
        pinFlipAnimRef.current.oncancel = () => {
          layerEl.style.willChange = "";
        };

        if (ghostEl && typeof ghostEl.animate === "function") {
          const ghostEndY = Math.min(Math.max(-dy * 0.65, 16), 34);
          ghostEl.style.willChange = "transform, opacity";
          pinGhostAnimRef.current = ghostEl.animate(
            [
              {
                opacity: 1,
                transform: "translate3d(0px, 0px, 0) scale(1)",
              },
              {
                opacity: 0,
                transform: `translate3d(0px, ${ghostEndY.toFixed(2)}px, 0) scale(0.88)`,
              },
            ],
            {
              duration: DOCK_PIN_GHOST_FADE_MS,
              easing: DOCK_TRANSITION_EASE,
              fill: "forwards",
            },
          );
          pinGhostAnimRef.current.onfinish = () => {
            pinGhostAnimRef.current = null;
            ghostEl.style.willChange = "";
          };
          pinGhostAnimRef.current.oncancel = () => {
            ghostEl.style.willChange = "";
          };
        }
      }
      return;
    }

    // Unpin: smoothly condense the outgoing inline pill into the centered 5-dot handle
    // inside StatusBar with zero floating dock flash and zero vertical counter-motion.
    if (ghostEl && typeof ghostEl.animate === "function") {
      ghostEl.style.willChange = "transform, opacity";
      pinGhostAnimRef.current = ghostEl.animate(
        [
          {
            opacity: 1,
            transform: "translate3d(0px, 0px, 0) scale(1)",
          },
          {
            opacity: 0,
            transform: "translate3d(0px, 0px, 0) scale(0.76)",
          },
        ],
        {
          duration: DOCK_UNPIN_GHOST_FADE_MS,
          easing: DOCK_TRANSITION_EASE,
          fill: "forwards",
        },
      );
      pinGhostAnimRef.current.onfinish = () => {
        pinGhostAnimRef.current = null;
        ghostEl.style.willChange = "";
      };
      pinGhostAnimRef.current.oncancel = () => {
        ghostEl.style.willChange = "";
      };
    }

    if (handleEl && typeof handleEl.animate === "function") {
      handleEl.style.willChange = "transform, opacity";
      handleRevealAnimRef.current = handleEl.animate(
        [
          {
            opacity: 0,
            transform: "translate3d(0px, 0px, 0) scale(0.82)",
          },
          {
            opacity: 0.96,
            transform: "translate3d(0px, 0px, 0) scale(1)",
          },
        ],
        {
          duration: DOCK_HANDLE_REVEAL_MS,
          delay: DOCK_HANDLE_REVEAL_DELAY_MS,
          easing: DOCK_TRANSITION_EASE,
          fill: "backwards",
        },
      );
      handleRevealAnimRef.current.onfinish = () => {
        handleRevealAnimRef.current = null;
        handleEl.style.willChange = "";
      };
      handleRevealAnimRef.current.oncancel = () => {
        handleEl.style.willChange = "";
      };
    }
  }, [clearPinTransition, embedded, pinPhase, pinned, prefersReducedMotion]);

  return (
    <div
      ref={dockZoneRef}
      data-shell-chrome="floating-nav-dock"
      data-revealed={isRevealed ? "true" : "false"}
      data-pinned={pinned ? "true" : "false"}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onFocusCapture={handleFocusCapture}
      onBlurCapture={handleBlurCapture}
      className={cn(
        embedded
          ? "relative hidden md:inline-flex h-full items-center justify-center pointer-events-auto z-40"
          : "pointer-events-none fixed bottom-[30px] inset-x-0 z-40 hidden md:flex flex-col items-center justify-end",
        className,
      )}
    >
      {/* Minimal 5-Dot Workspace Compass Handle (hidden when dock is pinned inline in StatusBar) */}
      {!isInlinePinned && (
        <motion.button
          ref={handleButtonRef}
          type="button"
          initial={false}
          data-slot="floating-nav-handle"
          aria-label={isVi ? "Mở thanh điều hướng phân hệ" : "Reveal workspace navigation dock"}
          aria-expanded={isRevealed}
          tabIndex={isRevealed ? -1 : 0}
          onClick={() => {
            suppressOpenUntilRef.current = 0;
            clearCloseTimer();
            clearPinTransition();
            setPinPhase("idle");
            setManualOpen(true);
          }}
          animate={
            isRevealed
              ? {
                  opacity: 0,
                  y: embedded ? 4 : 8,
                  scale: 0.92,
                }
              : {
                  opacity: 0.96,
                  y: 0,
                  scale: 1,
                }
          }
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : isUnpinning
                ? { duration: 0 }
                : { type: "spring", stiffness: 480, damping: 32, mass: 0.7 }
          }
          className={cn(
            "group relative inline-flex items-center gap-2 rounded-full text-micro font-medium text-muted-foreground cursor-pointer select-none",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            "transition-[border-color,background-color,color] duration-150",
            embedded
              ? "h-5 px-2.5 border border-border-subtle/70 bg-foreground/[0.035] shadow-none hover:border-border-strong/80 hover:bg-foreground/[0.06] hover:text-foreground"
              : cn("mb-1 h-5.5 px-2.5", FROSTED_DOCK_SURFACE, "hover:ring-primary/60 hover:text-foreground"),
            isRevealed ? "pointer-events-none" : "pointer-events-auto",
          )}
        >
          <ActiveIcon className="size-3 text-primary shrink-0" aria-hidden="true" />
          <span className="inline-flex items-center gap-1" aria-hidden="true">
            {SHELL_HUBS.map((hub) => {
              const isCurrent = hub.key === activeHubMeta.hub.key;
              return (
                <span
                  key={hub.key}
                  data-slot="workspace-compass-dot"
                  data-active={isCurrent ? "true" : "false"}
                  className={cn(
                    "rounded-full transition-[width,background-color] duration-200",
                    embedded
                      ? isCurrent
                        ? "w-3 h-1 bg-primary"
                        : "size-1 bg-muted-foreground/35 group-hover:bg-muted-foreground/65"
                      : isCurrent
                        ? "w-3.5 h-1.5 bg-primary"
                        : "size-1.5 bg-muted-foreground/35 group-hover:bg-muted-foreground/60",
                  )}
                />
              );
            })}
          </span>
          <ChevronUpIcon
            className={cn(
              "transition-transform duration-200 group-hover:text-primary group-hover:-translate-y-0.5",
              embedded ? "size-2.5 text-muted-foreground/55" : "size-3 text-muted-foreground/70",
            )}
            aria-hidden="true"
          />
          <span className="sr-only">
            {activeHubMeta.subLabel
              ? `${activeHubMeta.hubLabel}, ${activeHubMeta.subLabel}`
              : activeHubMeta.hubLabel}
          </span>
        </motion.button>
      )}

      {/* Outgoing crossfade ghost during pin/unpin glide (zero scale-ballooning) */}
      {embedded && pinPhase !== "idle" && (
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none z-30 flex justify-center",
            isPinning
              ? "absolute bottom-[calc(100%+8px)] left-1/2 -translate-x-1/2"
              : "absolute inset-0 flex items-center justify-center origin-center",
          )}
        >
          <div
            ref={pinGhostRef}
            className={cn(
              "flex items-center select-none whitespace-nowrap",
              isPinning
                ? cn(
                    "h-[3.25rem] gap-1 rounded-2xl p-1.5",
                    FROSTED_DOCK_SURFACE,
                    "bg-card/72 dark:bg-[rgb(4_4_4/0.80)] backdrop-blur-lg backdrop-saturate-150 ring-1 ring-foreground/[0.14] dark:ring-white/[0.14] ring-inset shadow-[inset_0_1px_0_rgb(255_255_255/0.85),0_8px_24px_-6px_rgb(15_23_42/0.14),0_2px_6px_-1px_rgb(15_23_42/0.07)] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_14px_36px_-10px_rgb(0_0_0/0.86)]",
                  )
                : "h-[1.875rem] gap-0.5 rounded-full p-[2px] bg-muted/75 dark:bg-white/[0.045] ring-1 ring-border-strong/65 dark:ring-white/[0.11] ring-inset shadow-[inset_0_1px_2px_oklch(0.2_0.02_240/0.05)] dark:shadow-[inset_0_1px_0_oklch(1_0_0/0.04)]",
            )}
          >
            <div className="flex items-center gap-0.5">
              {SHELL_HUBS.map((hub) => {
                const Icon = hub.icon;
                const label = isVi ? hub.labelVi : hub.labelEn;
                const isHubMatch =
                  hub.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(hub.href);
                return (
                  <span
                    key={hub.key}
                    className={cn(
                      "inline-flex items-center justify-center",
                      isPinning
                        ? cn(
                            "h-[2.5rem] min-w-[44px] rounded-xl px-3 [&_svg]:size-[18px]",
                            isHubMatch
                              ? "bg-primary/14 text-primary ring-1 ring-primary/35"
                              : "text-muted-foreground",
                          )
                        : cn(
                            "h-[1.625rem] rounded-full px-2.5 gap-1.5 text-caption leading-none tracking-[-0.01em] [&_svg]:size-3.5",
                            isHubMatch
                              ? "bg-card dark:bg-white/[0.11] text-foreground font-semibold ring-1 ring-border/80 dark:ring-white/[0.14] [&_svg]:text-primary"
                              : "px-2 lg:px-2.5 text-muted-foreground",
                          ),
                    )}
                  >
                    <Icon aria-hidden="true" />
                    {isUnpinning && (
                      <span className={cn(!isHubMatch && "hidden lg:inline")}>
                        {label}
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
            <span
              className={cn(
                "ml-0.5 border-l flex items-center pl-1",
                isPinning ? "border-border-subtle" : "border-border/70",
              )}
            >
              <span
                className={cn(
                  "inline-flex items-center justify-center text-muted-foreground",
                  isPinning
                    ? "size-8 rounded-xl"
                    : "size-[26px] rounded-full opacity-80",
                )}
              >
                {isPinning ? (
                  <PinOffIcon className="size-3.5 opacity-75" aria-hidden="true" />
                ) : (
                  <PinIcon className="size-3" aria-hidden="true" />
                )}
              </span>
            </span>
          </div>
        </div>
      )}

      {/* Auto-Hide Floating Dock Bar or Inline Bottom-Bar Pinned Dock */}
      <motion.div
        initial={false}
        inert={!isRevealed}
        data-pin-transition={isUnpinning ? "unpinning" : isPinning ? "pinning" : isInlinePinned ? "pinned" : "floating"}
        animate={
          isRevealed
            ? {
                opacity: 1,
                y: 0,
                scale: 1,
              }
            : {
                opacity: 0,
                y: embedded ? 6 : 8,
                scale: 1,
              }
        }
        transition={
          prefersReducedMotion || pinPhase !== "idle"
            ? { duration: 0 }
            : isRevealed
              ? {
                  opacity: { duration: 0 },
                  y: { type: "spring", visualDuration: 0.2, bounce: 0.06 },
                }
              : {
                  opacity: { duration: 0.14, ease: "easeOut" },
                  y: { type: "spring", visualDuration: 0.2, bounce: 0 },
                }
        }
          className={cn(
            isInlinePinned
              ? "relative z-40 flex items-center justify-center"
              : "absolute z-40 flex justify-center origin-bottom",
            !isInlinePinned &&
              (embedded
                ? "bottom-[calc(100%+8px)] left-1/2 -translate-x-1/2 before:content-[''] before:absolute before:-bottom-3 before:inset-x-0 before:h-3"
                : "bottom-1.5"),
            isRevealed ? "pointer-events-auto" : "pointer-events-none",
          )}
        >
          <div ref={pinGlideLayerRef}>
            <NavigationMenu
            variant="dock"
            side="top"
            openOn="hover"
            delay={95}
            closeDelay={200}
            value={openSubmenu}
            onValueChange={(next) => {
              const nextValue = typeof next === "string" && next.length > 0 ? next : null;
              if (nextValue !== null) {
                if (Date.now() < suppressOpenUntilRef.current) {
                  setOpenSubmenu(null);
                  return;
                }
                if (!isRevealedRef.current && !pinnedRef.current) {
                  setOpenSubmenu(null);
                  return;
                }
              }
              setOpenSubmenu(nextValue);
            }}
            aria-label={isVi ? "Chính" : "Primary"}
            className="isolation-auto"
            barClassName={cn(
              "transition-[box-shadow,ring-color] duration-150 ease-out motion-reduce:transition-none",
              isDockedVisual
                ? "h-[1.875rem] gap-0.5 rounded-full p-[2px] bg-muted/75 dark:bg-white/[0.045] ring-1 ring-border-strong/65 dark:ring-white/[0.11] ring-inset shadow-[inset_0_1px_2px_oklch(0.2_0.02_240/0.05)] dark:shadow-[inset_0_1px_0_oklch(1_0_0/0.04)]"
                : cn(
                    "h-[3.25rem] gap-1 rounded-2xl p-1.5",
                    FROSTED_DOCK_SURFACE,
                    "bg-card/72 dark:bg-[rgb(4_4_4/0.80)] backdrop-blur-lg backdrop-saturate-150 ring-1 ring-foreground/[0.14] dark:ring-white/[0.14] ring-inset shadow-[inset_0_1px_0_rgb(255_255_255/0.85),0_8px_24px_-6px_rgb(15_23_42/0.14),0_2px_6px_-1px_rgb(15_23_42/0.07)] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_14px_36px_-10px_rgb(0_0_0/0.86)]",
                  ),
              "group-has-[[data-slot=navigation-menu-positioner]:not([hidden])]/navigation-menu:transition-none! group-has-[[data-slot=navigation-menu-positioner]:not([hidden])]/navigation-menu:bg-transparent! dark:group-has-[[data-slot=navigation-menu-positioner]:not([hidden])]/navigation-menu:bg-transparent! group-has-[[data-slot=navigation-menu-positioner]:not([hidden])]/navigation-menu:shadow-none! group-has-[[data-slot=navigation-menu-positioner]:not([hidden])]/navigation-menu:ring-0! group-has-[[data-slot=navigation-menu-positioner]:not([hidden])]/navigation-menu:backdrop-blur-none! group-has-[[data-slot=navigation-menu-positioner]:not([hidden])]/navigation-menu:backdrop-saturate-100!",
            )}
            positionerClassName="drop-shadow-none"
            popupClassName={cn(
              isDockedVisual
                ? cn(
                    "rounded-t-[18px] rounded-b-[15px] [clip-path:inset(0_round_18px_18px_15px_15px)] ring-1 ring-border-strong/85 dark:ring-white/[0.13] ring-inset",
                    FROSTED_GLASS_FILL,
                    "bg-card/72 dark:bg-[rgb(4_4_4/0.84)] backdrop-blur-lg backdrop-saturate-150 shadow-[inset_0_1px_0_oklch(1_0_0/0.75),0_12px_32px_-10px_rgb(0_0_0/0.18)] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_16px_40px_-10px_rgb(0_0_0/0.88)]",
                  )
                : cn(
                    "rounded-2xl ring-1 ring-foreground/[0.14] dark:ring-white/[0.14] ring-inset",
                    FROSTED_GLASS_FILL,
                    "bg-card/74 dark:bg-[rgb(4_4_4/0.82)] backdrop-blur-lg backdrop-saturate-150 shadow-[inset_0_1px_0_rgb(255_255_255/0.85),0_12px_30px_-8px_rgb(15_23_42/0.18),0_3px_8px_-2px_rgb(15_23_42/0.08)] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_18px_44px_-10px_rgb(0_0_0/0.88)]",
                  ),
              isRevealed ? "opacity-100" : "opacity-0",
            )}
          >
            <NavigationMenu.List
              className={cn(
                "m-0 p-0 gap-0.5",
                isDockedVisual
                  ? "[&_[data-slot=navigation-menu-highlight]]:rounded-full [&_[data-slot=navigation-menu-highlight]]:bg-foreground/[0.06] [&_[data-slot=navigation-menu-highlight]]:top-0 [&_[data-slot=navigation-menu-highlight]]:h-full"
                  : "[&_[data-slot=navigation-menu-highlight]]:rounded-xl dark:[&_[data-slot=navigation-menu-highlight]]:bg-white/[0.08] dark:[&_[data-slot=navigation-menu-highlight]]:ring-1 dark:[&_[data-slot=navigation-menu-highlight]]:ring-white/[0.09]",
              )}
            >
              {SHELL_HUBS.map((hub, idx) => {
                const Icon = hub.icon;
                const label = isVi ? hub.labelVi : hub.labelEn;
                const shortcutHint = `⌘${idx + 1}`;
                const hubHref = resolveDemoAwareHref(hub.href, isDemo);
                const isHubMatch =
                  hub.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(hub.href);
                const subtabs = HUB_SUBTABS[hub.href] ?? [];
                const hasSub = subtabs.length > 1;

                const dockButtonClass = isDockedVisual
                  ? cn(
                      "h-[1.625rem] min-w-0 rounded-full px-2.5 gap-1.5 [&_svg]:size-3.5",
                      "bg-transparent text-muted-foreground hover:text-foreground ring-1 ring-transparent transition-[color,background-color,box-shadow,border-color] duration-150",
                      "data-active:bg-card data-active:text-foreground data-active:font-semibold data-active:ring-border/80 data-active:shadow-[0_1px_2px_oklch(0.2_0.02_240/0.07),inset_0_1px_0_oklch(1_0_0/0.85)]",
                      "dark:data-active:bg-white/[0.11] dark:data-active:text-foreground dark:data-active:ring-white/[0.14] dark:data-active:shadow-[0_1px_3px_oklch(0_0_0/0.4),inset_0_1px_0_oklch(1_0_0/0.12)]",
                      "data-active:[&_svg]:text-primary data-active:after:hidden",
                      "[&_[data-slot=navigation-menu-label]]:static [&_[data-slot=navigation-menu-label]]:left-auto [&_[data-slot=navigation-menu-label]]:bottom-auto [&_[data-slot=navigation-menu-label]]:translate-x-0 [&_[data-slot=navigation-menu-label]]:translate-y-0 [&_[data-slot=navigation-menu-label]]:opacity-100! group-data-open/navigation-menu:[&_[data-slot=navigation-menu-label]]:opacity-100! [&_[data-slot=navigation-menu-label]]:bg-transparent [&_[data-slot=navigation-menu-label]]:text-inherit [&_[data-slot=navigation-menu-label]]:shadow-none [&_[data-slot=navigation-menu-label]]:p-0 [&_[data-slot=navigation-menu-label]]:text-caption [&_[data-slot=navigation-menu-label]]:leading-none [&_[data-slot=navigation-menu-label]]:tracking-[-0.01em]",
                      !isHubMatch &&
                        "px-2 lg:px-2.5 [&_[data-slot=navigation-menu-label]]:hidden lg:[&_[data-slot=navigation-menu-label]]:inline",
                    )
                  : cn(
                      "h-[40px] min-w-[44px] rounded-xl px-3 [&_svg]:size-[18px]",
                      "bg-transparent text-muted-foreground hover:text-foreground ring-1 ring-transparent transition-[color,background-color,box-shadow,border-color] duration-150",
                      "data-active:bg-primary/14 data-active:text-primary data-active:ring-primary/35 data-active:shadow-[inset_0_1px_0_oklch(1_0_0/0.14)] data-active:after:hidden",
                      "dark:[&_[data-slot=navigation-menu-label]]:bg-[rgb(6_6_6/0.88)] dark:[&_[data-slot=navigation-menu-label]]:text-foreground dark:[&_[data-slot=navigation-menu-label]]:backdrop-blur-lg dark:[&_[data-slot=navigation-menu-label]]:backdrop-saturate-150 dark:[&_[data-slot=navigation-menu-label]]:ring-1 dark:[&_[data-slot=navigation-menu-label]]:ring-white/[0.12] dark:[&_[data-slot=navigation-menu-label]]:shadow-[inset_0_1px_0_rgb(255_255_255/0.12),0_8px_24px_-6px_rgb(0_0_0/0.82)]",
                      pinPhase !== "idle" &&
                        "[&_[data-slot=navigation-menu-label]]:transition-none! [&_[data-slot=navigation-menu-label]]:opacity-0! [&_[data-slot=navigation-menu-label]]:invisible!",
                    );

                const itemText = isDockedVisual ? label : `${label} (${shortcutHint})`;

              if (hasSub) {
                return (
                  <NavigationMenu.Item key={hub.key} value={hub.key}>
                    <NavigationMenu.Trigger
                      icon={<Icon aria-hidden="true" />}
                      data-active={isHubMatch ? "" : undefined}
                      aria-current={isHubMatch ? "page" : undefined}
                      title={isDockedVisual ? `${label} (${shortcutHint})` : undefined}
                      onPointerEnter={() => preloadHubRoute(hub.href)}
                      onFocus={() => preloadHubRoute(hub.href)}
                      onClick={(event) => {
                        event.preventBaseUIHandler?.();
                        if (isDemo && hub.href === "/portfolio") {
                          navigate({ to: "/portfolio", search: { mode: "demo" } });
                        } else {
                          navigate({ to: hub.href });
                        }
                        dismissAfterNavigation();
                      }}
                      className={dockButtonClass}
                    >
                      {itemText}
                    </NavigationMenu.Trigger>

                    <NavigationMenu.Content className="min-w-[220px] p-1.5 gap-0.5">
                      <div className="flex items-center justify-between gap-2 px-2.5 pt-1 pb-1.5 mb-0.5 border-b border-border/50 dark:border-white/[0.08] text-micro font-semibold text-muted-foreground dark:text-foreground/65">
                        <span>{label}</span>
                        <span className="font-mono text-micro text-muted-foreground/75 dark:text-foreground/50">
                          {shortcutHint}
                        </span>
                      </div>
                      <NavigationMenu.Group>
                        {subtabs.map((tab) => {
                          const tabHref = resolveDemoAwareHref(tab.href, isDemo);
                          return (
                            <NavigationMenu.Link
                              key={tab.id}
                              href={tabHref}
                              active={
                                isHubMatch && isSubtabActive(pathname, currentTab, tab)
                              }
                              render={<NavAnchor to={tabHref} />}
                              onClick={() => {
                                dismissAfterNavigation();
                              }}
                              className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-foreground/80 hover:text-foreground hover:bg-foreground/[0.07] dark:hover:bg-white/[0.09] data-active:bg-primary/16 data-active:text-primary"
                            >
                              {isVi ? tab.labelVi : tab.labelEn}
                            </NavigationMenu.Link>
                          );
                        })}
                      </NavigationMenu.Group>
                    </NavigationMenu.Content>
                  </NavigationMenu.Item>
                );
              }

              return (
                <NavigationMenu.Item key={hub.key}>
                  <NavigationMenu.Link
                    href={hubHref}
                    active={isHubMatch}
                    render={<NavAnchor to={hubHref} />}
                    title={isDockedVisual ? `${label} (${shortcutHint})` : undefined}
                    onClick={() => {
                      dismissAfterNavigation();
                    }}
                    icon={<Icon aria-hidden="true" />}
                    className={dockButtonClass}
                  >
                    {itemText}
                  </NavigationMenu.Link>
                </NavigationMenu.Item>
              );
            })}
          </NavigationMenu.List>

          <NavigationMenu.Actions
            className={cn(
              "ml-0.5 border-l",
              isDockedVisual ? "pl-1 border-border/70" : "pl-1 border-border-subtle",
            )}
          >
            <button
              type="button"
              onClick={togglePinned}
              aria-pressed={pinned}
              aria-label={
                pinned
                  ? isVi
                    ? "Tự động ẩn thanh điều hướng"
                    : "Enable auto-hide navigation dock"
                  : isVi
                    ? "Ghim thanh điều hướng"
                    : "Pin navigation dock"
              }
              title={
                pinned
                  ? isVi
                    ? "Bỏ ghim (Tự động ẩn)"
                    : "Unpin dock (Auto-hide)"
                  : isVi
                    ? "Ghim cố định"
                    : "Pin dock open"
              }
              className={cn(
                "group/pin inline-flex items-center justify-center cursor-pointer outline-none select-none",
                "transition-[color,background-color] duration-150 focus-visible:ring-2 focus-visible:ring-ring",
                isDockedVisual
                  ? "size-[26px] rounded-full text-muted-foreground/80 hover:bg-foreground/[0.07] hover:text-foreground"
                  : cn(
                      "size-8 rounded-xl",
                      pinned
                        ? "bg-primary/15 text-primary hover:bg-primary/20"
                        : "text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground",
                    ),
              )}
            >
              <motion.span
                initial={false}
                animate={{
                  rotate: pinned ? 0 : -15,
                  scale: pinned ? 1 : 0.94,
                }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { type: "spring", visualDuration: 0.2, bounce: 0.16 }
                }
                className="inline-flex"
              >
                {pinned ? (
                  isDockedVisual ? (
                    <>
                      <PinIcon className="size-3 group-hover/pin:hidden" aria-hidden="true" />
                      <PinOffIcon className="size-3 hidden group-hover/pin:block" aria-hidden="true" />
                    </>
                  ) : (
                    <PinIcon className="size-3.5" aria-hidden="true" />
                  )
                ) : (
                  <PinOffIcon
                    className={cn(isDockedVisual ? "size-3 opacity-80" : "size-3.5 opacity-75")}
                    aria-hidden="true"
                  />
                )}
              </motion.span>
            </button>
          </NavigationMenu.Actions>
        </NavigationMenu>
          </div>
      </motion.div>
    </div>
  );
});

export { RailNav as FloatingNavDock };

export function MobileBottomNav({ className }: RailNavProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const { pathname: rawPathname = "/", searchStr = "" } = useLocation();
  const isDemo =
    rawPathname === "/demo" ||
    ((rawPathname === "/portfolio" || rawPathname.startsWith("/portfolio/")) &&
      new URLSearchParams(searchStr).get("mode") === "demo");
  const pathname = rawPathname === "/demo" ? "/" : rawPathname;

  return (
    <NavigationMenu
      variant="dock"
      side="top"
      aria-label={isVi ? "Di động" : "Mobile"}
      data-shell-chrome="mobile-nav"
      className={cn(
        "md:hidden w-full shrink-0 bg-transparent px-2 pt-0.5 pb-[calc(0.25rem+env(safe-area-inset-bottom,0px))] select-none z-20",
        className,
      )}
      barClassName={cn("h-12 w-full justify-between gap-0 rounded-[18px] p-[2px]", FROSTED_DOCK_SURFACE)}
    >
      <NavigationMenu.List className="m-0 p-0 flex-1 min-w-0 justify-around gap-0.5 overflow-visible [&_[data-slot=navigation-menu-highlight]]:rounded-[15px]">
        {SHELL_HUBS.map((hub) => {
          const Icon = hub.icon;
          const isActive =
            hub.href === "/"
              ? pathname === "/"
              : pathname.startsWith(hub.href);
          const mobileLabel = isVi
            ? (hub.mobileLabelVi ?? hub.labelVi)
            : (hub.mobileLabelEn ?? hub.labelEn);
          const fullLabel = isVi ? hub.labelVi : hub.labelEn;

          return (
            <NavigationMenu.Item key={hub.key} className="flex-1 min-w-0">
              <NavigationMenu.Link
                active={isActive}
                aria-label={fullLabel}
                render={<NavAnchor to={resolveDemoAwareHref(hub.href, isDemo)} />}
                icon={<Icon className="size-4 relative z-10 shrink-0" aria-hidden="true" />}
                className={cn(
                  "relative flex-col w-full min-w-0 h-11 gap-[2px] rounded-[15px] px-0.5 text-muted-foreground ring-1 ring-transparent touch-manipulation transition-[color,background-color,box-shadow,border-color] duration-150 [&_svg]:size-[15px]!",
                  "hover:text-foreground hover:bg-foreground/[0.05] data-active:bg-primary/12 data-active:text-primary data-active:ring-primary/25 data-active:shadow-[inset_0_1px_0_oklch(1_0_0/0.12)] data-active:font-semibold data-active:after:hidden",
                  "[&_[data-slot=navigation-menu-label]]:static [&_[data-slot=navigation-menu-label]]:left-auto [&_[data-slot=navigation-menu-label]]:bottom-auto [&_[data-slot=navigation-menu-label]]:translate-x-0 [&_[data-slot=navigation-menu-label]]:translate-y-0 [&_[data-slot=navigation-menu-label]]:opacity-100 [&_[data-slot=navigation-menu-label]]:bg-transparent [&_[data-slot=navigation-menu-label]]:text-inherit [&_[data-slot=navigation-menu-label]]:shadow-none [&_[data-slot=navigation-menu-label]]:p-0 [&_[data-slot=navigation-menu-label]]:max-w-full [&_[data-slot=navigation-menu-label]]:text-micro [&_[data-slot=navigation-menu-label]]:tracking-[-0.015em] [&_[data-slot=navigation-menu-label]]:leading-[1.1] [&_[data-slot=navigation-menu-label]]:whitespace-nowrap",
                )}
              >
                {mobileLabel}
              </NavigationMenu.Link>
            </NavigationMenu.Item>
          );
        })}
      </NavigationMenu.List>
    </NavigationMenu>
  );
}
