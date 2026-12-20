import { describe, expect, it } from "bun:test";
import { buildDevProxyEnv, resolveRustServerCommand } from "./dev-runner";

describe("dev-runner", () => {
  it("prefers release binary, then debug binary, then cargo run", () => {
    expect(
      resolveRustServerCommand({
        releaseExists: true,
        debugExists: true,
      }),
    ).toEqual(["./target/release/charterm_server"]);

    expect(
      resolveRustServerCommand({
        releaseExists: false,
        debugExists: true,
      }),
    ).toEqual(["./target/debug/charterm_server"]);

    expect(
      resolveRustServerCommand({
        releaseExists: false,
        debugExists: false,
      }),
    ).toEqual(["cargo", "run", "--bin", "charterm_server"]);
  });

  it("wires CHARTERM_API_PROXY to local Rust port without mutating baseEnv", () => {
    const baseEnv = { PATH: "/usr/bin" };
    const env = buildDevProxyEnv({ rustPort: 3001, baseEnv });
    expect(env.CHARTERM_API_PROXY).toBe("http://127.0.0.1:3001");
    expect(env.PATH).toBe("/usr/bin");
    expect((baseEnv as Record<string, string>).CHARTERM_API_PROXY).toBeUndefined();
  });

  it("resolves .exe binary paths on win32", () => {
    expect(
      resolveRustServerCommand({
        releaseExists: true,
        debugExists: true,
        platform: "win32",
      }),
    ).toEqual(["./target/release/charterm_server.exe"]);

    expect(
      resolveRustServerCommand({
        releaseExists: false,
        debugExists: true,
        platform: "win32",
      }),
    ).toEqual(["./target/debug/charterm_server.exe"]);
  });
});
