import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import { parseImageWithMinerU } from "./mineru";

type FetchLike = typeof globalThis.fetch;
const realFetch: FetchLike | undefined = globalThis.fetch;

afterEach(() => {
  if (realFetch) globalThis.fetch = realFetch;
});

function stubFetch(impl: (url: string, init?: RequestInit) => Promise<Response> | Response) {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : String(input);
    calls.push({ url, init });
    return Promise.resolve(impl(url, init));
  }) as FetchLike;
  return calls;
}

function jsonResponse(body: unknown, ok = true, status = 200): Response {
  return {
    ok,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as unknown as Response;
}

test("returns parsed markdown on a successful response", async () => {
  const calls = stubFetch(() => jsonResponse({ success: true, markdown: "# Title\nbody", error: null }));
  const result = await parseImageWithMinerU("data:image/png;base64,AAAA");
  assert.deepEqual(result, { success: true, markdown: "# Title\nbody", error: null });
  assert.equal(calls.length, 1);
  // request carries the image payload as JSON
  const sent = JSON.parse(String(calls[0].init?.body));
  assert.equal(sent.image_base64, "data:image/png;base64,AAAA");
  assert.equal(calls[0].init?.method, "POST");
});

test("defaults missing success/markdown fields", async () => {
  stubFetch(() => jsonResponse({}));
  const result = await parseImageWithMinerU("xxxx");
  assert.equal(result.success, false);
  assert.equal(result.markdown, "");
});

test("reports a non-ok HTTP status as a failure", async () => {
  stubFetch(() => ({
    ok: false,
    status: 503,
    json: async () => ({}),
    text: async () => "service down",
  }) as unknown as Response);
  const result = await parseImageWithMinerU("xxxx");
  assert.equal(result.success, false);
  assert.equal(result.markdown, "");
  assert.ok(result.error?.includes("503"));
  assert.ok(result.error?.includes("service down"));
});

test("gracefully handles a network / fetch throw", async () => {
  stubFetch(() => {
    throw new Error("ECONNREFUSED");
  });
  const result = await parseImageWithMinerU("xxxx");
  assert.equal(result.success, false);
  assert.equal(result.markdown, "");
  assert.equal(result.error, "ECONNREFUSED");
});
