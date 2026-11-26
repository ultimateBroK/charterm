"use client";

import { useEffect, useRef, useState } from "react";
import {
  DEFAULT_TRADING_SOUND_SETTINGS,
  sanitizeTradingSoundSettings,
  type LabSettings,
  type TradingSoundSettings,
} from "@/lib/lab-settings";
import {
  enqueueTradingSound,
  isTradingSoundEventEnabled,
  preloadCustomTradingClips,
  preloadTradingSoundPack,
  unlockTradingAudio,
} from "@/lib/audio/trading-sound";
import { TRADING_SOUND_EVENT_META } from "@/lib/audio/sound-packs";
import type { Mt5TradeEvent } from "@/lib/mt5/trade-events";
import { useI18n } from "@/lib/i18n";

const CHANNEL_NAME = "charterm:trading-sound";
const LAST_SEQ_STORAGE_KEY = "charterm:trading-sound-last-seq";

export function shouldSkipClaimedTradeSeq(
  storedRaw: string | null,
  bootId: string | null,
  seq: number,
): boolean {
  if (!storedRaw) return false;
  const sepIdx = storedRaw.indexOf(":");
  if (sepIdx === -1) {
    // Legacy bare numeric cursor: only apply if we still have no bootId
    if (bootId) return false;
    const prev = Number(storedRaw);
    return Number.isFinite(prev) && prev >= seq && prev - seq < 1000;
  }
  const storedBoot = storedRaw.slice(0, sepIdx);
  const storedSeq = Number(storedRaw.slice(sepIdx + 1));
  if (!Number.isFinite(storedSeq)) return false;
  if (bootId) {
    return storedBoot === bootId && storedSeq >= seq;
  }
  return storedSeq >= seq && storedSeq - seq < 1000;
}

interface ToastEntry {
  id: string;
  event: Mt5TradeEvent;
}

function getTabId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Global MT5 live trade sound monitor.
 * Subscribes to `/api/mt5/events` SSE across every route, deduplicates across open
 * tabs via BroadcastChannel + localStorage, plays the configured platform pack or
 * custom `.wav` clip, and flashes a subtle visual confirmation toast.
 */
