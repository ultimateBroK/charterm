/**
 * Gate.io Spot WebSocket v4 Client.
 * Provides real-time push streaming for Crypto pairs (BTC, ETH, etc.)
 * with 0 REST calls, <100ms latency, and automatic exponential backoff reconnection.
 */

import type { M1Bar } from "./candle-aggregator";

export const GATE_WS_URL = "wss://api.gateio.ws/ws/v4/";

export type GateWsCandleResult = {
  t: string | number; // Unix timestamp in seconds
  v?: string | number; // Volume
  c: string | number; // Close
  h: string | number; // High
  l: string | number; // Low
  o: string | number; // Open
  n?: string; // name e.g. "1m_BTC_USDT"
  a?: string | number; // quote volume
};

export type GateWsCandleCallback = (bar: M1Bar) => void;

/**
 * Maps standard symbols to Gate spot currency pair:
 * e.g. BTCUSD -> BTC_USDT, ETHUSD -> ETH_USDT, BTC_USDT -> BTC_USDT
 */
export function toGateSpotPair(symbol: string): string {
  const clean = symbol.trim().toUpperCase().replace(/[^A-Z0-9_]/g, "");
  if (clean.includes("_")) return clean;
  if (clean.endsWith("USDT")) {
    const base = clean.slice(0, -4);
    return `${base}_USDT`;
  }
  if (clean.endsWith("USD")) {
    const base = clean.slice(0, -3);
    return `${base}_USDT`;
  }
  return `${clean}_USDT`;
}

/**
 * Maps Gate spot currency pair back to standard symbol:
 * e.g. BTC_USDT -> BTCUSD
 */
export function fromGateSpotPair(pair: string): string {
  const [base, quote] = pair.toUpperCase().split("_");
  if (quote === "USDT" || quote === "USD") {
    return `${base}USD`;
  }
  return `${base}${quote || ""}`;
}

/**
 * Determines whether a symbol is a crypto instrument suited for Gate Spot WS.
 */
export function isCryptoSymbol(symbol: string): boolean {
  const upper = symbol.trim().toUpperCase();
  return (
    upper.startsWith("BTC") ||
    upper.startsWith("ETH") ||
    upper.startsWith("SOL") ||
    upper.startsWith("BNB") ||
    upper.startsWith("XRP") ||
    upper.startsWith("DOGE") ||
    upper.includes("_USDT") ||
    upper.includes("USDT")
  );
}

export class GateSpotWsClient {
  private ws: WebSocket | null = null;
  private isConnected = false;
  private isConnecting = false;
  private shouldReconnect = true;
  private reconnectAttempts = 0;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private pingInterval: NodeJS.Timeout | null = null;
  private idleDisconnectTimer: NodeJS.Timeout | null = null;

  // Track subscriptions and listeners: gatePair -> Set of callbacks
  private listeners = new Map<string, Set<GateWsCandleCallback>>();

  constructor(private readonly url: string = GATE_WS_URL) {}

  public get connected(): boolean {
    return this.isConnected;
  }

  public get activeSubscriptions(): string[] {
    return Array.from(this.listeners.keys());
  }

  /**
   * Subscribe to 1m candlesticks for a symbol.
   */
  public subscribe(symbol: string, callback: GateWsCandleCallback): () => void {
    const pair = toGateSpotPair(symbol);

    let pairListeners = this.listeners.get(pair);
    const isFirstForPair = !pairListeners || pairListeners.size === 0;

    if (!pairListeners) {
      pairListeners = new Set();
      this.listeners.set(pair, pairListeners);
    }
    pairListeners.add(callback);

    this.connect();

    if (this.isConnected && isFirstForPair) {
      this.sendSubscription(pair, "subscribe");
    }

    return () => {
      this.unsubscribe(pair, callback);
    };
  }

  /**
   * Unsubscribe a specific callback.
   */
  public unsubscribe(pairOrSymbol: string, callback?: GateWsCandleCallback): void {
    const pair = toGateSpotPair(pairOrSymbol);
    const pairListeners = this.listeners.get(pair);

    if (!pairListeners) return;

    if (callback) {
      pairListeners.delete(callback);
    } else {
      pairListeners.clear();
    }

    if (pairListeners.size === 0) {
      this.listeners.delete(pair);
      if (this.isConnected) {
        this.sendSubscription(pair, "unsubscribe");
      }
    }

    // If no more listeners at all, disconnect after a brief delay
    if (this.listeners.size === 0) {
      this.scheduleIdleDisconnect();
    }
  }

  private scheduleIdleDisconnect(): void {
    clearTimeout(this.idleDisconnectTimer!);
    this.idleDisconnectTimer = setTimeout(() => {
      if (this.listeners.size === 0) {
        this.disconnect();
      }
    }, 15000);
  }

