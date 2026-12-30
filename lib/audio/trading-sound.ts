import {
  DEFAULT_TRADING_SOUND_SETTINGS,
  sanitizeTradingSoundSettings,
  type TradingSoundPack,
  type TradingSoundSettings,
  type TradingSoundVoiceLang,
  type TradingTtsEngine,
} from "@/lib/lab-settings";
import {
  TRADING_SOUND_EVENT_KINDS,
  type TradeOrderStatus,
  type TradeOrderType,
  type TradingSoundEventKind,
} from "@/lib/mt5/trade-events";
import {
  getBundledTradingSoundUrl,
  mapPlatformFilenameToEvent,
  playTradingVoiceCallout,
  stopNeuralTradingSpeech,
  synthesizeTradingSound,
  TRADING_SOUND_DURATIONS,
  type TtsPlaybackStatus,
} from "./sound-packs";
import {
  evictMasterAudioBuffer,
  getCachedMasterAudioBuffer,
  getSharedAudioContext,
  loadMasterAudioBuffer,
  playMasterAudioBuffer,
  stopTrackedSources,
  unlockSharedAudio,
} from "./audio-master";

export type { TradingSoundEventKind, TtsPlaybackStatus };

// Custom uploaded trading audio clips (IndexedDB + in-memory URL cache)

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
const activeBufferSources = new Set<AudioBufferSourceNode>();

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
    evictMasterAudioBuffer(prev.url);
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
    evictMasterAudioBuffer(prev.url);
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
    evictMasterAudioBuffer(prev.url);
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

// Shared AudioContext and playback controls

export function unlockTradingAudio(): void {
  unlockSharedAudio(bundledAudioElements.keys());
}

export interface PlayTradingSoundOptions {
  volume?: number;
  pack?: TradingSoundPack;
  voiceLang?: TradingSoundVoiceLang;
  ttsEngine?: TradingTtsEngine;
  ttsVoice?: string;
  ttsSpeed?: number;
  voiceAfterSound?: boolean;
  voiceIncludePrice?: boolean;
  voiceIncludeProfit?: boolean;
  voiceAnnounceOrderType?: boolean;
  direction?: "BUY" | "SELL";
  orderType?: TradeOrderType;
  orderStatus?: TradeOrderStatus;
  symbol?: string;
  price?: number;
  profit?: number;
  sl?: number;
  tp?: number;
  slChanged?: boolean;
  tpChanged?: boolean;
  ticket?: number;
  batchCount?: number;
  ignoreCustomClip?: boolean;
  /** Stop any currently playing chime/voice before playing (true for manual previews). */
  interrupt?: boolean;
  onVoiceStatusChange?: (status: TtsPlaybackStatus) => void;
}

export function preloadTradingSoundPack(pack: TradingSoundPack): void {
  if (typeof window === "undefined" || typeof Audio === "undefined") return;
  const ctx = getSharedAudioContext();
  for (const kind of TRADING_SOUND_EVENT_KINDS) {
    const url = getBundledTradingSoundUrl(pack, kind);
    if (!bundledAudioElements.has(url)) {
      try {
        const audio = new Audio(url);
        audio.preload = "auto";
        bundledAudioElements.set(url, audio);
      } catch {
        // ignore
      }
    }
    if (ctx && ctx.state === "running" && !getCachedMasterAudioBuffer(url)) {
      void loadMasterAudioBuffer(url);
    }
  }
}

function pauseActiveSoundsOnly(): void {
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
  stopTrackedSources(activeBufferSources);
  stopNeuralTradingSpeech();
}

// Split two-lane playback: instant throttled chime + immediate last-write-wins voice

const CHIME_MIN_INTERVAL_MS = 100;
const EVENT_DEDUP_WINDOW_MS = 400;

let lastChimeAt = 0;
let activeVoicePriority: "high" | "normal" | null = null;
let voiceGeneration = 0;
const recentEventDedup = new Map<string, number>();

function isHighPriorityTradeSound(kind: TradingSoundEventKind): boolean {
  return kind === "tp_hit" || kind === "sl_hit";
}

