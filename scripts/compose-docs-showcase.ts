#!/usr/bin/env bun
/**
 * Composes flagship studio showcase graphics and framed hub screenshots for README & docs/.
 *
 * Input:  docs/assets/raw/*.png (from `bun run scripts/capture-docs-screenshots.ts`)
 * Output: docs/assets/hero-showcase.png
 *         docs/assets/hubs-showcase.png
 *         docs/assets/theme-split.png
 *         docs/assets/mobile-showcase.png
 *         docs/assets/screens/*.png
 *
 * Run: bun run scripts/compose-docs-showcase.ts
 */

import { existsSync, mkdirSync, statSync } from "node:fs";
import path from "node:path";
import sharp, { type Sharp } from "sharp";

const ROOT = path.resolve(import.meta.dir, "..");
const RAW_DIR = path.join(ROOT, "docs/assets/raw");
const OUT_DIR = path.join(ROOT, "docs/assets");
const SCREENS_DIR = path.join(OUT_DIR, "screens");
const MAX_BYTES = 650 * 1024;

function rawPath(name: string): string {
  const full = path.join(RAW_DIR, name);
  if (!existsSync(full)) {
    throw new Error(
      `Missing raw capture: ${full}. Run \`bun run scripts/capture-docs-screenshots.ts\` first.`,
    );
  }
  return full;
}

function roundedMaskSvg(w: number, h: number, r: number): Buffer {
  return Buffer.from(
    `<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="${w}" height="${h}" rx="${r}" ry="${r}" fill="#fff"/></svg>`,
  );
}

async function roundResize(
  inputPath: string,
  width: number,
  height: number,
  radius: number,
): Promise<Buffer> {
  const resized = await sharp(inputPath)
    .resize(width, height, { fit: "cover", position: "north" })
    .ensureAlpha()
    .png()
    .toBuffer();

  return sharp(resized)
    .composite([{ input: roundedMaskSvg(width, height, radius), blend: "dest-in" }])
    .png()
    .toBuffer();
}

async function writeOptimizedPng(pipeline: Sharp, outPath: string): Promise<void> {
  await pipeline
    .clone()
    .png({ compressionLevel: 9, palette: true, quality: 92, effort: 10 })
    .toFile(outPath);

  let size = statSync(outPath).size;
  if (size > MAX_BYTES) {
    await pipeline
      .clone()
      .png({ compressionLevel: 9, palette: true, quality: 80, colours: 220, effort: 10 })
      .toFile(outPath);
    size = statSync(outPath).size;
  }

  if (size > MAX_BYTES) {
    throw new Error(
      `Output ${path.relative(ROOT, outPath)} is ${Math.round(size / 1024)} KB (> 650 KB cap)`,
    );
  }
  console.log(
    `[compose-docs] wrote ${path.relative(ROOT, outPath)} (${Math.round(size / 1024)} KB)`,
  );
}

async function buildHeroShowcase(): Promise<void> {
  const W = 1600;
  const H = 980;
  const frameX = 64;
  const frameY = 52;
  const frameW = W - frameX * 2; // 1472
  const frameH = H - frameY * 2; // 876
  const barH = 44;
  const shotW = frameW - 16; // 1456
  const shotH = frameH - barH - 8; // 824

  const backdropSvg = Buffer.from(`
  <svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="aura" cx="50%" cy="10%" r="72%">
        <stop offset="0%" stop-color="#00df81" stop-opacity="0.16"/>
        <stop offset="48%" stop-color="#06291c" stop-opacity="0.08"/>
        <stop offset="100%" stop-color="#030506" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#060809"/>
        <stop offset="100%" stop-color="#000000"/>
      </linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#bg)"/>
    <rect width="${W}" height="${H}" fill="url(#aura)"/>
    <rect x="${frameX}" y="${frameY}" width="${frameW}" height="${frameH}" rx="24" fill="#111417" stroke="#232a2e" stroke-width="1.5"/>
    <circle cx="${frameX + 26}" cy="${frameY + 22}" r="5.5" fill="#2a3136"/>
    <circle cx="${frameX + 44}" cy="${frameY + 22}" r="5.5" fill="#2a3136"/>
    <circle cx="${frameX + 62}" cy="${frameY + 22}" r="5.5" fill="#2a3136"/>
    <rect x="${W / 2 - 245}" y="${frameY + 10}" width="490" height="24" rx="12" fill="#090c0e" stroke="#1f272b" stroke-width="1"/>
    <circle cx="${W / 2 - 226}" cy="${frameY + 22}" r="3.5" fill="#00df81"/>
    <text x="${W / 2 + 6}" y="${frameY + 26}" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11.5" fill="#9fb0b8">charterm.local  ·  XAUUSD M15  ·  @auroragl WebGL2 + Pure-Rust Axum</text>
    <text x="${frameX + frameW - 22}" y="${frameY + 26}" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" fill="#00df81">AMOLED OBSIDIAN · PANELUI</text>
  </svg>`);

  const shot = await roundResize(rawPath("terminal-dark.png"), shotW, shotH, 16);

  const composed = sharp(backdropSvg).composite([
    { input: shot, left: frameX + 8, top: frameY + barH },
  ]);

  await writeOptimizedPng(composed, path.join(OUT_DIR, "hero-showcase.png"));
}

