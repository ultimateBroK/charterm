/**
 * Unified JSON-RPC MCP Transport layer for MT5.
 * Provides:
 * - Shared session cache (endpoint -> Mcp-Session-Id)
 * - Automatic handshake and protocol initialization
 * - Session expiration recovery (400/404 re-handshake)
 * - Tool calling with error handling
 */

export const mcpSessionCache = new Map<string, string>();

export function clearMcpSessionCache(endpoint?: string): void {
  if (!endpoint) {
    mcpSessionCache.clear();
    return;
  }
  mcpSessionCache.delete(endpoint.trim());
}

export interface McpCallOptions {
  endpoint?: string;
  apiKey?: string;
  timeoutMs?: number;
  clientName?: string;
  clientVersion?: string;
}

export interface JsonRpcResponse<T = unknown> {
  jsonrpc: string;
  id: number;
  result?: {
    isError?: boolean;
    content?: Array<{ type: string; text: string }>;
  };
  error?: {
    code: number;
    message: string;
  };
}

/**
 * Perform JSON-RPC initialize handshake and extract Mcp-Session-Id.
 */
export async function performMcpHandshake(
  endpoint: string,
  headers: Record<string, string>,
  timeoutMs = 5000,
  clientName = "charterm-mt5",
  clientVersion = "1.0.0",
): Promise<string | null> {
  const signal = AbortSignal.timeout(timeoutMs);

  const initRes = await fetch(endpoint, {
    method: "POST",
    headers,
    signal,
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: clientName, version: clientVersion },
      },
    }),
  });
  if (!initRes.ok) {
    throw new Error(`MT5 MCP initialize failed HTTP ${initRes.status}`);
  }

  const sessionId =
    initRes.headers.get("Mcp-Session-Id") ||
    initRes.headers.get("mcp-session-id");

  if (sessionId) {
    mcpSessionCache.set(endpoint, sessionId);
    headers["Mcp-Session-Id"] = sessionId;
  }

  // Send initialized notification as per MCP specification
  await fetch(endpoint, {
    method: "POST",
    headers,
    signal: AbortSignal.timeout(Math.min(timeoutMs, 3000)),
    body: JSON.stringify({
      jsonrpc: "2.0",
      method: "notifications/initialized",
    }),
  }).catch(() => {});

  return sessionId;
}

function extractErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (
    typeof err === "object" &&
    err !== null &&
    "message" in err &&
    typeof err.message === "string"
  ) {
    return err.message;
  }
  return String(err);
}

/**
 * Call a single MT5 MCP tool with session reuse and automatic re-handshake on session expiration.
 */
export async function callMcpTool<T = unknown>(
  toolName: string,
  args: Record<string, unknown> = {},
  options: McpCallOptions = {},
): Promise<T> {
  const endpoint = options.endpoint?.trim() || "http://127.0.0.1:22346/mcp";
  const apiKey = options.apiKey?.trim();
  const timeoutMs = options.timeoutMs ?? 3000;
  const clientName = options.clientName ?? "charterm-mt5";

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
  };

  if (apiKey) {
    headers["Authorization"] = `Bearer ${apiKey}`;
  }

  const cachedSessionId = mcpSessionCache.get(endpoint);
  if (cachedSessionId) {
    headers["Mcp-Session-Id"] = cachedSessionId;
  }

  const executeCall = async (reqHeaders: Record<string, string>): Promise<T> => {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: reqHeaders,
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: Math.floor(Math.random() * 1_000_000),
        method: "tools/call",
        params: { name: toolName, arguments: args },
      }),
    });

    if (!res.ok) {
      throw new Error(`MCP tool ${toolName} HTTP ${res.status}: ${res.statusText}`);
    }

    const data: JsonRpcResponse = await res.json();
    if (data.error) {
      throw new Error(data.error.message || `MCP tool ${toolName} returned error`);
    }

    const textContent = data.result?.content?.[0]?.text;
    if (typeof textContent === "string") {
      try {
        return JSON.parse(textContent) as T;
      } catch {
        return textContent as unknown as T;
      }
    }

    return (data.result ?? data) as T;
  };

  try {
    if (!cachedSessionId) {
      await performMcpHandshake(endpoint, headers, timeoutMs, clientName);
    }
    return await executeCall(headers);
  } catch (err: unknown) {
    const errMessage = extractErrorMessage(err);
    const isSessionErr =
      errMessage.includes("404") ||
      errMessage.includes("400") ||
      errMessage.includes("Session") ||
      errMessage.includes("session");

    if (isSessionErr) {
      mcpSessionCache.delete(endpoint);
      delete headers["Mcp-Session-Id"];
      try {
        await performMcpHandshake(endpoint, headers, timeoutMs, clientName);
        return await executeCall(headers);
      } catch (retryErr: unknown) {
        const retryMessage = extractErrorMessage(retryErr);
        throw new Error(
          `MCP tool ${toolName} call failed after handshake retry: ${retryMessage}`
        );
      }
    }

    throw err;
  }
}
