import {
  DEFAULT_PLAYBOOK_SOUND_SETTINGS,
  sanitizePlaybookSoundSettings,
  type PlaybookSoundPack,
  type PlaybookSoundSettings,
} from "@/lib/lab-settings";
import type { PlaybookTelemetryReport } from "@/lib/playbook";
import type { TrackedSignalStatus } from "@/lib/signals/signal-lifecycle";

export type PlaybookSoundEventKind = "signal" | "fill" | "tp1" | "tp2" | "sl";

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

interface ToneStep {
  freq: number;
  endFreq?: number;
  offsetSec: number;
  durationSec: number;
  type?: OscillatorType;
  gain?: number;
  detuneCents?: number;
}

const STUDIO_PATTERNS: Record<PlaybookSoundEventKind, ToneStep[]> = {
  signal: [
    { freq: 659.25, offsetSec: 0, durationSec: 0.14, type: "sine", gain: 0.9 },
    { freq: 987.77, offsetSec: 0.11, durationSec: 0.24, type: "triangle", gain: 0.85 },
  ],
  fill: [
    { freq: 587.33, offsetSec: 0, durationSec: 0.09, type: "triangle", gain: 0.95 },
    { freq: 880.0, offsetSec: 0.09, durationSec: 0.18, type: "sine", gain: 1.0 },
  ],
  tp1: [
    { freq: 523.25, offsetSec: 0, durationSec: 0.1, type: "sine", gain: 0.85 },
    { freq: 659.25, offsetSec: 0.08, durationSec: 0.1, type: "sine", gain: 0.9 },
    { freq: 783.99, offsetSec: 0.16, durationSec: 0.24, type: "triangle", gain: 1.0 },
  ],
  tp2: [
    { freq: 523.25, offsetSec: 0, durationSec: 0.09, type: "sine", gain: 0.85 },
    { freq: 659.25, offsetSec: 0.075, durationSec: 0.09, type: "sine", gain: 0.9 },
    { freq: 783.99, offsetSec: 0.15, durationSec: 0.11, type: "sine", gain: 0.95 },
    { freq: 1046.5, offsetSec: 0.23, durationSec: 0.34, type: "triangle", gain: 1.0 },
  ],
  sl: [
    { freq: 349.23, offsetSec: 0, durationSec: 0.15, type: "triangle", gain: 0.85 },
    { freq: 261.63, offsetSec: 0.14, durationSec: 0.28, type: "triangle", gain: 0.9 },
  ],
};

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
  // MLG Airhorn triple burst ("BWA-BWA-BWAAAAH")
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

// ── Custom Uploaded Meme Audio Clips (IndexedDB + In-Memory URL Cache) ──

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

// ── Web Audio Synthesizer + Custom Clip Playback ────────────────────────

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

/** Resumes the Web Audio context after a user gesture so background alerts can play cleanly. */
export function unlockPlaybookAudio(): void {
  const ctx = getAudioContext();
  if (ctx && ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }
}

/**
 * Plays a Playbook notification sound:
 * 1) Custom uploaded clip for `kind` if present in IndexedDB/cache
 * 2) Otherwise synthesizes the selected pack (`"studio"` or `"meme"`) via Web Audio API.
 */
export function playPlaybookSound(
  kind: PlaybookSoundEventKind,
  volume = 0.7,
  pack: PlaybookSoundPack = "studio",
): boolean {
  if (typeof window === "undefined") return false;
  const clampedVol = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.7));
  if (clampedVol <= 0.005) return false;

  // Prefer user-uploaded custom meme audio clip if set for this event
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
      void audio.play().catch(() => {});
      return true;
    } catch {
      /* fall through to synth */
    }
  }

  const ctx = getAudioContext();
  if (!ctx) return false;

  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }

  const steps = pack === "meme" ? MEME_PATTERNS[kind] : STUDIO_PATTERNS[kind];
  const now = ctx.currentTime + 0.015;
  const masterPeak = (pack === "meme" ? 0.28 : 0.24) * clampedVol;

  // Gentle lowpass filter makes meme square/sawtooth waves sound warm & punchy without harshness
  let outputNode: AudioNode = ctx.destination;
  if (pack === "meme" && typeof ctx.createBiquadFilter === "function") {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(kind === "sl" ? 1600 : 2800, now);
    filter.connect(ctx.destination);
    outputNode = filter;
  }

  for (const step of steps) {
    const startAt = now + step.offsetSec;
    const stopAt = startAt + step.durationSec;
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

  return true;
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

  // Fallback when no tracked signal record exists yet, but topVerdict becomes actionable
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
