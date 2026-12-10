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
    expect(resolveHubKey("/macro")).toBe("macro");
    expect(resolveHubKey("/portfolio")).toBe("portfolio");
    expect(resolveHubKey("/playbook")).toBe("playbook");
    expect(resolveHubKey("/chat")).toBe("ai");
    expect(resolveHubKey("/chat/thread-123")).toBe("ai");
    expect(resolveHubKey("/chat/thread-456")).toBe("ai");
    expect(resolveHubKey("/blog")).toBe("blog");
    expect(resolveHubKey("/orb")).toBe("orb");
    expect(resolveHubKey("/orb?tab=history")).toBe("orb");
  });

  it("computes spatial forward/backward direction along the 6-hub dock order", () => {
    expect(resolveHubIndex("/")).toBe(0);
    expect(resolveHubIndex("/macro")).toBe(1);
    expect(resolveHubIndex("/portfolio")).toBe(2);
    expect(resolveHubIndex("/playbook")).toBe(3);
    expect(resolveHubIndex("/chat/xyz")).toBe(4);
    expect(resolveHubIndex("/blog")).toBe(5);
    expect(resolveHubIndex("/orb")).toBe(6);

    expect(computeHubDirection("terminal", "macro")).toBe("forward");
    expect(computeHubDirection("playbook", "terminal")).toBe("backward");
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
    expect(() => preloadHubRoute("/playbook")).not.toThrow();
    expect(() => preloadHubRoute("/orb")).not.toThrow();
  });
});
