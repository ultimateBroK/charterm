import { describe, expect, it } from "bun:test";
import {
  computeHubDirection,
  resolveHubIndex,
  resolveHubKey,
  resolveSubtabDirection,
} from "./page-transition";
import { preloadHubRoute, resetPreloadedHubsForTest } from "./preload-hub";

describe("page-transition directional geometry", () => {
  it("resolves hub key identically across search params and /chat/$threadId subroutes", () => {
    expect(resolveHubKey("/")).toBe("terminal");
    expect(resolveHubKey("/?symbol=EURUSD&tf=m15")).toBe("terminal");
    expect(resolveHubKey("/playbook")).toBe("playbook");
    expect(resolveHubKey("/macro")).toBe("macro");
    expect(resolveHubKey("/portfolio")).toBe("portfolio");
    expect(resolveHubKey("/chat")).toBe("ai");
    expect(resolveHubKey("/chat/thread-123")).toBe("ai");
    expect(resolveHubKey("/chat/thread-456")).toBe("ai");
    expect(resolveHubKey("/blog")).toBe("blog");
  });

  it("computes spatial direction along the six-hub dock order", () => {
    ["/", "/playbook", "/macro", "/portfolio", "/chat/xyz", "/blog"].forEach((route, index) => {
      expect(resolveHubIndex(route)).toBe(index);
    });
    expect(computeHubDirection("macro", "playbook")).toBe("backward");
    expect(computeHubDirection("terminal", "playbook")).toBe("forward");
    expect(computeHubDirection("terminal", "macro")).toBe("forward");
    expect(computeHubDirection("portfolio", "terminal")).toBe("backward");
    expect(computeHubDirection("ai", "ai")).toBe("none");
  });

  it("computes directional subtab transitions cleanly", () => {
    const order = ["sessions", "calendar", "correlation"] as const;
    expect(resolveSubtabDirection(order, "sessions", "calendar")).toBe("forward");
    expect(resolveSubtabDirection(order, "correlation", "sessions")).toBe("backward");
    expect(resolveSubtabDirection(order, "calendar", "calendar")).toBe("none");
    expect(resolveSubtabDirection(order, "unknown", "calendar")).toBe("none");
  });

  it("preloadHubRoute is idempotent and handles unknown paths safely", () => {
    resetPreloadedHubsForTest();
    expect(() => preloadHubRoute("/")).not.toThrow();
    expect(() => preloadHubRoute("/unknown")).not.toThrow();
    expect(() => preloadHubRoute("/macro?tab=calendar")).not.toThrow();
    expect(() => preloadHubRoute("/macro?tab=calendar")).not.toThrow();
  });
});
