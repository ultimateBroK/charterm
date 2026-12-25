import type {
  Mt5AccountSummary,
  Mt5Position,
  Mt5HistoryTrade,
  TelegramNotificationConfig,
} from "./types";
import { mcpSessionCache, performMcpHandshake } from "./mcp-transport";

export type Mt5McpConfig = {
  endpoint: string; // e.g. http://127.0.0.1:22346/mcp
  apiKey: string;
  enabled: boolean;
  /** Optional `mq-…` key for the official MetaTrader MarketData MCP
   *  (https://www.metatrader.com/mcp) — fallback OHLCV source for
   *  Telegram position charts when Gate TradFi lacks the symbol. */
  mtMarketDataKey?: string;
  /** Optional per-port API keys so auto-detection can authenticate against
   *  multiple MT5 terminals that each hold a different key. port -> apiKey.
   *  When absent, the single `apiKey` is tried on every candidate port. */
  portKeys?: Record<string, string>;
  /** Telegram alerting config (botToken/chatId/notify toggles) used by the
   *  24/7 monitor. Loaded from the same .data file. */
  telegramConfig?: TelegramNotificationConfig;
};

export const DEFAULT_CANDIDATE_PORTS = [22345, 22346, 22347, 22348, 22349, 22350];

export const DEFAULT_MT5_MCP_CONFIG: Mt5McpConfig = {
  endpoint:
    (typeof process !== "undefined"
      ? process.env?.MT5_MCP_ENDPOINT
      : undefined) || "http://127.0.0.1:22345/mcp",
  apiKey:
    (typeof process !== "undefined"
      ? process.env?.MT5_MCP_API_KEY
      : undefined) || "",
  enabled: false,
};

type JsonRpcResponse<T = unknown> = {
  jsonrpc: string;
  id: number;
  result?: {
    isError?: boolean;
    content?: Array<{ type: string; text: string }>;
  };
  error?: {
    code: number;
    message: string;
  };
};

type RawRecord = Record<string, unknown>;

function asRecord(val: unknown): RawRecord | null {
  return val !== null && typeof val === "object" && !Array.isArray(val)
    ? (val as RawRecord)
    : null;
}

function asRecordArray(val: unknown): RawRecord[] {
  return Array.isArray(val)
    ? val.filter((item): item is RawRecord => asRecord(item) !== null)
    : [];
}


async function sendMcpToolCalls(
  cleanEndpoint: string,
  headers: Record<string, string>,
  timeoutMs: number,
  includeHistory = true
) {
  const signal = AbortSignal.timeout(timeoutMs);

  const [accountRes, posRes, historyRes] = await Promise.all([
    fetch(cleanEndpoint, {
      method: "POST",
      headers,
      signal,
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: { name: "get_trading_account_info", arguments: {} },
      }),
    }),
    fetch(cleanEndpoint, {
      method: "POST",
      headers,
      signal,
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: { name: "get_trading_open_positions", arguments: {} },
      }),
    }),
    includeHistory
      ? fetch(cleanEndpoint, {
          method: "POST",
          headers,
          signal,
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 4,
            method: "tools/call",
            params: { name: "get_trading_history_positions", arguments: {} },
          }),
        }).catch(() => null)
      : Promise.resolve(null),
  ]);

  return { accountRes, posRes, historyRes };
}


/**
 * Communicates with MetaTrader 5 native internal MCP server via JSON-RPC protocol over HTTP.
 * Uses persistent session caching and parallelized tool calls for minimum latency.
 */
