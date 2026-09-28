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
  indicators?: {
    rsi?: number | null;
    emaTrend?: string | null;
    macdHist?: number | null;
    vwapBias?: string | null;
  };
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

const DEFAULT_TIMEOUT_MS = 8000;

/**
 * Evaluates trade setup with Decision AI (Julia 1 Local or Jev TypeSafe AI) via Python subprocess.
 * Defaults to local Julia 1 (no API key required).
 * If DECISION_PROVIDER='jev', uses TypeSafe AI Jev (requires TYPESAFE_API_KEY).
 */
export async function evaluateJevSignal(
  input: JevMarketStateInput,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<JevDecisionResult> {
  if (typeof window !== "undefined") {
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
    return runPythonSubprocess("scripts/jev_meta_filter.py", input, timeoutMs, {
      TYPESAFE_API_KEY: apiKey,
    });
  }

  // 2. Default: Run local Julia 1 Decision Model
  const localModelPath = path.join(process.cwd(), "models", "julia-1", "model.safetensors");
  const hasLocalJulia = fs.existsSync(localModelPath);

  if (hasLocalJulia) {
    return runPythonSubprocess("scripts/julia_meta_filter.py", input, timeoutMs);
  }

  // 3. Fallback to Jev if Julia model files are missing but Jev API key is present
  const apiKey = process.env.TYPESAFE_API_KEY?.trim();
  if (apiKey) {
    return runPythonSubprocess("scripts/jev_meta_filter.py", input, timeoutMs, {
      TYPESAFE_API_KEY: apiKey,
    });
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
