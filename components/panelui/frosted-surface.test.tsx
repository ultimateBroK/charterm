import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";
import { Card } from "./card";
import { Dialog } from "./dialog";
import {
  ToolGroupContent,
  ToolGroupRoot,
  ToolGroupTrigger,
} from "@/components/assistant-ui/tool-group";
import { I18nProvider } from "@/lib/i18n";
import { LevelsPanel } from "@/toolkit/forex/panels/levels-panel";
import {
  FROSTED_CARD_SURFACE,
  FROSTED_CHART_HUD_CARD,
  FROSTED_COCKPIT_ISLAND,
  FROSTED_DOCK_SURFACE,
  FROSTED_GLASS_FILL,
  FROSTED_INSET_PANEL_SURFACE,
  FROSTED_INSET_SHELL_SURFACE,
  FROSTED_NAVRAIL_FLYOUT_SURFACE,
  FROSTED_PANEL_CARD,
  FROSTED_PANEL_CARD_ACTIVE,
  FROSTED_PANEL_CARD_BULL_ACTIVE,
  FROSTED_PANEL_CARD_INTERACTIVE,
  FROSTED_PANEL_CARD_TINTED,
  FROSTED_PANEL_CHIP,
  FROSTED_PANEL_CHIP_ACTIVE,
  FROSTED_PANEL_CHROME,
  FROSTED_PANEL_SUBCARD,
  FROSTED_POPOVER_SURFACE,
  FROSTED_TOOLTIP_SURFACE,
  FROSTED_TS_CHART_TOOLTIP_VARS,
  FROSTED_WINDOW_SURFACE,
  frostedSurfaceVariants,
} from "./frosted-surface";

const SHARED_OVERLAY_PRIMITIVES = [
  "components/panelui/dialog.tsx",
  "components/panelui/alert-dialog.tsx",
  "components/panelui/sheet.tsx",
  "components/panelui/command.tsx",
  "components/panelui/menu.tsx",
  "components/panelui/select.tsx",
  "components/panelui/combobox.tsx",
  "components/panelui/navigation-menu.tsx",
  "components/panelui/tooltip.tsx",
  "components/panelui/toast/index.tsx",
  "components/panelui/usage.tsx",
  "components/panelui/avatar.tsx",
  "components/panelui/inspector.tsx",
  "components/panelui/popover.tsx",
  "components/panelui/card.tsx",
  "components/panelui/tilt-card.tsx",
  "components/panelui/frame.tsx",
  "components/panelui/choice-cards.tsx",
  "components/panelui/dot-matrix.tsx",
  "components/panelui/image-viewer/index.tsx",
  "components/panelui/nav-rail/index.tsx",
  "components/panelui/toolbar.tsx",
  "components/panelui/kpi.tsx",
  "components/panelui/pagination/index.tsx",
  "components/panelui/line-chart/index.tsx",
  "components/panelui/area-chart.tsx",
  "components/panelui/bar-chart.tsx",
  "components/panelui/mirror-area-chart/index.tsx",
  "components/panelui/radar-chart/index.tsx",
  "components/panelui/heatmap-chart/index.tsx",
  "components/panelui/candlestick-chart/index.tsx",
  "components/gauge/tooltip.tsx",
  "components/shell/rail-nav.tsx",
] as const;

const CONSUMER_FROSTED_SURFACE_FILES = [
  "components/desk/orb/orb-indicator-hud.tsx",
  "components/desk/mtf-hud.tsx",
  "components/desk/trend-signals-hud.tsx",
  "components/desk/chart-indicator-legend.tsx",
  "components/panels/terminal-canvas/replay-toolbar.tsx",
  "components/panels/terminal-canvas/terminal-chart-position-hud.tsx",
  "components/panels/terminal-canvas/terminal-bottom-dock.tsx",
  "components/charts/desk-chart-frame.tsx",
  "components/charts/aurora/drawing-toolbar.tsx",
  "components/charts/aurora/drawing-inspector-popovers.tsx",
  "components/desk/trade-journal-page.tsx",
  "components/desk/correlation-panel.tsx",
  "components/desk/session-timeline.tsx",
  "components/mt5/history-trades-table.tsx",
  "components/mt5/mt5-dashboard.tsx",
  "components/shell/desk-shell.tsx",
  "components/shell/context-rail.tsx",
  "components/shell/challenge-meters.tsx",
  "components/shell/context-rail/session-cockpit-card.tsx",
  "components/shell/context-rail/propr-order-space.tsx",
  "components/shell/command-bar.tsx",
  "components/assistant-ui/tool-group.tsx",
  "components/assistant-ui/composer-queue.tsx",
  "toolkit/forex/propr-render.tsx",
  "toolkit/forex/trading-tool-renders.tsx",
] as const;

