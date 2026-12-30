import { getMigratedLocalStorageItem, safeJsonParse } from "@/lib/common/storage";
import type { Mt5AccountSummary, Mt5Position, Mt5HistoryTrade } from "./types";

export type DetectedEndpoint = {
  endpoint: string;
  port?: number;
  online?: boolean;
};

export type Mt5AccountResponse = {
  success: boolean;
  account?: Mt5AccountSummary;
  positions?: Mt5Position[];
  history?: Mt5HistoryTrade[];
  connected?: boolean;
  source?: string;
  error?: string;
  serverOffsetHours?: number;
  detectedEndpoints?: DetectedEndpoint[];
  activeEndpoint?: string;
};

type AccountEndpoint = { endpoint?: string; apiKey?: string };

function savedEndpoint(): AccountEndpoint {
  const raw = getMigratedLocalStorageItem("charterm:mt5-mcp-config", "chat-lab:mt5-mcp-config");
  return safeJsonParse<AccountEndpoint | null>(raw, null) ?? {};
}

export function mt5AccountRequest(config: AccountEndpoint) {
  const endpoint = typeof config.endpoint === "string" && config.endpoint.trim()
    ? config.endpoint.trim() : "http://127.0.0.1:22346/mcp";
  const key = typeof config.apiKey === "string" ? config.apiKey.trim() : "";
  const headers: Record<string, string> = {};
  if (key && !/^\d{8,11}:[A-Za-z0-9_-]{35,}$/.test(key)) headers["x-mcp-api-key"] = key;
  // The explicit endpoint branch bypasses server-side auto-detection.
  return { url: "/api/mt5/account?" + new URLSearchParams({ mcpEndpoint: endpoint }), headers };
}

export async function fetchMt5Account(config = savedEndpoint(), signal?: AbortSignal) {
  const { url, headers } = mt5AccountRequest(config);
  const start = performance.now();
  const response = await fetch(url, { headers, signal });
  const elapsed = Math.max(0, Math.round(performance.now() - start));
  const data: Mt5AccountResponse = await response.json();
  return { data, elapsed };
}
