import { describe, expect, it } from "bun:test";
import { buildDevProxyConfig } from "./dev-proxy";

describe("buildDevProxyConfig", () => {
  it("returns undefined when target is unset or blank", () => {
    expect(buildDevProxyConfig(undefined)).toBeUndefined();
    expect(buildDevProxyConfig("   ")).toBeUndefined();
  });

  it("proxies /api and /healthz to normalized Rust server origin", () => {
    const proxy = buildDevProxyConfig("http://127.0.0.1:3001/");
    expect(proxy).toEqual({
      "/api": {
        target: "http://127.0.0.1:3001",
        changeOrigin: true,
        ws: true,
      },
      "/healthz": {
        target: "http://127.0.0.1:3001",
        changeOrigin: true,
        ws: false,
      },
    });
  });

  it("rejects non-http(s) proxy targets", () => {
    expect(() => buildDevProxyConfig("ftp://127.0.0.1:3001")).toThrow(
      /http:\/\/ or https:\/\//,
    );
  });
});
