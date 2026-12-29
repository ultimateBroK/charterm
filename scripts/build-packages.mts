import { rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { readFileSync } from "node:fs";

const ROOT = process.cwd();

async function buildPackage(opts: {
  name: string;
  dir: string;
  entrypoints: string[];
  external?: string[];
  splitting?: boolean;
}) {
  const pkgDir = join(ROOT, opts.dir);
  const distDir = join(pkgDir, "dist");
  rmSync(distDir, { recursive: true, force: true });

  // 1. Emit .d.ts via tsc
  const tsc = Bun.spawnSync(["bunx", "tsc", "-p", join(pkgDir, "tsconfig.json")], {
    cwd: ROOT,
    stdout: "pipe",
    stderr: "pipe",
  });
  if (tsc.exitCode !== 0) {
    console.error(`[${opts.name}] tsc failed:\n${tsc.stdout.toString()}\n${tsc.stderr.toString()}`);
    process.exit(1);
  }

  // 2. Bundle ESM via bun build
  const res = await Bun.build({
    entrypoints: opts.entrypoints.map((e) => join(pkgDir, "src", e)),
    outdir: distDir,
    root: join(pkgDir, "src"),
    format: "esm",
    target: "browser",
    minify: true,
    splitting: opts.splitting ?? false,
    external: opts.external ?? [],
  });

  if (!res.success) {
    console.error(`[${opts.name}] bun build failed:`, res.logs);
    process.exit(1);
  }

  const indexJs = join(distDir, "index.js");
  const raw = readFileSync(indexJs);
  const gz = gzipSync(raw);
  const sizeKb = (statSync(indexJs).size / 1024).toFixed(1);
  const gzKb = (gz.byteLength / 1024).toFixed(1);
  console.log(`✓ ${opts.name.padEnd(18)} index.js ${sizeKb} kB (${gzKb} kB gzip) + .d.ts`);
}

await buildPackage({
  name: "@auroragl/core",
  dir: "packages/core",
  splitting: true,
  entrypoints: [
    "index.ts",
    "engine/index.ts",
    "drawings/index.ts",
    "adapters.ts",
    "theme.ts",
    "types.ts",
    "series-styles.ts",
    "spatial-math.ts",
    "primitives-renderer.ts",
    "scale-renderer.ts",
    "hud-controller.ts",
    "kinematics.ts",
    "data-buffer.ts",
    "gl-pipeline.ts",
    "candle-animator.ts",
    "label-layer.ts",
    "rolling-dom.ts",
    "normalize-candles.ts",
    "utils/time-ohlc.ts",
  ],
});

await buildPackage({
  name: "@auroragl/sessions",
  dir: "packages/sessions",
  entrypoints: ["index.ts"],
  external: ["@auroragl/core", "@auroragl/core/*"],
});

await buildPackage({
  name: "@auroragl/react",
  dir: "packages/react",
  entrypoints: ["index.ts"],
  external: ["react", "react-dom", "react/jsx-runtime", "@auroragl/core", "@auroragl/core/*"],
});

await buildPackage({
  name: "@auroragl/ui",
  dir: "packages/ui",
  entrypoints: ["index.ts"],
  external: ["react", "react-dom", "react/jsx-runtime", "@auroragl/core", "@auroragl/react"],
});
