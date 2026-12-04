import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { GET as getConfig, POST as postConfig } from "@/app/api/propr/config/route";
import { POST as postOrder } from "@/app/api/propr/orders/route";
import { clearProprSnapshotCache } from "./account-service";
import { clearProprCredentialsCache } from "./runtime-config";

describe("Propr API route guards & validation", () => {
  let tmpDir = "";
  const origEnv = { ...process.env };

  beforeEach(() => {
    tmpDir = mkdtempSync(path.join(os.tmpdir(), "charterm-propr-api-"));
    process.env.PROPR_CONFIG_PATH = path.join(tmpDir, "propr-server-config.json");
    delete process.env.PROPR_API_KEY;
    delete process.env.PROPR_BUILDER_CODE;
    delete process.env.LAN_ACCESS_PIN;
    clearProprCredentialsCache();
    clearProprSnapshotCache();
  });

  afterEach(() => {
    clearProprCredentialsCache();
    clearProprSnapshotCache();
    for (const key of [
      "PROPR_CONFIG_PATH",
      "PROPR_API_KEY",
      "PROPR_BUILDER_CODE",
      "LAN_ACCESS_PIN",
    ]) {
      if (origEnv[key] === undefined) delete process.env[key];
      else process.env[key] = origEnv[key];
    }
    if (tmpDir) rmSync(tmpDir, { recursive: true, force: true });
  });

  test("rejects remote non-localhost requests with 403 when LAN_ACCESS_PIN is unset", async () => {
    const req = new Request("http://192.168.1.50:3000/api/propr/config", {
      headers: { host: "192.168.1.50:3000" },
    });
    const res = await getConfig(req);
    expect(res.status).toBe(403);
  });

  test("allows localhost GET /api/propr/config and returns masked status", async () => {
    const req = new Request("http://localhost:3000/api/propr/config", {
      headers: { host: "localhost:3000" },
    });
    const res = await getConfig(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.configured).toBe(false);
  });

  test("POST /api/propr/config rejects short API keys with 400", async () => {
    const req = new Request("http://localhost:3000/api/propr/config", {
      method: "POST",
      headers: { host: "localhost:3000", "Content-Type": "application/json" },
      body: JSON.stringify({ apiKey: "short", testConnection: false }),
    });
    const res = await postConfig(req);
    expect(res.status).toBe(400);
  });

  test("POST /api/propr/orders validates limit order requires price", async () => {
    const req = new Request("http://localhost:3000/api/propr/orders", {
      method: "POST",
      headers: { host: "localhost:3000", "Content-Type": "application/json" },
      body: JSON.stringify({
        accountId: "urn:prp-account:acc1",
        asset: "xyz:GOLD",
        side: "buy",
        positionSide: "long",
        type: "limit",
        quantity: "0.1",
      }),
    });
    const res = await postOrder(req);
    expect(res.status).toBe(400);
  });
});