const CONSUMER_WINDOW_FILES = [
  "components/layout/settings-sheet.tsx",
  "components/settings/settings-shell.tsx",
  "components/desk/chart-settings-dialog.tsx",
  "components/portfolio/shadow-trade-inspection-dialog.tsx",
  "components/desk/trade-chart-review-dialog.tsx",
  "components/desk/desk-symbol-picker.tsx",
  "components/blog/blog-article-shell.tsx",
  "components/layout/chat-drawer.tsx",
  "components/shell/desk-shell.tsx",
  "components/desk/timeframe-bar.tsx",
  "components/portfolio/prop-buffer-cell.tsx",
  "components/charts/chart-market-status-badge.tsx",
] as const;

describe("Shared frosted-glass window surface framework", () => {
  it("defines --window-frosted-shadow and --popover-frosted-shadow across all 4 theme scopes in src/globals.css", () => {
    const css = readFileSync(join(process.cwd(), "src/globals.css"), "utf8");
    const windowMatches = css.match(/--window-frosted-shadow:/g) ?? [];
    const popoverMatches = css.match(/--popover-frosted-shadow:/g) ?? [];
    expect(windowMatches.length).toBe(4);
    expect(popoverMatches.length).toBe(4);
  });

  it("exports semantic frosted surface tokens and tv() helper without legacy glass-* names", () => {
    const tokens = [
      FROSTED_DOCK_SURFACE,
      FROSTED_COCKPIT_ISLAND,
      FROSTED_CHART_HUD_CARD,
      FROSTED_CARD_SURFACE,
      FROSTED_GLASS_FILL,
      FROSTED_NAVRAIL_FLYOUT_SURFACE,
      FROSTED_WINDOW_SURFACE,
      FROSTED_INSET_SHELL_SURFACE,
      FROSTED_INSET_PANEL_SURFACE,
      FROSTED_POPOVER_SURFACE,
      FROSTED_TOOLTIP_SURFACE,
      FROSTED_PANEL_CHROME,
      FROSTED_PANEL_CARD,
      FROSTED_PANEL_SUBCARD,
      FROSTED_PANEL_CARD_INTERACTIVE,
      FROSTED_PANEL_CARD_ACTIVE,
      FROSTED_PANEL_CARD_BULL_ACTIVE,
      FROSTED_PANEL_CARD_TINTED,
      FROSTED_PANEL_CHIP,
      FROSTED_PANEL_CHIP_ACTIVE,
      FROSTED_TS_CHART_TOOLTIP_VARS,
    ];
    for (const token of tokens) {
      expect(token.length).toBeGreaterThan(0);
      expect(token).not.toMatch(/glass-surface|glass-inset|glass-elevated|liquid-glass/);
    }
    for (const dockMatched of [
      FROSTED_DOCK_SURFACE,
      FROSTED_CARD_SURFACE,
      FROSTED_GLASS_FILL,
      FROSTED_POPOVER_SURFACE,
      FROSTED_TOOLTIP_SURFACE,
    ]) {
      expect(dockMatched).toContain("bg-card/72 dark:bg-popover/68");
      expect(dockMatched).toContain("backdrop-blur-md");
      expect(dockMatched).toContain("backdrop-saturate-150");
    }
    expect(FROSTED_COCKPIT_ISLAND).toContain("backdrop-blur-md");
    expect(FROSTED_CHART_HUD_CARD).toContain("backdrop-blur-md");
    expect(FROSTED_WINDOW_SURFACE).toContain("frosted-host");
    expect(FROSTED_WINDOW_SURFACE).toContain("backdrop-blur-2xl");
    expect(FROSTED_CARD_SURFACE).toContain("frosted-card");
    expect(frostedSurfaceVariants({ tier: "dock" })).toContain("ring-border-strong/75");
    expect(frostedSurfaceVariants({ tier: "card" })).toContain("backdrop-blur-md");
    expect(frostedSurfaceVariants({ tier: "window" })).toContain("backdrop-blur-2xl");
    expect(frostedSurfaceVariants({ tier: "popover" })).toContain("var(--popover-frosted-shadow)");
    expect(frostedSurfaceVariants({ tier: "tooltip" })).toContain("backdrop-blur-md");

    for (const cardToken of [
      FROSTED_PANEL_CARD,
      FROSTED_PANEL_SUBCARD,
      FROSTED_PANEL_CARD_INTERACTIVE,
      FROSTED_PANEL_CARD_ACTIVE,
      FROSTED_PANEL_CARD_BULL_ACTIVE,
      FROSTED_PANEL_CARD_TINTED,
      FROSTED_PANEL_CHIP,
      FROSTED_PANEL_CHIP_ACTIVE,
    ]) {
      expect(cardToken).toContain("backdrop-blur-none");
      expect(cardToken).toContain("dark:bg-");
    }
  });

  it("wires every shared PanelUI and UI window/overlay primitive to frosted-surface", () => {
    for (const rel of SHARED_OVERLAY_PRIMITIVES) {
      const src = readFileSync(join(process.cwd(), rel), "utf8");
      expect(src, `${rel} must import @/components/panelui/frosted-surface`).toContain(
        "@/components/panelui/frosted-surface",
      );
    }
  });

  it("renders Card and Dialog.Content inset and plain variants with unified dock frosted surface classes", () => {
    const cardHtml = renderToString(
      <Card>
        <Card.Header>
          <Card.Title>Frosted Card</Card.Title>
        </Card.Header>
        <Card.Content>Body</Card.Content>
      </Card>,
    );
    expect(cardHtml).toContain("bg-card/72");
    expect(cardHtml).toContain("dark:bg-popover/68");
    expect(cardHtml).toContain("backdrop-blur-md");
    expect(cardHtml).toContain("backdrop-saturate-150");

    const insetHtml = renderToString(
      <Dialog>
        <Dialog.Content inline variant="inset">
          <Dialog.Header title="Inset Frosted" />
          <Dialog.Body>Body</Dialog.Body>
        </Dialog.Content>
      </Dialog>,
    );
    expect(insetHtml).toContain("dark:bg-black/72");
    expect(insetHtml).toContain("backdrop-blur-2xl");
    expect(insetHtml).toContain("backdrop-saturate-150");
    expect(insetHtml).toContain("var(--window-frosted-shadow)");

    const plainHtml = renderToString(
      <Dialog>
        <Dialog.Content inline variant="plain">
          <Dialog.Header title="Plain Frosted" />
          <Dialog.Body>Body</Dialog.Body>
        </Dialog.Content>
      </Dialog>,
    );
    expect(plainHtml).toContain("bg-card/90");
    expect(plainHtml).toContain("dark:bg-black/72");
    expect(plainHtml).toContain("backdrop-blur-2xl");
    expect(plainHtml).toContain("backdrop-saturate-150");
    expect(plainHtml).toContain("var(--window-frosted-shadow)");
    expect(plainHtml).toContain("dark:shadow-none");
  });

  it("ensures Toast does not override FROSTED_POPOVER_SURFACE with opaque bg-card/96", () => {
    const toastSrc = readFileSync(
      join(process.cwd(), "components/panelui/toast/index.tsx"),
      "utf8",
    );
    expect(toastSrc).not.toContain("bg-card/96");
    expect(toastSrc).not.toContain("dark:bg-popover/96");
  });

  it("wires inner-card frosted surface tokens in ChartSettingsDialog", () => {
    const src = readFileSync(
      join(process.cwd(), "components/desk/chart-settings-dialog.tsx"),
      "utf8",
    );
    expect(src).toContain("@/components/panelui/frosted-surface");
  });

  it("keeps forex levels as flat rows without nested card backgrounds", () => {
    const html = renderToString(
      <I18nProvider locale="en">
        <LevelsPanel
          decimals={2}
          atr={{ value: 1.25 }}
          supports={[98.5]}
          resistances={[101.5]}
          pivot={{ method: "fib", pivot: 100, r1: 101, r2: 102, r3: 103, s1: 99, s2: 98, s3: 97 }}
        />
      </I18nProvider>,
    );
    expect(html).toContain('data-slot="forex-levels"');
    expect(html).toContain("1.25");
    expect(html).toContain("98.50");
    expect(html).toContain("101.50");
    expect(html).toContain("100.00");
    expect(html).not.toMatch(/frosted-card|backdrop-blur|bg-(?:card|popover|background)\b/);
  });

  it("keeps account and news sections flat inside the shared context rail", () => {
    for (const file of ["account-cockpit-card", "news-radar-card"]) {
      const src = readFileSync(join(process.cwd(), `components/shell/context-rail/${file}.tsx`), "utf8");
      const section = src.match(/<section className="([^"]+)"/)?.[1];
      expect(section).toContain("text-card-foreground");
      expect(section).not.toMatch(/bg-|backdrop-blur|shadow-/);
    }
  });

  it("wires consumer HUDs, cards, and toolkit panels to frosted-surface tokens without opaque overrides", () => {
    const prefixedInterpolationRe = /:[^{}\s`]*\$\{FROSTED_/;
    for (const rel of [...SHARED_OVERLAY_PRIMITIVES, ...CONSUMER_FROSTED_SURFACE_FILES]) {
      const src = readFileSync(join(process.cwd(), rel), "utf8");
      expect(src, `${rel} must import @/components/panelui/frosted-surface`).toContain(
        "@/components/panelui/frosted-surface",
      );
      expect(
        prefixedInterpolationRe.test(src),
        `${rel} must never prefix a multi-class FROSTED_* constant with a Tailwind variant`,
      ).toBe(false);
    }

    const ghostGroupHtml = renderToString(
      <I18nProvider locale="en">
        <ToolGroupRoot variant="ghost">
          <ToolGroupTrigger count={2} />
          <ToolGroupContent>Body</ToolGroupContent>
        </ToolGroupRoot>
      </I18nProvider>,
    );
    expect(ghostGroupHtml).not.toContain("frosted-card");
    expect(ghostGroupHtml).not.toContain("bg-card/72");

    const outlineGroupHtml = renderToString(
      <I18nProvider locale="en">
        <ToolGroupRoot variant="outline">
          <ToolGroupTrigger count={2} />
          <ToolGroupContent>Body</ToolGroupContent>
        </ToolGroupRoot>
      </I18nProvider>,
    );
    expect(outlineGroupHtml).toContain("frosted-card");
    expect(outlineGroupHtml).toContain("rounded-xl");
    expect(outlineGroupHtml).toContain("bg-card/72");

    const lineChartSrc = readFileSync(
      join(process.cwd(), "components/panelui/line-chart/index.tsx"),
      "utf8",
    );
    expect(lineChartSrc).toContain("FROSTED_TS_CHART_TOOLTIP_VARS");
    expect(lineChartSrc).not.toContain("[--ts-chart-tooltip-background:var(--popover)]");

    const threadListSrc = readFileSync(
      join(process.cwd(), "components/assistant-ui/thread-list.tsx"),
      "utf8",
    );
    expect(threadListSrc).toContain("backdrop-blur-md");
    expect(threadListSrc).not.toContain("bg-card/95");
  });

  it("contains zero manual duplicated frosted-window strings or opaque bg-popover/bg-background overrides on overlay tags in consumer windows", () => {
    const manualGlassPattern =
      /bg-card\/78 dark:bg-popover\/72 backdrop-blur-xl backdrop-saturate-150/;
    const manualMenuGlassPattern =
      /bg-card\/72 dark:bg-popover\/68 backdrop-blur-md backdrop-saturate-150/;
    const overlayTagRe =
      /<(?:Sheet\.Content|Dialog\.Content|PopoverContent|HoverCardContent|Menu\.Content)\b[\s\S]*?>/g;

    for (const rel of CONSUMER_WINDOW_FILES) {
      const src = readFileSync(join(process.cwd(), rel), "utf8");
      expect(
        manualGlassPattern.test(src),
        `${rel} must inherit frosted glass from primitive instead of duplicating window classes`,
      ).toBe(false);
      expect(
        /dark:bg-black\/(?:88|95)/.test(src),
        `${rel} must inherit AMOLED glass window background from FROSTED_WINDOW_SURFACE`,
      ).toBe(false);
      expect(
        manualMenuGlassPattern.test(src),
        `${rel} must inherit frosted glass from Menu primitive instead of duplicating menu classes`,
      ).toBe(false);
      for (const tag of src.match(overlayTagRe) ?? []) {
        expect(
          /\b(?:bg-popover|bg-background)(?:\s|"|'|`|\/95)/.test(tag),
          `${rel} overlay tag must not override primitive with opaque background: ${tag.slice(0, 120)}`,
        ).toBe(false);
      }
    }

    const bottomDockSrc = readFileSync(
      join(process.cwd(), "components/panels/terminal-canvas/terminal-bottom-dock.tsx"),
      "utf8",
    );
    expect(bottomDockSrc).toContain("FROSTED_COCKPIT_ISLAND");
    expect(bottomDockSrc).toContain("FROSTED_PANEL_CARD_INTERACTIVE");

    const cockpitSrc = readFileSync(
      join(process.cwd(), "components/shell/context-rail.tsx"),
      "utf8",
    );
    expect(cockpitSrc).toContain("FROSTED_COCKPIT_ISLAND");
    expect(cockpitSrc).toContain("FROSTED_PANEL_SUBCARD");

    const statusBarSrc = readFileSync(
      join(process.cwd(), "components/shell/status-bar.tsx"),
      "utf8",
    );
    expect(statusBarSrc).toContain("backdrop-blur-xl");
    expect(statusBarSrc).toContain("backdrop-saturate-150");
    expect(statusBarSrc).toContain("dark:bg-black/95");

    const commandBarSrc = readFileSync(
      join(process.cwd(), "components/shell/command-bar.tsx"),
      "utf8",
    );
    expect(commandBarSrc).toContain("dark:bg-black/95");
    expect(FROSTED_COCKPIT_ISLAND).toContain("dark:bg-black");
    expect(FROSTED_PANEL_CARD).toContain("dark:bg-white/[0.028]");
    expect(FROSTED_PANEL_SUBCARD).toContain("dark:bg-white/[0.022]");
  });
});
