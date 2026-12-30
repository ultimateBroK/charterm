import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";

const GUARDED_FILES = [
  "components/mt5/open-positions-table.tsx",
  "components/mt5/mt5-dashboard.tsx",
  "components/portfolio/shadow-audit-dashboard.tsx",
  "components/portfolio/shadow-audit/shadow-divergence-panel.tsx",
  "components/portfolio/shadow-audit/shadow-tactical-rail.tsx",
  "components/desk/trade-journal-page.tsx",
  "components/trading/action-icon.tsx",
  "components/desk/preset-icon.tsx",
];

const COLORFUL_ICON_RE =
  /<(?:Layers|Scale|ShieldCheck|Lightbulb|CheckCircle2|AlertTriangle|FlaskConical|FileSpreadsheet|FileText|KeyRound|Info|Scissors|CircleX|SlidersHorizontal|Check|Crosshair|Waves|Boxes|Target|Clock)(?:Icon)?\b[^>]*className=\{?[^>]*(?<!hover:)text-(?:primary|bull|bear|warn|info|destructive|emerald|sky|amber|rose|blue|green|red|purple|violet|cyan|orange|yellow|teal)/;

describe("Monochrome Lucide icon guard", () => {
  for (const file of GUARDED_FILES) {
    it(`${file} uses monochrome Lucide icons for chrome`, () => {
      const src = readFileSync(file, "utf8");
      expect(COLORFUL_ICON_RE.test(src)).toBe(false);
    });
  }
});
