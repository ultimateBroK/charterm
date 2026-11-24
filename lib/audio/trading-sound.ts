import {
  DEFAULT_TRADING_SOUND_SETTINGS,
  sanitizeTradingSoundSettings,
  type TradingSoundPack,
  type TradingSoundSettings,
  type TradingSoundVoiceLang,
  type TradingTtsEngine,
} from "@/lib/lab-settings";
import type { TradingSoundEventKind } from "@/lib/mt5/trade-events";
import {
  getBundledTradingSoundUrl,
  mapPlatformFilenameToEvent,
  playTradingVoiceCallout,
  stopNeuralTradingSpeech,
  synthesizeTradingSound,
  TRADING_SOUND_DURATIONS,
} from "./sound-packs";
import { TRADING_SOUND_EVENT_KINDS } from "@/lib/mt5/trade-events";

export type { TradingSoundEventKind };

// ── Custom Uploaded Trading Audio Clips (IndexedDB + In-Memory URL Cache) ──

const IDB_NAME = "charterm:trading-audio";
const IDB_STORE = "clips";

interface StoredTradingClip {
  kind: TradingSoundEventKind;
  name: string;
  blob: Blob;
  updatedAt: number;
}

const customClipUrls = new Map<TradingSoundEventKind, { name: string; url: string }>();
const activeAudioElements = new Map<TradingSoundEventKind, HTMLAudioElement>();
const bundledAudioElements = new Map<string, HTMLAudioElement>();
let activeVoiceTimer: number | null = null;

function openTradingClipDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: "kind" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function setCachedTradingClip(kind: TradingSoundEventKind, name: string, blob: Blob): void {
  const prev = customClipUrls.get(kind);
  if (prev) {
    try {
      URL.revokeObjectURL(prev.url);
    } catch {
      // ignore
    }
  }
  const url = URL.createObjectURL(blob);
  customClipUrls.set(kind, { name, url });
}

export async function preloadCustomTradingClips(): Promise<
  Partial<Record<TradingSoundEventKind, string>>
> {
  const db = await openTradingClipDb();
  if (!db) return {};
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).getAll();
      req.onsuccess = () => {
        const rows = (req.result as StoredTradingClip[] | undefined) ?? [];
        const names: Partial<Record<TradingSoundEventKind, string>> = {};
        for (const row of rows) {
          if (row?.kind && row?.blob instanceof Blob) {
            setCachedTradingClip(row.kind, row.name, row.blob);
            names[row.kind] = row.name;
          }
        }
        resolve(names);
      };
      req.onerror = () => resolve({});
    } catch {
      resolve({});
    }
  });
}

export async function saveCustomTradingClip(
  kind: TradingSoundEventKind,
  file: File,
): Promise<string> {
  setCachedTradingClip(kind, file.name, file);
  const db = await openTradingClipDb();
  if (!db) return file.name;
  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      const payload: StoredTradingClip = {
        kind,
        name: file.name,
        blob: file,
        updatedAt: Date.now(),
      };
      const req = tx.objectStore(IDB_STORE).put(payload);
      req.onsuccess = () => resolve(file.name);
      req.onerror = () => reject(req.error ?? new Error("Failed to save trading audio clip"));
    } catch (err) {
      reject(err);
    }
  });
}

export async function deleteCustomTradingClip(
  kind: TradingSoundEventKind,
): Promise<void> {
  const prev = customClipUrls.get(kind);
  if (prev) {
    try {
      URL.revokeObjectURL(prev.url);
    } catch {
      // ignore
    }
    customClipUrls.delete(kind);
  }
  const active = activeAudioElements.get(kind);
  if (active) {
    try {
      active.pause();
    } catch {
      // ignore
    }
    activeAudioElements.delete(kind);
  }

  const db = await openTradingClipDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).delete(kind);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearAllCustomTradingClips(): Promise<void> {
  for (const prev of customClipUrls.values()) {
    try {
      URL.revokeObjectURL(prev.url);
    } catch {
      // ignore
    }
  }
  customClipUrls.clear();
  for (const active of activeAudioElements.values()) {
    try {
      active.pause();
    } catch {
      // ignore
    }
  }
  activeAudioElements.clear();

  const db = await openTradingClipDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export interface PlatformImportResult {
  mapped: Partial<Record<TradingSoundEventKind, string>>;
  unmapped: string[];
}

/**
 * Bulk-imports multiple local audio files (e.g. from MetaTrader 5/Sounds or NinjaTrader 8/sounds),
 * auto-mapping filenames to trading events. Exact matches take precedence over generic fallbacks.
 */
export async function importPlatformAudioFiles(
  files: File[],
): Promise<PlatformImportResult> {
  const assignments = new Map<
    TradingSoundEventKind,
    { file: File; specificity: "exact" | "fallback" }
  >();
  const unmapped: string[] = [];

  for (const file of files) {
    const { kinds, specificity } = mapPlatformFilenameToEvent(file.name);
    if (kinds.length === 0) {
      unmapped.push(file.name);
      continue;
    }
    for (const kind of kinds) {
      const existing = assignments.get(kind);
      if (!existing || (existing.specificity === "fallback" && specificity === "exact")) {
        assignments.set(kind, { file, specificity });
      }
    }
  }

  const mapped: Partial<Record<TradingSoundEventKind, string>> = {};
  for (const [kind, entry] of assignments.entries()) {
    mapped[kind] = await saveCustomTradingClip(kind, entry.file);
  }

  return { mapped, unmapped };
}

// ── Shared AudioContext & Burst-Safe Playback Queue ─────────────────────

let sharedTradingAudioCtx: AudioContext | null = null;

function getTradingAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const ctor =
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!ctor) return null;
  if (!sharedTradingAudioCtx || sharedTradingAudioCtx.state === "closed") {
    sharedTradingAudioCtx = new ctor();
  }
  return sharedTradingAudioCtx;
}

