import {
  buildProprHeaders,
  ProprApiError,
  type ProprRequestOptions,
} from "./client";
import { generateUlid } from "./order-builder";
import { resolveProprUrls } from "./runtime-config";
import { proprFetch } from "./transport";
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

  const headers: Record<string, string> = {
    ...buildProprHeaders(creds),
    ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
  };

  const res = await proprFetch(url, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    timeoutMs,
    fetchImpl: options?.fetchImpl,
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
    createOrder: (accountId: string, order: ProprCreateOrderInput) =>
      proprWriteRequest<{ data: ProprOrder[] }>(
        "POST",
        `/accounts/${encodeURIComponent(accountId)}/orders`,
        creds,
        {
          orders: [
            {
              ...order,
              accountId: order.accountId || accountId,
              intentId: order.intentId || generateUlid(),
              exchange: order.exchange ?? "hyperliquid",
              productType: order.productType ?? "perp",
            },
          ],
        },
        defaultOptions,
      ),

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

    cancelAllOrders: async (accountId: string, base?: string): Promise<ProprOrder[]> => {
      const qs = new URLSearchParams({ status: "open", limit: "100" });
      if (base?.trim()) qs.set("base", base.trim());
      const openRes = await proprWriteRequest<{ data: ProprOrder[] }>(
        "GET",
        `/accounts/${encodeURIComponent(accountId)}/orders?${qs.toString()}`,
        creds,
        undefined,
        defaultOptions,
      );
      const cancelled: ProprOrder[] = [];
      for (const order of openRes.data ?? []) {
        try {
          const result = await proprWriteRequest<ProprOrder>(
            "POST",
            `/accounts/${encodeURIComponent(accountId)}/orders/${encodeURIComponent(order.orderId)}/cancel`,
            creds,
            undefined,
            defaultOptions,
          );
          if (result) cancelled.push(result);
        } catch (err) {
          if (err instanceof ProprApiError && err.status === 400) {
            continue;
          }
          throw err;
        }
      }
      return cancelled;
    },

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

    setLeverage: async (
      accountId: string,
      asset: string,
      leverage: number,
      marginMode: ProprMarginMode = "cross",
    ): Promise<ProprMarginConfig> => {
      const current = await proprWriteRequest<ProprMarginConfig>(
        "GET",
        `/accounts/${encodeURIComponent(accountId)}/margin-config/${encodeURIComponent(asset)}`,
        creds,
        undefined,
        defaultOptions,
      );
      return proprWriteRequest<ProprMarginConfig>(
        "PUT",
        `/accounts/${encodeURIComponent(accountId)}/margin-config/${encodeURIComponent(current.configId)}`,
        creds,
        {
          exchange: "hyperliquid",
          asset,
          marginMode,
          leverage,
        },
        defaultOptions,
      );
    },
  };
}
