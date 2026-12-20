/**
 * MarketFeedHub - Central Server-Side Singleton Engine for Real-Time Market Data.
 * Routes market data across:
 * 1. MT5 Local MCP (Primary for FX / Metals / Indices, ~50ms latency, 0 external calls, 0 rate limit)
 * 2. Gate Spot WebSocket v4 (For Crypto like BTC, ETH, push 0 req/s)
 * 3. Gate TradFi Paced Single-Flight Poller (Fallback, <= 2 req/s token bucket)
 *
 * Implements reference-counted symbol subscriptions, in-memory live candle aggregation,
 * automatic failover and failback, and fan-out Pub/Sub event bus.
 */

import { EventEmitter } from "node:events";
import {
  LiveCandleAggregator,
  getBucketTimes,
  normalizeTimeframe,
  type LiveCandle,
  type M1Bar,
  type LiveTick,
  type CandleSource,
} from "./candle-aggregator";
import { isCryptoSymbol, getGateSpotWsClient } from "./gate-ws";
import { getGateTradFiWsClient } from "./gate-tradfi-ws";
import {
  clearActiveCandleCache,
  fetchMt5LiveCandle,
  isMt5StreamAvailable,
  getMt5ConsecutiveFailures,
  resetMt5ConsecutiveFailures,
} from "@/lib/mt5/market-stream";
import { isMt5Connected } from "@/lib/mt5/runtime-config";
import { fetchGateTicker } from "./gate";
import { isSymbolHardClosed, isSymbolMarketClosed } from "./market-schedule";
import { fetchProprLiveMark, isProprSupportedSymbol } from "@/lib/propr/market-data";
import { resolveHyperliquidCoinForChartermSymbol } from "@/lib/propr/symbol-map";
import { getProprWsHub } from "@/lib/propr/ws-hub";
import { ensureSourceCatalogLoaded } from "./source-catalog";
import { getDynamicInstrumentMeta, FOREX_PAIRS } from "./instruments";

export type CandleSubscriber = (candle: LiveCandle) => void;

export type PreferredDataSource = "mt5" | "gate" | "propr" | "auto";

/**
 * Rejects abrupt single-tick / short-interval price spikes (e.g., cross-symbol or corrupt feed ticks)
 * while permitting wider gaps after >15 minutes of inactivity (session breaks / weekends).
 */
export function isPlausibleLivePriceMove(
  prevClose: number,
  nextPrice: number,
  symbol: string,
  deltaSec: number,
): boolean {
  if (!Number.isFinite(prevClose) || !Number.isFinite(nextPrice) || prevClose <= 0 || nextPrice <= 0) {
    return false;
  }
  if (deltaSec > 15 * 60) {
    return true;
  }
  const maxPct = isCryptoSymbol(symbol) ? 0.15 : 0.025;
  return Math.abs(nextPrice - prevClose) / prevClose <= maxPct;
}

/**
 * Validates an incoming M1 bar against single-bar range bounds and continuity vs the active candle.
 */
export function isPlausibleIncomingM1Bar(
  bar: M1Bar,
  symbol: string,
  prevCandle?: LiveCandle | null,
): boolean {
  if (
    !Number.isFinite(bar.open) ||
    !Number.isFinite(bar.high) ||
    !Number.isFinite(bar.low) ||
    !Number.isFinite(bar.close)
  ) {
    return false;
  }
  if (bar.open <= 0 || bar.high <= 0 || bar.low <= 0 || bar.close <= 0 || bar.high < bar.low) {
    return false;
  }
  const maxRangePct = isCryptoSymbol(symbol) ? 0.2 : 0.035;
  if ((bar.high - bar.low) / bar.open > maxRangePct) {
    return false;
  }
  if (prevCandle && prevCandle.close > 0) {
    const barTimeMs = bar.time > 1e11 ? bar.time : bar.time * 1000;
    const deltaSec = Math.max(0, Math.floor(barTimeMs / 1000) - prevCandle.time);
    for (const px of [bar.open, bar.high, bar.low, bar.close]) {
      if (!isPlausibleLivePriceMove(prevCandle.close, px, symbol, deltaSec)) {
        return false;
      }
    }
  }
  return true;
}

