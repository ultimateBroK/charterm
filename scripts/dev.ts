#!/usr/bin/env bun
/**
 * Unified dev launcher: runs Rust `charterm_server` (:3001) alongside
 * `rsbuild dev` (:3000) proxying `/api` and `/healthz` to the Rust server.
 */
import { existsSync } from "node:fs";
import path from "node:path";
import {
  buildDevProxyEnv,
  isRustServerHealthy,
  resolveRustServerCommand,
  rustServerBinaryName,
} from "../lib/common/dev-runner";

const ROOT = process.cwd();
const RUST_PORT = Number(process.env.CHARTERM_RUST_PORT || 3001);
const RUST_URL = `http://127.0.0.1:${RUST_PORT}`;

async function waitForHealth(
  proc: Bun.Subprocess,
  timeoutMs: number,
): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (proc.exitCode !== null) return false;
    if (await isRustServerHealthy(RUST_URL, 500)) return true;
    await Bun.sleep(200);
  }
  return false;
}

function terminateChild(proc: Bun.Subprocess | null) {
  if (!proc || proc.exitCode !== null) return;
  try {
    if (process.platform === "win32") {
      proc.kill();
    } else {
      proc.kill("SIGTERM");
    }
  } catch {
    // ignore
  }
  if (process.platform !== "win32") {
    setTimeout(() => {
      if (proc.exitCode === null) {
        try {
          proc.kill("SIGKILL");
        } catch {
          // ignore
        }
      }
    }, 3000).unref();
  }
}

async function main() {
  let rustProc: Bun.Subprocess | null = null;
  let rsbuildProc: Bun.Subprocess | null = null;
  let shuttingDown = false;

  const shutdown = (code = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    terminateChild(rsbuildProc);
    terminateChild(rustProc);
    process.exit(code);
  };

  process.on("SIGINT", () => shutdown(0));
  if (process.platform !== "win32") {
    process.on("SIGTERM", () => shutdown(0));
  }

  const alreadyRunning = await isRustServerHealthy(RUST_URL, 500);
  if (alreadyRunning) {
    console.log(`[dev] Reusing healthy charterm_server at ${RUST_URL}`);
  } else {
    const binName = rustServerBinaryName();
    const releaseBin = path.join(ROOT, "target", "release", binName);
    const debugBin = path.join(ROOT, "target", "debug", binName);
    const cmd = resolveRustServerCommand({
      releaseExists: existsSync(releaseBin),
      debugExists: existsSync(debugBin),
    });
    const isCargoRun = cmd[0] === "cargo";
    console.log(`[dev] Starting ${cmd.join(" ")} on ${RUST_URL}...`);
    rustProc = Bun.spawn(cmd, {
      cwd: ROOT,
      env: { ...process.env, PORT: String(RUST_PORT) },
      stdin: "inherit",
      stdout: "inherit",
      stderr: "inherit",
    });

    const healthy = await waitForHealth(rustProc, isCargoRun ? 120_000 : 15_000);
    if (!healthy) {
      console.error(`[dev] charterm_server failed to become healthy on ${RUST_URL}`);
      shutdown(1);
      return;
    }
    console.log(`[dev] charterm_server healthy at ${RUST_URL}`);

    rustProc.exited.then((code) => {
      if (!shuttingDown) {
        console.error(`[dev] charterm_server exited unexpectedly (code ${code})`);
        shutdown(code || 1);
      }
    });
  }

  rsbuildProc = Bun.spawn(["bunx", "rsbuild", "dev"], {
    cwd: ROOT,
    env: buildDevProxyEnv({ rustPort: RUST_PORT, baseEnv: process.env }),
    stdin: "inherit",
    stdout: "inherit",
    stderr: "inherit",
  });

  const rsExit = await rsbuildProc.exited;
  shutdown(rsExit);
}

main();
