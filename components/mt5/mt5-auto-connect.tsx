"use client";

import { useEffect, useRef } from "react";
import { getMigratedLocalStorageItem } from "@/lib/common/storage";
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
      let mcpEndpoint = "http://127.0.0.1:22346/mcp";
      let apiKey = "";

      const savedMcp = getMigratedLocalStorageItem(
        "charterm:mt5-mcp-config",
        "chat-lab:mt5-mcp-config",
      );
      if (savedMcp) {
        const parsed = JSON.parse(savedMcp);
        if (parsed.endpoint) mcpEndpoint = parsed.endpoint;
        if (
          parsed.apiKey &&
          typeof parsed.apiKey === "string" &&
          !/^\d{8,11}:[A-Za-z0-9_-]{35,}$/.test(parsed.apiKey.trim())
        ) {
          apiKey = parsed.apiKey;
        }
      }

      const savedRefresh = getMigratedLocalStorageItem(
        "charterm:mt5-auto-refresh",
        "chat-lab:mt5-auto-refresh",
      );
      const savedTg = getMigratedLocalStorageItem(
        "charterm:telegram-config",
        "chat-lab:telegram-config",
      );

      const url = new URL("/api/mt5/account", window.location.href);
      url.searchParams.set("mcpEndpoint", mcpEndpoint);
      if (savedRefresh !== null) {
        url.searchParams.set("autoRefreshSec", savedRefresh);
      }

      const headers: Record<string, string> = {};
      if (apiKey) {
        headers["x-mcp-api-key"] = apiKey;
      }
      if (savedTg) {
        headers["x-telegram-config"] = savedTg;
      }

      // Silent trigger to initialize background worker & auto-detection on server
      fetch(url.toString(), { headers }).catch(() => {
        // Ignore silent background connection errors on cold startup
      });
    } catch (e) {
      // Ignore client-side storage access errors
    }
  }, []);

  return null;
}