type ActiveSourceType = "mt5" | "gate" | "gate-ws" | "gate-tradfi-ws" | "propr-ws";
type ActiveSourceState = {
  symbol: string;
  type: ActiveSourceType;
  cleanup: () => void;
  lastSuccessTimestamp: number;
  isExplicitGate?: boolean;
};

/**
 * Paced Token Bucket Rate Limiter to guarantee <= 2 req/s outbound for Gate REST.
 */
export class TokenBucketLimiter {
  private tokens: number;
  private lastRefill: number;

  constructor(
    private readonly capacity: number = 2,
    private readonly refillPerSecond: number = 2
  ) {
    this.tokens = capacity;
    this.lastRefill = Date.now();
  }

  public async acquire(): Promise<void> {
    while (true) {
      const now = Date.now();
      const elapsedSec = (now - this.lastRefill) / 1000;
      this.tokens = Math.min(this.capacity, this.tokens + elapsedSec * this.refillPerSecond);
      this.lastRefill = now;

      if (this.tokens >= 1) {
        this.tokens -= 1;
        return;
      }

      // Wait until next token is available
      const waitMs = Math.ceil(((1 - this.tokens) / this.refillPerSecond) * 1000);
      const { promise, resolve } = Promise.withResolvers<void>();
      setTimeout(resolve, Math.max(waitMs, 50));
      await promise;
    }
  }
}

export class MarketFeedHub {
  private aggregator = new LiveCandleAggregator();
  private bus = new EventEmitter();

  // symbol -> Set of subscribers
  private subscribers = new Map<string, Set<CandleSubscriber>>();
  // symbol -> Map of canonical timeframes to subscriber count
  private activeTimeframes = new Map<string, Map<string, number>>();
  // symbol -> active running worker
  private activeSources = new Map<string, ActiveSourceState>();
  // symbol -> idle disconnect timer
  private idleTimers = new Map<string, NodeJS.Timeout>();

