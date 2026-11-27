import { describe, expect, it } from "bun:test";
import {
  DEFAULT_PLAYBOOK_SOUND_SETTINGS,
  DEFAULT_TRADING_SOUND_SETTINGS,
} from "@/lib/lab-settings";
import {
  computeMasterGain,
  getCachedMasterAudioBuffer,
  getSharedAudioContext,
  loadMasterAudioBuffer,
  playMasterAudioBuffer,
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
});
