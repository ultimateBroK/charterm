import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { DEFAULT_MT5_MCP_CONFIG, type Mt5McpConfig } from "./mcp-client";
import type { TelegramNotificationConfig } from "./types";

function getRuntimeConfigPath(): string {
  const canonical = path.join(process.cwd(), "data", "mt5", "mt5-server-config.json");
  const legacy = path.join(process.cwd(), ".data", "mt5-server-config.json");
  if (!existsSync(canonical) && existsSync(legacy)) {
    try {
      const dir = path.dirname(canonical);
      if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
      writeFileSync(canonical, readFileSync(legacy, "utf-8"), "utf-8");
    } catch {}
  }
  return canonical;
}
const RUNTIME_CONFIG_PATH = getRuntimeConfigPath();

let cached: Mt5McpConfig | null = null;

/**
 * Loads the MCP connection settings from the gitignored runtime config file
 * (`.data/mt5-server-config.json`), falling back to the hardcoded defaults.
 *
 * This is the SINGLE source of truth for server-side MT5 MCP connection —
 * switching terminals (different port/key) is a file edit, no code change:
 *
 *   .data/mt5-server-config.json:
 *     { "mcpEndpoint": "http://127.0.0.1:22346/mcp", "apiKey": "..." }
 *
 * Server-only: uses node:fs — never import this module from client components.
 * The result is cached per process; edit the file and restart the server, or
 * update via the MCP Config Panel (localStorage) which overrides per request.
 */
export function loadRuntimeMcpConfig(): Mt5McpConfig {
  if (cached) return cached;

  try {
    if (existsSync(RUNTIME_CONFIG_PATH)) {
      const raw = JSON.parse(readFileSync(RUNTIME_CONFIG_PATH, "utf-8")) as {
        mcpEndpoint?: string;
        apiKey?: string;
        mtMarketDataKey?: string;
        portKeys?: Record<string, string>;
        telegramConfig?: TelegramNotificationConfig;
      };
      if (raw.mcpEndpoint) {
        cached = {
          endpoint: raw.mcpEndpoint,
          apiKey: raw.apiKey || process.env.MT5_MCP_API_KEY || "",
          enabled: true,
          mtMarketDataKey: raw.mtMarketDataKey || process.env.MT5_MARKET_DATA_KEY || undefined,
          portKeys: raw.portKeys || {},
          telegramConfig: raw.telegramConfig,
        };
        console.log(`[MT5 Runtime Config] loaded: ${cached.endpoint}`);
        return cached;
      }
    }
  } catch (e) {
    console.error("[MT5 Runtime Config] Failed to read config file:", e);
  }

  cached = DEFAULT_MT5_MCP_CONFIG;
  console.log(`[MT5 Runtime Config] using default: ${cached.endpoint}`);
  return cached;
}

export function clearRuntimeMcpConfigCache(): void {
  cached = null;
}

export function getActiveMt5Endpoint(): string {
  return loadRuntimeMcpConfig().endpoint;
}

export function isMt5Connected(): boolean {
  return false;
}
