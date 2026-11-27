import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import crypto from "node:crypto";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  EMPTY_BODY_SHA512,
  GateApiError,
  buildGateAuthHeaders,
  classifyGateModuleError,
  gateSignedGet,
} from "./client";
import {
  clearGateCredentialsCache,
  getGateConfigStatus,
  loadGateCredentials,
  maskApiKey,
  saveGateCredentials,
} from "./runtime-config";

describe("Gate API v4 signed client & runtime config", () => {
  let tempDir: string;
  let configPath: string;
  const origKey = process.env.GATE_API_KEY;
  const origSecret = process.env.GATE_API_SECRET;
  const origConfigPath = process.env.GATE_CONFIG_PATH;
  const origFetch = globalThis.fetch;

  beforeEach(() => {
    tempDir = mkdtempSync(path.join(tmpdir(), "gate-cfg-test-"));
    configPath = path.join(tempDir, "gate-server-config.json");
    process.env.GATE_CONFIG_PATH = configPath;
    delete process.env.GATE_API_KEY;
    delete process.env.GATE_API_SECRET;
    clearGateCredentialsCache();
  });

  afterEach(() => {
    globalThis.fetch = origFetch;
    clearGateCredentialsCache();
    if (origKey !== undefined) process.env.GATE_API_KEY = origKey;
    else delete process.env.GATE_API_KEY;
    if (origSecret !== undefined) process.env.GATE_API_SECRET = origSecret;
    else delete process.env.GATE_API_SECRET;
    if (origConfigPath !== undefined) process.env.GATE_CONFIG_PATH = origConfigPath;
    else delete process.env.GATE_CONFIG_PATH;
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("produces canonical HMAC-SHA512 signature and empty body hash", () => {
    const creds = { apiKey: "test-key-1234", apiSecret: "test-secret-xyz" };
    const headers = buildGateAuthHeaders(
      "GET",
      "/wallet/total_balance",
      "currency=USDT",
      "",
      creds,
      1700000000,
    );

    const expectedString = `GET\n/api/v4/wallet/total_balance\ncurrency=USDT\n${EMPTY_BODY_SHA512}\n1700000000`;
    const expectedSign = crypto
      .createHmac("sha512", creds.apiSecret)
      .update(expectedString)
      .digest("hex");

    expect(EMPTY_BODY_SHA512).toBe(
      "cf83e1357eefb8bdf1542850d66d8007d620e4050b5715dc83f4a921d36ce9ce47d0d13c5d85f2b0ff8318d2877eec2f63b931bd47417a81a538327af927da3e",
    );
    expect(headers.KEY).toBe("test-key-1234");
    expect(headers.Timestamp).toBe("1700000000");
    expect(headers.SIGN).toBe(expectedSign);
  });

  it("masks API keys safely without exposing middle characters", () => {
    expect(maskApiKey("bb603075b98a6957d69cd9ffbe154dc3")).toBe("bb60••••4dc3");
    expect(maskApiKey("short")).toBe("s•••t");
    expect(maskApiKey("")).toBeNull();
  });

  it("prioritizes saved runtime config file over env vars and sets 0600 mode", () => {
    process.env.GATE_API_KEY = "env-key-99999999";
    process.env.GATE_API_SECRET = "env-secret-99999999";
    clearGateCredentialsCache();

    expect(loadGateCredentials()?.apiKey).toBe("env-key-99999999");
    expect(getGateConfigStatus().source).toBe("env");

    saveGateCredentials({
      apiKey: "file-key-11112222",
      apiSecret: "file-secret-33334444",
    });

    const loaded = loadGateCredentials();
    expect(loaded?.apiKey).toBe("file-key-11112222");
    expect(loaded?.apiSecret).toBe("file-secret-33334444");

    const status = getGateConfigStatus();
    expect(status.configured).toBe(true);
    expect(status.source).toBe("file");
    expect(status.hasSecret).toBe(true);
    expect(status.apiKeyPreview).toBe("file••••2222");
    expect(JSON.stringify(status)).not.toContain("file-secret-33334444");

    const mode = statSync(configPath).mode & 0o777;
    expect(mode).toBe(0o600);
  });

  it("classifies 403, 400 USER_NOT_FOUND/USER_NOT_EXIST, 429, and network errors", () => {
    expect(
      classifyGateModuleError(new GateApiError(403, "FORBIDDEN", "No permission")).state,
    ).toBe("no_permission");
    expect(
      classifyGateModuleError(
        new GateApiError(400, "USER_NOT_FOUND", "please transfer funds first"),
      ).state,
    ).toBe("not_activated");
    expect(
      classifyGateModuleError(
        new GateApiError(400, "USER_NOT_EXIST", "user does not exist"),
      ).state,
    ).toBe("not_activated");
    expect(
      classifyGateModuleError(new GateApiError(429, "TOO_MANY_REQUESTS", "Rate limited"))
        .state,
    ).toBe("rate_limited");
    expect(classifyGateModuleError(new Error("Request timeout")).state).toBe("error");
  });

  it("performs signed GET and throws structured GateApiError on non-2xx", async () => {
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      expect(url).toBe("https://api.gateio.ws/api/v4/wallet/total_balance?currency=USDT");
      const headers = init?.headers as Record<string, string>;
      expect(headers.KEY).toBe("k1");
      expect(headers.SIGN).toMatch(/^[a-f0-9]{128}$/);
      return new Response(JSON.stringify({ label: "FORBIDDEN", message: "Denied" }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    await expect(
      gateSignedGet("/wallet/total_balance", "currency=USDT", {
        apiKey: "k1",
        apiSecret: "s1",
      }),
    ).rejects.toMatchObject({
      status: 403,
      label: "FORBIDDEN",
    });
  });
});
