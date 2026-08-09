import { fetchMt5FromMcp, DEFAULT_MT5_MCP_CONFIG } from "./mcp-client";
import { processMt5WebhookPayload } from "./service";
import type { TelegramNotificationConfig, Mt5AccountSummary, Mt5Position, Mt5HistoryTrade } from "./types";

type WorkerResult = {
  success: boolean;
  source: string;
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
    endpoint: string;
    apiKey: string;
    telegramConfigStr: string;
  } | undefined;
}

if (!globalThis.__mt5_background_worker) {
  globalThis.__mt5_background_worker = {
    started: false,
    isProcessing: false,
    latestResult: null,
    endpoint: DEFAULT_MT5_MCP_CONFIG.endpoint,
    apiKey: "",
    telegramConfigStr: "",
  };
}

const workerState = globalThis.__mt5_background_worker;

/**
 * Gets the latest cached MT5 state from the singleton background worker.
 */
export function getLatestMt5Result(): WorkerResult | null {
  return workerState.latestResult;
}

/**
 * Runs a single tick of MT5 MCP polling and Telegram evaluation under a strict mutex lock.
 */
export async function pollMt5Once(
  endpoint = DEFAULT_MT5_MCP_CONFIG.endpoint,
  apiKey = "",
  telegramConfigStr = ""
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
        account: mcpResult.account,
        positions: mcpResult.positions || [],
        history: mcpResult.history || [],
      };

      workerState.latestResult = result;
      return result;
    }
  } catch (e) {
    console.error("[MT5 Background Worker] Polling error:", e);
  } finally {
    workerState.isProcessing = false;
  }

  return workerState.latestResult;
}

/**
 * Starts the server-side singleton MT5 background worker (runs every 500ms).
 * Guarantees exactly ONE thread evaluates MT5 events & Telegram alerts 24/7.
 */
export function ensureMt5BackgroundWorkerStarted(
  endpoint = DEFAULT_MT5_MCP_CONFIG.endpoint,
  apiKey = "",
  telegramConfigStr = ""
) {
  if (endpoint) workerState.endpoint = endpoint;
  if (apiKey) workerState.apiKey = apiKey;
  if (telegramConfigStr) workerState.telegramConfigStr = telegramConfigStr;

  if (workerState.started) {
    return;
  }

  workerState.started = true;

  // Run initial poll tick
  pollMt5Once();

  // Run continuous background loop — lazy cadence: 2s is enough for Telegram
  // alerts & a fresh cache (UI re-renders are driven by the client, not this).
  workerState.intervalId = setInterval(() => {
    pollMt5Once();
  }, 2000);
}
