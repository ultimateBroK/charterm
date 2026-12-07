"use client";

import { useEffect, useRef } from "react";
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
import type { Mt5TradeEvent, Mt5TradeEventPayload } from "@/lib/mt5/trade-events";
import {
  PROPR_ORDERS_CHANGED_EVENT,
  type ProprOrdersMutationDetail,
} from "@/lib/propr/optimistic-sync";
import {
  mapProprMutationToTradeEvent,
  mapProprWsEventToTradeEvent,
} from "@/lib/propr/trade-sound-events";
import type { ProprWsEvent } from "@/lib/propr/types";
import { formatTradeVolume } from "@/lib/propr/volume-unit";
import { useToast, type ToastType } from "@/components/panelui/toast";
import { useI18n } from "@/lib/i18n";

const CHANNEL_NAME = "charterm:trading-sound";
const LAST_SEQ_STORAGE_KEY = "charterm:trading-sound-last-seq";
const PROPR_CLAIM_TTL_MS = 5_000;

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

function formatToastPrice(price: number): string {
  const maxFrac = price > 0 && price < 20 ? 4 : 2;
  return price.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: maxFrac,
  });
}

function formatToastSignedUsd(amount: number): string {
  const abs = Math.abs(amount).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return amount > 0 ? `+$${abs}` : amount < 0 ? `-$${abs}` : `$${abs}`;
}

export interface TradeToastSpec {
  type: ToastType;
  priority: "high" | "low";
  title: string;
  venueLabel: string;
  directionLabel: string;
  isLong: boolean;
  sizeText: string;
  priceText: string | null;
  profitText: string | null;
  profitPositive: boolean | null;
  tpText: string | null;
  slText: string | null;
  clearedText: string | null;
}

/**
 * Formats a live MT5 / Propr trade event into a structured PanelUI Toast payload
 * with semantic severity, readable size units, execution price, P&L, and SL/TP levels.
 */
export function buildTradeToastSpec(
  event: Mt5TradeEvent,
  isVi: boolean,
): TradeToastSpec {
  const meta = TRADING_SOUND_EVENT_META.find((m) => m.kind === event.kind);
  const label = event.actionLabel
    ? isVi
      ? event.actionLabel.vi
      : event.actionLabel.en
    : meta
      ? isVi
        ? meta.vi
        : meta.en
      : event.kind;

  let type: ToastType = "info";
  if (event.kind === "tp_hit" || event.kind === "manual_close_profit") {
    type = "success";
  } else if (event.kind === "sl_hit" || event.kind === "manual_close_loss") {
    type = "destructive";
  } else if (event.kind === "manual_close_be") {
    type = "default";
  }

  const hasProfit = typeof event.profit === "number" && Number.isFinite(event.profit);
  const profitText = hasProfit ? formatToastSignedUsd(event.profit!) : null;
  const profitPositive = hasProfit
    ? event.profit! > 0.005
      ? true
      : event.profit! < -0.005
        ? false
        : null
    : null;

  const isPropr = event.venue === "propr";
  const venueLabel = isPropr ? "PROPR" : "MT5";
  const isLong = event.direction === "BUY";
  const directionLabel = isPropr ? (isLong ? "LONG" : "SHORT") : event.direction;
  const sizeText =
    event.volumeLabel ??
    formatTradeVolume(event.volume, event.symbol, isPropr);
  const priceText =
    typeof event.price === "number" && event.price > 0
      ? `@ ${formatToastPrice(event.price)}`
      : null;

  const tpText =
    typeof event.tp === "number" && event.tp > 0
      ? `TP ${formatToastPrice(event.tp)}${event.tpCount && event.tpCount > 1 ? ` (${event.tpCount})` : ""}`
      : null;
  const slText =
    typeof event.sl === "number" && event.sl > 0
      ? `SL ${formatToastPrice(event.sl)}${event.slCount && event.slCount > 1 ? ` (${event.slCount})` : ""}`
      : null;

  const clearedText =
    event.kind === "sl_tp_modify" &&
    !tpText &&
    !slText &&
    (event.slChanged || event.tpChanged)
      ? event.tpChanged && event.slChanged
        ? isVi
          ? "Đã xoá TP/SL"
          : "TP/SL cleared"
        : event.tpChanged
          ? isVi
            ? "Đã xoá TP"
            : "TP cleared"
          : isVi
            ? "Đã xoá SL"
            : "SL cleared"
      : null;

  const isCloseEvent =
    event.kind === "tp_hit" ||
    event.kind === "sl_hit" ||
    event.kind === "manual_close_profit" ||
    event.kind === "manual_close_loss" ||
    event.kind === "manual_close_be" ||
    event.kind === "partial_close";

  const title =
    isCloseEvent && profitText
      ? `${label} · ${event.symbol} (${profitText})`
      : `${label} · ${event.symbol}`;

  return {
    type,
    priority:
      event.kind === "sl_hit" || event.kind === "tp_hit" ? "high" : "low",
    title,
    venueLabel,
    directionLabel,
    isLong,
    sizeText,
    priceText,
    profitText,
    profitPositive,
    tpText,
    slText,
    clearedText,
  };
}

