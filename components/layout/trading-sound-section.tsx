"use client";

import { useEffect, useRef, useState } from "react";
import {
  ChevronDownIcon,
  FolderUpIcon,
  Loader2Icon,
  PlayIcon,
  SquareIcon,
  Trash2Icon,
  UploadIcon,
  Volume2Icon,
  VolumeXIcon,
  XIcon,
} from "lucide-react";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useI18n } from "@/lib/i18n";
import { useDeskContext } from "@/components/layout/desk-providers";
import {
  DEFAULT_TRADING_SOUND_SETTINGS,
  sanitizeTradingSoundSettings,
  type LabSettings,
  type TradingSoundPack,
  type TradingSoundSettings,
  type TradingTtsEngine,
} from "@/lib/lab-settings";
import {
  getVoicesForEngineAndLang,
  TRADING_SOUND_DURATIONS,
  TRADING_SOUND_EVENT_META,
  TRADING_SOUND_PACK_META,
} from "@/lib/audio/sound-packs";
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
  const volumePct = Math.round(sound.volume * 100);
  const [customClips, setCustomClips] = useState<
    Partial<Record<TradingSoundEventKind, string>>
  >({});
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [demoPlaying, setDemoPlaying] = useState(false);
  const [activePreviewKind, setActivePreviewKind] = useState<TradingSoundEventKind | null>(null);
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

  /** Unified preview helper: stops overlapping audio, passes full TP/SL/P&L context, tracks spinner. */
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

  return (
    <section
      data-testid="trading-sound-settings"
      className="space-y-2"
    >
      {/* Master Header */}
      <div className="glass-inset flex items-center justify-between gap-3 rounded-xl px-3.5 py-2">
        <div className="flex items-center gap-2 min-w-0">
          {sound.enabled ? (
            <Volume2Icon className="size-4 text-primary shrink-0" aria-hidden="true" />
          ) : (
            <VolumeXIcon
              className="size-4 text-muted-foreground shrink-0"
              aria-hidden="true"
            />
          )}
          <div className="space-y-0.5 min-w-0">
            <Label htmlFor="trading-sound-master" className="text-xs font-semibold">
              {isVi ? "Âm thanh Trading Live (MT5)" : "Live Trading Sounds (MT5)"}
            </Label>
            <p className="text-[11px] text-muted-foreground leading-tight">
              {isVi
                ? "Vào lệnh, Hit TP/SL, đóng tay lời/lỗ/BE, chốt 1 phần, dời SL/TP"
                : "Order open, TP/SL hit, manual close, partial close & SL/TP modify"}
            </p>
          </div>
        </div>
        <Switch
          id="trading-sound-master"
          checked={sound.enabled}
          onCheckedChange={(enabled) => {
            if (enabled) unlockTradingAudio();
            else stopPlayback();
            updateSound({ enabled });
          }}
        />
      </div>

      <div
        className={cn(
          "glass-inset rounded-xl px-3.5 py-2.5 space-y-2.5 transition-opacity",
          !sound.enabled && "opacity-55",
        )}
      >
        {/* Platform Sound Pack Grid (7 packs) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label className="text-[11px] font-medium text-muted-foreground">
              {isVi ? "Gói âm thanh (7 gói)" : "Sound Pack (7 packs)"}
            </Label>
            <div className="flex items-center gap-1.5">
              {voiceStatus !== "idle" && (
                <span className="inline-flex items-center gap-1 text-[10px] font-mono text-primary">
                  <Loader2Icon
                    className={cn("size-2.5", voiceStatus === "loading" && "animate-spin")}
                    aria-hidden="true"
                  />
                  {voiceStatus === "loading"
                    ? isVi
                      ? "Đang tạo giọng..."
                      : "Generating..."
                    : isVi
                      ? "Đang đọc"
                      : "Speaking"}
                </span>
              )}
              <Button
                type="button"
                variant="ghost"
                size="xs"
                disabled={!sound.enabled}
                onClick={() => void handleDemoSequence()}
                className="h-6 px-2 text-[10px] font-medium text-muted-foreground hover:text-primary gap-1"
              >
                {demoPlaying ? (
                  <>
                    <SquareIcon className="size-2.5" aria-hidden="true" />
                    <span>{isVi ? "Dừng" : "Stop"}</span>
                  </>
                ) : (
                  <>
                    <PlayIcon className="size-2.5" aria-hidden="true" />
                    <span>{isVi ? "Demo chuỗi" : "Demo"}</span>
                  </>
                )}
              </Button>
            </div>
          </div>

          <div
            role="radiogroup"
            aria-label={isVi ? "Gói âm thanh Trading" : "Trading Sound Pack"}
            className="grid grid-cols-2 gap-1.5"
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
                    "flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-1.5 text-left transition-colors touch-manipulation cursor-pointer",
                    active
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border/60 bg-background/40 text-muted-foreground hover:border-border hover:text-foreground",
                  )}
                >
                  <span className="text-[11px] font-medium truncate">
                    {packMeta.name}
                  </span>
                  <span className="font-mono text-[9px] uppercase opacity-75 shrink-0">
                    {packMeta.tag}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="text-[10px] text-muted-foreground leading-snug">
            {isVi ? activePackMeta.descVi : activePackMeta.descEn}
          </p>
        </div>

        {/* Volume Slider */}
        <div className="flex items-center justify-between gap-3">
          <Label
            htmlFor="trading-sound-volume"
            className="text-[11px] font-medium text-muted-foreground shrink-0"
          >
            {isVi ? "Âm lượng" : "Volume"}
          </Label>
          <div className="flex items-center gap-2 flex-1 max-w-[190px]">
            <input
              id="trading-sound-volume"
              type="range"
              min={0}
              max={100}
              step={5}
              value={volumePct}
              disabled={!sound.enabled}
              onChange={(e) =>
                updateSound({ volume: Number(e.target.value) / 100 })
              }
              aria-label={isVi ? "Âm lượng âm thanh trading" : "Trading sound volume"}
              className="w-full accent-primary cursor-pointer h-1.5"
            />
            <span className="font-mono text-[10px] tabular-nums w-8 text-right text-foreground">
              {volumePct}%
            </span>
          </div>
        </div>

        {/* Voice Callout Options */}
        <div className="rounded-lg border border-border/50 bg-background/30 px-2.5 py-2 space-y-2">
          {sound.pack !== "voice" && (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <Label
                  htmlFor="trading-sound-voice-after"
                  className="text-[11px] font-medium leading-none block"
                >
                  {isVi ? "Đọc giọng nói sau âm thanh" : "Voice callout after sound"}
                </Label>
                <p className="text-[10px] text-muted-foreground leading-tight mt-0.5">
                  {isVi
                    ? "Hết tiếng chuông mới đọc sự kiện + cặp tiền MT5"
                    : "Speaks the MT5 event & symbol cleanly after chime ends"}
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
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <Label
                    htmlFor="trading-sound-voice-price"
                    className="text-[11px] font-medium leading-none block"
                  >
                    {isVi ? "Đọc kèm giá khớp & TP/SL" : "Speak price & TP/SL levels"}
                  </Label>
                  <p className="text-[10px] text-muted-foreground leading-tight mt-0.5 truncate">
                    {isVi
                      ? `VD: tại giá ${previewPrice}, chốt lời tại ${previewTp}, cắt lỗ tại ${previewSl}`
                      : `e.g. at ${previewPrice}, TP at ${previewTp}, SL at ${previewSl}`}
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

              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <Label
                    htmlFor="trading-sound-voice-profit"
                    className="text-[11px] font-medium leading-none block"
                  >
                    {isVi ? "Đọc kèm Lãi/Lỗ khi đóng lệnh" : "Speak realized P/L on close"}
                  </Label>
                  <p className="text-[10px] text-muted-foreground leading-tight mt-0.5">
                    {isVi ? 'VD: "lãi 125 đô" / "lỗ 48 đô"' : 'e.g. "plus 125 dollars" / "minus 48 dollars"'}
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

              {/* Engine + Language row */}
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <Label className="text-[11px] text-muted-foreground shrink-0">
                  {isVi ? "Model & Ngôn ngữ" : "Engine & Lang"}
                </Label>
                <div className="flex items-center gap-1.5">
                  <ButtonGroup className="h-6">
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
                        data-active={sound.ttsEngine === eng.id || undefined}
                        onClick={() => {
                          updateSound({ ttsEngine: eng.id });
                          void previewSound("order_open", {
                            soundPatch: { ttsEngine: eng.id },
                            ignoreCustomClip: true,
                          });
                        }}
                        className="h-6 px-2 text-[10px] font-medium"
                      >
                        {eng.label}
                      </Button>
                    ))}
                  </ButtonGroup>

                  <ButtonGroup className="h-6">
                    {(["en", "vi"] as const).map((lang) => (
                      <Button
                        key={lang}
                        type="button"
                        variant="ghost"
                        size="xs"
                        disabled={!sound.enabled}
                        data-active={sound.voiceLang === lang || undefined}
                        onClick={() => {
                          updateSound({ voiceLang: lang });
                          void previewSound("tp_hit", {
                            soundPatch: { voiceLang: lang },
                            ignoreCustomClip: true,
                          });
                        }}
                        className="h-6 px-2 text-[10px] font-mono uppercase"
                      >
                        {lang}
                      </Button>
                    ))}
                  </ButtonGroup>
                </div>
              </div>

              {/* Speed Selector */}
              <div className="flex items-center justify-between gap-2">
                <Label className="text-[11px] text-muted-foreground shrink-0">
                  {isVi ? "Tốc độ đọc" : "Speech speed"}
                </Label>
                <ButtonGroup className="h-6">
                  {SPEED_PRESETS.map((spd) => {
                    const active = Math.abs(sound.ttsSpeed - spd) < 0.06;
                    return (
                      <Button
                        key={spd}
                        type="button"
                        variant="ghost"
                        size="xs"
                        disabled={!sound.enabled}
                        data-active={active || undefined}
                        onClick={() => {
                          updateSound({ ttsSpeed: spd });
                          void previewSound("order_open", {
                            soundPatch: { ttsSpeed: spd },
                            ignoreCustomClip: true,
                          });
                        }}
                        className="h-6 px-2 text-[10px] font-mono tabular-nums"
                      >
                        {spd.toFixed(1)}x
                      </Button>
                    );
                  })}
                </ButtonGroup>
              </div>

              {/* Local Neural Voice Picker */}
              {(() => {
                const voiceOptions = getVoicesForEngineAndLang(sound.ttsEngine, sound.voiceLang);
                if (voiceOptions.length === 0) return null;
                const currentVoiceId =
                  sound.voiceLang === "vi" ? sound.ttsVoiceVi : sound.ttsVoiceEn;
                return (
                  <div className="space-y-1">
                    <Label className="text-[10px] text-muted-foreground">
                      {sound.voiceLang === "vi"
                        ? isVi
                          ? "Giọng tiếng Việt (Piper Neural · Offline 100%)"
                          : "Vietnamese Voice (Piper Neural · Offline)"
                        : isVi
                          ? "Giọng Kokoro-82M FP32 (Offline 100%)"
                          : "Kokoro-82M FP32 Voice (Offline)"}
                    </Label>
                    <div className="grid grid-cols-2 gap-1">
                      {voiceOptions.map((v) => {
                        const selected = currentVoiceId === v.id;
                        return (
                          <button
                            key={v.id}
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
                              "rounded-md border px-2 py-1 text-[10px] font-medium text-left transition-colors cursor-pointer truncate",
                              selected
                                ? "border-primary bg-primary/10 text-foreground"
                                : "border-border/60 bg-background/40 text-muted-foreground hover:text-foreground",
                            )}
                          >
                            {isVi ? v.labelVi : v.labelEn}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </>
          )}
        </div>

        {/* Collapsible 8 Per-Event Toggles */}
        <div className="border-t border-border/40 pt-2 space-y-1.5">
          <button
            type="button"
            onClick={() => setEventsExpanded((v) => !v)}
            className="w-full flex items-center justify-between gap-2 text-left py-0.5 cursor-pointer group"
          >
            <span className="text-[11px] font-medium text-foreground group-hover:text-primary transition-colors">
              {isVi ? "Tùy chỉnh 8 sự kiện chi tiết" : "Customize 8 trade events"}
            </span>
            <span className="flex items-center gap-1.5 text-[10px] font-mono text-muted-foreground">
              <span>{enabledEventsCount}/8</span>
              <ChevronDownIcon
                className={cn("size-3.5 transition-transform", eventsExpanded && "rotate-180")}
                aria-hidden="true"
              />
            </span>
          </button>

          {eventsExpanded && (
            <div className="space-y-1.5 pt-1">
              {TRADING_SOUND_EVENT_META.map((row) => {
                const checked = sound[row.settingKey];
                const customName = customClips[row.kind];
                const inputId = `trading-sound-upload-${row.kind}`;
                const isRowActive = activePreviewKind === row.kind;
                return (
                  <div
                    key={row.kind}
                    className="flex items-center justify-between gap-2 py-0.5"
                  >
                    <div className="min-w-0 flex-1">
                      <Label
                        htmlFor={`trading-sound-${row.kind}`}
                        className="text-[11px] font-medium leading-none block"
                      >
                        {isVi ? row.vi : row.en}
                      </Label>
                      <p className="text-[10px] text-muted-foreground leading-tight mt-0.5 truncate">
                        {customName
                          ? `${isVi ? "File riêng:" : "Custom:"} ${customName}`
                          : isVi
                            ? row.hintVi
                            : row.hintEn}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <input
                        id={inputId}
                        type="file"
                        accept="audio/*"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          void handleUploadSingle(row.kind, file);
                        }}
                      />
                      {customName ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => void handleClearSingle(row.kind)}
                          title={isVi ? "Xóa file riêng" : "Remove custom clip"}
                          aria-label={isVi ? `Xóa file ${row.vi}` : `Remove custom ${row.en}`}
                          className="size-6 text-muted-foreground hover:text-destructive"
                        >
                          <XIcon className="size-3" aria-hidden="true" />
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => document.getElementById(inputId)?.click()}
                          title={isVi ? "Tải file .wav/.mp3 riêng" : "Upload custom .wav/.mp3"}
                          aria-label={isVi ? `Tải âm thanh ${row.vi}` : `Upload ${row.en}`}
                          className="size-6 text-muted-foreground hover:text-foreground"
                        >
                          <UploadIcon className="size-3" aria-hidden="true" />
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        onClick={() => void previewSound(row.kind)}
                        title={isVi ? `Nghe thử: ${row.vi}` : `Preview: ${row.en}`}
                        aria-label={isVi ? `Nghe thử ${row.vi}` : `Preview ${row.en}`}
                        className={cn(
                          "h-6 px-1.5 gap-1",
                          isRowActive
                            ? "text-primary"
                            : "text-muted-foreground hover:text-primary",
                        )}
                      >
                        {isRowActive && voiceStatus === "loading" ? (
                          <Loader2Icon className="size-3 animate-spin" aria-hidden="true" />
                        ) : (
                          <PlayIcon className="size-3" aria-hidden="true" />
                        )}
                        <span className="font-mono text-[9px] tabular-nums opacity-75">
                          {(TRADING_SOUND_DURATIONS[sound.pack]?.[row.kind] ?? 1).toFixed(1)}s
                        </span>
                      </Button>
                      <Switch
                        id={`trading-sound-${row.kind}`}
                        checked={checked}
                        disabled={!sound.enabled}
                        onCheckedChange={(val) => updateSound({ [row.settingKey]: val })}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Collapsible BYO Native Platform WAV Importer */}
        <div className="border-t border-border/40 pt-2 space-y-1.5">
          <button
            type="button"
            onClick={() => setImportExpanded((v) => !v)}
            className="w-full flex items-center justify-between gap-2 text-left py-0.5 cursor-pointer group"
          >
            <span className="text-[11px] font-medium text-foreground group-hover:text-primary transition-colors">
              {isVi ? "Import file .wav gốc (MT4/MT5 / NinjaTrader)" : "Import native .wav (MT4/MT5 / NinjaTrader)"}
            </span>
            <span className="flex items-center gap-1.5 text-[10px] font-mono text-muted-foreground">
              {customCount > 0 && <span className="text-primary">{customCount} file</span>}
              <ChevronDownIcon
                className={cn("size-3.5 transition-transform", importExpanded && "rotate-180")}
                aria-hidden="true"
              />
            </span>
          </button>

          {importExpanded && (
            <div className="rounded-lg border border-dashed border-border/70 bg-background/30 p-2 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] text-muted-foreground leading-tight">
                  {isVi
                    ? "Chọn file trong MetaTrader 5/Sounds/ hoặc NinjaTrader 8/sounds/ để tự map."
                    : "Pick files from MetaTrader 5/Sounds/ or NinjaTrader 8/sounds/ to auto-map."}
                </p>
                <div className="flex items-center gap-1 shrink-0">
                  <input
                    ref={bulkInputRef}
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
                      className="size-6 text-muted-foreground hover:text-destructive"
                    >
                      <Trash2Icon className="size-3" aria-hidden="true" />
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    disabled={!sound.enabled}
                    onClick={() => bulkInputRef.current?.click()}
                    className="h-6 px-2 text-[10px] gap-1"
                  >
                    <FolderUpIcon className="size-3" aria-hidden="true" />
                    <span>{isVi ? "Import .wav" : "Import"}</span>
                  </Button>
                </div>
              </div>
              {importNotice && (
                <p className="text-[10px] text-primary leading-tight">{importNotice}</p>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
