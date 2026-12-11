import { describe, expect, it } from "bun:test";
import {
  DEFAULT_PLAYBOOK_SOUND_SETTINGS,
  sanitizePlaybookSoundSettings,
} from "@/lib/lab-settings";
import {
  buildPlaybookVoicePhrase,
  detectPlaybookSoundEvents,
  getPlaybookBundledSoundUrl,
  isPlaybookSoundEventEnabled,
  PLAYBOOK_SOUND_PACK_META,
  type PlaybookSignalSnapshot,
} from "./playbook-sound";

function snap(patch: Partial<PlaybookSignalSnapshot> = {}): PlaybookSignalSnapshot {
  return {
    symbol: "XAUUSD",
    executionModel: "limit_ce",
    trackedId: null,
    trackedStatus: null,
    verdictStance: "wait",
    confirmedBarTime: 1_795_160_000_000,
    ...patch,
  };
}

describe("Playbook Sound Notifications", () => {
  it("ignores initial mount and symbol/model switches", () => {
    expect(detectPlaybookSoundEvents(null, snap({ trackedId: "sig1", trackedStatus: "PENDING" }))).toEqual([]);
    expect(
      detectPlaybookSoundEvents(
        snap({ symbol: "XAUUSD", trackedId: "sig1", trackedStatus: "PENDING" }),
        snap({ symbol: "EURUSD", trackedId: "sig2", trackedStatus: "ACTIVE" }),
      ),
    ).toEqual([]);
    expect(
      detectPlaybookSoundEvents(
        snap({ executionModel: "limit_ce", trackedId: "sig1", trackedStatus: "PENDING" }),
        snap({ executionModel: "confirmation", trackedId: "sig2", trackedStatus: "ACTIVE" }),
      ),
    ).toEqual([]);
  });

  it("emits signal, fill, tp1, tp2, and sl events across live lifecycle transitions", () => {
    const idle = snap();
    const pending = snap({ trackedId: "sig-100", trackedStatus: "PENDING", verdictStance: "buy" });
    const active = snap({ trackedId: "sig-100", trackedStatus: "ACTIVE", verdictStance: "buy" });
    const tp1 = snap({ trackedId: "sig-100", trackedStatus: "TP1_HIT", verdictStance: "buy" });
    const tp2 = snap({ trackedId: "sig-100", trackedStatus: "TP2_HIT", verdictStance: "buy" });
    const sl = snap({ trackedId: "sig-100", trackedStatus: "SL_HIT", verdictStance: "buy" });

    expect(detectPlaybookSoundEvents(idle, pending)).toEqual([
      { kind: "signal", dedupKey: "signal:sig-100" },
    ]);
    expect(detectPlaybookSoundEvents(pending, active)).toEqual([
      { kind: "fill", dedupKey: "fill:sig-100" },
    ]);
    expect(detectPlaybookSoundEvents(active, tp1)).toEqual([
      { kind: "tp1", dedupKey: "tp1:sig-100" },
    ]);
    expect(detectPlaybookSoundEvents(tp1, tp2)).toEqual([
      { kind: "tp2", dedupKey: "tp2:sig-100" },
    ]);
    expect(detectPlaybookSoundEvents(active, sl)).toEqual([
      { kind: "sl", dedupKey: "sl:sig-100" },
    ]);

    // Immediate ACTIVE new setup plays signal + fill
    expect(detectPlaybookSoundEvents(idle, active)).toEqual([
      { kind: "signal", dedupKey: "signal:sig-100" },
      { kind: "fill", dedupKey: "fill:sig-100" },
    ]);
  });

  it("emits signal when topVerdict becomes actionable without tracked signal", () => {
    const prev = snap({ verdictStance: "wait", confirmedBarTime: 1000 });
    const next = snap({ verdictStance: "sell", confirmedBarTime: 1300 });
    expect(detectPlaybookSoundEvents(prev, next)).toEqual([
      { kind: "signal", dedupKey: "verdict:XAUUSD:sell:1300" },
    ]);
  });

  it("respects master toggle, volume=0, and per-event toggles", () => {
    expect(isPlaybookSoundEventEnabled("signal", DEFAULT_PLAYBOOK_SOUND_SETTINGS)).toBe(true);
    expect(
      isPlaybookSoundEventEnabled("signal", { ...DEFAULT_PLAYBOOK_SOUND_SETTINGS, enabled: false }),
    ).toBe(false);
    expect(
      isPlaybookSoundEventEnabled("tp1", { ...DEFAULT_PLAYBOOK_SOUND_SETTINGS, volume: 0 }),
    ).toBe(false);
    expect(
      isPlaybookSoundEventEnabled("tp2", { ...DEFAULT_PLAYBOOK_SOUND_SETTINGS, onTp2: false }),
    ).toBe(false);
    expect(
      isPlaybookSoundEventEnabled("sl", { ...DEFAULT_PLAYBOOK_SOUND_SETTINGS, onSl: false }),
    ).toBe(false);
    expect(
      sanitizePlaybookSoundSettings({ volume: 2.5, onFill: false, pack: "meme" }),
    ).toEqual({
      ...DEFAULT_PLAYBOOK_SOUND_SETTINGS,
      volume: 1,
      pack: "meme",
      onFill: false,
    });
    expect(DEFAULT_PLAYBOOK_SOUND_SETTINGS.pack).toBe("meme");
    expect(DEFAULT_PLAYBOOK_SOUND_SETTINGS.volume).toBe(1);
    expect(
      sanitizePlaybookSoundSettings({ pack: "studio" }).pack,
    ).toBe("studio");
    expect(
      sanitizePlaybookSoundSettings({ pack: "invalid" as unknown as "studio" }).pack,
    ).toBe("meme");
    expect(sanitizePlaybookSoundSettings({ pack: "tos", voiceAfterSound: true })).toEqual({
      ...DEFAULT_PLAYBOOK_SOUND_SETTINGS,
      pack: "tos",
      voiceAfterSound: true,
    });
  });

  it("maps platform packs and studio pro to real bundled MP3s and builds natural EN/VI Playbook voice callouts", () => {
    expect(PLAYBOOK_SOUND_PACK_META).toHaveLength(9);
    expect(getPlaybookBundledSoundUrl("tos", "tp2")).toBe("/sounds/trading/tos/tp_hit.mp3");
    expect(getPlaybookBundledSoundUrl("studio", "fill")).toBe("/sounds/trading/ctrader/order_open.mp3");
    expect(getPlaybookBundledSoundUrl("meme", "signal")).toBeNull();

    expect(
      buildPlaybookVoicePhrase("signal", {
        voiceLang: "en",
        symbol: "XAUUSD.x",
        stance: "buy",
        entry: 2650.5,
        tp1: 2670,
        sl: 2640,
        scoreGrade: "A",
      }),
    ).toBe("Grade A New buy setup, Gold, entry 2650.5, TP at 2670, SL at 2640");

    expect(
      buildPlaybookVoicePhrase("tp1", {
        voiceLang: "vi",
        symbol: "EURUSD",
        tp1: 1.0905,
      }),
    ).toBe("Chạm chốt lời 1, Euro U S D, tại giá 1 phẩy 0905, dời cắt lỗ về hòa vốn");

    expect(
      buildPlaybookVoicePhrase("signal", {
        voiceLang: "en",
        symbol: "XAUUSD",
        stance: "buy",
        executionModel: "limit_ce",
        entry: 2645,
        scoreGrade: "A",
      }),
    ).toBe("Grade A New buy limit C E setup, Gold, entry 2645");

    expect(
      buildPlaybookVoicePhrase("fill", {
        voiceLang: "vi",
        symbol: "XAUUSD",
        stance: "sell",
        executionModel: "limit_ce",
        entry: 2660,
      }),
    ).toBe("Playbook khớp lệnh Limit C E Bán, Vàng, tại giá 2660");
  });
});
