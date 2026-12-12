import fs from "node:fs";
import path from "node:path";

export type JevDecisionResult = {
  available: boolean;
  decision: boolean | null;
  winProbability: number | null; // e.g. 0.74 (74% win probability)
  regime: "TRENDING" | "RANGING_CHOP" | "LIQUIDITY_HUNT" | null;
  regimeConfidence: number | null;
  qualityScore: number | null; // 0 - 100
  model?: string;
  reason?: string;
};

export type JevMarketStateInput = {
  symbol: string;
  timeframe: string;
  stance: "buy" | "sell" | "wait";
  lastPrice: number;
  confluenceScore?: number;
  tier?: string;
  smc?: {
    bias?: string | null;
    zone?: string | null;
    lastStructure?: string | null;
    sweep?: string | null;
  };
  sessions?: {
    killzones?: string[];
    silverBullet?: boolean;
  };
  macroContext?: string;
};

const DEFAULT_TIMEOUT_MS = 1_000;

type CacheEntry = {
  result: JevDecisionResult;
  timestamp: number;
};
const juliaCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 120_000; // 2 minutes cache per state
const MAX_JEV_CACHE = 100;

export function pruneJuliaCache(): void {
  const now = Date.now();
  for (const [key, entry] of juliaCache.entries()) {
    if (now - entry.timestamp >= CACHE_TTL_MS) {
      juliaCache.delete(key);
    }
  }
  while (juliaCache.size > MAX_JEV_CACHE) {
    const oldestKey = juliaCache.keys().next().value;
    if (oldestKey !== undefined) juliaCache.delete(oldestKey);
    else break;
  }
}
export function getJuliaCacheKey(input: JevMarketStateInput): string {
  const roundedPrice = Math.round((input.lastPrice || 0) * 10) / 10;
  return `${input.symbol}:${input.timeframe}:${input.stance}:${roundedPrice}`;
}

export function getCachedJuliaDecision(input: JevMarketStateInput): JevDecisionResult | null {
  const key = getJuliaCacheKey(input);
  const entry = juliaCache.get(key);
  if (entry && Date.now() - entry.timestamp < CACHE_TTL_MS) {
    return entry.result;
  }
  return null;
}

export function setCachedJuliaDecision(input: JevMarketStateInput, result: JevDecisionResult): void {
  const key = getJuliaCacheKey(input);
  juliaCache.delete(key);
  juliaCache.set(key, { result, timestamp: Date.now() });
  pruneJuliaCache();
}

export function triggerJuliaEvaluationBackground(input: JevMarketStateInput): void {
  const cached = getCachedJuliaDecision(input);
  if (cached) return;
  void evaluateJevSignal(input, 15_000).catch(() => {});
}

async function queryJuliaDaemon(
  input: JevMarketStateInput,
  daemonUrl: string,
  timeoutMs: number,
): Promise<JevDecisionResult | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.min(timeoutMs, 2000));
    const url = daemonUrl.endsWith("/") ? `${daemonUrl}evaluate` : `${daemonUrl}/evaluate`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const parsed = await res.json();
    return {
      available: true,
      decision: typeof parsed.decision === "boolean" ? parsed.decision : null,
      winProbability: typeof parsed.win_probability === "number" ? parsed.win_probability : null,
      regime: parsed.regime ?? null,
      regimeConfidence: typeof parsed.regime_confidence === "number" ? parsed.regime_confidence : null,
      qualityScore: typeof parsed.quality_score === "number" ? parsed.quality_score : null,
      model: parsed.model ?? "Julia-1-Daemon",
    };
  } catch {
    return null;
  }
}

