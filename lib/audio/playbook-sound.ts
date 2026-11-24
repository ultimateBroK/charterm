import {
  DEFAULT_PLAYBOOK_SOUND_SETTINGS,
  sanitizePlaybookSoundSettings,
  type PlaybookSoundPack,
  type PlaybookSoundSettings,
  type TradingSoundPack,
  type TradingSoundVoiceLang,
  type TradingTtsEngine,
} from "@/lib/lab-settings";
import type { PlaybookTelemetryReport } from "@/lib/playbook";
import type { TrackedSignalStatus } from "@/lib/signals/signal-lifecycle";
import type { TradingSoundEventKind } from "@/lib/mt5/trade-events";
import {
  formatSpokenTradingPrice,
  formatSpokenTradingSymbol,
  getBundledTradingSoundUrl,
  TRADING_SOUND_DURATIONS,
  TRADING_SOUND_PACK_META,
  type TtsPlaybackStatus,
} from "./sound-packs";

export type PlaybookSoundEventKind = "signal" | "fill" | "tp1" | "tp2" | "sl";

export const PLAYBOOK_EVENT_KINDS: readonly PlaybookSoundEventKind[] = [
  "signal",
  "fill",
  "tp1",
  "tp2",
  "sl",
] as const;

export interface PlaybookSignalSnapshot {
  symbol: string;
  executionModel: string;
  trackedId: string | null;
  trackedStatus: TrackedSignalStatus | null;
  verdictStance: "buy" | "sell" | "wait" | null;
  confirmedBarTime: number | null;
}

export interface PlaybookSoundNotification {
  kind: PlaybookSoundEventKind;
  dedupKey: string;
}

export interface PlaybookSoundPackMeta {
  id: PlaybookSoundPack;
  name: string;
  tag: string;
  descVi: string;
  descEn: string;
}

export const PLAYBOOK_SOUND_PACK_META: readonly PlaybookSoundPackMeta[] = [
  ...TRADING_SOUND_PACK_META,
  {
    id: "studio",
    name: "Studio Pro",
    tag: "Bells",
    descVi: "Chuông pha lê studio sạch, vang tự nhiên cho tín hiệu Playbook.",
    descEn: "Clean resonant studio crystal chimes for Playbook alerts.",
  },
  {
    id: "meme",
    name: "Meme Pack",
    tag: "8-Bit",
    descVi: "Âm meme retro: Alert (!), Mario Coin, 8-Bit Level Up, MLG Airhorn, Sad Trombone.",
    descEn: "Classic retro meme cues: Alert (!), Mario Coin, Level Up, MLG Airhorn & Sad Trombone.",
  },
] as const;

const PLAYBOOK_TO_TRADING_EVENT: Record<PlaybookSoundEventKind, TradingSoundEventKind> = {
  signal: "sl_tp_modify",
  fill: "order_open",
  tp1: "partial_close",
  tp2: "tp_hit",
  sl: "sl_hit",
};

const MEME_DURATIONS_SEC: Record<PlaybookSoundEventKind, number> = {
  signal: 0.35,
  fill: 0.4,
  tp1: 0.5,
  tp2: 0.68,
  sl: 1.15,
};

/** Resolves the bundled studio MP3 URL for non-meme Playbook packs. */
export function getPlaybookBundledSoundUrl(
  pack: PlaybookSoundPack,
  kind: PlaybookSoundEventKind,
): string | null {
  if (pack === "meme") return null;
  const resolvedPack: TradingSoundPack = pack === "studio" ? "ctrader" : pack;
  return getBundledTradingSoundUrl(resolvedPack, PLAYBOOK_TO_TRADING_EVENT[kind]);
}

/** Returns exact duration in seconds for a Playbook pack & event. */
export function getPlaybookSoundDuration(
  pack: PlaybookSoundPack,
  kind: PlaybookSoundEventKind,
): number {
  if (pack === "meme") return MEME_DURATIONS_SEC[kind];
  const resolvedPack: TradingSoundPack = pack === "studio" ? "ctrader" : pack;
  return TRADING_SOUND_DURATIONS[resolvedPack]?.[PLAYBOOK_TO_TRADING_EVENT[kind]] ?? 1.0;
}

// ── Playbook Voice Callout Phrase & Local Neural TTS ────────────────────

