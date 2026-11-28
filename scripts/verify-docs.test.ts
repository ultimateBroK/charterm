import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { getTableColumns } from "drizzle-orm";
import { gateEquitySnapshots, tradingSignals } from "@/lib/db/schema";

const ROOT = path.resolve(import.meta.dir, "..");
const MAX_IMAGE_BYTES = 650 * 1024; // 650 KB cap per committed doc asset

const MANAGED_DOCS = [
  "README.md",
  "docs/README.md",
  "docs/1-user-guide/overview.md",
  "docs/1-user-guide/mt5-telegram.md",
  "docs/1-user-guide/zen-wellness.md",
  "docs/1-user-guide/prompts.md",
  "docs/1-user-guide/concepts.md",
  "docs/2-architecture/system-spec.md",
  "docs/2-architecture/tools-api.md",
  "docs/2-architecture/database.md",
  "docs/3-operations/workflows.md",
  "docs/3-operations/branding-packaging.md",
] as const;

const LEAF_DOCS = MANAGED_DOCS.filter(
  (p) => p !== "README.md" && p !== "docs/README.md",
);

const REQUIRED_VISUAL_ASSETS: ReadonlyArray<{ path: string; width: number; height: number }> = [
  { path: "docs/assets/hero-showcase.png", width: 1600, height: 980 },
  { path: "docs/assets/hubs-showcase.png", width: 1600, height: 1040 },
  { path: "docs/assets/theme-split.png", width: 1600, height: 900 },
  { path: "docs/assets/screens/terminal.png", width: 1280, height: 800 },
  { path: "docs/assets/screens/command-palette.png", width: 1280, height: 800 },
  { path: "docs/assets/screens/macro.png", width: 1280, height: 800 },
  { path: "docs/assets/screens/portfolio.png", width: 1280, height: 800 },
  { path: "docs/assets/screens/shadow-audit.png", width: 1280, height: 800 },
  { path: "docs/assets/screens/playbook.png", width: 1280, height: 800 },
  { path: "docs/assets/screens/copilot.png", width: 1280, height: 800 },
  { path: "docs/assets/screens/gate-finance.png", width: 1280, height: 800 },
  { path: "docs/assets/screens/pretrade-gate.png", width: 1280, height: 800 },
];

function readRepoFile(relPath: string): string {
  return readFileSync(path.join(ROOT, relPath), "utf8");
}

function extractRelativeTargets(markdown: string): string[] {
  const targets: string[] = [];
  const mdRe = /!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  for (const m of markdown.matchAll(mdRe)) {
    targets.push(m[1]!);
  }
  const htmlRe = /(?:href|src)=["']([^"']+)["']/g;
  for (const m of markdown.matchAll(htmlRe)) {
    targets.push(m[1]!);
  }
  return targets.filter(
    (t) =>
      !t.startsWith("http://") &&
      !t.startsWith("https://") &&
      !t.startsWith("mailto:") &&
      !t.startsWith("#") &&
      !t.startsWith("data:"),
  );
}

function extractApiRoutesFromCode(): string[] {
  const src = readRepoFile("src/routes/api.$.ts");
  const matches = [...src.matchAll(/^\s*"(\/api\/[^"]+)":\s*\(\)\s*=>/gm)];
  return matches.map((m) => m[1]!).sort();
}

function extractServerToolNamesFromCode(): string[] {
  const constants = readRepoFile("lib/ai/prompts/constants.ts");
  const blockMatch = constants.match(/export const TOOLS\s*=\s*\{([\s\S]*?)\}\s*as const/);
  if (!blockMatch) throw new Error("Could not parse TOOLS in lib/ai/prompts/constants.ts");
  return [...blockMatch[1]!.matchAll(/:\s*"([a-z_]+)"/g)].map((m) => m[1]!).sort();
}