  private tokenBucket = new TokenBucketLimiter(2, 2);
  private healthCheckInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.bus.setMaxListeners(1000);
    this.startHealthCheckLoop();
  }

  public getAggregator(): LiveCandleAggregator {
    return this.aggregator;
  }

  public getActiveSource(symbol: string): ActiveSourceType | null {
    const clean = symbol.trim().toUpperCase();
    return this.activeSources.get(clean)?.type ?? null;
  }

  public getSubscriberCount(symbol: string): number {
    const clean = symbol.trim().toUpperCase();
    return this.subscribers.get(clean)?.size ?? 0;
  }

  /**
   * Subscribes a client to live aggregated candles for a symbol and timeframe.
   * Reference-counted: activates sources on first listener and stops them after grace period.
   */
  public subscribe(
    symbol: string,
    timeframe: string,
    subscriber: CandleSubscriber,
    preferredSource?: PreferredDataSource
  ): () => void {
    const cleanSymbol = symbol.trim().toUpperCase();
    const canonTf = normalizeTimeframe(timeframe);
    // Cancel idle timer if symbol was pending shutdown
    const idleTimer = this.idleTimers.get(cleanSymbol);
    if (idleTimer) {
      clearTimeout(idleTimer);
      this.idleTimers.delete(cleanSymbol);
    }

    // Register subscriber
    let subs = this.subscribers.get(cleanSymbol);
    const isFirstSub = !subs || subs.size === 0;
    if (!subs) {
      subs = new Set();
      this.subscribers.set(cleanSymbol, subs);
    }
    subs.add(subscriber);

    // Register active timeframe subscriber count
    let tfs = this.activeTimeframes.get(cleanSymbol);
    if (!tfs) {
      tfs = new Map();
      this.activeTimeframes.set(cleanSymbol, tfs);
    }
    const hadTf = (tfs.get(canonTf) || 0) > 0;
    tfs.set(canonTf, (tfs.get(canonTf) || 0) + 1);

    // Event listener on eventBus
    const channelName = `candle:${cleanSymbol}:${canonTf}`;
    this.bus.on(channelName, subscriber);

    // If initial subscriber, activate source stream
    if (isFirstSub || !this.activeSources.has(cleanSymbol)) {
      this.activateSource(cleanSymbol, preferredSource);
    } else if (
      preferredSource === "propr" &&
      isProprSupportedSymbol(cleanSymbol) &&
      this.getActiveSource(cleanSymbol) !== "propr-ws"
    ) {
      this.activateSource(cleanSymbol, preferredSource);
    } else if (
      preferredSource === "gate" &&
      (this.getActiveSource(cleanSymbol) === "mt5" || this.getActiveSource(cleanSymbol) === "propr-ws")
    ) {
      // Switch active source if subscriber explicitly prefers Gate
      this.activateSource(cleanSymbol, preferredSource);
    } else if (preferredSource === "mt5" && this.getActiveSource(cleanSymbol) !== "mt5") {
      // Switch active source if subscriber explicitly prefers MT5
      this.activateSource(cleanSymbol, preferredSource);
    } else if (!hadTf && canonTf !== "m1" && this.getActiveSource(cleanSymbol) === "mt5") {
      void this.seedMt5Timeframe(cleanSymbol, canonTf);
    }

    // Immediately send cached candle only if it belongs to the current active bucket
    const cached = this.aggregator.getCandle(cleanSymbol, canonTf);
    const { bucketSec: currentBucketSec } = getBucketTimes(Date.now(), canonTf, cleanSymbol);
    if (cached && cached.time === currentBucketSec) {
      try {
        subscriber(cached);
      } catch {}
    }

    // Return unsubscribe callback
    return () => {
      this.unsubscribe(cleanSymbol, canonTf, subscriber);
    };
  }

  public unsubscribe(symbol: string, timeframe: string, subscriber: CandleSubscriber): void {
    const cleanSymbol = symbol.trim().toUpperCase();
    const canonTf = normalizeTimeframe(timeframe);

    const channelName = `candle:${cleanSymbol}:${canonTf}`;
    this.bus.off(channelName, subscriber);

    const subs = this.subscribers.get(cleanSymbol);
    if (subs) {
      subs.delete(subscriber);
      if (subs.size === 0) {
        this.subscribers.delete(cleanSymbol);
        this.scheduleIdleShutdown(cleanSymbol);
      }
    }

    // Decrement timeframe subscriber count; remove timeframe & clear stale candle when 0 listeners remain
    const tfs = this.activeTimeframes.get(cleanSymbol);
    if (tfs) {
      const count = tfs.get(canonTf) || 0;
      if (count <= 1) {
        tfs.delete(canonTf);
        this.aggregator.clearTimeframe(cleanSymbol, canonTf);
        if (tfs.size === 0) {
          this.activeTimeframes.delete(cleanSymbol);
        }
      } else {
        tfs.set(canonTf, count - 1);
      }
    }
  }

  private scheduleIdleShutdown(symbol: string): void {
    const existing = this.idleTimers.get(symbol);
    if (existing) clearTimeout(existing);

    const timer = setTimeout(() => {
      this.idleTimers.delete(symbol);
      const subs = this.subscribers.get(symbol);
      if (!subs || subs.size === 0) {
        this.stopSource(symbol);
        this.activeTimeframes.delete(symbol);
        this.aggregator.clear(symbol);
      }
    }, 15000); // 15s grace period

    this.idleTimers.set(symbol, timer);
  }

  private async activateSource(
    symbol: string,
    preferredSource?: PreferredDataSource
  ): Promise<void> {
    // If already active with requested explicit source, do not re-activate
    const currentSource = this.activeSources.get(symbol);
    if (currentSource) {
      if (!preferredSource || preferredSource === "auto") return;
      if (preferredSource === "propr" && currentSource.type === "propr-ws") return;
      if (preferredSource === "gate" && (currentSource.type === "gate-tradfi-ws" || currentSource.type === "gate-ws")) return;
      if (preferredSource === "mt5" && currentSource.type === "mt5") return;
    }

    // Route decision:
    const isTest =
      process.env.NODE_ENV === "test" ||
      Boolean(process.env.VITEST) ||
      Boolean(process.env.NODE_TEST_CONTEXT);

    // 0. Explicit Propr preference (Hyperliquid WS ~4Hz) for any Propr-supported symbol
    if (preferredSource === "propr") {
      if (!isProprSupportedSymbol(symbol) && !isTest) {
        await ensureSourceCatalogLoaded("propr");
      }
      if (isProprSupportedSymbol(symbol)) {
        this.startProprWsSource(symbol);
        return;
      }
    }

    if (!isTest && !(symbol in FOREX_PAIRS) && !getDynamicInstrumentMeta(symbol)) {
      await ensureSourceCatalogLoaded("gate");
    }

    // 1. Crypto -> Gate Spot WS
    if (isCryptoSymbol(symbol)) {
      this.startGateWsSource(symbol);
      return;
    }

    // 2. Explicit Gate preference -> Gate TradFi WS
    if (preferredSource === "gate") {
      this.startGateTradFiWsSource(symbol, true);
      return;
    }

    // 3. MT5 Primary (if connected or responsive)
    const mt5Available = isMt5Connected() || (await isMt5StreamAvailable());
    if (mt5Available) {
      this.startMt5Source(symbol);
      return;
    }

    // 4. Primary Fallback -> Gate TradFi WS
    this.startGateTradFiWsSource(symbol);
  }

  private stopSource(symbol: string, nextSourceType?: ActiveSourceType): void {
    const active = this.activeSources.get(symbol);
    if (active) {
      active.cleanup();
      this.activeSources.delete(symbol);
      if (active.type === "mt5" || nextSourceType === "mt5") {
        clearActiveCandleCache(symbol);
      }
      // Clear forming candle state when switching broker feeds (MT5 <-> Gate <-> Propr) so quotes never mix
      if (nextSourceType) {
        const familyOf = (t: ActiveSourceType) =>
          t === "mt5" ? "mt5" : t === "propr-ws" ? "propr" : "gate";
        if (familyOf(active.type) !== familyOf(nextSourceType)) {
          this.aggregator.clear(symbol);
        }
      }
    }
  }

  private async seedMt5Timeframe(symbol: string, canonTf: string): Promise<void> {
    if (canonTf === "m1") return;
    if (isSymbolMarketClosed(symbol).status === "holiday_closed") {
      const m1 = this.aggregator.getCandle(symbol, "m1");
      if (!m1 || Date.now() - m1.timestamp > 90_000) return;
    }
    try {
      const res = await fetchMt5LiveCandle(symbol, canonTf);
      if (!res?.candle) return;
      if (this.getActiveSource(symbol) !== "mt5") return;
      if (!this.activeTimeframes.get(symbol)?.has(canonTf)) return;

      const existing = this.aggregator.getCandle(symbol, canonTf);
      let seeded: LiveCandle;
      if (existing && existing.time === res.candle.time) {
        seeded = {
          ...existing,
          open: res.candle.open,
          high: Math.max(existing.high, res.candle.high),
          low: Math.min(existing.low, res.candle.low),
          close: existing.close,
          volume: Math.max(existing.volume, res.candle.volume ?? 0),
        };
        this.aggregator.setCandle(seeded);
      } else if (!existing || existing.time < res.candle.time) {
        seeded = this.aggregator.seedFromHistory(symbol, canonTf, res.candle);
      } else {
        return;
      }

      this.dispatchCandleUpdates(symbol, canonTf, { current: seeded });
    } catch {
      /* non-fatal: M1 aggregation continues */
    }
  }

  /**
   * MT5 Primary Poller: Adaptive 50ms-120ms micro-tick loop, 0 external calls, 0 rate limit.
   */
  private startMt5Source(symbol: string): void {
    this.stopSource(symbol, "mt5");

    let isRunning = true;
    let timer: NodeJS.Timeout | null = null;
    let lastPrice: number | null = null;
    let quietTicksCount = 0;
    let seededOnStart = false;

    const POLL_ACTIVE_MS = 50;  // 50ms when market has active ticks (preserves <=65ms micro-poll SLA)
    const POLL_QUIET_MS = 750;  // 750ms when price is quiet to save CPU (~85% fewer idle polls)

    const pollLoop = async () => {
      if (!isRunning) return;

      const mStatus = isSymbolMarketClosed(symbol);
      if (mStatus.isClosed && mStatus.status !== "holiday_closed") {
        if (isRunning) {
          timer = setTimeout(pollLoop, 5000);
        }
        return;
      }

      let currentInterval = POLL_ACTIVE_MS;

      try {
        const res = await fetchMt5LiveCandle(symbol, "M1");
        if (res && res.candle) {
          if (lastPrice !== null && res.price === lastPrice) {
            quietTicksCount++;
            if (quietTicksCount > 2) {
              currentInterval = POLL_QUIET_MS;
            }
          } else {
            quietTicksCount = 0;
            currentInterval = POLL_ACTIVE_MS;
            lastPrice = res.price;
          }

          this.handleIncomingM1Bar(symbol, res.candle);
          if (!seededOnStart) {
            seededOnStart = true;
            const tfs = this.activeTimeframes.get(symbol);
            if (tfs) {
              for (const tf of tfs.keys()) {
                if (tf !== "m1") {
                  void this.seedMt5Timeframe(symbol, tf);
                }
              }
            }
          }
          const currentSource = this.activeSources.get(symbol);
          if (currentSource) {
            currentSource.lastSuccessTimestamp = Date.now();
          }
        } else if (mStatus.status === "holiday_closed") {
          currentInterval = 5000;
        } else {
          // Failover to Gate TradFi WS after 3 consecutive failures (~1s at micro-poll speed)
          if (getMt5ConsecutiveFailures() >= 3) {
            console.warn(`[MarketFeedHub] MT5 failed >= 3 times (~1s) for ${symbol}, failing over to Gate TradFi WS`);
            this.startGateTradFiWsSource(symbol);
            return;
          }
        }
      } catch (err) {
        if (getMt5ConsecutiveFailures() >= 3) {
          console.warn(`[MarketFeedHub] MT5 error for ${symbol}, failing over to Gate TradFi WS`, err);
          this.startGateTradFiWsSource(symbol);
          return;
        }
      }

      if (isRunning) {
        timer = setTimeout(pollLoop, currentInterval);
      }
    };

    pollLoop();

    this.activeSources.set(symbol, {
      symbol,
      type: "mt5",
      cleanup: () => {
        isRunning = false;
        clearTimeout(timer!);
        timer = null;
      },
      lastSuccessTimestamp: Date.now(),
    });
  }

  /**
   * Gate Spot WebSocket Source for Crypto.
   */
  private startGateWsSource(symbol: string): void {
    this.stopSource(symbol);

    const wsClient = getGateSpotWsClient();
    const unsub = wsClient.subscribe(symbol, (bar: M1Bar) => {
      this.handleIncomingM1Bar(symbol, bar);
      const current = this.activeSources.get(symbol);
      if (current) current.lastSuccessTimestamp = Date.now();
    });

    this.activeSources.set(symbol, {
      symbol,
      type: "gate-ws",
      cleanup: unsub,
      lastSuccessTimestamp: Date.now(),
    });
  }

  /**
   * Propr.xyz Live WebSocket Source (~4Hz `mark.updated` from Hyperliquid via ProprWsHub).
   * Falls back to Hyperliquid public `allMids` poller if Propr WS credentials are unavailable.
   */
  private startProprWsSource(symbol: string): void {
    this.stopSource(symbol, "propr-ws");

    const coin = resolveHyperliquidCoinForChartermSymbol(symbol);
    if (!coin) {
      this.startGateTradFiWsSource(symbol);
      return;
    }

    let isRunning = true;
    let lastWsTickAt = 0;
    let fallbackTimer: NodeJS.Timeout | null = null;
    const hub = getProprWsHub();

    const emitMark = (price: number, ts: number) => {
      if (!isRunning || !Number.isFinite(price) || price <= 0) return;
      this.handleIncomingTick(symbol, {
        symbol,
        price,
        timestamp: ts,
        volume: 0, // Mark updates carry no traded quantity.
        source: "propr-ws",
      });
      const current = this.activeSources.get(symbol);
      if (current) current.lastSuccessTimestamp = Date.now();
    };

    const unsub = hub.subscribe((event) => {
      if (!isRunning || event.type !== "mark.updated" || !event.data) return;
      const hl = (event.data as { marks?: { hyperliquid?: Record<string, string | number> } })
        .marks?.hyperliquid;
      if (!hl || hl[coin] === undefined) return;
      const px = Number(hl[coin]);
      if (Number.isFinite(px) && px > 0) {
        lastWsTickAt = Date.now();
        emitMark(px, typeof event.timestamp === "number" ? event.timestamp : Date.now());
      }
    });

    // If Propr WS has not delivered a mark within 4s (e.g., key not set or reconnecting), poll Hyperliquid allMids every 2s
    const pollFallback = async () => {
      if (!isRunning) return;
      if (Date.now() - lastWsTickAt > 4_000) {
        const px = await fetchProprLiveMark(symbol).catch(() => null);
        if (px && px > 0 && Date.now() - lastWsTickAt > 4_000) {
          emitMark(px, Date.now());
        }
      }
      if (isRunning) {
        fallbackTimer = setTimeout(pollFallback, 2_000);
        fallbackTimer.unref?.();
      }
    };
    fallbackTimer = setTimeout(pollFallback, 2_000);
    fallbackTimer.unref?.();

    this.activeSources.set(symbol, {
      symbol,
      type: "propr-ws",
      cleanup: () => {
        isRunning = false;
        if (fallbackTimer) {
          clearTimeout(fallbackTimer);
          fallbackTimer = null;
        }
        unsub();
      },
      lastSuccessTimestamp: Date.now(),
    });
  }
  /**
   * Gate TradFi WebSocket Source for FX, Metals, and Indices (~250ms push updates).
   */
  private startGateTradFiWsSource(symbol: string, isExplicit = false): void {
    this.stopSource(symbol, "gate-tradfi-ws");

    const wsClient = getGateTradFiWsClient();
    let watchdogTimer: NodeJS.Timeout | null = null;

    const unsub = wsClient.subscribe(symbol, (bar: M1Bar) => {
      this.handleIncomingM1Bar(symbol, bar);
      const current = this.activeSources.get(symbol);
      if (current) current.lastSuccessTimestamp = Date.now();
    });

    // Periodic watchdog: if TradFi WS is silent for > 10s, fall back to Tier 3 Gate REST Poller
    watchdogTimer = setInterval(() => {
      if (isSymbolMarketClosed(symbol).isClosed) {
        return;
      }
      const current = this.activeSources.get(symbol);
      if (
        current &&
        current.type === "gate-tradfi-ws" &&
        (!wsClient.connected || Date.now() - current.lastSuccessTimestamp > 10000)
      ) {
        this.startGateFallbackSource(symbol, isExplicit);
      }
    }, 5000);

    this.activeSources.set(symbol, {
      symbol,
      type: "gate-tradfi-ws",
      cleanup: () => {
        if (watchdogTimer) {
          clearInterval(watchdogTimer);
          watchdogTimer = null;
        }
        unsub();
      },
      lastSuccessTimestamp: Date.now(),
      isExplicitGate: isExplicit,
    });
  }


  /**
   * Gate TradFi Paced Single-Flight Poller (Fallback when MT5 is offline).
   * Paced by Token Bucket to ensure <= 2 req/s total across the server.
   */
  private startGateFallbackSource(symbol: string, isExplicit = false): void {
    this.stopSource(symbol, "gate");

    let isRunning = true;
    let timer: NodeJS.Timeout | null = null;

    const poller = async () => {
      if (!isRunning) return;

      if (isSymbolMarketClosed(symbol).isClosed) {
        if (isRunning) {
          timer = setTimeout(poller, 5000);
        }
        return;
      }
      try {
        await this.tokenBucket.acquire();
        if (!isRunning) return;

        const res = await fetchGateTicker(symbol);
        if ("price" in res && Number.isFinite(res.price)) {
          this.handleIncomingTick(symbol, {
            symbol,
            price: res.price,
            volume: 0,
            timestamp: res.timestamp || Date.now(),
            source: "gate",
          });
          const current = this.activeSources.get(symbol);
          if (current) current.lastSuccessTimestamp = Date.now();
        }
      } catch (e) {
        // ignore occasional network hiccups
      }

      if (isRunning) {
        timer = setTimeout(poller, 1000);
      }
    };

    poller();

    this.activeSources.set(symbol, {
      symbol,
      type: "gate",
      cleanup: () => {
        isRunning = false;
        clearTimeout(timer!);
        timer = null;
      },
      lastSuccessTimestamp: Date.now(),
      isExplicitGate: isExplicit,
    });
  }

  /**
   * Processes an incoming M1 bar across all active timeframes for the symbol.
   */
  public handleIncomingM1Bar(symbol: string, bar: M1Bar): void {
    const cleanSymbol = symbol.trim().toUpperCase();
    const barTimeMs = bar.time > 1e11 ? bar.time : bar.time * 1000;
    const activeSource = this.activeSources.get(cleanSymbol)?.type;
    if (isSymbolHardClosed(cleanSymbol, barTimeMs, activeSource)) {
      return;
    }
    const tfs = this.activeTimeframes.get(cleanSymbol);
    if (!tfs || tfs.size === 0) return;
    const firstActiveTf = tfs.keys().next().value;
    const refCandle =
      this.aggregator.getCandle(cleanSymbol, "m1") ??
      (firstActiveTf ? this.aggregator.getCandle(cleanSymbol, firstActiveTf) : null);
    if (!isPlausibleIncomingM1Bar(bar, cleanSymbol, refCandle)) {
      console.warn(
        `[MarketFeedHub] Dropping outlier M1 bar for ${cleanSymbol} (O:${bar.open} H:${bar.high} L:${bar.low} C:${bar.close} vs ref:${refCandle?.close ?? "none"})`,
      );
      return;
    }
    for (const tf of tfs.keys()) {
      const res = this.aggregator.processM1Bar(cleanSymbol, tf, bar);
      this.dispatchCandleUpdates(cleanSymbol, tf, res);
    }
  }

  /**
   * Processes an incoming tick across all active timeframes for the symbol.
   */
  public handleIncomingTick(symbol: string, tick: LiveTick): void {
    const cleanSymbol = symbol.trim().toUpperCase();
    const activeSource = tick.source ?? this.activeSources.get(cleanSymbol)?.type;
    if (isSymbolMarketClosed(cleanSymbol, tick.timestamp, activeSource).isClosed) {
      return;
    }
    const tfs = this.activeTimeframes.get(cleanSymbol);
    if (!tfs || tfs.size === 0) return;
    const firstActiveTf = tfs.keys().next().value;
    const refCandle =
      this.aggregator.getCandle(cleanSymbol, "m1") ??
      (firstActiveTf ? this.aggregator.getCandle(cleanSymbol, firstActiveTf) : null);
    if (refCandle && refCandle.close > 0) {
      const tickTimeMs =
        tick.timestamp && Number.isFinite(tick.timestamp) ? tick.timestamp : Date.now();
      const deltaSec = Math.max(0, Math.floor(tickTimeMs / 1000) - refCandle.time);
      if (!isPlausibleLivePriceMove(refCandle.close, tick.price, cleanSymbol, deltaSec)) {
        console.warn(
          `[MarketFeedHub] Dropping outlier tick for ${cleanSymbol} (${tick.price} vs ref:${refCandle.close})`,
        );
        return;
      }
    }
    for (const tf of tfs.keys()) {
      const res = this.aggregator.processTick(cleanSymbol, tf, tick);
      this.dispatchCandleUpdates(cleanSymbol, tf, res);
    }
  }

  private dispatchCandleUpdates(
    symbol: string,
    timeframe: string,
    result: { current: LiveCandle; closed?: LiveCandle }
  ): void {
    const channelName = `candle:${symbol}:${timeframe}`;

    if (result.closed) {
      this.bus.emit("candle", result.closed);
      this.bus.emit(channelName, result.closed);
    }

    this.bus.emit("candle", result.current);
    this.bus.emit(channelName, result.current);
  }

  /**
   * Background Health Check & Failback loop:
   * Every 10s, checks if MT5 is back online for symbols currently on Gate fallback.
   */
  private startHealthCheckLoop(): void {
    clearInterval(this.healthCheckInterval!);
    this.healthCheckInterval = setInterval(async () => {
      // Find symbols running on fallback Gate WS or REST that are FX/Metals
      const fallbackSymbols: string[] = [];
      for (const [sym, state] of this.activeSources.entries()) {
        if (
          (state.type === "gate-tradfi-ws" || state.type === "gate") &&
          !isCryptoSymbol(sym) &&
          !state.isExplicitGate
        ) {
          fallbackSymbols.push(sym);
        }
      }

      if (fallbackSymbols.length === 0) return;

      const mt5Healthy = isMt5Connected() || (await isMt5StreamAvailable());
      if (mt5Healthy) {
        resetMt5ConsecutiveFailures();
        for (const sym of fallbackSymbols) {
          console.log(`[MarketFeedHub] MT5 restored! Seamlessly failing back ${sym} to MT5 primary.`);
          this.startMt5Source(sym);
        }
      }
    }, 15000);
    this.healthCheckInterval.unref?.();
  }

  public destroy(): void {
    clearInterval(this.healthCheckInterval!);
    this.healthCheckInterval = null;

    for (const timer of this.idleTimers.values()) {
      clearTimeout(timer);
    }
    this.idleTimers.clear();

    for (const state of this.activeSources.values()) {
      state.cleanup();
    }
    this.activeSources.clear();
    this.subscribers.clear();
    this.activeTimeframes.clear();
    this.bus.removeAllListeners();
  }
}

// Global server singleton
declare global {
  var __market_feed_hub: MarketFeedHub | undefined;
}

if (process.env.NODE_ENV !== "production" && globalThis.__market_feed_hub) {
  try {
    globalThis.__market_feed_hub.destroy();
  } catch {}
  globalThis.__market_feed_hub = undefined;
}

export function getMarketFeedHub(): MarketFeedHub {
  if (!globalThis.__market_feed_hub) {
    globalThis.__market_feed_hub = new MarketFeedHub();
  }
  return globalThis.__market_feed_hub;
}
