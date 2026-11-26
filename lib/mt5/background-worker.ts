import { fetchMt5FromMcp, DEFAULT_MT5_MCP_CONFIG } from "./mcp-client";
import { loadRuntimeMcpConfig } from "./runtime-config";
import { processMt5WebhookPayload } from "./service";
import { detectActiveMt5Mcp, parsePortFromEndpoint, type McpEndpointStatus } from "./mcp-detector";
import type { TelegramNotificationConfig, Mt5AccountSummary, Mt5Position, Mt5HistoryTrade } from "./types";
import { getMt5TradeServerOffsetSec } from "./market-stream";
import { detectMt5TradeEvents, publishMt5TradeEvents, type PendingClosedPosition } from "./trade-events";

type WorkerResult = {
  success: boolean;
  source: string;
  connected: boolean; // true only when the LATEST poll reached MT5 successfully
  activeEndpoint: string;
  detectedEndpoints: McpEndpointStatus[];
  account: Mt5AccountSummary | null;
  positions: Mt5Position[];
  history: Mt5HistoryTrade[];
  serverOffsetHours?: number;
  error?: string;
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
    portKeys: Record<string, string>;
    detectedEndpoints: McpEndpointStatus[];
    consecutiveFailures: number;
    lastDetectTimestamp: number;
    lastHistoryFetchAt?: number;
    autoRefreshSec: number;
    pendingReschedule?: boolean;
    isTickScheduled?: boolean;
    lastAutoRefreshUpdatedAt?: number;
    lastExplicitAutoRefreshAt?: number;
    lastCurrentRefreshSeenAt?: number;
    seenClosedSoundTickets?: Set<number>;
    pendingClosedSoundPositions?: Map<number, PendingClosedPosition>;
  } | undefined;
}

const HISTORY_REFRESH_INTERVAL_MS = 30_000;

export function getOfflineBackoffMs(consecutiveFailures: number): number {
  const step = Math.min(3, Math.floor(Math.max(0, consecutiveFailures) / 3));
  return Math.min(60_000, 10_000 * Math.pow(2, step));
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
    telegramConfigStr: runtimeConfig.telegramConfig ? JSON.stringify(runtimeConfig.telegramConfig) : "",
    portKeys: runtimeConfig.portKeys || {},
    detectedEndpoints: [],
    consecutiveFailures: 0,
    lastDetectTimestamp: 0,
    lastHistoryFetchAt: 0,
    autoRefreshSec: 2,
    pendingReschedule: false,
    isTickScheduled: false,
    lastAutoRefreshUpdatedAt: 0,
    lastExplicitAutoRefreshAt: 0,
    lastCurrentRefreshSeenAt: 0,
  };
  console.log(
    `[MT5 Worker] initialized with endpoint=${globalThis.__mt5_background_worker.endpoint}`
  );
}
function isDeepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a == null || b == null || typeof a !== "object" || typeof b !== "object") return false;
  const objA = a as Record<string, unknown>;
  const objB = b as Record<string, unknown>;
  const keysA = Object.keys(objA);
  const keysB = Object.keys(objB);
  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    if (!Object.prototype.hasOwnProperty.call(objB, key)) return false;
    if (!isDeepEqual(objA[key], objB[key])) return false;
  }
  return true;
}