export interface PlaybookVoiceContext {
  symbol?: string;
  stance?: "buy" | "sell" | "wait" | null;
  entry?: number;
  sl?: number;
  tp1?: number;
  tp2?: number;
  scoreGrade?: "A" | "B" | "C" | null;
  voiceAfterSound?: boolean;
  ttsEngine?: TradingTtsEngine;
  voiceLang?: TradingSoundVoiceLang;
  ttsVoice?: string;
  ttsSpeed?: number;
  voiceIncludePrice?: boolean;
  interrupt?: boolean;
  ignoreCustomClip?: boolean;
  onVoiceStatusChange?: (status: TtsPlaybackStatus) => void;
}

/** Builds a clear spoken Playbook signal phrase (EN or VI) with symbol, stance, and TP/SL levels. */
export function buildPlaybookVoicePhrase(
  kind: PlaybookSoundEventKind,
  ctx?: PlaybookVoiceContext,
): string {
  const lang: TradingSoundVoiceLang = ctx?.voiceLang === "vi" ? "vi" : "en";
  const includePrice = ctx?.voiceIncludePrice !== false;
  const isBuy = ctx?.stance === "buy";
  const isSell = ctx?.stance === "sell";
  const spokenSymbol = formatSpokenTradingSymbol(ctx?.symbol, lang);
  const entryStr = formatSpokenTradingPrice(ctx?.entry, lang);
  const slStr = formatSpokenTradingPrice(ctx?.sl, lang);
  const tp1Str = formatSpokenTradingPrice(ctx?.tp1, lang);
  const tp2Str = formatSpokenTradingPrice(ctx?.tp2, lang);

  const parts: string[] = [];

  if (kind === "signal") {
    const gradeTag = ctx?.scoreGrade === "A" ? (lang === "vi" ? " hạng A" : "Grade A ") : "";
    if (lang === "vi") {
      const dir = isBuy ? "Mua" : isSell ? "Bán" : "mới";
      parts.push(`Kèo ${dir}${gradeTag}`);
    } else {
      const dir = isBuy ? "buy " : isSell ? "sell " : "";
      parts.push(`${gradeTag}New ${dir}setup`.trim());
    }
    if (spokenSymbol) parts.push(spokenSymbol);
    if (includePrice) {
      if (entryStr) parts.push(lang === "vi" ? `vào lệnh ${entryStr}` : `entry ${entryStr}`);
      if (tp1Str) parts.push(lang === "vi" ? `chốt lời tại ${tp1Str}` : `TP at ${tp1Str}`);
      if (slStr) parts.push(lang === "vi" ? `cắt lỗ tại ${slStr}` : `SL at ${slStr}`);
    }
    return parts.join(", ");
  }

  if (kind === "fill") {
    if (lang === "vi") {
      const dir = isBuy ? " Mua" : isSell ? " Bán" : "";
      parts.push(`Playbook khớp lệnh${dir}`);
    } else {
      const dir = isBuy ? "buy " : isSell ? "sell " : "";
      parts.push(`Playbook ${dir}filled`.trim());
    }
    if (spokenSymbol) parts.push(spokenSymbol);
    if (includePrice && entryStr) {
      parts.push(lang === "vi" ? `tại giá ${entryStr}` : `at ${entryStr}`);
    }
    return parts.join(", ");
  }

  if (kind === "tp1") {
    parts.push(lang === "vi" ? "Chạm chốt lời 1" : "TP 1 hit");
    if (spokenSymbol) parts.push(spokenSymbol);
    if (includePrice && tp1Str) {
      parts.push(lang === "vi" ? `tại giá ${tp1Str}` : `at ${tp1Str}`);
    }
    parts.push(lang === "vi" ? "dời cắt lỗ về hòa vốn" : "move stop to breakeven");
    return parts.join(", ");
  }

  if (kind === "tp2") {
    parts.push(lang === "vi" ? "Chạm chốt lời 2" : "TP 2 full target hit");
    if (spokenSymbol) parts.push(spokenSymbol);
    if (includePrice && tp2Str) {
      parts.push(lang === "vi" ? `tại giá ${tp2Str}` : `at ${tp2Str}`);
    }
    return parts.join(", ");
  }

  // sl
  parts.push(lang === "vi" ? "Playbook chạm cắt lỗ" : "Playbook stop loss hit");
  if (spokenSymbol) parts.push(spokenSymbol);
  if (includePrice && slStr) {
    parts.push(lang === "vi" ? `tại giá ${slStr}` : `at ${slStr}`);
  }
  return parts.join(", ");
}