export async function fetchMt5FromMcp(
  endpoint: string,
  apiKey: string,
  options?: { timeoutMs?: number; includeHistory?: boolean }
): Promise<{
  success: boolean;
  account?: Mt5AccountSummary;
  positions?: Mt5Position[];
  history?: Mt5HistoryTrade[];
  historyFetched?: boolean;
  error?: string;
}> {
  if (!endpoint) {
    return { success: false, error: "MT5 MCP endpoint URL missing" };
  }

  const timeoutMs = options?.timeoutMs || 6000;
  const includeHistory = options?.includeHistory !== false;
  const cleanEndpoint = endpoint.trim();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (apiKey) {
    headers["Authorization"] = `Bearer ${apiKey.trim()}`;
  }

  try {
    let accountRes: Response | null = null;
    let posRes: Response | null = null;
    let historyRes: Response | null = null;

    const cachedSessionId = mcpSessionCache.get(cleanEndpoint);
    if (cachedSessionId) {
      headers["Mcp-Session-Id"] = cachedSessionId;
      try {
        const toolResults = await sendMcpToolCalls(cleanEndpoint, headers, timeoutMs, includeHistory);
        accountRes = toolResults.accountRes;
        posRes = toolResults.posRes;
        historyRes = toolResults.historyRes;

        // If session expired or was rejected, clear cache and force handshake
        if (!accountRes.ok || accountRes.status === 400 || accountRes.status === 404) {
          mcpSessionCache.delete(cleanEndpoint);
          delete headers["Mcp-Session-Id"];
          accountRes = null;
        }
      } catch {
        // If aborted/network error during cached session, invalidate and will retry via handshake
        mcpSessionCache.delete(cleanEndpoint);
        delete headers["Mcp-Session-Id"];
        accountRes = null;
      }
    }

    // Handshake if no valid cached session response
    if (!accountRes) {
      await performMcpHandshake(cleanEndpoint, headers, timeoutMs);
      const toolResults = await sendMcpToolCalls(cleanEndpoint, headers, timeoutMs, includeHistory);
      accountRes = toolResults.accountRes;
      posRes = toolResults.posRes;
      historyRes = toolResults.historyRes;
    }

    if (!accountRes || !accountRes.ok) {
      return {
        success: false,
        error: `MT5 MCP tool call error HTTP ${accountRes?.status || "unknown"}`,
      };
    }

    const accountData: JsonRpcResponse = await accountRes.json();
    if (accountData.error || !accountData.result?.content?.[0]?.text) {
      // Invalidate cached session if session initialization failed
      if (accountData.error?.message?.toLowerCase().includes("session")) {
        mcpSessionCache.delete(cleanEndpoint);
      }
      return {
        success: false,
        error: accountData.error?.message || "Failed to fetch account info from MT5 MCP",
      };
    }

    const accountObj = JSON.parse(accountData.result.content[0].text);
    const rawAcc = accountObj.account || {};

    const marginLevel =
      rawAcc.margin > 0
        ? (rawAcc.equity / rawAcc.margin) * 100
        : rawAcc.equity > 0
        ? 9999.0
        : 0;

    const accountSummary: Mt5AccountSummary = {
      login: rawAcc.login || 0,
      name: rawAcc.name || "MT5 Account",
      broker: rawAcc.broker || "MetaTrader 5 Broker",
      server: rawAcc.server || "MT5 Live Server",
      currency: rawAcc.currency || "USD",
      balance: rawAcc.balance || 0,
      equity: rawAcc.equity || 0,
      margin: rawAcc.margin || 0,
      freeMargin: rawAcc.margin_free || 0,
      marginLevel: parseFloat(marginLevel.toFixed(2)),
      floatingProfit: rawAcc.profit || 0,
      leverage: rawAcc.leverage || 100,
      isLive: rawAcc.type !== "demo",
      lastUpdated: new Date().toISOString(),
    };

    // Parse Open Positions
    let positions: Mt5Position[] = [];
    if (posRes && posRes.ok) {
      try {
        const posData: JsonRpcResponse = await posRes.json();
        if (posData.result?.content?.[0]?.text) {
          const posObj: unknown = JSON.parse(posData.result.content[0].text);
          const posRec = asRecord(posObj);
          const rawPositions = asRecordArray(
            Array.isArray(posObj)
              ? posObj
              : posRec?.positions || posRec?.open_positions || posRec?.trades || [],
          );
          positions = rawPositions.map((p, idx) => {
            const rawType = String(p.action || p.type || p.order_type || p.position_type || "BUY").toUpperCase();
            const isBuy = rawType.includes("BUY") || rawType === "0";
            return {
              ticket: parseInt(String(p.position_id ?? p.ticket ?? p.position_ticket ?? p.id ?? (idx + 1)), 10) || (idx + 1),
              symbol: String(p.symbol || ""),
              type: (isBuy ? "BUY" : "SELL") as "BUY" | "SELL",
              volume: parseFloat(String(p.volume || p.open_volume || p.lots || 0)) || 0,
              openPrice: parseFloat(String(p.price_open || p.open_price || 0)) || 0,
              currentPrice: parseFloat(String(p.price_last || p.price_current || p.current_price || 0)) || 0,
              sl: parseFloat(String(p.stop_loss || p.sl || 0)) || 0,
              tp: parseFloat(String(p.take_profit || p.tp || 0)) || 0,
              profit: parseFloat(String(p.profit || 0)) || 0,
              swap: parseFloat(String(p.swap ?? p.storage ?? p.swap_rollover ?? p.swaps ?? p.position_swap ?? 0)) || 0,
              commission: parseFloat(String(p.commission ?? p.fee ?? p.commissions ?? 0)) || 0,
              openTime: String(p.create_time || p.open_time || p.time || new Date().toISOString()),
              comment: String(p.comment || ""),
            };
          });
        }
      } catch (e) {
        console.error("Failed to parse open positions JSON", e);
      }
    }

    // Parse History Positions
    let history: Mt5HistoryTrade[] = [];
    if (historyRes && historyRes.ok) {
      try {
        const historyData: JsonRpcResponse = await historyRes.json();
        if (historyData.result?.content?.[0]?.text) {
          const historyObj: unknown = JSON.parse(historyData.result.content[0].text);
          const historyRec = asRecord(historyObj);
          const rawHistory = asRecordArray(
            Array.isArray(historyObj)
              ? historyObj
              : historyRec?.positions ||
                  historyRec?.deals ||
                  historyRec?.history ||
                  historyRec?.trades ||
                  historyRec?.orders ||
                  [],
          );
          history = rawHistory
            .map((h, idx): Mt5HistoryTrade & { _genuinelyClosed: boolean } => {
              const rawType = String(h.action || h.type || h.order_type || h.position_type || "BUY").toUpperCase();
              const isBuy = rawType.includes("BUY") || rawType === "0";
              const openTime = String(h.open_time || h.create_time || "");
              const rawCloseTime = String(h.close_time || "");
              const isGenuinelyClosed =
                (rawCloseTime.length > 0 && rawCloseTime !== openTime) ||
                (Boolean(h.close_time) && Boolean(h.close_price));
              const closePrice = parseFloat(String(h.close_price || 0)) || 0;

              return {
                ticket: parseInt(String(h.position_id ?? h.ticket ?? h.position_ticket ?? h.id ?? (idx + 1)), 10) || (idx + 1),
                symbol: String(h.symbol || ""),
                type: (isBuy ? "BUY" : "SELL") as "BUY" | "SELL",
                volume: parseFloat(String(h.close_volume || h.open_volume || h.volume || 0)) || 0,
                openPrice: parseFloat(String(h.open_price || 0)) || 0,
                closePrice,
                sl: parseFloat(String(h.stop_loss || h.sl || 0)) || 0,
                tp: parseFloat(String(h.take_profit || h.tp || 0)) || 0,
                profit: parseFloat(String(h.profit || 0)) || 0,
                swap: parseFloat(String(h.swap ?? h.storage ?? h.swap_rollover ?? h.swaps ?? h.deal_swap ?? 0)) || 0,
                commission: parseFloat(String(h.commission ?? h.fee ?? h.commissions ?? h.deal_commission ?? 0)) || 0,
                openTime,
                closeTime: rawCloseTime || String(h.time || ""),
                comment: String(h.comment || ""),
                _genuinelyClosed: isGenuinelyClosed && closePrice > 0,
              };
            })
            .filter((h) => h._genuinelyClosed)
            .map(({ _genuinelyClosed: _closed, ...rest }) => rest);
        }
      } catch (e) {
        console.error("Failed to parse MT5 history positions JSON", e);
      }
    }

    if (history.length > 0) {
      const totalRealized = history.reduce(
        (acc, h) => acc + (h.profit || 0) + (h.swap || 0) + (h.commission || 0),
        0
      );
      accountSummary.totalRealizedProfit = parseFloat(totalRealized.toFixed(2));
      accountSummary.initialBalance = parseFloat((accountSummary.balance - totalRealized).toFixed(2));
    }

    return {
      success: true,
      account: accountSummary,
      positions,
      history,
      historyFetched: includeHistory && Boolean(historyRes && historyRes.ok),
    };
  } catch (err: unknown) {
    const errRec = asRecord(err);
    const errName = typeof errRec?.name === "string" ? errRec.name : err instanceof Error ? err.name : "";
    const errMessage =
      err instanceof Error
        ? err.message
        : typeof errRec?.message === "string"
          ? errRec.message
          : "";
    const isTimeout =
      errName === "TimeoutError" ||
      errName === "AbortError" ||
      errMessage.toLowerCase().includes("abort");
    return {
      success: false,
      error: isTimeout
        ? `MT5 MCP request timed out (${timeoutMs}ms)`
        : errMessage || "Failed to communicate with MT5 MCP Server",
    };
  }
}
