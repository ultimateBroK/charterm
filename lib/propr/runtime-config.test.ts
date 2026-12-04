import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  clearProprCredentialsCache,
  getProprConfigStatus,
  loadProprCredentials,
  maskProprKey,
  PROPR_BETA_BASE_URL,
  PROPR_LIVE_BASE_URL,
  saveProprCredentials,
} from "./runtime-config";

describe("Propr runtime config & secret handling", () => {
  let tmpDir = "";
  const origEnv = { ...process.env };

  beforeEach(() => {
    tmpDir = mkdtempSync(path.join(os.tmpdir(), "charterm-propr-cfg-"));
    process.env.PROPR_CONFIG_PATH = path.join(tmpDir, "propr-server-config.json");
    delete process.env.PROPR_API_KEY;
    delete process.env.PROPR_BUILDER_CODE;
    delete process.env.PROPR_ENV;
    clearProprCredentialsCache();
  });

  afterEach(() => {
    clearProprCredentialsCache();
    for (const key of [
      "PROPR_CONFIG_PATH",
      "PROPR_API_KEY",
      "PROPR_BUILDER_CODE",
      "PROPR_ENV",
    ]) {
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
});
