import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildCandidateEndpoints,
  parsePortFromEndpoint,
  resolveMcpApiKey,
  probeMt5McpEndpoint,
  detectActiveMt5Mcp,
} from "./mcp-detector";

describe("mcp-detector", () => {
  it("builds candidate endpoints containing custom URL and default candidate ports", () => {
    const list = buildCandidateEndpoints("http://127.0.0.1:22399/mcp");
    assert.ok(list.includes("http://127.0.0.1:22399/mcp"));
    assert.ok(list.includes("http://127.0.0.1:22345/mcp"));
    assert.ok(list.includes("http://127.0.0.1:22346/mcp"));
    assert.ok(list.length >= 6);
  });

  it("parses port correctly from endpoint URL", () => {
    assert.equal(parsePortFromEndpoint("http://127.0.0.1:22346/mcp"), 22346);
    assert.equal(parsePortFromEndpoint("http://localhost:8080/path"), 8080);
    assert.equal(parsePortFromEndpoint("invalid-url"), undefined);
  });

  it("resolves a port-specific apiKey over the default (multi-port)", () => {
    assert.equal(resolveMcpApiKey("http://127.0.0.1:22346/mcp", "default", {}), "default");
    assert.equal(
      resolveMcpApiKey("http://127.0.0.1:22346/mcp", "default", { "22346": "goat-key" }),
      "goat-key"
    );
    // A key for a different port does NOT leak onto this endpoint.
    assert.equal(
      resolveMcpApiKey("http://127.0.0.1:22345/mcp", "default", { "22346": "goat-key" }),
      "default"
    );
  });

  it("detectActiveMt5Mcp accepts portKeys and still returns a status list", async () => {
    const res = await detectActiveMt5Mcp(
      "http://127.0.0.1:59998/mcp",
      "",
      { "59998": "x", "22346": "y" }
    );
    assert.ok(Array.isArray(res.statuses));
    assert.ok(res.statuses.length >= 6);
  });

  it("probes an offline endpoint and returns online: false quickly without throwing", async () => {
    const status = await probeMt5McpEndpoint("http://127.0.0.1:59999/mcp", "", 200);
    assert.equal(status.online, false);
    assert.equal(status.port, 59999);
    assert.ok(status.lastChecked);
  });

  it("runs detectActiveMt5Mcp across candidate endpoints", async () => {
    const res = await detectActiveMt5Mcp("http://127.0.0.1:59998/mcp", "");
    assert.ok(Array.isArray(res.statuses));
    assert.ok(res.statuses.length >= 6);
    // When no local MT5 is running on those ports in test env, activeEndpoint is null
    if (!res.activeEndpoint) {
      assert.equal(res.activeEndpoint, null);
      assert.equal(res.activeStatus, null);
    }
  });
});