function isTelegramConfigDifferent(newStr?: string, oldStr?: string): boolean {
  if (!newStr) return false;
  if (newStr === oldStr) return false;
  try {
    const newObj = JSON.parse(newStr);
    const oldObj = oldStr ? JSON.parse(oldStr) : undefined;
    return !isDeepEqual(newObj, oldObj);
  } catch {
    return newStr !== oldStr;
  }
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

    if (!workerState.telegramConfigStr) {
      const runtimeConfig = loadRuntimeMcpConfig();
      if (runtimeConfig.telegramConfig) {
        workerState.telegramConfigStr = JSON.stringify(runtimeConfig.telegramConfig);
      }
    }

    let telegramConfig: TelegramNotificationConfig | undefined = undefined;
    if (workerState.telegramConfigStr) {
      try {
        telegramConfig = JSON.parse(workerState.telegramConfigStr);
      } catch (e) {}
    }

    const now = Date.now();
    const isOffline = !workerState.lastPollOk;

    // Only run expensive auto-port-detection if:
    // 1) explicitly requested (forceDetect), or
    // 2) no endpoint detected yet, or
    // 3) sustained offline failures (>= 3 consecutive failures) and cooldown > 10s
    const detectCooldownMs = getOfflineBackoffMs(workerState.consecutiveFailures);
    const shouldDetect =
      forceDetect ||
      workerState.detectedEndpoints.length === 0 ||
      (workerState.consecutiveFailures >= 3 && now - workerState.lastDetectTimestamp > detectCooldownMs);

    if (shouldDetect) {
      workerState.lastDetectTimestamp = now;
      const detection = await detectActiveMt5Mcp(workerState.endpoint, workerState.apiKey, workerState.portKeys);
      workerState.detectedEndpoints = detection.statuses;

      if (detection.activeEndpoint) {
        if (workerState.endpoint !== detection.activeEndpoint) {
          console.log(`[MT5 Worker] Auto-detected active endpoint: ${detection.activeEndpoint}`);
        }
        const activePort = parsePortFromEndpoint(detection.activeEndpoint);
        const activeKey =
          (activePort !== undefined && workerState.portKeys[String(activePort)]) || workerState.apiKey;
        workerState.endpoint = detection.activeEndpoint;
        workerState.apiKey = activeKey;
      } else {
        // ALL candidate endpoints are offline — DO NOT pull. Back off polling.
        workerState.lastPollOk = false;
        workerState.consecutiveFailures++;
        if (workerState.latestResult) {
          workerState.latestResult.connected = false;
          const firstErr = workerState.detectedEndpoints.find((e) => e.error)?.error;
          workerState.latestResult.error = firstErr || "Không tìm thấy MT5 MCP server đang chạy trên các port 22345-22350";
          workerState.latestResult.detectedEndpoints = workerState.detectedEndpoints;
        }
        return workerState.latestResult;
      }
    }

    const hasPendingClosed = (workerState.pendingClosedSoundPositions?.size ?? 0) > 0;
    const shouldFetchHistory =
      forceDetect ||
      !workerState.latestResult ||
      !workerState.lastPollOk ||
      hasPendingClosed ||
      now - (workerState.lastHistoryFetchAt ?? 0) >= HISTORY_REFRESH_INTERVAL_MS;

    // Attempt poll on active endpoint with generous timeout (6s)
    const mcpResult = await fetchMt5FromMcp(workerState.endpoint, workerState.apiKey, {
      timeoutMs: 6000,
      includeHistory: shouldFetchHistory,
    });

    if (mcpResult.success && mcpResult.account) {
      let activeResult = mcpResult;
      let resolvedAccount = mcpResult.account;

      const prevPositions = workerState.latestResult?.positions || [];
      const nextPositions = mcpResult.positions || [];
      const nextTicketSet = new Set(nextPositions.map((p) => Number(p.ticket)));
      const hasClosedPosition = prevPositions.some((p) => !nextTicketSet.has(Number(p.ticket)));

      // If a previously open position closed while history was skipped, fetch fresh history immediately
      if (!shouldFetchHistory && hasClosedPosition) {
        const refreshed = await fetchMt5FromMcp(workerState.endpoint, workerState.apiKey, {
          timeoutMs: 6000,
          includeHistory: true,
        });
        if (refreshed.success && refreshed.account) {
          activeResult = refreshed;
          resolvedAccount = refreshed.account;
        }
      }

      const resolvedHistory = activeResult.historyFetched
        ? (activeResult.history || [])
        : (workerState.latestResult?.history || activeResult.history || []);

      if (activeResult.historyFetched) {
        workerState.lastHistoryFetchAt = now;
      } else if (resolvedHistory.length > 0 && resolvedAccount.totalRealizedProfit === undefined) {
        const totalRealized = resolvedHistory.reduce(
          (acc, h) => acc + (h.profit || 0) + (h.swap || 0) + (h.commission || 0),
          0
        );
        resolvedAccount.totalRealizedProfit = parseFloat(totalRealized.toFixed(2));
        resolvedAccount.initialBalance = parseFloat((resolvedAccount.balance - totalRealized).toFixed(2));
      }

      // Publish live trade events to browser SSE subscribers (independent of Telegram config)
      const prevBaselinePositions = workerState.latestResult ? workerState.latestResult.positions : null;
      if (!workerState.seenClosedSoundTickets) {
        workerState.seenClosedSoundTickets = new Set<number>();
      }
      if (workerState.seenClosedSoundTickets.size > 500) {
        workerState.seenClosedSoundTickets.clear();
      }
      if (!workerState.pendingClosedSoundPositions) {
        workerState.pendingClosedSoundPositions = new Map<number, PendingClosedPosition>();
      }
      const detectedSoundEvents = detectMt5TradeEvents(
        prevBaselinePositions,
        activeResult.positions || [],
        resolvedHistory,
        {
          seenClosedTickets: workerState.seenClosedSoundTickets,
          pendingClosedPositions: workerState.pendingClosedSoundPositions,
        },
      );
      if (detectedSoundEvents.length > 0) {
        publishMt5TradeEvents(detectedSoundEvents);
      }

      // Evaluate diffs and send Telegram notifications in this SINGLE worker thread
      await processMt5WebhookPayload(
        {
          account: resolvedAccount,
          positions: activeResult.positions || [],
          history: resolvedHistory,
        },
        telegramConfig
      );

      let serverOffsetHours: number | undefined;
      try {
        const offsetSec = await getMt5TradeServerOffsetSec({
          endpoint: workerState.endpoint,
          apiKey: workerState.apiKey,
        });
        serverOffsetHours = Math.round(offsetSec / 3600);
      } catch {}

      const result: WorkerResult = {
        success: true,
        source: "mt5-mcp",
        connected: true,
        activeEndpoint: workerState.endpoint,
        detectedEndpoints: workerState.detectedEndpoints,
        account: resolvedAccount,
        positions: activeResult.positions || [],
        history: resolvedHistory,
        serverOffsetHours,
      };

      workerState.latestResult = result;
      workerState.lastPollOk = true;
      workerState.consecutiveFailures = 0;
      return result;
    }

    // Active endpoint call failed or returned error
    if (workerState.consecutiveFailures === 0 || workerState.consecutiveFailures % 10 === 0) {
      console.error(
        `[MT5 Worker] poll failed (${workerState.endpoint}):`,
        mcpResult.error || "unknown error"
      );
    }
    workerState.lastPollOk = false;
    workerState.consecutiveFailures++;

    if (workerState.latestResult) {
      workerState.latestResult.connected = false;
      workerState.latestResult.error = mcpResult.error || "Polling failed";
      workerState.latestResult.detectedEndpoints = workerState.detectedEndpoints;
    }
  } catch (e: any) {
    if (workerState.consecutiveFailures === 0 || workerState.consecutiveFailures % 10 === 0) {
      console.error("[MT5 Background Worker] Polling error:", e);
    }
    workerState.lastPollOk = false;
    workerState.consecutiveFailures++;
    if (workerState.latestResult) {
      workerState.latestResult.connected = false;
      workerState.latestResult.error = e?.message || "Polling error";
    }
  } finally {
    workerState.isProcessing = false;
    if (workerState.started && (workerState.pendingReschedule || workerState.autoRefreshSec > 0)) {
      workerState.pendingReschedule = false;
      scheduleNextAdaptiveTick();
    }
  }

  return workerState.latestResult;
}

