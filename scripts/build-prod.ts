#!/usr/bin/env bun
/**
 * Deterministic production build:
 *   UI pipeline: packages:build -> typecheck -> build (dist/client)
 *   Rust pipeline: cargo build --release --workspace --locked (target/release)
 */
export {};

const ROOT = process.cwd();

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
    return 0;
  })();

  const rustPipeline = runStep(["bun", "run", "build:rust"], "build:rust");
  const [uiCode, rustCode] = await Promise.all([uiPipeline, rustPipeline]);
  if (uiCode !== 0 || rustCode !== 0) {
    process.exit(uiCode !== 0 ? uiCode : rustCode);
  }
}

await main();
