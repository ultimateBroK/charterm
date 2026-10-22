/**
 * Gate.io TradFi WebSocket v1.0.0 Client.
 * Provides high-frequency real-time push streaming for Forex, Metals (XAUUSD, XAGUSD),
 * and Indices with ~250ms push updates, 0 REST calls, and 0 rate-limit consumption.
 *
 * Official Gate TradFi WS Documentation:
 * https://www.gate.com/docs/developers/cfd/ws/en/
 * Channels:
 * - "tradfi.candlesticks": payload ["1m", symbol]
 * - "tradfi.ping": receives "tradfi.pong"
 */

import type { M1Bar } from "./candle-aggregator";
import { isCryptoSymbol } from "./gate-ws";

export const GATE_TRADFI_WS_PRIMARY_URL = "wss://fx-ws.gateio.ws/v4/ws/tradfi";
export const GATE_TRADFI_WS_FALLBACK_URL = "wss://api.gateio.ws/ws/v4/tradfi";

export type GateTradFiCandleResult = {
  t: string | number; // Unix timestamp in seconds
  n?: string; // Name e.g. "1m_XAUUSD"
  v?: string | number; // Volume
  c: string | number; // Close
  h: string | number; // High
  l: string | number; // Low
  o: string | number; // Open
  a?: string | number; // Quote volume
  w?: boolean; // Window close flag: true when candlestick bucket closes, false while in-flight
};

export type GateTradFiCandleCallback = (bar: M1Bar, isWindowClose?: boolean) => void;

/**
 * Normalizes symbols to Gate TradFi format:
 * e.g. "XAU/USD" -> "XAUUSD", "EURUSD.pro" -> "EURUSD", "EURUSDm" -> "EURUSD"
 */