// ── Meme 8-Bit Synth Patterns (kept for iconic Meme Pack) ───────────────

interface ToneStep {
  freq: number;
  endFreq?: number;
  offsetSec: number;
  durationSec: number;
  type?: OscillatorType;
  gain?: number;
  detuneCents?: number;
}

const MEME_PATTERNS: Record<PlaybookSoundEventKind, ToneStep[]> = {
  // Metal Gear style "!" Alert stinger
  signal: [
    { freq: 783.99, offsetSec: 0, durationSec: 0.055, type: "square", gain: 0.55 },
    { freq: 1046.5, offsetSec: 0.045, durationSec: 0.055, type: "square", gain: 0.6 },
    { freq: 1567.98, offsetSec: 0.09, durationSec: 0.22, type: "sawtooth", gain: 0.65 },
  ],
  // Retro Mario Coin (B5 -> E6)
  fill: [
    { freq: 987.77, offsetSec: 0, durationSec: 0.075, type: "square", gain: 0.55 },
    { freq: 1318.51, offsetSec: 0.075, durationSec: 0.3, type: "square", gain: 0.6 },
  ],
  // 8-Bit Level Up power chime
  tp1: [
    { freq: 392.0, offsetSec: 0, durationSec: 0.065, type: "square", gain: 0.5 },
    { freq: 493.88, offsetSec: 0.06, durationSec: 0.065, type: "square", gain: 0.52 },
    { freq: 587.33, offsetSec: 0.12, durationSec: 0.065, type: "square", gain: 0.55 },
    { freq: 783.99, offsetSec: 0.18, durationSec: 0.065, type: "square", gain: 0.58 },
    { freq: 987.77, offsetSec: 0.24, durationSec: 0.24, type: "square", gain: 0.62 },
  ],
  // MLG Airhorn triple burst
  tp2: [
    { freq: 311.13, offsetSec: 0, durationSec: 0.09, type: "sawtooth", gain: 0.52 },
    { freq: 392.0, offsetSec: 0, durationSec: 0.09, type: "sawtooth", gain: 0.45, detuneCents: 11 },
    { freq: 311.13, offsetSec: 0.11, durationSec: 0.09, type: "sawtooth", gain: 0.52 },
    { freq: 392.0, offsetSec: 0.11, durationSec: 0.09, type: "sawtooth", gain: 0.45, detuneCents: -11 },
    { freq: 311.13, offsetSec: 0.23, durationSec: 0.42, type: "sawtooth", gain: 0.6 },
    { freq: 392.0, offsetSec: 0.23, durationSec: 0.42, type: "sawtooth", gain: 0.52, detuneCents: 12 },
    { freq: 466.16, offsetSec: 0.23, durationSec: 0.42, type: "sawtooth", gain: 0.42, detuneCents: -8 },
  ],
  // Sad Trombone ("Wah - Wah - Wah - Waaah...")
  sl: [
    { freq: 293.66, endFreq: 285.0, offsetSec: 0, durationSec: 0.2, type: "sawtooth", gain: 0.55 },
    { freq: 277.18, endFreq: 269.0, offsetSec: 0.22, durationSec: 0.2, type: "sawtooth", gain: 0.55 },
    { freq: 261.63, endFreq: 254.0, offsetSec: 0.44, durationSec: 0.2, type: "sawtooth", gain: 0.55 },
    { freq: 246.94, endFreq: 208.0, offsetSec: 0.66, durationSec: 0.46, type: "sawtooth", gain: 0.6 },
  ],
};

// ── Custom Uploaded Audio Clips (IndexedDB + In-Memory URL Cache) ───────

const IDB_NAME = "charterm:playbook-audio";
const IDB_STORE = "clips";

interface StoredAudioClip {
  kind: PlaybookSoundEventKind;
  name: string;
  blob: Blob;
  updatedAt: number;
}

const customClipUrls = new Map<PlaybookSoundEventKind, { name: string; url: string }>();
const activeAudioElements = new Map<PlaybookSoundEventKind, HTMLAudioElement>();
const bundledPlaybookElements = new Map<string, HTMLAudioElement>();
const playbookVoiceCache = new Map<string, string>();
let activePlaybookVoiceAudio: HTMLAudioElement | null = null;
let playbookVoiceGen = 0;

