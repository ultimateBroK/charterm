#!/usr/bin/env bun
import { existsSync } from "node:fs";
import path from "node:path";
import { rustServerBinaryName } from "../lib/common/dev-runner";

const root = process.cwd();
const binPath = path.join(root, "target", "release", rustServerBinaryName());
if (!existsSync(binPath)) {
  console.error(`[start-rust] missing binary: ${binPath} (run "bun run build:rust" first)`);
  process.exit(1);
}

const proc = Bun.spawn([binPath], {
  cwd: root,
  env: process.env,
  stdin: "inherit",
  stdout: "inherit",
  stderr: "inherit",
});

process.on("SIGINT", () => {
  try {
    proc.kill();
  } catch {
    // ignore
  }
});
if (process.platform !== "win32") {
  process.on("SIGTERM", () => {
    try {
      proc.kill("SIGTERM");
    } catch {
      // ignore
    }
  });
}

process.exit(await proc.exited);
