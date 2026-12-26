/**
 * Gate.io TradFi WebSocket v4 Client.
 * Provides real-time push streaming for Forex, Metals, and Indices
 * (XAUUSD, EURUSD, GBPUSD, USDJPY, US30, etc.)
 */

import type { M1Bar } from "./candle-aggregator";
import { sanitizeOhlcValues } from "./candle";
import { BaseReconnectingWebSocket, type BaseWsOptions } from "@/lib/streaming/base-reconnecting-ws";

export const GATE_TRADFI_WS_PRIMARY_URL = "wss://fx-ws.gateio.ws/v4/ws/tradfi";
export const GATE_TRADFI_WS_FALLBACK_URL = "wss://fx-ws.gateio.ws/v4/ws/tradfi";

export type GateTradFiCandleResult = {
  t: string | number; // Unix timestamp in seconds
  v?: string | number; // Volume
  c: string | number; // Close
  h: string | number; // High
  l: string | number; // Low
  o: string | number; // Open
  n?: string; // name e.g. "1m_XAUUSD"
  a?: string | number; // quote volume
  w?: boolean; // window closed flag (true if bar is finalized)
};

export type GateTradFiCandleCallback = (bar: M1Bar, isClosed?: boolean) => void;

import {
  toGateTradFiSymbol,
  fromGateTradFiSymbol,
  isTradFiSymbol,
} from "./instruments";

export {
  toGateTradFiSymbol,
  fromGateTradFiSymbol,
  isTradFiSymbol,
};

export class GateTradFiWsClient extends BaseReconnectingWebSocket<GateTradFiCandleCallback> {
  private symbolIntervals = new Map<string, string>();

  constructor(
    primaryUrl: string = GATE_TRADFI_WS_PRIMARY_URL,
    fallbackUrl: string = GATE_TRADFI_WS_FALLBACK_URL,
    options?: BaseWsOptions,
  ) {
    super(primaryUrl, fallbackUrl, {
      pingIntervalMs: 12_000,
      idleDisconnectDelayMs: 15_000,
      logTag: "[Gate TradFi WS]",
      ...options,
    });
  }

  /**
   * Subscribe to real-time candlesticks for a TradFi symbol.
   */
  public subscribe(
    symbol: string,
    callback: GateTradFiCandleCallback,
    interval = "1m",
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

    if (this.listeners.size === 0) {
      this.scheduleIdleDisconnect();
    }
  }

  protected onConnected(): void {
    // Reset back to primary URL once established
    this.currentUrl = this.primaryUrl;

    // Resubscribe all active pairs
    for (const [pair, listeners] of this.listeners.entries()) {
      if (listeners.size > 0) {
        const interval = this.symbolIntervals.get(pair) || "1m";
        this.sendSubscription(pair, interval, "subscribe");
      }
    }
  }

  protected createPingMessage(): string {
    return JSON.stringify({
      time: Math.floor(Date.now() / 1000),
      channel: "tradfi.ping",
    });
  }

  private sendSubscription(
    pair: string,
    interval: string,
    event: "subscribe" | "unsubscribe",
  ): void {
    if (!this.ws || !this.isConnected) return;
    try {
      this.ws.send(
        JSON.stringify({
          time: Math.floor(Date.now() / 1000),
          channel: "tradfi.candlesticks",
          event,
          payload: [interval, pair],
        }),
      );
    } catch (err) {
      console.error(`[Gate TradFi WS] Failed to ${event} ${pair}`, err);
    }
  }

  protected parseAndDispatch(data: string | { toString(): string }): void {
    try {
      const msg = typeof data === "string" ? JSON.parse(data) : JSON.parse(data.toString());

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

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (!item || !item.c) continue;

        let pair = item.n ? fromGateTradFiSymbol(item.n) : "";

        if (!pair && this.listeners.size === 1) {
          pair = this.listeners.keys().next().value!;
        }

        const listeners = this.listeners.get(pair);
        if (!listeners || listeners.size === 0) continue;

        const time = typeof item.t === "number" ? item.t : Number(item.t);
        const close = typeof item.c === "number" ? item.c : Number(item.c);
        if (!Number.isFinite(close) || close <= 0 || !Number.isFinite(time) || time <= 0) continue;

        const rawOpen = typeof item.o === "number" ? item.o : Number(item.o);
        const rawHigh = typeof item.h === "number" ? item.h : Number(item.h);
        const rawLow = typeof item.l === "number" ? item.l : Number(item.l);
        const volume = typeof item.v === "number" ? item.v : Number(item.v ?? 0);
        const isClosed = Boolean(item.w);

        const open = Number.isFinite(rawOpen) && rawOpen > 0 ? rawOpen : close;
        const high = Number.isFinite(rawHigh) && rawHigh > 0 ? rawHigh : close;
        const low = Number.isFinite(rawLow) && rawLow > 0 ? rawLow : close;
        const clean = sanitizeOhlcValues(open, high, low, close);
        if (!clean) continue;

        const bar: M1Bar = {
          time,
          open: clean.open,
          high: clean.high,
          low: clean.low,
          close: clean.close,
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

declare global {
  var __gate_tradfi_ws_client: GateTradFiWsClient | undefined;
}

export function getGateTradFiWsClient(): GateTradFiWsClient {
  if (!globalThis.__gate_tradfi_ws_client) {
    globalThis.__gate_tradfi_ws_client = new GateTradFiWsClient();
  }
  return globalThis.__gate_tradfi_ws_client;
}
