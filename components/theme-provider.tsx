"use client";

import * as React from "react";
import { Store, useSelector } from "@tanstack/react-store";

export type Theme = "light" | "dark" | "system";

export interface ThemeStoreState {
  theme: Theme;
  resolvedTheme: "light" | "dark";
}

export interface ThemeProviderProps {
  children?: React.ReactNode;
  defaultTheme?: Theme;
  storageKey?: string;
  attribute?: string;
  enableSystem?: boolean;
}

export interface ThemeTransitionOrigin {
  x: number;
  y: number;
}

export interface SetThemeOptions {
  /** Explicit viewport coordinates for the radial wave origin. */
  origin?: ThemeTransitionOrigin;
  /** Pointer or keyboard click event used to infer the radial wave origin. */
  event?: {
    clientX?: number;
    clientY?: number;
    currentTarget?: EventTarget | null;
  };
  /** Disable transition animation and apply immediately. */
  immediate?: boolean;
}

export interface UseThemeReturn {
  theme: Theme;
  resolvedTheme: "light" | "dark";
  setTheme: (theme: Theme, options?: SetThemeOptions) => void;
  themes: Theme[];
}

export interface ThemeTransitionGeometry {
  x: number;
  y: number;
  endRadius: number;
}

const WAVE_BASE_SIZE_PX = 256;
const WAVE_SOLID_CORE_RATIO = 0.82;

const THEME_SURFACE_COLORS: Record<"light" | "dark", { solid: string; edge: string }> = {
  dark: {
    solid: "#000000",
    edge: "rgba(0, 0, 0, 0.88)",
  },
  light: {
    solid: "#f8fafc",
    edge: "rgba(248, 250, 252, 0.88)",
  },
};

const themeStore = new Store<ThemeStoreState>({
  theme: "dark",
  resolvedTheme: "dark",
});

let currentStorageKey = "charterm-theme";
let currentAttribute = "class";
let activeWaveCancel: (() => void) | null = null;

function getSystemTheme(): "light" | "dark" {
  if (typeof window === "undefined") return "dark";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function resolveTheme(theme: Theme, enableSystem = true): "light" | "dark" {
  if (theme === "system") {
    return enableSystem ? getSystemTheme() : "dark";
  }
  return theme;
}

function applyTheme(resolved: "light" | "dark", attribute = currentAttribute) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (attribute === "class") {
    root.classList.remove("light", "dark");
    root.classList.add(resolved);
  } else {
    root.setAttribute(attribute, resolved);
  }
}

/**
 * Pure helper to compute radial wave origin & radius covering the farthest viewport corner.
 */
export function computeThemeTransitionGeometry(
  origin: ThemeTransitionOrigin | null | undefined,
  viewportWidth: number,
  viewportHeight: number,
): ThemeTransitionGeometry {
  const safeW = Math.max(1, viewportWidth);
  const safeH = Math.max(1, viewportHeight);
  const x =
    origin && Number.isFinite(origin.x)
      ? Math.min(safeW, Math.max(0, origin.x))
      : safeW - 36;
  const y =
    origin && Number.isFinite(origin.y)
      ? Math.min(safeH, Math.max(0, origin.y))
      : 24;
  const endRadius = Math.hypot(Math.max(x, safeW - x), Math.max(y, safeH - y));
  return { x, y, endRadius };
}

/**
 * Computes the GPU scale factor for a small fixed-size disc so its solid inner core
 * completely covers `endRadius` without allocating a multi-megabyte full-screen texture.
 */
export function computeWaveScale(
  endRadius: number,
  baseSize = WAVE_BASE_SIZE_PX,
  solidCoreRatio = WAVE_SOLID_CORE_RATIO,
): number {
  const effectiveRadius = Math.max(1, (baseSize / 2) * solidCoreRatio);
  return Math.max(1, endRadius / effectiveRadius);
}

/**
 * Extracts viewport coordinates from explicit origin, pointer click, or keyboard-focused trigger element.
 */
