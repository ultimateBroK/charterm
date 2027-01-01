"use client";

import { isMt5Enabled, subscribeMt5Enabled } from "@/lib/mt5/enabled";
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
import type {
  Mt5TradeEvent,
  Mt5TradeEventPayload,
  TradeOrderStatus,
  TradeOrderType,
} from "@/lib/mt5/trade-events";
import {
  DEMO_TRADE_EVENT,
  type DemoTradeEventDetail,
} from "@/lib/gate/trade-sound-events";
import {
  EXNESS_TRADE_EVENT,
  type ExnessTradeEventDetail,
} from "@/lib/exness/use-exness";
import {
  PROPR_ORDERS_CHANGED_EVENT,
  type ProprOrdersMutationDetail,
} from "@/lib/propr/optimistic-sync";
import { subscribeProprStream } from "@/lib/propr/stream-client";
import {
  mapProprMutationToTradeEvent,
  mapProprWsEventToTradeEvent,
} from "@/lib/propr/trade-sound-events";
import type { ProprWsEvent } from "@/lib/propr/types";
import { formatTradeVolume } from "@/lib/propr/volume-unit";
import {
  useToast,
  type ToastMotionVariant,
  type ToastType,
} from "@/components/panelui/toast";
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
  let minFrac = 2;
  let maxFrac = 2;
  if (price > 0 && price < 0.1) {
    minFrac = 4;
    maxFrac = 6;
  } else if (price > 0 && price < 20) {
    minFrac = 4;
    maxFrac = 5;
  } else if (price > 0 && price < 500) {
    minFrac = 2;
    maxFrac = 3;
  }
  return price.toLocaleString(undefined, {
    minimumFractionDigits: minFrac,
    maximumFractionDigits: maxFrac,
  });
}

function formatToastSignedUsd(amount: number): string {
  const normalized = Math.abs(amount) < 0.005 ? 0 : amount;
  const abs = Math.abs(normalized).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return normalized > 0 ? `+$${abs}` : normalized < 0 ? `-$${abs}` : `$${abs}`;
}

export function resolveTradeToastMotion(
  event: Mt5TradeEvent,
  spec: Pick<TradeToastSpec, "isCloseEvent" | "profitPositive" | "isLong">,
): ToastMotionVariant {
  if (event.kind === "tp_hit" || event.kind === "manual_close_profit") {
    return "close-profit";
  }
  if (event.kind === "sl_hit" || event.kind === "manual_close_loss") {
    return "close-loss";
  }
  if (event.kind === "manual_close_be" || event.orderStatus === "cancelled") {
    return "close-cancel";
  }
  if (event.kind === "partial_close" || spec.isCloseEvent) {
    if (spec.profitPositive === true) return "close-profit";
    if (spec.profitPositive === false) return "close-loss";
    return "close-cancel";
  }
  if (event.kind === "sl_tp_modify" || event.orderStatus === "open") {
    return "pending";
  }
  return spec.isLong ? "open-long" : "open-short";
}

export interface TradeToastSpec {
  type: ToastType;
  priority: "high" | "low";
  title: string;
  symbol: string;
  actionLabel: string;
  isCloseEvent: boolean;
  isVi: boolean;
  venueLabel: string;
  directionLabel: string;
  orderTypeBadge: string | null;
  orderStatus?: TradeOrderStatus;
  isLong: boolean;
  sizeText: string;
  priceText: string | null;
  priceValueText: string | null;
  profitText: string | null;
  profitPositive: boolean | null;
  tpText: string | null;
  tpValueText: string | null;
  slText: string | null;
  slValueText: string | null;
  clearedText: string | null;
  showClearedFooter: boolean;
}