/** Stops all active trading sounds, cancels speech, and clears pending chime/voice state. */
export function stopAllTradingSounds(): void {
  voiceGeneration += 1;
  activeVoicePriority = null;
  lastChimeAt = 0;
  recentEventDedup.clear();
  pauseActiveSoundsOnly();
}

function playSynthFallback(
  kind: TradingSoundEventKind,
  clampedVol: number,
  options?: PlayTradingSoundOptions,
): boolean {
  const ctx = getSharedAudioContext();
  if (!ctx) return false;
  const invokeSynth = () => {
    synthesizeTradingSound(ctx, kind, options?.pack ?? "tos", {
      volume: clampedVol,
      direction: options?.direction,
      voiceLang: options?.voiceLang,
    });
  };
  if (ctx.state === "suspended") {
    void ctx
      .resume()
      .then(() => {
        if (ctx.state === "running") invokeSynth();
      })
      .catch(() => {});
    return true;
  }
  invokeSynth();
  return true;
}

function waitForAudioFinish(
  audio: HTMLAudioElement,
  fallbackMs: number,
): Promise<void> {
  return new Promise<void>((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      audio.removeEventListener("ended", done);
      audio.removeEventListener("error", done);
      audio.removeEventListener("pause", done);
      window.clearTimeout(safetyTimer);
      resolve();
    };
    const safetyTimer = window.setTimeout(done, fallbackMs);
    audio.addEventListener("ended", done, { once: true });
    audio.addEventListener("error", done, { once: true });
    audio.addEventListener("pause", done, { once: true });
  });
}

function playCustomViaHtmlAudio(
  kind: TradingSoundEventKind,
  url: string,
  clampedVol: number,
  options?: PlayTradingSoundOptions,
): Promise<void> {
  if (typeof Audio === "undefined") {
    playSynthFallback(kind, clampedVol, options);
    return Promise.resolve();
  }
  let audio = activeAudioElements.get(kind);
  if (!audio || audio.src !== url) {
    audio = new Audio(url);
    activeAudioElements.set(kind, audio);
  }
  audio.volume = clampedVol;
  audio.playbackRate = 1;
  audio.currentTime = 0;
  const customFallbackMs =
    Number.isFinite(audio.duration) && audio.duration > 0
      ? Math.round(audio.duration * 1000) + 150
      : 2500;
  const endedPromise = waitForAudioFinish(audio, customFallbackMs);
  const p = audio.play();
  if (p && typeof p.catch === "function") {
    void p.catch(() => {
      playSynthFallback(kind, clampedVol, options);
    });
  }
  return endedPromise;
}

function playBundledViaHtmlAudio(
  url: string,
  clampedVol: number,
  pack: TradingSoundPack,
  kind: TradingSoundEventKind,
  options?: PlayTradingSoundOptions,
): Promise<void> {
  if (typeof Audio === "undefined") {
    playSynthFallback(kind, clampedVol, options);
    return Promise.resolve();
  }
  let audio = bundledAudioElements.get(url);
  if (!audio) {
    audio = new Audio(url);
    audio.preload = "auto";
    bundledAudioElements.set(url, audio);
  }
  audio.volume = clampedVol;
  audio.playbackRate = 1;
  audio.currentTime = 0;

  const durSec = TRADING_SOUND_DURATIONS[pack]?.[kind] ?? 1.2;
  const fallbackMs = Math.round((durSec + 0.25) * 1000);
  return new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    const htmlWait = waitForAudioFinish(audio!, fallbackMs);
    const p = audio!.play();
    if (p && typeof p.then === "function") {
      p.then(() => {
        void htmlWait.then(finish);
      }).catch(() => {
        void loadMasterAudioBuffer(url)
          .then((buf) =>
            buf
              ? playMasterAudioBuffer(buf, {
                  volume: clampedVol,
                  bus: "chime",
                  trackSet: activeBufferSources,
                })
              : false,
          )
          .then((ok) => {
            if (!ok) playSynthFallback(kind, clampedVol, options);
            finish();
          })
          .catch(() => {
            playSynthFallback(kind, clampedVol, options);
            finish();
          });
      });
    } else {
      void htmlWait.then(finish);
    }
  });
}

