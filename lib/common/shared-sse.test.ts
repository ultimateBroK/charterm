import { describe, expect, it } from "bun:test";
import { openSharedSse } from "./shared-sse";

describe("openSharedSse", () => {
  it("returns a no-op connection when EventSource/window are unavailable", () => {
    const conn = openSharedSse("/api/exness/stream", {
      events: ["tick"],
      onEvent: () => {},
    });
    expect(typeof conn.close).toBe("function");
    expect(() => conn.close()).not.toThrow();
  });
});
