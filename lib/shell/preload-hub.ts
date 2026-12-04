const preloadedKeys = new Set<string>();

function preloadOnce(key: string, loader: () => Promise<unknown>): void {
  if (typeof window === "undefined") return;
  if (preloadedKeys.has(key)) return;
  preloadedKeys.add(key);
  void loader().catch(() => {
    preloadedKeys.delete(key);
  });
}

/**
 * Warms lazy route and subtab JS chunks on pointer hover / keyboard focus
 * so hub switches play at 120fps with zero skeleton flash.
 */
export function preloadHubRoute(href: string): void {
  if (typeof window === "undefined" || !href) return;
  const [pathPart = "/", queryPart = ""] = href.split("?");
  const tab = queryPart ? new URLSearchParams(queryPart).get("tab") : null;

  if (pathPart === "/macro" || pathPart.startsWith("/macro/")) {
    preloadOnce("hub:/macro", () => import("@/components/macro/macro-intelligence-page"));
    if (tab === "calendar") {
      preloadOnce("sub:/macro:calendar", () => import("@/components/desk/calendar-page"));
    } else if (tab === "correlation") {
      preloadOnce("sub:/macro:correlation", () => import("@/components/desk/correlation-page"));
    } else {
      preloadOnce("sub:/macro:sessions", () => import("@/components/desk/sessions-page"));
    }
    return;
  }

  if (pathPart === "/portfolio" || pathPart.startsWith("/portfolio/")) {
    preloadOnce("hub:/portfolio", () => import("@/components/portfolio/portfolio-quant-page"));
    if (tab === "propr") {
      preloadOnce("sub:/portfolio:propr", () => import("@/components/propr/propr-dashboard"));
    } else if (tab === "gate") {
      preloadOnce("sub:/portfolio:gate", () => import("@/components/gate/gate-finance-dashboard"));
    } else if (tab === "shadow") {
      preloadOnce("sub:/portfolio:shadow", () => import("@/components/portfolio/shadow-audit-dashboard"));
    } else if (tab === "backtest" || tab === "journal") {
      preloadOnce("sub:/portfolio:journal", () => import("@/components/desk/trade-journal-page"));
    } else {
      preloadOnce("sub:/portfolio:mt5", () => import("@/components/mt5/mt5-dashboard"));
    }
    return;
  }

  if (pathPart === "/playbook" || pathPart.startsWith("/playbook/")) {
    preloadOnce("hub:/playbook", () => import("@/components/desk/playbook-page"));
    return;
  }

  if (pathPart === "/algo" || pathPart.startsWith("/algo/")) {
    preloadOnce("hub:/algo", () => import("@/components/desk/algo/algo-lab-page"));
    return;
  }

  if (pathPart === "/chat" || pathPart.startsWith("/chat/")) {
    preloadOnce("hub:/chat", () => import("@/components/layout/chat-workspace"));
    return;
  }

  if (pathPart === "/blog" || pathPart.startsWith("/blog/")) {
    preloadOnce("hub:/blog", () => import("@/components/blog/blog-hub-page"));
  }
}

/** Clears preloaded chunk cache; intended for unit tests only. */
export function resetPreloadedHubsForTest(): void {
  preloadedKeys.clear();
}