/**
/**
 * Schedules the next adaptive background tick based on auto-refresh configuration.
 * - Auto-refresh == 0 (OFF): No background timer. Only polls on manual trigger / AI chat / Webhook.
 * - Active Positions > 0: High-frequency polling (using configured autoRefreshSec, e.g. 0.5s, 1s, 2s) to capture live tick changes.
 * - No Positions (Idle): Smooth interval (3s or configured autoRefreshSec).
 */
export function scheduleNextAdaptiveTick() {
  if (workerState.intervalId) {
    clearTimeout(workerState.intervalId);
    workerState.intervalId = undefined;
  }
  workerState.isTickScheduled = false;

  // If worker is currently processing, defer rescheduling until finally block
  if (workerState.isProcessing) {
    workerState.pendingReschedule = true;
    return;
  }

  // If autoRefreshSec is 0 (OFF), do NOT set an automatic background timer.
  if (workerState.autoRefreshSec === 0) {
    return;
  }

  const activePositionsCount = workerState.latestResult?.positions?.length || 0;
  const hasPendingCloses = (workerState.pendingClosedSoundPositions?.size ?? 0) > 0;
  const isOffline = !workerState.lastPollOk;

  const baseMs = Math.max(200, workerState.autoRefreshSec * 1000);

  // Active trades or pending close confirmation -> fast interval; Idle -> min 3s; Offline -> exponential backoff
  const nextDelayMs = isOffline
    ? getOfflineBackoffMs(workerState.consecutiveFailures)
    : activePositionsCount > 0 || hasPendingCloses
      ? baseMs
      : Math.max(baseMs, 3000);

  workerState.isTickScheduled = true;
  workerState.intervalId = setTimeout(async () => {
    workerState.intervalId = undefined;
    workerState.isTickScheduled = false;
    await pollMt5Once();
  }, nextDelayMs);
}

