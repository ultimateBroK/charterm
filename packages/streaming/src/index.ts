export interface BaseWsOptions {
  pingIntervalMs?: number;
  idleDisconnectDelayMs?: number;
  maxReconnectDelayMs?: number;
  reconnectBaseMs?: number;
  logTag?: string;
  autoConnect?: boolean;
}

/**
 * Reusable abstract base class for reconnecting WebSockets with:
 * - Exponential backoff reconnection
 * - Primary / Fallback URL switching
 * - Periodic ping/pong heartbeat
 * - Idle auto-disconnect when listener map is empty
 * - Listener registry & subscription fan-out
 */
export abstract class BaseReconnectingWebSocket<TCallback extends Function> {
  protected ws: WebSocket | null = null;
  protected isConnected = false;
  protected isConnecting = false;
  protected shouldReconnect = true;
  protected reconnectAttempts = 0;
  protected reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  protected pingInterval: ReturnType<typeof setInterval> | null = null;
  protected idleDisconnectTimer: ReturnType<typeof setTimeout> | null = null;

  protected currentUrl: string;
  protected listeners = new Map<string, Set<TCallback>>();

  protected readonly pingIntervalMs: number;
  protected readonly idleDisconnectDelayMs: number;
  protected readonly maxReconnectDelayMs: number;
  protected readonly reconnectBaseMs: number;
  protected readonly logTag: string;
  protected readonly autoConnect: boolean;

  constructor(
    protected readonly primaryUrl: string,
    protected readonly fallbackUrl?: string,
    options?: BaseWsOptions,
  ) {
    this.currentUrl = primaryUrl;
    this.pingIntervalMs = options?.pingIntervalMs ?? 15_000;
    this.idleDisconnectDelayMs = options?.idleDisconnectDelayMs ?? 30_000;
    this.maxReconnectDelayMs = options?.maxReconnectDelayMs ?? 30_000;
    this.reconnectBaseMs = options?.reconnectBaseMs ?? 1_000;
    this.logTag = options?.logTag ?? "[WebSocket]";
    this.autoConnect = options?.autoConnect ?? true;
  }

  public get connected(): boolean {
    return this.isConnected;
  }

  public get activeSubscriptions(): string[] {
    return Array.from(this.listeners.keys());
  }

  protected addListener(key: string, callback: TCallback): () => void {
    this.cancelIdleDisconnect();
    const existing = this.listeners.get(key);
    const callbacks = existing ?? new Set<TCallback>();
    callbacks.add(callback);
    this.listeners.set(key, callbacks);
    if (!existing && this.isConnected) this.onSubscription(key, "subscribe");
    this.connect();
    return () => this.removeListener(key, callback);
  }

  protected removeListener(key: string, callback?: TCallback): void {
    const callbacks = this.listeners.get(key);
    if (!callbacks) return;
    if (callback) callbacks.delete(callback);
    else callbacks.clear();
    if (callbacks.size) return;
    this.listeners.delete(key);
    this.onSubscription(key, "unsubscribe");
    if (!this.listeners.size) {
      this.cancelReconnect();
      this.scheduleIdleDisconnect();
    }
  }

  /** Subclasses supply the wire format. Unsubscribe also clears per-key metadata. */
  protected onSubscription(_key: string, _event: "subscribe" | "unsubscribe"): void {}

  protected onConnected(): void {
    for (const key of this.listeners.keys()) this.onSubscription(key, "subscribe");
  }

