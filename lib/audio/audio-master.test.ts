import { describe, expect, it } from "bun:test";
import {
  DEFAULT_PLAYBOOK_SOUND_SETTINGS,
  DEFAULT_TRADING_SOUND_SETTINGS,
} from "@/lib/lab-settings";
import {
  computeMasterGain,
  evictMasterAudioBuffer,
  getCachedMasterAudioBuffer,
  getMasterBusInput,
  getSharedAudioContext,
  loadMasterAudioBuffer,
  playMasterAudioBuffer,
  resetSharedAudioForTest,
  unlockSharedAudio,
} from "./audio-master";

describe("Audio Mastering Bus & Defaults", () => {
  it("computes monotonic perceptual gain with headroom boost above 1.0 at max volume", () => {
    for (const kind of ["chime", "voice", "synth"] as const) {
      expect(computeMasterGain(0, kind)).toBe(0);
      expect(computeMasterGain(0.005, kind)).toBe(0);
      expect(computeMasterGain(Number.NaN, kind)).toBe(0);
      expect(computeMasterGain(-0.5, kind)).toBe(0);

      const low = computeMasterGain(0.25, kind);
      const mid = computeMasterGain(0.6, kind);
      const full = computeMasterGain(1, kind);
      expect(low).toBeGreaterThan(0);
      expect(mid).toBeGreaterThan(low);
      expect(full).toBeGreaterThan(mid);
      expect(full).toBeGreaterThan(1);
      expect(computeMasterGain(2.5, kind)).toBe(full);
    }
  });

  it("sets default MT5 and Playbook sound volumes to 100% (1.0)", () => {
    expect(DEFAULT_TRADING_SOUND_SETTINGS.volume).toBe(1);
    expect(DEFAULT_PLAYBOOK_SOUND_SETTINGS.volume).toBe(1);
  });

  it("handles SSR safely when window is undefined", async () => {
    expect(getSharedAudioContext()).toBeNull();
    expect(getCachedMasterAudioBuffer("/sounds/trading/tos/order_open.mp3")).toBeUndefined();
    expect(await loadMasterAudioBuffer("/sounds/trading/tos/order_open.mp3")).toBeNull();
    expect(
      await playMasterAudioBuffer({} as AudioBuffer, { volume: 1, bus: "chime" }),
    ).toBe(false);
    expect(() => unlockSharedAudio(["/sounds/trading/tos/order_open.mp3"])).not.toThrow();
  });

  it("keeps chime mastering bus transparent and voice bus gently leveled", async () => {
    interface MockFilter {
      type: BiquadFilterType;
      frequency: { value: number };
      Q: { value: number };
      gain: { value: number };
      connect: (next: unknown) => unknown;
    }
    interface MockCompressor {
      threshold: { value: number };
      knee: { value: number };
      ratio: { value: number };
      attack: { value: number };
      release: { value: number };
      connect: (next: unknown) => unknown;
    }

    const filters: MockFilter[] = [];
    const compressors: MockCompressor[] = [];
    const sources: Array<{
      buffer: AudioBuffer | null;
      playbackRate: { value: number };
      onended: (() => void) | null;
      connect: () => void;
      start: () => void;
      stop: () => void;
    }> = [];

    const mockCtx = {
      state: "running" as AudioContextState,
      currentTime: 0,
      destination: {},
      close: async () => {},
      resume: async () => {},
      createGain: () => ({
        gain: { value: 1, setValueAtTime: () => {} },
        connect: () => {},
      }),
      createBiquadFilter: () => {
        const f: MockFilter = {
          type: "lowpass",
          frequency: { value: 0 },
          Q: { value: 0 },
          gain: { value: 0 },
          connect: () => {},
        };
        filters.push(f);
        return f;
      },
      createDynamicsCompressor: () => {
        const c: MockCompressor = {
          threshold: { value: 0 },
          knee: { value: 0 },
          ratio: { value: 0 },
          attack: { value: 0 },
          release: { value: 0 },
          connect: () => {},
        };
        compressors.push(c);
        return c;
      },
      createBufferSource: () => {
        const s = {
          buffer: null as AudioBuffer | null,
          playbackRate: { value: 1 },
          onended: null as (() => void) | null,
          connect: () => {},
          start: () => {
            queueMicrotask(() => s.onended?.());
          },
          stop: () => {},
        };
        sources.push(s);
        return s;
      },
      decodeAudioData: async (buf: ArrayBuffer) =>
        ({ duration: 1.85, byteLength: buf.byteLength }) as unknown as AudioBuffer,
    };

    const g = globalThis as unknown as Record<string, unknown>;
    const prevWindow = Object.getOwnPropertyDescriptor(g, "window");
    const prevFetch = Object.getOwnPropertyDescriptor(g, "fetch");

    try {
      const mockWindow = {
        AudioContext: function MockAudioContext() {
          return mockCtx;
        },
        setTimeout: globalThis.setTimeout.bind(globalThis),
        clearTimeout: globalThis.clearTimeout.bind(globalThis),
      };
      Object.defineProperty(g, "window", { value: mockWindow, configurable: true, writable: true });
      Object.defineProperty(g, "fetch", {
        value: async () => ({
          ok: true,
          arrayBuffer: async () => new ArrayBuffer(16),
        }),
        configurable: true,
        writable: true,
      });

      const ctx = getSharedAudioContext()!;
      expect(ctx).not.toBeNull();

      getMasterBusInput(ctx, "chime");
      expect(filters).toHaveLength(1);
      expect(filters[0]?.type).toBe("highpass");
      expect(filters[0]?.frequency.value).toBe(30);
      expect(compressors).toHaveLength(1);
      expect(compressors[0]?.threshold.value).toBe(-1);

      filters.length = 0;
      compressors.length = 0;

      getMasterBusInput(ctx, "voice");
      expect(filters).toHaveLength(2);
      expect(filters[0]?.type).toBe("highpass");
      expect(filters[0]?.frequency.value).toBe(80);
      expect(filters[1]?.type).toBe("peaking");
      expect(filters[1]?.frequency.value).toBe(3000);
      expect(compressors).toHaveLength(2);
      expect(compressors[0]?.threshold.value).toBe(-6);
      expect(compressors[0]?.ratio.value).toBe(2.0);
      expect(compressors[1]?.threshold.value).toBe(-1);

      const url = "blob:custom-test-clip";
      const loaded = await loadMasterAudioBuffer(url);
      expect(loaded).not.toBeNull();
      expect(getCachedMasterAudioBuffer(url)).toBe(loaded!);

      const played = await playMasterAudioBuffer(loaded!, { volume: 1, bus: "chime" });
      expect(played).toBe(true);
      expect(sources[0]?.playbackRate.value).toBe(1);

      evictMasterAudioBuffer(url);
      expect(getCachedMasterAudioBuffer(url)).toBeUndefined();
    } finally {
      resetSharedAudioForTest();
      if (prevWindow) Object.defineProperty(g, "window", prevWindow);
      else delete g.window;
      if (prevFetch) Object.defineProperty(g, "fetch", prevFetch);
      else delete g.fetch;
    }
  });
});
