#!/usr/bin/env bun
/**
 * Deterministic production build:
 *   UI pipeline: packages:build -> typecheck -> build (dist/client) -> prune dist/server
 *   Rust pipeline: cargo build --release --workspace --locked (target/release)
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

function dirSizeBytes(dir: string): number {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      total += dirSizeBytes(full);
    } else if (entry.isFile()) {
      total += fs.lstatSync(full).size;
    }
  }
  return total;
}

export function pruneUnusedServerOutput(distDir: string): {
  removed: boolean;
  bytesFreed: number;
} {
  const serverDir = path.join(path.resolve(distDir), "server");
  if (!fs.existsSync(serverDir)) {
    return { removed: false, bytesFreed: 0 };
  }
  const stat = fs.lstatSync(serverDir);
  if (!stat.isDirectory()) {
    return { removed: false, bytesFreed: 0 };
  }
  const bytesFreed = dirSizeBytes(serverDir);
  fs.rmSync(serverDir, { recursive: true, force: true });
  return { removed: true, bytesFreed };
}

async function runStep(cmd: string[], label: string): Promise<number> {
  const proc = Bun.spawn(cmd, {
    cwd: ROOT,
    stdin: "inherit",
    stdout: "inherit",
    stderr: "inherit",
  });
  const code = await proc.exited;
  if (code !== 0) {
    console.error(`[build-prod] ${label} failed with exit code ${code}`);
  }
  return code;
}

async function main() {
  const uiPipeline = (async () => {
    for (const [cmd, label] of [
      [["bun", "run", "packages:build"], "packages:build"],
      [["bun", "run", "typecheck"], "typecheck"],
      [["bun", "run", "build"], "build"],
    ] as const) {
      const code = await runStep([...cmd], label);
      if (code !== 0) return code;
    }
    const pruned = pruneUnusedServerOutput(path.join(ROOT, "dist"));
    if (pruned.removed) {
      console.log(
        `[build-prod] pruned retired dist/server (${(pruned.bytesFreed / 1024 / 1024).toFixed(1)} MB freed)`,
      );
    }
    return 0;
  })();

  const rustPipeline = runStep(["bun", "run", "build:rust"], "build:rust");
  const [uiCode, rustCode] = await Promise.all([uiPipeline, rustPipeline]);
  if (uiCode !== 0 || rustCode !== 0) {
    process.exit(uiCode !== 0 ? uiCode : rustCode);
  }
}

if (import.meta.main) {
  await main();
}
