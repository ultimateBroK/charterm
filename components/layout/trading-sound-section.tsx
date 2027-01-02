"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckIcon,
  FolderUpIcon,
  PlayIcon,
  SquareIcon,
  Trash2Icon,
  Volume2Icon,
} from "lucide-react";
import { CollapsibleContent, ToggleChevron } from "@/components/panelui/collapsible-motion";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Label } from "@/components/panelui/label";
import { Slider } from "@/components/panelui/slider";
import { Spinner } from "@/components/panelui/spinner";
import { Switch } from "@/components/panelui/switch";
import { useI18n } from "@/lib/i18n";
import { useDeskContext } from "@/components/layout/desk-providers";
import {
  DEFAULT_TRADING_SOUND_SETTINGS,
  isTradingSoundAudible,
  sanitizeTradingSoundSettings,
  type LabSettings,
  type TradingSoundPack,
  type TradingSoundSettings,
  type TradingTtsEngine,
} from "@/lib/lab-settings";
import {
  buildTradingVoicePhrase,
  getVoicesForEngineAndLang,
  ORDER_TYPE_VOICE_PRESETS,
  TRADING_SOUND_DURATIONS,
  TRADING_SOUND_EVENT_META,
  TRADING_SOUND_PACK_META,
  type OrderTypeVoicePreset,
} from "@/lib/audio/sound-packs";
import type { TradeOrderStatus, TradeOrderType } from "@/lib/mt5/trade-events";
import {
  clearAllCustomTradingClips,
  deleteCustomTradingClip,
  importPlatformAudioFiles,
  playTradingSound,
  preloadCustomTradingClips,
  preloadTradingSoundPack,
  saveCustomTradingClip,
  stopAllTradingSounds,
  unlockTradingAudio,
  type PlayTradingSoundOptions,
  type TradingSoundEventKind,
  type TtsPlaybackStatus,
} from "@/lib/audio/trading-sound";
import { cn } from "@/lib/utils";
import { SETTINGS_OPTION, SETTINGS_SECTION, SETTINGS_SEGMENT } from "@/components/settings/settings-styles";
import {
  FROSTED_PANEL_SUBCARD,
} from "@/components/panelui/frosted-surface";
import {
  AudioConsoleCard,
  AudioEventRow,
  AudioMasterCard,
} from "@/components/settings/decks/audio-panel-primitives";

const SPEED_PRESETS = [0.9, 1.0, 1.1, 1.2] as const;

