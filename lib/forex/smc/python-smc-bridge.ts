import { spawn } from "node:child_process";
import type { OhlcBar } from "../analyze";

export interface PythonSmcScanResult {
  success: boolean;
  totalBars: number;
  fvg: Array<{
    id: string;
    index: number;
    time?: number;
    direction: "bull" | "bear";
    top: number;
    bottom: number;
    mitigated: boolean;
    mitigatedIndex?: number | null;
  }>;
  orderBlocks: Array<{
    id: string;
    index: number;
    time?: number;
    direction: "bull" | "bear";
    top: number;
    bottom: number;
    status: "active" | "invalidated";
    percentage: number;
    mitigatedIndex?: number | null;
  }>;
  bosChoch: Array<{
    type: "bos" | "choch";
    direction: "bull" | "bear";
    index: number;
    time?: number;
    level: number;
    brokenIndex?: number | null;
  }>;
  liquidity: Array<{
    side: "buy_side" | "sell_side";
    index: number;
    time?: number;
    level: number;
    swept: boolean;
    endIndex?: number | null;
  }>;
}

export interface PythonSmcBacktestOptions {
  initialBalance?: number;
  riskPercent?: number;
  rrRatio?: number;
  swingLength?: number;
}

export interface PythonSmcBacktestResult {
  success: boolean;
  initialBalance: number;
  finalBalance: number;
  netProfit: number;
  netProfitPercent: number;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  profitFactor: number;
  maxDrawdownPercent: number;
  maxDrawdownDollars: number;
  equityCurve: Array<{ time: number; equity: number }>;
  trades: Array<{
    id: string;
    direction: "BUY" | "SELL";
    entry_time: number;
    entry_price: number;
    sl: number;
    tp: number;
    rr: number;
    risk_amount: number;
    setup: string;
    exit_time?: number;
    exit_price?: number;
    exit_reason?: string;
    pnl?: number;
    return_pct?: number;
  }>;
}

/**
 * Spawns the raw `smartmoneyconcepts` Python scanner script via Pixi.
 * Used primarily for benchmarking and validation against native implementations.
 */
export async function runRawPythonSmcScan(
  bars: OhlcBar[],
  swingLength = 5
): Promise<PythonSmcScanResult> {
  const { promise, resolve, reject } = Promise.withResolvers<PythonSmcScanResult>();
  const proc = spawn("pixi", ["run", "python", "scripts/smc_scanner.py"], {
    stdio: ["pipe", "pipe", "pipe"],
  });

  let stdout = "";
  let stderr = "";

  proc.stdout.on("data", (data) => {
    stdout += data.toString();
  });

  proc.stderr.on("data", (data) => {
    stderr += data.toString();
  });

  proc.on("close", (code) => {
    if (code !== 0) {
      return reject(new Error(`Python SMC scanner failed with code ${code}: ${stderr}`));
    }
    try {
      const lines = stdout.trim().split("\n");
      const lastLine = lines[lines.length - 1] ?? "{}";
      const parsed = JSON.parse(lastLine);
      if (parsed.error) {
        return reject(new Error(parsed.error));
      }
      resolve(parsed);
    } catch (err: any) {
      reject(new Error(`Failed to parse Python scanner output: ${err.message}. Raw: ${stdout}`));
    }
  });

  proc.stdin.write(JSON.stringify({ bars, swing_length: swingLength }));
  proc.stdin.end();
  return promise;
}

/**
 * Spawns the raw `smartmoneyconcepts` Python strategy backtester via Pixi.
 * Used primarily for benchmarking and validation against native implementations.
 */
export async function runRawPythonSmcBacktest(
  bars: OhlcBar[],
  options: PythonSmcBacktestOptions = {}
): Promise<PythonSmcBacktestResult> {
  const { promise, resolve, reject } = Promise.withResolvers<PythonSmcBacktestResult>();
  const proc = spawn("pixi", ["run", "python", "scripts/smc_backtester.py"], {
    stdio: ["pipe", "pipe", "pipe"],
  });

  let stdout = "";
  let stderr = "";

  proc.stdout.on("data", (data) => {
    stdout += data.toString();
  });

  proc.stderr.on("data", (data) => {
    stderr += data.toString();
  });

  proc.on("close", (code) => {
    if (code !== 0) {
      return reject(new Error(`Python SMC backtester failed with code ${code}: ${stderr}`));
    }
    try {
      const lines = stdout.trim().split("\n");
      const lastLine = lines[lines.length - 1] ?? "{}";
      const parsed = JSON.parse(lastLine);
      if (parsed.error) {
        return reject(new Error(parsed.error));
      }
      resolve(parsed);
    } catch (err: any) {
      reject(new Error(`Failed to parse Python backtester output: ${err.message}. Raw: ${stdout}`));
    }
  });

  proc.stdin.write(
    JSON.stringify({
      bars,
      initialBalance: options.initialBalance ?? 10000.0,
      riskPercent: options.riskPercent ?? 1.0,
      rrRatio: options.rrRatio ?? 2.5,
      swingLength: options.swingLength ?? 5,
    })
  );
  proc.stdin.end();
  return promise;
}


/**
 * High-performance SMC scan endpoint. Defaults to native Rust FFI / TS in-memory engine,
 * falling back to Pixi Python process if native execution fails or forcePython is requested.
 */
export async function runPythonSmcScan(
  bars: OhlcBar[],
  swingLength = 5,
  options?: { forcePython?: boolean }
): Promise<PythonSmcScanResult> {
  if (options?.forcePython) {
    return runRawPythonSmcScan(bars, swingLength);
  }
  try {
    const { runNativeSmcScan } = await import("./native-smc-bridge");
    return await runNativeSmcScan(bars, swingLength);
  } catch (err) {
    console.warn("[SmcScan] Native scan failed, falling back to Python subprocess:", err);
    return runRawPythonSmcScan(bars, swingLength);
  }
}

/**
 * High-performance SMC backtester endpoint. Defaults to native Rust FFI engine,
 * falling back to Pixi Python process if native execution fails or forcePython is requested.
 */
export async function runPythonSmcBacktest(
  bars: OhlcBar[],
  options: PythonSmcBacktestOptions & { forcePython?: boolean } = {}
): Promise<PythonSmcBacktestResult> {
  if (options.forcePython) {
    return runRawPythonSmcBacktest(bars, options);
  }
  try {
    const { runNativeSmcBacktest } = await import("./native-smc-bridge");
    return await runNativeSmcBacktest(bars, options);
  } catch (err) {
    console.warn("[SmcBacktest] Native backtest failed, falling back to Python subprocess:", err);
    return runRawPythonSmcBacktest(bars, options);
  }
}
