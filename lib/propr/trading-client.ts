import {
  buildProprHeaders,
  ProprApiError,
  type ProprRequestOptions,
} from "./client";
import { resolveProprUrls } from "./runtime-config";
import type {
  ProprCreateOrderInput,
  ProprCredentials,
  ProprMarginConfig,
  ProprMarginMode,
  ProprOrder,
} from "./types";

const DEFAULT_WRITE_TIMEOUT_MS = 10_000;

function resolveBaseUrl(
  creds: Pick<ProprCredentials, "env" | "baseUrl"> | null,
  overrideBaseUrl?: string,
): string {
  if (overrideBaseUrl) return overrideBaseUrl.replace(/\/+$/, "");
  if (creds) {
    return resolveProprUrls(creds.env, { baseUrl: creds.baseUrl }).baseUrl;
  }
  return resolveProprUrls("live").baseUrl;
}

async function parseWriteResponse<T>(res: Response): Promise<T> {
  const text = await res.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }

  if (!res.ok) {
    const obj =
      parsed && typeof parsed === "object"
        ? (parsed as Record<string, unknown>)
        : null;
    const code =
      typeof obj?.code === "number" || typeof obj?.code === "string"
        ? obj.code
        : null;
    const message =
      typeof obj?.message === "string" && obj.message
        ? obj.message
        : typeof obj?.error === "string" && obj.error
          ? obj.error
          : typeof parsed === "string" && parsed
            ? parsed.slice(0, 240)
            : res.statusText || `Propr API HTTP ${res.status}`;
    throw new ProprApiError(res.status, message, code, parsed);
  }

  return parsed as T;
}

async function proprWriteRequest<T>(
  method: "GET" | "POST" | "PUT",
  apiPath: string,
  creds: ProprCredentials,
  body?: unknown,
  options?: ProprRequestOptions,
): Promise<T> {
  const baseUrl = resolveBaseUrl(creds, options?.baseUrl);
  const normalizedPath = apiPath.startsWith("/") ? apiPath : `/${apiPath}`;
  const url = `${baseUrl}${normalizedPath}`;
  const timeoutMs = options?.timeoutMs ?? DEFAULT_WRITE_TIMEOUT_MS;
  const fetchFn = options?.fetchImpl ?? fetch;

  const headers: Record<string, string> = {
    ...buildProprHeaders(creds),
    ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
  };

  const res = await fetchFn(url, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(timeoutMs),
  });
  return parseWriteResponse<T>(res);
}

/**
 * Execution-capable Propr client separated from the strictly read-only `createProprClient`
 * so analytics/polling paths never accidentally gain mutation capabilities.
 */
export function createProprTradingClient(
  creds: ProprCredentials,
  defaultOptions?: ProprRequestOptions,
) {
  return {
    createOrders: (
      accountId: string,
      payload: {
        orderGroupId?: string;
        orders: ProprCreateOrderInput[];
      },
    ) =>
      proprWriteRequest<{ data: ProprOrder[] }>(
        "POST",
        `/accounts/${encodeURIComponent(accountId)}/orders`,
        creds,
        payload,
        defaultOptions,
      ),

    cancelOrder: (accountId: string, orderId: string) =>
      proprWriteRequest<ProprOrder>(
        "POST",
        `/accounts/${encodeURIComponent(accountId)}/orders/${encodeURIComponent(orderId)}/cancel`,
        creds,
        undefined,
        defaultOptions,
      ),

    getMarginConfig: (accountId: string, asset: string) =>
      proprWriteRequest<ProprMarginConfig>(
        "GET",
        `/accounts/${encodeURIComponent(accountId)}/margin-config/${encodeURIComponent(asset)}`,
        creds,
        undefined,
        defaultOptions,
      ),

    updateMarginConfig: (
      accountId: string,
      configId: string,
      body: {
        exchange?: "hyperliquid";
        asset: string;
        marginMode: ProprMarginMode;
        leverage: number;
      },
    ) =>
      proprWriteRequest<ProprMarginConfig>(
        "PUT",
        `/accounts/${encodeURIComponent(accountId)}/margin-config/${encodeURIComponent(configId)}`,
        creds,
        {
          exchange: body.exchange ?? "hyperliquid",
          asset: body.asset,
          marginMode: body.marginMode,
          leverage: body.leverage,
        },
        defaultOptions,
      ),
  };
}