function openClipDb(): Promise<IDBDatabase | null> {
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

function setCachedClip(kind: PlaybookSoundEventKind, name: string, blob: Blob): void {
  const prev = customClipUrls.get(kind);
  if (prev) {
    try {
      URL.revokeObjectURL(prev.url);
    } catch {
      /* ignore */
    }
  }
  const url = URL.createObjectURL(blob);
  customClipUrls.set(kind, { name, url });
}

export async function preloadCustomPlaybookClips(): Promise<Partial<Record<PlaybookSoundEventKind, string>>> {
  const db = await openClipDb();
  if (!db) return {};
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readonly");
      const store = tx.objectStore(IDB_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as StoredAudioClip[] | undefined) ?? [];
        const names: Partial<Record<PlaybookSoundEventKind, string>> = {};
        for (const row of rows) {
          if (row?.kind && row?.blob instanceof Blob) {
            setCachedClip(row.kind, row.name, row.blob);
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

export async function saveCustomPlaybookClip(
  kind: PlaybookSoundEventKind,
  file: File,
): Promise<string> {
  setCachedClip(kind, file.name, file);
  const db = await openClipDb();
  if (!db) return file.name;
  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      const store = tx.objectStore(IDB_STORE);
      const payload: StoredAudioClip = {
        kind,
        name: file.name,
        blob: file,
        updatedAt: Date.now(),
      };
      const req = store.put(payload);
      req.onsuccess = () => resolve(file.name);
      req.onerror = () => reject(req.error ?? new Error("Failed to save audio clip"));
    } catch (err) {
      reject(err);
    }
  });
}

export async function deleteCustomPlaybookClip(kind: PlaybookSoundEventKind): Promise<void> {
  const prev = customClipUrls.get(kind);
  if (prev) {
    try {
      URL.revokeObjectURL(prev.url);
    } catch {
      /* ignore */
    }
    customClipUrls.delete(kind);
  }
  const active = activeAudioElements.get(kind);
  if (active) {
    try {
      active.pause();
    } catch {
      /* ignore */
    }
    activeAudioElements.delete(kind);
  }

  const db = await openClipDb();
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

// ── Web Audio + Bundled Studio MP3 + Local Neural TTS Playback ──────────

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const ctor =
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!ctor) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
    sharedAudioCtx = new ctor();
  }
  return sharedAudioCtx;
}

export function unlockPlaybookAudio(): void {
  const ctx = getAudioContext();
  if (ctx && ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }
}

export function preloadPlaybookSoundPack(pack: PlaybookSoundPack): void {
  if (typeof window === "undefined" || typeof Audio === "undefined") return;
  if (pack === "meme") return;
  for (const kind of PLAYBOOK_EVENT_KINDS) {
    const url = getPlaybookBundledSoundUrl(pack, kind);
    if (url && !bundledPlaybookElements.has(url)) {
      try {
        const audio = new Audio(url);
        audio.preload = "auto";
        bundledPlaybookElements.set(url, audio);
      } catch {
        // ignore
      }
    }
  }
}

export function stopAllPlaybookSounds(): void {
  playbookVoiceGen += 1;
  for (const a of activeAudioElements.values()) {
    try {
      a.pause();
      a.currentTime = 0;
    } catch {}
  }
  for (const a of bundledPlaybookElements.values()) {
    try {
      a.pause();
      a.currentTime = 0;
    } catch {}
  }
  if (activePlaybookVoiceAudio) {
    try {
      activePlaybookVoiceAudio.pause();
      activePlaybookVoiceAudio.currentTime = 0;
    } catch {}
  }
  if (typeof window !== "undefined" && typeof window.speechSynthesis !== "undefined") {
    try {
      window.speechSynthesis.cancel();
    } catch {}
  }
}

function waitForAudioEnd(audio: HTMLAudioElement, fallbackMs: number): Promise<void> {
  return new Promise<void>((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      audio.removeEventListener("ended", done);
      audio.removeEventListener("error", done);
      audio.removeEventListener("pause", done);
      window.clearTimeout(timer);
      resolve();
    };
    const timer = window.setTimeout(done, fallbackMs);
    audio.addEventListener("ended", done, { once: true });
    audio.addEventListener("error", done, { once: true });
    audio.addEventListener("pause", done, { once: true });
  });
}

