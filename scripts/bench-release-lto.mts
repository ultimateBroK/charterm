#!/usr/bin/env bun
/**
 * Release LTO benchmark: compares `lto = false` (Cargo.toml baseline) against
 * `CARGO_PROFILE_RELEASE_LTO=thin` without mutating Cargo.toml or clobbering
 * `target/release`.
 *
 * Usage:
 *   bun run scripts/bench-release-lto.mts --dry-run
 *   bun run scripts/bench-release-lto.mts --runs 3 --out /tmp/lto-bench.json
 */

import {
  cpSync,
  existsSync,
  mkdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import net from "node:net";
import path from "node:path";

export const BENCH_TARGET_ROOT = "/tmp/charterm-lto-bench";
const DEFAULT_SMC_BARS = 512;
const DEFAULT_SMC_ITERATIONS = 100;
const HEALTHZ_PROBES_PER_RUN = 40;

export type LtoMode = "false" | "thin";

export interface CliOptions {
  dryRun: boolean;
  runs: number;
  outPath: string | null;
  help: boolean;
}

export interface BenchStepPlan {
  lto: LtoMode;
  label: string;
  targetDir: string;
  cargoArgs: string[];
  env: {
    CARGO_PROFILE_RELEASE_LTO: LtoMode;
  };
  serverBinaryPath: string;
  coreLibPath: string;
}

export interface LtoProfileSample {
  buildSeconds: number;
  binaryBytes: number;
  healthzP50Ms?: number;
  healthzP99Ms?: number;
  smcThroughputPerSec?: number;
}

export interface LtoComparisonResult {
  baseline: LtoProfileSample;
  thin: LtoProfileSample;
  buildTimeDeltaPct: number;
  binarySizeDeltaPct: number;
  healthzP50DeltaPct: number | null;
  healthzP99DeltaPct: number | null;
  smcThroughputDeltaPct: number | null;
  summary: string;
}

export interface BenchReport {
  generatedAt: string;
  runs: number;
  targetRoot: string;
  cargoTomlMutated: false;
  comparison: LtoComparisonResult;
}

const HELP_TEXT = `Usage: bun run scripts/bench-release-lto.mts [options]

Compares Cargo release builds with CARGO_PROFILE_RELEASE_LTO=false (baseline)
vs CARGO_PROFILE_RELEASE_LTO=thin using isolated --target-dir directories under
${BENCH_TARGET_ROOT}. Never mutates Cargo.toml.

Options:
  --dry-run        Print planned commands and target directories without building
  --runs <N>       Number of measurement rounds per profile (default: 1)
  --out <path>     Write JSON benchmark report to <path>
  -h, --help       Show this help
`;

export function parseCliArgs(argv: string[]): CliOptions {
  const opts: CliOptions = {
    dryRun: false,
    runs: 1,
    outPath: null,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--dry-run") {
      opts.dryRun = true;
    } else if (arg === "--runs") {
      const raw = argv[++i];
      if (!raw) throw new Error("Missing value for --runs");
      const parsed = Number.parseInt(raw, 10);
      if (!Number.isFinite(parsed) || parsed < 1 || String(parsed) !== raw.trim()) {
        throw new Error(`Invalid --runs value "${raw}": expected positive integer`);
      }
      opts.runs = parsed;
    } else if (arg === "--out") {
      const raw = argv[++i];
      if (!raw) throw new Error("Missing value for --out");
      opts.outPath = raw;
    } else if (arg === "--help" || arg === "-h") {
      opts.help = true;
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }

  return opts;
}

function serverBinaryName(): string {
  return process.platform === "win32" ? "charterm_server.exe" : "charterm_server";
}

function coreLibName(): string {
  if (process.platform === "win32") return "charterm_core.dll";
  if (process.platform === "darwin") return "libcharterm_core.dylib";
  return "libcharterm_core.so";
}

export function buildBenchPlan(_opts: CliOptions): BenchStepPlan[] {
  const modes: LtoMode[] = ["false", "thin"];
  return modes.map((lto) => {
    const targetDir = path.posix.join(BENCH_TARGET_ROOT, `lto-${lto}`);
    const releaseDir = path.posix.join(targetDir, "release");
    return {
      lto,
      label: lto === "false" ? "baseline (lto=false)" : "candidate (lto=thin)",
      targetDir,
      cargoArgs: [
        "build",
        "--release",
        "--workspace",
        "--locked",
        "--target-dir",
        targetDir,
      ],
      env: {
        CARGO_PROFILE_RELEASE_LTO: lto,
      },
      serverBinaryPath: path.posix.join(releaseDir, serverBinaryName()),
      coreLibPath: path.posix.join(releaseDir, coreLibName()),
    };
  });
}

export function pctDelta(baseline: number, candidate: number): number {
  if (!Number.isFinite(baseline) || !Number.isFinite(candidate) || baseline <= 0) {
    return 0;
  }
  return ((candidate - baseline) / baseline) * 100;
}

function optionalPctDelta(
  baseline: number | undefined,
  candidate: number | undefined,
): number | null {
  if (baseline === undefined || candidate === undefined) return null;
  return pctDelta(baseline, candidate);
}

function formatSignedPct(delta: number): string {
  if (!Number.isFinite(delta)) return "+0.00%";
  const sign = delta >= 0 ? "+" : "";
  return `${sign}${delta.toFixed(2)}%`;
}

export function formatLtoComparison(
  baseline: LtoProfileSample,
  thin: LtoProfileSample,
): LtoComparisonResult {
  const buildTimeDeltaPct = pctDelta(baseline.buildSeconds, thin.buildSeconds);
  const binarySizeDeltaPct = pctDelta(baseline.binaryBytes, thin.binaryBytes);
  const healthzP50DeltaPct = optionalPctDelta(baseline.healthzP50Ms, thin.healthzP50Ms);
  const healthzP99DeltaPct = optionalPctDelta(baseline.healthzP99Ms, thin.healthzP99Ms);
  const smcThroughputDeltaPct = optionalPctDelta(
    baseline.smcThroughputPerSec,
    thin.smcThroughputPerSec,
  );

  const lines = [
    `Build time:      ${baseline.buildSeconds.toFixed(2)}s -> ${thin.buildSeconds.toFixed(2)}s (${formatSignedPct(buildTimeDeltaPct)})`,
    `Binary size:     ${baseline.binaryBytes} B -> ${thin.binaryBytes} B (${formatSignedPct(binarySizeDeltaPct)})`,
  ];
  if (
    healthzP50DeltaPct !== null &&
    baseline.healthzP50Ms !== undefined &&
    thin.healthzP50Ms !== undefined
  ) {
    lines.push(
      `/healthz p50:    ${baseline.healthzP50Ms.toFixed(3)}ms -> ${thin.healthzP50Ms.toFixed(3)}ms (${formatSignedPct(healthzP50DeltaPct)})`,
    );
  }
  if (
    healthzP99DeltaPct !== null &&
    baseline.healthzP99Ms !== undefined &&
    thin.healthzP99Ms !== undefined
  ) {
    lines.push(
      `/healthz p99:    ${baseline.healthzP99Ms.toFixed(3)}ms -> ${thin.healthzP99Ms.toFixed(3)}ms (${formatSignedPct(healthzP99DeltaPct)})`,
    );
  }
  if (
    smcThroughputDeltaPct !== null &&
    baseline.smcThroughputPerSec !== undefined &&
    thin.smcThroughputPerSec !== undefined
  ) {
    lines.push(
      `SMC throughput:  ${baseline.smcThroughputPerSec.toFixed(1)} scans/s -> ${thin.smcThroughputPerSec.toFixed(1)} scans/s (${formatSignedPct(smcThroughputDeltaPct)})`,
    );
  }

  return {
    baseline,
    thin,
    buildTimeDeltaPct,
    binarySizeDeltaPct,
    healthzP50DeltaPct,
    healthzP99DeltaPct,
    smcThroughputDeltaPct,
    summary: lines.join("\n"),
  };
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx] ?? 0;
}