const PASSIVE_REFRESH_HOLD_MS = 15_000;
const EXPLICIT_REFRESH_LOCK_MS = 60_000;

export type AutoRefreshUpdateSource = "explicit" | "poll";

/**
 * Prevents multi-tab / stale-poller ping-pong (e.g. 0.5s <-> 1s) while honoring
 * explicit user changes immediately and favoring the faster active positive poll.
 */
function applyAutoRefreshIfAllowed(
  nextSec: number | undefined,
  refreshSource: AutoRefreshUpdateSource,
  now = Date.now()
): boolean {
  if (typeof nextSec !== "number" || Number.isNaN(nextSec) || nextSec < 0) {
    return false;
  }

  if (nextSec === workerState.autoRefreshSec) {
    workerState.lastCurrentRefreshSeenAt = now;
    if (refreshSource === "explicit") {
      workerState.lastExplicitAutoRefreshAt = now;
    }
    return false;
  }

  if (refreshSource === "explicit") {
    console.log(`[MT5 Worker] Updated autoRefreshSec: ${workerState.autoRefreshSec}s -> ${nextSec}s`);
    workerState.autoRefreshSec = nextSec;
    workerState.lastAutoRefreshUpdatedAt = now;
    workerState.lastExplicitAutoRefreshAt = now;
    workerState.lastCurrentRefreshSeenAt = now;
    return true;
  }

  // Passive poll: never override a recent explicit user selection
  if (now - (workerState.lastExplicitAutoRefreshAt ?? 0) < EXPLICIT_REFRESH_LOCK_MS) {
    return false;
  }

  // Passive poll: if an active caller is polling at a faster positive interval (or any non-zero vs 0),
  // keep the faster active rate instead of thrashing back and forth on every request.
  const currentSec = workerState.autoRefreshSec;
  const currentActiveRecently = now - (workerState.lastCurrentRefreshSeenAt ?? 0) < PASSIVE_REFRESH_HOLD_MS;
  const updatedRecently = now - (workerState.lastAutoRefreshUpdatedAt ?? 0) < PASSIVE_REFRESH_HOLD_MS;
  const isSlowerOrOff = currentSec > 0 && (nextSec === 0 || nextSec > currentSec);

  if (isSlowerOrOff && (currentActiveRecently || updatedRecently)) {
    return false;
  }

  console.log(`[MT5 Worker] Updated autoRefreshSec: ${currentSec}s -> ${nextSec}s`);
  workerState.autoRefreshSec = nextSec;
  workerState.lastAutoRefreshUpdatedAt = now;
  workerState.lastCurrentRefreshSeenAt = now;
  return true;
}

