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
    const apiKey =
      req.headers.get("x-mcp-api-key") || runtimeConfig.apiKey || DEFAULT_MT5_MCP_CONFIG.apiKey;
    const telegramConfigHeader = req.headers.get("x-telegram-config") || "";

    // Ensure the single server-side background worker is running.
    // This is idempotent — the worker only starts once thanks to globalThis singleton.
    // The worker is the SOLE thread that calls processMt5WebhookPayload & sends Telegram.
    // When endpoint/apiKey changed (UI edit), the worker re-polls immediately and we
    // await it so the response reflects the NEW config, not a stale cache.
    await ensureMt5BackgroundWorkerStarted(mcpEndpoint, apiKey, telegramConfigHeader);

    // ONLY read the latest cached result — never call pollMt5Once or processMt5WebhookPayload here.
    // Calling those here alongside the running background worker is the exact cause of duplicate notifications.
    const workerResult = getLatestMt5Result();
    const connected = isMt5Connected();

    if (workerResult && workerResult.success && workerResult.account) {
      return NextResponse.json({ ...workerResult, connected });
    }

    // Fallback: return whatever is in service memory (may be mock data on cold start)
    const summary = getMt5AccountSummary();
    const positions = getMt5Positions();
    const history = getMt5History();

    return NextResponse.json({
      success: true,
      source: "cached",
      connected,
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
