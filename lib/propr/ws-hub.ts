import { EventEmitter } from "node:events";
import { loadProprCredentials, resolveProprUrls } from "./runtime-config";
import type { ProprWsEvent } from "./types";

type ProprWsSubscriber = (event: ProprWsEvent) => void;

type BunWebSocketCtor = new (
  url: string,
  options?: { headers?: Record<string, string> },
) => WebSocket;

const IDLE_SHUTDOWN_MS = 20_000;
const BASE_RECONNECT_MS = 1_000;
const MAX_RECONNECT_MS = 30_000;

export class ProprWsHub {
  private readonly bus = new EventEmitter();
  private readonly subscribers = new Set<ProprWsSubscriber>();
  private ws: WebSocket | null = null;
  private connected = false;
  private connecting = false;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private latestMarks: Record<string, number> = {};
  private lastConnectedAt: number | null = null;

  constructor() {
    this.bus.setMaxListeners(200);
  }

  public isConnected(): boolean {
    return this.connected;
  }

  public getLatestMarks(): Record<string, number> {
    return { ...this.latestMarks };
  }

  public subscribe(listener: ProprWsSubscriber): () => void {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }

    this.subscribers.add(listener);
    this.bus.on("event", listener);

    // Send immediate status + cached marks to newly connected SSE clients
    try {
      listener({
        type: "status",
        data: {
          connected: this.connected,
          lastConnectedAt: this.lastConnectedAt,
          marksCount: Object.keys(this.latestMarks).length,
        },
        timestamp: Date.now(),
      });
      if (Object.keys(this.latestMarks).length > 0) {
        listener({
          type: "mark.updated",
          data: {
            marks: { hyperliquid: this.latestMarks },
            timestamp: Date.now(),
          },
          timestamp: Date.now(),
        });
      }
    } catch {
      // ignore subscriber callback error
    }

    this.ensureConnected();

    return () => {
      this.bus.off("event", listener);
      this.subscribers.delete(listener);
      if (this.subscribers.size === 0) {
        this.scheduleIdleShutdown();
      }
    };
  }

  public resetConnection(): void {
    this.clearTimers();
    this.closeSocket();
    this.latestMarks = {};
    if (this.subscribers.size > 0) {
      this.reconnectAttempts = 0;
      this.ensureConnected();
    }
  }

  private clearTimers(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
  }

  private scheduleIdleShutdown(): void {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => {
      this.idleTimer = null;
      if (this.subscribers.size === 0) {
        this.clearTimers();
        this.closeSocket();
      }
    }, IDLE_SHUTDOWN_MS);
    this.idleTimer.unref?.();
  }

  private closeSocket(): void {
    const socket = this.ws;
    this.ws = null;
    this.connected = false;
    this.connecting = false;
    if (socket) {
      try {
        socket.close(1000, "charterm-idle");
      } catch {
        // ignore close errors
      }
    }
  }

  private emit(event: ProprWsEvent): void {
    this.bus.emit("event", event);
  }

  private ensureConnected(): void {
    if (this.connected || this.connecting || this.subscribers.size === 0) return;

    const creds = loadProprCredentials();
    if (!creds?.apiKey) return;

    const { wsUrl } = resolveProprUrls(creds.env, {
      baseUrl: creds.baseUrl,
      wsUrl: creds.wsUrl,
    });

    const headers: Record<string, string> = {
      "X-API-Key": creds.apiKey,
    };
    if (creds.builderCode) {
      headers["X-Builder-Code"] = creds.builderCode;
    }

    this.connecting = true;
    try {
      const WsCtor = WebSocket as unknown as BunWebSocketCtor;
      const socket = new WsCtor(wsUrl, { headers });
      this.ws = socket;

      socket.addEventListener("open", () => {
        if (this.ws !== socket) return;
        this.connecting = false;
        this.connected = true;
        this.reconnectAttempts = 0;
        this.lastConnectedAt = Date.now();
        this.emit({
          type: "status",
          data: { connected: true, lastConnectedAt: this.lastConnectedAt },
          timestamp: Date.now(),
        });
      });

      socket.addEventListener("message", (evt) => {
        if (this.ws !== socket) return;
        try {
          const text = typeof evt.data === "string" ? evt.data : String(evt.data);
          const parsed = JSON.parse(text) as ProprWsEvent;
          if (!parsed || typeof parsed.type !== "string") return;

          if (parsed.type === "mark.updated" && parsed.data) {
            const marksMap = (parsed.data as { marks?: Record<string, Record<string, string | number>> }).marks;
            const hl = marksMap?.hyperliquid;
            if (hl && typeof hl === "object") {
              for (const [asset, rawPrice] of Object.entries(hl)) {
                const n = Number(rawPrice);
                if (Number.isFinite(n) && n > 0) {
                  this.latestMarks[asset] = n;
                }
              }
            }
          }

          this.emit(parsed);
        } catch {
          // ignore malformed frames
        }
      });

      socket.addEventListener("error", () => {
        if (this.ws !== socket) return;
        this.connecting = false;
      });

      socket.addEventListener("close", () => {
        if (this.ws !== socket) return;
        this.ws = null;
        this.connecting = false;
        const wasConnected = this.connected;
        this.connected = false;
        if (wasConnected) {
          this.emit({
            type: "disconnected",
            data: { connected: false },
            timestamp: Date.now(),
          });
        }
        if (this.subscribers.size > 0) {
          this.scheduleReconnect();
        }
      });
    } catch {
      this.connecting = false;
      if (this.subscribers.size > 0) {
        this.scheduleReconnect();
      }
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer || this.subscribers.size === 0) return;
    const delay = Math.min(
      MAX_RECONNECT_MS,
      BASE_RECONNECT_MS * Math.pow(2, Math.min(this.reconnectAttempts, 5)),
    );
    this.reconnectAttempts++;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.ensureConnected();
    }, delay);
    this.reconnectTimer.unref?.();
  }
}

const PROPR_WS_HUB_KEY = Symbol.for("charterm.propr_ws_hub");

export function getProprWsHub(): ProprWsHub {
  const g = globalThis as Record<symbol, ProprWsHub | undefined>;
  if (!g[PROPR_WS_HUB_KEY]) {
    g[PROPR_WS_HUB_KEY] = new ProprWsHub();
  }
  return g[PROPR_WS_HUB_KEY]!;
}
