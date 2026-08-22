import assert from "node:assert/strict";
import { describe, it, beforeEach, afterEach } from "node:test";
import {
  isLocalhost,
  verifyLanAccess,
  verifyWebhookSecret,
  unauthorizedResponse,
  forbiddenResponse,
} from "./api-guard";

describe("API Guard & Security Authentication", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.LAN_ACCESS_PIN;
    delete process.env.MT5_WEBHOOK_SECRET;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("identifies localhost requests via host, x-forwarded-for, and x-real-ip", () => {
    const localReq1 = new Request("http://localhost:3000/api/desk/cache");
    assert.equal(isLocalhost(localReq1), true);

    const localReq2 = new Request("http://127.0.0.1:3000/api/mt5/config");
    assert.equal(isLocalhost(localReq2), true);

    const remoteReq1 = new Request("http://192.168.1.100:3000/api/desk/cache", {
      headers: { host: "192.168.1.100:3000" },
    });
    assert.equal(isLocalhost(remoteReq1), false);

    const spoofedReq = new Request("http://localhost:3000/api/desk/cache", {
      headers: {
        host: "localhost:3000",
        "x-forwarded-for": "203.0.113.195",
      },
    });
    assert.equal(isLocalhost(spoofedReq), false);
  });

  it("authorizes localhost unconditionally for LAN PIN access", () => {
    const localReq = new Request("http://localhost:3000/api/mt5/config");
    const check = verifyLanAccess(localReq);
    assert.equal(check.authorized, true);
    assert.equal(check.isLocal, true);
  });

  it("rejects remote access when LAN_ACCESS_PIN is not configured on server", () => {
    const remoteReq = new Request("http://192.168.1.100:3000/api/mt5/config", {
      headers: { host: "192.168.1.100:3000" },
    });
    const check = verifyLanAccess(remoteReq);
    assert.equal(check.authorized, false);
    assert.equal(check.reason, "ADMIN_ACCESS_RESTRICTED_TO_LOCALHOST");
  });

  it("authorizes remote request when correct x-lan-pin or Bearer token is provided", () => {
    process.env.LAN_ACCESS_PIN = "SECRET_PIN_123";

    const validPinReq = new Request("http://192.168.1.100:3000/api/mt5/config", {
      headers: {
        host: "192.168.1.100:3000",
        "x-lan-pin": "SECRET_PIN_123",
      },
    });
    const check1 = verifyLanAccess(validPinReq);
    assert.equal(check1.authorized, true);

    const validBearerReq = new Request("http://192.168.1.100:3000/api/mt5/config", {
      headers: {
        host: "192.168.1.100:3000",
        authorization: "Bearer SECRET_PIN_123",
      },
    });
    const check2 = verifyLanAccess(validBearerReq);
    assert.equal(check2.authorized, true);

    const invalidPinReq = new Request("http://192.168.1.100:3000/api/mt5/config", {
      headers: {
        host: "192.168.1.100:3000",
        "x-lan-pin": "WRONG_PIN",
      },
    });
    const check3 = verifyLanAccess(invalidPinReq);
    assert.equal(check3.authorized, false);
    assert.equal(check3.reason, "LAN_PIN_REQUIRED_OR_INVALID");
  });

  it("verifies webhook secret with MT5_WEBHOOK_SECRET and falls back to verifyLanAccess", () => {
    process.env.MT5_WEBHOOK_SECRET = "WEBHOOK_TOKEN_XYZ";

    const validWebhookReq = new Request("http://example.com/api/mt5/webhook", {
      headers: {
        "x-webhook-secret": "WEBHOOK_TOKEN_XYZ",
      },
    });
    const check1 = verifyWebhookSecret(validWebhookReq);
    assert.equal(check1, true);

    const invalidWebhookReq = new Request("http://example.com/api/mt5/webhook", {
      headers: {
        "x-webhook-secret": "WRONG_TOKEN",
      },
    });
    const check2 = verifyWebhookSecret(invalidWebhookReq);
    assert.equal(check2, false);
  });

  it("returns standard structured JSON responses for unauthorized & forbidden", async () => {
    const unauth = unauthorizedResponse("Custom unauthorized message", "CUSTOM_CODE");
    assert.equal(unauth.status, 401);
    const unauthBody = await unauth.json();
    assert.equal(unauthBody.ok, false);
    assert.equal(unauthBody.error, "Custom unauthorized message");
    assert.equal(unauthBody.code, "CUSTOM_CODE");

    const forb = forbiddenResponse("Custom forbidden message", "FORBIDDEN_CODE");
    assert.equal(forb.status, 403);
    const forbBody = await forb.json();
    assert.equal(forbBody.ok, false);
    assert.equal(forbBody.error, "Custom forbidden message");
    assert.equal(forbBody.code, "FORBIDDEN_CODE");
  });
});
