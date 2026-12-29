import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const ROOT = process.cwd();
type PackageManifest = {
  name: string;
  exports: Record<string, string | { types: string; import: string }>;
  dependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
};

async function buildPackage(dir: string) {
  const pkgDir = join(ROOT, "packages", dir);
  const pkg: PackageManifest = await Bun.file(join(pkgDir, "package.json")).json();
  const distDir = join(pkgDir, "dist");
  const srcDir = join(pkgDir, "src");
  const targets = Object.values(pkg.exports);
  const entrypoints = targets.flatMap((target) => {
    if (typeof target === "string") return []; // CSS is shipped as source.
    const file = target.import.replace(/^\.\/dist\//, "").replace(/\.js$/, ".ts");
    return [join(srcDir, file)];
  });
  const deps = Object.keys({ ...pkg.dependencies, ...pkg.peerDependencies });

  rmSync(distDir, { recursive: true, force: true });
  const tsc = Bun.spawnSync(["bunx", "tsc", "-p", join(pkgDir, "tsconfig.json")], {
    cwd: ROOT,
    stdout: "pipe",
    stderr: "pipe",
  });
  if (tsc.exitCode !== 0) {
    throw new Error(`[${pkg.name}] tsc failed:\n${tsc.stdout.toString()}\n${tsc.stderr.toString()}`);
  }

  const result = await Bun.build({
    entrypoints,
    outdir: distDir,
    root: srcDir,
    format: "esm",
    target: "browser",
    minify: true,
    // Share singleton state across entry points, e.g. registered instruments.
    splitting: entrypoints.length > 1,
    external: deps.flatMap((name) => [name, name + "/*"]),
  });
  if (!result.success) throw new AggregateError(result.logs, `[${pkg.name}] build failed`);

  for (const target of targets) {
    for (const file of typeof target === "string" ? [target] : Object.values(target)) {
      if (!existsSync(join(pkgDir, file))) throw new Error(`[${pkg.name}] missing export ${file}`);
    }
  }
  const bytes = readFileSync(join(distDir, "index.js"));
  const size = (bytes.length / 1024).toFixed(1);
  const gzip = (gzipSync(bytes).length / 1024).toFixed(1);
  console.log(`✓ ${pkg.name.padEnd(23)} index.js ${size} kB (${gzip} kB gzip) + .d.ts`);
}

// Dependencies must emit their declarations before downstream packages compile.
for (const dir of [
  "core", "sessions", "react", "ui",
  "market-data", "risk", "analytics", "trading-ui", "streaming", "trading-time",
]) {
  await buildPackage(dir);
}
