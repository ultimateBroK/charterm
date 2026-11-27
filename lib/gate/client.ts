import crypto from "node:crypto";
import type { GateCredentials, GateModuleStatus } from "./types";

export const GATE_API_HOST = "https://api.gateio.ws";
export const GATE_API_PREFIX = "/api/v4";
export const EMPTY_BODY_SHA512 =
  "cf83e1357eefb8bdf1542850d66d8007d620e4050b5715dc83f4a921d36ce9ce47d0d13c5d85f2b0ff8318d2877eec2f63b931bd47417a81a538327af927da3e";

const DEFAULT_TIMEOUT_MS = 8000;
const MAX_CONCURRENT_REQUESTS = 4;

let activeRequests = 0;
const requestQueue: Array<() => void> = [];

async function withGateSlot<T>(fn: () => Promise<T>): Promise<T> {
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

export class GateApiError extends Error {
  readonly status: number;
  readonly label: string;

  constructor(status: number, label: string, message: string) {
    super(message);
    this.name = "GateApiError";
    this.status = status;
    this.label = label;
  }
}

export function buildGateAuthHeaders(
  method: "GET" | "POST" | "PUT" | "DELETE",
  apiPath: string,
  query: string,
  body: string,
  creds: Pick<GateCredentials, "apiKey" | "apiSecret">,
  timestampSec = Math.floor(Date.now() / 1000),
): Record<string, string> {
  const normalizedPath = apiPath.startsWith("/") ? apiPath : `/${apiPath}`;
  const fullPath = normalizedPath.startsWith(GATE_API_PREFIX)
    ? normalizedPath
    : `${GATE_API_PREFIX}${normalizedPath}`;
  const bodyHash =
    body.length === 0
      ? EMPTY_BODY_SHA512
      : crypto.createHash("sha512").update(body).digest("hex");
  const ts = String(timestampSec);
  const signString = `${method}\n${fullPath}\n${query}\n${bodyHash}\n${ts}`;
  const sign = crypto
    .createHmac("sha512", creds.apiSecret)
    .update(signString)
    .digest("hex");

  return {
    Accept: "application/json",
    "Content-Type": "application/json",
    KEY: creds.apiKey,
    Timestamp: ts,
    SIGN: sign,
  };
}

export function classifyGateModuleError(
  err: unknown,
  key = "module",
  label = "Module",
): GateModuleStatus {
  if (err instanceof GateApiError) {
    const errLabel = err.label.toUpperCase();
    const msg = err.message;
    if (err.status === 401 || err.status === 403 || errLabel.includes("FORBIDDEN")) {
      return {
        key,
        label,
        state: "no_permission",
        statusCode: err.status,
        errorLabel: err.label,
        message: msg,
      };
    }
    if (
      err.status === 400 &&
      (errLabel === "USER_NOT_FOUND" ||
        errLabel === "USER_NOT_EXIST" ||
        errLabel === "DATA_ERROR" ||
        msg.toLowerCase().includes("transfer funds") ||
        msg.toLowerCase().includes("does not exist"))
    ) {
      return {
        key,
        label,
        state: "not_activated",
        statusCode: err.status,
        errorLabel: err.label,
        message: msg,
      };
    }
    if (err.status === 429) {
      return {
        key,
        label,
        state: "rate_limited",
        statusCode: err.status,
        errorLabel: err.label,
        message: msg,
      };
    }
    return {
      key,
      label,
      state: "error",
      statusCode: err.status,
      errorLabel: err.label,
      message: msg,
    };
  }

  return {
    key,
    label,
    state: "error",
    message: err instanceof Error ? err.message : String(err),
  };
}

async function parseGateResponse<T>(res: Response): Promise<T> {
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
    const label =
      typeof obj?.label === "string" && obj.label
        ? obj.label
        : `HTTP_${res.status}`;
    const message =
      typeof obj?.message === "string" && obj.message
        ? obj.message
        : typeof obj?.detail === "string" && obj.detail
          ? obj.detail
          : typeof parsed === "string" && parsed
            ? parsed.slice(0, 240)
            : res.statusText || `Gate API HTTP ${res.status}`;
    throw new GateApiError(res.status, label, message);
  }

  return parsed as T;
}

export async function gateSignedGet<T>(
  apiPath: string,
  query: string,
  creds: Pick<GateCredentials, "apiKey" | "apiSecret">,
  opts?: { timeoutMs?: number },
): Promise<T> {
  const normalizedPath = apiPath.startsWith("/") ? apiPath : `/${apiPath}`;
  const url = `${GATE_API_HOST}${GATE_API_PREFIX}${normalizedPath}${query ? `?${query}` : ""}`;
  const timeoutMs = opts?.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  return withGateSlot(async () => {
    const headers = buildGateAuthHeaders("GET", normalizedPath, query, "", creds);
    const res = await fetch(url, {
      method: "GET",
      headers,
      signal: AbortSignal.timeout(timeoutMs),
    });
    return parseGateResponse<T>(res);
  });
}

export async function gatePublicGet<T>(
  apiPath: string,
  query = "",
  opts?: { timeoutMs?: number },
): Promise<T> {
  const normalizedPath = apiPath.startsWith("/") ? apiPath : `/${apiPath}`;
  const url = `${GATE_API_HOST}${GATE_API_PREFIX}${normalizedPath}${query ? `?${query}` : ""}`;
  const timeoutMs = opts?.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  return withGateSlot(async () => {
    const res = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
    });
    return parseGateResponse<T>(res);
  });
}