async function buildHubsMosaic(): Promise<void> {
  const W = 1600;
  const H = 1040;
  const pad = 44;
  const gap = 24;
  const cardW = Math.floor((W - pad * 2 - gap) / 2); // 744
  const cardH = Math.floor((H - pad * 2 - gap) / 2); // 464
  const headerH = 38;
  const innerW = cardW - 12;
  const innerH = cardH - headerH - 6;

  const tiles = [
    { file: "macro.png", tag: "02 · /macro", title: "Sessions, ICT Killzones &amp; Correlation", col: 0, row: 0 },
    { file: "portfolio.png", tag: "03 · /portfolio", title: "Propr Live, Gate Finance &amp; Shadow Audit", col: 1, row: 0 },
    { file: "shadow-audit.png", tag: "04 · Shadow Audit", title: "Behavioral Biases &amp; Counterfactual Equity", col: 0, row: 1 },
    { file: "copilot.png", tag: "05 · /chat", title: "AI Copilot · 12 Grounded Server Tools", col: 1, row: 1 },
  ] as const;

  const cardSvgs = tiles
    .map((t) => {
      const x = pad + t.col * (cardW + gap);
      const y = pad + t.row * (cardH + gap);
      return `
      <rect x="${x}" y="${y}" width="${cardW}" height="${cardH}" rx="20" fill="#101316" stroke="#222a2e" stroke-width="1.2"/>
      <rect x="${x + 14}" y="${y + 10}" width="112" height="20" rx="10" fill="#08271b" stroke="#0f5137" stroke-width="1"/>
      <text x="${x + 70}" y="${y + 24}" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" font-weight="600" fill="#00df81">${t.tag}</text>
      <text x="${x + 138}" y="${y + 24}" font-family="system-ui, -apple-system, sans-serif" font-size="13" font-weight="600" fill="#e6edf0">${t.title}</text>
    `;
    })
    .join("\n");

  const backdropSvg = Buffer.from(`
  <svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${W}" height="${H}" fill="#020304"/>
    ${cardSvgs}
  </svg>`);

  const composites = await Promise.all(
    tiles.map(async (t) => ({
      input: await roundResize(rawPath(t.file), innerW, innerH, 14),
      left: pad + t.col * (cardW + gap) + 6,
      top: pad + t.row * (cardH + gap) + headerH,
    })),
  );

  const composed = sharp(backdropSvg).composite(composites);
  await writeOptimizedPng(composed, path.join(OUT_DIR, "hubs-showcase.png"));
}

async function buildThemeSplit(): Promise<void> {
  const W = 1600;
  const H = 900;
  const half = W / 2;

  const darkLeft = await sharp(rawPath("terminal-dark.png"))
    .resize(W, H, { fit: "cover", position: "north" })
    .extract({ left: 0, top: 0, width: half, height: H })
    .png()
    .toBuffer();

  const lightRight = await sharp(rawPath("terminal-light.png"))
    .resize(W, H, { fit: "cover", position: "north" })
    .extract({ left: half, top: 0, width: half, height: H })
    .png()
    .toBuffer();

  const overlaySvg = Buffer.from(`
  <svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <line x1="${half}" y1="0" x2="${half}" y2="${H}" stroke="#00df81" stroke-width="3"/>
    <rect x="24" y="${H - 54}" width="236" height="32" rx="16" fill="#050708" fill-opacity="0.94" stroke="#00df81" stroke-width="1"/>
    <text x="142" y="${H - 34}" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12" font-weight="600" fill="#00df81">AMOLED OBSIDIAN (#000000)</text>
    <rect x="${W - 240}" y="${H - 54}" width="216" height="32" rx="16" fill="#ffffff" fill-opacity="0.96" stroke="#0d9488" stroke-width="1"/>
    <text x="${W - 132}" y="${H - 34}" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12" font-weight="600" fill="#0f5c54">COOL PAPER (LIGHT)</text>
  </svg>`);

  const composed = sharp({
    create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 1 } },
  }).composite([
    { input: darkLeft, left: 0, top: 0 },
    { input: lightRight, left: half, top: 0 },
    { input: overlaySvg, left: 0, top: 0 },
  ]);

  await writeOptimizedPng(composed, path.join(OUT_DIR, "theme-split.png"));
}

