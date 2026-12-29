"use client";

import { useEffect } from "react";
import type { Mt5McpConfig } from "./mcp-client";
import { DEFAULT_MT5_MCP_CONFIG } from "./mcp-client";
import type { TelegramNotificationConfig } from "./types";

/**
 * Debounced persistence of MCP/Telegram config to `.data/mt5-server-config.json` via `/api/mt5/config` (server merges partial payloads).
 * Only writes once non-default credentials or endpoints are set so a fresh mount never clobbers boot config.
 */
export function useSyncMt5ConfigToData(
  mcpConfig?: Mt5McpConfig,
  tgConfig?: TelegramNotificationConfig,
  delay = 800
) {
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

    const timer = setTimeout(async () => {
      try {
        await fetch("/api/mt5/config", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mcpEndpoint: mcpConfig?.endpoint,
            apiKey: safeApiKey,
            mtMarketDataKey: mcpConfig?.mtMarketDataKey,
            portKeys: mcpConfig?.portKeys,
            telegramConfig: tgConfig,
          }),
        });
      } catch (e) {
        // non-fatal — localStorage already holds the config
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [mcpConfig, tgConfig, delay]);
}