export function TradingSoundSection({
  settings,
  onChange,
}: {
  settings: LabSettings;
  onChange: (next: LabSettings) => void;
}) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const desk = useDeskContext();
  const previewSymbol = desk?.activeSymbol || "XAUUSD";
  const { previewPrice, previewSl, previewTp } = (() => {
    const sym = previewSymbol.toUpperCase();
    if (sym.includes("BTC")) return { previewPrice: 94250, previewSl: 93500, previewTp: 95800 };
    if (sym.includes("ETH")) return { previewPrice: 3340.5, previewSl: 3290, previewTp: 3440 };
    if (sym.includes("XAU") || sym.includes("GOLD")) return { previewPrice: 2650.5, previewSl: 2640, previewTp: 2670 };
    if (sym.includes("JPY")) return { previewPrice: 154.25, previewSl: 153.85, previewTp: 155.1 };
    if (sym.includes("US30")) return { previewPrice: 43850, previewSl: 43650, previewTp: 44250 };
    if (sym.includes("NAS") || sym.includes("US100")) return { previewPrice: 20850, previewSl: 20750, previewTp: 21050 };
    return { previewPrice: 1.0845, previewSl: 1.0815, previewTp: 1.0905 };
  })();

  const sound = sanitizeTradingSoundSettings(
    settings.tradingSounds ?? DEFAULT_TRADING_SOUND_SETTINGS,
  );
  const lastVolumeRef = useRef<number>(
    sound.volume > 0 ? sound.volume : DEFAULT_TRADING_SOUND_SETTINGS.volume,
  );
  if (sound.volume > 0) {
    lastVolumeRef.current = sound.volume;
  }
  const soundAudible = isTradingSoundAudible(sound);
  const volumePct = Math.round(sound.volume * 100);
  const [customClips, setCustomClips] = useState<
    Partial<Record<TradingSoundEventKind, string>>
  >({});
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [demoPlaying, setDemoPlaying] = useState(false);
  const [activePreviewKind, setActivePreviewKind] = useState<TradingSoundEventKind | null>(null);
  const [activeOrderPresetId, setActiveOrderPresetId] = useState<string>("limit_open");
  const [voiceStatus, setVoiceStatus] = useState<TtsPlaybackStatus>("idle");
  const [eventsExpanded, setEventsExpanded] = useState(false);
  const [importExpanded, setImportExpanded] = useState(false);

  const bulkInputRef = useRef<HTMLInputElement | null>(null);
  const demoCancelRef = useRef(false);

  useEffect(() => {
    let active = true;
    void preloadCustomTradingClips().then((names) => {
      if (active) setCustomClips(names);
    });
    return () => {
      active = false;
      demoCancelRef.current = true;
    };
  }, []);

  useEffect(() => {
    preloadTradingSoundPack(sound.pack);
  }, [sound.pack]);

  const updateSound = (patch: Partial<TradingSoundSettings>) => {
    onChange({
      ...settings,
      tradingSounds: sanitizeTradingSoundSettings({ ...sound, ...patch }),
    });
  };

  const stopPlayback = () => {
    demoCancelRef.current = true;
    setDemoPlaying(false);
    setActivePreviewKind(null);
    setVoiceStatus("idle");
    stopAllTradingSounds();
  };

  const sampleProfitFor = (kind: TradingSoundEventKind): number | undefined => {
    if (kind === "tp_hit") return 125;
    if (kind === "manual_close_profit") return 64.5;
    if (kind === "sl_hit") return -48;
    if (kind === "manual_close_loss") return -22.5;
    return undefined;
  };

  const dispatchTradeToastPreview = (
    kind: TradingSoundEventKind,
    opts?: {
      direction?: "BUY" | "SELL";
      orderType?: TradeOrderType;
      orderStatus?: TradeOrderStatus;
      price?: number;
    },
  ) => {
    if (typeof window === "undefined") return;
    const eventPrice =
      opts?.price ??
      (kind === "tp_hit" ? previewTp : kind === "sl_hit" ? previewSl : previewPrice);
    window.dispatchEvent(
      new CustomEvent("charterm:trade-toast-preview", {
        detail: {
          kind,
          ticket: 1,
          symbol: previewSymbol,
          direction: opts?.direction ?? "BUY",
          orderType: opts?.orderType,
          orderStatus: opts?.orderStatus,
          volume: 1,
          volumeLabel: "1 GOLD",
          venue: "propr",
          price: eventPrice,
          profit: sampleProfitFor(kind),
          sl: kind === "order_open" || kind === "sl_tp_modify" ? previewSl : undefined,
          tp: kind === "order_open" || kind === "sl_tp_modify" ? previewTp : undefined,
          slChanged: kind === "sl_tp_modify" && opts?.orderStatus !== "cancelled" ? true : undefined,
          tpChanged: kind === "sl_tp_modify" && opts?.orderStatus !== "cancelled" ? true : undefined,
          timestamp: Date.now(),
        },
      }),
    );
  };

  const previewSound = (
    kind: TradingSoundEventKind,
    overrides?: Partial<PlayTradingSoundOptions> & { soundPatch?: Partial<TradingSoundSettings> },
  ): Promise<void> => {
    unlockTradingAudio();
    demoCancelRef.current = true;
    setDemoPlaying(false);
    const merged = overrides?.soundPatch
      ? sanitizeTradingSoundSettings({ ...sound, ...overrides.soundPatch })
      : sound;
    const voiceId = merged.voiceLang === "vi" ? merged.ttsVoiceVi : merged.ttsVoiceEn;

    setActivePreviewKind(kind);
    if (!overrides?.ignoreCustomClip) {
      dispatchTradeToastPreview(kind, {
        direction: overrides?.direction ?? "BUY",
        orderType: overrides?.orderType,
        orderStatus: overrides?.orderStatus,
        price: overrides?.price,
      });
    }
    return playTradingSound(kind, {
      volume: Math.max(0.25, merged.volume),
      pack: merged.pack,
      voiceLang: merged.voiceLang,
      ttsEngine: merged.ttsEngine,
      ttsVoice: voiceId,
      ttsSpeed: merged.ttsSpeed,
      voiceAfterSound: merged.voiceAfterSound,
      voiceIncludePrice: merged.voiceIncludePrice,
      voiceIncludeProfit: merged.voiceIncludeProfit,
      voiceAnnounceOrderType: merged.voiceAnnounceOrderType,
      symbol: previewSymbol,
      price: kind === "tp_hit" ? previewTp : kind === "sl_hit" ? previewSl : previewPrice,
      profit: sampleProfitFor(kind),
      sl: previewSl,
      tp: previewTp,
      slChanged: kind === "sl_tp_modify" ? true : undefined,
      tpChanged: kind === "sl_tp_modify" ? true : undefined,
      direction: "BUY",
      interrupt: true,
      onVoiceStatusChange: setVoiceStatus,
      ...overrides,
    }).finally(() => {
      setActivePreviewKind((cur) => (cur === kind ? null : cur));
    });
  };

  const previewOrderPreset = (preset: OrderTypeVoicePreset) => {
    setActiveOrderPresetId(preset.id);
    void previewSound(preset.kind, {
      direction: preset.direction,
      orderType: preset.orderType,
      orderStatus: preset.orderStatus,
      symbol: previewSymbol,
      price: previewPrice,
      tp: preset.tp !== undefined ? previewTp : undefined,
      sl: preset.sl !== undefined ? previewSl : undefined,
      slChanged: preset.kind === "sl_tp_modify" && preset.orderStatus !== "cancelled" ? true : undefined,
      tpChanged: preset.kind === "sl_tp_modify" && preset.orderStatus !== "cancelled" ? true : undefined,
    });
  };

  const handleSelectPack = (pack: TradingSoundPack) => {
    preloadTradingSoundPack(pack);
    updateSound({ pack });
    void previewSound("order_open", {
      soundPatch: { pack },
      ignoreCustomClip: true,
    });
  };

  const handleDemoSequence = async () => {
    if (demoPlaying) {
      stopPlayback();
      return;
    }
    unlockTradingAudio();
    stopAllTradingSounds();
    demoCancelRef.current = false;
    setDemoPlaying(true);

    const sequence: TradingSoundEventKind[] = [
      "order_open",
      "sl_tp_modify",
      "partial_close",
      "tp_hit",
    ];
    const voiceId = sound.voiceLang === "vi" ? sound.ttsVoiceVi : sound.ttsVoiceEn;

    for (const kind of sequence) {
      if (demoCancelRef.current) break;
      setActivePreviewKind(kind);
      dispatchTradeToastPreview(kind);
      await playTradingSound(kind, {
        volume: Math.max(0.25, sound.volume),
        pack: sound.pack,
        voiceLang: sound.voiceLang,
        ttsEngine: sound.ttsEngine,
        ttsVoice: voiceId,
        ttsSpeed: sound.ttsSpeed,
        voiceAfterSound: sound.voiceAfterSound,
        voiceIncludePrice: sound.voiceIncludePrice,
        voiceIncludeProfit: sound.voiceIncludeProfit,
        symbol: previewSymbol,
        price: kind === "tp_hit" ? previewTp : previewPrice,
        profit: sampleProfitFor(kind),
        sl: previewSl,
        tp: previewTp,
        slChanged: kind === "sl_tp_modify" ? true : undefined,
        tpChanged: kind === "sl_tp_modify" ? true : undefined,
        direction: "BUY",
        interrupt: false,
        onVoiceStatusChange: setVoiceStatus,
      });
      if (demoCancelRef.current) break;
      await new Promise<void>((r) => window.setTimeout(r, 220));
    }

    if (!demoCancelRef.current) {
      setDemoPlaying(false);
      setActivePreviewKind(null);
      setVoiceStatus("idle");
    }
  };

  const handleUploadSingle = async (
    kind: TradingSoundEventKind,
    file: File | undefined,
  ) => {
    if (!file) return;
    try {
      const savedName = await saveCustomTradingClip(kind, file);
      setCustomClips((prev) => ({ ...prev, [kind]: savedName }));
      setImportNotice(null);
      void previewSound(kind);
    } catch {
      // ignore storage error
    }
  };

  const handleClearSingle = async (kind: TradingSoundEventKind) => {
    await deleteCustomTradingClip(kind);
    setCustomClips((prev) => {
      const next = { ...prev };
      delete next[kind];
      return next;
    });
  };

  const handleBulkImport = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    try {
      const result = await importPlatformAudioFiles(Array.from(files));
      const mappedCount = Object.keys(result.mapped).length;
      if (mappedCount > 0) {
        setCustomClips((prev) => ({ ...prev, ...result.mapped }));
        const sampleKind = Object.keys(result.mapped)[0] as TradingSoundEventKind;
        void previewSound(sampleKind);
      }
      if (isVi) {
        setImportNotice(
          mappedCount > 0
            ? `Đã tự động gán ${mappedCount} sự kiện${
                result.unmapped.length > 0
                  ? ` (${result.unmapped.length} file không rõ tên)`
                  : ""
              }.`
            : "Không nhận diện được tên file chuẩn (ok.wav, stops.wav, OrderFilled.wav, TargetFilled.wav, StopFilled.wav...). Hãy gắn tay từng dòng trong mục 8 sự kiện.",
        );
      } else {
        setImportNotice(
          mappedCount > 0
            ? `Auto-mapped ${mappedCount} event slot(s)${
                result.unmapped.length > 0
                  ? ` (${result.unmapped.length} unrecognized)`
                  : ""
              }.`
            : "No standard filenames recognized (ok.wav, stops.wav, OrderFilled.wav, TargetFilled.wav, StopFilled.wav...). Assign manually per event.",
        );
      }
    } catch {
      // ignore
    }
  };

  const handleClearAllClips = async () => {
    await clearAllCustomTradingClips();
    setCustomClips({});
    setImportNotice(null);
  };

  const activePackMeta =
    TRADING_SOUND_PACK_META.find((p) => p.id === sound.pack) ??
    TRADING_SOUND_PACK_META[0];
  const customCount = Object.keys(customClips).length;
  const enabledEventsCount = TRADING_SOUND_EVENT_META.filter(
    (m) => sound[m.settingKey],
  ).length;
  const showVoiceControls = sound.pack === "voice" || sound.voiceAfterSound;
  const voiceOptions = getVoicesForEngineAndLang(sound.ttsEngine, sound.voiceLang);
  const currentVoiceId = sound.voiceLang === "vi" ? sound.ttsVoiceVi : sound.ttsVoiceEn;

  return (
    <section
      data-testid="trading-sound-settings"
      className="@container space-y-3 min-w-0 [&_[data-slot=label-text]>span]:whitespace-normal"
    >
      {/* Master Header */}
      <AudioMasterCard
        id="trading-sound-master"
        audible={soundAudible}
        enabled={sound.enabled}
        title={isVi ? "Âm thanh giao dịch" : "Trading sounds"}
        description={
          isVi
            ? "Báo mở, đóng lệnh và thay đổi SL/TP trên MT5 và Propr."
            : "Alerts for trades and SL/TP changes on MT5 and Propr."
        }
        onCheckedChange={(enabled) => {
          if (enabled) {
            unlockTradingAudio();
            updateSound({
              enabled: true,
              volume: sound.volume > 0 ? sound.volume : lastVolumeRef.current,
            });
          } else {
            stopPlayback();
            updateSound({ enabled: false });
          }
        }}
      />

      {/* Main Audio Console Body */}
      <AudioConsoleCard enabled={sound.enabled}>
        {/* 1. Platform Sound Pack Grid (7 packs) + Volume */}
        <div className={cn("space-y-3", SETTINGS_SECTION)}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label className="w-auto text-xs font-semibold text-foreground">
              {isVi ? "Gói âm thanh" : "Sound pack"}
            </Label>
            <div className="flex items-center gap-2">
              {voiceStatus !== "idle" && (
                <span className="inline-flex items-center gap-1.5 rounded-md bg-primary/10 px-2 py-0.5 text-micro font-mono text-primary">
                  {voiceStatus === "loading" ? (
                    <Spinner variant="dither" size="sm" className="size-3" aria-hidden="true" role={undefined} />
                  ) : (
                    <Volume2Icon className="size-3" aria-hidden="true" />
                  )}
                  <span>
                    {voiceStatus === "loading"
                      ? isVi
                        ? "Đang tạo giọng..."
                        : "Generating..."
                      : isVi
                        ? "Đang đọc"
                        : "Speaking"}
                  </span>
                </span>
              )}
              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={!sound.enabled}
                onClick={() => void handleDemoSequence()}
                className="h-8 sm:h-7 px-2.5 text-micro gap-1.5"
              >
                {demoPlaying ? (
                  <>
                    <SquareIcon className="size-3" aria-hidden="true" />
                    <span>{isVi ? "Dừng" : "Stop"}</span>
                  </>
                ) : (
                  <>
                    <PlayIcon className="size-3" aria-hidden="true" />
                    <span>{isVi ? "Nghe thử" : "Demo"}</span>
                  </>
                )}
              </Button>
            </div>
          </div>

          <div
            role="radiogroup"
            aria-label={isVi ? "Gói âm thanh Trading" : "Trading Sound Pack"}
            className="grid grid-cols-1 @sm:grid-cols-2 @4xl:grid-cols-4 gap-1.5"
          >
            {TRADING_SOUND_PACK_META.map((packMeta) => {
              const active = sound.pack === packMeta.id;
              return (
                <button
                  key={packMeta.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  disabled={!sound.enabled}
                  onClick={() => handleSelectPack(packMeta.id)}
                  className={cn(
                    "flex min-h-11 flex-wrap items-center justify-between gap-x-2 gap-y-0.5 px-3 py-2 text-left touch-manipulation cursor-pointer outline-none",
                    SETTINGS_OPTION,
                  )}
                >
                  <span className="flex items-center gap-1.5 text-xs font-medium">
                    {active && <CheckIcon className="size-3.5 shrink-0" aria-hidden="true" />}
                    <span>{packMeta.name}</span>
                  </span>
                  <span className="text-micro text-muted-foreground shrink-0">
                    {packMeta.tag}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="text-micro text-muted-foreground leading-snug">
            {isVi ? activePackMeta.descVi : activePackMeta.descEn}
          </p>

          {/* 2. Volume Slider */}
          <div className="border-t border-border-subtle pt-3">
            <Slider
              variant="fill"
              size="md"
              color="primary"
              value={volumePct}
              min={0}
              max={100}
              step={5}
              disabled={!sound.enabled}
              label={isVi ? "Âm lượng" : "Volume"}
              format={(v) => `${v}%`}
              onValueChange={(val) => {
                const next = Array.isArray(val) ? (val[0] ?? 0) : val;
                updateSound({ volume: next / 100 });
              }}
            />
          </div>
        </div>

        {/* 3. Voice Synthesis Rack (container-responsive, zero overflow at 320px+) */}
        <div className={cn("space-y-3 min-w-0", SETTINGS_SECTION)}>
          {sound.pack !== "voice" && (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <Label
                  htmlFor="trading-sound-voice-after"
                  className="text-xs font-semibold leading-tight block"
                >
                  {isVi ? "Đọc giọng nói sau âm thanh" : "Voice callout after sound"}
                </Label>
                <p className="text-micro text-muted-foreground leading-snug mt-0.5">
                  {isVi
                    ? "Hết tiếng chuông mới đọc sự kiện + cặp tiền MT5"
                    : "Speaks the MT5 event and symbol cleanly after the chime ends"}
                </p>
              </div>
              <Switch
                id="trading-sound-voice-after"
                checked={sound.voiceAfterSound}
                disabled={!sound.enabled}
                onCheckedChange={(voiceAfterSound) => {
                  updateSound({ voiceAfterSound });
                  if (voiceAfterSound) {
                    void previewSound("order_open", {
                      soundPatch: { voiceAfterSound: true },
                    });
                  }
                }}
              />
            </div>
          )}

          {showVoiceControls && (
            <div className="space-y-3 border-t border-border-subtle pt-3">
              {/* Price & P/L Toggles */}
              <div className="grid grid-cols-1 @md:grid-cols-2 gap-2.5">
                <div className={cn("flex items-center justify-between gap-2 rounded-lg px-3 py-2", FROSTED_PANEL_SUBCARD)}>
                  <div className="min-w-0 flex-1">
                    <Label
                      htmlFor="trading-sound-voice-price"
                      className="text-xs font-medium leading-tight block"
                    >
                      {isVi ? "Đọc kèm giá khớp & TP/SL" : "Speak price & TP/SL levels"}
                    </Label>
                    <p className="text-micro text-muted-foreground leading-snug mt-0.5">
                      {isVi
                        ? `VD: giá ${previewPrice}, TP ${previewTp}, SL ${previewSl}`
                        : `e.g. at ${previewPrice}, TP ${previewTp}, SL ${previewSl}`}
                    </p>
                  </div>
                  <Switch
                    id="trading-sound-voice-price"
                    checked={sound.voiceIncludePrice}
                    disabled={!sound.enabled}
                    onCheckedChange={(voiceIncludePrice) => {
                      updateSound({ voiceIncludePrice });
                      void previewSound("order_open", {
                        soundPatch: { voiceIncludePrice },
                      });
                    }}
                  />
                </div>

                <div className={cn("flex items-center justify-between gap-2 rounded-lg px-3 py-2", FROSTED_PANEL_SUBCARD)}>
                  <div className="min-w-0 flex-1">
                    <Label
                      htmlFor="trading-sound-voice-profit"
                      className="text-xs font-medium leading-tight block"
                    >
                      {isVi ? "Đọc kèm Lãi/Lỗ khi đóng lệnh" : "Speak realized P/L on close"}
                    </Label>
                    <p className="text-micro text-muted-foreground leading-snug mt-0.5">
                      {isVi ? 'VD: "lãi 125 đô" / "lỗ 48 đô"' : 'e.g. "plus 125 dollars" / "minus 48"'}
                    </p>
                  </div>
                  <Switch
                    id="trading-sound-voice-profit"
                    checked={sound.voiceIncludeProfit}
                    disabled={!sound.enabled}
                    onCheckedChange={(voiceIncludeProfit) => {
                      updateSound({ voiceIncludeProfit });
                      void previewSound("tp_hit", {
                        soundPatch: { voiceIncludeProfit },
                      });
                    }}
                  />
                </div>

                <div className={cn("flex items-center justify-between gap-2 rounded-lg px-3 py-2", FROSTED_PANEL_SUBCARD)}>
                  <div className="min-w-0 flex-1">
                    <Label
                      htmlFor="trading-sound-voice-order-type"
                      className="text-xs font-medium leading-tight block"
                    >
                      {isVi ? "Đọc riêng từng loại lệnh" : "Speak distinct order types"}
                    </Label>
                    <p className="text-micro text-muted-foreground leading-snug mt-0.5">
                      Market, Limit, Stop, Stop Limit, Chase
                    </p>
                  </div>
                  <Switch
                    id="trading-sound-voice-order-type"
                    checked={sound.voiceAnnounceOrderType}
                    disabled={!sound.enabled}
                    onCheckedChange={(voiceAnnounceOrderType) => {
                      updateSound({ voiceAnnounceOrderType });
                      const preset =
                        ORDER_TYPE_VOICE_PRESETS.find((p) => p.id === activeOrderPresetId) ??
                        ORDER_TYPE_VOICE_PRESETS[1]!;
                      void previewSound(preset.kind, {
                        soundPatch: { voiceAnnounceOrderType },
                        direction: preset.direction,
                        orderType: preset.orderType,
                        orderStatus: preset.orderStatus,
                        tp: preset.tp !== undefined ? previewTp : undefined,
                        sl: preset.sl !== undefined ? previewSl : undefined,
                      });
                    }}
                  />
                </div>

                <div className={cn("flex items-center justify-between gap-2 rounded-lg px-3 py-2", FROSTED_PANEL_SUBCARD)}>
                  <div className="min-w-0 flex-1">
                    <Label
                      htmlFor="trading-sound-pending-order"
                      className="text-xs font-medium leading-tight block"
                    >
                      {isVi ? "Báo đặt & huỷ lệnh chờ" : "Pending & cancel alerts"}
                    </Label>
                    <p className="text-micro text-muted-foreground leading-snug mt-0.5">
                      {isVi
                        ? "Limit / Stop / Stop Limit / Chase đặt & huỷ"
                        : "Open / Cancelled Limit, Stop, Chase"}
                    </p>
                  </div>
                  <Switch
                    id="trading-sound-pending-order"
                    checked={sound.onPendingOrder}
                    disabled={!sound.enabled}
                    onCheckedChange={(onPendingOrder) => {
                      updateSound({ onPendingOrder });
                      if (onPendingOrder) {
                        setActiveOrderPresetId("limit_open");
                        void previewSound("order_open", {
                          soundPatch: { onPendingOrder },
                          orderType: "limit",
                          orderStatus: "open",
                        });
                      }
                    }}
                  />
                </div>
              </div>

              {/* Engine + Language + Speech Speed — container-responsive grid so NOTHING ever clips */}
              <div className="grid grid-cols-1 @sm:grid-cols-2 @lg:grid-cols-3 gap-2.5">
                {/* TTS Engine */}
                <div className="space-y-1.5 min-w-0">
                  <Label className="text-micro font-medium text-muted-foreground block">
                    {isVi ? "Model đọc" : "TTS Engine"}
                  </Label>
                  <ButtonGroup className="w-full *:flex-1">
                    {(
                      [
                        { id: "kokoro", label: "Local AI" },
                        { id: "browser", label: "Browser" },
                      ] as const satisfies readonly { id: TradingTtsEngine; label: string }[]
                    ).map((eng) => (
                      <Button
                        key={eng.id}
                        type="button"
                        variant="ghost"
                        size="xs"
                        disabled={!sound.enabled}
                        aria-pressed={sound.ttsEngine === eng.id}
                        data-active={sound.ttsEngine === eng.id || undefined}
                        onClick={() => {
                          updateSound({ ttsEngine: eng.id });
                          void previewSound("order_open", {
                            soundPatch: { ttsEngine: eng.id },
                            ignoreCustomClip: true,
                          });
                        }}
                        className="h-8 sm:h-7 px-2 text-micro font-medium touch-manipulation"
                      >
                        {eng.label}
                      </Button>
                    ))}
                  </ButtonGroup>
                </div>

                {/* Voice Language */}
                <div className="space-y-1.5 min-w-0">
                  <Label className="text-micro font-medium text-muted-foreground block">
                    {isVi ? "Ngôn ngữ giọng" : "Voice Language"}
                  </Label>
                  <ButtonGroup className="w-full *:flex-1">
                    {(["en", "vi"] as const).map((lang) => (
                      <Button
                        key={lang}
                        type="button"
                        variant="ghost"
                        size="xs"
                        disabled={!sound.enabled}
                        aria-pressed={sound.voiceLang === lang}
                        data-active={sound.voiceLang === lang || undefined}
                        onClick={() => {
                          updateSound({ voiceLang: lang });
                          void previewSound("tp_hit", {
                            soundPatch: { voiceLang: lang },
                            ignoreCustomClip: true,
                          });
                        }}
                        className="h-8 sm:h-7 px-2 text-micro font-mono uppercase touch-manipulation"
                      >
                        {lang === "en" ? "EN" : "VI"}
                      </Button>
                    ))}
                  </ButtonGroup>
                </div>

                {/* Speech Speed */}
                <div className="space-y-1.5 min-w-0 @sm:col-span-2 @lg:col-span-1">
                  <Label className="text-micro font-medium text-muted-foreground block">
                    {isVi ? "Tốc độ đọc" : "Speech speed"}
                  </Label>
                  <ButtonGroup className="w-full *:flex-1">
                    {(() => {
                      const nearestSpeed = SPEED_PRESETS.reduce((best, cand) =>
                        Math.abs(sound.ttsSpeed - cand) < Math.abs(sound.ttsSpeed - best)
                          ? cand
                          : best,
                      );
                      return SPEED_PRESETS.map((spd) => {
                        const active = spd === nearestSpeed;
                        return (
                          <Button
                            key={spd}
                            type="button"
                            variant="ghost"
                            size="xs"
                            disabled={!sound.enabled}
                            aria-pressed={active}
                            data-active={active || undefined}
                            onClick={() => {
                              updateSound({ ttsSpeed: spd });
                              void previewSound("order_open", {
                                soundPatch: { ttsSpeed: spd },
                                ignoreCustomClip: true,
                              });
                            }}
                            className="h-8 sm:h-7 px-1.5 text-micro font-mono tabular-nums touch-manipulation"
                          >
                            {spd.toFixed(1)}x
                          </Button>
                        );
                      });
                    })()}
                  </ButtonGroup>
                </div>
              </div>

              {/* Local Neural Voice Picker */}
              {voiceOptions.length > 0 && (
                <div className="space-y-1.5">
                  <Label className="text-micro font-medium text-muted-foreground block">
                    {sound.voiceLang === "vi"
                      ? isVi
                        ? "Giọng tiếng Việt (Piper, Offline 100%)"
                        : "Vietnamese Voice (Piper, Offline)"
                      : isVi
                        ? "Giọng Kokoro-82M FP32 (Offline 100%)"
                        : "Kokoro-82M FP32 Voice (Offline)"}
                  </Label>
                  <div className="grid grid-cols-1 @sm:grid-cols-2 @4xl:grid-cols-4 gap-1.5">
                    {voiceOptions.map((v) => {
                      const selected = currentVoiceId === v.id;
                      return (
                        <button
                          key={v.id}
                          aria-pressed={selected}
                          type="button"
                          disabled={!sound.enabled}
                          onClick={() => {
                            const patch: Partial<TradingSoundSettings> =
                              sound.voiceLang === "vi"
                                ? { ttsVoiceVi: v.id }
                                : { ttsVoiceEn: v.id };
                            updateSound(patch);
                            void previewSound("order_open", {
                              soundPatch: patch,
                              ignoreCustomClip: true,
                            });
                          }}
                          className={cn(
                            "flex items-center justify-between gap-1.5 min-h-[38px] sm:min-h-[32px] rounded-lg border px-2.5 py-1.5 text-micro font-medium text-left transition-colors cursor-pointer touch-manipulation outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            SETTINGS_OPTION,
                          )}
                        >
                          <span className="min-w-0 leading-snug">{isVi ? v.labelVi : v.labelEn}</span>
                          {selected && <CheckIcon className="size-3.5 shrink-0" aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Order-Type Voice Presets */}
              {(() => {
                const selectedPreset =
                  ORDER_TYPE_VOICE_PRESETS.find((p) => p.id === activeOrderPresetId) ??
                  ORDER_TYPE_VOICE_PRESETS[1]!;
                const samplePhrase = buildTradingVoicePhrase(selectedPreset.kind, {
                  voiceLang: sound.voiceLang,
                  symbol: previewSymbol,
                  direction: selectedPreset.direction,
                  orderType: selectedPreset.orderType,
                  orderStatus: selectedPreset.orderStatus,
                  announceOrderType: sound.voiceAnnounceOrderType,
                  price: previewPrice,
                  tp: selectedPreset.tp !== undefined ? previewTp : undefined,
                  sl: selectedPreset.sl !== undefined ? previewSl : undefined,
                  slChanged:
                    selectedPreset.kind === "sl_tp_modify" &&
                    selectedPreset.orderStatus !== "cancelled"
                      ? true
                      : undefined,
                  tpChanged:
                    selectedPreset.kind === "sl_tp_modify" &&
                    selectedPreset.orderStatus !== "cancelled"
                      ? true
                      : undefined,
                  includePrice: sound.voiceIncludePrice,
                  includeProfit: sound.voiceIncludeProfit,
                });
                return (
                  <div className="space-y-1.5 border-t border-border-subtle pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Label className="w-auto text-xs font-medium">
                        {isVi ? "Nghe thử theo loại lệnh" : "Voice previews by order type"}
                      </Label>
                      <span className="text-micro font-mono text-muted-foreground/80">
                        {isVi ? "Chọn lệnh để nghe và xem thông báo" : "Select an order to hear and preview the alert"}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {ORDER_TYPE_VOICE_PRESETS.map((preset) => {
                        const isSelected = selectedPreset.id === preset.id;
                        return (
                          <button
                            key={preset.id}
                            aria-pressed={isSelected}
                            type="button"
                            disabled={!sound.enabled}
                            onClick={() => previewOrderPreset(preset)}
                            className={cn(
                              "inline-flex items-center gap-1.5 min-h-[30px] rounded-lg border px-2 py-1 text-micro font-medium transition-colors cursor-pointer touch-manipulation outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-45",
                              SETTINGS_SEGMENT,
                            )}
                          >
                            <PlayIcon className="size-2.5 shrink-0 opacity-75" />
                            <span>{isVi ? preset.labelVi : preset.labelEn}</span>
                            <span className="text-micro font-mono uppercase opacity-65">
                              {preset.badge}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    {samplePhrase && (
                      <p className={cn("rounded-lg px-2.5 py-1.5 text-micro font-mono text-foreground/85 leading-snug", FROSTED_PANEL_SUBCARD)}>
                        “{samplePhrase}”
                      </p>
                    )}
                  </div>
                );
              })()}
            </div>
          )}
        </div>

        {/* 4. Collapsible 8 Per-Event Toggles */}
        <div className={cn("space-y-2", SETTINGS_SECTION)}>
          <button
            type="button"
            onClick={() => setEventsExpanded((v) => !v)}
            aria-expanded={eventsExpanded}
            className="w-full min-h-[36px] flex items-center justify-between gap-2 text-left py-1 cursor-pointer group touch-manipulation outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
          >
            <span className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors">
              {isVi ? "Tùy chỉnh 8 sự kiện chi tiết" : "Customize 8 trade events"}
            </span>
            <span className="flex items-center gap-1.5 text-micro font-mono text-muted-foreground shrink-0">
              <span>{enabledEventsCount}/8</span>
              <ToggleChevron open={eventsExpanded} className="size-4" />
            </span>
          </button>

          <CollapsibleContent open={eventsExpanded} innerClassName="space-y-1.5 pt-1">
              {TRADING_SOUND_EVENT_META.map((row) => {
                const checked = sound[row.settingKey];
                const customName = customClips[row.kind];
                const inputId = `trading-sound-upload-${row.kind}`;
                const isRowActive = activePreviewKind === row.kind;
                return (
                  <AudioEventRow
                    key={row.kind}
                    switchId={`trading-sound-${row.kind}`}
                    uploadInputId={inputId}
                    title={isVi ? row.vi : row.en}
                    hint={
                      customName
                        ? `${isVi ? "File riêng:" : "Custom:"} ${customName}`
                        : isVi
                          ? row.hintVi
                          : row.hintEn
                    }
                    checked={checked}
                    disabled={!sound.enabled}
                    customName={customName}
                    isPreviewActive={isRowActive}
                    isPreviewLoading={voiceStatus === "loading"}
                    durationSec={TRADING_SOUND_DURATIONS[sound.pack]?.[row.kind] ?? 1}
                    onToggle={(val) => updateSound({ [row.settingKey]: val })}
                    onPreview={() => void previewSound(row.kind)}
                    onUpload={(file) => void handleUploadSingle(row.kind, file)}
                    onClear={() => void handleClearSingle(row.kind)}
                    uploadTitle={isVi ? "Tải file .wav/.mp3 riêng" : "Upload custom .wav/.mp3"}
                    uploadAriaLabel={isVi ? `Tải âm thanh ${row.vi}` : `Upload ${row.en}`}
                    clearTitle={isVi ? "Xóa file riêng" : "Remove custom clip"}
                    clearAriaLabel={isVi ? `Xóa file ${row.vi}` : `Remove custom ${row.en}`}
                    previewTitle={isVi ? `Nghe thử: ${row.vi}` : `Preview: ${row.en}`}
                    previewAriaLabel={isVi ? `Nghe thử ${row.vi}` : `Preview ${row.en}`}
                  />
                );
              })}
          </CollapsibleContent>
        </div>

        {/* 5. Collapsible Native Platform WAV Importer */}
        <div className={cn("space-y-2", SETTINGS_SECTION)}>
          <button
            type="button"
            onClick={() => setImportExpanded((v) => !v)}
            aria-expanded={importExpanded}
            className="w-full min-h-[36px] flex items-center justify-between gap-2 text-left py-1 cursor-pointer group touch-manipulation outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
          >
            <span className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors">
              {isVi ? "Import file .wav gốc (MT4/MT5 / NinjaTrader)" : "Import native .wav (MT4/MT5 / NinjaTrader)"}
            </span>
            <span className="flex items-center gap-1.5 text-micro font-mono text-muted-foreground shrink-0">
              {customCount > 0 && <span className="text-primary">{customCount} file</span>}
              <ToggleChevron open={importExpanded} className="size-4" />
            </span>
          </button>

          <CollapsibleContent open={importExpanded} innerClassName={cn("rounded-lg border-dashed p-3 space-y-2", FROSTED_PANEL_SUBCARD)}>
              <div className="flex flex-col @sm:flex-row @sm:items-center justify-between gap-2.5">
                <p className="text-micro text-muted-foreground leading-snug">
                  {isVi
                    ? "Chọn nhiều file trong MetaTrader 5/Sounds/ hoặc NinjaTrader 8/sounds/ để tự động gán."
                    : "Pick multiple files from MetaTrader 5/Sounds/ or NinjaTrader 8/sounds/ to auto-map."}
                </p>
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    ref={bulkInputRef}
                    aria-label={isVi ? "Chọn tệp âm thanh" : "Choose audio files"}
                    type="file"
                    accept="audio/*"
                    multiple
                    className="sr-only"
                    onChange={(e) => {
                      const files = e.target.files;
                      void handleBulkImport(files);
                      e.target.value = "";
                    }}
                  />
                  {customCount > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => void handleClearAllClips()}
                      title={isVi ? "Xóa tất cả file riêng" : "Clear all custom clips"}
                      aria-label={isVi ? "Xóa tất cả file riêng" : "Clear all custom clips"}
                      className="size-8 sm:size-7 text-muted-foreground hover:not-disabled:text-destructive"
                    >
                      <Trash2Icon className="size-3.5" aria-hidden="true" />
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    disabled={!sound.enabled}
                    onClick={() => bulkInputRef.current?.click()}
                    className="h-8 sm:h-7 px-3 text-micro gap-1.5"
                  >
                    <FolderUpIcon className="size-3.5" aria-hidden="true" />
                    <span>{isVi ? "Import .wav" : "Import .wav"}</span>
                  </Button>
                </div>
              </div>
              {importNotice && (
                <p className="text-micro text-primary leading-snug">{importNotice}</p>
              )}
          </CollapsibleContent>
        </div>
      </AudioConsoleCard>
    </section>
  );
}
