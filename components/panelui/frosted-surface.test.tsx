import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";
import { Dialog } from "./dialog";
import {
  FROSTED_GLASS_FILL,
  FROSTED_INSET_PANEL_SURFACE,
  FROSTED_INSET_SHELL_SURFACE,
  FROSTED_PANEL_CARD,
  FROSTED_PANEL_CARD_ACTIVE,
  FROSTED_PANEL_CARD_BULL_ACTIVE,
  FROSTED_PANEL_CARD_INTERACTIVE,
  FROSTED_PANEL_CARD_TINTED,
  FROSTED_PANEL_CHIP,
  FROSTED_PANEL_CHIP_ACTIVE,
  FROSTED_PANEL_CHROME,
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
  "components/ui/popover.tsx",
  "components/ui/hover-card.tsx",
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
  "components/desk/chart-template-button.tsx",
  "components/desk/timeframe-bar.tsx",
  "components/portfolio/prop-buffer-cell.tsx",
  "components/charts/chart-market-status-badge.tsx",
] as const;

describe("Shared frosted-glass window surface framework", () => {
  it("defines --window-frosted-shadow and --popover-frosted-shadow across all 4 theme scopes in app/globals.css", () => {
    const css = readFileSync(join(process.cwd(), "app/globals.css"), "utf8");
    const windowMatches = css.match(/--window-frosted-shadow:/g) ?? [];
    const popoverMatches = css.match(/--popover-frosted-shadow:/g) ?? [];
    expect(windowMatches.length).toBe(4);
    expect(popoverMatches.length).toBe(4);
  });

  it("exports semantic frosted surface tokens and tv() helper without legacy glass-* names", () => {
    const tokens = [
      FROSTED_GLASS_FILL,
      FROSTED_WINDOW_SURFACE,
      FROSTED_INSET_SHELL_SURFACE,
      FROSTED_INSET_PANEL_SURFACE,
      FROSTED_POPOVER_SURFACE,
      FROSTED_TOOLTIP_SURFACE,
      FROSTED_PANEL_CHROME,
      FROSTED_PANEL_CARD,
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
    expect(frostedSurfaceVariants({ tier: "window" })).toContain("backdrop-blur-2xl");
    expect(frostedSurfaceVariants({ tier: "popover" })).toContain("var(--popover-frosted-shadow)");
    expect(frostedSurfaceVariants({ tier: "tooltip" })).toContain("backdrop-blur-md");

    for (const cardToken of [
      FROSTED_PANEL_CARD,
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

  it("renders Dialog.Content inset and plain variants with frosted window surface classes", () => {
    const insetHtml = renderToString(
      <Dialog>
        <Dialog.Content inline variant="inset">
          <Dialog.Header title="Inset Frosted" />
          <Dialog.Body>Body</Dialog.Body>
        </Dialog.Content>
      </Dialog>,
    );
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
    expect(plainHtml).toContain("backdrop-blur-2xl");
    expect(plainHtml).toContain("backdrop-saturate-150");
    expect(plainHtml).toContain("var(--window-frosted-shadow)");
  });

  it("wires inner-card frosted surface tokens in ChartSettingsDialog and ChartTemplateButton", () => {
    for (const rel of [
      "components/desk/chart-settings-dialog.tsx",
      "components/desk/chart-template-button.tsx",
    ]) {
      const src = readFileSync(join(process.cwd(), rel), "utf8");
      expect(src).toContain("@/components/panelui/frosted-surface");
    }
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
  });
});
