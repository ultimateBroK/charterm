import { fetchMt5FromMcp, DEFAULT_CANDIDATE_PORTS } from "./mcp-client";

export type McpEndpointStatus = {
  endpoint: string;
  port?: number;
  online: boolean;
  error?: string;
  accountLogin?: number;
  broker?: string;
  server?: string;
  lastChecked: string;
};

export function buildCandidateEndpoints(customEndpoint?: string): string[] {
  const list: string[] = [];

  // Add custom endpoint first if provided
  if (customEndpoint && customEndpoint.trim()) {
    list.push(customEndpoint.trim());
  }

  // Add standard candidate ports
  for (const port of DEFAULT_CANDIDATE_PORTS) {
    const url = `http://127.0.0.1:${port}/mcp`;
    if (!list.includes(url)) {
      list.push(url);
    }
  }

  return list;
}

export function parsePortFromEndpoint(endpoint: string): number | undefined {
  try {
    const url = new URL(endpoint);
    if (url.port) {
      return parseInt(url.port, 10);
    }
  } catch (e) {}
  return undefined;
}

/**
 * Resolves which API key to use for a candidate endpoint: a port-specific key
 * (from the multi-port `portKeys` map) wins, otherwise the default apiKey.
 */
export function resolveMcpApiKey(
  endpoint: string,
  defaultApiKey: string,
  portKeys: Record<string, string> = {}
): string {
  const port = parsePortFromEndpoint(endpoint);
  return (port !== undefined && portKeys[String(port)]) || defaultApiKey;
}

/**
 * Probes a single MT5 MCP endpoint with a short timeout to check if it is active.
 */
export async function probeMt5McpEndpoint(
  endpoint: string,
  apiKey = "",
  timeoutMs = 2500
): Promise<McpEndpointStatus> {
  const port = parsePortFromEndpoint(endpoint);
  const now = new Date().toISOString();

  try {
    const result = await fetchMt5FromMcp(endpoint, apiKey, { timeoutMs, includeHistory: false });
    if (result.success && result.account) {
      return {
        endpoint,
        port,
        online: true,
        accountLogin: result.account.login,
        broker: result.account.broker,
        server: result.account.server,
        lastChecked: now,
      };
    }
    return {
      endpoint,
      port,
      online: false,
      error: result.error || "Server did not return account info",
      lastChecked: now,
    };
  } catch (e: unknown) {
    return {
      endpoint,
      port,
      online: false,
      error: (e instanceof Error ? e.message : undefined) || "Connection failed",
      lastChecked: now,
    };
  }
}

/**
 * Scans candidate MT5 MCP endpoints concurrently and returns the active endpoint and full status list.
 */
export async function detectActiveMt5Mcp(
  customEndpoint?: string,
  apiKey = "",
  portKeys: Record<string, string> = {}
): Promise<{
  activeEndpoint: string | null;
  activeStatus: McpEndpointStatus | null;
  statuses: McpEndpointStatus[];
}> {
  const candidateUrls = buildCandidateEndpoints(customEndpoint);
  const probePromises = candidateUrls.map((url) => {
    const key = resolveMcpApiKey(url, apiKey, portKeys);
    return probeMt5McpEndpoint(url, key, 2500);
  });

  const statuses = await Promise.all(probePromises);
  const activeStatus = statuses.find((s) => s.online) || null;

  return {
    activeEndpoint: activeStatus ? activeStatus.endpoint : null,
    activeStatus,
    statuses,
  };
}
