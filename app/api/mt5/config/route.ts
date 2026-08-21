import { NextRequest, NextResponse } from "next/server";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import type { TelegramNotificationConfig } from "@/lib/mt5/types";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const revalidate = 0;

/**
 * POST /api/mt5/config — persist the in-app MCP + Telegram config into the
 * gitignored runtime config (.data/mt5-server-config.json), which is the boot
 * seed used by instrumentation.ts for the 24/7 MT5/Telegram monitor.
 *
 * The UI (config panel / connection hub) saves to localStorage and ALSO calls
 * this route so the boot seed stays in sync with what the user configures in
 * the UI — so a server restart keeps their latest settings.
 *
 * Body (all optional): { mcpEndpoint, apiKey, mtMarketDataKey, portKeys,
 * leverage, telegramConfig }. Missing fields fall back to the existing file so
 * unrelated fields (e.g. leverage) are preserved.
 */
const CONFIG_PATH = path.join(process.cwd(), ".data", "mt5-server-config.json");

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    let existing: Record<string, unknown> = {};
    if (existsSync(CONFIG_PATH)) {
      existing = JSON.parse(readFileSync(CONFIG_PATH, "utf-8"));
    }

    const merged = {
      ...existing,
      mcpEndpoint: body.mcpEndpoint ?? existing.mcpEndpoint,
      apiKey: body.apiKey ?? existing.apiKey,
      mtMarketDataKey: body.mtMarketDataKey ?? existing.mtMarketDataKey,
      leverage: body.leverage ?? existing.leverage,
      portKeys: body.portKeys ?? existing.portKeys,
      telegramConfig: (body.telegramConfig as TelegramNotificationConfig) ?? existing.telegramConfig,
    };

    const dir = path.dirname(CONFIG_PATH);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    writeFileSync(CONFIG_PATH, JSON.stringify(merged, null, 2), "utf-8");

    return NextResponse.json({ ok: true, saved: true });
  } catch (error: any) {
    return NextResponse.json(
      { ok: false, error: error?.message || "Failed to save MT5 config" },
      { status: 500 }
    );
  }
}
