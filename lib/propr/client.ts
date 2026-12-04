import { resolveProprUrls } from "./runtime-config";
import type {
  ProprBookAccountIssuance,
  ProprChallengeAttempt,
  ProprCreateOrderInput,
  ProprCredentials,
  ProprDailyMetrics,
  ProprHealthServices,
  ProprLeverageLimits,
  ProprMarginConfig,
  ProprMarginMode,
  ProprOrder,
  ProprOrderSide,
  ProprOrderStatus,
  ProprOrderType,
  ProprPosition,
  ProprPositionSide,
  ProprTrade,
  ProprUserProfile,
} from "./types";
import { generateUlid } from "./ulid";

const DEFAULT_TIMEOUT_MS = 8_000;
const MAX_CONCURRENT_REQUESTS = 6;

let activeRequests = 0;
const requestQueue: Array<() => void> = [];

async function withProprSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (activeRequests >= MAX_CONCURRENT_REQUESTS) {
    await new Promise<void>((resolve) => {
      requestQueue.push(resolve);
    });
  }
  activeRequests++;
  try {
    return await fn();
  } finally {
    activeRequests--;
    const next = requestQueue.shift();
    if (next) next();
  }
}

export class ProprApiError extends Error {
  readonly status: number;
  readonly code: string | number | null;
  readonly rawBody: unknown;

  constructor(
    status: number,
    message: string,
    code: string | number | null = null,
    rawBody: unknown = null,
  ) {
    super(message);
    this.name = "ProprApiError";
    this.status = status;
    this.code = code;
    this.rawBody = rawBody;
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }

  get isRateLimited(): boolean {
    return this.status === 429;
  }

  get isKycRequired(): boolean {
    const msg = this.message.toLowerCase();
    return this.status === 403 && msg.includes("kyc");
  }

  get isOrderAlreadyClosed(): boolean {
    return this.status === 400 && Number(this.code) === 13053;
  }
}

export function buildProprHeaders(
  creds: Pick<ProprCredentials, "apiKey" | "builderCode"> | null,
  hasJsonBody = false,
): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (hasJsonBody) {
    headers["Content-Type"] = "application/json";
  }
  if (creds?.apiKey) {
    headers["X-API-Key"] = creds.apiKey;
  }
  if (creds?.builderCode) {
    headers["X-Builder-Code"] = creds.builderCode;
  }
  return headers;
}

export interface ProprRequestOptions {
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  baseUrl?: string;
}

async function parseProprResponse<T>(res: Response): Promise<T> {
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

function buildQueryString(params?: Record<string, string | number | boolean | undefined | null>): string {
  if (!params) return "";
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    sp.set(k, String(v));
  }
  const str = sp.toString();
  return str ? `?${str}` : "";
}

export async function proprRequest<T>(
  method: "GET" | "POST" | "PUT" | "DELETE",
  apiPath: string,
  creds: ProprCredentials | null,
  options?: ProprRequestOptions & {
    query?: Record<string, string | number | boolean | undefined | null>;
    body?: unknown;
  },
): Promise<T> {
  const baseUrl = resolveBaseUrl(creds, options?.baseUrl);
  const normalizedPath = apiPath.startsWith("/") ? apiPath : `/${apiPath}`;
  const queryStr = buildQueryString(options?.query);
  const url = `${baseUrl}${normalizedPath}${queryStr}`;
  const hasBody = options?.body !== undefined;
  const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const fetchFn = options?.fetchImpl ?? fetch;

  return withProprSlot(async () => {
    const res = await fetchFn(url, {
      method,
      headers: buildProprHeaders(creds, hasBody),
      body: hasBody ? JSON.stringify(options?.body) : undefined,
      signal: AbortSignal.timeout(timeoutMs),
    });
    return parseProprResponse<T>(res);
  });
}

export interface ProprListOrdersParams {
  orderId?: string;
  positionId?: string;
  base?: string;
  quote?: string;
  side?: ProprOrderSide;
  positionSide?: ProprPositionSide;
  type?: ProprOrderType;
  status?: ProprOrderStatus;
  limit?: number;
  offset?: number;
}

export interface ProprListTradesParams {
  tradeId?: string;
  positionId?: string;
  orderId?: string;
  base?: string;
  quote?: string;
  side?: ProprOrderSide;
  limit?: number;
  offset?: number;
}