function formatOrderTypeBadge(orderType?: TradeOrderType): string | null {
  switch (orderType) {
    case "market":
      return "MARKET";
    case "limit":
      return "LIMIT";
    case "chase":
      return "CHASE";
    case "stop_market":
      return "STOP";
    case "stop_limit":
      return "STOP LIMIT";
    case "take_profit_market":
    case "take_profit_limit":
      return "TP";
    default:
      return null;
  }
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
  const rawLabel = event.actionLabel
    ? isVi
      ? event.actionLabel.vi
      : event.actionLabel.en
    : meta
      ? isVi
        ? meta.vi
        : meta.en
      : event.kind;

  let type: ToastType = "info";
  const hasProfit = typeof event.profit === "number" && Number.isFinite(event.profit);
  if (event.kind === "tp_hit" || event.kind === "manual_close_profit") {
    type = "success";
  } else if (event.kind === "sl_hit" || event.kind === "manual_close_loss") {
    type = "destructive";
  } else if (event.kind === "partial_close") {
    if (hasProfit && event.profit! > 0.005) type = "success";
    else if (hasProfit && event.profit! < -0.005) type = "destructive";
    else type = "default";
  } else if (
    event.kind === "manual_close_be" ||
    event.orderStatus === "open" ||
    event.orderStatus === "cancelled"
  ) {
    type = "default";
  }

  const profitText = hasProfit ? formatToastSignedUsd(event.profit!) : null;
  const profitPositive = hasProfit
    ? event.profit! > 0.005
      ? true
      : event.profit! < -0.005
        ? false
        : null
    : null;

  // Keep close action concise when the semantic PnL readout already communicates profit/loss.
  const actionLabel =
    !event.actionLabel &&
    profitText &&
    (event.kind === "manual_close_profit" || event.kind === "manual_close_loss")
      ? isVi
        ? "Đóng tay"
        : "Manual close"
      : rawLabel;

  const isCloseEvent =
    event.kind === "tp_hit" ||
    event.kind === "sl_hit" ||
    event.kind === "manual_close_profit" ||
    event.kind === "manual_close_loss" ||
    event.kind === "manual_close_be" ||
    event.kind === "partial_close";

  const isPropr = event.venue === "propr";
  const isDemo = event.venue === "demo";
  const venueLabel = isDemo ? "DEMO" : isPropr ? "PROPR" : "MT5";
  const isLong = event.direction === "BUY";
  const directionLabel = isPropr ? (isLong ? "LONG" : "SHORT") : event.direction;

  const hasPositiveVolume = typeof event.volume === "number" && Number.isFinite(event.volume) && event.volume > 0;
  const rawSizeText =
    event.volumeLabel ??
    (hasPositiveVolume ? formatTradeVolume(event.volume, event.symbol, isPropr) : "");
  const sizeText =
    hasPositiveVolume ||
    (event.volumeLabel && !/^0(?:\.0+)?(?:\s|$|L$)/i.test(event.volumeLabel.trim()))
      ? rawSizeText
      : "";

  const priceValueText =
    typeof event.price === "number" && event.price > 0
      ? formatToastPrice(event.price)
      : null;
  const priceText = priceValueText ? `@ ${priceValueText}` : null;

  const tpValueText =
    typeof event.tp === "number" && event.tp > 0
      ? `${formatToastPrice(event.tp)}${event.tpCount && event.tpCount > 1 ? ` (${event.tpCount})` : ""}`
      : null;
  const tpText = tpValueText ? `TP ${tpValueText}` : null;

  const slValueText =
    typeof event.sl === "number" && event.sl > 0
      ? `${formatToastPrice(event.sl)}${event.slCount && event.slCount > 1 ? ` (${event.slCount})` : ""}`
      : null;
  const slText = slValueText ? `SL ${slValueText}` : null;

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

  const showClearedFooter = Boolean(
    clearedText && actionLabel.toLowerCase() !== clearedText.toLowerCase(),
  );

  const title = `${actionLabel}: ${event.symbol}`;

  return {
    type,
    priority:
      event.kind === "sl_hit" || event.kind === "tp_hit" ? "high" : "low",
    title,
    symbol: event.symbol,
    actionLabel,
    isCloseEvent,
    isVi,
    venueLabel,
    directionLabel,
    orderTypeBadge: formatOrderTypeBadge(event.orderType),
    orderStatus: event.orderStatus,
    isLong,
    sizeText,
    priceText,
    priceValueText,
    profitText,
    profitPositive,
    tpText,
    tpValueText,
    slText,
    slValueText,
    clearedText,
    showClearedFooter,
  };
}

