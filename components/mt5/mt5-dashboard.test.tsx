import { describe, expect, it } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

describe("Mt5Dashboard MT5 & Telegram config tab & hydration", () => {
  const dashboardSrc = readFileSync(
    join(process.cwd(), "components/mt5/mt5-dashboard.tsx"),
    "utf8",
  );
  const telegramSrc = readFileSync(
    join(process.cwd(), "components/mt5/telegram-config-panel.tsx"),
    "utf8",
  );
  const mcpSrc = readFileSync(
    join(process.cwd(), "components/mt5/mcp-config-panel.tsx"),
    "utf8",
  );

  it("exposes Connections and Analytics tabs using PanelUI Tabs in Mt5Dashboard", () => {
    expect(dashboardSrc).toContain('id: "integrations" as const');
    expect(dashboardSrc).toContain('"Connections"');
    expect(dashboardSrc).toContain('id: "analytics" as const');
    expect(dashboardSrc).toContain("<Tabs");
    expect(dashboardSrc).toContain("<Usage");
    expect(dashboardSrc).toContain("<LiveAccountOverview");
  });

  it("arranges McpConfigPanel (4 cols) and wide TelegramConfigPanel (8 cols) evenly in a 12-col cockpit", () => {
    expect(dashboardSrc).toContain("xl:grid-cols-12");
    expect(dashboardSrc).toContain("items-stretch");
    expect(dashboardSrc).toContain("xl:col-span-4");
    expect(dashboardSrc).toContain("xl:col-span-8");
    expect(dashboardSrc).toContain('<McpConfigPanel onConnected={handleRefresh} className="h-full" />');
    expect(dashboardSrc).toContain('<TelegramConfigPanel layout="wide" className="h-full" />');
    expect(dashboardSrc.indexOf("<McpConfigPanel")).toBeLessThan(
      dashboardSrc.indexOf("<TelegramConfigPanel"),
    );
  });

  it("hydrates existing server config from /api/mt5/config in both McpConfigPanel and TelegramConfigPanel", () => {
    expect(telegramSrc).toContain('fetch("/api/mt5/config"');
    expect(telegramSrc).toContain("resolveHydratedTelegramConfig");
    expect(mcpSrc).toContain('fetch("/api/mt5/config"');
    expect(mcpSrc).toContain("resolveHydratedMcpConfig");
  });

  it("has zero Auto-Signal Dispatcher Engine code or endpoints remaining", () => {
    expect(telegramSrc).not.toMatch(/autoSignal|dispatch-signal|Auto-Signal/i);
    expect(existsSync(join(process.cwd(), "lib/signals/dispatcher.ts"))).toBe(false);
    expect(existsSync(join(process.cwd(), "lib/signals/config.ts"))).toBe(false);
    expect(existsSync(join(process.cwd(), "app/api/telegram/dispatch-signal/route.ts"))).toBe(false);
  });
});