function getTabId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Global MT5 & Propr live trade sound & PanelUI Toast monitor.
 * Subscribes to `/api/mt5/events`, Propr live mutations (`PROPR_ORDERS_CHANGED_EVENT`),
 * and passive `/api/propr/stream` SSE across every route, deduplicating across open tabs
 * via BroadcastChannel + localStorage, playing the configured platform pack or custom `.wav`
 * clip, and raising a structured PanelUI Toast notification.
 */
export function TradingSoundMonitor({ settings }: { settings: LabSettings }) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const toast = useToast();
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const isViRef = useRef(isVi);
  isViRef.current = isVi;

  const soundRef = useRef<TradingSoundSettings>(
    sanitizeTradingSoundSettings(settings.tradingSounds ?? DEFAULT_TRADING_SOUND_SETTINGS),
  );
  soundRef.current = sanitizeTradingSoundSettings(
    settings.tradingSounds ?? DEFAULT_TRADING_SOUND_SETTINGS,
  );

  const tabIdRef = useRef<string>("");
  const claimedSeqsRef = useRef<Set<string>>(new Set());
  const proprClaimsRef = useRef<Map<string, number>>(new Map());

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

  // Connect to /api/mt5/events + Propr events/stream SSE and deduplicate across tabs
  useEffect(() => {
    if (typeof window === "undefined" || typeof EventSource === "undefined") {
      return;
    }

    if (!tabIdRef.current) {
      tabIdRef.current = getTabId();
    }

    const markProprKeysClaimed = (keys: readonly string[], now = Date.now()) => {
      for (const [k, exp] of proprClaimsRef.current.entries()) {
        if (exp <= now) proprClaimsRef.current.delete(k);
      }
      for (const k of keys) {
        if (k) proprClaimsRef.current.set(k, now + PROPR_CLAIM_TTL_MS);
      }
    };

    const hasClaimedProprKey = (keys: readonly string[], now = Date.now()): boolean => {
      for (const k of keys) {
        const exp = proprClaimsRef.current.get(k);
        if (exp && exp > now) return true;
      }
      return false;
    };

    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        channel = new BroadcastChannel(CHANNEL_NAME);
        channel.onmessage = (msg) => {
          const data = msg.data as {
            type?: string;
            bootId?: string | null;
            seq?: number;
            keys?: string[];
          } | null;
          if (data?.type === "claimed" && typeof data.seq === "number") {
            const key = `${data.bootId ?? "legacy"}:${data.seq}`;
            claimedSeqsRef.current.add(key);
          } else if (data?.type === "claimed_propr" && Array.isArray(data.keys)) {
            markProprKeysClaimed(data.keys);
          }
        };
      }
    } catch {
      channel = null;
    }

    let es: EventSource | null = null;
    let proprEs: EventSource | null = null;
    let reconnectTimer: number | null = null;
    let proprReconnectTimer: number | null = null;
    let closed = false;
    let currentBootId: string | null = null;
    let lastSeq: number | null = null;
    let backoffMs = 2000;
    let proprBackoffMs = 3000;
    let proprSeq = 0;

    const pushToast = (evt: Mt5TradeEvent) => {
      const spec = buildTradeToastSpec(evt, isViRef.current);
      toastRef.current.add({
        type: spec.type,
        priority: spec.priority,
        timeout: 4500,
        title: spec.title,
        description: (
          <div className="flex flex-col gap-1 pt-0.5 text-xs">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="inline-flex items-center gap-1.5 min-w-0 truncate">
                <span className="rounded px-1 py-px text-[9.5px] font-semibold tracking-wider uppercase bg-muted text-muted-foreground">
                  {spec.venueLabel}
                </span>
                <span
                  className={`font-semibold uppercase ${
                    spec.isLong ? "text-bull" : "text-bear"
                  }`}
                >
                  {spec.directionLabel}
                </span>
                {spec.sizeText && (
                  <span className="font-mono font-medium tabular-nums text-foreground">
                    {spec.sizeText}
                  </span>
                )}
              </div>
              {spec.priceText && (
                <span className="font-mono tabular-nums text-muted-foreground shrink-0">
                  {spec.priceText}
                </span>
              )}
            </div>

            {(spec.tpText || spec.slText || spec.clearedText || spec.profitText) && (
              <div className="flex items-center justify-between gap-2 min-w-0 text-[11px] font-mono tabular-nums">
                <div className="inline-flex items-center gap-2 min-w-0 truncate">
                  {spec.tpText && <span className="text-bull">{spec.tpText}</span>}
                  {spec.slText && <span className="text-bear">{spec.slText}</span>}
                  {spec.clearedText && (
                    <span className="font-sans text-muted-foreground">
                      {spec.clearedText}
                    </span>
                  )}
                </div>
                {spec.profitText && (
                  <span
                    className={`font-semibold shrink-0 ${
                      spec.profitPositive === true
                        ? "text-bull"
                        : spec.profitPositive === false
                          ? "text-bear"
                          : "text-muted-foreground"
                    }`}
                  >
                    {spec.profitText}
                  </span>
                )}
              </div>
            )}
          </div>
        ),
      });
    };

    const dispatchSoundPlayback = (evt: Mt5TradeEventPayload, current: TradingSoundSettings) => {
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

        dispatchSoundPlayback(evt, current);
      };

      // Visual toast always shows on the active tab so the trader sees what rang
      if (typeof document === "undefined" || !document.hidden) {
        pushToast(evt);
        tryClaimAndPlay();
      } else {
        window.setTimeout(tryClaimAndPlay, 50);
      }
    };

    const playProprEvent = (
      payload: Mt5TradeEventPayload,
      dedupeKeys: readonly string[],
      immediateAction: boolean,
    ) => {
      const current = soundRef.current;
      if (!isTradingSoundEventEnabled(payload.kind, current)) return;
      const now = Date.now();
      if (dedupeKeys.length > 0 && hasClaimedProprKey(dedupeKeys, now)) return;

      const claimAndPlay = () => {
        const innerNow = Date.now();
        if (dedupeKeys.length > 0 && hasClaimedProprKey(dedupeKeys, innerNow)) return;
        if (dedupeKeys.length > 0) {
          markProprKeysClaimed(dedupeKeys, innerNow);
          try {
            channel?.postMessage({
              type: "claimed_propr",
              keys: [...dedupeKeys],
              tabId: tabIdRef.current,
            });
          } catch {
            // ignore
          }
        }
        dispatchSoundPlayback(payload, current);
      };

      const toastEvent: Mt5TradeEvent = { ...payload, seq: --proprSeq };
      if (immediateAction || typeof document === "undefined" || !document.hidden) {
        pushToast(toastEvent);
        claimAndPlay();
      } else {
        window.setTimeout(claimAndPlay, 50);
      }
    };

    const onProprOrdersChanged = (e: Event) => {
      const detail = (e as CustomEvent<ProprOrdersMutationDetail | undefined>).detail;
      if (!detail) return;
      const mapped = mapProprMutationToTradeEvent(detail);
      if (!mapped) return;
      playProprEvent(mapped.event, mapped.dedupeKeys, true);
    };
    window.addEventListener(PROPR_ORDERS_CHANGED_EVENT, onProprOrdersChanged);

    const connectProprStream = () => {
      if (closed || proprEs) return;
      proprEs = new EventSource("/api/propr/stream");
      proprEs.onmessage = (evt) => {
        proprBackoffMs = 3000;
        try {
          const parsed = JSON.parse(evt.data) as ProprWsEvent;
          if (!parsed?.type) return;
          const mapped = mapProprWsEventToTradeEvent(parsed);
          if (!mapped) return;
          playProprEvent(mapped.event, mapped.dedupeKeys, false);
        } catch {
          // ignore malformed event
        }
      };
      proprEs.onerror = () => {
        if (closed) return;
        proprEs?.close();
        proprEs = null;
        if (proprReconnectTimer !== null) window.clearTimeout(proprReconnectTimer);
        proprReconnectTimer = window.setTimeout(() => {
          proprBackoffMs = Math.min(30_000, Math.round(proprBackoffMs * 1.5));
          void ensureProprStream();
        }, proprBackoffMs);
      };
    };

    const ensureProprStream = async () => {
      if (closed || proprEs) return;
      try {
        const res = await fetch("/api/propr/config");
        if (!res.ok) return;
        const json = (await res.json()) as { configured?: boolean };
        if (json?.configured && !closed) {
          connectProprStream();
        }
      } catch {
        // non-fatal
      }
    };
    void ensureProprStream();
    const onSettingsChanged = () => {
      void ensureProprStream();
    };
    window.addEventListener("charterm:settings-changed", onSettingsChanged);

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
      window.removeEventListener(PROPR_ORDERS_CHANGED_EVENT, onProprOrdersChanged);
      window.removeEventListener("charterm:settings-changed", onSettingsChanged);
      es?.close();
      proprEs?.close();
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (proprReconnectTimer !== null) window.clearTimeout(proprReconnectTimer);
      channel?.close();
    };
  }, []);

  return null;
}