function extractIndicatorPresetsFromCode(): string[] {
  const src = readRepoFile("lib/desk/indicator-profiles.ts");
  const blockMatch = src.match(/export type IndicatorPresetId\s*=([\s\S]*?);/);
  if (!blockMatch) throw new Error("Could not parse IndicatorPresetId");
  return [...blockMatch[1]!.matchAll(/"([a-z_]+)"/g)].map((m) => m[1]!).sort();
}

function countPanelUiPrimitives(): number {
  const entries = readdirSync(path.join(ROOT, "components/panelui"));
  return entries.filter((name) => !name.includes(".test.")).length;
}

describe("Charterm docs integrity & live-codebase parity", () => {
  test("all required showcase and hub screenshot assets exist, are valid PNGs with exact dimensions, and stay <= 650 KB", () => {
    const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const asset of REQUIRED_VISUAL_ASSETS) {
      const abs = path.join(ROOT, asset.path);
      expect(existsSync(abs), `Missing visual asset: ${asset.path}`).toBe(true);
      const stat = statSync(abs);
      expect(stat.size, `Asset empty: ${asset.path}`).toBeGreaterThan(8_000);
      expect(
        stat.size,
        `Asset ${asset.path} is ${Math.round(stat.size / 1024)} KB (> 650 KB limit)`,
      ).toBeLessThanOrEqual(MAX_IMAGE_BYTES);
      const buf = readFileSync(abs);
      expect(buf.subarray(0, 8).equals(PNG_MAGIC), `Asset ${asset.path} is not a valid PNG`).toBe(true);
      const width = buf.readUInt32BE(16);
      const height = buf.readUInt32BE(20);
      expect([width, height], `Unexpected dimensions for ${asset.path}`).toEqual([
        asset.width,
        asset.height,
      ]);
    }
  });

  test("every relative link and image reference across README.md and docs/ resolves on disk", () => {
    for (const docPath of MANAGED_DOCS) {
      const content = readRepoFile(docPath);
      const docDir = path.dirname(path.join(ROOT, docPath));
      const targets = extractRelativeTargets(content);
      expect(targets.length, `Expected links/images in ${docPath}`).toBeGreaterThan(0);

      for (const rawTarget of targets) {
        const cleanTarget = rawTarget.split("#")[0]!.split("?")[0]!;
        if (!cleanTarget) continue;
        const resolved = path.resolve(docDir, cleanTarget);
        expect(
          existsSync(resolved),
          `Broken link/image in ${docPath}: "${rawTarget}" -> ${resolved}`,
        ).toBe(true);
      }
    }
  });

  test("README.md embeds hero showcase, hubs mosaic, light/dark split, and Mermaid architecture diagram", () => {
    const readme = readRepoFile("README.md");
    expect(readme).toContain("docs/assets/hero-showcase.png");
    expect(readme).toContain("docs/assets/hubs-showcase.png");
    expect(readme).toContain("docs/assets/theme-split.png");
    expect(readme).toContain("docs/assets/screens/gate-finance.png");
    expect(readme).toContain("docs/assets/screens/pretrade-gate.png");
    expect(readme).toContain("53 PanelUI Primitives");
    expect(readme).toContain("38 APIs");
    expect(readme).toContain("```mermaid");
    expect(readme).not.toContain("1386 tests");
    expect(readme).not.toContain("1,653");
    expect(readme).not.toContain("38 PanelUI");
    expect(readme).not.toContain("34 APIs");
    expect(readme).not.toContain("34 REST");
    expect(readme).not.toContain("31 REST APIs");
    expect(readme).not.toContain("7 Telegram APIs");
    expect(readme).not.toContain("price-action-strategy-dock.tsx");
  });

  test("every leaf doc includes top navigation bar and bottom Next reading link", () => {
    for (const docPath of LEAF_DOCS) {
      const content = readRepoFile(docPath);
      const firstLines = content.split("\n").slice(0, 12).join("\n");
      const lastLines = content.split("\n").slice(-10).join("\n");
      expect(firstLines, `${docPath} missing top breadcrumb bar`).toContain("Docs Index");
      expect(lastLines, `${docPath} missing bottom reading footer`).toMatch(/Next|Back to Docs Index/);
    }
  });

  test("tools-api.md documents all live REST API routes and zero removed endpoints", () => {
    const liveRoutes = extractApiRoutesFromCode();
    expect(liveRoutes.length).toBe(38);

    const toolsApiDoc = readRepoFile("docs/2-architecture/tools-api.md");
    for (const route of liveRoutes) {
      expect(toolsApiDoc, `Missing live API route in tools-api.md: ${route}`).toContain(route);
    }

    for (const docPath of MANAGED_DOCS) {
      const content = readRepoFile(docPath);
      expect(
        content,
        `Removed endpoint /api/telegram/dispatch-signal still referenced in ${docPath}`,
      ).not.toContain("/api/telegram/dispatch-signal");
      expect(
        content,
        `Unresolved placeholder "? check route" still in ${docPath}`,
      ).not.toContain("? check route");
    }
  });

  test("all 17 live AI tools are documented in README.md, tools-api.md, and prompts.md", () => {
    const liveTools = extractServerToolNamesFromCode();
    expect(liveTools.length).toBe(17);

    for (const targetDoc of [
      "README.md",
      "docs/2-architecture/tools-api.md",
      "docs/1-user-guide/prompts.md",
    ]) {
      const content = readRepoFile(targetDoc);
      for (const tool of liveTools) {
        expect(content, `Missing AI tool "${tool}" in ${targetDoc}`).toContain(tool);
      }
    }
  });

  test("overview.md documents all 8 indicator presets and Playbook/Trading sound packs + neural TTS", () => {
    const presets = extractIndicatorPresetsFromCode();
    expect(presets.length).toBe(8);

    const overview = readRepoFile("docs/1-user-guide/overview.md");
    for (const preset of presets) {
      expect(overview, `Missing indicator preset "${preset}" in overview.md`).toContain(preset);
    }
    for (const pack of ["tos", "mt5", "ctrader", "bloomberg", "binance", "robinhood", "voice", "studio", "meme"]) {
      expect(overview, `Missing sound pack "${pack}" in overview.md`).toContain(pack);
    }
    expect(overview).toContain("/api/audio/tts");
    expect(overview).toContain("../assets/screens/terminal.png");
  });

  test("system-spec.md matches live PanelUI primitive count (53) and includes Mermaid diagrams", () => {
    const primitiveCount = countPanelUiPrimitives();
    expect(primitiveCount).toBe(53);

    const spec = readRepoFile("docs/2-architecture/system-spec.md");
    const docsIndex = readRepoFile("docs/README.md");
    expect(spec).toContain(`${primitiveCount}`);
    expect(spec).toContain("PanelUI");
    expect(spec).toContain("```mermaid");
    expect(spec).toContain("/api/audio/tts");
    expect(spec).toContain("38 REST");
    expect(spec).not.toContain("34 REST");
    expect(spec).not.toContain("34 Routes");
    expect(spec).not.toContain("38 primitives");
    expect(docsIndex).toContain("38 REST");
    expect(docsIndex).toContain("53 primitives");
    expect(docsIndex).not.toContain("34 REST");
    expect(docsIndex).not.toContain("34 APIs");
    expect(docsIndex).not.toContain("38 primitives");
  });

  test("database.md reflects 5-column trading_signals unique index and snapshot_json", () => {
    const dbDoc = readRepoFile("docs/2-architecture/database.md");
    expect(dbDoc).toContain("snapshot_json");
    expect(dbDoc).toContain("active_stop_loss");
    expect(dbDoc).toContain("confirmed_bar_time");
    expect(dbDoc).toContain("source");
    expect(dbDoc).toContain("setup");
    expect(dbDoc).toContain("```mermaid");
  });

  test("branding-packaging.md matches pixi.toml deps and drops stale packages", () => {
    const pixiToml = readRepoFile("pixi.toml");
    const opsDoc = readRepoFile("docs/3-operations/branding-packaging.md");

    expect(pixiToml).toContain("kokoro-onnx");
    expect(pixiToml).toContain("piper-tts");
    expect(opsDoc).toContain("kokoro-onnx");
    expect(opsDoc).toContain("piper-tts");
    expect(opsDoc).not.toContain("graphifyy");
    expect(opsDoc).not.toContain("pyarrow");
    expect(opsDoc).not.toContain("nltk");
  });

  test("database.md and docs/README.md match live trading_signals and gate_equity_snapshots column counts and candle cache PRAGMA", () => {
    const liveColumnCount = Object.keys(getTableColumns(tradingSignals)).length;
    const gateColumnCount = Object.keys(getTableColumns(gateEquitySnapshots)).length;
    const dbDoc = readRepoFile("docs/2-architecture/database.md");
    const docsIndex = readRepoFile("docs/README.md");
    const candleStorage = readRepoFile("lib/forex/candle-storage.ts");

    expect(liveColumnCount).toBe(47);
    expect(gateColumnCount).toBe(13);
    expect(dbDoc).toContain(`${liveColumnCount} Columns`);
    expect(dbDoc).toContain(`${liveColumnCount} cols`);
    expect(dbDoc).toContain("gate_equity_snapshots");
    expect(dbDoc).toContain(`${gateColumnCount} Columns`);
    expect(dbDoc).not.toContain("38 Columns");
    expect(dbDoc).not.toContain("38 cols");
    expect(docsIndex).toContain(`${liveColumnCount}-col`);
    expect(docsIndex).toContain(`${liveColumnCount}-column`);
    expect(docsIndex).toContain(`${gateColumnCount}-col`);
    expect(docsIndex).toContain(`${gateColumnCount}-column`);
    expect(docsIndex).not.toContain("38-col");

    const cacheMatch = candleStorage.match(/PRAGMA cache_size\s*=\s*(-?\d+)/);
    expect(cacheMatch).not.toBeNull();
    expect(dbDoc).toContain(`PRAGMA cache_size = ${cacheMatch![1]};`);
    expect(dbDoc).not.toContain("PRAGMA cache_size = -16000;");
  });

  test("tools-api.md matches live REST handler methods, payloads, and GroundingGate role", () => {
    const toolsApi = readRepoFile("docs/2-architecture/tools-api.md");
    const readme = readRepoFile("README.md");

    // /api/desk/cache is POST-only
    expect(toolsApi).toMatch(/`\/api\/desk\/cache`\s*\|\s*`POST`\s*\|/);
    // /api/desk/interpret payload requires symbol, timeframe, last, smc
    expect(toolsApi).toContain("{ symbol, timeframe, last, smc }");
    // /api/mt5/config accepts mcpEndpoint, portKeys, telegramConfig (not candidatePorts)
    expect(toolsApi).toContain("mcpEndpoint");
    expect(toolsApi).toContain("portKeys");
    expect(toolsApi).toContain("telegramConfig");
    expect(toolsApi).not.toContain("candidatePorts");
    // /api/mt5/trade-chart defaults format to json and uses m30
    expect(toolsApi).toMatch(/'json'\\?\|'png'\\?\|'svg'/);
    expect(toolsApi).toContain("m30");
    // price-action-signal / backtest POST reads htfTimeframe
    expect(toolsApi).toContain("htfTimeframe");
    // GroundingGate is described accurately as programmatic claim-auditing module, not live /api/chat middleware
    expect(toolsApi).toContain("auditFinancialClaims");
    expect(toolsApi).not.toContain("M->>G: Validate figures");
    expect(readme).not.toContain("verified against live server tool output through `GroundingGate`");
  });

  test("overview.md, mt5-telegram.md, system-spec.md, zen-wellness.md, and README.md match live drawings, Gate Finance, Pre-Trade Gate, scorecard, and SSR defaults", () => {
    const overview = readRepoFile("docs/1-user-guide/overview.md");
    const mt5Doc = readRepoFile("docs/1-user-guide/mt5-telegram.md");
    const spec = readRepoFile("docs/2-architecture/system-spec.md");
    const zen = readRepoFile("docs/1-user-guide/zen-wellness.md");
    const readme = readRepoFile("README.md");

    for (const doc of [overview, spec]) {
      expect(doc).toContain("components/charts/aurora/drawings.ts");
      expect(doc).toContain("snapToCandleBuffer");
      expect(doc).toContain("applyAngleLock");
      expect(doc).not.toContain("drawing-tools.ts");
      expect(doc).not.toContain("snapToCandleOHLC");
      expect(doc).not.toContain("applyShiftAngleSnap");
    }
    expect(overview).toContain("`ray`");
    expect(overview).toContain("8 tools");
    expect(overview).toContain("/portfolio?tab=gate");
    expect(overview).toContain("/playbook?tab=pretrade");
    expect(overview).toContain("../assets/screens/pretrade-gate.png");
    expect(overview).not.toContain("price-action-strategy-dock.tsx");
    expect(mt5Doc).toContain("/portfolio?tab=gate");
    expect(mt5Doc).toContain("../assets/screens/gate-finance.png");

    // 7-criterion / 9-point scorecard weights (2 + 2 + 1 + 1 + 1 + 1 + 1 = 9)
    expect(zen).toContain("7 criteria");
    expect(zen).toContain("Max 2");
    expect(zen).toContain("POI Zone Freshness");

    // SSR default timeframe is h1 (not m15)
    expect(readme).toContain("SSR-prefetched `XAUUSD` `h1`");
    expect(overview).toContain("SSR-prefetched `XAUUSD` `h1`");
  });

  test("capture-docs-screenshots.py enforces chart-only WebGL2 blank detection and Charterm 404/HTTP guards", () => {
    const script = readRepoFile("scripts/capture-docs-screenshots.py");
    expect(script).toContain('getContext("webgl2")');
    expect(script).toContain("resp is None or resp.status >= 400");
    expect(script).toContain("Không tìm thấy trang này");
    expect(script).toContain("Nothing lives at this address");
    expect(script).toContain("Mã lỗi 404");
    expect(script).toContain("json.loads");

    // Execute Python directly to prove a zeroed-out chart region fails even when bright ContextRail remains intact
    const probe = Bun.spawnSync(
      [
        "pixi",
        "run",
        "python",
        "-c",
        [
          "import tempfile, numpy as np",
          "from pathlib import Path",
          "from PIL import Image",
          "import importlib.util",
          "spec = importlib.util.spec_from_file_location('cap', 'scripts/capture-docs-screenshots.py')",
          "mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)",
          "img = Image.open('docs/assets/screens/terminal.png').convert('RGB')",
          "arr = np.asarray(img, dtype=np.uint8).copy()",
          "h, w, _ = arr.shape",
          "arr[int(h*0.14):int(h*0.60), int(w*0.05):int(w*0.73), :] = 0",
          "with tempfile.NamedTemporaryFile(suffix='.png') as tf:",
          "    Image.fromarray(arr).save(tf.name)",
          "    try:",
          "        mod.assert_non_blank_png(Path(tf.name), chart_only=True)",
          "        raise SystemExit('SHOULD_HAVE_FAILED')",
          "    except RuntimeError as e:",
          "        print('CAUGHT:', e)",
        ].join("\n"),
      ],
      { cwd: ROOT },
    );
    expect(probe.exitCode, probe.stderr.toString() + probe.stdout.toString()).toBe(0);
    expect(probe.stdout.toString()).toContain("CAUGHT:");
  });
});
