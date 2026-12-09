import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { ProprConfigStatus, ProprCredentials, ProprEnvironment } from "./types";

export const PROPR_LIVE_BASE_URL = "https://api.propr.xyz/v1";
export const PROPR_LIVE_WS_URL = "wss://api.propr.xyz/ws";
export const PROPR_LIVE_APP_URL = "https://app.propr.xyz";

export const PROPR_BETA_BASE_URL = "https://api.beta.propr.xyz/v1";
export const PROPR_BETA_WS_URL = "wss://api.beta.propr.xyz/ws";
export const PROPR_BETA_APP_URL = "https://app.beta.propr.xyz";

export interface ProprEnvironmentDefaults {
  env: ProprEnvironment;
  label: "Live" | "Beta";
  baseUrl: string;
  wsUrl: string;
  appUrl: string;
  keyPrefix: "pk_live_" | "pk_beta_";
}

export const PROPR_ENVIRONMENTS: Record<ProprEnvironment, ProprEnvironmentDefaults> = {
  live: {
    env: "live",
    label: "Live",
    baseUrl: PROPR_LIVE_BASE_URL,
    wsUrl: PROPR_LIVE_WS_URL,
    appUrl: PROPR_LIVE_APP_URL,
    keyPrefix: "pk_live_",
  },
  beta: {
    env: "beta",
    label: "Beta",
    baseUrl: PROPR_BETA_BASE_URL,
    wsUrl: PROPR_BETA_WS_URL,
    appUrl: PROPR_BETA_APP_URL,
    keyPrefix: "pk_beta_",
  },
};

let cachedCreds: ProprCredentials | null | undefined;
let cachedSource: "file" | "env" | "none" = "none";

function resolveConfigPath(): string {
  const override = process.env.PROPR_CONFIG_PATH?.trim();
  if (override) return override;
  return path.join(process.cwd(), "data", "propr", "propr-server-config.json");
}

function normalizeUrl(raw: string | null | undefined): string {
  return (raw || "").trim().replace(/\/+$/, "");
}

function firstNonEmptyEnv(...keys: string[]): string {
  for (const key of keys) {
    const val = process.env[key]?.trim();
    if (val) return val;
  }
  return "";
}

/**
 * Ignores a generic URL override when `PROPR_ENV` was explicitly set and the generic
 * env var still holds the canonical default URL of the opposite environment
 * (e.g. `PROPR_ENV=beta` while `PROPR_API_BASE_URL=https://api.propr.xyz/v1`).
 */
function pickNonConflictingGenericUrl(
  rawUrl: string,
  env: ProprEnvironment,
  hasExplicitEnv: boolean,
  canonicalByEnv: Record<ProprEnvironment, string>,
): string | undefined {
  const clean = normalizeUrl(rawUrl);
  if (!clean) return undefined;
  if (hasExplicitEnv) {
    const oppositeEnv: ProprEnvironment = env === "beta" ? "live" : "beta";
    if (clean === normalizeUrl(canonicalByEnv[oppositeEnv])) {
      return undefined;
    }
  }
  return clean;
}

function resolveEnvScopedCredentials(env: ProprEnvironment, hasExplicitEnv: boolean): {
  apiKey: string;
  builderCode?: string;
  baseUrl?: string;
  wsUrl?: string;
} {
  const isBeta = env === "beta";
  const scopedKey = isBeta
    ? firstNonEmptyEnv("PROPR_BETA_API_KEY", "PROPR_API_KEY_BETA")
    : firstNonEmptyEnv("PROPR_LIVE_API_KEY", "PROPR_API_KEY_LIVE");
  const genericKey = process.env.PROPR_API_KEY?.trim() || "";
  const apiKey = scopedKey || genericKey;

  const scopedBuilder = isBeta
    ? firstNonEmptyEnv("PROPR_BETA_BUILDER_CODE", "PROPR_BUILDER_CODE_BETA")
    : firstNonEmptyEnv("PROPR_LIVE_BUILDER_CODE", "PROPR_BUILDER_CODE_LIVE");
  const builderCode = scopedBuilder || process.env.PROPR_BUILDER_CODE?.trim() || undefined;

  const scopedBaseUrl = isBeta
    ? firstNonEmptyEnv("PROPR_BETA_API_BASE_URL", "PROPR_BETA_API_URL")
    : firstNonEmptyEnv("PROPR_LIVE_API_BASE_URL", "PROPR_LIVE_API_URL");
  const genericBaseUrl = firstNonEmptyEnv("PROPR_API_BASE_URL", "PROPR_API_URL");
  const baseUrl =
    normalizeUrl(scopedBaseUrl) ||
    pickNonConflictingGenericUrl(genericBaseUrl, env, hasExplicitEnv, {
      live: PROPR_LIVE_BASE_URL,
      beta: PROPR_BETA_BASE_URL,
    });

  const scopedWsUrl = isBeta
    ? firstNonEmptyEnv("PROPR_BETA_WS_URL")
    : firstNonEmptyEnv("PROPR_LIVE_WS_URL");
  const genericWsUrl = process.env.PROPR_WS_URL?.trim() || "";
  const wsUrl =
    normalizeUrl(scopedWsUrl) ||
    pickNonConflictingGenericUrl(genericWsUrl, env, hasExplicitEnv, {
      live: PROPR_LIVE_WS_URL,
      beta: PROPR_BETA_WS_URL,
    });

  return { apiKey, builderCode, baseUrl, wsUrl };
}

