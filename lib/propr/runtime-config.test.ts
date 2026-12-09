import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  clearProprCredentialsCache,
  getProprConfigStatus,
  loadProprCredentials,
  maskProprKey,
  PROPR_BETA_APP_URL,
  PROPR_BETA_BASE_URL,
  PROPR_BETA_WS_URL,
  PROPR_LIVE_APP_URL,
  PROPR_LIVE_BASE_URL,
  PROPR_LIVE_WS_URL,
  saveProprCredentials,
} from "./runtime-config";

const CLEAN_ENV_KEYS = [
  "PROPR_CONFIG_PATH",
  "PROPR_API_KEY",
  "PROPR_BUILDER_CODE",
  "PROPR_ENV",
  "PROPR_API_BASE_URL",
  "PROPR_API_URL",
  "PROPR_WS_URL",
  "PROPR_LIVE_API_KEY",
  "PROPR_API_KEY_LIVE",
  "PROPR_LIVE_BUILDER_CODE",
  "PROPR_BUILDER_CODE_LIVE",
  "PROPR_LIVE_API_BASE_URL",
  "PROPR_LIVE_API_URL",
  "PROPR_LIVE_WS_URL",
  "PROPR_BETA_API_KEY",
  "PROPR_API_KEY_BETA",
  "PROPR_BETA_BUILDER_CODE",
  "PROPR_BUILDER_CODE_BETA",
  "PROPR_BETA_API_BASE_URL",
  "PROPR_BETA_API_URL",
  "PROPR_BETA_WS_URL",
] as const;

describe("Propr runtime config & secret handling", () => {
  let tmpDir = "";
  const origEnv = { ...process.env };

  beforeEach(() => {
    tmpDir = mkdtempSync(path.join(os.tmpdir(), "charterm-propr-cfg-"));
    for (const key of CLEAN_ENV_KEYS) {
      delete process.env[key];
    }
    process.env.PROPR_CONFIG_PATH = path.join(tmpDir, "propr-server-config.json");
    clearProprCredentialsCache();
  });

  afterEach(() => {
    clearProprCredentialsCache();
    for (const key of CLEAN_ENV_KEYS) {
      if (origEnv[key] === undefined) delete process.env[key];
      else process.env[key] = origEnv[key];
    }
    if (tmpDir) rmSync(tmpDir, { recursive: true, force: true });
  });

  test("maskProprKey preserves prefix and last 4 characters", () => {
    expect(maskProprKey("pk_live_abcdefghijklmnop1234")).toBe("pk_live_••••1234");
    expect(maskProprKey("builder_abcdefghijkl9876")).toBe("builder_••••9876");
    expect(maskProprKey("")).toBeNull();
  });

  test("falls back to env vars when no server file exists", () => {
    process.env.PROPR_API_KEY = "pk_live_env_key_1234567890";
    process.env.PROPR_BUILDER_CODE = "builder_env_code_9876";

    const creds = loadProprCredentials();
    expect(creds?.apiKey).toBe("pk_live_env_key_1234567890");
    expect(creds?.builderCode).toBe("builder_env_code_9876");
    expect(creds?.baseUrl).toBe(PROPR_LIVE_BASE_URL);

    const status = getProprConfigStatus();
    expect(status.configured).toBe(true);
    expect(status.source).toBe("env");
    expect(status.apiKeyPreview).toBe("pk_live_••••7890");
    expect(status.builderCodePreview).toBe("builder_••••9876");
  });

  test("saveProprCredentials writes mode 0600 file and overrides env", () => {
    process.env.PROPR_API_KEY = "pk_live_old_env_key_0000";

    const status = saveProprCredentials({
      apiKey: "pk_beta_new_file_key_4321",
      builderCode: "builder_file_code_5555",
    });

    expect(status.configured).toBe(true);
    expect(status.source).toBe("file");
    expect(status.env).toBe("beta");
    expect(status.baseUrl).toBe(PROPR_BETA_BASE_URL);
    expect(status.apiKeyPreview).toBe("pk_beta_••••4321");

    const mode = statSync(process.env.PROPR_CONFIG_PATH!).mode & 0o777;
    expect(mode).toBe(0o600);

    clearProprCredentialsCache();
    const reloaded = loadProprCredentials();
    expect(reloaded?.apiKey).toBe("pk_beta_new_file_key_4321");
    expect(reloaded?.builderCode).toBe("builder_file_code_5555");
  });

  test("PROPR_ENV=beta switches to beta endpoints even if generic live defaults are set", () => {
    process.env.PROPR_ENV = "beta";
    process.env.PROPR_API_KEY = "pk_beta_env_only_123456";
    process.env.PROPR_API_BASE_URL = PROPR_LIVE_BASE_URL;
    process.env.PROPR_WS_URL = PROPR_LIVE_WS_URL;

    const creds = loadProprCredentials();
    expect(creds?.env).toBe("beta");
    expect(creds?.baseUrl).toBe(PROPR_BETA_BASE_URL);
    expect(creds?.wsUrl).toBe(PROPR_BETA_WS_URL);
    expect(creds?.appUrl).toBe(PROPR_BETA_APP_URL);
  });

  test("PROPR_ENV selects env-scoped live/beta keys, builder codes, and PROPR_API_URL", () => {
    process.env.PROPR_LIVE_API_KEY = "pk_live_scoped_key_1111";
    process.env.PROPR_LIVE_BUILDER_CODE = "builder_live_1111";
    process.env.PROPR_BETA_API_KEY = "pk_beta_scoped_key_2222";
    process.env.PROPR_BETA_BUILDER_CODE = "builder_beta_2222";

    process.env.PROPR_ENV = "live";
    let creds = loadProprCredentials();
    expect(creds?.env).toBe("live");
    expect(creds?.apiKey).toBe("pk_live_scoped_key_1111");
    expect(creds?.builderCode).toBe("builder_live_1111");
    expect(creds?.baseUrl).toBe(PROPR_LIVE_BASE_URL);
    expect(creds?.appUrl).toBe(PROPR_LIVE_APP_URL);

    clearProprCredentialsCache();
    process.env.PROPR_ENV = "beta";
    creds = loadProprCredentials();
    expect(creds?.env).toBe("beta");
    expect(creds?.apiKey).toBe("pk_beta_scoped_key_2222");
    expect(creds?.builderCode).toBe("builder_beta_2222");
    expect(creds?.baseUrl).toBe(PROPR_BETA_BASE_URL);
    expect(creds?.wsUrl).toBe(PROPR_BETA_WS_URL);
    expect(creds?.appUrl).toBe(PROPR_BETA_APP_URL);

    const status = getProprConfigStatus();
    expect(status.availableEnvs).toEqual({ live: true, beta: true });

    clearProprCredentialsCache();
    delete process.env.PROPR_LIVE_API_KEY;
    delete process.env.PROPR_BETA_API_KEY;
    process.env.PROPR_ENV = "live";
    process.env.PROPR_API_KEY = "pk_live_sdk_env_9999";
    process.env.PROPR_API_URL = "https://custom.propr.local/v1";
    creds = loadProprCredentials();
    expect(creds?.baseUrl).toBe("https://custom.propr.local/v1");
  });
});
