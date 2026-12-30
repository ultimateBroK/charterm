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

  it("renders a single unified command header with bar Usage trigger and non-duplicated Usage block", () => {
    const usageCount = dashboardSrc.match(/<Usage[\s>]/g)?.length ?? 0;
    expect(usageCount).toBe(1);
    expect(dashboardSrc).toContain('variant="bar"');
    expect(dashboardSrc).toContain("compactFeedTag");
    expect(dashboardSrc).toContain('isSetupTab = tab.id === "integrations"');
    expect(dashboardSrc).toContain("<Menu.RadioGroup");
    expect(dashboardSrc).toContain("<Menu.RadioItem");
    expect(dashboardSrc).not.toContain('Menu.Content align="start" className="w-64 font-mono');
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
    expect(
      readFileSync(join(process.cwd(), "crates/charterm_server/src/lib.rs"), "utf8"),
    ).not.toContain("/api/telegram/dispatch-signal");
  });

  it("scopes all Portfolio tabs (Live Account, Trade Journal, Shadow & Biases, Gate Finance) and AccountSpine to unified AMOLED frosted obsidian surfaces in dark mode", () => {
    const css = readFileSync(join(process.cwd(), "src/globals.css"), "utf8");
    const portfolioSrc = readFileSync(
      join(process.cwd(), "components/portfolio/portfolio-quant-page.tsx"),
      "utf8",
    );
    const gateSrc = readFileSync(
      join(process.cwd(), "components/gate/gate-finance-dashboard.tsx"),
      "utf8",
    );
    expect(dashboardSrc).toContain('data-amoled-cards="true"');
    expect(portfolioSrc).toContain('data-amoled-cards="true"');
    expect(gateSrc).toContain('data-amoled-cards="true"');
    expect(css).toContain(".dark [data-amoled-cards]");
    expect(css).toContain("[data-config-card]");
    expect(css).toContain("backdrop-filter: blur(20px) saturate(150%);");
    expect(css).toContain("background-color: rgb(16 16 16 / 0.90);");
    expect(css).toContain('[data-slot="badge"][data-variant="secondary"]');
  });

  it("contains zero recharts or evilcharts imports across MT5 chart modules", () => {
    for (const rel of [
      "components/mt5/trading-overview/shared-constants.ts",
      "components/mt5/trading-overview/equity-hero-card.tsx",
      "components/mt5/trading-overview-card.tsx",
    ]) {
      const src = readFileSync(join(process.cwd(), rel), "utf8");
      expect(src).not.toMatch(/from\s+["']recharts["']/);
      expect(src).not.toContain("@/components/evilcharts/");
    }
  });
});
