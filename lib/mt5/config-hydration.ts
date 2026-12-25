import { DEFAULT_MT5_MCP_CONFIG, type Mt5McpConfig } from "./mcp-client";
import { DEFAULT_TELEGRAM_CONFIG, type TelegramNotificationConfig } from "./types";

export interface ServerMt5ConfigResponse {
  ok?: boolean;
  enabled?: boolean;
  mcpEndpoint?: string;
  hasApiKey?: boolean;
  leverage?: number;
  mtMarketDataKey?: string;
  portKeys?: Record<string, string>;
  telegramConfig?: Partial<TelegramNotificationConfig>;
}

export interface HydratedTelegramResult {
  config: TelegramNotificationConfig;
  selectedChannels: string[];
  source: "local" | "server" | "default";
}

function normalizeChatLists(
  raw?: Partial<TelegramNotificationConfig> | null,
): { chatIds: string[]; activeChatIds: string[]; chatId: string } {
  const parsedChatIds =
    Array.isArray(raw?.chatIds) && raw.chatIds.length > 0
      ? raw.chatIds
      : raw?.chatId
        ? [raw.chatId]
        : [""];

  const validIds = parsedChatIds
    .map((c) => (typeof c === "string" ? c.trim() : ""))
    .filter((c) => c.length > 0);

  const rawActive = Array.isArray(raw?.activeChatIds)
    ? raw.activeChatIds
        .map((c) => (typeof c === "string" ? c.trim() : ""))
        .filter((c) => c.length > 0)
    : [];

  const activeChatIds = rawActive.length > 0 ? rawActive : validIds;
  const chatId = validIds[0] || parsedChatIds[0] || "";

  return { chatIds: parsedChatIds, activeChatIds, chatId };
}

function hasRealTelegramCredentials(
  raw?: Partial<TelegramNotificationConfig> | null,
): boolean {
  if (!raw) return false;
  if (typeof raw.botToken === "string" && raw.botToken.trim().length > 0) return true;
  if (typeof raw.chatId === "string" && raw.chatId.trim().length > 0) return true;
  if (
    Array.isArray(raw.chatIds) &&
    raw.chatIds.some((c) => typeof c === "string" && c.trim().length > 0)
  ) {
    return true;
  }
  return false;
}

/**
 * Resolves the active Telegram config by combining localStorage state with the
 * server's persisted `data/mt5/mt5-server-config.json` payload.
 *
 * Priority:
 * 1. If localStorage already holds real credentials (`botToken`), keep local edits
 *    and backfill missing `chatIds` from server if local has none.
 * 2. Otherwise, if the server has persisted credentials (`botToken` or `chatIds`),
 *    hydrate the full server config so existing server config always displays on UI.
 * 3. Otherwise fall back to defaults with the active UI locale.
 */
export function resolveHydratedTelegramConfig(
  localRaw: Partial<TelegramNotificationConfig> | null | undefined,
  serverRaw: Partial<TelegramNotificationConfig> | null | undefined,
  locale: "vi" | "en",
): HydratedTelegramResult {
  const localHasToken =
    typeof localRaw?.botToken === "string" && localRaw.botToken.trim().length > 0;
  const serverHasReal = hasRealTelegramCredentials(serverRaw);

  if (localHasToken && localRaw) {
    const localLists = normalizeChatLists(localRaw);
    const serverLists = normalizeChatLists(serverRaw);
    const useServerChats =
      localLists.activeChatIds.length === 0 && serverLists.activeChatIds.length > 0;
    const lists = useServerChats ? serverLists : localLists;

    const config: TelegramNotificationConfig = {
      ...DEFAULT_TELEGRAM_CONFIG,
      language: locale,
      ...(serverRaw ?? {}),
      ...localRaw,
      chatIds: lists.chatIds,
      activeChatIds: lists.activeChatIds,
      chatId: lists.chatId,
    };
    return { config, selectedChannels: lists.activeChatIds, source: "local" };
  }

  if (serverHasReal && serverRaw) {
    const lists = normalizeChatLists(serverRaw);
    const config: TelegramNotificationConfig = {
      ...DEFAULT_TELEGRAM_CONFIG,
      language: locale,
      ...serverRaw,
      chatIds: lists.chatIds,
      activeChatIds: lists.activeChatIds,
      chatId: lists.chatId,
    };
    return { config, selectedChannels: lists.activeChatIds, source: "server" };
  }

  if (localRaw) {
    const lists = normalizeChatLists(localRaw);
    const config: TelegramNotificationConfig = {
      ...DEFAULT_TELEGRAM_CONFIG,
      language: locale,
      ...localRaw,
      chatIds: lists.chatIds,
      activeChatIds: lists.activeChatIds,
      chatId: lists.chatId,
    };
    return { config, selectedChannels: lists.activeChatIds, source: "local" };
  }

  return {
    config: {
      ...DEFAULT_TELEGRAM_CONFIG,
      language: locale,
    },
    selectedChannels: [],
    source: "default",
  };
}

export interface HydratedMcpResult {
  config: Mt5McpConfig;
  serverHasApiKey: boolean;
  source: "local" | "server" | "default";
}

export function resolveHydratedMcpConfig(
  localRaw: Partial<Mt5McpConfig> | null | undefined,
  server: ServerMt5ConfigResponse | null | undefined,
): HydratedMcpResult {
  const serverHasApiKey = Boolean(server?.hasApiKey);
  const hasLocal = Boolean(localRaw && Object.keys(localRaw).length > 0);
  const serverEndpoint = server?.mcpEndpoint?.trim();

  if (hasLocal && localRaw) {
    return {
      config: {
        ...DEFAULT_MT5_MCP_CONFIG,
        mtMarketDataKey: server?.mtMarketDataKey,
        portKeys: server?.portKeys,
        ...localRaw,
        enabled: server?.enabled ?? localRaw.enabled ?? false,
        endpoint: localRaw.endpoint?.trim() || serverEndpoint || DEFAULT_MT5_MCP_CONFIG.endpoint,
      },
      serverHasApiKey,
      source: "local",
    };
  }

  if (serverEndpoint || serverHasApiKey || server?.mtMarketDataKey) {
    return {
      config: {
        ...DEFAULT_MT5_MCP_CONFIG,
        endpoint: serverEndpoint || DEFAULT_MT5_MCP_CONFIG.endpoint,
        enabled: server?.enabled === true,
        mtMarketDataKey: server?.mtMarketDataKey,
        portKeys: server?.portKeys,
      },
      serverHasApiKey,
      source: "server",
    };
  }

  return {
    config: { ...DEFAULT_MT5_MCP_CONFIG },
    serverHasApiKey: false,
    source: "default",
  };
}