export function toGateTradFiSymbol(symbol: string): string {
  const clean = symbol
    .trim()
    .toUpperCase()
    .replace(/[\/\-_#\.]/g, "");

  // Strip typical broker suffixes if present at end
  const suffixMatch = clean.match(/^([A-Z0-9]{3,8})(PRO|RAW|STD|VIP|ECN|M|X)$/);
  if (suffixMatch && suffixMatch[1] && suffixMatch[1].length >= 6) {
    return suffixMatch[1];
  }
  return clean;
}

/**
 * Extracts normalized symbol from Gate TradFi pair or candle name:
 * e.g. "1m_XAUUSD" -> "XAUUSD", "XAUUSD" -> "XAUUSD"
 */
export function fromGateTradFiSymbol(pairOrName: string): string {
  if (pairOrName.includes("_")) {
    const parts = pairOrName.split("_");
    if (parts.length >= 2) {
      return toGateTradFiSymbol(parts[1]!);
    }
  }
  return toGateTradFiSymbol(pairOrName);
}

/**
 * Checks whether a symbol is suitable for Gate TradFi WS (Forex, Metals, Indices).
 * Returns true if not a spot crypto pair.
 */
export function isTradFiSymbol(symbol: string): boolean {
  return !isCryptoSymbol(symbol);
}

export class GateTradFiWsClient {
  private ws: WebSocket | null = null;
  private isConnected = false;
  private isConnecting = false;
  private shouldReconnect = true;
  private reconnectAttempts = 0;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private pingInterval: NodeJS.Timeout | null = null;
  private idleDisconnectTimer: NodeJS.Timeout | null = null;

  private currentUrl: string;

  // Track subscriptions and listeners: symbol -> Set of callbacks
  private listeners = new Map<string, Set<GateTradFiCandleCallback>>();
  private symbolIntervals = new Map<string, string>();

  constructor(
    private readonly primaryUrl: string = GATE_TRADFI_WS_PRIMARY_URL,
    private readonly fallbackUrl: string = GATE_TRADFI_WS_FALLBACK_URL
  ) {
    this.currentUrl = primaryUrl;
  }

  public get connected(): boolean {
    return this.isConnected;
  }

  public get activeSubscriptions(): string[] {
    return Array.from(this.listeners.keys());
  }

  /**
   * Subscribe to real-time candlesticks for a TradFi symbol.
   * @param symbol Forex/Metal/Index symbol e.g. "XAUUSD", "EURUSD"
   * @param callback Callback invoked on each ~250ms update or window close
   * @param interval Candle interval e.g. "1m", "5m", "15m", "1h", "1d" (defaults to "1m")
   */
  public subscribe(
    symbol: string,
    callback: GateTradFiCandleCallback,
    interval = "1m"
  ): () => void {
    const pair = toGateTradFiSymbol(symbol);
    this.symbolIntervals.set(pair, interval);

    let pairListeners = this.listeners.get(pair);
    const isFirstForPair = !pairListeners || pairListeners.size === 0;

    if (!pairListeners) {
      pairListeners = new Set();
      this.listeners.set(pair, pairListeners);
    }
    pairListeners.add(callback);

    this.connect();

    if (this.isConnected && isFirstForPair) {
      this.sendSubscription(pair, interval, "subscribe");
    }

    return () => {
      this.unsubscribe(pair, callback);
    };
  }

  /**
   * Unsubscribe a specific callback or all callbacks for a symbol.
   */
  public unsubscribe(pairOrSymbol: string, callback?: GateTradFiCandleCallback): void {
    const pair = toGateTradFiSymbol(pairOrSymbol);
    const pairListeners = this.listeners.get(pair);

    if (!pairListeners) return;

    if (callback) {
      pairListeners.delete(callback);
    } else {
      pairListeners.clear();
    }

    if (pairListeners.size === 0) {
      this.listeners.delete(pair);
      const interval = this.symbolIntervals.get(pair) || "1m";
      this.symbolIntervals.delete(pair);

      if (this.isConnected) {
        this.sendSubscription(pair, interval, "unsubscribe");
      }
    }

    // If no more listeners at all, schedule disconnect after grace period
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
      this.ws = new WebSocket(this.currentUrl);

      this.ws.onopen = () => {
        this.isConnected = true;
        this.isConnecting = false;
        this.reconnectAttempts = 0;
        // Reset back to primary URL once established
        this.currentUrl = this.primaryUrl;
        this.startHeartbeat();

        // Resubscribe all active pairs
        for (const [pair, listeners] of this.listeners.entries()) {
          if (listeners.size > 0) {
            const interval = this.symbolIntervals.get(pair) || "1m";
            this.sendSubscription(pair, interval, "subscribe");
          }
        }
      };

      this.ws.onmessage = (event) => {
        this.handleMessage(event.data);
      };

      this.ws.onerror = (err) => {
        console.error("[Gate TradFi WS] WebSocket error:", err);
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
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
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

    // Failover between primary and fallback URL after 3 consecutive attempts
    if (this.reconnectAttempts >= 3) {
      this.currentUrl =
        this.currentUrl === this.primaryUrl ? this.fallbackUrl : this.primaryUrl;
    }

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
              channel: "tradfi.ping",
            })
          );
        } catch {}
      }
    }, 20000);
  }

  private sendSubscription(
    pair: string,
    interval: string,
    event: "subscribe" | "unsubscribe"
  ): void {
    if (!this.ws || !this.isConnected) return;
    try {
      this.ws.send(
        JSON.stringify({
          time: Math.floor(Date.now() / 1000),
          channel: "tradfi.candlesticks",
          event,
          payload: [interval, pair],
        })
      );
    } catch (err) {
      console.error(`[Gate TradFi WS] Failed to ${event} ${pair}`, err);
    }
  }

  /**
   * Processes incoming Gate TradFi WebSocket messages.
   * Exposed publicly for unit testing and deterministic simulation.
   */
  public handleMessage(data: any): void {
    try {
      const msg = typeof data === "string" ? JSON.parse(data) : JSON.parse(data.toString());

      // Heartbeat pong response
      if (msg.channel === "tradfi.pong") {
        return;
      }

      if (
        msg.channel !== "tradfi.candlesticks" ||
        (msg.event !== "update" && msg.event !== "all")
      ) {
        return;
      }

      const rawResult = msg.result;
      if (!rawResult) return;

      const items: GateTradFiCandleResult[] = Array.isArray(rawResult)
        ? rawResult
        : [rawResult];

      for (const item of items) {
        if (!item || !item.c) continue;

        let pair = "";
        if (item.n) {
          pair = fromGateTradFiSymbol(item.n);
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
        const isClosed = Boolean(item.w);

        if (!Number.isFinite(close) || !Number.isFinite(time)) continue;

        const bar: M1Bar = {
          time,
          open: Number.isFinite(open) ? open : close,
          high: Number.isFinite(high) ? high : close,
          low: Number.isFinite(low) ? low : close,
          close,
          volume: Number.isFinite(volume) ? volume : 0,
          source: "gate-tradfi-ws",
          isClosed,
        };

        for (const cb of listeners) {
          try {
            cb(bar, isClosed);
          } catch (e) {
            console.error("[Gate TradFi WS] Callback error", e);
          }
        }
      }
    } catch {}
  }
}

// Global singleton for server runtime
declare global {
  var __gate_tradfi_ws_client: GateTradFiWsClient | undefined;
}

export function getGateTradFiWsClient(): GateTradFiWsClient {
  if (!globalThis.__gate_tradfi_ws_client) {
    globalThis.__gate_tradfi_ws_client = new GateTradFiWsClient();
  }
  return globalThis.__gate_tradfi_ws_client;
}
