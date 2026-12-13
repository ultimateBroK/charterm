import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

function walkTsx(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...walkTsx(full));
    } else if (full.endsWith(".tsx") || full.endsWith(".ts")) {
      if (!full.endsWith(".test.ts") && !full.endsWith(".test.tsx")) {
        out.push(full);
      }
    }
  }
  return out;
}

describe("PanelUI migration static regression guards", () => {
  const roots = ["src", "components"].map((d) => join(process.cwd(), d));
  const files = roots.flatMap(walkTsx);

  it("has zero imports of replaced legacy components/ui primitives", () => {
    const banned =
      /@\/components\/ui\/(card|sheet|label|tabs|switch|tooltip|select|dropdown-menu|input|popover|hover-card|collapsible|collapsible-motion|dot-matrix-loader|stat-band-card)\b/;
    const offenders: string[] = [];
    for (const file of files) {
      const src = readFileSync(file, "utf8");
      if (banned.test(src)) offenders.push(relative(process.cwd(), file));
    }
    expect(offenders).toEqual([]);
  });

  it("has zero legacy glass-* or liquid-glass-* utility classes in components/", () => {
    const bannedGlass =
      /\b(liquid-glass[a-z0-9-]*|glass-surface|glass-inset|glass-chip|glass-elevated|glass-dropdown|glass-hairline|glass-solid|surface-card|amoled-glamorous)\b/;
    const offenders: string[] = [];
    for (const file of files) {
      const src = readFileSync(file, "utf8");
      if (bannedGlass.test(src)) offenders.push(relative(process.cwd(), file));
    }
    expect(offenders).toEqual([]);
  });

  it("has zero hardcoded Tailwind palette classes or legacy hex backgrounds in migrated hubs", () => {
    const targets = [
      "components/desk/chart-settings-dialog.tsx",
      "components/charts/chart-market-status-badge.tsx",
      "components/shell/command-bar.tsx",
      "components/shell/status-bar.tsx",
      "components/terminal/command-palette.tsx",
      "components/shell/context-rail.tsx",
      "components/shell/context-rail/account-cockpit-card.tsx",
      "components/shell/context-rail/news-radar-card.tsx",
      "components/shell/context-rail/session-cockpit-card.tsx",
      "components/shell/context-rail/propr-order-space.tsx",
      "components/shell/context-rail/propr-margin-dialog.tsx",
      "components/mt5/propr-position-actions.tsx",
      "components/trading/propr-tpsl-editor.tsx",
      "components/shell/challenge-meters.tsx",
      "components/charts/aurora-chart.tsx",
      "components/charts/aurora/aurora-chart-overlays.tsx",
      "components/charts/aurora/aurora-chart-mark-modal.tsx",
      "components/charts/aurora/aurora-chart-context-menu.tsx",
      "components/charts/desk-chart-frame.tsx",
      "components/desk/desk-symbol-picker.tsx",
      "components/desk/mtf-hud.tsx",
      "components/panels/terminal-canvas.tsx",
      "components/panels/terminal-canvas/terminal-chart-position-hud.tsx",
      "components/panels/terminal-canvas/terminal-chart-toolbar-overflow.tsx",
      "components/panels/terminal-canvas/terminal-bottom-dock.tsx",
      "components/panels/terminal-canvas/replay-toolbar.tsx",
      "components/desk/playbook/playbook-funnel-view.tsx",
      "components/desk/playbook/playbook-command-deck.tsx",
      "components/desk/playbook/audit-trade-chart.tsx",
      "components/blog/blog-theme-config.ts",
      "components/blog/blog-hub-page.tsx",
      "components/blog/blog-post-view.tsx",
      "components/blog/blog-article-shell.tsx",
      "components/blog/blog-article-footer.tsx",
      "components/blog/diagrams/mermaid-diagram.tsx",
      "components/blog/diagrams/latex-math.tsx",
      "components/blog/diagrams/interactive-smc-candlestick-chart.tsx",
    ];
    const paletteRe =
      /\b(bg|text|border|ring)-(emerald|amber|rose|red|green|blue|sky|cyan|indigo|violet|purple|zinc|slate)-[0-9]+/;
    const legacyHexRe = /#(030405|050608)\b/i;
    for (const rel of targets) {
      const src = readFileSync(join(process.cwd(), rel), "utf8");
      expect(paletteRe.test(src), `Palette class found in ${rel}`).toBe(false);
      expect(legacyHexRe.test(src), `Legacy hex found in ${rel}`).toBe(false);
    }
  });

  it("uses Base UI Switch color prop instead of dead Radix data-[state=checked] selectors", () => {
    const src = readFileSync(
      join(process.cwd(), "components/mt5/telegram-config-panel.tsx"),
      "utf8",
    );
    expect(src).not.toContain("data-[state=checked]");
    expect(src).toContain('color="info"');
  });

  it("ensures every PanelUI Switch in chart settings, MT5 analytics, and terminal canvas has an accessible label", () => {
    const targets = [
      "components/desk/chart-settings-dialog.tsx",
      "components/mt5/trading-overview-card.tsx",
      "components/mt5/trading-overview/equity-hero-card.tsx",
      "components/panels/terminal-canvas/terminal-bottom-dock.tsx",
    ];
    const switchTagRe = /<Switch\b[\s\S]*?\/>/g;
    for (const rel of targets) {
      const src = readFileSync(join(process.cwd(), rel), "utf8");
      const matches = src.match(switchTagRe) ?? [];
      expect(matches.length, `Expected Switch tags in ${rel}`).toBeGreaterThan(0);
      for (const tag of matches) {
        const hasLabel = /\b(label|aria-label|aria-labelledby)=/.test(tag);
        expect(hasLabel, `Unlabeled Switch in ${rel}: ${tag.slice(0, 120)}`).toBe(true);
      }
    }
  });

  it("ensures RiskGuardCard Select provides items map and nullable value", () => {
    const src = readFileSync(
      join(process.cwd(), "components/mt5/risk-guard-card.tsx"),
      "utf8",
    );
    expect(src).toContain("value={tempConfig.modelId || null}");
    expect(src).toMatch(/<Select[\s\S]*?items=\{/);
  });

  it("ensures attached left/right Sheet uses flush viewport padding without negative vertical margin mismatch", () => {
    const src = readFileSync(
      join(process.cwd(), "components/panelui/sheet.tsx"),
      "utf8",
    );
    expect(src).not.toContain("-my-(--sheet-gap)");
    expect(src).toContain("viewport: 'p-0'");
  });

  it("has zero clobbering duplicate bg-muted/60 or bg-muted/50 tokens on semantic badges and banners", () => {
    const checks: Array<{ rel: string; forbidden: RegExp }> = [
      { rel: "components/mt5/mcp-config-panel.tsx", forbidden: /bg-primary\/15[^\n]*bg-muted\/60/ },
      { rel: "components/mt5/telegram-config-panel.tsx", forbidden: /bg-bull\/15[^\n]*bg-muted\/60/ },
      { rel: "components/mt5/open-positions-table.tsx", forbidden: /bg-muted\/60[^\n]*bg-card\/60/ },
      { rel: "components/mt5/trading-overview-card.tsx", forbidden: /bg-muted\/50[^\n]*bg-warn\/10/ },
      { rel: "components/layout/settings-sheet-body.tsx", forbidden: /<Sheet\.Header className="px-1 pt-1">/ },
    ];
    for (const { rel, forbidden } of checks) {
      const src = readFileSync(join(process.cwd(), rel), "utf8");
      expect(forbidden.test(src), `Clobbered/duplicate utility found in ${rel}`).toBe(false);
    }
  });

  it("has zero hardcoded border-white/* overrides across components/ and src/", () => {
    const borderWhiteRe = /\b(?:dark:)?border-white\/(?:\[\d*\.?\d+\]|\d+)\b/;
    const offenders: string[] = [];
    for (const file of files) {
      const src = readFileSync(file, "utf8");
      if (borderWhiteRe.test(src)) offenders.push(relative(process.cwd(), file));
    }
    expect(offenders).toEqual([]);
  });
});
