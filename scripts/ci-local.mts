#!/usr/bin/env bun
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

type CommitStatusState = "pending" | "success" | "failure" | "error";

interface CliOptions {
  workflow: string;
  job: string;
  event: string;
  image: string;
  context: string;
  repo?: string;
  postStatus: boolean;
  dryRun: boolean;
  allowDirty: boolean;
  help: boolean;
}

const HELP = `Usage: bun run ci:local -- [options]

Runs .forgejo/workflows/ci.yml locally via \`forgejo-runner exec\` in Docker
using an isolated temp HOME (avoids actcache/bolt.db lock with the daemon),
and optionally posts commit status directly to Codeberg.

Options:
  --post-status         POST pending/success/failure status to Codeberg API
                        (requires CODEBERG_TOKEN env var with repo status scope)
  --allow-dirty         Allow --post-status when working tree has uncommitted changes
  --dry-run             Pass -n to forgejo-runner exec (never posts status)
  --workflow <path>     Workflow file path (default: ./.forgejo/workflows/ci.yml)
  --job <id>            Job ID to run (default: ci)
  --event <name>        Trigger event name (default: push)
  --image <image>       Container image (default: node:22-trixie)
  --context <name>      Commit status context (default: ci/local-docker)
  --repo <owner/repo>   Codeberg repository slug (auto-detected from origin)
  -h, --help            Show this help

Environment:
  CODEBERG_TOKEN        Personal Access Token with write:repository permission
  CODEBERG_URL          API base URL (default: https://codeberg.org)
`;

function parseArgs(argv: string[]): CliOptions {
  const opts: CliOptions = {
    workflow: "./.forgejo/workflows/ci.yml",
    job: "ci",
    event: "push",
    image: "node:22-trixie",
    context: "ci/local-docker",
    postStatus: false,
    dryRun: false,
    allowDirty: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = () => {
      const value = argv[++i];
      if (!value) throw new Error(`Missing value for ${arg}`);
      return value;
    };

    switch (arg) {
      case "--post-status":
        opts.postStatus = true;
        break;
      case "--allow-dirty":
        opts.allowDirty = true;
        break;
      case "--dry-run":
      case "-n":
        opts.dryRun = true;
        break;
      case "--workflow":
      case "-W":
        opts.workflow = next();
        break;
      case "--job":
      case "-j":
        opts.job = next();
        break;
      case "--event":
      case "-E":
        opts.event = next();
        break;
      case "--image":
      case "-i":
        opts.image = next();
        break;
      case "--context":
        opts.context = next();
        break;
      case "--repo":
        opts.repo = next();
        break;
      case "--help":
      case "-h":
        opts.help = true;
        break;
      default:
        throw new Error(`Unknown option: ${arg}`);
    }
  }

  return opts;
}

function runGit(args: string[]): string {
  const proc = Bun.spawnSync(["git", ...args], {
    stdout: "pipe",
    stderr: "pipe",
  });
  if (proc.exitCode !== 0) {
    const stderr = new TextDecoder().decode(proc.stderr).trim();
    throw new Error(`git ${args.join(" ")} failed: ${stderr}`);
  }
  return new TextDecoder().decode(proc.stdout).trim();
}

function detectCodebergRepo(): string {
  const url = runGit(["remote", "get-url", "origin"]);
  const match = url.match(/codeberg\.org[:/]([^/]+\/[^/]+?)(?:\.git)?$/);
  if (!match) {
    throw new Error(
      `Could not detect Codeberg repo from origin URL (${url}). Pass --repo owner/repo.`,
    );
  }
  return match[1];
}

function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return m > 0 ? `${m}m${String(s).padStart(2, "0")}s` : `${s}s`;
}

async function postCodebergStatus(params: {
  baseUrl: string;
  repo: string;
  sha: string;
  token: string;
  context: string;
  state: CommitStatusState;
  description: string;
}): Promise<void> {
  const url = `${params.baseUrl.replace(/\/+$/, "")}/api/v1/repos/${params.repo}/statuses/${params.sha}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `token ${params.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      state: params.state,
      context: params.context,
      description: params.description.slice(0, 140),
    }),
  });

  if (!res.ok) {
    const body = (await res.text()).slice(0, 200);
    throw new Error(`Codeberg status API returned HTTP ${res.status}: ${body}`);
  }
}

async function main(): Promise<void> {
  const opts = parseArgs(Bun.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    return;
  }

  const shouldPost = opts.postStatus && !opts.dryRun;
  const baseUrl = process.env.CODEBERG_URL || "https://codeberg.org";
  const token = process.env.CODEBERG_TOKEN?.trim() || "";
  let repo = opts.repo;
  let sha = "";

  if (shouldPost) {
    if (!token) {
      throw new Error(
        "Missing CODEBERG_TOKEN environment variable required for --post-status.",
      );
    }
    const dirty = runGit(["status", "--porcelain"]);
    if (dirty && !opts.allowDirty) {
      throw new Error(
        "Working tree is dirty. Commit/stash changes or pass --allow-dirty before using --post-status.",
      );
    }
    repo = repo || detectCodebergRepo();
    sha = runGit(["rev-parse", "HEAD"]);
    await postCodebergStatus({
      baseUrl,
      repo,
      sha,
      token,
      context: opts.context,
      state: "pending",
      description: `Running ${opts.job} locally via forgejo-runner exec (${opts.image})`,
    });
    console.log(`[ci-local] Posted pending status for ${repo}@${sha.slice(0, 8)} (${opts.context})`);
  }

  const tempHome = mkdtempSync(join(tmpdir(), "forgejo-exec-"));
  const startedAt = Date.now();
  let exitCode = 1;

  try {
    const runnerArgs = [
      "forgejo-runner",
      "exec",
      "-W",
      opts.workflow,
      "-j",
      opts.job,
      "-E",
      opts.event,
      "-i",
      opts.image,
      ...(opts.dryRun ? ["-n"] : []),
    ];

    const realHome = process.env.HOME;
    const dockerConfig = realHome ? join(realHome, ".docker") : undefined;
    const env: Record<string, string | undefined> = {
      ...process.env,
      HOME: tempHome,
      ...(dockerConfig && existsSync(dockerConfig) && !process.env.DOCKER_CONFIG
        ? { DOCKER_CONFIG: dockerConfig }
        : {}),
    };

    console.log(`[ci-local] Running: ${runnerArgs.join(" ")}`);
    const proc = Bun.spawn(runnerArgs, {
      stdin: "inherit",
      stdout: "inherit",
      stderr: "inherit",
      env,
    });
    exitCode = await proc.exited;
  } finally {
    rmSync(tempHome, { recursive: true, force: true });
  }

  const elapsed = formatDuration(Date.now() - startedAt);
  const ok = exitCode === 0;
  console.log(`[ci-local] ${ok ? "PASSED" : "FAILED"} (exit ${exitCode}) in ${elapsed}`);

  if (shouldPost && repo && sha) {
    await postCodebergStatus({
      baseUrl,
      repo,
      sha,
      token,
      context: opts.context,
      state: ok ? "success" : "failure",
      description: ok
        ? `Local Docker CI passed in ${elapsed}`
        : `Local Docker CI failed (exit ${exitCode}) in ${elapsed}`,
    });
    console.log(`[ci-local] Posted ${ok ? "success" : "failure"} status for ${repo}@${sha.slice(0, 8)}`);
  }

  process.exit(exitCode);
}

main().catch((err) => {
  console.error(`[ci-local] Error: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
