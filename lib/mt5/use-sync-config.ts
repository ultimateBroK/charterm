"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Mt5McpConfig } from "./mcp-client";
import { DEFAULT_MT5_MCP_CONFIG } from "./mcp-client";
import type { TelegramNotificationConfig } from "./types";

export type ConfigSyncStatus = "idle" | "saving" | "saved" | "error";

export interface ConfigSyncState {
  status: ConfigSyncStatus;
  error: string | null;
  retry: () => void;
}

/**
 * Debounced persistence of MCP/Telegram config to server config via `/api/mt5/config`
 * (server merges partial payloads). Exposes live saving/saved/error state for UI feedback.
 */
export function useSyncMt5ConfigToData(
  mcpConfig?: Mt5McpConfig,
  tgConfig?: TelegramNotificationConfig,
  delay = 800
): ConfigSyncState {
  const [status, setStatus] = useState<ConfigSyncStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPayloadRef = useRef<string | null>(null);

  const retry = useCallback(() => {
    setRetryToken((t) => t + 1);
  }, []);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const hasRealConfig =
      Boolean(tgConfig?.botToken) ||
      Boolean(mcpConfig?.apiKey) ||
      Boolean(mcpConfig?.endpoint && mcpConfig.endpoint !== DEFAULT_MT5_MCP_CONFIG.endpoint);
    if (!hasRealConfig) return;

    const hasValidKey =
      typeof mcpConfig?.apiKey === "string" &&
      mcpConfig.apiKey.trim().length > 0 &&
      !/^\d{8,11}:[A-Za-z0-9_-]{35,}$/.test(mcpConfig.apiKey.trim());
    const safeApiKey = hasValidKey ? mcpConfig.apiKey.trim() : undefined;

    const payload = JSON.stringify({
      mcpEndpoint: mcpConfig?.endpoint,
      apiKey: safeApiKey,
      mtMarketDataKey: mcpConfig?.mtMarketDataKey,
      portKeys: mcpConfig?.portKeys,
      telegramConfig: tgConfig,
    });
    lastPayloadRef.current = payload;

    let cancelled = false;
    setStatus("saving");
    setError(null);
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }

    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/mt5/config", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
        });
        if (!res.ok) {
          const json = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(json?.error || `HTTP ${res.status}`);
        }
        if (cancelled) return;
        setStatus("saved");
        setError(null);
        resetTimerRef.current = setTimeout(() => {
          setStatus((cur) => (cur === "saved" ? "idle" : cur));
        }, 2800);
      } catch (e) {
        if (cancelled) return;
        setStatus("error");
        setError(e instanceof Error ? e.message : "Network error");
      }
    }, retryToken > 0 ? 0 : delay);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [mcpConfig, tgConfig, delay, retryToken]);

  return { status, error, retry };
}
