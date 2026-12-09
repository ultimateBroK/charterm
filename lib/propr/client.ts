import { resolveProprUrls } from "./runtime-config";
import { proprFetch } from "./transport";
import type {
  ProprBookAccountIssuance,
  ProprChallengeAttempt,
  ProprChallengeSummary,
  ProprCredentials,
  ProprDailyMetrics,
  ProprHealthServices,
  ProprLeverageLimits,
  ProprMarginConfig,
  ProprOrder,
  ProprOrderSide,
  ProprOrderStatus,
  ProprOrderType,
  ProprPosition,
  ProprPositionSide,
  ProprTrade,
  ProprUserProfile,
} from "./types";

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
}

export function buildProprHeaders(
  creds: Pick<ProprCredentials, "apiKey" | "builderCode"> | null,
): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    // Explicitly request English so Node.js undici does not auto-send `Accept-Language: *`,
    // which causes Propr API to return multi-locale `{ de, en, es, fr, it, ja, pt, zh }` maps.
    "Accept-Language": "en",
  };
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

function buildQueryString(
  params?: Record<string, string | number | boolean | undefined | null>,
): string {
  if (!params) return "";
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    sp.set(k, String(v));
  }
  const str = sp.toString();
  return str ? `?${str}` : "";
}

/**
 * Strictly read-only HTTP GET helper for Propr Live / Beta REST API.
 * Always attaches `X-API-Key` and `X-Builder-Code` when configured.
 */
export async function proprReadGet<T>(
  apiPath: string,
  creds: ProprCredentials | null,
  options?: ProprRequestOptions & {
    query?: Record<string, string | number | boolean | undefined | null>;
  },
): Promise<T> {
  const baseUrl = resolveBaseUrl(creds, options?.baseUrl);
  const normalizedPath = apiPath.startsWith("/") ? apiPath : `/${apiPath}`;
  const queryStr = buildQueryString(options?.query);
  const url = `${baseUrl}${normalizedPath}${queryStr}`;
  const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  return withProprSlot(async () => {
    const res = await proprFetch(url, {
      method: "GET",
      headers: buildProprHeaders(creds),
      timeoutMs,
      fetchImpl: options?.fetchImpl,
    });
    return parseProprResponse<T>(res);
  });
}

export interface ProprListOrdersParams {
  orderId?: string;
  tradeId?: string;
  positionId?: string;
  asset?: string;
  base?: string;
  quote?: string;
  side?: ProprOrderSide;
  positionSide?: ProprPositionSide;
  type?: ProprOrderType;
  status?: ProprOrderStatus;
  limit?: number;
  offset?: number;
}

export interface ProprListPositionsParams {
  positionId?: string;
  asset?: string;
  base?: string;
  quote?: string;
  positionSide?: ProprPositionSide;
  status?: string;
  limit?: number;
  offset?: number;
}

export interface ProprListChallengesParams {
  challengeId?: string;
  productId?: string;
  currency?: string;
  exchange?: string;
  limit?: number;
  offset?: number;
}

export interface ProprListChallengeAttemptsParams {
  attemptId?: string;
  challengeId?: string;
  status?: string;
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

/**
 * Read-only Propr API client (monitoring & analytics only — no order execution).
 */
export function createProprClient(
  creds: ProprCredentials,
  defaultOptions?: ProprRequestOptions,
) {
  const get = <T>(
    apiPath: string,
    opts?: {
      query?: Record<string, string | number | boolean | undefined | null>;
      timeoutMs?: number;
    },
  ) =>
    proprReadGet<T>(apiPath, creds, {
      ...defaultOptions,
      ...opts,
    });

  return {
    getHealth: () => get<{ status: string }>("/health"),

    getHealthServices: () => get<ProprHealthServices>("/health/services"),

    getUserMe: () => get<ProprUserProfile>("/users/me"),

    getEffectiveLeverageLimits: () =>
      get<ProprLeverageLimits>("/leverage-limits/effective"),

    listBookAccountIssuances: (params?: {
      status?: string;
      limit?: number;
      offset?: number;
    }) =>
      get<{ data: ProprBookAccountIssuance[]; total?: number; offset?: number }>(
        "/book-account-issuances",
        { query: params },
      ),

    listChallenges: (params?: ProprListChallengesParams) =>
      get<{ data: ProprChallengeSummary[]; total?: number; offset?: number }>(
        "/challenges",
        { query: params as Record<string, string | number | undefined> },
      ),

    listChallengeAttempts: (params?: ProprListChallengeAttemptsParams) =>
      get<{ data: ProprChallengeAttempt[]; total?: number; offset?: number }>(
        "/challenge-attempts",
        { query: params as Record<string, string | number | undefined> },
      ),

    getChallengeAttempt: (attemptId: string) =>
      get<ProprChallengeAttempt>(
        `/challenge-attempts/${encodeURIComponent(attemptId)}`,
      ),

    resolveActiveAccountId: async (preferredAccountId?: string): Promise<string | null> => {
      if (preferredAccountId?.trim()) return preferredAccountId.trim();
      const [issuances, attempts] = await Promise.all([
        get<{ data: ProprBookAccountIssuance[] }>("/book-account-issuances", {
          query: { status: "active" },
        }).catch(() => ({ data: [] as ProprBookAccountIssuance[] })),
        get<{ data: ProprChallengeAttempt[] }>("/challenge-attempts", {
          query: { status: "active" },
        }).catch(() => ({ data: [] as ProprChallengeAttempt[] })),
      ]);
      const fundedId = issuances.data?.[0]?.accountId || issuances.data?.[0]?.account?.accountId;
      if (fundedId) return fundedId;
      const attemptId = attempts.data?.[0]?.accountId || attempts.data?.[0]?.account?.accountId;
      return attemptId ?? null;
    },

    getDailyMetrics: (accountId: string) =>
      get<ProprDailyMetrics>(
        `/accounts/${encodeURIComponent(accountId)}/daily-metrics`,
      ),

    getPositions: (accountId: string, params?: ProprListPositionsParams) =>
      get<{ data: ProprPosition[]; total?: number; offset?: number }>(
        `/accounts/${encodeURIComponent(accountId)}/positions`,
        { query: params as Record<string, string | number | undefined> },
      ),

    getOpenPositions: async (accountId: string, base?: string): Promise<ProprPosition[]> => {
      const res = await get<{ data: ProprPosition[] }>(
        `/accounts/${encodeURIComponent(accountId)}/positions`,
        {
          query: {
            status: "open",
            limit: 100,
            ...(base ? { base } : {}),
          },
        },
      );
      return (res.data ?? []).filter((p) => Number.parseFloat(p.quantity) > 0);
    },

    getOrders: (accountId: string, params?: ProprListOrdersParams) =>
      get<{ data: ProprOrder[]; total?: number; offset?: number }>(
        `/accounts/${encodeURIComponent(accountId)}/orders`,
        { query: params as Record<string, string | number | undefined> },
      ),

    getTrades: (accountId: string, params?: ProprListTradesParams) =>
      get<{ data: ProprTrade[]; total?: number; offset?: number }>(
        `/accounts/${encodeURIComponent(accountId)}/trades`,
        { query: params as Record<string, string | number | undefined> },
      ),

    getMarginConfig: (accountId: string, asset: string) =>
      get<ProprMarginConfig>(
        `/accounts/${encodeURIComponent(accountId)}/margin-config/${encodeURIComponent(asset)}`,
      ),
  };
}