  /**
   * Connect to WebSocket if not already connected or connecting.
   */
  public connect(): void {
    if (!this.autoConnect) return;
    if (this.isConnected || this.isConnecting) return;
    if (typeof WebSocket === "undefined") return;

    this.cancelReconnect();
    this.cancelIdleDisconnect();
    this.isConnecting = true;
    this.shouldReconnect = true;

    try {
      const socket = new WebSocket(this.currentUrl);
      this.ws = socket;

      socket.onopen = () => {
        if (this.ws !== socket) return;
        this.isConnected = true;
        this.isConnecting = false;
        this.reconnectAttempts = 0;
        console.info(`${this.logTag} Connected to ${this.currentUrl}`);
        this.startPing();
        this.onConnected();
      };

      socket.onmessage = (event: MessageEvent) => {
        if (this.ws !== socket) return;
        const data = typeof event.data === "string" ? event.data : event.data?.toString();
        if (data) {
          this.handleMessage(data);
        }
      };

      socket.onclose = (event: CloseEvent) => {
        if (this.ws !== socket) return;
        this.cleanupSocket();
        if (this.shouldReconnect && this.listeners.size > 0) {
          const delay = this.scheduleReconnect();
          console.info(
            `${this.logTag} Disconnected (code: ${event.code || 1006}, reason: ${event.reason || "none"}). Reconnecting in ${Math.round(delay)}ms...`,
          );
        }
      };

      socket.onerror = (err) => {
        if (this.ws !== socket) return;
        let errDetail = "";
        if (err && typeof err === "object") {
          if ("message" in err && typeof err.message === "string" && err.message) {
            errDetail = err.message;
          } else if (
            "error" in err &&
            err.error &&
            typeof err.error === "object" &&
            "message" in err.error &&
            typeof err.error.message === "string"
          ) {
            errDetail = err.error.message;
          } else if ("code" in err && err.code) {
            errDetail = String(err.code);
          }
        }
        console.warn(
          `${this.logTag} WebSocket connection issue${errDetail ? `: ${errDetail}` : ""} (will reconnect automatically)`,
        );

        // Switch to fallback URL if available, distinct from primary, and at primary URL
        if (this.fallbackUrl && this.fallbackUrl !== this.primaryUrl) {
          if (this.currentUrl === this.primaryUrl) {
            this.currentUrl = this.fallbackUrl;
          } else {
            this.currentUrl = this.primaryUrl;
          }
        }
      };
    } catch {
      this.cleanupSocket();
      if (this.shouldReconnect && this.listeners.size > 0) {
        this.scheduleReconnect();
      }
    }
  }

  /**
   * Manually disconnect WebSocket and clear timers.
   */
  public disconnect(): void {
    this.shouldReconnect = false;
    this.cancelReconnect();
    this.cancelIdleDisconnect();
    this.stopPing();

    const socket = this.ws;
    this.ws = null;
    try { socket?.close(); } catch {}

    this.isConnected = false;
    this.isConnecting = false;
  }

  /**
   * Public message handler for incoming socket data or test mock injections.
   */
  public handleMessage(data: string): void {
    this.parseAndDispatch(data);
  }

  protected cancelReconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  protected scheduleReconnect(): number {
    this.cancelReconnect();
    const delay = Math.min(
      this.reconnectBaseMs * Math.pow(1.5, this.reconnectAttempts),
      this.maxReconnectDelayMs,
    );
    this.reconnectAttempts++;

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.shouldReconnect && this.listeners.size > 0) this.connect();
    }, delay);
    return delay;
  }

  protected startPing(): void {
    this.stopPing();
    this.pingInterval = setInterval(() => {
      if (this.isConnected && this.ws && this.ws.readyState === WebSocket.OPEN) {
        const payload = this.createPingMessage();
        if (payload) {
          try {
            this.ws.send(payload);
          } catch {}
        }
      }
    }, this.pingIntervalMs);
  }

  protected stopPing(): void {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }

  protected scheduleIdleDisconnect(delayMs?: number): void {
    this.cancelIdleDisconnect();
    this.idleDisconnectTimer = setTimeout(() => {
      if (this.listeners.size === 0) {
        this.disconnect();
      }
    }, delayMs ?? this.idleDisconnectDelayMs);
  }

  protected cancelIdleDisconnect(): void {
    if (this.idleDisconnectTimer) {
      clearTimeout(this.idleDisconnectTimer);
      this.idleDisconnectTimer = null;
    }
  }

  protected cleanupSocket(): void {
    this.isConnected = false;
    this.isConnecting = false;
    this.stopPing();
    this.ws = null;
  }

  /** Create ping payload string, or return empty string if ping not needed */
  protected abstract createPingMessage(): string;

  /** Parse incoming string and dispatch to registered callbacks */
  protected abstract parseAndDispatch(rawText: string): void;
}