export function resolveTradeToastAccent(
  event: Mt5TradeEvent,
  spec: Pick<TradeToastSpec, "type" | "isCloseEvent" | "isLong" | "profitPositive">,
): string {
  if (spec.type === "success") return "var(--bull)";
  if (spec.type === "destructive") return "var(--bear)";
  if (spec.type === "warning") return "var(--warning)";
  if (event.orderStatus === "open") return "var(--warning)";
  if (event.orderStatus === "cancelled" || event.kind === "manual_close_be") {
    return "var(--muted-foreground)";
  }
  if (event.kind === "sl_tp_modify") return "var(--info)";
  return spec.isLong ? "var(--bull)" : "var(--bear)";
}

export function TradeToastGlyph({
  event,
  spec,
}: {
  event: Mt5TradeEvent;
  spec: Pick<TradeToastSpec, "type" | "isLong">;
}) {
  if (event.orderStatus === "cancelled") {
    return (
      <svg viewBox="0 0 16 16" aria-hidden="true" fill="none" className="size-3.5">
        <path d="M5 5l6 6m0-6-6 6" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" />
      </svg>
    );
  }
  if (event.kind === "sl_tp_modify") {
    return (
      <svg viewBox="0 0 16 16" aria-hidden="true" fill="none" className="size-3.5">
        <path d="M3 5.5h9.5m0 0L10 3m2.5 2.5L10 8" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
        <path d="M13 10.5H3.5m0 0L6 8m-2.5 2.5L6 13" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (event.kind === "order_open" && event.orderStatus === "open") {
    return (
      <svg viewBox="0 0 16 16" aria-hidden="true" fill="none" className="size-3.5">
        <circle cx="8" cy="8" r="5" stroke="currentColor" strokeWidth={1.6} />
        <path d="M8 5.25V8l2 1.25" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (event.kind === "tp_hit" || event.kind === "manual_close_profit") {
    return (
      <svg viewBox="0 0 16 16" aria-hidden="true" fill="none" className="size-3.5">
        <path d="M3.5 8.25 6.5 11.25 12.5 4.75" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (event.kind === "sl_hit" || event.kind === "manual_close_loss") {
    return (
      <svg viewBox="0 0 16 16" aria-hidden="true" fill="none" className="size-3.5">
        <path d="M5 5l6 6m0-6-6 6" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
      </svg>
    );
  }
  if (event.kind === "manual_close_be") {
    return (
      <svg viewBox="0 0 16 16" aria-hidden="true" fill="none" className="size-3.5">
        <path d="M4 8h8" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
      </svg>
    );
  }
  // Filled entries & directional closes: crisp directional execution arrow
  return spec.isLong ? (
    <svg viewBox="0 0 16 16" aria-hidden="true" fill="none" className="size-3.5">
      <path d="M4.5 11.5 11.5 4.5m0 0H6m5.5 0V10" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ) : (
    <svg viewBox="0 0 16 16" aria-hidden="true" fill="none" className="size-3.5">
      <path d="M4.5 4.5 11.5 11.5m0 0H6m5.5 0V6" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function TradeToastPnlBadge({
  profitText,
  profitPositive,
}: {
  profitText: string;
  profitPositive: boolean | null;
}) {
  return (
    <span
      className={`shrink-0 whitespace-nowrap font-mono text-body font-bold leading-5 tabular-nums ${
        profitPositive === true
          ? "text-bull"
          : profitPositive === false
            ? "text-bear"
            : "text-muted-foreground"
      }`}
    >
      {profitText}
    </span>
  );
}

export function TradeToastHeader({ spec }: { spec: TradeToastSpec }) {
  const isCancelled = spec.orderStatus === "cancelled";
  return (
    <span className="flex min-w-0 items-center justify-between gap-3">
      <span className="inline-flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
        <span className="truncate font-mono text-heading font-bold leading-5 tracking-[-0.02em] text-foreground">
          {spec.symbol}
        </span>
        <span
          className={`inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 font-mono text-micro font-bold leading-none ${
            isCancelled
              ? "bg-muted/80 text-muted-foreground"
              : spec.isLong
                ? "bg-bull/12 text-bull"
                : "bg-bear/12 text-bear"
          }`}
        >
          <span>{spec.directionLabel}</span>
          {spec.orderTypeBadge ? (
            <>
              <span aria-hidden="true" className="opacity-45">·</span>
              <span className="font-semibold opacity-90">{spec.orderTypeBadge}</span>
            </>
          ) : null}
        </span>
      </span>
      {spec.profitText ? (
        <TradeToastPnlBadge
          profitText={spec.profitText}
          profitPositive={spec.profitPositive}
        />
      ) : !spec.isCloseEvent && spec.priceValueText ? (
        <span className="shrink-0 whitespace-nowrap font-mono text-heading font-semibold leading-5 tabular-nums text-foreground">
          {spec.priceValueText}
        </span>
      ) : null}
    </span>
  );
}

export function TradeToastDescription({ spec }: { spec: TradeToastSpec }) {
  const hasTargetsOrCleared = Boolean(
    spec.tpValueText || spec.slValueText || spec.showClearedFooter,
  );
  const exitPrefix = spec.isVi ? "Chốt" : "Exit";

  return (
    <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-caption leading-4 text-muted-foreground">
      <span className="inline-flex min-w-0 items-center gap-1.5">
        <span className="truncate font-medium text-foreground/80">{spec.actionLabel}</span>
        <span className="shrink-0 rounded border border-border/75 bg-muted/70 px-1 py-px font-mono text-micro font-semibold leading-none text-muted-foreground">
          {spec.venueLabel}
        </span>
      </span>

      <span className="inline-flex flex-wrap items-center justify-end gap-x-2.5 gap-y-0.5 font-mono text-micro tabular-nums">
        {spec.sizeText ? (
          <span className="whitespace-nowrap font-medium text-foreground/85">
            {spec.sizeText}
          </span>
        ) : null}

        {spec.isCloseEvent && spec.priceValueText ? (
          <span className="inline-flex items-baseline gap-1 whitespace-nowrap text-muted-foreground">
            <span className="font-sans text-micro">{exitPrefix}</span>
            <span className="font-medium text-foreground/85">
              {spec.priceValueText}
            </span>
          </span>
        ) : null}

        {hasTargetsOrCleared ? (
          <>
            {spec.tpValueText ? (
              <span className="inline-flex items-baseline gap-1 whitespace-nowrap text-bull">
                <span className="text-micro font-bold uppercase opacity-75">
                  TP
                </span>
                <span className="font-medium">{spec.tpValueText}</span>
              </span>
            ) : null}
            {spec.slValueText ? (
              <span className="inline-flex items-baseline gap-1 whitespace-nowrap text-bear">
                <span className="text-micro font-bold uppercase opacity-75">
                  SL
                </span>
                <span className="font-medium">{spec.slValueText}</span>
              </span>
            ) : null}
            {spec.showClearedFooter && spec.clearedText ? (
              <span className="font-sans text-micro text-muted-foreground">
                {spec.clearedText}
              </span>
            ) : null}
          </>
        ) : null}
      </span>
    </span>
  );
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
export function TradingSoundMonitor({
  settings,
  mode = "live",
}: {
  settings: LabSettings;
  mode?: "live" | "demo";
}) {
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
  const demoClaimsRef = useRef<Map<string, number>>(new Map());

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

    const markDemoKeyClaimed = (key: string, now = Date.now()) => {
      for (const [k, exp] of demoClaimsRef.current.entries()) {
        if (exp <= now) demoClaimsRef.current.delete(k);
      }
      if (key) demoClaimsRef.current.set(key, now + PROPR_CLAIM_TTL_MS);
    };

    const hasClaimedDemoKey = (key: string, now = Date.now()): boolean => {
      const exp = demoClaimsRef.current.get(key);
      return Boolean(exp && exp > now);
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
            key?: string;
          } | null;
          if (data?.type === "claimed" && typeof data.seq === "number") {
            const key = `${data.bootId ?? "legacy"}:${data.seq}`;
            claimedSeqsRef.current.add(key);
          } else if (data?.type === "claimed_propr" && Array.isArray(data.keys)) {
            markProprKeysClaimed(data.keys);
          } else if (data?.type === "claimed_demo" && typeof data.key === "string") {
            markDemoKeyClaimed(data.key);
          }
        };
      }
    } catch {
      channel = null;
    }

    let es: EventSource | null = null;
    let proprUnsub: (() => void) | null = null;
    let reconnectTimer: number | null = null;
    let closed = false;
    let currentBootId: string | null = null;
    let lastSeq: number | null = null;
    let backoffMs = 2000;
    let proprSeq = 0;

    const pushToast = (evt: Mt5TradeEvent) => {
      const spec = buildTradeToastSpec(evt, isViRef.current);
      const motion = resolveTradeToastMotion(evt, spec);
      const accentColor = resolveTradeToastAccent(evt, spec);
      toastRef.current.add({
        type: spec.type,
        priority: spec.priority,
        timeout: 4500,
        title: <TradeToastHeader spec={spec} />,
        data: {
          dither: false,
          layout: "ticket",
          accentColor,
          icon: <TradeToastGlyph event={evt} spec={spec} />,
          motion,
        },
        description: <TradeToastDescription spec={spec} />,
      });
    };

    const dispatchSoundPlayback = (
      evt: Mt5TradeEventPayload & { batchCount?: number },
      current: TradingSoundSettings,
    ) => {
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
        voiceAnnounceOrderType: current.voiceAnnounceOrderType,
        direction: evt.direction,
        orderType: evt.orderType,
        orderStatus: evt.orderStatus,
        symbol: evt.symbol,
        price: evt.price,
        profit: evt.profit,
        sl: evt.sl,
        tp: evt.tp,
        slChanged: evt.slChanged,
        tpChanged: evt.tpChanged,
        ticket: evt.ticket,
        batchCount: evt.batchCount,
      });
    };

    const claimKeyFor = (seq: number) => `${currentBootId ?? "legacy"}:${seq}`;

    const playIfOwner = (evt: Mt5TradeEvent) => {
      const current = soundRef.current;
      if (!isTradingSoundEventEnabled(evt.kind, current, { orderStatus: evt.orderStatus })) return;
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
      const now = Date.now();
      if (dedupeKeys.length > 0 && hasClaimedProprKey(dedupeKeys, now)) return;

      const claimKeys = (ts: number) => {
        if (dedupeKeys.length === 0) return;
        markProprKeysClaimed(dedupeKeys, ts);
        try {
          channel?.postMessage({
            type: "claimed_propr",
            keys: [...dedupeKeys],
            tabId: tabIdRef.current,
          });
        } catch {
          // ignore
        }
      };

      const soundEnabled = isTradingSoundEventEnabled(payload.kind, current, {
        orderStatus: payload.orderStatus,
      });
      const claimAndPlay = () => {
        const innerNow = Date.now();
        if (dedupeKeys.length > 0 && hasClaimedProprKey(dedupeKeys, innerNow)) return;
        claimKeys(innerNow);
        if (soundEnabled) {
          dispatchSoundPlayback(payload, current);
        }
      };

      const toastEvent: Mt5TradeEvent = { ...payload, seq: --proprSeq };
      if (immediateAction || typeof document === "undefined" || !document.hidden) {
        pushToast(toastEvent);
        claimAndPlay();
      } else if (soundEnabled) {
        window.setTimeout(claimAndPlay, 50);
      }
    };

    const onPreviewTradeToast = (e: Event) => {
      const payload = (e as CustomEvent<Mt5TradeEventPayload | undefined>).detail;
      if (!payload) return;
      pushToast({ ...payload, seq: --proprSeq });
    };

    if (mode === "demo") {
      const onDemoTradeEvent = (e: Event) => {
        const detail = (e as CustomEvent<DemoTradeEventDetail | undefined>).detail;
        if (!detail) return;
        const { event, dedupeKey, immediate, suppressSound, soundEvent } = detail;
        const current = soundRef.current;
        const now = Date.now();
        if (dedupeKey && hasClaimedDemoKey(dedupeKey, now)) return;

        const playbackEvent = soundEvent ?? event;
        const soundEnabled =
          !suppressSound &&
          isTradingSoundEventEnabled(playbackEvent.kind, current, {
            orderStatus: playbackEvent.orderStatus,
          });
        const claimAndPlay = () => {
          const innerNow = Date.now();
          if (dedupeKey && hasClaimedDemoKey(dedupeKey, innerNow)) return;
          if (dedupeKey) {
            markDemoKeyClaimed(dedupeKey, innerNow);
            try {
              channel?.postMessage({
                type: "claimed_demo",
                key: dedupeKey,
                tabId: tabIdRef.current,
              });
            } catch {
              // ignore
            }
          }
          if (soundEnabled) {
            dispatchSoundPlayback(playbackEvent, current);
          }
        };

        const toastEvent: Mt5TradeEvent = { ...event, seq: --proprSeq };
        if (immediate || typeof document === "undefined" || !document.hidden) {
          pushToast(toastEvent);
          claimAndPlay();
        } else if (soundEnabled) {
          window.setTimeout(claimAndPlay, 50);
        }
      };

      window.addEventListener(DEMO_TRADE_EVENT, onDemoTradeEvent);
      window.addEventListener("charterm:trade-toast-preview", onPreviewTradeToast);
      return () => {
        window.removeEventListener(DEMO_TRADE_EVENT, onDemoTradeEvent);
        window.removeEventListener("charterm:trade-toast-preview", onPreviewTradeToast);
        channel?.close();
      };
    }

    const onProprOrdersChanged = (e: Event) => {
      const detail = (e as CustomEvent<ProprOrdersMutationDetail | undefined>).detail;
      if (!detail) return;
      const mapped = mapProprMutationToTradeEvent(detail);
      if (!mapped) return;
      playProprEvent(mapped.event, mapped.dedupeKeys, true);
    };
    const onExnessTradeEvent = (e: Event) => {
      const detail = (e as CustomEvent<ExnessTradeEventDetail | undefined>).detail;
      if (!detail) return;
      const { event, dedupeKey } = detail;
      const current = soundRef.current;
      const now = Date.now();
      if (dedupeKey && hasClaimedDemoKey(dedupeKey, now)) return;
      markDemoKeyClaimed(dedupeKey, now);
      const soundEnabled = isTradingSoundEventEnabled(event.kind, current, {
        orderStatus: event.orderStatus,
      });
      pushToast({ ...event, seq: --proprSeq });
      if (soundEnabled) {
        dispatchSoundPlayback(event, current);
      }
    };
    window.addEventListener(EXNESS_TRADE_EVENT, onExnessTradeEvent);
    window.addEventListener(PROPR_ORDERS_CHANGED_EVENT, onProprOrdersChanged);
    window.addEventListener("charterm:trade-toast-preview", onPreviewTradeToast);

    const connectProprStream = () => {
      if (closed || proprUnsub) return;
      proprUnsub = subscribeProprStream((parsed: ProprWsEvent) => {
        if (!parsed?.type) return;
        const mapped = mapProprWsEventToTradeEvent(parsed);
        if (!mapped) return;
        playProprEvent(mapped.event, mapped.dedupeKeys, false);
      });
    };

    const ensureProprStream = async () => {
      if (closed || proprUnsub) return;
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
      if (closed || !isMt5Enabled()) return;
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

    const syncMt5 = () => {
      if (isMt5Enabled()) {
        if (!es) connect();
      } else {
        if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
        es?.close();
        es = null;
      }
    };
    const unsubscribeMt5 = subscribeMt5Enabled(syncMt5);
    syncMt5();

    return () => {
      unsubscribeMt5();
      closed = true;
      window.removeEventListener(EXNESS_TRADE_EVENT, onExnessTradeEvent);
      window.removeEventListener(PROPR_ORDERS_CHANGED_EVENT, onProprOrdersChanged);
      window.removeEventListener("charterm:trade-toast-preview", onPreviewTradeToast);
      window.removeEventListener("charterm:settings-changed", onSettingsChanged);
      es?.close();
      proprUnsub?.();
      proprUnsub = null;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      channel?.close();
    };
  }, [mode]);

  return null;
}