function getAvailableEnvFlags(): { live: boolean; beta: boolean } {
  const genericKey = process.env.PROPR_API_KEY?.trim() || "";
  const hasLiveScoped = Boolean(firstNonEmptyEnv("PROPR_LIVE_API_KEY", "PROPR_API_KEY_LIVE"));
  const hasBetaScoped = Boolean(firstNonEmptyEnv("PROPR_BETA_API_KEY", "PROPR_API_KEY_BETA"));
  return {
    live: hasLiveScoped || genericKey.startsWith("pk_live_"),
    beta: hasBetaScoped || genericKey.startsWith("pk_beta_"),
  };
}

export function resolveProprEnvConfig(env: ProprEnvironment): ProprEnvironmentDefaults {
  return PROPR_ENVIRONMENTS[env] ?? PROPR_ENVIRONMENTS.live;
}

export function resolveProprEnvironment(
  rawEnv?: string | null,
  apiKey?: string | null,
): ProprEnvironment {
  const clean = (rawEnv || "").trim().toLowerCase();
  if (clean === "beta") return "beta";
  if (clean === "live") return "live";
  if (apiKey?.trim().startsWith("pk_beta_")) return "beta";
  if (apiKey?.trim().startsWith("pk_live_")) return "live";
  if (
    !apiKey?.trim() &&
    firstNonEmptyEnv("PROPR_BETA_API_KEY", "PROPR_API_KEY_BETA") &&
    !firstNonEmptyEnv("PROPR_LIVE_API_KEY", "PROPR_API_KEY_LIVE")
  ) {
    return "beta";
  }
  return "live";
}

export function resolveProprUrls(
  env: ProprEnvironment,
  overrides?: { baseUrl?: string; wsUrl?: string },
): { baseUrl: string; wsUrl: string; appUrl: string } {
  const defaults = resolveProprEnvConfig(env);
  const baseUrl = normalizeUrl(overrides?.baseUrl) || defaults.baseUrl;
  const wsUrl = normalizeUrl(overrides?.wsUrl) || defaults.wsUrl;
  return { baseUrl, wsUrl, appUrl: defaults.appUrl };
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
          appUrl: urls.appUrl,
          updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : undefined,
        };
        cachedSource = "file";
        return cachedCreds;
      }
    } catch {
      // Fallback to environment variables if server config file cannot be parsed
    }
  }

  const rawEnv = process.env.PROPR_ENV?.trim();
  const hasExplicitEnv = Boolean(
    rawEnv && (rawEnv.toLowerCase() === "live" || rawEnv.toLowerCase() === "beta"),
  );
  const env = resolveProprEnvironment(rawEnv, process.env.PROPR_API_KEY);
  const envCreds = resolveEnvScopedCredentials(env, hasExplicitEnv);

  if (envCreds.apiKey) {
    const urls = resolveProprUrls(env, {
      baseUrl: envCreds.baseUrl,
      wsUrl: envCreds.wsUrl,
    });
    cachedCreds = {
      apiKey: envCreds.apiKey,
      builderCode: envCreds.builderCode,
      env,
      baseUrl: urls.baseUrl,
      wsUrl: urls.wsUrl,
      appUrl: urls.appUrl,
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
    appUrl: urls.appUrl,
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
    appUrl: urls.appUrl,
    apiKeyPreview: maskProprKey(apiKey),
    builderCodePreview: maskProprKey(builderCode),
    hasBuilderCode: Boolean(builderCode),
    availableEnvs: getAvailableEnvFlags(),
    updatedAt,
  };
}

export function getProprConfigStatus(): ProprConfigStatus {
  const creds = loadProprCredentials();
  const availableEnvs = getAvailableEnvFlags();

  if (!creds) {
    const rawEnv = process.env.PROPR_ENV?.trim();
    const hasExplicitEnv = Boolean(
      rawEnv && (rawEnv.toLowerCase() === "live" || rawEnv.toLowerCase() === "beta"),
    );
    const env = resolveProprEnvironment(rawEnv);
    const envCreds = resolveEnvScopedCredentials(env, hasExplicitEnv);
    const urls = resolveProprUrls(env, {
      baseUrl: envCreds.baseUrl,
      wsUrl: envCreds.wsUrl,
    });
    return {
      configured: false,
      source: "none",
      env,
      baseUrl: urls.baseUrl,
      wsUrl: urls.wsUrl,
      appUrl: urls.appUrl,
      apiKeyPreview: null,
      builderCodePreview: maskProprKey(envCreds.builderCode),
      hasBuilderCode: Boolean(envCreds.builderCode),
      availableEnvs,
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
    appUrl: urls.appUrl,
    apiKeyPreview: maskProprKey(creds.apiKey),
    builderCodePreview: maskProprKey(creds.builderCode),
    hasBuilderCode: Boolean(creds.builderCode),
    availableEnvs,
    updatedAt: creds.updatedAt ?? null,
  };
}