function speakPlaybookBrowser(
  text: string,
  lang: TradingSoundVoiceLang,
  speed: number,
  vol: number,
): Promise<void> {
  if (typeof window === "undefined" || typeof window.speechSynthesis === "undefined") {
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve();
    };
    const timer = window.setTimeout(done, 7000);
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang === "vi" ? "vi-VN" : "en-US";
      utter.rate = speed;
      utter.volume = Math.max(0.1, Math.min(1, vol));
      utter.onend = done;
      utter.onerror = done;
      window.speechSynthesis.speak(utter);
    } catch {
      done();
    }
  });
}

function speakPlaybookNeuralAfter(
  kind: PlaybookSoundEventKind,
  clampedVol: number,
  ctx: PlaybookVoiceContext,
  waitFor: Promise<void>,
): Promise<void> {
  if (typeof window === "undefined") return waitFor;
  const text = buildPlaybookVoicePhrase(kind, ctx);
  if (!text) return waitFor;

  const lang: TradingSoundVoiceLang = ctx.voiceLang === "vi" ? "vi" : "en";
  const engine: TradingTtsEngine = ctx.ttsEngine ?? "kokoro";
  const speed =
    typeof ctx.ttsSpeed === "number" && Number.isFinite(ctx.ttsSpeed)
      ? Math.max(0.85, Math.min(1.3, Number(ctx.ttsSpeed.toFixed(2))))
      : 1.05;
  const voice = ctx.ttsVoice || (lang === "vi" ? "vi_VN-vais1000-medium" : "af_heart");
  const gen = ++playbookVoiceGen;
  const notify = (s: TtsPlaybackStatus) => {
    try {
      ctx.onVoiceStatusChange?.(s);
    } catch {}
  };

  const gate = waitFor.then(
    () => new Promise<void>((r) => window.setTimeout(r, 80)),
  );

  if (engine === "browser" || typeof fetch === "undefined" || typeof Audio === "undefined") {
    return gate.then(() => {
      if (gen !== playbookVoiceGen) return;
      notify("speaking");
      return speakPlaybookBrowser(text, lang, speed, clampedVol).finally(() => {
        if (gen === playbookVoiceGen) notify("idle");
      });
    });
  }

  const cacheKey = `${lang}|${voice}|${speed}|${text}`;
  const playBlob = (blobUrl: string): Promise<void> =>
    gate.then(() => {
      if (gen !== playbookVoiceGen) return;
      return new Promise<void>((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          if (gen === playbookVoiceGen) notify("idle");
          resolve();
        };
        const safety = window.setTimeout(finish, 9000);
        try {
          if (activePlaybookVoiceAudio) activePlaybookVoiceAudio.pause();
          const audio = new Audio(blobUrl);
          activePlaybookVoiceAudio = audio;
          audio.volume = clampedVol;
          audio.currentTime = 0;
          notify("speaking");
          const onEnd = () => {
            window.clearTimeout(safety);
            audio.removeEventListener("ended", onEnd);
            audio.removeEventListener("error", onEnd);
            finish();
          };
          audio.addEventListener("ended", onEnd, { once: true });
          audio.addEventListener("error", onEnd, { once: true });
          const p = audio.play();
          if (p && typeof p.catch === "function") {
            void p.catch(() => {
              window.clearTimeout(safety);
              if (gen === playbookVoiceGen) {
                void speakPlaybookBrowser(text, lang, speed, clampedVol).finally(finish);
              } else {
                finish();
              }
            });
          }
        } catch {
          window.clearTimeout(safety);
          if (gen === playbookVoiceGen) {
            void speakPlaybookBrowser(text, lang, speed, clampedVol).finally(finish);
          } else {
            finish();
          }
        }
      });
    });

  const cached = playbookVoiceCache.get(cacheKey);
  if (cached) {
    playbookVoiceCache.delete(cacheKey);
    playbookVoiceCache.set(cacheKey, cached);
    return playBlob(cached);
  }

  notify("loading");
  const params = new URLSearchParams({
    text,
    engine: "kokoro",
    lang,
    voice,
    speed: String(speed),
  });

  return fetch(`/api/audio/tts?${params.toString()}`)
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      playbookVoiceCache.set(cacheKey, blobUrl);
      if (playbookVoiceCache.size > 48) {
        const oldest = playbookVoiceCache.keys().next().value;
        if (oldest !== undefined) {
          const oldUrl = playbookVoiceCache.get(oldest);
          playbookVoiceCache.delete(oldest);
          if (oldUrl) {
            try {
              URL.revokeObjectURL(oldUrl);
            } catch {}
          }
        }
      }
      return playBlob(blobUrl);
    })
    .catch(() =>
      gate.then(() => {
        if (gen !== playbookVoiceGen) return;
        notify("speaking");
        return speakPlaybookBrowser(text, lang, speed, clampedVol).finally(() => {
          if (gen === playbookVoiceGen) notify("idle");
        });
      }),
    );
}