  public connect(): void {
    if (this.ws && (this.isConnected || this.isConnecting)) {
      return;
    }

    clearTimeout(this.idleDisconnectTimer!);
    this.idleDisconnectTimer = null;

    this.isConnecting = true;
    this.shouldReconnect = true;

    try {
      this.ws = new WebSocket(this.url);

      this.ws.onopen = () => {
        this.isConnected = true;
        this.isConnecting = false;
        this.reconnectAttempts = 0;
        this.startHeartbeat();

        // Resubscribe all active pairs
        for (const pair of this.listeners.keys()) {
          this.sendSubscription(pair, "subscribe");
        }
      };

      this.ws.onmessage = (event) => {
        this.handleMessage(event.data);
      };

      this.ws.onerror = (err) => {
        console.error("[Gate WS] WebSocket error", err);
      };

      this.ws.onclose = () => {
        this.cleanupConnection();
        if (this.shouldReconnect && this.listeners.size > 0) {
          this.scheduleReconnect();
        }
      };
    } catch (err) {
      this.cleanupConnection();
      if (this.shouldReconnect && this.listeners.size > 0) {
        this.scheduleReconnect();
      }
    }
  }

  public disconnect(): void {
    this.shouldReconnect = false;
    clearTimeout(this.reconnectTimer!);
    this.reconnectTimer = null;
    this.cleanupConnection();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {}
      this.ws = null;
    }
  }

  private cleanupConnection(): void {
    this.isConnected = false;
    this.isConnecting = false;
    clearInterval(this.pingInterval!);
    this.pingInterval = null;
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) return;
    this.reconnectAttempts++;
    const delay = Math.min(1000 * Math.pow(1.5, this.reconnectAttempts - 1), 30000);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.shouldReconnect && this.listeners.size > 0) {
        this.connect();
      }
    }, delay);
  }

  private startHeartbeat(): void {
    clearInterval(this.pingInterval!);
    this.pingInterval = setInterval(() => {
      if (this.ws && this.isConnected) {
        try {
          this.ws.send(
            JSON.stringify({
              time: Math.floor(Date.now() / 1000),
              channel: "spot.ping",
            })
          );
        } catch {}
      }
    }, 20000);
  }

  private sendSubscription(pair: string, event: "subscribe" | "unsubscribe"): void {
    if (!this.ws || !this.isConnected) return;
    try {
      this.ws.send(
        JSON.stringify({
          time: Math.floor(Date.now() / 1000),
          channel: "spot.candlesticks",
          event,
          payload: ["1m", pair],
        })
      );
    } catch (err) {
      console.error(`[Gate WS] Failed to ${event} ${pair}`, err);
    }
  }

  public handleMessage(data: any): void {
    try {
      const msg = typeof data === "string" ? JSON.parse(data) : JSON.parse(data.toString());
      if (msg.channel !== "spot.candlesticks" || (msg.event !== "update" && msg.event !== "all")) {
        return;
      }

      const rawResult = msg.result;
      if (!rawResult) return;

      const items: GateWsCandleResult[] = Array.isArray(rawResult) ? rawResult : [rawResult];

      for (const item of items) {
        if (!item || !item.c) continue;

        // name format: "1m_BTC_USDT" -> pair is "BTC_USDT"
        let pair = "";
        if (item.n) {
          const parts = item.n.split("_");
          if (parts.length >= 3) {
            pair = `${parts[1]}_${parts[2]}`;
          }
        }

        // If pair not in item.n, match from subscription channels
        if (!pair && this.listeners.size === 1) {
          pair = Array.from(this.listeners.keys())[0]!;
        }

        const listeners = this.listeners.get(pair);
        if (!listeners || listeners.size === 0) continue;

        const time = typeof item.t === "number" ? item.t : parseInt(String(item.t), 10);
        const open = Number(item.o);
        const high = Number(item.h);
        const low = Number(item.l);
        const close = Number(item.c);
        const volume = Number(item.v ?? 0);

        if (!Number.isFinite(close) || !Number.isFinite(time)) continue;

        const bar: M1Bar = {
          time,
          open: Number.isFinite(open) ? open : close,
          high: Number.isFinite(high) ? high : close,
          low: Number.isFinite(low) ? low : close,
          close,
          volume: Number.isFinite(volume) ? volume : 0,
          source: "gate-ws",
        };

        for (const cb of listeners) {
          try {
            cb(bar);
          } catch (e) {
            console.error("[Gate WS] Callback error", e);
          }
        }
      }
    } catch {}
  }
}

// Global singleton for server runtime
declare global {
  var __gate_spot_ws_client: GateSpotWsClient | undefined;
}

export function getGateSpotWsClient(): GateSpotWsClient {
  if (!globalThis.__gate_spot_ws_client) {
    globalThis.__gate_spot_ws_client = new GateSpotWsClient();
  }
  return globalThis.__gate_spot_ws_client;
}
