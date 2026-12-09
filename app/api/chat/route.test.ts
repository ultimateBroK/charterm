import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { POST, resolveRequestLocale } from "./route";

describe("resolveRequestLocale", () => {
  it("prefers explicit body locale, then x-locale header, cookie, accept-language, and defaults to en", () => {
    const reqEn = new Request("http://localhost:3000/api/chat", {
      headers: { "x-locale": "en", cookie: "charterm:locale=vi" },
    });
    assert.equal(resolveRequestLocale("vi", reqEn), "vi");
    assert.equal(resolveRequestLocale(undefined, reqEn), "en");

    const reqCookie = new Request("http://localhost:3000/api/chat", {
      headers: { cookie: "foo=bar; charterm:locale=vi" },
    });
    assert.equal(resolveRequestLocale(undefined, reqCookie), "vi");

    const reqDefault = new Request("http://localhost:3000/api/chat");
    assert.equal(resolveRequestLocale(undefined, reqDefault), "en");
  });
});

describe("POST /api/chat localized errors", () => {
  it("returns English error when locale is en and remote request lacks API key", async () => {
    const req = new Request("https://charterm.example.com/api/chat", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        host: "charterm.example.com",
        "x-locale": "en",
      },
      body: JSON.stringify({
        messages: [{ id: "1", role: "user", parts: [{ type: "text", text: "hi" }] }],
        locale: "en",
      }),
    });

    const res = await POST(req);
    assert.equal(res.status, 401);
    const json = (await res.json()) as { error: string; code: string };
    assert.equal(json.code, "API_KEY_REQUIRED");
    assert.ok(json.error.includes("API key"));
    assert.ok(!json.error.includes("Truy cập"));
  });

  it("returns Vietnamese error when locale is vi and remote request lacks API key", async () => {
    const req = new Request("https://charterm.example.com/api/chat", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        host: "charterm.example.com",
        "x-locale": "vi",
      },
      body: JSON.stringify({
        messages: [{ id: "1", role: "user", parts: [{ type: "text", text: "hi" }] }],
        locale: "vi",
      }),
    });

    const res = await POST(req);
    assert.equal(res.status, 401);
    const json = (await res.json()) as { error: string; code: string };
    assert.equal(json.code, "API_KEY_REQUIRED");
    assert.ok(json.error.includes("Truy cập"));
  });

  it("handles /help and standalone arg-required slash commands with zero-token instant stream", async () => {
    const req = new Request("http://localhost:3000/api/chat", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        host: "localhost:3000",
        "x-locale": "vi",
      },
      body: JSON.stringify({
        messages: [{ id: "1", role: "user", parts: [{ type: "text", text: "/help" }] }],
        locale: "vi",
      }),
    });

    const res = await POST(req);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("x-slash-instant"), "1");
    const bodyText = await res.text();
    assert.ok(bodyText.includes("/propr"));
    assert.ok(bodyText.includes("/compare"));
    assert.ok(bodyText.includes("/scan"));
    assert.ok(bodyText.includes("/account"));
  });
});
