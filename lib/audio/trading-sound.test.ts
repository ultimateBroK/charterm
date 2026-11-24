import { describe, expect, it } from "bun:test";
import { statSync } from "node:fs";
import { join } from "node:path";
import {
  DEFAULT_TRADING_SOUND_SETTINGS,
  sanitizeTradingSoundSettings,
  TRADING_SOUND_PACKS,
} from "@/lib/lab-settings";
import { TRADING_SOUND_EVENT_KINDS } from "@/lib/mt5/trade-events";
import {
  buildTradingVoicePhrase,
  formatSpokenTradingPrice,
  formatSpokenTradingSymbol,
  getBundledTradingSoundUrl,
  mapPlatformFilenameToEvent,
  TRADING_SOUND_DURATIONS,
  TRADING_SOUND_EVENT_META,
  TRADING_SOUND_PACK_META,
} from "./sound-packs";
import { isTradingSoundEventEnabled } from "./trading-sound";

describe("Trading Sound Packs & Settings", () => {
  it("exposes all 7 platform packs with Thinkorswim (tos) as default", () => {
    expect(TRADING_SOUND_PACKS).toHaveLength(7);
    expect(TRADING_SOUND_PACK_META.map((p) => p.id)).toEqual([...TRADING_SOUND_PACKS]);
    expect(DEFAULT_TRADING_SOUND_SETTINGS.pack).toBe("tos");
    expect(DEFAULT_TRADING_SOUND_SETTINGS.enabled).toBe(true);
  });

  it("exposes metadata for all 8 trading sound events", () => {
    expect(TRADING_SOUND_EVENT_KINDS).toHaveLength(8);
    expect(TRADING_SOUND_EVENT_META.map((e) => e.kind)).toEqual([...TRADING_SOUND_EVENT_KINDS]);
  });

  it("sanitizes invalid packs, out-of-range volumes, and voice languages", () => {
    const clean = sanitizeTradingSoundSettings({
      volume: 3.2,
      pack: "invalid_pack" as unknown as "tos",
      voiceLang: "vi",
      onSlTpModify: false,
    });
    expect(clean.volume).toBe(1);
    expect(clean.pack).toBe("tos");
    expect(clean.voiceLang).toBe("vi");
    expect(clean.onSlTpModify).toBe(false);
    expect(clean.onTpHit).toBe(true);
  });

  it("respects master toggle, zero volume, and per-event flags", () => {
    expect(isTradingSoundEventEnabled("order_open", DEFAULT_TRADING_SOUND_SETTINGS)).toBe(true);
    expect(
      isTradingSoundEventEnabled("tp_hit", { ...DEFAULT_TRADING_SOUND_SETTINGS, enabled: false }),
    ).toBe(false);
    expect(
      isTradingSoundEventEnabled("sl_hit", { ...DEFAULT_TRADING_SOUND_SETTINGS, volume: 0 }),
    ).toBe(false);
    expect(
      isTradingSoundEventEnabled("manual_close_be", {
        ...DEFAULT_TRADING_SOUND_SETTINGS,
        onManualCloseBe: false,
      }),
    ).toBe(false);
    expect(
      isTradingSoundEventEnabled("partial_close", {
        ...DEFAULT_TRADING_SOUND_SETTINGS,
        onPartialClose: false,
      }),
    ).toBe(false);
  });

  it("auto-maps MetaTrader, NinjaTrader, and cTrader platform filenames", () => {
    expect(mapPlatformFilenameToEvent("ok.wav")).toEqual({
      kinds: ["order_open"],
      specificity: "exact",
    });
    expect(mapPlatformFilenameToEvent("stops.wav")).toEqual({
      kinds: ["tp_hit", "sl_hit"],
      specificity: "fallback",
    });
    expect(mapPlatformFilenameToEvent("OrderFilled.wav")).toEqual({
      kinds: ["order_open"],
      specificity: "exact",
    });
    expect(mapPlatformFilenameToEvent("TargetFilled.wav")).toEqual({
      kinds: ["tp_hit"],
      specificity: "exact",
    });
    expect(mapPlatformFilenameToEvent("StopFilled.wav")).toEqual({
      kinds: ["sl_hit"],
      specificity: "exact",
    });
    expect(mapPlatformFilenameToEvent("AutoBreakeven.wav")).toEqual({
      kinds: ["manual_close_be"],
      specificity: "exact",
    });
    expect(mapPlatformFilenameToEvent("alert.wav")).toEqual({
      kinds: ["sl_tp_modify"],
      specificity: "exact",
    });
    expect(mapPlatformFilenameToEvent("PositiveNotification.wav")).toEqual({
      kinds: ["tp_hit"],
      specificity: "exact",
    });
    expect(mapPlatformFilenameToEvent("NegativeNotification.wav")).toEqual({
      kinds: ["sl_hit"],
      specificity: "exact",
    });
    expect(mapPlatformFilenameToEvent("random_music.mp3")).toEqual({
      kinds: [],
      specificity: "fallback",
    });
  });

  it("bundles all 56 real studio MP3 files in public/sounds/trading with valid durations", () => {
    for (const pack of TRADING_SOUND_PACKS) {
      for (const kind of TRADING_SOUND_EVENT_KINDS) {
        const url = getBundledTradingSoundUrl(pack, kind);
        expect(url).toBe(`/sounds/trading/${pack}/${kind}.mp3`);
        const filePath = join(process.cwd(), "public", url);
        const st = statSync(filePath);
        expect(st.size).toBeGreaterThan(2000);
        expect(TRADING_SOUND_DURATIONS[pack][kind]).toBeGreaterThanOrEqual(0.45);
      }
    }
  });

  it("formats live MT5 symbols with broker suffixes into natural spoken voice callouts", () => {
    expect(formatSpokenTradingSymbol("XAUUSD.x", "en")).toBe("Gold");
    expect(formatSpokenTradingSymbol("XAUUSDm", "vi")).toBe("Vàng");
    expect(formatSpokenTradingSymbol("EURUSD.pro", "en")).toBe("Euro Dollar");
    expect(formatSpokenTradingSymbol("GBPJPYc", "en")).toBe("G B P, J P Y");
    expect(formatSpokenTradingSymbol("BTCUSD_i", "vi")).toBe("Bitcoin");
    expect(formatSpokenTradingSymbol("GER40.cash", "en")).toBe("G E R 40");

    expect(
      buildTradingVoicePhrase("order_open", {
        voiceLang: "en",
        symbol: "EURUSDm",
        direction: "SELL",
        price: 1.0845,
        includePrice: true,
      }),
    ).toBe("Sell order filled, Euro Dollar, at 1.0845");

    expect(
      buildTradingVoicePhrase("tp_hit", {
        voiceLang: "vi",
        symbol: "GBPUSD.x",
        price: 1.275,
        includePrice: true,
      }),
    ).toBe("Chạm chốt lời T P, Bảng Anh U S D, tại giá 1.275");

    expect(
      buildTradingVoicePhrase("sl_hit", {
        voiceLang: "vi",
        symbol: "XAUUSD",
        price: 2640.5,
        includePrice: false,
      }),
    ).toBe("Chạm cắt lỗ S L, Vàng");

    expect(formatSpokenTradingPrice(2650.5)).toBe("2650.5");
    expect(formatSpokenTradingPrice(94250.0)).toBe("94250");
    expect(formatSpokenTradingPrice(1.0845)).toBe("1.0845");
    expect(formatSpokenTradingPrice(0)).toBe("");

    // Combined TP + SL in one sentence on order_open & sl_tp_modify
    expect(
      buildTradingVoicePhrase("order_open", {
        voiceLang: "en",
        symbol: "XAUUSD.x",
        direction: "BUY",
        price: 2650.5,
        tp: 2670,
        sl: 2640,
        includePrice: true,
      }),
    ).toBe("Buy order filled, Gold, at 2650.5, TP at 2670, SL at 2640");

    expect(
      buildTradingVoicePhrase("sl_tp_modify", {
        voiceLang: "en",
        symbol: "XAUUSD",
        tp: 2675,
        sl: 2645,
        tpChanged: true,
        slChanged: true,
        includePrice: true,
      }),
    ).toBe("Levels updated, Gold, TP at 2675, SL at 2645");

    expect(
      buildTradingVoicePhrase("sl_tp_modify", {
        voiceLang: "vi",
        symbol: "EURUSD",
        tp: 1.0905,
        sl: 1.0815,
        tpChanged: true,
        slChanged: true,
        includePrice: true,
      }),
    ).toBe("Đã cập nhật S L T P, Euro U S D, T P tại 1.0905, S L tại 1.0815");

    expect(
      buildTradingVoicePhrase("sl_tp_modify", {
        voiceLang: "en",
        symbol: "XAUUSD",
        tp: 2675,
        sl: 2650.5,
        tpChanged: false,
        slChanged: true,
        includePrice: true,
      }),
    ).toBe("Stop loss updated, Gold, SL at 2650.5");
  });
});
