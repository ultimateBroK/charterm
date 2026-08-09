import { NextRequest, NextResponse } from "next/server";
import {
  getMt5AccountSummary,
  getMt5Positions,
  getMt5History,
} from "@/lib/mt5/service";
import { DEFAULT_MT5_MCP_CONFIG } from "@/lib/mt5/mcp-client";
import {
  ensureMt5BackgroundWorkerStarted,
  getLatestMt5Result,
} from "@/lib/mt5/background-worker";

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams;
    const mcpEndpoint =
      searchParams.get("mcpEndpoint") || DEFAULT_MT5_MCP_CONFIG.endpoint;
    const apiKey = searchParams.get("apiKey") || "";
    const telegramConfigHeader = req.headers.get("x-telegram-config") || "";

    // Ensure the single server-side background worker is running.
    // This is idempotent — the worker only starts once thanks to globalThis singleton.
    // The worker is the SOLE thread that calls processMt5WebhookPayload & sends Telegram.
    ensureMt5BackgroundWorkerStarted(mcpEndpoint, apiKey, telegramConfigHeader);

    // ONLY read the latest cached result — never call pollMt5Once or processMt5WebhookPayload here.
    // Calling those here alongside the running background worker is the exact cause of duplicate notifications.
    const workerResult = getLatestMt5Result();

    if (workerResult && workerResult.success && workerResult.account) {
      return NextResponse.json(workerResult);
    }

    // Fallback: return whatever is in service memory (may be mock data on cold start)
    const summary = getMt5AccountSummary();
    const positions = getMt5Positions();
    const history = getMt5History();

    return NextResponse.json({
      success: true,
      source: "cached",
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
