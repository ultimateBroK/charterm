import { fetchMt5FromMcp, DEFAULT_MT5_MCP_CONFIG } from "./mcp-client";
import { loadRuntimeMcpConfig } from "./runtime-config";
import { processMt5WebhookPayload } from "./service";
import type { TelegramNotificationConfig, Mt5AccountSummary, Mt5Position, Mt5HistoryTrade } from "./types";

type WorkerResult = {
  success: boolean;
  source: string;
  connected: boolean; // true only when the LATEST poll reached MT5 successfully
  account: Mt5AccountSummary | null;
  positions: Mt5Position[];
  history: Mt5HistoryTrade[];
};

declare global {
  var __mt5_background_worker: {
    started: boolean;
    intervalId?: NodeJS.Timeout;
    latestResult: WorkerResult | null;
    isProcessing: boolean;
    lastPollOk: boolean; // true if the most recent poll succeeded
    endpoint: string;
    apiKey: string;
    telegramConfigStr: string;
  } | undefined;
}

if (!globalThis.__mt5_background_worker) {
  const runtimeConfig = loadRuntimeMcpConfig();
  globalThis.__mt5_background_worker = {
    started: false,
    isProcessing: false,
    latestResult: null,
    lastPollOk: false,
    endpoint: runtimeConfig.endpoint || DEFAULT_MT5_MCP_CONFIG.endpoint,
    apiKey: runtimeConfig.apiKey || DEFAULT_MT5_MCP_CONFIG.apiKey,
    telegramConfigStr: "",
  };
  console.log(
    `[MT5 Worker] initialized with endpoint=${globalThis.__mt5_background_worker.endpoint}`
  );
}

const workerState = globalThis.__mt5_background_worker;

/**
 * Gets the latest cached MT5 state from the singleton background worker.
 */
export function getLatestMt5Result(): WorkerResult | null {
  return workerState.latestResult;
}

/**
 * True when the most recent poll actually reached MT5. When the terminal is
 * closed, polling fails and this flips false even though latestResult still
 * holds the last-known-good payload (kept for graceful UI degradation).
 */
export function isMt5Connected(): boolean {
  return workerState.started && workerState.lastPollOk;
}

/**
 * Runs a single tick of MT5 MCP polling and Telegram evaluation under a strict mutex lock.
 * Defaults to the CURRENT worker endpoint/key (from runtime config / last set),
 * NOT the hardcoded default — otherwise a bare `pollMt5Once()` call from the
 * interval would clobber a runtime-configured endpoint back to the default.
 */
export async function pollMt5Once(
  endpoint = workerState.endpoint || DEFAULT_MT5_MCP_CONFIG.endpoint,
  apiKey = workerState.apiKey || "",
  telegramConfigStr = workerState.telegramConfigStr || ""
): Promise<WorkerResult | null> {
  if (workerState.isProcessing) {
    return workerState.latestResult;
  }

  workerState.isProcessing = true;
  try {
    if (endpoint) workerState.endpoint = endpoint;
    if (apiKey) workerState.apiKey = apiKey;
    if (telegramConfigStr) workerState.telegramConfigStr = telegramConfigStr;

    let telegramConfig: TelegramNotificationConfig | undefined = undefined;
    if (workerState.telegramConfigStr) {
      try {
        telegramConfig = JSON.parse(workerState.telegramConfigStr);
      } catch (e) {}
    }

    const mcpResult = await fetchMt5FromMcp(workerState.endpoint, workerState.apiKey);
    if (!mcpResult.success) {
      console.error(
        `[MT5 Worker] poll failed (${workerState.endpoint}):`,
        mcpResult.error || "unknown error"
      );
    }
    if (mcpResult.success && mcpResult.account) {
      // Evaluate diffs and send Telegram notifications in this SINGLE worker thread
      await processMt5WebhookPayload(
        {
          account: mcpResult.account,
          positions: mcpResult.positions || [],
          history: mcpResult.history || [],
        },
        telegramConfig
      );

      const result: WorkerResult = {
        success: true,
        source: "mt5-mcp",
        connected: true,
        account: mcpResult.account,
        positions: mcpResult.positions || [],
        history: mcpResult.history || [],
      };

      workerState.latestResult = result;
      workerState.lastPollOk = true;
      return result;
    }

    // Poll reached the endpoint but MT5 rejected/failed — mark disconnected so
    // callers stop serving the last-known-good payload as if it were live.
    workerState.lastPollOk = false;
  } catch (e) {
    console.error("[MT5 Background Worker] Polling error:", e);
    workerState.lastPollOk = false;
  } finally {
    workerState.isProcessing = false;
  }

  return workerState.latestResult;
}

/**
 * Starts the server-side singleton MT5 background worker (runs every 2s).
 * Guarantees exactly ONE thread evaluates MT5 events & Telegram alerts 24/7.
 * Returns a promise that resolves when the (re)initial poll completes — so a
 * caller changing endpoint/key can await the fresh result instead of reading
 * stale cache.
 */
export function ensureMt5BackgroundWorkerStarted(
  endpoint = DEFAULT_MT5_MCP_CONFIG.endpoint,
  apiKey = "",
  telegramConfigStr = ""
): Promise<void> {
  const configChanged =
    (endpoint && endpoint !== workerState.endpoint) ||
    (apiKey && apiKey !== workerState.apiKey) ||
    (telegramConfigStr && telegramConfigStr !== workerState.telegramConfigStr);

  if (endpoint) workerState.endpoint = endpoint;
  if (apiKey) workerState.apiKey = apiKey;
  if (telegramConfigStr) workerState.telegramConfigStr = telegramConfigStr;

  if (!workerState.started) {
    workerState.started = true;
    // Run initial poll tick
    return pollMt5Once().then(() => {
      workerState.intervalId = setInterval(() => {
        pollMt5Once();
      }, 2000);
    });
  }

  // Config changed at runtime: force a fresh poll NOW so the UI picks up the
  // new endpoint/key immediately — otherwise stale latestResult is served
  // forever and the user must restart the web server to see the change.
  if (configChanged) {
    return pollMt5Once().then(() => {});
  }

  return Promise.resolve();
}