/**
 * Starts the server-side singleton MT5 background worker with Smart Adaptive Polling.
 * Guarantees exactly ONE thread evaluates MT5 events & Telegram alerts 24/7.
 */
export function ensureMt5BackgroundWorkerStarted(
  endpoint?: string,
  apiKey?: string,
  telegramConfigStr?: string,
  autoRefreshSec?: number,
  refreshSource: AutoRefreshUpdateSource = "explicit",
  forceDetect = false
): Promise<void> {
  const cleanEndpoint = endpoint?.trim();
  const cleanApiKey = apiKey?.trim();
  const cleanTelegramConfigStr = telegramConfigStr?.trim();

  // If cleanEndpoint is the default candidate port (22345) and the worker is ALREADY connected
  // to a detected active endpoint (e.g. 22346), ignore the default fallback so we don't flap.
  const isDefaultCandidate = cleanEndpoint === DEFAULT_MT5_MCP_CONFIG.endpoint;
  const isCurrentlyConnected = workerState.lastPollOk && Boolean(workerState.endpoint);
  const shouldSkipDefaultEndpointOverride =
    isDefaultCandidate && isCurrentlyConnected && cleanEndpoint !== workerState.endpoint;

  const isTgKey = Boolean(cleanApiKey && /^\d{8,11}:[A-Za-z0-9_-]{35,}$/.test(cleanApiKey));
  const safeCleanApiKey = isTgKey ? undefined : cleanApiKey;

  // Only consider config changed if non-empty and actually different from active state
  const endpointChanged = Boolean(
    cleanEndpoint &&
    cleanEndpoint !== workerState.endpoint &&
    !shouldSkipDefaultEndpointOverride
  );
  const apiKeyChanged = Boolean(
    safeCleanApiKey !== undefined && safeCleanApiKey !== workerState.apiKey
  );
  const telegramChanged = isTelegramConfigDifferent(cleanTelegramConfigStr, workerState.telegramConfigStr);

  if (cleanEndpoint && !shouldSkipDefaultEndpointOverride) workerState.endpoint = cleanEndpoint;
  if (safeCleanApiKey !== undefined) workerState.apiKey = safeCleanApiKey;
  if (cleanTelegramConfigStr && telegramChanged) workerState.telegramConfigStr = cleanTelegramConfigStr;
  const refreshChanged = applyAutoRefreshIfAllowed(autoRefreshSec, refreshSource);

  if (!workerState.started) {
    workerState.started = true;
    // Run initial poll tick with detection, then schedule adaptive ticks
    return pollMt5Once(undefined, undefined, undefined, true).then(() => {
      if (!workerState.isTickScheduled && !workerState.isProcessing) {
        scheduleNextAdaptiveTick();
      }
    });
  }

  if (endpointChanged || apiKeyChanged || forceDetect) {
    return pollMt5Once(undefined, undefined, undefined, true).then(() => {
      if (!workerState.isTickScheduled && !workerState.isProcessing) {
        scheduleNextAdaptiveTick();
      }
    });
  }

  if (refreshChanged || telegramChanged) {
    scheduleNextAdaptiveTick();
  }

  return Promise.resolve();
}


