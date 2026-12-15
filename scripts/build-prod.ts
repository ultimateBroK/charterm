#!/usr/bin/env bun
/**
 * Parallel production build: runs `rsbuild build` (dist/client) and
 * `cargo build --release --workspace --locked` (target/release) concurrently.
 */
export {};

const ROOT = process.cwd();

async function main() {
  const uiProc = Bun.spawn(["bun", "run", "build"], {
    cwd: ROOT,
    stdin: "inherit",
    stdout: "inherit",
    stderr: "inherit",
  });

  const rustProc = Bun.spawn(["bun", "run", "build:rust"], {
    cwd: ROOT,
    stdin: "inherit",
    stdout: "inherit",
    stderr: "inherit",
  });

  const [uiCode, rustCode] = await Promise.all([uiProc.exited, rustProc.exited]);
  if (uiCode !== 0 || rustCode !== 0) {
    process.exit(uiCode !== 0 ? uiCode : rustCode);
  }
}

await main();
