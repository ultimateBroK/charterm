/**
 * Shared Web Audio mastering bus, decoded AudioBuffer LRU cache, and playback
 * helpers for MT5 Live and Playbook notification audio.
 */

export type MasterBusKind = "chime" | "voice";

const MAX_DECODED_BUFFERS = 96;

let sharedCtx: AudioContext | null = null;
const busInputCache = new WeakMap<AudioContext, Partial<Record<MasterBusKind, AudioNode>>>();
const decodedBuffers = new Map<string, AudioBuffer>();
const pendingDecodes = new Map<string, Promise<AudioBuffer | null>>();

/**
 * Computes perceptual gain with studio headroom boost (safely caught by the
 * mastering bus brickwall limiter).
 */
export function computeMasterGain(
  volume: number,
  kind: "chime" | "voice" | "synth" = "chime",
): number {
  if (!Number.isFinite(volume) || volume <= 0.005) return 0;
  const v = Math.max(0, Math.min(1, volume));
  if (kind === "voice") return Math.pow(v, 1.3) * 1.25;
  if (kind === "synth") return Math.pow(v, 1.35) * 1.35;
  return Math.pow(v, 1.35) * 1.15;
}

/** Returns or creates the shared interactive AudioContext. */
export function getSharedAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const ctor =
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!ctor) return null;
  if (!sharedCtx || sharedCtx.state === "closed") {
    try {
      sharedCtx = new ctor({ latencyHint: "interactive" });
    } catch {
      sharedCtx = new ctor();
    }
  }
  return sharedCtx;
}

function setCachedBuffer(url: string, buffer: AudioBuffer): void {
  if (decodedBuffers.has(url)) {
    decodedBuffers.delete(url);
  }
  decodedBuffers.set(url, buffer);
  if (decodedBuffers.size > MAX_DECODED_BUFFERS) {
    const oldest = decodedBuffers.keys().next().value;
    if (oldest !== undefined) {
      decodedBuffers.delete(oldest);
    }
  }
}

function buildMasteringBus(ctx: AudioContext, bus: MasterBusKind): AudioNode {
  const entryGain = ctx.createGain();
  entryGain.gain.value = 1;
  const chain: AudioNode[] = [entryGain];

  if (typeof ctx.createBiquadFilter === "function") {
    if (bus === "chime") {
      // Bundled chimes are already studio-mastered; keep chime bus transparent (DC highpass only).
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 30;
      hp.Q.value = 0.7;

      chain.push(hp);
    } else {
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 80;
      hp.Q.value = 0.7;

      const pres = ctx.createBiquadFilter();
      pres.type = "peaking";
      pres.frequency.value = 3000;
      pres.Q.value = 1.0;
      pres.gain.value = 1.5;

      chain.push(hp, pres);
    }
  }

  if (typeof ctx.createDynamicsCompressor === "function") {
    if (bus === "voice") {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -6;
      comp.knee.value = 10;
      comp.ratio.value = 2.0;
      comp.attack.value = 0.005;
      comp.release.value = 0.1;
      chain.push(comp);
    }

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -1;
    limiter.knee.value = 2;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.05;

    chain.push(limiter);
  }

  for (let i = 0; i < chain.length - 1; i += 1) {
    chain[i].connect(chain[i + 1]);
  }
  chain[chain.length - 1].connect(ctx.destination);
  return entryGain;
}

/** Returns the EQ + compression + brickwall-limiter bus input node for `ctx` and `bus`. */
export function getMasterBusInput(ctx: AudioContext, bus: MasterBusKind): AudioNode {
  let map = busInputCache.get(ctx);
  if (!map) {
    map = {};
    busInputCache.set(ctx, map);
  }
  const existing = map[bus];
  if (existing) return existing;
  const created = buildMasteringBus(ctx, bus);
  map[bus] = created;
  return created;
}

/** Returns a previously decoded AudioBuffer from the LRU cache if present. */
export function getCachedMasterAudioBuffer(url: string): AudioBuffer | undefined {
  const hit = decodedBuffers.get(url);
  if (!hit) return undefined;
  decodedBuffers.delete(url);
  decodedBuffers.set(url, hit);
  return hit;
}

