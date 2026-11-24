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
      /@\/components\/ui\/(card|sheet|label|tabs|switch|tooltip|select|dropdown-menu|input)\b/;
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

  it("has zero hardcoded Tailwind palette classes in migrated strategy dock, committee, popover, and market status badge", () => {
    const targets = [
      "components/desk/price-action-strategy-dock.tsx",
      "components/panels/terminal-canvas/strategy-header-popover.tsx",
      "components/chat/trading-desk-committee.tsx",
      "components/charts/chart-market-status-badge.tsx",
    ];
    const paletteRe =
      /\b(bg|text|border|ring)-(emerald|amber|rose|red|green|blue|sky|cyan|indigo|violet|purple|zinc|slate)-[0-9]+/;
    for (const rel of targets) {
      const src = readFileSync(join(process.cwd(), rel), "utf8");
      expect(paletteRe.test(src), `Palette class found in ${rel}`).toBe(false);
    }
  });
});