function playMemeSynth(kind: PlaybookSoundEventKind, clampedVol: number): Promise<void> {
  const ctx = getAudioContext();
  if (!ctx) return Promise.resolve();
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }

  const steps = MEME_PATTERNS[kind];
  const now = ctx.currentTime + 0.015;
  const masterPeak = 0.28 * clampedVol;

  let outputNode: AudioNode = ctx.destination;
  if (typeof ctx.createBiquadFilter === "function") {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(kind === "sl" ? 1600 : 2800, now);
    filter.connect(ctx.destination);
    outputNode = filter;
  }

  let maxEndSec = 0.35;
  for (const step of steps) {
    const startAt = now + step.offsetSec;
    const stopAt = startAt + step.durationSec;
    maxEndSec = Math.max(maxEndSec, step.offsetSec + step.durationSec);
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();
    const peak = masterPeak * (step.gain ?? 1);

    osc.type = step.type ?? "sine";
    osc.frequency.setValueAtTime(step.freq, startAt);
    if (step.endFreq && step.endFreq > 0) {
      osc.frequency.exponentialRampToValueAtTime(step.endFreq, stopAt);
    }
    if (step.detuneCents) {
      osc.detune.setValueAtTime(step.detuneCents, startAt);
    }

    gainNode.gain.setValueAtTime(0.0001, startAt);
    gainNode.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), startAt + 0.014);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, stopAt);

    osc.connect(gainNode);
    gainNode.connect(outputNode);
    osc.start(startAt);
    osc.stop(stopAt + 0.02);
  }

  return new Promise<void>((r) => window.setTimeout(r, Math.round(maxEndSec * 1000)));
}

/**
 * Plays a Playbook notification sound and returns a Promise resolving after chime (+ optional voice) finishes:
 * 1) Custom uploaded clip for `kind` (unless `ignoreCustomClip`)
 * 2) Bundled studio MP3 for Studio Pro & all 7 platform packs (`tos`, `mt5`, `ctrader`, `bloomberg`, `binance`, `robinhood`, `voice`)
 * 3) Retro 8-bit synth for `meme` pack (or fallback).
 */
export function playPlaybookSound(
  kind: PlaybookSoundEventKind,
  volume = 1,
  pack: PlaybookSoundPack = "meme",
  context?: PlaybookVoiceContext,
): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  const clampedVol = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 1));
  if (clampedVol <= 0.005) return Promise.resolve();

  if (context?.interrupt) {
    stopAllPlaybookSounds();
  }

  const shouldSpeakAfter = pack === "voice" || Boolean(context?.voiceAfterSound);
  const attachVoice = (chimeDone: Promise<void>): Promise<void> =>
    shouldSpeakAfter && context
      ? speakPlaybookNeuralAfter(kind, clampedVol, context, chimeDone)
      : chimeDone;

  // 1) User-uploaded custom clip
  if (!context?.ignoreCustomClip) {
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
        const fallbackMs =
          Number.isFinite(audio.duration) && audio.duration > 0
            ? Math.round(audio.duration * 1000) + 150
            : 2500;
        const done = waitForAudioEnd(audio, fallbackMs);
        void audio.play().catch(() => {});
        return attachVoice(done);
      } catch {
        // fall through
      }
    }
  }

  // 2) Bundled real studio MP3 (for Studio Pro & all 7 trading platform packs)
  const mp3Url = getPlaybookBundledSoundUrl(pack, kind);
  if (mp3Url && typeof Audio !== "undefined") {
    try {
      let audio = bundledPlaybookElements.get(mp3Url);
      if (!audio) {
        audio = new Audio(mp3Url);
        audio.preload = "auto";
        bundledPlaybookElements.set(mp3Url, audio);
      }
      audio.volume = clampedVol;
      audio.currentTime = 0;
      const durSec = getPlaybookSoundDuration(pack, kind);
      const done = waitForAudioEnd(audio, Math.round((durSec + 0.25) * 1000));
      const p = audio.play();
      if (p && typeof p.catch === "function") {
        void p.catch(() => {
          void playMemeSynth(kind, clampedVol);
        });
      }
      return attachVoice(done);
    } catch {
      // fall through to synth
    }
  }

  // 3) Classic 8-bit Meme Pack synth
  return attachVoice(playMemeSynth(kind, clampedVol));
}