/** Evicts a URL (e.g. a revoked custom blob URL) from the decoded buffer cache. */
export function evictMasterAudioBuffer(url: string): void {
  decodedBuffers.delete(url);
  pendingDecodes.delete(url);
}

/** Resets shared AudioContext and buffer caches (for unit tests). */
export function resetSharedAudioForTest(): void {
  if (sharedCtx && typeof sharedCtx.close === "function" && sharedCtx.state !== "closed") {
    try {
      void sharedCtx.close();
    } catch {
      // ignore
    }
  }
  sharedCtx = null;
  decodedBuffers.clear();
  pendingDecodes.clear();
}

/** Decodes an ArrayBuffer safely using a detached copy. */
export async function decodeMasterArrayBuffer(data: ArrayBuffer): Promise<AudioBuffer | null> {
  const ctx = getSharedAudioContext();
  if (!ctx) return null;
  try {
    return await ctx.decodeAudioData(data.slice(0));
  } catch {
    return null;
  }
}

/** Fetches and decodes an audio URL into the shared LRU AudioBuffer cache. */
export async function loadMasterAudioBuffer(url: string): Promise<AudioBuffer | null> {
  const cached = getCachedMasterAudioBuffer(url);
  if (cached) return cached;
  const inflight = pendingDecodes.get(url);
  if (inflight) return inflight;
  if (typeof window === "undefined" || typeof fetch === "undefined") return null;

  const ctx = getSharedAudioContext();
  if (!ctx) return null;

  const task = (async () => {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arr.slice(0));
      setCachedBuffer(url, decoded);
      return decoded;
    } catch {
      return null;
    } finally {
      pendingDecodes.delete(url);
    }
  })();

  pendingDecodes.set(url, task);
  return task;
}

/** Unlocks the shared AudioContext and optionally warms decoded buffers for `urlsToWarm`. */
export function unlockSharedAudio(urlsToWarm?: Iterable<string>): void {
  const ctx = getSharedAudioContext();
  if (!ctx) return;

  const warm = () => {
    if (ctx.state !== "running" || !urlsToWarm) return;
    for (const url of urlsToWarm) {
      if (url && !decodedBuffers.has(url)) {
        void loadMasterAudioBuffer(url);
      }
    }
  };

  if (ctx.state === "suspended") {
    void ctx
      .resume()
      .then(warm)
      .catch(() => {});
  } else {
    warm();
  }
}

export interface PlayMasterBufferOptions {
  volume: number;
  bus: MasterBusKind;
  playbackRate?: number;
  trackSet?: Set<AudioBufferSourceNode>;
}

/** Plays a decoded AudioBuffer through the shared studio mastering bus. */
export async function playMasterAudioBuffer(
  buffer: AudioBuffer,
  opts: PlayMasterBufferOptions,
): Promise<boolean> {
  const ctx = getSharedAudioContext();
  if (!ctx) return false;
  if (ctx.state === "suspended") {
    try {
      await ctx.resume();
    } catch {
      return false;
    }
  }
  if (ctx.state !== "running") return false;

  const gainValue = computeMasterGain(opts.volume, opts.bus);
  if (gainValue <= 0) return true;

  const rate = opts.playbackRate ?? 1;

  return new Promise<boolean>((resolve) => {
    try {
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = buffer;
      source.playbackRate.value = rate;
      gain.gain.setValueAtTime(gainValue, ctx.currentTime);

      source.connect(gain);
      gain.connect(getMasterBusInput(ctx, opts.bus));

      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        opts.trackSet?.delete(source);
        window.clearTimeout(safetyTimer);
        resolve(true);
      };

      const estMs = Math.max(
        250,
        Math.round((buffer.duration / Math.max(0.25, rate)) * 1000) + 200,
      );
      const safetyTimer = window.setTimeout(finish, estMs);
      source.onended = finish;
      opts.trackSet?.add(source);
      source.start();
    } catch {
      resolve(false);
    }
  });
}

/** Stops and clears all active AudioBufferSourceNodes in `trackSet`. */
export function stopTrackedSources(trackSet: Set<AudioBufferSourceNode>): void {
  for (const source of trackSet) {
    try {
      source.stop();
    } catch {
      // ignore
    }
  }
  trackSet.clear();
}
