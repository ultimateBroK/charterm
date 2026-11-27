import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { GateConfigStatus, GateCredentials } from "./types";

let cachedCreds: GateCredentials | null | undefined;
let cachedSource: "file" | "env" | "none" = "none";

function resolveConfigPath(): string {
  const override = process.env.GATE_CONFIG_PATH?.trim();
  if (override) return override;
  return path.join(process.cwd(), "data", "gate", "gate-server-config.json");
}

export function maskApiKey(apiKey: string | null | undefined): string | null {
  const clean = typeof apiKey === "string" ? apiKey.trim() : "";
  if (!clean) return null;
  if (clean.length <= 8) {
    if (clean.length <= 2) return "•".repeat(clean.length);
    return `${clean[0]}${"•".repeat(clean.length - 2)}${clean[clean.length - 1]}`;
  }
  return `${clean.slice(0, 4)}••••${clean.slice(-4)}`;
}

export function clearGateCredentialsCache(): void {
  cachedCreds = undefined;
  cachedSource = "none";
}

export function loadGateCredentials(): GateCredentials | null {
  if (cachedCreds !== undefined) {
    return cachedCreds;
  }

  const filePath = resolveConfigPath();
  if (existsSync(filePath)) {
    try {
      const raw = JSON.parse(readFileSync(filePath, "utf-8")) as Partial<GateCredentials>;
      const apiKey = typeof raw.apiKey === "string" ? raw.apiKey.trim() : "";
      const apiSecret = typeof raw.apiSecret === "string" ? raw.apiSecret.trim() : "";
      if (apiKey && apiSecret) {
        cachedCreds = {
          apiKey,
          apiSecret,
          updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : undefined,
        };
        cachedSource = "file";
        return cachedCreds;
      }
    } catch {
      // Fallback to environment variables if file cannot be parsed
    }
  }

  const envKey = process.env.GATE_API_KEY?.trim() || "";
  const envSecret = process.env.GATE_API_SECRET?.trim() || "";
  if (envKey && envSecret) {
    cachedCreds = {
      apiKey: envKey,
      apiSecret: envSecret,
    };
    cachedSource = "env";
    return cachedCreds;
  }

  cachedCreds = null;
  cachedSource = "none";
  return null;
}

export function saveGateCredentials(input: {
  apiKey: string;
  apiSecret: string;
}): GateConfigStatus {
  const apiKey = input.apiKey.trim();
  const apiSecret = input.apiSecret.trim();
  if (!apiKey || !apiSecret) {
    throw new Error("Both apiKey and apiSecret are required.");
  }

  const filePath = resolveConfigPath();
  const dir = path.dirname(filePath);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
  }

  const updatedAt = new Date().toISOString();
  const payload: GateCredentials = {
    apiKey,
    apiSecret,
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
    apiKeyPreview: maskApiKey(apiKey),
    hasSecret: true,
    updatedAt,
  };
}

export function getGateConfigStatus(): GateConfigStatus {
  const creds = loadGateCredentials();
  if (!creds) {
    return {
      configured: false,
      source: "none",
      apiKeyPreview: null,
      hasSecret: false,
      updatedAt: null,
    };
  }
  return {
    configured: true,
    source: cachedSource,
    apiKeyPreview: maskApiKey(creds.apiKey),
    hasSecret: Boolean(creds.apiSecret),
    updatedAt: creds.updatedAt ?? null,
  };
}