export async function queryJevApi(
  input: JevMarketStateInput,
  apiKey: string,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
  baseUrl?: string,
  fetchImpl: typeof fetch = fetch,
): Promise<JevDecisionResult> {
  const root = (baseUrl || process.env.TYPESAFE_BASE_URL || "https://api.typesafe.ai")
    .trim()
    .replace(/\/+$/, "");
  const model = (process.env.TYPESAFE_DEFAULT_MODEL || "jev-latest").trim() || "jev-latest";
  const symbol = input.symbol || "FOREX";
  const timeframe = input.timeframe || "m15";
  const stance = (input.stance || "buy").toLowerCase();

  const body = {
    state: input,
    model,
    questions: {
      should_dispatch: {
        type: "noul",
        instructions: `Evaluate if this ${stance.toUpperCase()} signal for ${symbol} on ${timeframe} has a high probability (>= 65%) to reach Take Profit 1 before Stop Loss.`,
        criteria: {
          true: "High probability trade with clean momentum, structural alignment, and clear liquidity path.",
          false: "Low probability, choppy, counter-trend, or high risk of false breakout / immediate reversal.",
        },
      },
      regime: {
        type: "choice",
        instructions: `Classify the current market regime for ${symbol}.`,
        criteria: {
          TRENDING: "Directional expansion with strong momentum and structural trend.",
          RANGING_CHOP: "Sideways, overlapping candles, low momentum or consolidation range.",
          LIQUIDITY_HUNT: "Wick-heavy volatility sweeping session highs/lows or news spikes.",
        },
      },
      quality_score: {
        type: "score",
        instructions: `Rate the overall technical setup quality for this ${stance.toUpperCase()} signal from 0 to 4.`,
        criteria: [
          "Grade F (0): Contradictory signals, severe chop, poor risk-reward.",
          "Grade C (1): Weak confluence, mixed indicators, marginal edge.",
          "Grade B (2): Standard setup, reasonable confluence and structure.",
          "Grade A (3): High quality setup with aligned multi-timeframe confirmation.",
          "Grade A+ (4): Prime institutional-grade setup with high confluence.",
        ],
      },
    },
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(1, timeoutMs));
  try {
    const res = await fetchImpl(`${root}/v1/systemone`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
        "Content-Type": "application/json",
        "User-Agent": "charterm-jev-client/1.0",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      return {
        available: false,
        decision: null,
        winProbability: null,
        regime: null,
        regimeConfidence: null,
        qualityScore: null,
        reason: `Jev API HTTP ${res.status}`,
      };
    }

    const parsed = (await res.json()) as {
      model?: string;
      answers?: {
        should_dispatch?: { noul?: number };
        regime?: { choice?: JevDecisionResult["regime"]; confidence?: number };
        quality_score?: { score?: number };
      };
    };

    const noulRaw = parsed.answers?.should_dispatch?.noul;
    const winProb = typeof noulRaw === "number" ? Number(noulRaw.toFixed(4)) : 0.5;
    const regime = parsed.answers?.regime?.choice ?? "RANGING_CHOP";
    const confRaw = parsed.answers?.regime?.confidence;
    const regimeConf = typeof confRaw === "number" ? Number(confRaw.toFixed(4)) : 0;
    const scoreRaw = parsed.answers?.quality_score?.score;
    const rawScore = typeof scoreRaw === "number" ? scoreRaw : 2.0;
    const normalizedScore = Math.round(Math.min(Math.max(rawScore * 25, 0), 100));
    const decision = winProb >= 0.65 && regime !== "RANGING_CHOP" && normalizedScore >= 60;

    return {
      available: true,
      decision,
      winProbability: winProb,
      regime,
      regimeConfidence: regimeConf,
      qualityScore: normalizedScore,
      model: parsed.model ?? model,
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    return {
      available: false,
      decision: null,
      winProbability: null,
      regime: null,
      regimeConfidence: null,
      qualityScore: null,
      reason: isAbort
        ? `Execution timed out (>${timeoutMs}ms)`
        : `Jev API call error: ${err instanceof Error ? err.message : String(err)}`,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Evaluates trade setup with Decision AI (Julia 1 Local or Jev TypeSafe AI).
 * Defaults to local Julia 1 (no API key required).
 * If DECISION_PROVIDER='jev', uses TypeSafe AI Jev (requires TYPESAFE_API_KEY).
 */
export async function evaluateJevSignal(
  input: JevMarketStateInput,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<JevDecisionResult> {
  if (typeof window !== "undefined" && typeof (window as any).document !== "undefined") {
    return {
      available: false,
      decision: null,
      winProbability: null,
      regime: null,
      regimeConfidence: null,
      qualityScore: null,
      reason: "Browser environment",
    };
  }

  // Fast memory cache lookup
  const cached = getCachedJuliaDecision(input);
  if (cached) {
    return cached;
  }

  const provider = (process.env.DECISION_PROVIDER || "julia").trim().toLowerCase();

  // 1. If explicit Jev provider requested, check TYPESAFE_API_KEY
  if (provider === "jev") {
    const apiKey = process.env.TYPESAFE_API_KEY?.trim();
    if (!apiKey) {
      return {
        available: false,
        decision: null,
        winProbability: null,
        regime: null,
        regimeConfidence: null,
        qualityScore: null,
        reason: "TYPESAFE_API_KEY is not configured",
      };
    }
    const res = await queryJevApi(input, apiKey, timeoutMs);
    if (res.available) {
      setCachedJuliaDecision(input, res);
    }
    return res;
  }

  // 2. Local Julia daemon HTTP check if configured
  const daemonUrl = process.env.JULIA_DAEMON_URL?.trim();
  if (daemonUrl) {
    const daemonRes = await queryJuliaDaemon(input, daemonUrl, timeoutMs);
    if (daemonRes) {
      setCachedJuliaDecision(input, daemonRes);
      return daemonRes;
    }
  }

  // 3. Default: Run local Julia 1 Decision Model via subprocess if enabled
  const isJuliaEnabled = process.env.ENABLE_LOCAL_JULIA_INFERENCE === "true";
  if (!isJuliaEnabled) {
    return {
      available: false,
      decision: null,
      winProbability: null,
      regime: null,
      regimeConfidence: null,
      qualityScore: null,
      reason: "Local Julia inference is disabled (set ENABLE_LOCAL_JULIA_INFERENCE=true to enable)",
    };
  }

  const localModelPath = path.join(process.cwd(), "models", "julia-1", "model.safetensors");
  const hasLocalJulia = fs.existsSync(localModelPath);

  if (hasLocalJulia) {
    if (process.env.CHARTERM_JULIA_FORCE_PYTHON !== "1") {
      const res = await runRustJuliaWorker(input, timeoutMs);
      if (res && res.available) {
        setCachedJuliaDecision(input, res);
        return res;
      }
      // If Rust timed out cleanly, return timeout instead of spawning slower 7s Python;
      // only fall back to Python when binary is missing or failed to spawn.
      if (res && !res.available && !res.reason?.includes("failed to spawn") && !res.reason?.includes("exited")) {
        return res;
      }
    }
    const pyRes = await runPythonSubprocess("scripts/julia_meta_filter.py", input, timeoutMs);
    if (pyRes.available) {
      setCachedJuliaDecision(input, pyRes);
    }
    return pyRes;
  }

  // 4. Fallback to Jev if Julia model files are missing but Jev API key is present
  const apiKey = process.env.TYPESAFE_API_KEY?.trim();
  if (apiKey) {
    const res = await queryJevApi(input, apiKey, timeoutMs);
    if (res.available) {
      setCachedJuliaDecision(input, res);
    }
    return res;
  }

  return {
    available: false,
    decision: null,
    winProbability: null,
    regime: null,
    regimeConfidence: null,
    qualityScore: null,
    reason: "Neither local Julia-1 model nor TYPESAFE_API_KEY is available",
  };
}

// Alias for semantic clarity
export const evaluateDecisionSignal = evaluateJevSignal;
export const evaluateJuliaSignal = evaluateJevSignal;

export function resolveRustJuliaBinaryPath(): string | null {
  for (const rel of ["target/release/charterm_julia", "target/debug/charterm_julia"]) {
    const candidate = path.resolve(process.cwd(), rel);
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

type JuliaNdjsonPending = {
  resolve: (res: JevDecisionResult | null) => void;
  timer: ReturnType<typeof setTimeout>;
};

let rustJuliaProc: import("node:child_process").ChildProcess | null = null;
let rustJuliaBuf = "";
let rustJuliaReqSeq = 0;
const rustJuliaPending = new Map<string, JuliaNdjsonPending>();

function rejectAllRustJuliaPending(reason: string): void {
  for (const [id, entry] of rustJuliaPending.entries()) {
    clearTimeout(entry.timer);
    rustJuliaPending.delete(id);
    entry.resolve({
      available: false,
      decision: null,
      winProbability: null,
      regime: null,
      regimeConfidence: null,
      qualityScore: null,
      reason,
    });
  }
}

export async function shutdownRustJuliaWorker(): Promise<void> {
  if (rustJuliaProc) {
    try {
      rustJuliaProc.kill("SIGTERM");
    } catch {
      /* ignore */
    }
    rustJuliaProc = null;
  }
  rustJuliaBuf = "";
  rejectAllRustJuliaPending("Rust Julia worker stopped");
}

function parseJuliaJsonLine(parsed: any): JevDecisionResult {
  if (!parsed || !parsed.available) {
    return {
      available: false,
      decision: null,
      winProbability: null,
      regime: null,
      regimeConfidence: null,
      qualityScore: null,
      reason: parsed?.reason || "Decision model returned unavailable",
    };
  }
  return {
    available: true,
    decision: typeof parsed.decision === "boolean" ? parsed.decision : null,
    winProbability: typeof parsed.win_probability === "number" ? parsed.win_probability : null,
    regime: parsed.regime ?? null,
    regimeConfidence:
      typeof parsed.regime_confidence === "number" ? parsed.regime_confidence : null,
    qualityScore: typeof parsed.quality_score === "number" ? parsed.quality_score : null,
    model: parsed.model ?? "Julia-1-144M-Local",
  };
}

let rustJuliaIdleTimer: ReturnType<typeof setTimeout> | null = null;

function bumpRustJuliaIdleTimer(): void {
  if (rustJuliaIdleTimer) clearTimeout(rustJuliaIdleTimer);
  rustJuliaIdleTimer = setTimeout(() => {
    void shutdownRustJuliaWorker();
  }, 60_000);
  (rustJuliaIdleTimer as unknown as { unref?: () => void }).unref?.();
}

async function ensureRustJuliaWorker(
  binPath: string,
): Promise<import("node:child_process").ChildProcess | null> {
  if (rustJuliaProc && !rustJuliaProc.killed && rustJuliaProc.exitCode === null) {
    bumpRustJuliaIdleTimer();
    return rustJuliaProc;
  }
  let spawn: typeof import("node:child_process").spawn;
  try {
    ({ spawn } = await import("node:child_process"));
  } catch {
    return null;
  }
  const proc = spawn(binPath, ["--server"], {
    stdio: ["pipe", "pipe", "pipe"],
    env: process.env,
  });
  proc.unref();
  (proc.stdout as unknown as { unref?: () => void } | null)?.unref?.();
  (proc.stderr as unknown as { unref?: () => void } | null)?.unref?.();
  (proc.stdin as unknown as { unref?: () => void } | null)?.unref?.();
  rustJuliaProc = proc;
  rustJuliaBuf = "";
  bumpRustJuliaIdleTimer();

  proc.stdout?.on("data", (chunk) => {
    rustJuliaBuf += chunk.toString("utf8");
    let nlIdx = rustJuliaBuf.indexOf("\n");
    while (nlIdx !== -1) {
      const line = rustJuliaBuf.slice(0, nlIdx).trim();
      rustJuliaBuf = rustJuliaBuf.slice(nlIdx + 1);
      if (line) {
        try {
          const parsed = JSON.parse(line);
          if (parsed.ready) {
            // Startup readiness banner
          } else if (typeof parsed.id === "string" && rustJuliaPending.has(parsed.id)) {
            const pending = rustJuliaPending.get(parsed.id)!;
            rustJuliaPending.delete(parsed.id);
            clearTimeout(pending.timer);
            pending.resolve(parseJuliaJsonLine(parsed));
          }
        } catch {
          /* ignore malformed NDJSON line */
        }
      }
      nlIdx = rustJuliaBuf.indexOf("\n");
    }
  });

  proc.on("error", () => {
    rustJuliaProc = null;
    rejectAllRustJuliaPending("Rust Julia worker failed to spawn");
  });
  proc.on("close", (code) => {
    rustJuliaProc = null;
    rejectAllRustJuliaPending(`Rust Julia worker exited with code ${code ?? "null"}`);
  });

  return proc;
}

async function runRustJuliaWorker(
  input: JevMarketStateInput,
  timeoutMs: number,
): Promise<JevDecisionResult | null> {
  const binPath = resolveRustJuliaBinaryPath();
  if (!binPath) return null;

  const proc = await ensureRustJuliaWorker(binPath);
  if (!proc || !proc.stdin?.writable) return null;

  const reqId = `j_${++rustJuliaReqSeq}`;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      rustJuliaPending.delete(reqId);
      resolve({
        available: false,
        decision: null,
        winProbability: null,
        regime: null,
        regimeConfidence: null,
        qualityScore: null,
        reason: `Rust Julia worker timed out (>${timeoutMs}ms)`,
      });
    }, timeoutMs);

    rustJuliaPending.set(reqId, { resolve, timer });
    try {
      proc.stdin!.write(JSON.stringify({ id: reqId, payload: input }) + "\n");
    } catch (err: any) {
      rustJuliaPending.delete(reqId);
      clearTimeout(timer);
      resolve(null);
    }
  });
}

async function runPythonSubprocess(
  scriptPath: string,
  input: JevMarketStateInput,
  timeoutMs: number,
  extraEnv: Record<string, string> = {},
): Promise<JevDecisionResult> {
  let spawn: typeof import("node:child_process").spawn;
  try {
    const cp = await import("node:child_process");
    spawn = cp.spawn;
  } catch (err: any) {
    return {
      available: false,
      decision: null,
      winProbability: null,
      regime: null,
      regimeConfidence: null,
      qualityScore: null,
      reason: `child_process import failed: ${err?.message || String(err)}`,
    };
  }

  return new Promise((resolve) => {
    let resolved = false;

    const safeResolve = (res: JevDecisionResult) => {
      if (!resolved) {
        resolved = true;
        clearTimeout(timer);
        resolve(res);
      }
    };

    let proc: ReturnType<typeof spawn> | null = null;
    try {
      proc = spawn("pixi", ["run", "python", scriptPath], {
        stdio: ["pipe", "pipe", "pipe"],
        env: { ...process.env, ...extraEnv },
      });
    } catch (err: any) {
      return safeResolve({
        available: false,
        decision: null,
        winProbability: null,
        regime: null,
        regimeConfidence: null,
        qualityScore: null,
        reason: `Spawn error: ${err?.message || String(err)}`,
      });
    }

    const timer = setTimeout(() => {
      if (proc && !proc.killed) {
        try {
          proc.kill("SIGTERM");
        } catch {
          /* ignore */
        }
      }
      safeResolve({
        available: false,
        decision: null,
        winProbability: null,
        regime: null,
        regimeConfidence: null,
        qualityScore: null,
        reason: `Execution timed out (>${timeoutMs}ms)`,
      });
    }, timeoutMs);

    let stdout = "";
    let stderr = "";

    proc.stdout?.on("data", (data) => {
      stdout += data.toString();
    });

    proc.stderr?.on("data", (data) => {
      stderr += data.toString();
    });

    proc.on("error", (err) => {
      safeResolve({
        available: false,
        decision: null,
        winProbability: null,
        regime: null,
        regimeConfidence: null,
        qualityScore: null,
        reason: `Process error: ${err.message}`,
      });
    });

    proc.on("close", (code) => {
      if (code !== 0) {
        return safeResolve({
          available: false,
          decision: null,
          winProbability: null,
          regime: null,
          regimeConfidence: null,
          qualityScore: null,
          reason: `Process exited with code ${code}: ${stderr.trim()}`,
        });
      }

      try {
        const lines = stdout.trim().split("\n");
        const lastLine = lines[lines.length - 1] ?? "{}";
        const parsed = JSON.parse(lastLine);

        if (!parsed.available) {
          return safeResolve({
            available: false,
            decision: null,
            winProbability: null,
            regime: null,
            regimeConfidence: null,
            qualityScore: null,
            reason: parsed.reason || "Decision model returned unavailable",
          });
        }

        safeResolve({
          available: true,
          decision: typeof parsed.decision === "boolean" ? parsed.decision : null,
          winProbability: typeof parsed.win_probability === "number" ? parsed.win_probability : null,
          regime: parsed.regime ?? null,
          regimeConfidence:
            typeof parsed.regime_confidence === "number" ? parsed.regime_confidence : null,
          qualityScore: typeof parsed.quality_score === "number" ? parsed.quality_score : null,
          model: parsed.model,
        });
      } catch (parseErr: any) {
        safeResolve({
          available: false,
          decision: null,
          winProbability: null,
          regime: null,
          regimeConfidence: null,
          qualityScore: null,
          reason: `JSON parse error: ${parseErr.message}`,
        });
      }
    });

    // Write input payload to stdin
    try {
      proc.stdin?.write(JSON.stringify(input));
      proc.stdin?.end();
    } catch (writeErr: any) {
      safeResolve({
        available: false,
        decision: null,
        winProbability: null,
        regime: null,
        regimeConfidence: null,
        qualityScore: null,
        reason: `Stdin write error: ${writeErr.message}`,
      });
    }
  });
}
