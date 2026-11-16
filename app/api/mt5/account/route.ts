import {
  getMt5AccountSummary,
  getMt5Positions,
  getMt5History,
} from "@/lib/mt5/service";
import { DEFAULT_MT5_MCP_CONFIG } from "@/lib/mt5/mcp-client";
import { loadRuntimeMcpConfig } from "@/lib/mt5/runtime-config";
import {
  ensureMt5BackgroundWorkerStarted,
  getLatestMt5Result,
  isMt5Connected,
  getMt5DetectedEndpoints,
  getActiveMt5Endpoint,
} from "@/lib/mt5/background-worker";
import { createApiHandler } from "@/lib/api/handler";

export const GET = createApiHandler({
  handler: async (_input, req) => {
    const { searchParams } = new URL(req.url);
    const runtimeConfig = loadRuntimeMcpConfig();
    const mcpEndpoint =
      searchParams.get("mcpEndpoint") || runtimeConfig.endpoint || DEFAULT_MT5_MCP_CONFIG.endpoint;
    const rawApiKey = req.headers.get("x-mcp-api-key")?.trim();
    const isTelegramToken =
      Boolean(rawApiKey && /^\d{8,11}:[A-Za-z0-9_-]{35,}$/.test(rawApiKey));
    const apiKey =
      (rawApiKey && !isTelegramToken ? rawApiKey : undefined) ||
      runtimeConfig.apiKey ||
      DEFAULT_MT5_MCP_CONFIG.apiKey;

    const telegramConfigHeader = req.headers.get("x-telegram-config") || "";
    const autoRefreshParam = searchParams.get("autoRefreshSec");
    const autoRefreshSec = autoRefreshParam !== null ? parseFloat(autoRefreshParam) : undefined;
    const refreshSource = searchParams.get("refreshSource") === "explicit" ? "explicit" : "poll";
    const includeHistory = searchParams.get("includeHistory") !== "0" && searchParams.get("includeHistory") !== "false";
    const forceDetect = searchParams.get("forceDetect") === "1" || searchParams.get("forceDetect") === "true";

    await ensureMt5BackgroundWorkerStarted(
      mcpEndpoint,
      apiKey,
      telegramConfigHeader,
      autoRefreshSec,
      refreshSource,
      forceDetect,
    );

    const workerResult = getLatestMt5Result();
    const connected = isMt5Connected();
    const detectedEndpoints = getMt5DetectedEndpoints();
    const activeEndpoint = getActiveMt5Endpoint();

    if (workerResult && workerResult.success && workerResult.account) {
      return Response.json({
        ...workerResult,
        history: includeHistory ? workerResult.history : [],
        connected,
        activeEndpoint: workerResult.activeEndpoint || activeEndpoint,
        detectedEndpoints: workerResult.detectedEndpoints || detectedEndpoints,
      });
    }

    const summary = getMt5AccountSummary();
    const positions = getMt5Positions();
    const history = includeHistory ? getMt5History() : [];

    return Response.json({
      success: true,
      source: "cached",
      connected,
      error: workerResult?.error,
      serverOffsetHours: workerResult?.serverOffsetHours,
      activeEndpoint,
      detectedEndpoints,
      account: summary,
      positions,
      history,
    });
  },
});