function playTradingChimeOnly(
  kind: TradingSoundEventKind,
  clampedVol: number,
  pack: TradingSoundPack,
  options?: PlayTradingSoundOptions,
): { waitFor?: Promise<void>; isSynthFallback: boolean } {
  const ctx = getSharedAudioContext();

  // 1) User-uploaded custom native platform `.wav`/`.mp3` clip
  if (!options?.ignoreCustomClip) {
    const custom = customClipUrls.get(kind);
    if (custom) {
      if (ctx && ctx.state === "running") {
        const masterCustom = loadMasterAudioBuffer(custom.url).then(async (buf) => {
          if (buf) {
            const ok = await playMasterAudioBuffer(buf, {
              volume: clampedVol,
              bus: "chime",
              trackSet: activeBufferSources,
            });
            if (ok) return;
          }
          await playCustomViaHtmlAudio(kind, custom.url, clampedVol, options);
        });
        return { waitFor: masterCustom, isSynthFallback: false };
      }
      if (typeof Audio !== "undefined") {
        try {
          return {
            waitFor: playCustomViaHtmlAudio(kind, custom.url, clampedVol, options),
            isSynthFallback: false,
          };
        } catch {
          // fall through to bundled studio MP3
        }
      }
    }
  }

  // 2) Bundled real studio-recorded MP3 (native 1.0 rate for all directions & packs)
  const url = getBundledTradingSoundUrl(pack, kind);
  const cachedBuffer = getCachedMasterAudioBuffer(url);

  if (cachedBuffer && ctx && ctx.state === "running") {
    const playedPromise = playMasterAudioBuffer(cachedBuffer, {
      volume: clampedVol,
      bus: "chime",
      trackSet: activeBufferSources,
    }).then(() => undefined);
    return { waitFor: playedPromise, isSynthFallback: false };
  }

  if (ctx && ctx.state === "running") {
    const masteredPromise = loadMasterAudioBuffer(url).then(async (buf) => {
      if (buf) {
        const ok = await playMasterAudioBuffer(buf, {
          volume: clampedVol,
          bus: "chime",
          trackSet: activeBufferSources,
        });
        if (ok) return;
      }
      await playBundledViaHtmlAudio(url, clampedVol, pack, kind, options);
    });
    return { waitFor: masteredPromise, isSynthFallback: false };
  }

  if (typeof Audio !== "undefined") {
    try {
      return {
        waitFor: playBundledViaHtmlAudio(url, clampedVol, pack, kind, options),
        isSynthFallback: false,
      };
    } catch {
      // fall through to Web Audio fallback
    }
  }

  // 3) Compact Web Audio fallback
  const played = playSynthFallback(kind, clampedVol, options);
  return { waitFor: undefined, isSynthFallback: played };
}

function invokeTradingVoice(
  kind: TradingSoundEventKind,
  clampedVol: number,
  options: PlayTradingSoundOptions | undefined,
  delayMs: number,
  waitFor?: Promise<void>,
): Promise<void> {
  return playTradingVoiceCallout(kind, {
    ttsEngine: options?.ttsEngine ?? "kokoro",
    voiceLang: options?.voiceLang,
    ttsVoice: options?.ttsVoice,
    ttsSpeed: options?.ttsSpeed,
    volume: clampedVol,
    symbol: options?.symbol,
    direction: options?.direction,
    orderType: options?.orderType,
    orderStatus: options?.orderStatus,
    price: options?.price,
    profit: options?.profit,
    sl: options?.sl,
    tp: options?.tp,
    slChanged: options?.slChanged,
    tpChanged: options?.tpChanged,
    includePrice: options?.voiceIncludePrice !== false,
    includeProfit: options?.voiceIncludeProfit !== false,
    announceOrderType: options?.voiceAnnounceOrderType !== false,
    batchCount: options?.batchCount,
    minDelayMs: delayMs,
    waitFor,
    onStatusChange: options?.onVoiceStatusChange,
  });
}

/**
 * Plays a single trading sound cue and resolves when BOTH the sound effect AND
 * optional trailing Neural TTS voice finish playing.
 */
