import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";

import { I18nProvider } from "@/lib/i18n";
import { DEFAULT_LAB_SETTINGS } from "@/lib/lab-settings";
import { ThemeProvider } from "@/components/theme-provider";
import {
  resolveInitialDeck,
  searchSettingsIndex,
} from "./settings-types";
import { SettingsShell } from "./settings-shell";
import { SettingsSheet } from "@/components/layout/settings-sheet";
import { DeskDisplayDeck } from "./decks/desk-display-deck";
import { AiCopilotDeck } from "./decks/ai-copilot-deck";
import { AudioStudioDeck } from "./decks/audio-studio-deck";

function walkTsxFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...walkTsxFiles(full));
    } else if (full.endsWith(".tsx") && !full.endsWith(".test.tsx")) {
      out.push(full);
    }
  }
  return out;
}

describe("Charterm Settings Command Deck", () => {
  it("maps legacy SettingsTab and explicit defaultDeck accurately", () => {
    expect(resolveInitialDeck(undefined, "general")).toBe("desk");
    expect(resolveInitialDeck(undefined, "integrations")).toBe("mt5");
    expect(resolveInitialDeck("audio", "integrations")).toBe("audio");
    expect(resolveInitialDeck("telegram")).toBe("telegram");
  });

  it("searches settings across English and Vietnamese (with or without diacritics)", () => {
    expect(searchSettingsIndex("")).toEqual([]);
    expect(searchSettingsIndex("kokoro").some((r) => r.deck === "audio")).toBe(true);
    expect(searchSettingsIndex("telegram").some((r) => r.deck === "telegram")).toBe(true);
    expect(searchSettingsIndex("giao dien").some((r) => r.sectionId === "desk-appearance")).toBe(true);
    expect(searchSettingsIndex("cỡ chữ").some((r) => r.sectionId === "desk-text-scale")).toBe(true);
    expect(searchSettingsIndex("font size").some((r) => r.sectionId === "desk-text-scale")).toBe(true);
    expect(searchSettingsIndex("ngôn ngữ").some((r) => r.sectionId === "desk-language")).toBe(true);
    expect(searchSettingsIndex("api key").some((r) => r.deck === "ai")).toBe(true);
    expect(searchSettingsIndex("wav").some((r) => r.deck === "audio")).toBe(true);
    expect(searchSettingsIndex("zzzz-not-a-setting")).toEqual([]);
  });

  it("renders SettingsShell inline with search header, desktop rail, tablet bar, and mobile dock", () => {
    const html = renderToString(
      <ThemeProvider defaultTheme="dark">
        <I18nProvider locale="vi">
          <SettingsShell
            settings={DEFAULT_LAB_SETTINGS}
            onChange={() => {}}
            modelId="deepseek-flash"
            mode="inline"
            onClose={() => {}}
          />
        </I18nProvider>
      </ThemeProvider>,
    );
    expect(html).toContain('data-testid="settings-command-deck"');
    expect(html).toContain("Cài đặt");
    expect(html).not.toContain("Command Deck");
    expect(html).toContain("Desk &amp; Hiển thị");
    expect(html).toContain("Audio Studio");
    expect(html).toContain("MT5 Bridge");
    expect(html).toContain("Telegram Bot");
  });

  it("renders DeskDisplayDeck with Obsidian & Paper swatches and all 12 AI tools count", () => {
    const html = renderToString(
      <ThemeProvider defaultTheme="dark">
        <I18nProvider locale="en">
          <DeskDisplayDeck
            settings={DEFAULT_LAB_SETTINGS}
            onChange={() => {}}
            highlightedSection={null}
          />
        </I18nProvider>
      </ThemeProvider>,
    );
    expect(html).toContain("Propr API");
    expect(html).toMatch(/<button[^>]+aria-expanded="false"[^>]*>[^]*?Propr API/);
    expect(html).not.toContain('type="password"');
    expect(html).toContain("Emerald &amp; Crimson");
    expect(html).toContain("Emerald &amp; Amber");
    expect(html).toContain("Emerald &amp; Gold");
    expect(html).toContain("Deep Emerald &amp; Red");
    expect(html).toContain("Default");
    expect(html).toContain('data-setting-section="desk-text-scale"');
    expect(html).toContain("Text size");
    expect(html).toContain("Compact");
    expect(html).toContain("Standard");
    expect(html).toContain("Large");
    for (const scale of ["100%", "108%", "115%"]) expect(html).toContain(scale);
    expect(html).toContain("Assistant tools (12)");
  });

  it("renders AiCopilotDeck and AudioStudioDeck cleanly without raw range inputs", () => {
    const aiHtml = renderToString(
      <I18nProvider locale="en">
        <AiCopilotDeck
          settings={DEFAULT_LAB_SETTINGS}
          onChange={() => {}}
          modelId="deepseek-flash"
          highlightedSection={null}
        />
      </I18nProvider>,
    );
    expect(aiHtml).toContain("AI provider");
    expect(aiHtml).toContain("API Key");
    expect(aiHtml).toContain('role="switch"');

    const audioHtml = renderToString(
      <I18nProvider locale="en">
        <AudioStudioDeck
          settings={DEFAULT_LAB_SETTINGS}
          onChange={() => {}}
          highlightedSection={null}
        />
      </I18nProvider>,
    );
    expect(audioHtml).toContain('data-slot="slider"');
  });

  it("uses exclusively PanelUI primitives and semantic border tokens across all settings files", () => {
    const files = [
      ...walkTsxFiles(join(process.cwd(), "components/settings")),
      join(process.cwd(), "components/layout/settings-sheet.tsx"),
      join(process.cwd(), "components/layout/settings-sheet-body.tsx"),
      join(process.cwd(), "components/layout/trading-sound-section.tsx"),
    ];
    for (const file of files) {
      const src = readFileSync(file, "utf8");
      expect(src).not.toMatch(/@\/components\/ui\/(sheet|label|tabs|switch|tooltip|popover)/);
      expect(src).not.toMatch(/\b(?:dark:)?border-white\/(?:\[\d*\.?\d+\]|\d+)\b/);
      expect(src).not.toContain('type="range"');
    }
  });

  it("opens SettingsSheet as a right-side door drawer from the settings trigger instead of a centered Dialog", () => {
    const sheetSrc = readFileSync(
      join(process.cwd(), "components/layout/settings-sheet.tsx"),
      "utf8",
    );
    expect(sheetSrc).toContain('<Sheet side="right"');
    expect(sheetSrc).not.toContain("@/components/panelui/dialog");

    const html = renderToString(
      <ThemeProvider defaultTheme="dark">
        <I18nProvider locale="vi">
          <SettingsSheet
            settings={DEFAULT_LAB_SETTINGS}
            onChange={() => {}}
            modelId="deepseek-flash"
          />
        </I18nProvider>
      </ThemeProvider>,
    );
    expect(html).toContain('aria-expanded="false"');

    const drawerSrc = readFileSync(
      join(process.cwd(), "components/settings/settings-shell.tsx"),
      "utf8",
    );
    expect(drawerSrc).toContain('if (mode === "drawer")');
    expect(drawerSrc).toContain('data-settings-door="right"');
    expect(drawerSrc).toContain("data-drawer-content");
  });
});