async function buildFramedScreen(rawName: string, outName: string): Promise<void> {
  const W = 1280;
  const H = 800;
  const pad = 12;
  const innerW = W - pad * 2;
  const innerH = H - pad * 2;

  const frameSvg = Buffer.from(`
  <svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${W}" height="${H}" rx="20" fill="#0b0e11" stroke="#222a2e" stroke-width="1.5"/>
  </svg>`);

  const shot = await roundResize(rawPath(rawName), innerW, innerH, 12);
  const composed = sharp(frameSvg).composite([{ input: shot, left: pad, top: pad }]);
  await writeOptimizedPng(composed, path.join(SCREENS_DIR, outName));
}

async function buildMobileShowcase(): Promise<void> {
  const W = 1600;
  const H = 920;
  const padX = 48;
  const gap = 28;
  const phoneW = Math.floor((W - padX * 2 - gap * 3) / 4); // 355
  const bezel = 8;
  const topBezel = 26;
  const botBezel = 12;
  const screenW = phoneW - bezel * 2; // 339
  const screenH = Math.round(screenW * (844 / 390)); // 734
  const phoneH = screenH + topBezel + botBezel; // 772
  const phoneY = 104;

  const phones = [
    { file: "mobile-terminal.png", tag: "01 · /", title: "Terminal · HUD &amp; Dock" },
    { file: "mobile-macro.png", tag: "02 · /macro", title: "UTC+7 &amp; Biquote" },
    { file: "mobile-portfolio.png", tag: "03 · /portfolio", title: "2×2 AccountSpine" },
    { file: "mobile-shadow-audit.png", tag: "04 · Shadow", title: "Bias Audit Cards" },
  ] as const;

  const phoneSvgs = phones
    .map((p, i) => {
      const x = padX + i * (phoneW + gap);
      const pillW = Math.min(132, p.tag.length * 8 + 26);
      const pillX = x + Math.round((phoneW - pillW) / 2);
      return `
      <rect x="${pillX}" y="30" width="${pillW}" height="22" rx="11" fill="#08271b" stroke="#0f5137" stroke-width="1"/>
      <text x="${x + phoneW / 2}" y="45" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" font-weight="600" fill="#00df81">${p.tag}</text>
      <text x="${x + phoneW / 2}" y="78" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="13.5" font-weight="600" fill="#e6edf0">${p.title}</text>
      <rect x="${x}" y="${phoneY}" width="${phoneW}" height="${phoneH}" rx="34" fill="#101316" stroke="#263036" stroke-width="1.5"/>
      <rect x="${x + Math.round(phoneW / 2) - 40}" y="${phoneY + 9}" width="80" height="8" rx="4" fill="#1d2428"/>
    `;
    })
    .join("\n");

  const backdropSvg = Buffer.from(`
  <svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="mobAura" cx="50%" cy="0%" r="80%">
        <stop offset="0%" stop-color="#00df81" stop-opacity="0.14"/>
        <stop offset="55%" stop-color="#041911" stop-opacity="0.06"/>
        <stop offset="100%" stop-color="#020304" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="#020304"/>
    <rect width="${W}" height="${H}" fill="url(#mobAura)"/>
    ${phoneSvgs}
    <text x="${W / 2}" y="${H - 14}" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" fill="#6f8089">MOBILE RESPONSIVE · 390×844 @2x · AMOLED OBSIDIAN FROSTED TOKENS</text>
  </svg>`);

  const composites = await Promise.all(
    phones.map(async (p, i) => {
      const x = padX + i * (phoneW + gap);
      const shot = await roundResize(rawPath(p.file), screenW, screenH, 24);
      return {
        input: shot,
        left: x + bezel,
        top: phoneY + topBezel,
      };
    }),
  );

  const composed = sharp(backdropSvg).composite(composites);
  await writeOptimizedPng(composed, path.join(OUT_DIR, "mobile-showcase.png"));
}

async function main(): Promise<void> {
  mkdirSync(SCREENS_DIR, { recursive: true });
  await buildHeroShowcase();
  await buildHubsMosaic();
  await buildThemeSplit();
  await buildMobileShowcase();

  const screenMap: Array<[string, string]> = [
    ["terminal-dark.png", "terminal.png"],
    ["terminal-command-palette.png", "command-palette.png"],
    ["macro.png", "macro.png"],
    ["portfolio.png", "portfolio.png"],
    ["shadow-audit.png", "shadow-audit.png"],
    ["copilot.png", "copilot.png"],
    ["gate-finance.png", "gate-finance.png"],
  ];

  for (const [rawName, outName] of screenMap) {
    await buildFramedScreen(rawName, outName);
  }
  console.log("[compose-docs] All 11 visual assets generated cleanly.");
}

main().catch((err) => {
  console.error("[compose-docs] FAILED:", err);
  process.exit(1);
});
