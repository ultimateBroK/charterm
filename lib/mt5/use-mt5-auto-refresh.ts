"use client";

import { useCallback, useEffect, useState } from "react";
import { getMigratedLocalStorageItem } from "@/lib/common/storage";

export const MT5_AUTO_REFRESH_STORAGE_KEY = "charterm:mt5-auto-refresh";
const LEGACY_MT5_AUTO_REFRESH_STORAGE_KEY = "chat-lab:mt5-auto-refresh";
export const MT5_AUTO_REFRESH_EVENT = "charterm:mt5-auto-refresh-change";

export const DEFAULT_AUTO_REFRESH_SEC = 2;

export const AUTO_REFRESH_OPTIONS = [0.5, 1, 2, 3, 5, 10, 0] as const;

function getStoredRefreshSec(): number {
  if (typeof window === "undefined") return DEFAULT_AUTO_REFRESH_SEC;
  try {
    const saved = getMigratedLocalStorageItem(
      MT5_AUTO_REFRESH_STORAGE_KEY,
      LEGACY_MT5_AUTO_REFRESH_STORAGE_KEY,
    );
    if (saved !== null) {
      const parsed = parseFloat(saved);
      if (!isNaN(parsed) && parsed >= 0) {
        return parsed;
      }
    }
  } catch {}
  return DEFAULT_AUTO_REFRESH_SEC;
}

export function useMt5AutoRefresh() {
  const [autoRefreshSec, setAutoRefreshSecState] = useState<number>(DEFAULT_AUTO_REFRESH_SEC);

  useEffect(() => {
    // Sync on mount in case changed before mount
    setAutoRefreshSecState(getStoredRefreshSec());

    const handleCustomEvent = (e: Event) => {
      const custom = e as CustomEvent<number>;
      if (typeof custom.detail === "number" && !isNaN(custom.detail)) {
        setAutoRefreshSecState(custom.detail);
      }
    };

    const handleStorageEvent = (e: StorageEvent) => {
      if (e.key === MT5_AUTO_REFRESH_STORAGE_KEY) {
        setAutoRefreshSecState(getStoredRefreshSec());
      }
    };

    window.addEventListener(MT5_AUTO_REFRESH_EVENT, handleCustomEvent);
    window.addEventListener("storage", handleStorageEvent);

    return () => {
      window.removeEventListener(MT5_AUTO_REFRESH_EVENT, handleCustomEvent);
      window.removeEventListener("storage", handleStorageEvent);
    };
  }, []);

  const setAutoRefreshSec = useCallback((sec: number) => {
    setAutoRefreshSecState(sec);
    try {
      localStorage.setItem(MT5_AUTO_REFRESH_STORAGE_KEY, String(sec));
    } catch {}
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent<number>(MT5_AUTO_REFRESH_EVENT, { detail: sec })
      );
      if (typeof fetch === "function" && window.location?.origin?.startsWith("http")) {
        fetch(`/api/mt5/account?autoRefreshSec=${encodeURIComponent(String(sec))}&refreshSource=explicit`).catch(() => {});
      }
    }
  }, []);

  const refreshIntervalMs =
    autoRefreshSec > 0 ? Math.max(500, Math.round(autoRefreshSec * 1000)) : 0;
  const isAutoRefreshEnabled = autoRefreshSec > 0;

  return {
    autoRefreshSec,
    setAutoRefreshSec,
    refreshIntervalMs,
    isAutoRefreshEnabled,
  };
}
