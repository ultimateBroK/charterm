"use client";

import { useEffect, useRef, useState } from "react";
import {
  FolderUpIcon,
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
  type TradingSoundEventKind,
} from "@/lib/audio/trading-sound";
import { cn } from "@/lib/utils";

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
  const bulkInputRef = useRef<HTMLInputElement | null>(null);
  const demoTimersRef = useRef<number[]>([]);

  useEffect(() => {
    let active = true;
    void preloadCustomTradingClips().then((names) => {
      if (active) setCustomClips(names);
    });
    return () => {
      active = false;
      for (const t of demoTimersRef.current) window.clearTimeout(t);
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

  const handleStopDemo = () => {
    for (const t of demoTimersRef.current) window.clearTimeout(t);
    demoTimersRef.current = [];
    setDemoPlaying(false);
    stopAllTradingSounds();
  };

  const activeTtsVoice =
    sound.voiceLang === "vi" ? sound.ttsVoiceVi : sound.ttsVoiceEn;

  const handleSelectPack = (pack: TradingSoundPack) => {
    unlockTradingAudio();
    handleStopDemo();
    preloadTradingSoundPack(pack);
    updateSound({ pack });
    playTradingSound("order_open", {
      volume: Math.max(0.25, sound.volume),
      pack,
      voiceLang: sound.voiceLang,
      ttsEngine: sound.ttsEngine,
      ttsVoice: activeTtsVoice,
      voiceAfterSound: sound.voiceAfterSound,
      voiceIncludePrice: sound.voiceIncludePrice,
      symbol: previewSymbol,
      price: previewPrice,
      sl: previewSl,
      tp: previewTp,
      direction: "BUY",
      ignoreCustomClip: true,
    });
  };

  const handlePreviewEvent = (kind: TradingSoundEventKind) => {
    unlockTradingAudio();
    handleStopDemo();
    playTradingSound(kind, {
      volume: Math.max(0.25, sound.volume),
      pack: sound.pack,
      voiceLang: sound.voiceLang,
      ttsEngine: sound.ttsEngine,
      ttsVoice: activeTtsVoice,
      voiceAfterSound: sound.voiceAfterSound,
      voiceIncludePrice: sound.voiceIncludePrice,
      symbol: previewSymbol,
      price: previewPrice,
      sl: previewSl,
      tp: previewTp,
      slChanged: kind === "sl_tp_modify" ? true : undefined,
      tpChanged: kind === "sl_tp_modify" ? true : undefined,
      direction: "BUY",
    });
  };

  const handleDemoSequence = () => {
    if (demoPlaying) {
      handleStopDemo();
      return;
    }
    unlockTradingAudio();
    handleStopDemo();
    setDemoPlaying(true);
    const sequence: TradingSoundEventKind[] = [
      "order_open",
      "sl_tp_modify",
      "partial_close",
      "tp_hit",
    ];
    let offsetMs = 0;
    sequence.forEach((kind) => {
      const id = window.setTimeout(() => {
        playTradingSound(kind, {
          volume: Math.max(0.25, sound.volume),
          pack: sound.pack,
          voiceLang: sound.voiceLang,
          ttsEngine: sound.ttsEngine,
          ttsVoice: activeTtsVoice,
          voiceAfterSound: sound.voiceAfterSound,
          voiceIncludePrice: sound.voiceIncludePrice,
          symbol: previewSymbol,
          price: previewPrice,
          sl: previewSl,
          tp: previewTp,
          slChanged: kind === "sl_tp_modify" ? true : undefined,
          tpChanged: kind === "sl_tp_modify" ? true : undefined,
          direction: "BUY",
        });
      }, offsetMs);
      demoTimersRef.current.push(id);
      const durSec = TRADING_SOUND_DURATIONS[sound.pack]?.[kind] ?? 1.2;
      const voiceExtra = sound.pack === "voice" || sound.voiceAfterSound ? 3.2 : 0.35;
      offsetMs += Math.round(Math.max(1.3, durSec + voiceExtra) * 1000);
    });
    const endId = window.setTimeout(() => setDemoPlaying(false), offsetMs);
    demoTimersRef.current.push(endId);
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
      playTradingSound(kind, {
        volume: Math.max(0.25, sound.volume),
        pack: sound.pack,
        voiceLang: sound.voiceLang,
      });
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
        playTradingSound(sampleKind, {
          volume: Math.max(0.25, sound.volume),
          pack: sound.pack,
          voiceLang: sound.voiceLang,
        });
      }
      if (isVi) {
        setImportNotice(
          mappedCount > 0
            ? `Đã tự động gán ${mappedCount} sự kiện${
                result.unmapped.length > 0
                  ? ` (${result.unmapped.length} file không rõ tên)`
                  : ""
              }.`
            : "Không nhận diện được tên file chuẩn (ok.wav, stops.wav, OrderFilled.wav, TargetFilled.wav, StopFilled.wav...). Hãy gắn tay từng dòng bên dưới.",
        );
      } else {
        setImportNotice(
          mappedCount > 0
            ? `Auto-mapped ${mappedCount} event slot(s)${
                result.unmapped.length > 0
                  ? ` (${result.unmapped.length} unrecognized)`
                  : ""
              }.`
            : "No standard platform filenames recognized (ok.wav, stops.wav, OrderFilled.wav, TargetFilled.wav, StopFilled.wav...). Assign manually per row below.",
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

  return (
    <section
      data-testid="trading-sound-settings"
      className="space-y-2"
    >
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
        {/* Platform Sound Pack Grid (All 7 packs) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label className="text-[11px] font-medium text-muted-foreground">
              {isVi ? "Gói âm thanh nền tảng (7 gói)" : "Platform Sound Pack (7 packs)"}
            </Label>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              disabled={!sound.enabled}
              onClick={handleDemoSequence}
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

          {/* Voice Callout Options (works for Voice pack AND optionally after any other pack) */}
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
                      ? "Phát tiếng nền tảng trước, sau đó đọc sự kiện + cặp tiền MT5"
                      : "Play pack audio first, then speak the MT5 event & symbol"}
                  </p>
                </div>
                <Switch
                  id="trading-sound-voice-after"
                  checked={sound.voiceAfterSound}
                  disabled={!sound.enabled}
                  onCheckedChange={(voiceAfterSound) => {
                    updateSound({ voiceAfterSound });
                    if (voiceAfterSound) {
                      unlockTradingAudio();
                      playTradingSound("order_open", {
                        volume: Math.max(0.25, sound.volume),
                        pack: sound.pack,
                        voiceLang: sound.voiceLang,
                        ttsEngine: sound.ttsEngine,
                        ttsVoice: activeTtsVoice,
                        voiceAfterSound: true,
                        voiceIncludePrice: sound.voiceIncludePrice,
                        symbol: previewSymbol,
                        price: previewPrice,
                        direction: "BUY",
                      });
                    }
                  }}
                />
              </div>
            )}

            {(sound.pack === "voice" || sound.voiceAfterSound) && (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <Label
                      htmlFor="trading-sound-voice-price"
                      className="text-[11px] font-medium leading-none block"
                    >
                      {isVi ? "Đọc kèm mức giá khớp/đóng" : "Speak execution price"}
                    </Label>
                    <p className="text-[10px] text-muted-foreground leading-tight mt-0.5">
                      {isVi
                        ? `Ví dụ: "Đã khớp lệnh Mua, ${previewSymbol}, tại giá ${previewPrice}"`
                        : `e.g. "Buy order filled, ${previewSymbol}, at ${previewPrice}"`}
                    </p>
                  </div>
                  <Switch
                    id="trading-sound-voice-price"
                    checked={sound.voiceIncludePrice}
                    disabled={!sound.enabled}
                    onCheckedChange={(voiceIncludePrice) => {
                      updateSound({ voiceIncludePrice });
                      unlockTradingAudio();
                      playTradingSound("tp_hit", {
                        volume: Math.max(0.25, sound.volume),
                        pack: sound.pack,
                        voiceLang: sound.voiceLang,
                        ttsEngine: sound.ttsEngine,
                        ttsVoice: activeTtsVoice,
                        voiceAfterSound: true,
                        voiceIncludePrice,
                        symbol: previewSymbol,
                        price: previewPrice,
                      });
                    }}
                  />
                </div>

                {/* Neural TTS Engine Selector */}
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-[11px] text-muted-foreground shrink-0">
                    {isVi ? "Model giọng đọc" : "TTS Model"}
                  </Label>
                  <ButtonGroup className="h-6">
                    {(
                      [
                        { id: "kokoro", label: "Kokoro" },
                        { id: "edge", label: "Edge AI" },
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
                          const nextVoices = getVoicesForEngineAndLang(eng.id, sound.voiceLang);
                          const nextVoice =
                            nextVoices[0]?.id ??
                            (sound.voiceLang === "vi" ? sound.ttsVoiceVi : sound.ttsVoiceEn);
                          const patch: Partial<TradingSoundSettings> = { ttsEngine: eng.id };
                          if (sound.voiceLang === "en" && nextVoices.length > 0 && !nextVoices.some((v) => v.id === sound.ttsVoiceEn)) {
                            patch.ttsVoiceEn = nextVoice;
                          }
                          updateSound(patch);
                          unlockTradingAudio();
                          playTradingSound("order_open", {
                            volume: Math.max(0.25, sound.volume),
                            pack: sound.pack,
                            voiceLang: sound.voiceLang,
                            ttsEngine: eng.id,
                            ttsVoice: sound.voiceLang === "vi" ? sound.ttsVoiceVi : (patch.ttsVoiceEn ?? sound.ttsVoiceEn),
                            voiceAfterSound: true,
                            voiceIncludePrice: sound.voiceIncludePrice,
                            symbol: previewSymbol,
                            price: previewPrice,
                            direction: "BUY",
                            ignoreCustomClip: true,
                          });
                        }}
                        className="h-6 px-2 text-[10px] font-medium"
                      >
                        {eng.label}
                      </Button>
                    ))}
                  </ButtonGroup>
                </div>

                {/* Language Selector */}
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-[11px] text-muted-foreground">
                    {isVi ? "Ngôn ngữ giọng đọc" : "Voice language"}
                  </Label>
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
                          unlockTradingAudio();
                          playTradingSound("tp_hit", {
                            volume: Math.max(0.25, sound.volume),
                            pack: sound.pack,
                            voiceLang: lang,
                            ttsEngine: sound.ttsEngine,
                            ttsVoice: lang === "vi" ? sound.ttsVoiceVi : sound.ttsVoiceEn,
                            voiceAfterSound: true,
                            voiceIncludePrice: sound.voiceIncludePrice,
                            symbol: previewSymbol,
                            price: previewPrice,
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

                {/* Neural Voice Picker */}
                {(() => {
                  const voiceOptions = getVoicesForEngineAndLang(sound.ttsEngine, sound.voiceLang);
                  if (voiceOptions.length === 0) return null;
                  const currentVoiceId =
                    sound.voiceLang === "vi" ? sound.ttsVoiceVi : sound.ttsVoiceEn;
                  return (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <Label className="text-[10px] text-muted-foreground">
                          {sound.voiceLang === "vi"
                            ? sound.ttsEngine === "kokoro"
                              ? isVi
                                ? "Giọng tiếng Việt (Piper Neural · Local offline)"
                                : "Vietnamese Voice (Piper Neural · Local offline)"
                              : isVi
                                ? "Giọng tiếng Việt (Edge Neural)"
                                : "Vietnamese Voice (Edge Neural)"
                            : sound.ttsEngine === "kokoro"
                              ? isVi
                                ? "Giọng Kokoro-82M (Chạy local offline)"
                                : "Kokoro-82M Voice (Local offline ONNX)"
                              : isVi
                                ? "Giọng tiếng Anh (Edge Neural)"
                                : "English Voice (Edge Neural)"}
                        </Label>
                      </div>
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
                                unlockTradingAudio();
                                playTradingSound("order_open", {
                                  volume: Math.max(0.25, sound.volume),
                                  pack: sound.pack,
                                  voiceLang: sound.voiceLang,
                                  ttsEngine: sound.ttsEngine,
                                  ttsVoice: v.id,
                                  voiceAfterSound: true,
                                  voiceIncludePrice: sound.voiceIncludePrice,
                                  symbol: previewSymbol,
                                  price: previewPrice,
                                  direction: "BUY",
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

        {/* BYO Platform WAV Bulk Auto-Mapper (Direction B) */}
        <div className="rounded-lg border border-dashed border-border/70 bg-background/30 p-2 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-foreground leading-tight">
                {isVi
                  ? "Import file gốc từ MT4/MT5 / NinjaTrader"
                  : "Import native MT4/MT5 / NinjaTrader .wav"}
              </p>
              <p className="text-[10px] text-muted-foreground leading-tight mt-0.5">
                {isVi
                  ? "Chọn file trong MetaTrader 5/Sounds/ hoặc NinjaTrader 8/sounds/ để dùng âm thanh gốc của sàn."
                  : "Pick files from MetaTrader 5/Sounds/ or NinjaTrader 8/sounds/ to use authentic native clips."}
              </p>
            </div>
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
                  title={isVi ? "Xóa tất cả file .wav đã import" : "Clear all custom clips"}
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

        {/* 8 Per-Event Toggles + Preview + Per-Row Custom Upload */}
        <div className="space-y-1.5 border-t border-border/40 pt-2">
          {TRADING_SOUND_EVENT_META.map((row) => {
            const checked = sound[row.settingKey];
            const customName = customClips[row.kind];
            const inputId = `trading-sound-upload-${row.kind}`;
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
                      title={
                        isVi
                          ? "Xóa file riêng, quay về gói nền tảng"
                          : "Remove custom clip"
                      }
                      aria-label={
                        isVi ? `Xóa file ${row.vi}` : `Remove custom ${row.en}`
                      }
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
                      title={
                        isVi
                          ? "Tải file .wav/.mp3 riêng cho sự kiện này"
                          : "Upload custom .wav/.mp3 for this event"
                      }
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
                    onClick={() => handlePreviewEvent(row.kind)}
                    title={isVi ? `Nghe thử: ${row.vi}` : `Preview: ${row.en}`}
                    aria-label={isVi ? `Nghe thử ${row.vi}` : `Preview ${row.en}`}
                    className="h-6 px-1.5 gap-1 text-muted-foreground hover:text-primary"
                  >
                    <PlayIcon className="size-3" aria-hidden="true" />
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
      </div>
    </section>
  );
}
