import { resolveProprUrls } from "./runtime-config";
import type { ProprCredentials } from "./types";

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

export async function parseProprResponse<T>(res: Response): Promise<T> {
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

export function proprApiUrl(path: string, creds: ProprCredentials | null, baseUrl?: string): string {
  return resolveBaseUrl(creds, baseUrl) + (path.startsWith("/") ? path : "/" + path);
}
