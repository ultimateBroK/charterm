"use client";

import * as React from "react";
import { Store, useStore } from "@tanstack/react-store";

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

export interface UseThemeReturn {
  theme: Theme;
  resolvedTheme: "light" | "dark";
  setTheme: (theme: Theme) => void;
  themes: Theme[];
}

const themeStore = new Store<ThemeStoreState>({
  theme: "dark",
  resolvedTheme: "dark",
});

let currentStorageKey = "charterm-theme";
let currentAttribute = "class";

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
        themeStore.setState((s) => ({ ...s, resolvedTheme: nextResolved }));
        applyTheme(nextResolved, attribute);
      }
    };

    mediaQuery.addEventListener("change", handleMediaChange);
    return () => mediaQuery.removeEventListener("change", handleMediaChange);
  }, [defaultTheme, storageKey, attribute, enableSystem]);

  return <>{children}</>;
}

export function useTheme(): UseThemeReturn {
  const state = useStore(themeStore);

  const setTheme = React.useCallback((nextTheme: Theme) => {
    const nextResolved = resolveTheme(nextTheme);
    themeStore.setState(() => ({
      theme: nextTheme,
      resolvedTheme: nextResolved,
    }));
    try {
      localStorage.setItem(currentStorageKey, nextTheme);
    } catch {}
    applyTheme(nextResolved, currentAttribute);
  }, []);

  return {
    theme: state.theme,
    resolvedTheme: state.resolvedTheme,
    setTheme,
    themes: ["light", "dark", "system"],
  };
}
