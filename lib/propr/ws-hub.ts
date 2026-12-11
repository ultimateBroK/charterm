import { type ChildProcessWithoutNullStreams, spawn } from "node:child_process";
import { EventEmitter } from "node:events";
import { existsSync } from "node:fs";
import path from "node:path";
import { loadProprCredentials, resolveProprUrls } from "./runtime-config";
import type { ProprWsEvent } from "./types";

type ProprWsSubscriber = (event: ProprWsEvent) => void;

type BunWebSocketCtor = new (
  url: string,
  options?: { headers?: Record<string, string> },
) => WebSocket;

interface BridgeLineEvent {
  type: "open" | "message" | "error" | "close";
  data?: string;
  message?: string;
  code?: number;
  reason?: string;
}

const IDLE_SHUTDOWN_MS = 20_000;
const BASE_RECONNECT_MS = 1_000;
const MAX_RECONNECT_MS = 30_000;
const BRIDGE_PREF_TTL_MS = 5 * 60_000;
const WS_STALE_CHECK_INTERVAL_MS = 10_000;
const WS_STALE_TIMEOUT_MS = 25_000;

export function resolveWsBridgeCommand(rootDir: string = process.cwd()): {
  cmd: string;
  args: string[];
  kind: "rust" | "python";
} | null {
  const binName =
    process.platform === "win32" ? "charterm_ws_bridge.exe" : "charterm_ws_bridge";
  const binCandidates = [
    path.join(rootDir, "target", "release", binName),
    path.join(rootDir, "target", "debug", binName),
  ];
  for (const bin of binCandidates) {
    if (existsSync(bin)) {
      return { cmd: bin, args: [], kind: "rust" };
    }
  }
  const pyScript = path.join(rootDir, "scripts", "propr_ws_bridge.py");
  if (existsSync(pyScript)) {
    return { cmd: "python3", args: [pyScript], kind: "python" };
  }
  return null;
}