export function unlockTradingAudio(): void {
  const ctx = getTradingAudioContext();
  if (ctx && ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }
}

export interface PlayTradingSoundOptions {
  volume?: number;
  pack?: TradingSoundPack;
  voiceLang?: TradingSoundVoiceLang;
  ttsEngine?: TradingTtsEngine;
  ttsVoice?: string;
  voiceAfterSound?: boolean;
  voiceIncludePrice?: boolean;
  direction?: "BUY" | "SELL";
  symbol?: string;
  price?: number;
  sl?: number;
  tp?: number;
  slChanged?: boolean;
  tpChanged?: boolean;
  ignoreCustomClip?: boolean;
}

/** Preloads the bundled studio MP3 files for a pack so live execution fires with zero delay. */
export function preloadTradingSoundPack(pack: TradingSoundPack): void {
  if (typeof window === "undefined" || typeof Audio === "undefined") return;
  for (const kind of TRADING_SOUND_EVENT_KINDS) {
    const url = getBundledTradingSoundUrl(pack, kind);
    if (!bundledAudioElements.has(url)) {
      try {
        const audio = new Audio(url);
        audio.preload = "auto";
        bundledAudioElements.set(url, audio);
      } catch {
        // ignore audio init error
      }
    }
  }
}

/** Stops any currently playing custom or bundled trading sound and cancels speech. */
export function stopAllTradingSounds(): void {
  if (activeVoiceTimer !== null && typeof window !== "undefined") {
    window.clearTimeout(activeVoiceTimer);
    activeVoiceTimer = null;
  }
  for (const audio of activeAudioElements.values()) {
    try {
      audio.pause();
      audio.currentTime = 0;
    } catch {
      // ignore
    }
  }
  for (const audio of bundledAudioElements.values()) {
    try {
      audio.pause();
      audio.currentTime = 0;
    } catch {
      // ignore
    }
  }
  stopNeuralTradingSpeech();
}

function playSynthFallback(
  kind: TradingSoundEventKind,
  clampedVol: number,
  options?: PlayTradingSoundOptions,
): boolean {
  const ctx = getTradingAudioContext();
  if (!ctx) return false;
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }

  synthesizeTradingSound(ctx, kind, options?.pack ?? "tos", {
    volume: clampedVol,
    direction: options?.direction,
    voiceLang: options?.voiceLang,
  });
  return true;
}

/**
 * Plays a trading sound cue with 3-tier priority:
 * 1) User-uploaded custom `.wav`/`.mp3` clip for `kind` (unless `ignoreCustomClip`)
 * 2) Bundled studio-recorded MP3 (`/sounds/trading/<pack>/<kind>.mp3`) + Voice TTS for `voice` pack
 * 3) Web Audio synthesizer fallback if HTMLAudio playback fails.
 */
