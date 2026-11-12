import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { verifyLanAccess, forbiddenResponse } from "@/lib/auth/api-guard";
import { validateBody } from "@/lib/api/validate";
import { loadRuntimeMcpConfig, clearRuntimeMcpConfigCache } from "@/lib/mt5/runtime-config";
import type { TelegramNotificationConfig } from "@/lib/mt5/types";


function getConfigPath(): string {
  const canonical = path.join(process.cwd(), "data", "mt5", "mt5-server-config.json");
  const legacy = path.join(process.cwd(), ".data", "mt5-server-config.json");
  if (!existsSync(canonical) && existsSync(legacy)) {
    try {
      const dir = path.dirname(canonical);
      if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
      writeFileSync(canonical, readFileSync(legacy, "utf-8"), "utf-8");
    } catch {}
  }
  return canonical;
}
const CONFIG_PATH = getConfigPath();

const Mt5ConfigBodySchema = z.object({
  mcpEndpoint: z.string().url().optional(),
  apiKey: z.string().optional(),
  mtMarketDataKey: z.string().optional(),
  leverage: z.number().positive().optional(),
  portKeys: z.record(z.string()).optional(),
  telegramConfig: z
    .object({
      botToken: z.string().optional(),
      chatId: z.string().optional(),
      chatIds: z.array(z.string()).optional(),
      activeChatIds: z.array(z.string()).optional(),
      enabled: z.boolean().optional(),
      language: z.enum(["vi", "en"]).optional(),
      notifySymbols: z.string().optional(),
      notifyTradeOpening: z.boolean().optional(),
      notifyTradeClosing: z.boolean().optional(),
      notifyTpModifications: z.boolean().optional(),
      notifySlModifications: z.boolean().optional(),
      replyToThread: z.boolean().optional(),
      showTakeProfit: z.boolean().optional(),
      showStopLoss: z.boolean().optional(),
      showVolume: z.boolean().optional(),
      showTradeId: z.boolean().optional(),
      showComment: z.boolean().optional(),
      showAtPriceClose: z.boolean().optional(),
      showPartialClose: z.boolean().optional(),
      showProfitLossClose: z.boolean().optional(),
      showTestTelegramButton: z.boolean().optional(),
      showNetProfitLoss: z.boolean().optional(),
      showSendCurrentOpenPositions: z.boolean().optional(),
      showEmoji: z.boolean().optional(),
      showAccountSummaryOnClose: z.boolean().optional(),
      useLocalTimezone: z.boolean().optional(),
      showTotalAccountPnl: z.boolean().optional(),
      requireBothTpSlToNotify: z.boolean().optional(),
      editMessageOnSlTpChange: z.boolean().optional(),
      showPositionChart: z.boolean().optional(),
      marginWarningThresholdPercent: z.number().optional(),
      maxDailyDrawdownPercent: z.number().optional(),
      autoSignalEnabled: z.boolean().optional(),
      autoSignalPairs: z.array(z.string()).optional(),
      autoSignalTimeframe: z.string().optional(),
      autoSignalMinScore: z.number().optional(),
      autoSignalSendChart: z.boolean().optional(),
      autoSignalIntervalMinutes: z.number().optional(),
    })
    .passthrough()
    .optional(),
});

export async function GET(req: Request) {
  const auth = verifyLanAccess(req);
  if (!auth.authorized) {
    return forbiddenResponse(auth.reason);
  }
  try {
    const config = loadRuntimeMcpConfig();
    return Response.json({
      ok: true,
      mcpEndpoint: config.endpoint,
      hasApiKey: Boolean(config.apiKey),
      leverage: (config as any).leverage || 400,
      mtMarketDataKey: config.mtMarketDataKey,
      portKeys: config.portKeys,
      telegramConfig: config.telegramConfig,
    });
  } catch (error: any) {
    return Response.json(
      { ok: false, error: error?.message || "Failed to load MT5 config" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  // Authorization check: only localhost or authorized LAN users can modify configuration
  const auth = verifyLanAccess(req);
  if (!auth.authorized) {
    return forbiddenResponse(
      "Truy cập bị từ chối: Cần PIN mạng nội bộ (LAN PIN) hoặc truy cập từ localhost để lưu cấu hình MT5."
    );
  }

  const validation = await validateBody(req, Mt5ConfigBodySchema);
  if (!validation.success) {
    return validation.response;
  }

  const body = validation.data;

  try {
    let existing: Record<string, unknown> = {};
    if (existsSync(CONFIG_PATH)) {
      existing = JSON.parse(readFileSync(CONFIG_PATH, "utf-8"));
    }

    // Guard against Telegram bot token or empty string being mistakenly saved as MT5 MCP apiKey
    const rawKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
    const isTelegramToken = /^\d{8,11}:[A-Za-z0-9_-]{35,}$/.test(rawKey);
    const safeApiKey = rawKey.length > 0 && !isTelegramToken ? rawKey : undefined;

    const merged = {
      ...existing,
      ...(body.mcpEndpoint !== undefined ? { mcpEndpoint: body.mcpEndpoint } : {}),
      ...(safeApiKey !== undefined ? { apiKey: safeApiKey } : {}),
      ...(body.mtMarketDataKey !== undefined ? { mtMarketDataKey: body.mtMarketDataKey } : {}),
      ...(body.leverage !== undefined ? { leverage: body.leverage } : {}),
      ...(body.portKeys !== undefined ? { portKeys: body.portKeys } : {}),
      ...(body.telegramConfig !== undefined
        ? { telegramConfig: body.telegramConfig as TelegramNotificationConfig }
        : {}),
    };

    const dir = path.dirname(CONFIG_PATH);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    writeFileSync(CONFIG_PATH, JSON.stringify(merged, null, 2), "utf-8");

    // Invalidate in-memory cache
    clearRuntimeMcpConfigCache();

    // Synchronize directly with active background worker
    if (globalThis.__mt5_background_worker && body.telegramConfig) {
      globalThis.__mt5_background_worker.telegramConfigStr = JSON.stringify(body.telegramConfig);
    }
    return Response.json({ ok: true, saved: true });
  } catch (error: any) {
    return Response.json(
      { ok: false, error: error?.message || "Failed to save MT5 config", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
