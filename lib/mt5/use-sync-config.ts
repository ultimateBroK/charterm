"use client";

import { useEffect } from "react";
import type { Mt5McpConfig } from "./mcp-client";
import { DEFAULT_MT5_MCP_CONFIG } from "./mcp-client";
import type { TelegramNotificationConfig } from "./types";

/**
 * useSyncMt5ConfigToData — debounced persistence of the in-app MCP/Telegram
 * config into `.data/mt5-server-config.json` (the 24/7 monitor's boot seed).
 *
 * Wire this into ANY config panel so what the user configures via the UI also
 * survives a server restart. It POSTs to `/api/mt5/config`, which merges with the
 * existing file — so sending only the MCP part or only the Telegram part is fine
 * (the other part is preserved server-side).
 *
 * Edge cases handled:
 * - Guard: only writes once the user configured something real (botToken /
 *   apiKey / non-default endpoint), so a fresh mount never clobbers the file
 *   with DEFAULT values.
 * - Debounced so rapid field edits coalesce into one write.
 * - Non-fatal: on failure localStorage still holds the config; the write retries
 *   on the next change.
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
