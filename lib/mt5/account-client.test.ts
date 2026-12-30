import { expect, test } from "bun:test";
import { mt5AccountRequest } from "./account-client";

test("endpoint probes send the MCP key only in the header and no worker options", () => {
  const endpoint = "http://127.0.0.1:22349/mcp?channel=a&mode=b";
  const { url, headers } = mt5AccountRequest({ endpoint, apiKey: " key " });
  expect(Object.fromEntries(new URL(url, "http://localhost").searchParams)).toEqual({ mcpEndpoint: endpoint });
  expect(headers).toEqual({ "x-mcp-api-key": "key" });
});

test("saved config defaults to the browser port and ignores pasted Telegram tokens", () => {
  const { url, headers } = mt5AccountRequest({ apiKey: "12345678:" + "x".repeat(35) });
  expect(new URL(url, "http://localhost").searchParams.get("mcpEndpoint")).toBe("http://127.0.0.1:22346/mcp");
  expect(headers).toEqual({});
});
