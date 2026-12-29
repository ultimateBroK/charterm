import { Database } from "bun:sqlite";
import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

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
  "docs/3-operations/platform-setup.md",
  "docs/3-operations/branding-packaging.md",
] as const;

const LEAF_DOCS = MANAGED_DOCS.filter(
  (p) => p !== "README.md" && p !== "docs/README.md",
);

const REQUIRED_VISUAL_ASSETS: ReadonlyArray<{ path: string; width: number; height: number }> = [
  { path: "docs/assets/hero-showcase.png", width: 1600, height: 980 },
  { path: "docs/assets/hubs-showcase.png", width: 1600, height: 1040 },
  { path: "docs/assets/theme-split.png", width: 1600, height: 900 },
  { path: "docs/assets/mobile-showcase.png", width: 1600, height: 920 },
  { path: "docs/assets/screens/terminal.png", width: 1280, height: 800 },
  { path: "docs/assets/screens/command-palette.png", width: 1280, height: 800 },
  { path: "docs/assets/screens/macro.png", width: 1280, height: 800 },
  { path: "docs/assets/screens/portfolio.png", width: 1280, height: 800 },
  { path: "docs/assets/screens/shadow-audit.png", width: 1280, height: 800 },
  { path: "docs/assets/screens/copilot.png", width: 1280, height: 800 },
  { path: "docs/assets/screens/gate-finance.png", width: 1280, height: 800 },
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
  const src = readRepoFile("crates/charterm_server/src/lib.rs");
  const matches = [...src.matchAll(/\.route\(\s*"(\/api\/[^"]+)",/g)];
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

function extractCargoCrateCount(): number {
  const toml = readRepoFile("Cargo.toml");
  const match = toml.match(/members\s*=\s*\[([\s\S]*?)\]/);
  if (!match) throw new Error("Could not parse Cargo.toml members");
  return [...match[1]!.matchAll(/"crates\/[^"]+"/g)].length;
}

function extractSeriesStyleCount(): number {
  const src = readRepoFile("packages/core/src/series-styles.ts");
  const match = src.match(/export const SERIES_STYLES[\s\S]*?=\s*\[([\s\S]*?)\];/);
  if (!match) throw new Error("Could not parse SERIES_STYLES");
  return [...match[1]!.matchAll(/id:\s*"[a-z_]+"/g)].length;
}

function extractDrawingToolCount(): number {
  const src = readRepoFile("packages/core/src/drawings/types.ts");
  const match = src.match(/export type ChartDrawingTool\s*=([\s\S]*?);/);
  if (!match) throw new Error("Could not parse ChartDrawingTool union");
  return [...match[1]!.matchAll(/\|\s*"[a-z_]+"/g)].length;
}

function extractIndicatorKeyCount(): number {
  const src = readRepoFile("lib/desk/indicator-profiles.ts");
  const match = src.match(/export type IndicatorKey\s*=([\s\S]*?);/);
  if (!match) throw new Error("Could not parse IndicatorKey union");
  return [...match[1]!.matchAll(/\|\s*"[a-z_]+"/g)].length;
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

  test("README.md embeds hero showcase, hubs mosaic, light/dark split, mobile showcase, @auroragl, 7 crates, and Mermaid architecture diagram", () => {
    const readme = readRepoFile("README.md");
    expect(readme).toContain("docs/assets/hero-showcase.png");
    expect(readme).toContain("docs/assets/hubs-showcase.png");
    expect(readme).toContain("docs/assets/theme-split.png");
    expect(readme).toContain("docs/assets/mobile-showcase.png");
    expect(readme).toContain("docs/assets/screens/gate-finance.png");
    expect(readme).toContain("68 PanelUI Primitives");
    expect(readme).toContain("50 APIs");
    expect(readme).toContain("50 /api/* Endpoints");
    expect(readme).not.toContain("Desk/ORB (20)");
    expect(readme).toContain("12 Grounded AI Tools");
    expect(readme).toContain("7 Rust Crates");
    expect(readme).toContain("charterm_curl");
    expect(readme).toContain("charterm_server");
    expect(readme).toContain("@auroragl/core");
    expect(readme).toContain("13 series");
    expect(readme).toContain("19 drawing tools");
    expect(readme).toContain("trend_signals");
    expect(readme).toContain("Biquote");
    expect(readme).toContain("DESIGN.md");
    expect(readme).toMatch(/Before\s+vs\s+After\s+Rust/i);
    expect(readme).toContain("```mermaid");
    expect(readme).not.toContain("1386 tests");
    expect(readme).not.toContain("1,653");
    expect(readme).not.toContain("1,806");
    expect(readme).not.toContain("54 PanelUI");
    expect(readme).not.toContain("38 PanelUI");
    expect(readme).not.toContain("38 APIs");
    expect(readme).not.toContain("34 APIs");
    expect(readme).not.toContain("34 REST");
    expect(readme).not.toContain("31 REST APIs");
    expect(readme).not.toContain("7 Telegram APIs");
    expect(readme).not.toContain("17 Tools");
    expect(readme).not.toContain("17 tools");
    expect(readme).not.toContain("6 Rust Crates");
    expect(readme).not.toContain("13 unified tools");
    expect(readme).not.toContain("47 REST APIs");
    expect(readme).not.toContain("47 APIs");
    expect(readme).not.toContain("8 tools");
    expect(readme).not.toContain("scripts/prod-server.ts");
    expect(readme).not.toContain("bun run db:studio");
    expect(readme).not.toContain("bun run db:generate");
    expect(readme).not.toContain("bun run seed:forex");
    expect(readme).not.toContain("price-action-strategy-dock.tsx");
    expect(readme).not.toContain("Production Bun gzip-cached fallback server");
    expect(readme).toContain("docs/3-operations/platform-setup.md");
  });

  test("managed docs, AGENTS.md, and GATES.md have zero stale counts or removed calendar/runtime claims", () => {
    const crates = extractCargoCrateCount();
    const styles = extractSeriesStyleCount();
    const tools = extractDrawingToolCount();
    const indicatorKeys = extractIndicatorKeyCount();
    expect(crates).toBe(7);
    expect(styles).toBe(13);
    expect(tools).toBe(19);
    expect(indicatorKeys).toBe(13);

    for (const docPath of [...MANAGED_DOCS, "AGENTS.md", "GATES.md"]) {
      const content = readRepoFile(docPath);
      expect(content, `Stale "13 unified tools" in ${docPath}`).not.toContain("13 unified tools");
      expect(content, `Stale "13 AI Tools" in ${docPath}`).not.toContain("13 AI Tools");
      expect(content, `Stale "47 REST APIs" in ${docPath}`).not.toContain("47 REST APIs");
      expect(content, `Stale "47 APIs" in ${docPath}`).not.toContain("47 APIs");
      expect(content, `Stale "6 Rust Crates" in ${docPath}`).not.toContain("6 Rust Crates");
      expect(content, `Stale "6 crates" in ${docPath}`).not.toContain("6 crates");
      expect(content, `Removed "Forex Factory" calendar reference in ${docPath}`).not.toContain("Forex Factory");
      expect(content, `Removed "TradingView / Biquote" calendar reference in ${docPath}`).not.toContain(
        "TradingView / Biquote",
      );
    }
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

  test("tools-api.md and charterm_server document all 50 live REST API routes and zero removed endpoints", () => {
    const liveRoutes = extractApiRoutesFromCode();
    expect(liveRoutes.length).toBe(50);

    const rustLib = readRepoFile("crates/charterm_server/src/lib.rs");
    for (const route of liveRoutes) {
      expect(rustLib, `Missing route in charterm_server/src/lib.rs: ${route}`).toContain(`"${route}"`);
    }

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
      expect(
        content,
        `Removed Python TTS script referenced in ${docPath}`,
      ).not.toContain("scripts/tts_worker.py");
    }
  });

  test("all 12 live AI tools are documented in README.md, tools-api.md, and prompts.md", () => {
    const liveTools = extractServerToolNamesFromCode();
    expect(liveTools.length).toBe(12);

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

  test("overview.md documents all 7 indicator presets, Trading sound packs, and Rust neural TTS", () => {
    const presets = extractIndicatorPresetsFromCode();
    expect(presets.length).toBe(7);

    const overview = readRepoFile("docs/1-user-guide/overview.md");
    for (const preset of presets) {
      expect(overview, `Missing indicator preset "${preset}" in overview.md`).toContain(preset);
    }
    for (const pack of ["tos", "mt5", "ctrader", "bloomberg", "binance", "robinhood", "voice"]) {
      expect(overview, `Missing sound pack "${pack}" in overview.md`).toContain(pack);
    }
    expect(overview).toContain("/api/audio/tts");
    expect(overview).toContain("charterm_tts");
    expect(overview).toContain("../assets/screens/terminal.png");
  });

  test("system-spec.md matches live PanelUI primitive count (68), 50 APIs, Rust comparison, and Mermaid diagrams", () => {
    const primitiveCount = countPanelUiPrimitives();
    expect(primitiveCount).toBe(68);

    const spec = readRepoFile("docs/2-architecture/system-spec.md");
    const docsIndex = readRepoFile("docs/README.md");
    expect(spec).toContain(`${primitiveCount}`);
    expect(spec).toContain("PanelUI");
    expect(spec).toContain("charterm_server");
    expect(spec).toMatch(/Before\s+vs\s+After\s+Rust/i);
    expect(spec).toContain("```mermaid");
    expect(spec).toContain("/api/audio/tts");
    expect(spec).toContain("50 REST");
    expect(spec).not.toContain("38 REST");
    expect(spec).not.toContain("38 Routes");
    expect(spec).not.toContain("34 REST");
    expect(spec).not.toContain("34 Routes");
    expect(spec).not.toContain("54 primitives");
    expect(spec).not.toContain("38 primitives");
    expect(docsIndex).toContain("50 REST");
    expect(docsIndex).toContain("67 primitives");
    expect(docsIndex).not.toContain("38 REST");
    expect(docsIndex).not.toContain("38 APIs");
    expect(docsIndex).not.toContain("54 primitives");
    expect(docsIndex).not.toContain("17 Tools");
  });

  test("database.md reflects 5-column trading_signals unique index, orb_fvg_signals, rusqlite, and snapshot_json", () => {
    const dbDoc = readRepoFile("docs/2-architecture/database.md");
    expect(dbDoc).toContain("snapshot_json");
    expect(dbDoc).toContain("active_stop_loss");
    expect(dbDoc).toContain("confirmed_bar_time");
    expect(dbDoc).toContain("source");
    expect(dbDoc).toContain("setup");
    expect(dbDoc).toContain("orb_fvg_signals");
    expect(dbDoc).toContain("rusqlite");
    expect(dbDoc).toContain("```mermaid");
  });

  test("branding-packaging.md drops stale packages and matches current packaging workflow", () => {
    const opsDoc = readRepoFile("docs/3-operations/branding-packaging.md");

    expect(opsDoc).not.toContain("graphifyy");
    expect(opsDoc).not.toContain("pyarrow");
    expect(opsDoc).not.toContain("nltk");
  });

  test("database.md and docs/README.md match live trading_signals and gate_equity_snapshots column counts and candle cache PRAGMA", () => {
    const journal = JSON.parse(readRepoFile("drizzle/meta/_journal.json")) as {
      entries: Array<{ idx: number; tag: string }>;
    };
    const memDb = new Database(":memory:");
    let liveColumnCount = 0;
    let gateColumnCount = 0;
    try {
      for (const entry of [...journal.entries].sort((a, b) => a.idx - b.idx)) {
        const sql = readRepoFile(`drizzle/${entry.tag}.sql`);
        for (const stmt of sql.split("--> statement-breakpoint")) {
          const trimmed = stmt.trim();
          if (trimmed) memDb.run(trimmed);
        }
      }
      liveColumnCount = (
        memDb.query("PRAGMA table_info(trading_signals)").all() as unknown[]
      ).length;
      gateColumnCount = (
        memDb.query("PRAGMA table_info(gate_equity_snapshots)").all() as unknown[]
      ).length;
    } finally {
      memDb.close();
    }
    const dbDoc = readRepoFile("docs/2-architecture/database.md");
    const docsIndex = readRepoFile("docs/README.md");
    const candleDbRs = readRepoFile("crates/charterm_server/src/db/candle_db.rs");

    expect(liveColumnCount).toBe(58);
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

    const cacheMatch = candleDbRs.match(/PRAGMA cache_size\s*=\s*(-?\d+)/);
    expect(cacheMatch).not.toBeNull();
    expect(dbDoc).toContain(`PRAGMA cache_size = ${cacheMatch![1]};`);
    expect(dbDoc).not.toContain("PRAGMA cache_size = -16000;");
  });

  test("tools-api.md and prompts.md match live REST handler methods, MAX_TOOL_STEPS = 8, and 12 tools", () => {
    const toolsApi = readRepoFile("docs/2-architecture/tools-api.md");
    const promptsDoc = readRepoFile("docs/1-user-guide/prompts.md");
    const readme = readRepoFile("README.md");

    // /api/desk/cache supports GET/DELETE in pure-Rust charterm_server
    expect(toolsApi).toMatch(/`\/api\/desk\/cache`\s*\|\s*`GET`, `DELETE`/);
    expect(toolsApi).not.toContain("src/routes/api.$.ts");
    expect(toolsApi).toContain("MAX_TOOL_STEPS = 8");
    expect(toolsApi).not.toContain("MAX_TOOL_STEPS = 10");
    expect(toolsApi).not.toContain("17 tools");
    expect(promptsDoc).toContain("12 Unified Tools");
    expect(promptsDoc).not.toContain("17 Tools");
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
    // /api/desk/structure accepts htfTimeframe
    expect(toolsApi).toContain("htfTimeframe");
    expect(toolsApi).not.toContain("M->>G: Validate figures");
    expect(readme).not.toContain("verified against live server tool output through `GroundingGate`");
  });

  test("overview.md, mt5-telegram.md, system-spec.md, zen-wellness.md, and README.md match live drawings, series styles, indicators, Gate Finance, scorecard, and SSR defaults", () => {
    const overview = readRepoFile("docs/1-user-guide/overview.md");
    const mt5Doc = readRepoFile("docs/1-user-guide/mt5-telegram.md");
    const spec = readRepoFile("docs/2-architecture/system-spec.md");
    const zen = readRepoFile("docs/1-user-guide/zen-wellness.md");
    const readme = readRepoFile("README.md");

    for (const doc of [overview, spec]) {
      expect(doc).toContain("components/charts/aurora/drawings.ts");
      expect(doc).toContain("packages/core/src/drawings/");
      expect(doc).toContain("@auroragl/core");
      expect(doc).toContain("snapToCandleBuffer");
      expect(doc).toContain("applyAngleLock");
      expect(doc).toContain("19");
      expect(doc).toContain("heikin_ashi");
      expect(doc).toContain("trend_signals");
      expect(doc).toContain("Alt+V");
      expect(doc).toContain("textScale");
      expect(doc).toContain("DESIGN.md");
      expect(doc).not.toContain("drawing-tools.ts");
      expect(doc).not.toContain("snapToCandleOHLC");
      expect(doc).not.toContain("applyShiftAngleSnap");
      expect(doc).not.toContain("8 tools");
    }
    expect(overview).toContain("`ray`");
    expect(overview).toContain("`channel`");
    expect(overview).toContain("`extended_line`");
    expect(overview).toContain("`crossline`");
    expect(overview).toContain("`rect`");
    expect(overview).toContain("Biquote");
    expect(overview).toContain("UTC+7");
    expect(overview).toContain("19 drawing tools");
    expect(overview).toContain("/portfolio?tab=gate");
    expect(overview).not.toContain("price-action-strategy-dock.tsx");
    expect(spec).toContain("charterm_curl");
    expect(spec.toLowerCase()).toContain("7 crates");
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

  test("capture-docs-screenshots.ts enforces chart-only WebGL2 blank detection and Charterm 404/HTTP guards", async () => {
    const script = readRepoFile("scripts/capture-docs-screenshots.ts");
    expect(script).toContain('getContext("webgl2")');
    expect(script).toContain("docStatus === null || docStatus >= 400");
    expect(script).toContain("Không tìm thấy trang này");
    expect(script).toContain("Nothing lives at this address");
    expect(script).toContain("Mã lỗi 404");

    // Zero out the chart region of terminal.png and prove assertNonBlankPng rejects it even when ContextRail is intact
    const sharp = (await import("sharp")).default;
    const os = await import("node:os");
    const { unlinkSync } = await import("node:fs");
    const { assertNonBlankPng } = await import("./capture-docs-screenshots.ts");
    const { data, info } = await sharp(path.join(ROOT, "docs/assets/screens/terminal.png"))
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const w = info.width;
    const h = info.height;
    const mut = Buffer.from(data);
    for (let y = Math.floor(h * 0.14); y < Math.floor(h * 0.6); y++) {
      for (let x = Math.floor(w * 0.05); x < Math.floor(w * 0.73); x++) {
        const idx = (y * w + x) * 3;
        mut[idx] = 0;
        mut[idx + 1] = 0;
        mut[idx + 2] = 0;
      }
    }
    const tmpPng = path.join(os.tmpdir(), `charterm-blank-chart-${Date.now()}.png`);
    await sharp(mut, { raw: { width: w, height: h, channels: 3 } }).png().toFile(tmpPng);
    try {
      let caught = "";
      try {
        await assertNonBlankPng(tmpPng, { chartOnly: true });
      } catch (err) {
        caught = err instanceof Error ? err.message : String(err);
      }
      expect(caught).toContain("appears blank (chart plot");
    } finally {
      try {
        unlinkSync(tmpPng);
      } catch {
        // ignore cleanup
      }
    }
  });

  test("platform-setup.md covers Linux, macOS, Windows, artifact extensions, and env overrides", () => {
    const guide = readRepoFile("docs/3-operations/platform-setup.md");
    for (const required of [
      "Linux",
      "macOS",
      "Windows",
      "charterm_server.exe",
      "charterm_core.dll",
      "libcharterm_core.dylib",
      "libcharterm_core.so",
      "CHARTERM_CURL_LIB",
      "CHARTERM_ORT_LIB",
      "CHARTERM_ESPEAK_LIB",
      "ESPEAK_DATA_PATH",
      "CHARTERM_TTS_BIN",
      "CHARTERM_JULIA_BIN",
      "CURL_CA_BUNDLE",
      "LOAD_WITH_ALTERED_SEARCH_PATH",
      "curl.exe",
    ]) {
      expect(guide, `Missing "${required}" in platform-setup.md`).toContain(required);
    }
    const workflows = readRepoFile("docs/3-operations/workflows.md");
    expect(workflows.split("\n")[0]).toContain("[Next: Platform Setup →](./platform-setup.md)");
    const sysSpec = readRepoFile("docs/2-architecture/system-spec.md");
    expect(sysSpec).toContain("X-TTS-Cached: 1 | 0");
    expect(sysSpec).toContain("Cache-Control: no-store, no-cache, must-revalidate");
    expect(sysSpec).not.toContain("X-TTS-Cache: HIT | MISS");
  });
});