function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      if (!addr || typeof addr === "string") {
        srv.close(() => reject(new Error("Failed to resolve ephemeral port")));
        return;
      }
      const { port } = addr;
      srv.close((err) => {
        if (err) reject(err);
        else resolve(port);
      });
    });
  });
}

async function waitForHealthz(baseUrl: string, timeoutMs = 15_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/healthz`, {
        signal: AbortSignal.timeout(1000),
      });
      if (res.ok) return;
    } catch {
      // Server still booting
    }
    await Bun.sleep(100);
  }
  throw new Error(`Timed out waiting for ${baseUrl}/healthz`);
}

async function probeHealthzLatency(
  step: BenchStepPlan,
  runs: number,
  rootDir: string,
): Promise<{ p50Ms: number; p99Ms: number }> {
  const runtimeDir = path.join(BENCH_TARGET_ROOT, `runtime-${step.lto}`);
  rmSync(runtimeDir, { recursive: true, force: true });
  mkdirSync(path.join(runtimeDir, "data"), { recursive: true });
  mkdirSync(path.join(runtimeDir, "dist", "client"), { recursive: true });
  mkdirSync(path.join(runtimeDir, "public"), { recursive: true });
  const drizzleSrc = path.join(rootDir, "drizzle");
  if (existsSync(drizzleSrc)) {
    cpSync(drizzleSrc, path.join(runtimeDir, "drizzle"), { recursive: true });
  }

  const port = await findFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const proc = Bun.spawn([step.serverBinaryPath], {
    cwd: runtimeDir,
    env: {
      ...process.env,
      PORT: String(port),
      NO_PROXY: "127.0.0.1,localhost",
      no_proxy: "127.0.0.1,localhost",
    },
    stdout: "ignore",
    stderr: "pipe",
  });

  const samples: number[] = [];
  try {
    await waitForHealthz(baseUrl);
    const totalRequests = runs * HEALTHZ_PROBES_PER_RUN;
    // Warm-up requests
    for (let i = 0; i < 5; i++) {
      await fetch(`${baseUrl}/healthz`);
    }
    for (let i = 0; i < totalRequests; i++) {
      const t0 = performance.now();
      const res = await fetch(`${baseUrl}/healthz`);
      if (!res.ok) {
        throw new Error(`/healthz returned HTTP ${res.status}`);
      }
      await res.arrayBuffer();
      samples.push(performance.now() - t0);
    }
  } finally {
    try {
      proc.kill("SIGTERM");
    } catch {
      // ignore
    }
    await proc.exited;
    rmSync(runtimeDir, { recursive: true, force: true });
  }

  samples.sort((a, b) => a - b);
  return {
    p50Ms: percentile(samples, 50),
    p99Ms: percentile(samples, 99),
  };
}

function measureSmcThroughput(coreLibPath: string, runs: number): number {
  const iterations = runs * DEFAULT_SMC_ITERATIONS;
  const inlineScript = `
    import { dlopen, ptr } from "bun:ffi";
    const libPath = process.env.BENCH_CORE_LIB;
    const barsCount = ${DEFAULT_SMC_BARS};
    const iterations = ${iterations};
    const buf = new Float64Array(barsCount * 6);
    for (let i = 0; i < barsCount; i++) {
      const b = i * 6;
      const base = 1.08 + Math.sin(i / 5) * 0.003;
      buf[b] = 1700000000 + i * 900;
      buf[b + 1] = base;
      buf[b + 2] = base + 0.002;
      buf[b + 3] = base - 0.001;
      buf[b + 4] = base + 0.001;
      buf[b + 5] = 150;
    }
    const { symbols } = dlopen(libPath, {
      charterm_smc_scan_binary: { args: ["ptr", "u64", "u64"], returns: "ptr" },
      charterm_free_string: { args: ["ptr"], returns: "void" },
    });
    for (let i = 0; i < 5; i++) {
      const p = symbols.charterm_smc_scan_binary(ptr(buf), BigInt(barsCount), 5n);
      if (p) symbols.charterm_free_string(p);
    }
    const t0 = performance.now();
    for (let i = 0; i < iterations; i++) {
      const p = symbols.charterm_smc_scan_binary(ptr(buf), BigInt(barsCount), 5n);
      if (p) symbols.charterm_free_string(p);
    }
    const elapsedSec = (performance.now() - t0) / 1000;
    console.log(JSON.stringify({ scansPerSec: elapsedSec > 0 ? iterations / elapsedSec : 0 }));
  `;

  const res = Bun.spawnSync(["bun", "-e", inlineScript], {
    env: {
      ...process.env,
      BENCH_CORE_LIB: coreLibPath,
    },
    stdout: "pipe",
    stderr: "pipe",
  });
  if (res.exitCode !== 0) {
    const err = new TextDecoder().decode(res.stderr).trim();
    throw new Error(`SMC throughput subprocess failed: ${err}`);
  }
  const stdout = new TextDecoder().decode(res.stdout).trim();
  const parsed = JSON.parse(stdout) as { scansPerSec: number };
  return parsed.scansPerSec;
}

async function runProfile(
  step: BenchStepPlan,
  runs: number,
  rootDir: string,
): Promise<LtoProfileSample> {
  mkdirSync(step.targetDir, { recursive: true });
  console.log(`\n[bench-lto] Building ${step.label} -> ${step.targetDir}`);

  const buildStart = performance.now();
  const buildProc = Bun.spawnSync(["cargo", ...step.cargoArgs], {
    cwd: rootDir,
    env: {
      ...process.env,
      CARGO_PROFILE_RELEASE_LTO: step.env.CARGO_PROFILE_RELEASE_LTO,
    },
    stdout: "inherit",
    stderr: "inherit",
  });
  const buildSeconds = (performance.now() - buildStart) / 1000;

  if (buildProc.exitCode !== 0) {
    throw new Error(`cargo build failed for lto=${step.lto} (exit ${buildProc.exitCode})`);
  }
  if (!existsSync(step.serverBinaryPath)) {
    throw new Error(`Missing built binary: ${step.serverBinaryPath}`);
  }
  const binaryBytes = statSync(step.serverBinaryPath).size;

  const healthz = await probeHealthzLatency(step, runs, rootDir);
  const smcThroughputPerSec = existsSync(step.coreLibPath)
    ? measureSmcThroughput(step.coreLibPath, runs)
    : undefined;

  return {
    buildSeconds,
    binaryBytes,
    healthzP50Ms: healthz.p50Ms,
    healthzP99Ms: healthz.p99Ms,
    smcThroughputPerSec,
  };
}

function printDryRun(plan: BenchStepPlan[], opts: CliOptions): void {
  console.log(`[bench-lto] DRY RUN (runs=${opts.runs}, cargoTomlMutated=false)`);
  for (const step of plan) {
    console.log(`\n▸ ${step.label}`);
    console.log(
      `  CARGO_PROFILE_RELEASE_LTO=${step.env.CARGO_PROFILE_RELEASE_LTO} cargo ${step.cargoArgs.join(" ")}`,
    );
    console.log(`  server binary: ${step.serverBinaryPath}`);
    console.log(`  core library:  ${step.coreLibPath}`);
    console.log(
      `  probes:        /healthz (${opts.runs * HEALTHZ_PROBES_PER_RUN} reqs), SMC scan (${opts.runs * DEFAULT_SMC_ITERATIONS} scans x ${DEFAULT_SMC_BARS} bars)`,
    );
  }
  if (opts.outPath) {
    console.log(`\n  report output: ${opts.outPath}`);
  }
}

async function main(): Promise<void> {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP_TEXT);
    return;
  }

  const rootDir = path.resolve(import.meta.dir, "..");
  const plan = buildBenchPlan(opts);

  if (opts.dryRun) {
    printDryRun(plan, opts);
    return;
  }

  const baselinePlan = plan[0]!;
  const thinPlan = plan[1]!;

  const baseline = await runProfile(baselinePlan, opts.runs, rootDir);
  const thin = await runProfile(thinPlan, opts.runs, rootDir);
  const comparison = formatLtoComparison(baseline, thin);

  console.log("\n[bench-lto] Summary (Cargo.toml unchanged at lto=false):");
  console.log(comparison.summary);

  if (opts.outPath) {
    const report: BenchReport = {
      generatedAt: new Date().toISOString(),
      runs: opts.runs,
      targetRoot: BENCH_TARGET_ROOT,
      cargoTomlMutated: false,
      comparison,
    };
    mkdirSync(path.dirname(path.resolve(opts.outPath)), { recursive: true });
    writeFileSync(opts.outPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
    console.log(`\n[bench-lto] Wrote report to ${opts.outPath}`);
  }
}

if (import.meta.main) {
  main().catch((err: unknown) => {
    console.error("[bench-release-lto] ERROR:", err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
