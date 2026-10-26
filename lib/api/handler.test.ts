import { describe, it, expect } from "bun:test";
import { z } from "zod";
import { createApiHandler } from "./handler";

describe("createApiHandler", () => {
  it("executes handler successfully and wraps output in apiSuccess envelope", async () => {
    const handler = createApiHandler({
      handler: async () => ({ foo: "bar" }),
    });

    const req = new Request("http://localhost/api/test");
    const res = await handler(req);
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.foo).toBe("bar");
  });

  it("validates body with schema and rejects invalid payload with 400", async () => {
    const schema = z.object({
      symbol: z.string().min(3),
    });

    const handler = createApiHandler({
      schema,
      source: "body",
      handler: async (input) => ({ validSymbol: input.symbol }),
    });

    // Invalid body
    const reqInvalid = new Request("http://localhost/api/test", {
      method: "POST",
      body: JSON.stringify({ symbol: "X" }),
    });
    const resInvalid = await handler(reqInvalid);
    expect(resInvalid.status).toBe(400);
    const jsonInvalid = await resInvalid.json();
    expect(jsonInvalid.ok).toBe(false);
    expect(jsonInvalid.code).toBe("VALIDATION_ERROR");

    // Valid body
    const reqValid = new Request("http://localhost/api/test", {
      method: "POST",
      body: JSON.stringify({ symbol: "EURUSD" }),
    });
    const resValid = await handler(reqValid);
    expect(resValid.status).toBe(200);
    const jsonValid = await resValid.json();
    expect(jsonValid.validSymbol).toBe("EURUSD");
  });

  it("validates query parameters with schema", async () => {
    const schema = z.object({
      limit: z.coerce.number().min(1).max(50),
    });

    const handler = createApiHandler({
      schema,
      source: "query",
      handler: async (input) => ({ limit: input.limit }),
    });

    const req = new Request("http://localhost/api/test?limit=25");
    const res = await handler(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.limit).toBe(25);
  });

  it("passes through raw Response if handler returns a Response object directly", async () => {
    const handler = createApiHandler({
      handler: async () =>
        new Response("custom-text", {
          headers: { "X-Custom": "header-value" },
        }),
    });

    const req = new Request("http://localhost/api/test");
    const res = await handler(req);
    expect(await res.text()).toBe("custom-text");
    expect(res.headers.get("X-Custom")).toBe("header-value");
  });

  it("catches errors and returns 500/502 JSON error", async () => {
    const handler = createApiHandler({
      handler: async () => {
        const err = new Error("Database offline") as any;
        err.status = 502;
        throw err;
      },
    });

    const req = new Request("http://localhost/api/test");
    const res = await handler(req);
    expect(res.status).toBe(502);
    const json = await res.json();
    expect(json.ok).toBe(false);
    expect(json.error).toBe("Database offline");
  });
});