export function isPlaybookSoundEventEnabled(
  kind: PlaybookSoundEventKind,
  rawSettings?: PlaybookSoundSettings | null,
): boolean {
  const s = rawSettings ? sanitizePlaybookSoundSettings(rawSettings) : DEFAULT_PLAYBOOK_SOUND_SETTINGS;
  if (!s.enabled || s.volume <= 0) return false;
  switch (kind) {
    case "signal":
      return s.onSignal;
    case "fill":
      return s.onFill;
    case "tp1":
      return s.onTp1;
    case "tp2":
      return s.onTp2;
    case "sl":
      return s.onSl;
  }
}

export function snapshotFromPlaybookReport(
  report: PlaybookTelemetryReport | null | undefined,
): PlaybookSignalSnapshot | null {
  if (!report) return null;
  const tracked = report.trackedSignal ?? null;
  return {
    symbol: report.symbol,
    executionModel: report.executionModel,
    trackedId: tracked?.id ?? null,
    trackedStatus: tracked?.status ?? null,
    verdictStance: report.topVerdict?.stance ?? null,
    confirmedBarTime: tracked?.confirmedBarTime ?? report.confirmedBarTime ?? null,
  };
}

/**
 * Resolves Playbook lifecycle sound alerts across live updates.
 * Returns [] on initial mount or symbol/model switches so navigation never misfires chimes.
 */
export function detectPlaybookSoundEvents(
  prev: PlaybookSignalSnapshot | null,
  next: PlaybookSignalSnapshot | null,
): PlaybookSoundNotification[] {
  if (!prev || !next) return [];
  if (prev.symbol !== next.symbol || prev.executionModel !== next.executionModel) {
    return [];
  }

  const out: PlaybookSoundNotification[] = [];

  if (next.trackedId && next.trackedId !== prev.trackedId) {
    const isFreshLiveSetup =
      next.trackedStatus === "PENDING" ||
      next.trackedStatus === "ACTIVE" ||
      next.trackedStatus === "TP1_HIT";
    if (isFreshLiveSetup) {
      out.push({ kind: "signal", dedupKey: `signal:${next.trackedId}` });
      if (next.trackedStatus === "ACTIVE") {
        out.push({ kind: "fill", dedupKey: `fill:${next.trackedId}` });
      } else if (next.trackedStatus === "TP1_HIT") {
        out.push({ kind: "tp1", dedupKey: `tp1:${next.trackedId}` });
      }
      return out;
    }
  }

  if (next.trackedId && next.trackedId === prev.trackedId && next.trackedStatus !== prev.trackedStatus) {
    if (next.trackedStatus === "ACTIVE" && prev.trackedStatus === "PENDING") {
      out.push({ kind: "fill", dedupKey: `fill:${next.trackedId}` });
    } else if (next.trackedStatus === "TP1_HIT") {
      out.push({ kind: "tp1", dedupKey: `tp1:${next.trackedId}` });
    } else if (next.trackedStatus === "TP2_HIT") {
      out.push({ kind: "tp2", dedupKey: `tp2:${next.trackedId}` });
    } else if (next.trackedStatus === "SL_HIT") {
      out.push({ kind: "sl", dedupKey: `sl:${next.trackedId}` });
    }
    return out;
  }

  if (!next.trackedId && next.verdictStance && next.verdictStance !== "wait") {
    const becameActionable = prev.verdictStance === "wait" || prev.verdictStance !== next.verdictStance;
    const newBarSignal = next.confirmedBarTime != null && prev.confirmedBarTime !== next.confirmedBarTime;
    if (becameActionable || newBarSignal) {
      const barKey = next.confirmedBarTime ?? Date.now();
      out.push({ kind: "signal", dedupKey: `verdict:${next.symbol}:${next.verdictStance}:${barKey}` });
    }
  }

  return out;
}
