#!/usr/bin/env bun
/**
 * Generates all unified rounded-square (App Icon, rx=8 / 25% radius) brand SVGs and PNGs in public/.
 * Matches `components/brand/product-logo.tsx` so favicons, PWA icons, README, and in-app chrome stay 100% consistent.
 *
 * Run: bun run scripts/generate-brand-icons.ts
 */

import { writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const PUBLIC_DIR = path.resolve(import.meta.dir, "../public");

function buildLogoSvg(pixelSize: number, markScale = 0.78): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="${pixelSize}" height="${pixelSize}">
  <defs>
    <linearGradient id="cGradient" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#00f7be"/>
      <stop offset="100%" stop-color="#008b6e"/>
    </linearGradient>
    <linearGradient id="bgGradient" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0a241f"/>
      <stop offset="100%" stop-color="#03120f"/>
    </linearGradient>
    <linearGradient id="borderGradient" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#00f7be" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#008b6e" stop-opacity="0.18"/>
    </linearGradient>
    <linearGradient id="chartGradient" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#00c59c"/>
      <stop offset="50%" stop-color="#00e0af"/>
      <stop offset="100%" stop-color="#00ffcc"/>
    </linearGradient>
    <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="0.65" result="blur"/>
      <feComposite in="SourceGraphic" in2="blur" operator="over"/>
    </filter>
  </defs>

  <!-- App-icon rounded square (rx=8 / 25% radius) -->
  <rect x="0.4" y="0.4" width="31.2" height="31.2" rx="8" ry="8"
        fill="url(#bgGradient)"
        stroke="url(#borderGradient)"
        stroke-width="0.8"/>

  <!-- Stylized 'C' mark with glowing ascending chart arrow -->
  <g transform="translate(16, 16) scale(${markScale}) translate(-16, -16)">
    <path d="M 22 12.5 C 22 9.5, 19.5 7.5, 16 7.5 C 12.5 7.5, 10 9.5, 10 12.5 L 10 19.5 C 10 22.5, 12.5 24.5, 16 24.5 C 19.5 24.5, 22 22.5, 22 19.5"
          fill="none"
          stroke="url(#cGradient)"
          stroke-width="3.1"
          stroke-linecap="round"
          stroke-linejoin="round"/>
    <polyline points="13,18 17,17 20,14 24,10 27,7"
              fill="none"
              stroke="url(#chartGradient)"
              stroke-width="1.65"
              stroke-linecap="round"
              stroke-linejoin="round"
              filter="url(#glow)"/>
    <polyline points="27,7 25,7 27,7 27,9"
              fill="none"
              stroke="#00ffcc"
              stroke-width="1.65"
              stroke-linecap="round"
              stroke-linejoin="round"/>
  </g>
</svg>
`;
}

const SVG_TARGETS: ReadonlyArray<{ name: string; size: number; scale?: number }> = [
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
  { name: "android-chrome-192x192-maskable.svg", size: 192, scale: 0.7 },
  { name: "android-chrome-512x512.svg", size: 512 },
  { name: "android-chrome-512x512-maskable.svg", size: 512, scale: 0.7 },
];

const PNG_TARGETS: ReadonlyArray<{ name: string; size: number; scale?: number }> = [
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
  { name: "android-chrome-192x192-maskable.png", size: 192, scale: 0.7 },
  { name: "android-chrome-512x512.png", size: 512 },
  { name: "android-chrome-512x512-maskable.png", size: 512, scale: 0.7 },
];

async function main(): Promise<void> {
  for (const t of SVG_TARGETS) {
    const svg = buildLogoSvg(t.size, t.scale ?? 0.78);
    writeFileSync(path.join(PUBLIC_DIR, t.name), svg, "utf8");
  }

  for (const t of PNG_TARGETS) {
    // Render from high-res 512px SVG buffer then downscale for razor-sharp antialiased rounded corners
    const svg = buildLogoSvg(512, t.scale ?? 0.78);
    await sharp(Buffer.from(svg), { density: 144 })
      .resize(t.size, t.size, { kernel: sharp.kernel.lanczos3 })
      .png({ compressionLevel: 9 })
      .toFile(path.join(PUBLIC_DIR, t.name));
  }

  console.log(
    `[brand-icons] Generated ${SVG_TARGETS.length} rounded SVGs + ${PNG_TARGETS.length} rounded PNGs in public/`,
  );
}

main().catch((err) => {
  console.error("[brand-icons] FAILED:", err);
  process.exit(1);
});
