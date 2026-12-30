import { buildProprHeaders, parseProprResponse, proprApiUrl, type ProprRequestOptions } from "./http";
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

export { buildProprHeaders, ProprApiError, type ProprRequestOptions } from "./http";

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
  const url = proprApiUrl(apiPath, creds, options?.baseUrl) + buildQueryString(options?.query);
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
