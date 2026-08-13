import type {
  Mt5AccountSummary,
  Mt5Position,
  Mt5HistoryTrade,
} from "./types";

export type Mt5McpConfig = {
  endpoint: string; // e.g. http://127.0.0.1:22346/mcp
  apiKey: string;
  enabled: boolean;
  /** Optional `mq-…` key for the official MetaTrader MarketData MCP
   *  (https://www.metatrader.com/mcp) — fallback OHLCV source for
   *  Telegram position charts when Gate TradFi lacks the symbol. */
  mtMarketDataKey?: string;
};

export const DEFAULT_CANDIDATE_PORTS = [22345, 22346, 22347, 22348, 22349, 22350];

export const DEFAULT_MT5_MCP_CONFIG: Mt5McpConfig = {
  endpoint: "http://127.0.0.1:22345/mcp",
  apiKey: "A2f1PoI8Veyp4gGPEswGjvaSdleWqICf9A3HcELOS1",
  enabled: true,
};

type JsonRpcResponse<T = any> = {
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

/**
 * Communicates with MetaTrader 5 native internal MCP server via JSON-RPC protocol over HTTP.
 * Executed with parallelized tool calls for minimum latency.
 */
export async function fetchMt5FromMcp(
  endpoint: string,
  apiKey: string,
  options?: { timeoutMs?: number }
): Promise<{
  success: boolean;
  account?: Mt5AccountSummary;
  positions?: Mt5Position[];
  history?: Mt5HistoryTrade[];
  error?: string;
}> {
  if (!endpoint) {
    return { success: false, error: "MT5 MCP endpoint URL missing" };
  }

  const timeoutMs = options?.timeoutMs || 5000;
  const cleanEndpoint = endpoint.trim();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (apiKey) {
    headers["Authorization"] = `Bearer ${apiKey.trim()}`;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    // 1. Initialize MCP session
    const initRes = await fetch(cleanEndpoint, {
      method: "POST",
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-06-18",
          capabilities: {},
          clientInfo: { name: "chat-lab-mt5", version: "1.0.0" },
        },
      }),
    }).finally(() => clearTimeout(timer));

    if (!initRes.ok) {
      return {
        success: false,
        error: `MT5 MCP server error HTTP ${initRes.status}: ${initRes.statusText}`,
      };
    }

    const sessionId = initRes.headers.get("Mcp-Session-Id");
    if (sessionId) {
      headers["Mcp-Session-Id"] = sessionId;
    }

    // Send initialized notification and WAIT for it — the MT5 MCP server
    // rejects tools/call with "MCP session is not initialized" if the
    // notification races ahead of (or after) the first tool call.
    await fetch(cleanEndpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({
        jsonrpc: "2.0",
        method: "notifications/initialized",
      }),
    }).catch(() => {});

    // 2. Fetch Account Info, Open Positions, and History concurrently using Promise.all
    const [accountRes, posRes, historyRes] = await Promise.all([
      fetch(cleanEndpoint, {
        method: "POST",
        headers,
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
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 3,
          method: "tools/call",
          params: { name: "get_trading_open_positions", arguments: {} },
        }),
      }),
      fetch(cleanEndpoint, {
        method: "POST",
        headers,
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 4,
          method: "tools/call",
          params: { name: "get_trading_history_positions", arguments: {} },
        }),
      }).catch(() => null),
    ]);

    const accountData: JsonRpcResponse = await accountRes.json();
    if (accountData.error || !accountData.result?.content?.[0]?.text) {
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
    const posData: JsonRpcResponse = await posRes.json();
    let positions: Mt5Position[] = [];

    if (posData.result?.content?.[0]?.text) {
      try {
        const posObj = JSON.parse(posData.result.content[0].text);
        const rawPositions = posObj.positions || [];
        positions = rawPositions.map((p: any, idx: number) => {
          const rawType = String(p.action || p.type || p.order_type || p.position_type || "BUY").toUpperCase();
          const isBuy = rawType.includes("BUY") || rawType === "0";
          return {
            ticket: p.position_id || p.ticket || p.position_ticket || p.id || (idx + 1),
            symbol: p.symbol || "",
            type: (isBuy ? "BUY" : "SELL") as "BUY" | "SELL",
            volume: p.volume || p.open_volume || p.lots || 0,
            openPrice: p.price_open || p.open_price || 0,
            currentPrice: p.price_last || p.price_current || p.current_price || 0,
            sl: p.stop_loss || p.sl || 0,
            tp: p.take_profit || p.tp || 0,
            profit: p.profit || 0,
            swap: p.swap || 0,
            commission: p.commission || 0,
            openTime: p.create_time || p.open_time || p.time || new Date().toISOString(),
            comment: p.comment || "",
          };
        });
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
          const historyObj = JSON.parse(historyData.result.content[0].text);
          const rawHistory = historyObj.positions || [];
          history = rawHistory
            .map((h: any, idx: number) => {
              const rawType = String(h.action || h.type || h.order_type || h.position_type || "BUY").toUpperCase();
              const isBuy = rawType.includes("BUY") || rawType === "0";
              const openTime: string = h.open_time || h.create_time || "";
              // CRITICAL: close_time must be present and different from open_time.
              // If close_time is missing/same as open_time, this is a still-open deal
              // (MT5 "entry IN" deal) — must NOT be treated as a closed trade.
              const rawCloseTime: string = h.close_time || "";
              const isGenuinelyClosed =
                rawCloseTime.length > 0 && rawCloseTime !== openTime;
              const closePrice: number = h.close_price || 0;

              return {
                ticket: h.position_id || h.ticket || h.position_ticket || h.id || (idx + 1),
                symbol: h.symbol || "",
                type: (isBuy ? "BUY" : "SELL") as "BUY" | "SELL",
                volume: h.close_volume || h.open_volume || h.volume || 0,
                openPrice: h.open_price || 0,
                closePrice,
                sl: h.stop_loss || h.sl || 0,
                tp: h.take_profit || h.tp || 0,
                profit: h.profit || 0,
                swap: h.swap || 0,
                commission: h.commission || 0,
                openTime,
                closeTime: rawCloseTime,
                comment: h.comment || "",
                // Internal flag: only records with a real closeTime are eligible to trigger
                // a "Trade Closed" notification.
                _genuinelyClosed: isGenuinelyClosed && closePrice > 0,
              };
            })
            // Filter out non-closed deals immediately at the parse stage
            .filter((h: any) => h._genuinelyClosed)
            .map(({ _genuinelyClosed, ...rest }: any) => rest); // strip internal flag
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
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || "Failed to communicate with MT5 MCP Server",
    };
  }
}
