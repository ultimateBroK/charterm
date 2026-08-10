import { fetchMt5FromMcp, DEFAULT_MT5_MCP_CONFIG } from "./mcp-client";
import { loadRuntimeMcpConfig } from "./runtime-config";
import { processMt5WebhookPayload } from "./service";
import { detectActiveMt5Mcp, type McpEndpointStatus } from "./mcp-detector";
import type { TelegramNotificationConfig, Mt5AccountSummary, Mt5Position, Mt5HistoryTrade } from "./types";

type WorkerResult = {
  success: boolean;
  source: string;
  connected: boolean; // true only when the LATEST poll reached MT5 successfully
  activeEndpoint: string;
  detectedEndpoints: McpEndpointStatus[];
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
    detectedEndpoints: McpEndpointStatus[];
    consecutiveFailures: number;
    lastDetectTimestamp: number;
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
    detectedEndpoints: [],
    consecutiveFailures: 0,
    lastDetectTimestamp: 0,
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
 * Gets all detected MT5 MCP endpoint statuses.
 */
export function getMt5DetectedEndpoints(): McpEndpointStatus[] {
  return workerState.detectedEndpoints;
}

/**
 * Gets the currently active MT5 MCP endpoint.
 */
export function getActiveMt5Endpoint(): string {
  return workerState.endpoint;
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
 * Automatically detects active MT5 MCP endpoints and avoids polling offline endpoints.
 */
export async function pollMt5Once(
  endpoint = workerState.endpoint || DEFAULT_MT5_MCP_CONFIG.endpoint,
  apiKey = workerState.apiKey || "",
  telegramConfigStr = workerState.telegramConfigStr || "",
  forceDetect = false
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

    const now = Date.now();
    const isOffline = !workerState.lastPollOk;

    // If offline or forceDetect or haven't detected in > 10s while offline, run auto-detection
    if (
      forceDetect ||
      isOffline ||
      workerState.detectedEndpoints.length === 0 ||
      (isOffline && now - workerState.lastDetectTimestamp > 10000)
    ) {
      workerState.lastDetectTimestamp = now;
      const detection = await detectActiveMt5Mcp(workerState.endpoint, workerState.apiKey);
      workerState.detectedEndpoints = detection.statuses;

      if (detection.activeEndpoint) {
        if (workerState.endpoint !== detection.activeEndpoint) {
          console.log(`[MT5 Worker] Auto-detected active endpoint: ${detection.activeEndpoint}`);
        }
        workerState.endpoint = detection.activeEndpoint;
      } else {
        // ALL candidate endpoints are offline — DO NOT pull. Back off polling.
        workerState.lastPollOk = false;
        workerState.consecutiveFailures++;
        if (workerState.latestResult) {
          workerState.latestResult.connected = false;
          workerState.latestResult.detectedEndpoints = workerState.detectedEndpoints;
        }
        return workerState.latestResult;
      }
    }

    // Attempt poll on active endpoint with short timeout
    const mcpResult = await fetchMt5FromMcp(workerState.endpoint, workerState.apiKey, {
      timeoutMs: 2500,
    });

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
        activeEndpoint: workerState.endpoint,
        detectedEndpoints: workerState.detectedEndpoints,
        account: mcpResult.account,
        positions: mcpResult.positions || [],
        history: mcpResult.history || [],
      };

      workerState.latestResult = result;
      workerState.lastPollOk = true;
      workerState.consecutiveFailures = 0;
      return result;
    }

    // Active endpoint call failed or returned error
    console.error(
      `[MT5 Worker] poll failed (${workerState.endpoint}):`,
      mcpResult.error || "unknown error"
    );
    workerState.lastPollOk = false;
    workerState.consecutiveFailures++;

    if (workerState.latestResult) {
      workerState.latestResult.connected = false;
      workerState.latestResult.detectedEndpoints = workerState.detectedEndpoints;
    }
  } catch (e) {
    console.error("[MT5 Background Worker] Polling error:", e);
    workerState.lastPollOk = false;
    workerState.consecutiveFailures++;
  } finally {
    workerState.isProcessing = false;
  }

  return workerState.latestResult;
}

/**
 * Starts the server-side singleton MT5 background worker (runs every 2s).
 * Guarantees exactly ONE thread evaluates MT5 events & Telegram alerts 24/7.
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
    // Run initial poll tick with detection
    return pollMt5Once(undefined, undefined, undefined, true).then(() => {
      workerState.intervalId = setInterval(() => {
        pollMt5Once();
      }, 2000);
    });
  }

  if (configChanged) {
    return pollMt5Once(undefined, undefined, undefined, true).then(() => {});
  }

  return Promise.resolve();
}

