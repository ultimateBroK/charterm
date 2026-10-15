import { NextRequest, NextResponse } from "next/server";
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

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams;
    // Priority: client query param (UI/localStorage) → runtime config file
    // (.data/mt5-server-config.json) → hardcoded default.
    const runtimeConfig = loadRuntimeMcpConfig();
    const mcpEndpoint =
      searchParams.get("mcpEndpoint") || runtimeConfig.endpoint || DEFAULT_MT5_MCP_CONFIG.endpoint;
    // API key arrives via header (never in the URL/logs); falls back to runtime
    // config file, then the hardcoded default.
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

    // Ensure the single server-side background worker is running with configured auto-refresh interval
    await ensureMt5BackgroundWorkerStarted(mcpEndpoint, apiKey, telegramConfigHeader, autoRefreshSec);

    const workerResult = getLatestMt5Result();
    const connected = isMt5Connected();
    const detectedEndpoints = getMt5DetectedEndpoints();
    const activeEndpoint = getActiveMt5Endpoint();

    if (workerResult && workerResult.success && workerResult.account) {
      return NextResponse.json({
        ...workerResult,
        connected,
        activeEndpoint: workerResult.activeEndpoint || activeEndpoint,
        detectedEndpoints: workerResult.detectedEndpoints || detectedEndpoints,
      });
    }

    // Fallback: return whatever is in service memory (may be mock data on cold start)
    const summary = getMt5AccountSummary();
    const positions = getMt5Positions();
    const history = getMt5History();

    return NextResponse.json({
      success: true,
      source: "cached",
      connected,
      error: workerResult?.error,
      activeEndpoint,
      detectedEndpoints,
      account: summary,
      positions,
      history,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to fetch MT5 status" },
      { status: 500 }
    );
  }
}
