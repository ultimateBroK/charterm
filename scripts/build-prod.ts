#!/usr/bin/env bun
/**
 * Deterministic production build:
 *   UI pipeline: packages:build -> typecheck -> build (dist/client) -> prune dist/server
 *   Rust pipeline: cargo build --release --workspace --locked (target/release)
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = process.cwd();
const LOW_RAM_THRESHOLD_BYTES = 10 * 1024 * 1024 * 1024;

export interface BuildStrategy {
  parallel: boolean;
  cargoJobs: number;
}

export function computeBuildStrategy(
  availableRamBytes: number,
  cpuCount: number,
): BuildStrategy {
  const safeCpus = Math.max(1, cpuCount);
  if (availableRamBytes < LOW_RAM_THRESHOLD_BYTES) {
    return {
      parallel: false,
      cargoJobs: Math.max(2, Math.min(8, Math.floor(safeCpus / 3))),
    };
  }
  return {
    parallel: true,
    cargoJobs: Math.max(2, Math.min(12, Math.floor(safeCpus / 2))),
  };
}

function readAvailableRamBytes(): number {
  try {
    const meminfo = fs.readFileSync("/proc/meminfo", "utf8");
    const match = meminfo.match(/^MemAvailable:\s+(\d+)\s+kB$/m);
    if (match) return Number.parseInt(match[1], 10) * 1024;
  } catch {
    // Non-Linux fallback
  }
  return os.freemem();
}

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

async function runStep(
  cmd: string[],
  label: string,
  extraEnv?: Record<string, string>,
): Promise<number> {
  const proc = Bun.spawn(cmd, {
    cwd: ROOT,
    env: extraEnv ? { ...process.env, ...extraEnv } : process.env,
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
  const availBytes = readAvailableRamBytes();
  const cpuCount = os.cpus().length || 4;
  const strategy = computeBuildStrategy(availBytes, cpuCount);
  const availGb = (availBytes / 1024 / 1024 / 1024).toFixed(1);
  console.log(
    `[build-prod] strategy: ${strategy.parallel ? "parallel" : "sequential"} (availRAM=${availGb} GiB, cargoJobs=${strategy.cargoJobs})`,
  );

  const runUiPipeline = async () => {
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
  };

  const runRustPipeline = async () => {
    const cargoEnv: Record<string, string> = {};
    if (!process.env.CARGO_BUILD_JOBS) {
      cargoEnv.CARGO_BUILD_JOBS = String(strategy.cargoJobs);
    }
    return runStep(["bun", "run", "build:rust"], "build:rust", cargoEnv);
  };

  let uiCode = 0;
  let rustCode = 0;
  if (strategy.parallel) {
    [uiCode, rustCode] = await Promise.all([runUiPipeline(), runRustPipeline()]);
  } else {
    uiCode = await runUiPipeline();
    if (uiCode === 0) {
      rustCode = await runRustPipeline();
    }
  }
  if (uiCode !== 0 || rustCode !== 0) {
    process.exit(uiCode !== 0 ? uiCode : rustCode);
  }
}

if (import.meta.main) {
  await main();
}