export function playTradingSound(
  kind: TradingSoundEventKind,
  options?: PlayTradingSoundOptions,
): boolean {
  if (typeof window === "undefined") return false;
  const clampedVol = Math.max(
    0,
    Math.min(1, Number.isFinite(options?.volume) ? (options?.volume as number) : 0.8),
  );
  if (clampedVol <= 0.005) return false;

  const pack: TradingSoundPack = options?.pack ?? "tos";
  const shouldSpeakAfter = pack === "voice" || Boolean(options?.voiceAfterSound);

  /** Resolves once the sound effect HTMLAudioElement finishes playing (with safety cap). */
  const waitForAudioFinish = (
    audio: HTMLAudioElement,
    fallbackMs: number,
  ): Promise<void> =>
    new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        audio.removeEventListener("ended", done);
        audio.removeEventListener("error", done);
        window.clearTimeout(safetyTimer);
        resolve();
      };
      const safetyTimer = window.setTimeout(done, fallbackMs);
      audio.addEventListener("ended", done, { once: true });
      audio.addEventListener("error", done, { once: true });
    });

  const scheduleVoiceCallout = (delayMs: number, waitFor?: Promise<void>) => {
    if (!shouldSpeakAfter) return;
    if (activeVoiceTimer !== null) {
      window.clearTimeout(activeVoiceTimer);
      activeVoiceTimer = null;
    }
    // Prefetch neural audio immediately while the sound effect plays, then speak strictly after it ends
    playTradingVoiceCallout(kind, {
      ttsEngine: options?.ttsEngine ?? "kokoro",
      voiceLang: options?.voiceLang,
      ttsVoice: options?.ttsVoice,
      volume: clampedVol,
      symbol: options?.symbol,
      direction: options?.direction,
      price: options?.price,
      sl: options?.sl,
      tp: options?.tp,
      slChanged: options?.slChanged,
      tpChanged: options?.tpChanged,
      includePrice: options?.voiceIncludePrice !== false,
      minDelayMs: delayMs,
      waitFor,
    });
  };

  // 1) User-uploaded custom native platform `.wav`/`.mp3` clip
  if (!options?.ignoreCustomClip) {
    const custom = customClipUrls.get(kind);
    if (custom && typeof Audio !== "undefined") {
      try {
        let audio = activeAudioElements.get(kind);
        if (!audio || audio.src !== custom.url) {
          audio = new Audio(custom.url);
          activeAudioElements.set(kind, audio);
        }
        audio.volume = clampedVol;
        audio.currentTime = 0;
        const customFallbackMs =
          Number.isFinite(audio.duration) && audio.duration > 0
            ? Math.round(audio.duration * 1000) + 150
            : 2500;
        const endedPromise = shouldSpeakAfter
          ? waitForAudioFinish(audio, customFallbackMs)
          : undefined;
        const p = audio.play();
        if (p && typeof p.catch === "function") {
          void p.catch(() => {
            playSynthFallback(kind, clampedVol, options);
          });
        }
        scheduleVoiceCallout(80, endedPromise);
        return true;
      } catch {
        // fall through to bundled studio MP3
      }
    }
  }

  // 2) Bundled real studio-recorded MP3 (full-length 0.5s–2.25s)
  if (typeof Audio !== "undefined") {
    const url = getBundledTradingSoundUrl(pack, kind);
    try {
      let audio = bundledAudioElements.get(url);
      if (!audio) {
        audio = new Audio(url);
        audio.preload = "auto";
        bundledAudioElements.set(url, audio);
      }
      audio.volume = clampedVol;
      // Subtle playbackRate nuance on order_open so BUY feels slightly brighter than SELL
      audio.playbackRate =
        kind === "order_open" && options?.direction === "SELL" ? 0.94 : 1.0;
      audio.currentTime = 0;

      const durSec = TRADING_SOUND_DURATIONS[pack]?.[kind] ?? 1.2;
      const fallbackMs = Math.round((durSec + 0.25) * 1000);
      const endedPromise = shouldSpeakAfter
        ? waitForAudioFinish(audio, fallbackMs)
        : undefined;

      const p = audio.play();
      if (p && typeof p.catch === "function") {
        void p.catch(() => {
          playSynthFallback(kind, clampedVol, options);
        });
      }

      if (shouldSpeakAfter) {
        // Wait for the chime MP3 to finish completely + 80ms crisp breath gap before voice speaks
        scheduleVoiceCallout(80, endedPromise);
      }

      return true;
    } catch {
      // fall through to Web Audio synthesizer
    }
  }

  // 3) Web Audio fallback
  const played = playSynthFallback(kind, clampedVol, options);
  if (played && shouldSpeakAfter && pack !== "voice") {
    scheduleVoiceCallout(600);
  }
  return played;
}

const BURST_SPACING_MS = 450;
const MAX_QUEUED_SOUNDS = 4;
let lastQueuedAt = 0;
let pendingCount = 0;

/**
 * Plays a live trading sound with burst spacing so Close-All or multi-order
 * executions stagger cleanly instead of clipping over each other.
 */
export function enqueueTradingSound(
  kind: TradingSoundEventKind,
  options?: PlayTradingSoundOptions,
): void {
  if (typeof window === "undefined") return;
  if (pendingCount >= MAX_QUEUED_SOUNDS) return;

  const now = Date.now();
  const scheduledAt = Math.max(now, lastQueuedAt + BURST_SPACING_MS);
  const delayMs = scheduledAt - now;
  lastQueuedAt = scheduledAt;

  if (delayMs <= 10) {
    playTradingSound(kind, options);
    return;
  }

  pendingCount += 1;
  window.setTimeout(() => {
    pendingCount = Math.max(0, pendingCount - 1);
    playTradingSound(kind, options);
  }, delayMs);
}

export function isTradingSoundEventEnabled(
  kind: TradingSoundEventKind,
  rawSettings?: Partial<TradingSoundSettings> | null,
): boolean {
  const s = rawSettings
    ? sanitizeTradingSoundSettings(rawSettings)
    : DEFAULT_TRADING_SOUND_SETTINGS;
  if (!s.enabled || s.volume <= 0) return false;
  switch (kind) {
    case "order_open":
      return s.onOrderOpen;
    case "tp_hit":
      return s.onTpHit;
    case "sl_hit":
      return s.onSlHit;
    case "manual_close_profit":
      return s.onManualCloseProfit;
    case "manual_close_loss":
      return s.onManualCloseLoss;
    case "manual_close_be":
      return s.onManualCloseBe;
    case "partial_close":
      return s.onPartialClose;
    case "sl_tp_modify":
      return s.onSlTpModify;
  }
}
