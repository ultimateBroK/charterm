import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { ProprConfigStatus, ProprCredentials, ProprEnvironment } from "./types";

export const PROPR_LIVE_BASE_URL = "https://api.propr.xyz/v1";
export const PROPR_LIVE_WS_URL = "wss://api.propr.xyz/ws";
export const PROPR_BETA_BASE_URL = "https://api.beta.propr.xyz/v1";
export const PROPR_BETA_WS_URL = "wss://api.beta.propr.xyz/ws";

let cachedCreds: ProprCredentials | null | undefined;
let cachedSource: "file" | "env" | "none" = "none";

function resolveConfigPath(): string {
  const override = process.env.PROPR_CONFIG_PATH?.trim();
  if (override) return override;
  return path.join(process.cwd(), "data", "propr", "propr-server-config.json");
}

export function resolveProprEnvironment(
  rawEnv?: string | null,
  apiKey?: string | null,
): ProprEnvironment {
  const clean = (rawEnv || "").trim().toLowerCase();
  if (clean === "beta") return "beta";
  if (clean === "live") return "live";
  if (apiKey?.trim().startsWith("pk_beta_")) return "beta";
  return "live";
}

export function resolveProprUrls(
  env: ProprEnvironment,
  overrides?: { baseUrl?: string; wsUrl?: string },
): { baseUrl: string; wsUrl: string } {
  const defaultBase = env === "beta" ? PROPR_BETA_BASE_URL : PROPR_LIVE_BASE_URL;
  const defaultWs = env === "beta" ? PROPR_BETA_WS_URL : PROPR_LIVE_WS_URL;

  const baseUrl = (overrides?.baseUrl || "").trim().replace(/\/+$/, "") || defaultBase;
  const wsUrl = (overrides?.wsUrl || "").trim().replace(/\/+$/, "") || defaultWs;
  return { baseUrl, wsUrl };
}

export function maskProprKey(value: string | null | undefined): string | null {
  const clean = typeof value === "string" ? value.trim() : "";
  if (!clean) return null;
  if (clean.length <= 12) {
    if (clean.length <= 4) return "•".repeat(clean.length);
    return `${clean.slice(0, 2)}••••${clean.slice(-2)}`;
  }
  const prefixMatch = clean.match(/^(pk_live_|pk_beta_|builder_)/);
  if (prefixMatch) {
    const prefix = prefixMatch[1]!;
    return `${prefix}••••${clean.slice(-4)}`;
  }
  return `${clean.slice(0, 4)}••••${clean.slice(-4)}`;
}

export function clearProprCredentialsCache(): void {
  cachedCreds = undefined;
  cachedSource = "none";
}

export function loadProprCredentials(): ProprCredentials | null {
  if (cachedCreds !== undefined) {
    return cachedCreds;
  }

  const filePath = resolveConfigPath();
  if (existsSync(filePath)) {
    try {
      const raw = JSON.parse(readFileSync(filePath, "utf-8")) as Partial<ProprCredentials>;
      const apiKey = typeof raw.apiKey === "string" ? raw.apiKey.trim() : "";
      const builderCode =
        typeof raw.builderCode === "string" && raw.builderCode.trim()
          ? raw.builderCode.trim()
          : process.env.PROPR_BUILDER_CODE?.trim() || undefined;
      if (apiKey) {
        const env = resolveProprEnvironment(raw.env, apiKey);
        const urls = resolveProprUrls(env, {
          baseUrl: typeof raw.baseUrl === "string" ? raw.baseUrl : undefined,
          wsUrl: typeof raw.wsUrl === "string" ? raw.wsUrl : undefined,
        });
        cachedCreds = {
          apiKey,
          builderCode,
          env,
          baseUrl: urls.baseUrl,
          wsUrl: urls.wsUrl,
          updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : undefined,
        };
        cachedSource = "file";
        return cachedCreds;
      }
    } catch {
      // Fallback to environment variables if server config file cannot be parsed
    }
  }

  const envKey = process.env.PROPR_API_KEY?.trim() || "";
  if (envKey) {
    const env = resolveProprEnvironment(process.env.PROPR_ENV, envKey);
    const urls = resolveProprUrls(env, {
      baseUrl: process.env.PROPR_API_BASE_URL,
      wsUrl: process.env.PROPR_WS_URL,
    });
    const builderCode = process.env.PROPR_BUILDER_CODE?.trim() || undefined;
    cachedCreds = {
      apiKey: envKey,
      builderCode,
      env,
      baseUrl: urls.baseUrl,
      wsUrl: urls.wsUrl,
    };
    cachedSource = "env";
    return cachedCreds;
  }

  cachedCreds = null;
  cachedSource = "none";
  return null;
}

export function saveProprCredentials(input: {
  apiKey: string;
  builderCode?: string;
  env?: ProprEnvironment;
  baseUrl?: string;
  wsUrl?: string;
}): ProprConfigStatus {
  const apiKey = input.apiKey.trim();
  if (!apiKey) {
    throw new Error("PROPR_API_KEY is required.");
  }
  const builderCode = input.builderCode?.trim() || undefined;
  const env = resolveProprEnvironment(input.env, apiKey);
  const urls = resolveProprUrls(env, {
    baseUrl: input.baseUrl,
    wsUrl: input.wsUrl,
  });

  const filePath = resolveConfigPath();
  const dir = path.dirname(filePath);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
  }

  const updatedAt = new Date().toISOString();
  const payload: ProprCredentials = {
    apiKey,
    builderCode,
    env,
    baseUrl: urls.baseUrl,
    wsUrl: urls.wsUrl,
    updatedAt,
  };

  writeFileSync(filePath, JSON.stringify(payload, null, 2), {
    encoding: "utf-8",
    mode: 0o600,
  });
  try {
    chmodSync(filePath, 0o600);
  } catch {
    // Best-effort on non-POSIX filesystems
  }

  cachedCreds = payload;
  cachedSource = "file";

  return {
    configured: true,
    source: "file",
    env,
    baseUrl: urls.baseUrl,
    wsUrl: urls.wsUrl,
    apiKeyPreview: maskProprKey(apiKey),
    builderCodePreview: maskProprKey(builderCode),
    hasBuilderCode: Boolean(builderCode),
    updatedAt,
  };
}

export function getProprConfigStatus(): ProprConfigStatus {
  const creds = loadProprCredentials();
  if (!creds) {
    const env = resolveProprEnvironment(process.env.PROPR_ENV);
    const urls = resolveProprUrls(env, {
      baseUrl: process.env.PROPR_API_BASE_URL,
      wsUrl: process.env.PROPR_WS_URL,
    });
    return {
      configured: false,
      source: "none",
      env,
      baseUrl: urls.baseUrl,
      wsUrl: urls.wsUrl,
      apiKeyPreview: null,
      builderCodePreview: maskProprKey(process.env.PROPR_BUILDER_CODE),
      hasBuilderCode: Boolean(process.env.PROPR_BUILDER_CODE?.trim()),
      updatedAt: null,
    };
  }

  const urls = resolveProprUrls(creds.env, {
    baseUrl: creds.baseUrl,
    wsUrl: creds.wsUrl,
  });

  return {
    configured: true,
    source: cachedSource,
    env: creds.env,
    baseUrl: urls.baseUrl,
    wsUrl: urls.wsUrl,
    apiKeyPreview: maskProprKey(creds.apiKey),
    builderCodePreview: maskProprKey(creds.builderCode),
    hasBuilderCode: Boolean(creds.builderCode),
    updatedAt: creds.updatedAt ?? null,
  };
}