export class ProprWsHub {
  private readonly bus = new EventEmitter();
  private readonly subscribers = new Set<ProprWsSubscriber>();
  private ws: WebSocket | null = null;
  private bridgeProc: ChildProcessWithoutNullStreams | null = null;
  private bridgePreferredUntil = 0;
  private connected = false;
  private connecting = false;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private watchdogTimer: ReturnType<typeof setInterval> | null = null;
  private latestMarks: Record<string, number> = {};
  private lastConnectedAt: number | null = null;
  private lastMessageAt = 0;
  private lastError: string | null = null;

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
    this.bridgePreferredUntil = 0;
    this.lastError = null;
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
    if (this.watchdogTimer) {
      clearInterval(this.watchdogTimer);
      this.watchdogTimer = null;
    }
  }

  private startWatchdog(): void {
    if (this.watchdogTimer) clearInterval(this.watchdogTimer);
    this.watchdogTimer = setInterval(() => {
      if (!this.connected || this.lastMessageAt <= 0) return;
      if (Date.now() - this.lastMessageAt > WS_STALE_TIMEOUT_MS) {
        this.lastError = `WS stalled for >${WS_STALE_TIMEOUT_MS}ms`;
        this.closeSocket();
        if (this.subscribers.size > 0) {
          this.scheduleReconnect();
        }
      }
    }, WS_STALE_CHECK_INTERVAL_MS);
    this.watchdogTimer.unref?.();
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
    const bridge = this.bridgeProc;
    this.ws = null;
    this.bridgeProc = null;
    this.connected = false;
    this.connecting = false;
    if (this.watchdogTimer) {
      clearInterval(this.watchdogTimer);
      this.watchdogTimer = null;
    }
    if (socket) {
      try {
        socket.close(1000, "charterm-idle");
      } catch {
        // ignore close errors
      }
    }
    if (bridge) {
      try {
        bridge.stdin.end();
      } catch {
        // ignore stdin end error
      }
      const killTimer = setTimeout(() => {
        try {
          bridge.kill("SIGTERM");
        } catch {
          // ignore kill error
        }
      }, 400);
      killTimer.unref?.();
    }
  }

  private emit(event: ProprWsEvent): void {
    this.bus.emit("event", event);
  }

  private handleOpen(): void {
    this.connecting = false;
    this.connected = true;
    this.reconnectAttempts = 0;
    this.lastError = null;
    const now = Date.now();
    this.lastConnectedAt = now;
    this.lastMessageAt = now;
    this.startWatchdog();
    this.emit({
      type: "status",
      data: { connected: true, lastConnectedAt: this.lastConnectedAt, lastMessageAt: this.lastMessageAt },
      timestamp: now,
    });
  }

  private handleRawMessage(text: string): void {
    this.lastMessageAt = Date.now();
    try {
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
  }

  private handleDisconnected(): void {
    this.connecting = false;
    const wasConnected = this.connected;
    this.connected = false;
    if (this.watchdogTimer) {
      clearInterval(this.watchdogTimer);
      this.watchdogTimer = null;
    }
    if (wasConnected) {
      this.emit({
        type: "disconnected",
        data: { connected: false, error: this.lastError },
        timestamp: Date.now(),
      });
    }
    if (this.subscribers.size > 0) {
      this.scheduleReconnect();
    }
  }

  private isBridgePreferred(): boolean {
    if (this.bridgePreferredUntil <= 0) return false;
    if (Date.now() > this.bridgePreferredUntil) {
      this.bridgePreferredUntil = 0;
      return false;
    }
    return true;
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
      "Accept-Language": "en",
      "X-API-Key": creds.apiKey,
    };
    if (creds.builderCode) {
      headers["X-Builder-Code"] = creds.builderCode;
    }

    if (this.isBridgePreferred()) {
      this.connectViaBridge(wsUrl, headers);
      return;
    }

    this.connectNative(wsUrl, headers);
  }

  private connectNative(wsUrl: string, headers: Record<string, string>): void {
    this.connecting = true;
    try {
      const WsCtor = WebSocket as unknown as BunWebSocketCtor;
      const socket = new WsCtor(wsUrl, { headers });
      this.ws = socket;
      let opened = false;

      socket.addEventListener("open", () => {
        if (this.ws !== socket) return;
        opened = true;
        this.handleOpen();
      });

      socket.addEventListener("message", (evt) => {
        if (this.ws !== socket) return;
        const text = typeof evt.data === "string" ? evt.data : String(evt.data);
        this.handleRawMessage(text);
      });

      socket.addEventListener("error", () => {
        if (this.ws !== socket) return;
        this.connecting = false;
      });

      socket.addEventListener("close", () => {
        if (this.ws !== socket) return;
        this.ws = null;
        if (!opened && !this.isBridgePreferred() && resolveWsBridgeCommand()) {
          this.connecting = false;
          this.connected = false;
          this.bridgePreferredUntil = Date.now() + BRIDGE_PREF_TTL_MS;
          if (this.subscribers.size > 0) {
            this.connectViaBridge(wsUrl, headers);
          }
          return;
        }
        this.handleDisconnected();
      });
    } catch {
      this.connecting = false;
      if (!this.isBridgePreferred() && resolveWsBridgeCommand()) {
        this.bridgePreferredUntil = Date.now() + BRIDGE_PREF_TTL_MS;
        this.connectViaBridge(wsUrl, headers);
        return;
      }
      if (this.subscribers.size > 0) {
        this.scheduleReconnect();
      }
    }
  }

  private connectViaBridge(wsUrl: string, headers: Record<string, string>): void {
    const bridgeCmd = resolveWsBridgeCommand();
    if (!bridgeCmd) {
      this.connecting = false;
      if (this.subscribers.size > 0) {
        this.scheduleReconnect();
      }
      return;
    }

    this.connecting = true;
    try {
      const proc = spawn(bridgeCmd.cmd, bridgeCmd.args, {
        stdio: ["pipe", "pipe", "pipe"],
      });
      this.bridgeProc = proc;
      let buffer = "";
      let closedHandled = false;

      const finish = () => {
        if (closedHandled) return;
        closedHandled = true;
        if (this.bridgeProc !== proc) return;
        this.bridgeProc = null;
        this.handleDisconnected();
      };

      proc.stdout.on("data", (chunk: Buffer) => {
        if (this.bridgeProc !== proc) return;
        buffer += chunk.toString("utf-8");
        let nlIdx = buffer.indexOf("\n");
        while (nlIdx !== -1) {
          const line = buffer.slice(0, nlIdx).trim();
          buffer = buffer.slice(nlIdx + 1);
          if (line) {
            try {
              const evt = JSON.parse(line) as BridgeLineEvent;
              if (evt.type === "open") {
                this.handleOpen();
              } else if (evt.type === "message" && typeof evt.data === "string") {
                this.handleRawMessage(evt.data);
              } else if (evt.type === "error") {
                this.lastError = evt.message ?? "Propr WS bridge error";
              } else if (evt.type === "close") {
                if (evt.reason) this.lastError = evt.reason;
                finish();
              }
            } catch {
              // ignore non-JSON bridge lines
            }
          }
          nlIdx = buffer.indexOf("\n");
        }
      });

      proc.on("error", () => {
        finish();
      });

      proc.on("close", () => {
        finish();
      });

      proc.stdin.on("error", () => {
        // ignore EPIPE if bridge exits early
      });
      proc.stdin.write(`${JSON.stringify({ url: wsUrl, headers })}\n`);
    } catch {
      this.bridgeProc = null;
      this.connecting = false;
      if (this.subscribers.size > 0) {
        this.scheduleReconnect();
      }
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer || this.subscribers.size === 0) return;
    const baseDelay = Math.min(
      MAX_RECONNECT_MS,
      BASE_RECONNECT_MS * Math.pow(2, Math.min(this.reconnectAttempts, 5)),
    );
    const delay = Math.round(baseDelay * (0.75 + Math.random() * 0.5));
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
