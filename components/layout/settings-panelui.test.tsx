import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";
import { Tooltip } from "@/components/panelui/tooltip";
import { TooltipIconButton } from "@/components/assistant-ui/tooltip-icon-button";
import { I18nProvider } from "@/lib/i18n";
import { TradingSoundSection } from "./trading-sound-section";
import { DEFAULT_LAB_SETTINGS } from "@/lib/lab-settings";

describe("Sheets, Settings, and Tooltips PanelUI migration", () => {
  it("renders TooltipIconButton on PanelUI Tooltip without Radix asChild", () => {
    const html = renderToString(
      <Tooltip.Provider>
        <TooltipIconButton tooltip="Copy">
          <span>C</span>
        </TooltipIconButton>
      </Tooltip.Provider>,
    );
    expect(html).toContain("Copy");
    const src = readFileSync(
      join(process.cwd(), "components/assistant-ui/tooltip-icon-button.tsx"),
      "utf8",
    );
    expect(src).toContain("@/components/panelui/tooltip");
    expect(src).not.toContain("asChild");
  });

  it("renders TradingSoundSection using PanelUI Switch, Label, and Slider without glass-inset", () => {
    const html = renderToString(
      <I18nProvider locale="en">
        <TradingSoundSection settings={DEFAULT_LAB_SETTINGS} onChange={() => {}} />
      </I18nProvider>,
    );
    expect(html).toContain('role="switch"');
    expect(html).toContain('data-slot="slider"');
    expect(html).not.toContain("glass-inset");
    const soundSrc = readFileSync(
      join(process.cwd(), "components/layout/trading-sound-section.tsx"),
      "utf8",
    );
    expect(soundSrc).not.toContain('type="range"');
  });

  it("migrates all Sheet and ChartSettings callers away from legacy components/ui primitives", () => {
    const files = [
      "components/layout/settings-sheet.tsx",
      "components/layout/settings-sheet-body.tsx",
      "components/layout/chat-drawer.tsx",
      "components/layout/chat-workspace.tsx",
      "components/desk/trade-chart-review-dialog.tsx",
      "components/portfolio/shadow-trade-inspection-dialog.tsx",
      "components/desk/chart-settings-dialog.tsx",
    ];
    for (const rel of files) {
      const src = readFileSync(join(process.cwd(), rel), "utf8");
      expect(src).not.toMatch(/@\/components\/ui\/(sheet|label|tabs|switch|tooltip)/);
    }
  });
});
