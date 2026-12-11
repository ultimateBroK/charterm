import { describe, expect, it } from "bun:test";
import { statSync } from "node:fs";
import { join } from "node:path";
import {
  DEFAULT_TRADING_SOUND_SETTINGS,
  sanitizeTradingSoundSettings,
  TRADING_SOUND_PACKS,
} from "@/lib/lab-settings";
import {
  inferOrderTypeFromComment,
  TRADING_SOUND_EVENT_KINDS,
} from "@/lib/mt5/trade-events";
import {
  buildTradingVoicePhrase,
  formatSpokenTradingPrice,
  formatSpokenTradingProfit,
  formatSpokenTradingSymbol,
  getBundledTradingSoundUrl,
  mapPlatformFilenameToEvent,
  ORDER_TYPE_VOICE_PRESETS,
  synthesizeTradingSound,
  TRADING_SOUND_DURATIONS,
  TRADING_SOUND_EVENT_META,
  TRADING_SOUND_PACK_META,
} from "./sound-packs";
import { isTradingSoundEventEnabled, playTradingSound } from "./trading-sound";
import { resetSharedAudioForTest } from "./audio-master";
import { shouldSkipClaimedTradeSeq } from "@/components/mt5/trading-sound-monitor";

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

  it("sanitizes invalid packs, legacy edge engine, speed bounds, and voice IDs", () => {
    const clean = sanitizeTradingSoundSettings({
      volume: 3.2,
      pack: "invalid_pack" as unknown as "tos",
      voiceLang: "vi",
      ttsEngine: "edge" as unknown as "kokoro",
      ttsVoiceEn: "en-US-AvaNeural",
      ttsVoiceVi: "vi-VN-HoaiMyNeural",
      ttsSpeed: 2.5,
      onSlTpModify: false,
    });
    expect(clean.volume).toBe(1);
    expect(clean.pack).toBe("tos");
    expect(clean.voiceLang).toBe("vi");
    expect(clean.ttsEngine).toBe("kokoro");
    expect(clean.ttsVoiceEn).toBe("af_heart");
    expect(clean.ttsVoiceVi).toBe("vi_VN-vais1000-medium");
    expect(clean.ttsSpeed).toBe(1.3);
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
        profit: 125,
        includePrice: true,
        includeProfit: true,
      }),
    ).toBe("Chạm chốt lời, Bảng Anh U S D, tại giá 1 phẩy 275, lãi 125 đô");

    expect(
      buildTradingVoicePhrase("sl_hit", {
        voiceLang: "vi",
        symbol: "XAUUSD",
        price: 2640.5,
        profit: -45.5,
        includePrice: false,
        includeProfit: true,
      }),
    ).toBe("Chạm cắt lỗ, Vàng, lỗ 45 phẩy 5 đô");

    expect(formatSpokenTradingPrice(2650.5, "en")).toBe("2650.5");
    expect(formatSpokenTradingPrice(2650.5, "vi")).toBe("2650 phẩy 5");
    expect(formatSpokenTradingPrice(94250.0, "vi")).toBe("94250");
    expect(formatSpokenTradingPrice(1.0845, "en")).toBe("1.0845");
    expect(formatSpokenTradingPrice(0, "en")).toBe("");

    expect(formatSpokenTradingProfit(125.4, "en")).toBe("plus 125 dollars");
    expect(formatSpokenTradingProfit(-45.5, "en")).toBe("minus 45.5 dollars");
    expect(formatSpokenTradingProfit(64.5, "vi")).toBe("lãi 64 phẩy 5 đô");
    expect(formatSpokenTradingProfit(0, "vi")).toBe("");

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
    ).toBe("Đã cập nhật chốt lời cắt lỗ, Euro U S D, chốt lời tại 1 phẩy 0905, cắt lỗ tại 1 phẩy 0815");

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

    // Order-type aware voice callouts (Market filled vs Limit placed/filled vs Chase vs Cancelled)
    expect(
      buildTradingVoicePhrase("order_open", {
        voiceLang: "en",
        symbol: "XAUUSD",
        direction: "BUY",
        orderType: "market",
        orderStatus: "filled",
        price: 2650.5,
        includePrice: true,
      }),
    ).toBe("Buy market order filled, Gold, at 2650.5");

    expect(
      buildTradingVoicePhrase("order_open", {
        voiceLang: "vi",
        symbol: "XAUUSD",
        direction: "BUY",
        orderType: "market",
        orderStatus: "filled",
        price: 2650.5,
        includePrice: true,
      }),
    ).toBe("Đã khớp lệnh Market Mua, Vàng, tại giá 2650 phẩy 5");

    expect(
      buildTradingVoicePhrase("order_open", {
        voiceLang: "en",
        symbol: "XAUUSD",
        direction: "BUY",
        orderType: "limit",
        orderStatus: "open",
        price: 2640,
        tp: 2670,
        sl: 2630,
        includePrice: true,
      }),
    ).toBe("Buy limit order placed, Gold, at 2640, TP at 2670, SL at 2630");

    expect(
      buildTradingVoicePhrase("order_open", {
        voiceLang: "vi",
        symbol: "XAUUSD",
        direction: "SELL",
        orderType: "limit",
        orderStatus: "open",
        price: 2660,
        includePrice: true,
      }),
    ).toBe("Đã đặt lệnh chờ Limit Bán, Vàng, tại giá 2660");

    expect(
      buildTradingVoicePhrase("order_open", {
        voiceLang: "en",
        symbol: "XAUUSD",
        direction: "BUY",
        orderType: "limit",
        orderStatus: "filled",
        price: 2640,
        includePrice: true,
      }),
    ).toBe("Buy limit order filled, Gold, at 2640");

    expect(
      buildTradingVoicePhrase("order_open", {
        voiceLang: "vi",
        symbol: "XAUUSD",
        direction: "BUY",
        orderType: "chase",
        orderStatus: "open",
        price: 2650,
        includePrice: true,
      }),
    ).toBe("Đã đặt lệnh Chase Mua, Vàng, tại giá 2650");

    expect(
      buildTradingVoicePhrase("sl_tp_modify", {
        voiceLang: "en",
        symbol: "XAUUSD",
        orderType: "limit",
        orderStatus: "cancelled",
        price: 2640,
        includePrice: true,
      }),
    ).toBe("Limit order cancelled, Gold, at 2640");

    // Verify voice pack durations match true chime lengths (< 1s)
    expect(TRADING_SOUND_DURATIONS.voice.order_open).toBeLessThan(1);
    expect(TRADING_SOUND_DURATIONS.voice.tp_hit).toBeLessThan(1);
  });

  it("resets stale localStorage seq after server bootId change instead of dropping sound", () => {
    // Legacy numeric cursor must NOT block new seq=1 once server bootId is known
    expect(shouldSkipClaimedTradeSeq("20", "boot-new", 1)).toBe(false);
    // Different bootId from previous server run must NOT block new seq=1
    expect(shouldSkipClaimedTradeSeq("boot-old:20", "boot-new", 1)).toBe(false);
    // Same bootId deduplicates already-played seq <= storedSeq
    expect(shouldSkipClaimedTradeSeq("boot-a:5", "boot-a", 5)).toBe(true);
    expect(shouldSkipClaimedTradeSeq("boot-a:5", "boot-a", 4)).toBe(true);
    expect(shouldSkipClaimedTradeSeq("boot-a:5", "boot-a", 6)).toBe(false);
  });

  it("plays order_open at native 1.0 playbackRate and pitch for both BUY and SELL across all packs", async () => {
    const bufferPlaybackRates: number[] = [];
    const htmlPlaybackRates: number[] = [];
    const synthFrequencies: number[] = [];

    const mockCtx = {
      state: "running" as AudioContextState,
      currentTime: 0,
      destination: {},
      close: async () => {},
      resume: async () => {},
      createGain: () => ({
        gain: {
          value: 1,
          setValueAtTime: () => {},
          linearRampToValueAtTime: () => {},
          exponentialRampToValueAtTime: () => {},
        },
        connect: () => {},
      }),
      createBiquadFilter: () => ({
        type: "lowpass",
        frequency: { value: 0 },
        Q: { value: 0 },
        gain: { value: 0 },
        connect: () => {},
      }),
      createDynamicsCompressor: () => ({
        threshold: { value: 0 },
        knee: { value: 0 },
        ratio: { value: 0 },
        attack: { value: 0 },
        release: { value: 0 },
        connect: () => {},
      }),
      createBufferSource: () => {
        const s = {
          buffer: null as AudioBuffer | null,
          playbackRate: { value: 1 },
          onended: null as (() => void) | null,
          connect: () => {},
          start: () => {
            bufferPlaybackRates.push(s.playbackRate.value);
            queueMicrotask(() => s.onended?.());
          },
          stop: () => {},
        };
        return s;
      },
      createOscillator: () => ({
        type: "sine",
        frequency: {
          setValueAtTime: (hz: number) => {
            synthFrequencies.push(hz);
          },
        },
        connect: () => {},
        start: () => {},
        stop: () => {},
      }),
      decodeAudioData: async () => ({ duration: 1.85 }) as unknown as AudioBuffer,
    };

    class MockAudio {
      src: string;
      preload = "";
      volume = 1;
      playbackRate = 1;
      currentTime = 0;
      duration = 1.85;
      private listeners = new Map<string, Array<() => void>>();

      constructor(src = "") {
        this.src = src;
      }

      addEventListener(type: string, cb: () => void) {
        const arr = this.listeners.get(type) ?? [];
        arr.push(cb);
        this.listeners.set(type, arr);
      }

      removeEventListener(type: string, cb: () => void) {
        const arr = this.listeners.get(type);
        if (!arr) return;
        this.listeners.set(
          type,
          arr.filter((item) => item !== cb),
        );
      }

      pause() {}

      play() {
        htmlPlaybackRates.push(this.playbackRate);
        queueMicrotask(() => {
          for (const cb of this.listeners.get("ended") ?? []) cb();
        });
        return Promise.resolve();
      }
    }

    const g = globalThis as unknown as Record<string, unknown>;
    const prevWindow = Object.getOwnPropertyDescriptor(g, "window");
    const prevAudio = Object.getOwnPropertyDescriptor(g, "Audio");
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
      Object.defineProperty(g, "Audio", { value: MockAudio, configurable: true, writable: true });
      Object.defineProperty(g, "fetch", {
        value: async () => ({
          ok: true,
          arrayBuffer: async () => new ArrayBuffer(16),
        }),
        configurable: true,
        writable: true,
      });

      // Web Audio path (AudioContext running)
      for (const pack of ["ctrader", "tos", "mt5"] as const) {
        await playTradingSound("order_open", { pack, direction: "BUY", volume: 1 });
        await playTradingSound("order_open", { pack, direction: "SELL", volume: 1 });
      }
      expect(bufferPlaybackRates).toEqual([1, 1, 1, 1, 1, 1]);

      // HTMLAudioElement path (AudioContext suspended)
      mockCtx.state = "suspended";
      await playTradingSound("order_open", { pack: "ctrader", direction: "BUY", volume: 1 });
      await playTradingSound("order_open", { pack: "ctrader", direction: "SELL", volume: 1 });
      expect(htmlPlaybackRates).toEqual([1, 1]);

      // Web Audio synth fallback uses identical frequencies for BUY and SELL
      mockCtx.state = "running";
      synthesizeTradingSound(mockCtx as unknown as AudioContext, "order_open", "ctrader", {
        direction: "BUY",
        volume: 1,
      });
      const buyFreqs = synthFrequencies.splice(0);
      synthesizeTradingSound(mockCtx as unknown as AudioContext, "order_open", "ctrader", {
        direction: "SELL",
        volume: 1,
      });
      const sellFreqs = synthFrequencies.splice(0);
      expect(sellFreqs).toEqual(buyFreqs);
    } finally {
      resetSharedAudioForTest();
      if (prevWindow) Object.defineProperty(g, "window", prevWindow);
      else delete g.window;
      if (prevAudio) Object.defineProperty(g, "Audio", prevAudio);
      else delete g.Audio;
      if (prevFetch) Object.defineProperty(g, "fetch", prevFetch);
      else delete g.fetch;
    }
  });

  it("handles stop_market, stop_limit, partial_close, close-via-limit, and announceOrderType=false voices", () => {
    expect(ORDER_TYPE_VOICE_PRESETS.length).toBeGreaterThanOrEqual(8);

    expect(
      buildTradingVoicePhrase("order_open", {
        voiceLang: "en",
        symbol: "XAUUSD",
        direction: "SELL",
        orderType: "stop_market",
        orderStatus: "open",
        price: 2635,
        includePrice: true,
      }),
    ).toBe("Sell stop order placed, Gold, at 2635");

    expect(
      buildTradingVoicePhrase("order_open", {
        voiceLang: "vi",
        symbol: "XAUUSD",
        direction: "BUY",
        orderType: "stop_limit",
        orderStatus: "open",
        price: 2655,
        includePrice: true,
      }),
    ).toBe("Đã đặt lệnh chờ Stop Limit Mua, Vàng, tại giá 2655");

    expect(
      buildTradingVoicePhrase("order_open", {
        voiceLang: "en",
        symbol: "XAUUSD",
        direction: "BUY",
        orderType: "limit",
        orderStatus: "open",
        announceOrderType: false,
        price: 2640,
        includePrice: true,
      }),
    ).toBe("Buy pending order placed, Gold, at 2640");

    expect(
      buildTradingVoicePhrase("partial_close", {
        voiceLang: "en",
        symbol: "XAUUSD",
        orderType: "limit",
        orderStatus: "filled",
        price: 2662,
        includePrice: true,
      }),
    ).toBe("Partial close via limit, Gold, at 2662");

    expect(
      buildTradingVoicePhrase("partial_close", {
        voiceLang: "vi",
        symbol: "XAUUSD",
        orderType: "chase",
        orderStatus: "filled",
        price: 2662,
        includePrice: true,
      }),
    ).toBe("Chốt một phần bằng lệnh Chase, Vàng, tại giá 2662");

    expect(
      buildTradingVoicePhrase("manual_close_profit", {
        voiceLang: "vi",
        symbol: "XAUUSD",
        orderType: "limit",
        price: 2670,
        profit: 120,
        includePrice: true,
        includeProfit: true,
      }),
    ).toBe("Đóng lệnh Limit có lời, Vàng, tại giá 2670, lãi 120 đô");

    expect(
      buildTradingVoicePhrase("sl_tp_modify", {
        voiceLang: "en",
        symbol: "XAUUSD",
        direction: "BUY",
        orderType: "limit",
        orderStatus: "cancelled",
        price: 2640,
        includePrice: true,
      }),
    ).toBe("Buy limit order cancelled, Gold, at 2640");
  });

  it("gates pending/cancelled alerts via onPendingOrder and infers MT5 orderType from comments", () => {
    const disabledPending = { ...DEFAULT_TRADING_SOUND_SETTINGS, onPendingOrder: false };
    expect(isTradingSoundEventEnabled("order_open", disabledPending, { orderStatus: "open" })).toBe(
      false,
    );
    expect(isTradingSoundEventEnabled("sl_tp_modify", disabledPending, { orderStatus: "cancelled" })).toBe(
      false,
    );
    expect(isTradingSoundEventEnabled("order_open", disabledPending, { orderStatus: "filled" })).toBe(
      true,
    );

    expect(inferOrderTypeFromComment("Buy Limit XAUUSD")).toBe("limit");
    expect(inferOrderTypeFromComment("Sell Stop-Limit EURUSD")).toBe("stop_limit");
    expect(inferOrderTypeFromComment("Buy Stop GBPUSD")).toBe("stop_market");
    expect(inferOrderTypeFromComment("Chase fill")).toBe("chase");
    expect(inferOrderTypeFromComment("Manual trade")).toBeUndefined();
  });
});
