#!/usr/bin/env bun
/**
 * Generates all unified flat obsidian (#000000) Stepped C brand SVGs and PNGs in public/.
 * Matches `components/brand/product-logo.tsx` so favicons, PWA icons, README, and in-app chrome stay 100% consistent.
 *
 * Run: bun run scripts/generate-brand-icons.ts
 */

import { writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const PUBLIC_DIR = path.resolve(import.meta.dir, "../public");

/** Keep in exact sync with STEPPED_C_PATH in components/brand/product-logo.tsx */
const STEPPED_C_PATH =
  "M 11.8 6.5 H 20.2 A 1.6 1.6 0 0 1 21.8 8.1 V 9.4 A 1.0 1.0 0 0 0 22.8 10.4 H 24.0 A 1.5 1.5 0 0 1 25.5 11.9 V 13.8 H 21.3 V 11.6 A 0.8 0.8 0 0 0 20.5 10.8 H 11.8 A 0.8 0.8 0 0 0 11.0 11.6 V 20.4 A 0.8 0.8 0 0 0 11.8 21.2 H 20.5 A 0.8 0.8 0 0 0 21.3 20.4 V 18.2 H 25.5 V 20.1 A 1.5 1.5 0 0 1 24.0 21.6 H 22.8 A 1.0 1.0 0 0 0 21.8 22.6 V 23.9 A 1.6 1.6 0 0 1 20.2 25.5 H 11.8 A 1.6 1.6 0 0 1 10.2 23.9 V 22.6 A 1.0 1.0 0 0 0 9.2 21.6 H 8.0 A 1.5 1.5 0 0 1 6.5 20.1 V 11.9 A 1.5 1.5 0 0 1 8.0 10.4 H 9.2 A 1.0 1.0 0 0 0 10.2 9.4 V 8.1 A 1.6 1.6 0 0 1 11.8 6.5 Z";

function buildLogoSvg(pixelSize: number, opts?: { maskable?: boolean }): string {
  const maskable = opts?.maskable ?? false;

  if (maskable) {
    // Full-bleed obsidian square so OS adaptive masks never clip rounded corners or hairlines.
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="${pixelSize}" height="${pixelSize}">
  <rect width="32" height="32" fill="#000000"/>
  <g transform="translate(16 16) scale(0.85) translate(-16 -16)">
    <path d="${STEPPED_C_PATH}" fill="#ffffff"/>
  </g>
</svg>
`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="${pixelSize}" height="${pixelSize}">
  <rect width="32" height="32" rx="8" ry="8" fill="#000000"/>
  <rect x="0.5" y="0.5" width="31" height="31" rx="7.5" ry="7.5" fill="none" stroke="#ffffff" stroke-opacity="0.14" stroke-width="1"/>
  <path d="${STEPPED_C_PATH}" fill="#ffffff"/>
</svg>
`;
}

const SVG_TARGETS: ReadonlyArray<{ name: string; size: number; maskable?: boolean }> = [
  { name: "favicon.svg", size: 512 },
  { name: "favicon-16x16.svg", size: 16 },
  { name: "favicon-32x32.svg", size: 32 },
  { name: "favicon-48x48.svg", size: 48 },
  { name: "favicon-64x64.svg", size: 64 },
  { name: "favicon-96x96.svg", size: 96 },
  { name: "favicon-128x128.svg", size: 128 },
  { name: "apple-touch-icon-152x152.svg", size: 152 },
  { name: "apple-touch-icon-180x180.svg", size: 180 },
  { name: "android-chrome-192x192.svg", size: 192 },
  { name: "android-chrome-192x192-maskable.svg", size: 192, maskable: true },
  { name: "android-chrome-512x512.svg", size: 512 },
  { name: "android-chrome-512x512-maskable.svg", size: 512, maskable: true },
];

const PNG_TARGETS: ReadonlyArray<{ name: string; size: number; maskable?: boolean }> = [
  { name: "favicon-16x16.png", size: 16 },
  { name: "favicon-32x32.png", size: 32 },
  { name: "favicon-48x48.png", size: 48 },
  { name: "favicon-64x64.png", size: 64 },
  { name: "favicon-96x96.png", size: 96 },
  { name: "favicon-128x128.png", size: 128 },
  { name: "apple-touch-icon-152x152.png", size: 152 },
  { name: "apple-touch-icon-180x180.png", size: 180 },
  { name: "apple-touch-icon.png", size: 180 },
  { name: "android-chrome-192x192.png", size: 192 },
  { name: "android-chrome-192x192-maskable.png", size: 192, maskable: true },
  { name: "android-chrome-512x512.png", size: 512 },
  { name: "android-chrome-512x512-maskable.png", size: 512, maskable: true },
];

async function main(): Promise<void> {
  for (const t of SVG_TARGETS) {
    const svg = buildLogoSvg(t.size, { maskable: t.maskable });
    writeFileSync(path.join(PUBLIC_DIR, t.name), svg, "utf8");
  }

  for (const t of PNG_TARGETS) {
    // Render from high-res 512px SVG buffer then downscale for razor-sharp antialiased rounded corners
    const svg = buildLogoSvg(512, { maskable: t.maskable });
    await sharp(Buffer.from(svg), { density: 144 })
      .resize(t.size, t.size, { kernel: sharp.kernel.lanczos3 })
      .png({ compressionLevel: 9 })
      .toFile(path.join(PUBLIC_DIR, t.name));
  }

  console.log(
    `[brand-icons] Generated ${SVG_TARGETS.length} flat obsidian SVGs + ${PNG_TARGETS.length} PNGs in public/`,
  );
}

main().catch((err) => {
  console.error("[brand-icons] FAILED:", err);
  process.exit(1);
});