export function playTradingSound(
  kind: TradingSoundEventKind,
  options?: PlayTradingSoundOptions,
): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  const clampedVol = Math.max(
    0,
    Math.min(1, Number.isFinite(options?.volume) ? (options?.volume as number) : 1),
  );
  if (clampedVol <= 0.005) return Promise.resolve();

  if (options?.interrupt) {
    pauseActiveSoundsOnly();
  }

  const pack: TradingSoundPack = options?.pack ?? "tos";
  const shouldSpeakAfter = pack === "voice" || Boolean(options?.voiceAfterSound);
  const chime = playTradingChimeOnly(kind, clampedVol, pack, options);
  if (!shouldSpeakAfter) {
    return chime.waitFor ?? Promise.resolve();
  }
  if (chime.isSynthFallback) {
    return invokeTradingVoice(kind, clampedVol, options, 450);
  }
  if (!chime.waitFor) {
    return Promise.resolve();
  }
  return invokeTradingVoice(kind, clampedVol, options, 80, chime.waitFor);
}

function playLatestVoice(
  kind: TradingSoundEventKind,
  clampedVol: number,
  options: PlayTradingSoundOptions,
): void {
  const incomingHigh = isHighPriorityTradeSound(kind);
  // Protect an active TP/SL voice callout from being cut off by lower-priority events.
  if (activeVoicePriority === "high" && !incomingHigh) {
    return;
  }

  // Last-write-wins: abort stale TTS fetch & stop any currently speaking lower-priority voice.
  stopNeuralTradingSpeech();
  const gen = ++voiceGeneration;
  activeVoicePriority = incomingHigh ? "high" : "normal";

  void invokeTradingVoice(kind, clampedVol, options, 0).finally(() => {
    if (gen === voiceGeneration) {
      activeVoicePriority = null;
    }
  });
}

/**
 * Plays live trade notifications on two independent lanes:
 * - Chime fires immediately (throttled to 100ms to prevent clipping; TP/SL bypasses throttle).
 * - Voice starts immediately (last-write-wins: aborts stale TTS fetch and stops older speech),
 *   without letting lower-priority events interrupt active TP/SL callouts.
 */
export function enqueueTradingSound(
  kind: TradingSoundEventKind,
  options?: PlayTradingSoundOptions,
): void {
  if (typeof window === "undefined") return;
  const clampedVol = Math.max(
    0,
    Math.min(1, Number.isFinite(options?.volume) ? (options?.volume as number) : 1),
  );
  if (clampedVol <= 0.005) return;

  const now = Date.now();
  const dedupKey = `${kind}:${options?.orderStatus ?? ""}:${options?.ticket ?? ""}:${options?.symbol ?? ""}`;
  const prevAt = recentEventDedup.get(dedupKey);
  if (prevAt !== undefined && now - prevAt < EVENT_DEDUP_WINDOW_MS) {
    return;
  }
  recentEventDedup.set(dedupKey, now);
  if (recentEventDedup.size > 64) {
    for (const [k, ts] of recentEventDedup.entries()) {
      if (now - ts >= EVENT_DEDUP_WINDOW_MS) recentEventDedup.delete(k);
    }
  }

  const pack: TradingSoundPack = options?.pack ?? "tos";
  const highPriority = isHighPriorityTradeSound(kind);

  // Lane 1: instant chime (never blocked by voice / TTS synthesis)
  if (highPriority || now - lastChimeAt >= CHIME_MIN_INTERVAL_MS) {
    lastChimeAt = now;
    playTradingChimeOnly(kind, clampedVol, pack, options);
  }

  // Lane 2: immediate last-write-wins voice
  const shouldSpeakAfter = pack === "voice" || Boolean(options?.voiceAfterSound);
  if (shouldSpeakAfter) {
    playLatestVoice(kind, clampedVol, options ?? {});
  }
}

export function isTradingSoundEventEnabled(
  kind: TradingSoundEventKind,
  rawSettings?: Partial<TradingSoundSettings> | null,
  options?: { orderStatus?: TradeOrderStatus },
): boolean {
  const s = rawSettings
    ? sanitizeTradingSoundSettings(rawSettings)
    : DEFAULT_TRADING_SOUND_SETTINGS;
  if (!s.enabled || s.volume <= 0) return false;
  if (
    (options?.orderStatus === "open" || options?.orderStatus === "cancelled") &&
    !s.onPendingOrder
  ) {
    return false;
  }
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
