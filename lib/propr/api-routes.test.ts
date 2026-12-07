import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { GET as getAccount } from "@/app/api/propr/account/route";
import { GET as getConfig, POST as postConfig } from "@/app/api/propr/config/route";
import { GET as getMarginConfig } from "@/app/api/propr/margin-config/route";
import { POST as postOrders, PUT as putOrders } from "@/app/api/propr/orders/route";
import { clearProprSnapshotCache } from "./account-service";
import { clearProprCredentialsCache } from "./runtime-config";

describe("Propr Read-Only API route guards & validation", () => {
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

  test("GET /api/propr/account returns configured:false cleanly when no key is set", async () => {
    const req = new Request("http://localhost:3000/api/propr/account", {
      headers: { host: "localhost:3000" },
    });
    const res = await getAccount(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.configured).toBe(false);
    expect(json.accounts).toEqual([]);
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

  test("POST /api/propr/orders enforces LAN guard and returns PROPR_NOT_CONFIGURED when key is unset", async () => {
    const remoteReq = new Request("http://192.168.1.50:3000/api/propr/orders", {
      method: "POST",
      headers: { host: "192.168.1.50:3000", "Content-Type": "application/json" },
      body: JSON.stringify({
        accountId: "acc1",
        symbol: "XAUUSD",
        orderKind: "market",
        side: "buy",
        quantity: 1,
      }),
    });
    const remoteRes = await postOrders(remoteReq);
    expect(remoteRes.status).toBe(403);

    const localReq = new Request("http://localhost:3000/api/propr/orders", {
      method: "POST",
      headers: { host: "localhost:3000", "Content-Type": "application/json" },
      body: JSON.stringify({
        accountId: "acc1",
        symbol: "XAUUSD",
        orderKind: "market",
        side: "buy",
        quantity: 1,
      }),
    });
    const localRes = await postOrders(localReq);
    expect(localRes.status).toBe(400);
    const json = await localRes.json();
    expect(json.code).toBe("PROPR_NOT_CONFIGURED");
  });

  test("PUT /api/propr/orders enforces LAN guard and returns PROPR_NOT_CONFIGURED when unconfigured", async () => {
    const remoteReq = new Request("http://192.168.1.50:3000/api/propr/orders", {
      method: "PUT",
      headers: { host: "192.168.1.50:3000", "Content-Type": "application/json" },
      body: JSON.stringify({
        accountId: "acc1",
        symbol: "XAUUSD",
        positionId: "urn:prp-position:1",
        positionSide: "long",
        quantity: 1,
        tpPrice: 3820,
      }),
    });
    const remoteRes = await putOrders(remoteReq);
    expect(remoteRes.status).toBe(403);

    const localReq = new Request("http://localhost:3000/api/propr/orders", {
      method: "PUT",
      headers: { host: "localhost:3000", "Content-Type": "application/json" },
      body: JSON.stringify({
        accountId: "acc1",
        symbol: "XAUUSD",
        positionId: "urn:prp-position:1",
        positionSide: "long",
        quantity: 1,
        tpPrice: 3820,
      }),
    });
    const localRes = await putOrders(localReq);
    expect(localRes.status).toBe(400);
    const json = await localRes.json();
    expect(json.code).toBe("PROPR_NOT_CONFIGURED");
  });

  test("GET /api/propr/margin-config resolves asset cleanly even when unconfigured", async () => {
    const req = new Request(
      "http://localhost:3000/api/propr/margin-config?accountId=acc1&symbol=XAUUSD",
      { headers: { host: "localhost:3000" } },
    );
    const res = await getMarginConfig(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.configured).toBe(false);
    expect(json.asset).toBe("xyz:GOLD");
  });
});