export function resolveTransitionOrigin(
  options?: SetThemeOptions,
): ThemeTransitionOrigin | null {
  if (options?.origin) return options.origin;

  const ev = options?.event;
  if (!ev) return null;

  if (
    typeof ev.clientX === "number" &&
    typeof ev.clientY === "number" &&
    (ev.clientX !== 0 || ev.clientY !== 0)
  ) {
    return { x: ev.clientX, y: ev.clientY };
  }

  const target = ev.currentTarget;
  if (target && typeof (target as Element).getBoundingClientRect === "function") {
    const rect = (target as Element).getBoundingClientRect();
    if (rect.width > 0 || rect.height > 0) {
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
    }
  }

  return null;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function transitionTheme(
  nextTheme: Theme,
  nextResolved: "light" | "dark",
  options?: SetThemeOptions,
) {
  const prevResolved = themeStore.state.resolvedTheme;
  const commit = () => {
    themeStore.setState(() => ({
      theme: nextTheme,
      resolvedTheme: nextResolved,
    }));
    try {
      localStorage.setItem(currentStorageKey, nextTheme);
    } catch {}
    applyTheme(nextResolved, currentAttribute);
  };

  if (
    typeof document === "undefined" ||
    typeof window === "undefined" ||
    !document.body ||
    document.visibilityState === "hidden" ||
    options?.immediate ||
    prevResolved === nextResolved ||
    prefersReducedMotion()
  ) {
    activeWaveCancel?.();
    activeWaveCancel = null;
    commit();
    return;
  }

  // Cancel any in-flight wave cleanly on rapid clicks
  activeWaveCancel?.();
  activeWaveCancel = null;

  const origin = resolveTransitionOrigin(options);
  const { x, y, endRadius } = computeThemeTransitionGeometry(
    origin,
    window.innerWidth,
    window.innerHeight,
  );
  const targetScale = computeWaveScale(endRadius);
  const palette = THEME_SURFACE_COLORS[nextResolved];

  // Small 256x256 GPU-backed disc scaled with transform: scale3d() — ~256KB VRAM, locked 60-120fps,
  // zero View Transition WebGL readback and zero clip-path CPU rasterization.
  const wave = document.createElement("div");
  wave.setAttribute("aria-hidden", "true");
  wave.dataset.chartermThemeWave = nextResolved;
  const half = WAVE_BASE_SIZE_PX / 2;
  wave.style.cssText = [
    "position:fixed",
    `left:${x - half}px`,
    `top:${y - half}px`,
    `width:${WAVE_BASE_SIZE_PX}px`,
    `height:${WAVE_BASE_SIZE_PX}px`,
    "border-radius:9999px",
    "pointer-events:none",
    "z-index:99999",
    "contain:strict",
    "will-change:transform,opacity",
    "transform-origin:center center",
    `background:${palette.solid}`,
    "transform:translate3d(0,0,0) scale3d(0.06,0.06,1)",
    "opacity:0.94",
  ].join(";");

  document.body.appendChild(wave);

  if (typeof wave.animate !== "function") {
    wave.remove();
    commit();
    return;
  }

  let cancelled = false;
  let committed = false;
  let rafId: number | null = null;
  let safetyTimerId: number | null = null;
  let revealAnim: Animation | null = null;

  const commitOnce = () => {
    if (committed) return;
    committed = true;
    commit();
  };

  const cleanup = () => {
    if (safetyTimerId !== null && typeof window.clearTimeout === "function") {
      window.clearTimeout(safetyTimerId);
      safetyTimerId = null;
    }
    if (rafId !== null && typeof window.cancelAnimationFrame === "function") {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    wave.remove();
    if (activeWaveCancel === cancelAll) {
      activeWaveCancel = null;
    }
  };

  const expandAnim = wave.animate(
    [
      { transform: "translate3d(0, 0, 0) scale3d(0.06, 0.06, 1)", opacity: 0.94 },
      { transform: `translate3d(0, 0, 0) scale3d(${targetScale}, ${targetScale}, 1)`, opacity: 1 },
    ],
    {
      duration: 210,
      easing: "cubic-bezier(0.32, 0, 0.15, 1)",
      fill: "forwards",
    },
  );

  const cancelAll = () => {
    cancelled = true;
    try {
      expandAnim.cancel();
    } catch {}
    try {
      revealAnim?.cancel();
    } catch {}
    cleanup();
  };

  activeWaveCancel = cancelAll;

  // Fallback in case WAAPI completion or rAF is throttled so the veil never gets stuck.
  if (typeof window.setTimeout === "function") {
    safetyTimerId = window.setTimeout(() => {
      safetyTimerId = null;
      if (cancelled) return;
      commitOnce();
      cleanup();
    }, 650);
  }

  expandAnim.oncancel = () => {
    if (cancelled) return;
    commitOnce();
    cleanup();
  };

  expandAnim.onfinish = () => {
    if (cancelled) return;

    // Swap theme cleanly while viewport is veiled by target surface color
    commitOnce();

    const startReveal = () => {
      if (cancelled) return;
      revealAnim = wave.animate(
        [
          { opacity: 1 },
          { opacity: 0 },
        ],
        {
          duration: 210,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          fill: "forwards",
        },
      );
      revealAnim.onfinish = cleanup;
      revealAnim.oncancel = cleanup;
    };

    // Allow 1 compositor frame for DOM + WebGL2 AuroraChart to paint new theme behind the veil
    if (typeof window.requestAnimationFrame === "function") {
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        startReveal();
      });
    } else {
      startReveal();
    }
  };
}

export function ThemeProvider({
  children,
  defaultTheme = "dark",
  storageKey = "charterm-theme",
  attribute = "class",
  enableSystem = false,
}: ThemeProviderProps) {
  currentStorageKey = storageKey;
  currentAttribute = attribute;

  React.useEffect(() => {
    let initialTheme: Theme = defaultTheme;
    try {
      let stored = localStorage.getItem(storageKey);
      if (stored === null && storageKey === "charterm-theme") {
        stored = localStorage.getItem("chat-lab-theme");
        if (stored) localStorage.setItem(storageKey, stored);
      }
      if (stored === "light" || stored === "dark" || stored === "system") {
        initialTheme = stored;
      }
    } catch {}

    const resolved = resolveTheme(initialTheme, enableSystem);
    themeStore.setState(() => ({
      theme: initialTheme,
      resolvedTheme: resolved,
    }));
    applyTheme(resolved, attribute);

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleMediaChange = () => {
      if (enableSystem && themeStore.state.theme === "system") {
        const nextResolved = getSystemTheme();
        transitionTheme("system", nextResolved);
      }
    };

    mediaQuery.addEventListener("change", handleMediaChange);
    return () => mediaQuery.removeEventListener("change", handleMediaChange);
  }, [defaultTheme, storageKey, attribute, enableSystem]);

  return <>{children}</>;
}

export function useTheme(): UseThemeReturn {
  const state = useSelector(themeStore);

  const setTheme = React.useCallback((nextTheme: Theme, options?: SetThemeOptions) => {
    const nextResolved = resolveTheme(nextTheme);
    transitionTheme(nextTheme, nextResolved, options);
  }, []);

  return {
    theme: state.theme,
    resolvedTheme: state.resolvedTheme,
    setTheme,
    themes: ["light", "dark", "system"],
  };
}
