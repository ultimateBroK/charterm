/**
 * Single proxy route configuration consumed by Rsbuild `server.proxy`.
 */
export interface DevProxyEntry {
  target: string;
  changeOrigin: boolean;
  ws: boolean;
}

/**
 * Build an opt-in Rsbuild `server.proxy` map forwarding `/api` and `/healthz`
 * to a running `charterm_server` origin when `CHARTERM_API_PROXY` is set.
 */
export function buildDevProxyConfig(
  rawTarget?: string,
): Record<string, DevProxyEntry> | undefined {
  const trimmed = rawTarget?.trim();
  if (!trimmed) return undefined;
  if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
    throw new Error(
      `CHARTERM_API_PROXY must start with http:// or https:// (got "${trimmed}")`,
    );
  }
  const normalized = trimmed.replace(/\/+$/, "");
  return {
    "/api": {
      target: normalized,
      changeOrigin: true,
      ws: true,
    },
    "/healthz": {
      target: normalized,
      changeOrigin: true,
      ws: false,
    },
  };
}