export function TradingSoundMonitor({ settings }: { settings: LabSettings }) {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  const soundRef = useRef<TradingSoundSettings>(
    sanitizeTradingSoundSettings(settings.tradingSounds ?? DEFAULT_TRADING_SOUND_SETTINGS),
  );
  soundRef.current = sanitizeTradingSoundSettings(
    settings.tradingSounds ?? DEFAULT_TRADING_SOUND_SETTINGS,
  );

  const [toasts, setToasts] = useState<ToastEntry[]>([]);
  const tabIdRef = useRef<string>("");
  const claimedSeqsRef = useRef<Set<string>>(new Set());

  // Unlock AudioContext on first user interaction + preload IndexedDB custom clips & active pack
  useEffect(() => {
    void preloadCustomTradingClips();

    const unlock = () => {
      unlockTradingAudio();
    };
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("touchstart", unlock, { passive: true });
    window.addEventListener("keydown", unlock, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("touchstart", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  const activePack = soundRef.current.pack;
  const shouldWarmNeuralTts =
    soundRef.current.enabled &&
    soundRef.current.ttsEngine === "kokoro" &&
    (soundRef.current.pack === "voice" || soundRef.current.voiceAfterSound);
  const activeVoiceLang = soundRef.current.voiceLang;

  useEffect(() => {
    preloadTradingSoundPack(activePack);
  }, [activePack]);

  // Silently warm up Kokoro (EN) / Piper (VI) in RAM so the very first live MT5 trade speaks with zero cold-start delay
  useEffect(() => {
    if (!shouldWarmNeuralTts || typeof window === "undefined") return;
    const timer = window.setTimeout(() => {
      void fetch(`/api/audio/tts?warm=1&lang=${encodeURIComponent(activeVoiceLang)}`).catch(() => {});
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [shouldWarmNeuralTts, activeVoiceLang]);

  // Connect to /api/mt5/events SSE and deduplicate across tabs
  useEffect(() => {
    if (typeof window === "undefined" || typeof EventSource === "undefined") {
      return;
    }

    if (!tabIdRef.current) {
      tabIdRef.current = getTabId();
    }

    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        channel = new BroadcastChannel(CHANNEL_NAME);
        channel.onmessage = (msg) => {
          const data = msg.data as { type?: string; bootId?: string | null; seq?: number } | null;
          if (data?.type === "claimed" && typeof data.seq === "number") {
            const key = `${data.bootId ?? "legacy"}:${data.seq}`;
            claimedSeqsRef.current.add(key);
          }
        };
      }
    } catch {
      channel = null;
    }

    let es: EventSource | null = null;
    let reconnectTimer: number | null = null;
    let closed = false;
    let currentBootId: string | null = null;
    let lastSeq: number | null = null;
    let backoffMs = 2000;
    const toastTimers: number[] = [];

    const pushToast = (evt: Mt5TradeEvent) => {
      const id = `${evt.seq}-${evt.timestamp}`;
      setToasts((prev) => [...prev.slice(-2), { id, event: evt }]);
      const timer = window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
      toastTimers.push(timer);
    };

    const claimKeyFor = (seq: number) => `${currentBootId ?? "legacy"}:${seq}`;

    const playIfOwner = (evt: Mt5TradeEvent) => {
      const current = soundRef.current;
      if (!isTradingSoundEventEnabled(evt.kind, current)) return;
      const claimKey = claimKeyFor(evt.seq);
      if (claimedSeqsRef.current.has(claimKey)) return;

      // Cross-tab deduplication: visible tab claims immediately; hidden tabs wait 50ms
      const tryClaimAndPlay = () => {
        if (claimedSeqsRef.current.has(claimKey)) return;
        try {
          const storedRaw = localStorage.getItem(LAST_SEQ_STORAGE_KEY);
          if (shouldSkipClaimedTradeSeq(storedRaw, currentBootId, evt.seq)) {
            claimedSeqsRef.current.add(claimKey);
            return;
          }
          localStorage.setItem(LAST_SEQ_STORAGE_KEY, claimKey);
        } catch {
          // storage restricted
        }

        claimedSeqsRef.current.add(claimKey);
        if (claimedSeqsRef.current.size > 200) {
          claimedSeqsRef.current.clear();
          claimedSeqsRef.current.add(claimKey);
        }
        try {
          channel?.postMessage({
            type: "claimed",
            bootId: currentBootId,
            seq: evt.seq,
            tabId: tabIdRef.current,
          });
        } catch {
          // ignore
        }

        enqueueTradingSound(evt.kind, {
          volume: current.volume,
          pack: current.pack,
          voiceLang: current.voiceLang,
          ttsEngine: current.ttsEngine,
          ttsVoice:
            current.voiceLang === "vi" ? current.ttsVoiceVi : current.ttsVoiceEn,
          ttsSpeed: current.ttsSpeed,
          voiceAfterSound: current.voiceAfterSound,
          voiceIncludePrice: current.voiceIncludePrice,
          voiceIncludeProfit: current.voiceIncludeProfit,
          direction: evt.direction,
          symbol: evt.symbol,
          price: evt.price,
          profit: evt.profit,
          sl: evt.sl,
          tp: evt.tp,
          slChanged: evt.slChanged,
          tpChanged: evt.tpChanged,
          ticket: evt.ticket,
        });
      };

      // Visual toast always shows on the active tab so the trader sees what rang
      if (typeof document === "undefined" || !document.hidden) {
        pushToast(evt);
        tryClaimAndPlay();
      } else {
        window.setTimeout(tryClaimAndPlay, 50);
      }
    };

    const connect = () => {
      if (closed) return;
      const params = new URLSearchParams();
      if (lastSeq !== null) params.set("sinceSeq", String(lastSeq));
      if (currentBootId) params.set("bootId", currentBootId);
      const qs = params.toString();
      const url = qs ? `/api/mt5/events?${qs}` : "/api/mt5/events";

      es = new EventSource(url);

      es.addEventListener("hello", (e) => {
        backoffMs = 2000;
        try {
          const data = JSON.parse((e as MessageEvent).data) as {
            bootId?: string;
            latestSeq?: number;
          };
          const incomingBoot = typeof data.bootId === "string" && data.bootId ? data.bootId : null;
          const incomingLatest = typeof data.latestSeq === "number" ? data.latestSeq : 0;

          if (incomingBoot && incomingBoot !== currentBootId) {
            currentBootId = incomingBoot;
            lastSeq = incomingLatest;
            claimedSeqsRef.current.clear();
            try {
              const storedRaw = localStorage.getItem(LAST_SEQ_STORAGE_KEY);
              if (!storedRaw || !storedRaw.startsWith(`${incomingBoot}:`)) {
                localStorage.setItem(LAST_SEQ_STORAGE_KEY, `${incomingBoot}:${incomingLatest}`);
              }
            } catch {
              // ignore storage errors
            }
          } else if (
            typeof data.latestSeq === "number" &&
            (lastSeq === null || data.latestSeq < lastSeq)
          ) {
            lastSeq = data.latestSeq;
            claimedSeqsRef.current.clear();
          }
        } catch {
          // ignore malformed hello
        }
      });

      es.addEventListener("trade", (e) => {
        backoffMs = 2000;
        try {
          const evt = JSON.parse((e as MessageEvent).data) as Mt5TradeEvent;
          if (!evt || typeof evt.seq !== "number") return;
          if (lastSeq !== null && evt.seq <= lastSeq) return;
          lastSeq = evt.seq;
          playIfOwner(evt);
        } catch {
          // ignore malformed event
        }
      });

      es.onerror = () => {
        if (closed) return;
        es?.close();
        es = null;
        if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
        reconnectTimer = window.setTimeout(() => {
          backoffMs = Math.min(20_000, Math.round(backoffMs * 1.5));
          connect();
        }, backoffMs);
      };
    };

    connect();

    return () => {
      closed = true;
      es?.close();
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      for (const id of toastTimers) window.clearTimeout(id);
      channel?.close();
    };
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-1.5 pointer-events-none max-w-xs"
    >
      {toasts.map(({ id, event }) => {
        const meta = TRADING_SOUND_EVENT_META.find((m) => m.kind === event.kind);
        const label = meta ? (isVi ? meta.vi : meta.en) : event.kind;
        const isProfit =
          event.kind === "tp_hit" ||
          event.kind === "manual_close_profit" ||
          (typeof event.profit === "number" && event.profit > 0);
        const isLoss =
          event.kind === "sl_hit" ||
          event.kind === "manual_close_loss" ||
          (typeof event.profit === "number" && event.profit < 0);
        const dotClass = isProfit
          ? "bg-bull"
          : isLoss
            ? "bg-bear"
            : "bg-primary";

        return (
          <div
            key={id}
            className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card/95 backdrop-blur-sm px-3 py-2 shadow-lg text-xs"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className={`size-2 rounded-full shrink-0 ${dotClass}`} />
              <div className="min-w-0">
                <div className="font-semibold text-foreground truncate">
                  {event.symbol}{" "}
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {event.direction} {event.volume}
                  </span>
                </div>
                <div className="text-[11px] text-muted-foreground truncate">
                  {label}
                </div>
              </div>
            </div>
            {typeof event.profit === "number" && (
              <span
                className={`font-mono font-semibold tabular-nums shrink-0 ${
                  event.profit > 0
                    ? "text-bull"
                    : event.profit < 0
                      ? "text-bear"
                      : "text-muted-foreground"
                }`}
              >
                {event.profit >= 0 ? "+" : "-"}${Math.abs(event.profit).toFixed(2)}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
