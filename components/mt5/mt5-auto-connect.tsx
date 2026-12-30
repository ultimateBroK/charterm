"use client";

import { useEffect, useRef } from "react";
import { fetchMt5Account } from "@/lib/mt5/account-client";
import {
  DEFAULT_TRACKING_ACCOUNT,
  loadLabSettings,
  sanitizeTrackingAccountPreference,
} from "@/lib/lab-settings";

/**
 * Global MT5 Auto-Connect Component.
 * Runs silently on app mount to ensure the server-side MT5 background worker
 * is initialized and auto-detected immediately, regardless of which page the user enters first
 * (e.g. Charterm /, Chat, Portfolio, etc.).
 */
export function Mt5AutoConnect() {
  const initializedRef = useRef(false);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    try {
      const tracking = sanitizeTrackingAccountPreference(
        loadLabSettings().trackingAccount ?? DEFAULT_TRACKING_ACCOUNT,
      );
      if (tracking.mode === "propr") return;
      void fetchMt5Account().catch(() => {
        // Ignore silent background connection errors on cold startup.
      });
    } catch (e) {
      // Ignore client-side storage access errors
    }
  }, []);

  return null;
}