export function createProprClient(
  creds: ProprCredentials,
  defaultOptions?: ProprRequestOptions,
) {
  const req = <T>(
    method: "GET" | "POST" | "PUT" | "DELETE",
    apiPath: string,
    opts?: {
      query?: Record<string, string | number | boolean | undefined | null>;
      body?: unknown;
      timeoutMs?: number;
    },
  ) =>
    proprRequest<T>(method, apiPath, creds, {
      ...defaultOptions,
      ...opts,
    });

  return {
    getHealth: () => req<{ status: string }>("GET", "/health"),

    getHealthServices: () => req<ProprHealthServices>("GET", "/health/services"),

    getUserMe: () => req<ProprUserProfile>("GET", "/users/me"),

    getEffectiveLeverageLimits: () =>
      req<ProprLeverageLimits>("GET", "/leverage-limits/effective"),

    listBookAccountIssuances: (params?: {
      status?: string;
      limit?: number;
      offset?: number;
    }) =>
      req<{ data: ProprBookAccountIssuance[]; total?: number; offset?: number }>(
        "GET",
        "/book-account-issuances",
        { query: params },
      ),

    listChallengeAttempts: (params?: {
      status?: string;
      limit?: number;
      offset?: number;
    }) =>
      req<{ data: ProprChallengeAttempt[]; total?: number; offset?: number }>(
        "GET",
        "/challenge-attempts",
        { query: params },
      ),

    getDailyMetrics: (accountId: string) =>
      req<ProprDailyMetrics>(
        "GET",
        `/accounts/${encodeURIComponent(accountId)}/daily-metrics`,
      ),

    getPositions: (accountId: string, params?: { status?: string; limit?: number; offset?: number }) =>
      req<{ data: ProprPosition[]; total?: number; offset?: number }>(
        "GET",
        `/accounts/${encodeURIComponent(accountId)}/positions`,
        { query: params },
      ),

    getOrders: (accountId: string, params?: ProprListOrdersParams) =>
      req<{ data: ProprOrder[]; total?: number; offset?: number }>(
        "GET",
        `/accounts/${encodeURIComponent(accountId)}/orders`,
        { query: params as Record<string, string | number | undefined> },
      ),

    getTrades: (accountId: string, params?: ProprListTradesParams) =>
      req<{ data: ProprTrade[]; total?: number; offset?: number }>(
        "GET",
        `/accounts/${encodeURIComponent(accountId)}/trades`,
        { query: params as Record<string, string | number | undefined> },
      ),

    createOrders: (accountId: string, orders: ProprCreateOrderInput[]) => {
      const normalized = orders.map((order) => {
        const defaultTif = order.type === "market" ? "IOC" : "GTC";
        const payload: Record<string, unknown> = {
          accountId,
          intentId: order.intentId || generateUlid(),
          exchange: order.exchange ?? "hyperliquid",
          productType: order.productType ?? "perp",
          type: order.type,
          side: order.side,
          positionSide: order.positionSide,
          timeInForce: order.timeInForce ?? defaultTif,
          asset: order.asset,
          base: order.base,
          quote: order.quote ?? "USDC",
          quantity: String(order.quantity),
          reduceOnly: Boolean(order.reduceOnly),
          closePosition: Boolean(order.closePosition),
        };
        if (order.orderGroupId) payload.orderGroupId = order.orderGroupId;
        if (order.price !== undefined && order.price !== "") payload.price = String(order.price);
        if (order.triggerPrice !== undefined && order.triggerPrice !== "") {
          payload.triggerPrice = String(order.triggerPrice);
        }
        return payload;
      });

      return req<{ data: ProprOrder[] }>(
        "POST",
        `/accounts/${encodeURIComponent(accountId)}/orders`,
        { body: { orders: normalized } },
      );
    },

    /**
     * Cancels an open order.
     * Per Propr API docs, success returns HTTP 201 (sometimes 200) — both are handled by `res.ok`.
     */
    cancelOrder: (accountId: string, orderId: string) =>
      req<ProprOrder>(
        "POST",
        `/accounts/${encodeURIComponent(accountId)}/orders/${encodeURIComponent(orderId)}/cancel`,
      ),

    getMarginConfig: (accountId: string, asset: string) =>
      req<ProprMarginConfig>(
        "GET",
        `/accounts/${encodeURIComponent(accountId)}/margin-config/${encodeURIComponent(asset)}`,
      ),

    updateMarginConfig: (
      accountId: string,
      configId: string,
      payload: {
        exchange?: "hyperliquid";
        asset: string;
        marginMode: ProprMarginMode;
        leverage: number;
      },
    ) =>
      req<ProprMarginConfig>(
        "PUT",
        `/accounts/${encodeURIComponent(accountId)}/margin-config/${encodeURIComponent(configId)}`,
        {
          body: {
            exchange: payload.exchange ?? "hyperliquid",
            asset: payload.asset,
            marginMode: payload.marginMode,
            leverage: payload.leverage,
          },
        },
      ),
  };
}
