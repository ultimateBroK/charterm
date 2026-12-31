import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";
import { StatusBar } from "./status-bar";
import { I18nProvider } from "@/lib/i18n";
import { calculateRiskGuard, RISK_GUARD_PRESETS } from "@/lib/mt5/risk-calc";
import type { Mt5AccountSummary } from "@/lib/mt5/types";

describe("App Shell PanelUI compliance", () => {
  it("renders StatusBar telemetry tape without Terminal v2.4 or duplicate ⌘K", () => {
    const html = renderToString(
      <I18nProvider locale="en">
        <StatusBar sessionName="London" spreadPip={1.2} />
      </I18nProvider>,
    );
    expect(html).toContain('data-slot="badge"');
    expect(html).toContain("h-7");
    expect(html).toContain("VN");
    expect(html).not.toContain("bg-card/55");
    expect(html).toContain("London");
    expect(html).toContain("1.2 pip");
    expect(html).not.toContain("Terminal v2.4");
    expect(html).not.toContain("Open Command Palette");
    expect(html).not.toContain("⌘K");
  });

  it("renders StatusBar live Risk Shield meter, active killzone tag, and closed market state", () => {
    const account: Mt5AccountSummary = {
      login: 123456,
      name: "Demo Account",
      broker: "Goat Funded Trader",
      server: "GoatFundedTrader-Server",
      balance: 10000,
      equity: 10200,
      margin: 0,
      freeMargin: 10200,
      marginLevel: 0,
      floatingProfit: 200,
      currency: "USD",
      leverage: 100,
      isLive: false,
      lastUpdated: new Date().toISOString(),
    };
    const risk = calculateRiskGuard(account, [], [], RISK_GUARD_PRESETS.goat_p1, "en");

    const openHtml = renderToString(
      <I18nProvider locale="en">
        <StatusBar
          risk={risk}
          sessionName="London · NY"
          activeKillzone="London Open"
        />
      </I18nProvider>,
    ).replace(/<!--.*?-->/g, "");
    expect(openHtml).toContain('data-slot="risk-buffer-meter"');
    expect(openHtml).toContain(`${risk.daily.remainingInR.toFixed(1)}R`);
    expect(openHtml).toContain('data-slot="status-killzone-tag"');
    expect(openHtml).toContain("Killzone");
    expect(openHtml).toContain("Drawdown");
    expect(openHtml).toContain("100%");
    expect(openHtml).toContain("left");

    const closedHtml = renderToString(
      <I18nProvider locale="vi">
        <StatusBar
          sessionName="Đã Đóng Cửa"
          isMarketClosed
          reopenCountdown="12h 30p"
          activeKillzone="London Open"
        />
      </I18nProvider>,
    ).replace(/<!--.*?-->/g, "");
    expect(closedHtml).toContain("Đã Đóng Cửa");
    expect(closedHtml).toContain("12h 30p");
    expect(closedHtml).not.toContain('data-slot="status-killzone-tag"');
  });

  it("CommandBar uses PanelUI semantic tokens and interactive Search dialog trigger", () => {
    const src = readFileSync(
      join(process.cwd(), "components/shell/command-bar.tsx"),
      "utf8",
    );
    expect(src).not.toContain("amber-500");
    expect(src).not.toContain("zinc-900");
    expect(src).toContain("@/components/panelui/badge");
    expect(src).toContain("SearchIcon");
    expect(src).toContain('aria-haspopup="dialog"');
  });

  it("CommandPalette uses PanelUI Command without hardcoded #030405", () => {
    const src = readFileSync(
      join(process.cwd(), "components/terminal/command-palette.tsx"),
      "utf8",
    );
    expect(src).toContain("@/components/panelui/command");
    expect(src).not.toContain("#030405");
  });

  it("DeskShell imports PanelUI Sheet, keeps ⌘K solely on CommandBar, keeps CommandPalette mounted for animations, and embeds RailNav dock", () => {
    const src = readFileSync(
      join(process.cwd(), "components/shell/desk-shell.tsx"),
      "utf8",
    );
    expect(src).toContain("@/components/panelui/sheet");
    expect(src).not.toContain("@/components/ui/sheet");
    expect(src).toContain("<RailNav embedded />");
    expect(src).toContain("<CommandPalette");
    expect(src).not.toContain("{commandPaletteOpen &&");
    expect(src).not.toContain("NavRail.Provider");
    const statusBarBlock = src.slice(src.indexOf("<StatusBar"), src.indexOf("<MobileBottomNav"));
    expect(statusBarBlock).not.toContain("onOpenCommandPalette");
  });

  it("uses synchronized flex-width resize and GPU chart layout-glide for Trading Cockpit, ChartSettingsDialog, and inspection sheets", () => {
    const deskShellSrc = readFileSync(
      join(process.cwd(), "components/shell/desk-shell.tsx"),
      "utf8",
    );
    expect(deskShellSrc).toContain('data-cockpit-door="right"');
    expect(deskShellSrc).toContain('data-cockpit-panel="right"');
    expect(deskShellSrc).toContain('data-chat-expanded={isChatExpanded}');
    expect(deskShellSrc).toContain('w-[27rem] 2xl:w-[29rem]');
    expect(deskShellSrc).toContain('w-[26.625rem] 2xl:w-[28.625rem]');
    expect(deskShellSrc).toContain('onSpaceChange={handleCockpitSpaceChange}');
    expect(deskShellSrc).toContain("cubic-bezier(0.32,0.72,0,1)");
    expect(deskShellSrc).toContain("transition-[width]");
    expect(deskShellSrc).toContain("notifyChartLayoutGlide");
    expect(deskShellSrc).toContain("notifyChartLayoutGlideEnd");
    expect(deskShellSrc).toContain('mode: "resize-track"');

    const chartSettingsSrc = readFileSync(
      join(process.cwd(), "components/desk/chart-settings-dialog.tsx"),
      "utf8",
    );
    expect(chartSettingsSrc).toContain('<Sheet side="right"');
    expect(chartSettingsSrc).toContain('data-chart-settings-door="right"');

    const shadowDialogSrc = readFileSync(
      join(process.cwd(), "components/portfolio/shadow-trade-inspection-dialog.tsx"),
      "utf8",
    );
    const shadowContentBlock = shadowDialogSrc.slice(
      shadowDialogSrc.indexOf("<Sheet.Content"),
      shadowDialogSrc.indexOf("<Sheet.Title"),
    );
    expect(shadowContentBlock).toContain("blur={false}");
    expect(shadowContentBlock).not.toContain("transition-all");

    const reviewDialogSrc = readFileSync(
      join(process.cwd(), "components/desk/trade-chart-review-dialog.tsx"),
      "utf8",
    );
    const reviewContentBlock = reviewDialogSrc.slice(
      reviewDialogSrc.indexOf("<Sheet.Content"),
      reviewDialogSrc.indexOf("<Sheet.Header"),
    );
    expect(reviewContentBlock).toContain("blur={false}");
    expect(reviewContentBlock).not.toContain("transition-all");
  });

  it("RailNav auto-closes dock and submenu on navigation without stale hover/press reopening", () => {
    const src = readFileSync(
      join(process.cwd(), "components/shell/rail-nav.tsx"),
      "utf8",
    );
    expect(src).toContain('from "motion/react"');
    expect(src).toContain("useReducedMotion");
    expect(src).toContain("initial={false}");
    expect(src).toContain("rounded-2xl");
    expect(src).toContain("ring-1 ring-foreground/[0.14]");
    expect(src).not.toContain("border border-border-strong/80");
    expect(src).toContain("[dismissAfterNavigation, pathname, searchStr]");
    expect(src).toContain("event.preventBaseUIHandler?.()");
    expect(src).toContain("inert={!isRevealed}");
    expect(src).toContain("suppressOpenUntilRef");
    expect(src).toContain("document.activeElement.blur()");
    expect(src).toContain("opacity: { duration: 0 }");
    expect(src).toContain("backdrop-blur-lg");
    expect(src).toContain("before:-bottom-3");
    expect(src).toContain("inset-0 flex items-center justify-center origin-center");
    expect(src).toContain("pinGhostRef");
    expect(src).toContain("handleRevealAnimRef");
    expect(src).toContain("suppressOpenUntilRef.current = Date.now() + 420");
    expect(src).toContain("[&_[data-slot=navigation-menu-label]]:transition-none!");
    expect(src).toContain('DOCK_TRANSITION_EASE = "cubic-bezier(0.32, 0.72, 0, 1)"');
    expect(src).toContain("setManualOpen(true)");
    expect(src).not.toContain('ref={pinGlideLayerRef} className="will-change-transform"');
    expect(src).not.toContain("Math.max(pending.fromRect.height / toRect.height, 1.06)");
  });

  it("keeps SSR initial state deterministic and dispatches cockpit glide outside setIsSidebarCollapsed updater", () => {
    const deskShellSrc = readFileSync(
      join(process.cwd(), "components/shell/desk-shell.tsx"),
      "utf8",
    );
    const updaterIdx = deskShellSrc.indexOf("setIsSidebarCollapsed((prev)");
    expect(updaterIdx).toBe(-1);

    const refreshHookSrc = readFileSync(
      join(process.cwd(), "lib/mt5/use-mt5-auto-refresh.ts"),
      "utf8",
    );
    expect(refreshHookSrc).toContain("useState<number>(DEFAULT_AUTO_REFRESH_SEC)");
    expect(refreshHookSrc).not.toContain("useState<number>(getStoredRefreshSec)");

    const terminalCanvasSrc = readFileSync(
      join(process.cwd(), "components/panels/terminal-canvas.tsx"),
      "utf8",
    );
    expect(terminalCanvasSrc).toContain("useState<TradeOverlayConfig>(DEFAULT_TRADE_OVERLAY_CONFIG)");
    expect(terminalCanvasSrc).not.toContain("useState<TradeOverlayConfig>(() => loadTradeOverlayPrefs())");

    const bottomDockSrc = readFileSync(
      join(process.cwd(), "components/panels/terminal-canvas/terminal-bottom-dock.tsx"),
      "utf8",
    );
    expect(bottomDockSrc).toContain('useState<PositionsViewMode>("deck")');
    expect(bottomDockSrc).not.toContain("useState<PositionsViewMode>(() =>");
    expect(bottomDockSrc).not.toContain("useState(() => Date.now())");
  });

  it("mounts GPU PageTransitionStage and RouteProgressBar in DeskShell without View Transition WebGL readback", () => {
    const deskShellSrc = readFileSync(
      join(process.cwd(), "components/shell/desk-shell.tsx"),
      "utf8",
    );
    expect(deskShellSrc).toContain("PageTransitionStage");
    expect(deskShellSrc).toContain("RouteProgressBar");
    expect(deskShellSrc).not.toContain("startViewTransition");

    const cssSrc = readFileSync(join(process.cwd(), "src/globals.css"), "utf8");
    expect(cssSrc).toContain("@keyframes charterm-page-enter-right");
    expect(cssSrc).toContain("@keyframes charterm-page-enter-left");
    expect(cssSrc).toContain("@keyframes charterm-subtab-enter-right");
    expect(cssSrc).toContain("@keyframes charterm-subtab-enter-left");
  });

  it("coordinates zero-delay live-resize for dock collapse and smooth animated fullscreen chart", () => {
    const deskShellSrc = readFileSync(
      join(process.cwd(), "components/shell/desk-shell.tsx"),
      "utf8",
    );
    expect(deskShellSrc).toContain("useDeskChartFullscreen");
    expect(deskShellSrc).toContain('data-chart-fullscreen');

    const terminalCanvasSrc = readFileSync(
      join(process.cwd(), "components/panels/terminal-canvas.tsx"),
      "utf8",
    );
    const terminalLayoutSrc = readFileSync(
      join(process.cwd(), "components/panels/terminal-canvas/use-terminal-layout.ts"),
      "utf8",
    );
    expect(terminalLayoutSrc).toContain('mode: "live-resize"');
    expect(terminalLayoutSrc).toContain('mode: "snap-crisp"');
    expect(terminalLayoutSrc).toContain("{ chart: 81, bottom: 19 }");
    expect(terminalLayoutSrc).toContain("syncMeasuredDefaultDockPx");
    expect(terminalLayoutSrc).toContain("runSmoothPanelGlide");
    expect(terminalCanvasSrc).toContain('data-slot="terminal-chart-fullscreen-host"');
    expect(terminalCanvasSrc).toContain("useDeskChartFullscreen");
    expect(terminalCanvasSrc).toContain("toggleChartFullscreen");
    expect(terminalCanvasSrc).toContain('defaultSize="81%"');
    expect(terminalCanvasSrc).toContain('defaultSize="19%"');
    expect(terminalCanvasSrc).toContain("disabled={isHandleLocked}");
    expect(terminalCanvasSrc).toContain('data-slot="mobile-dock-grip"');

    const bottomDockSrc = readFileSync(
      join(process.cwd(), "components/panels/terminal-canvas/terminal-bottom-dock.tsx"),
      "utf8",
    );
    const telemetry = readFileSync(
      join(process.cwd(), "components/panels/terminal-canvas/dock-desktop-telemetry.tsx"),
      "utf8",
    );
    expect(telemetry).toContain('data-slot="dock-height-lock-indicator"');
    expect(bottomDockSrc).toContain("onMeasuredDefaultHeightChange");

    const openPosSrc = readFileSync(
      join(process.cwd(), "components/mt5/open-positions-table.tsx"),
      "utf8",
    );
    expect(openPosSrc).toContain('data-dock-probe="true"');
    expect(openPosSrc).toContain("overflow-y-auto");

    const auroraResizeGlideSrc = readFileSync(
      join(process.cwd(), "packages/react/src/use-aurora-resize-glide.ts"),
      "utf8",
    );
    expect(auroraResizeGlideSrc).toContain('detail.mode === "live-resize" || detail.axis === "y"');
    expect(auroraResizeGlideSrc).toContain('detail.mode === "snap-crisp"');
    expect(auroraResizeGlideSrc).toContain("scaleLayoutGlideDetail");
    expect(auroraResizeGlideSrc).toContain("shouldShrinkBacking");

    const auroraRenderLoopSrc = readFileSync(
      join(process.cwd(), "packages/react/src/use-aurora-render-loop.ts"),
      "utf8",
    );
    expect(auroraRenderLoopSrc).toContain("lastRenderedScalesDimsRef");

    expect(terminalCanvasSrc).toContain("layoutGlideScale={getPane0GlideScale}");
    expect(terminalCanvasSrc).toContain("layoutGlideScale={getPane1GlideScale}");

    const terminalChartPaneSrc = readFileSync(
      join(process.cwd(), "components/panels/terminal-canvas/terminal-chart-pane.tsx"),
      "utf8",
    );
    expect(terminalChartPaneSrc).toContain("layoutGlideScale={layoutGlideScale}");

    const hostAuroraChartSrc = readFileSync(
      join(process.cwd(), "components/charts/aurora-chart.tsx"),
      "utf8",
    );
    expect(hostAuroraChartSrc).toMatch(/useAuroraChartController\(\{\s*\.\.\.props,/);
    const controller = readFileSync(
      join(process.cwd(), "packages/react/src/aurora-chart.tsx"), "utf8",
    );
    expect(controller).toContain("layoutGlideScale");

    expect(deskShellSrc).not.toContain('data-shell-chrome="pinned-nav-dock-bay"');
    const railNavSrc = readFileSync(
      join(process.cwd(), "components/shell/rail-nav.tsx"),
      "utf8",
    );
    expect(railNavSrc).toContain("isInlinePinned");
    expect(railNavSrc).toContain("isUnpinning");
    expect(railNavSrc).toContain("pinGlideLayerRef");
    expect(railNavSrc).toContain('positionerClassName="drop-shadow-none"');

    const statusBarSrc = readFileSync(
      join(process.cwd(), "components/shell/status-bar.tsx"),
      "utf8",
    );
    expect(statusBarSrc).toContain("data-pinned=true");
    expect(statusBarSrc).toContain('data-slot="status-bar-backdrop"');
    expect(statusBarSrc).toContain("notifyChartLayoutGlideEnd");

    const cssSrc = readFileSync(join(process.cwd(), "src/globals.css"), "utf8");
    expect(cssSrc).toContain('main[data-chart-fullscreen="true"]');
    expect(cssSrc).toContain('[data-shell-middle-row][data-chart-fullscreen="true"]');
    expect(deskShellSrc).toContain('data-shell-middle-row');
    expect(terminalCanvasSrc).not.toContain('fixed z-[45] overflow-hidden border border-border/80');
  });
});
