"use client";

import { useEffect, useRef, useState } from "react";
import {
  PlayIcon,
  SquareIcon,
  UploadIcon,
  Volume2Icon,
  VolumeXIcon,
  XIcon,
} from "lucide-react";

import { Button } from "@/components/panelui/button";
import { Label } from "@/components/panelui/label";
import { Slider } from "@/components/panelui/slider";
import { Switch } from "@/components/panelui/switch";
import { useI18n } from "@/lib/i18n";
import {
  DEFAULT_PLAYBOOK_SOUND_SETTINGS,
  DEFAULT_TRADING_SOUND_SETTINGS,
  isPlaybookSoundAudible,
  sanitizePlaybookSoundSettings,
  sanitizeTradingSoundSettings,
  type LabSettings,
  type PlaybookSoundPack,
  type PlaybookSoundSettings,
} from "@/lib/lab-settings";
import {
  PLAYBOOK_SOUND_PACK_META,
  deleteCustomPlaybookClip,
  getPlaybookSoundDuration,
  playPlaybookSound,
  preloadCustomPlaybookClips,
  preloadPlaybookSoundPack,
  saveCustomPlaybookClip,
  stopAllPlaybookSounds,
  unlockPlaybookAudio,
  type PlaybookSoundEventKind,
} from "@/lib/audio/playbook-sound";
import type { TtsPlaybackStatus } from "@/lib/audio/sound-packs";
import { cn } from "@/lib/utils";
import {
  FROSTED_PANEL_CARD,
  FROSTED_PANEL_CARD_ACTIVE,
  FROSTED_PANEL_CARD_INTERACTIVE,
} from "@/components/panelui/frosted-surface";

const PLAYBOOK_SOUND_ROWS: Array<{
  kind: PlaybookSoundEventKind;
  key: keyof Pick<
    PlaybookSoundSettings,
    "onSignal" | "onFill" | "onTp1" | "onTp2" | "onSl"
  >;
  vi: string;
  en: string;
  hintVi: string;
  hintEn: string;
  memeHintVi: string;
  memeHintEn: string;
}> = [
  {
    kind: "signal",
    key: "onSignal",
    vi: "Có kèo mới",
    en: "New setup",
    hintVi: "Chuông báo khi Playbook tạo kèo mới",
    hintEn: "Chime when a new setup is detected",
    memeHintVi: "Meme: Alert (!) Stinger",
    memeHintEn: "Meme: Alert (!) Stinger",
  },
  {
    kind: "fill",
    key: "onFill",
    vi: "Khớp lệnh",
    en: "Order filled",
    hintVi: "Khi lệnh chờ chuyển sang Đang chạy",
    hintEn: "When a pending limit fills live",
    memeHintVi: "Meme: Retro Coin (Mario)",
    memeHintEn: "Meme: Retro Coin (Mario)",
  },
  {
    kind: "tp1",
    key: "onTp1",
    vi: "Chạm TP1",
    en: "TP1 hit",
    hintVi: "Báo chốt 50% và dời SL về hòa vốn",
    hintEn: "50% booked and stop moved to BE",
    memeHintVi: "Meme: 8-Bit Level Up",
    memeHintEn: "Meme: 8-Bit Level Up",
  },
  {
    kind: "tp2",
    key: "onTp2",
    vi: "Chạm TP2",
    en: "TP2 hit",
    hintVi: "Đạt mục tiêu cuối (Full TP)",
    hintEn: "Final target achieved",
    memeHintVi: "Meme: MLG Airhorn!",
    memeHintEn: "Meme: MLG Airhorn!",
  },
  {
    kind: "sl",
    key: "onSl",
    vi: "Chạm SL",
    en: "SL hit",
    hintVi: "Cảnh báo khi lệnh chạm Stop Loss",
    hintEn: "Alert when stop loss is triggered",
    memeHintVi: "Meme: Sad Trombone (Wah-wah...)",
    memeHintEn: "Meme: Sad Trombone (Wah-wah...)",
  },
];

export function PlaybookSoundPanel({
  settings,
  onChange,
}: {
  settings: LabSettings;
  onChange: (next: LabSettings) => void;
}) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const sound = sanitizePlaybookSoundSettings(
    settings.playbookSounds ?? DEFAULT_PLAYBOOK_SOUND_SETTINGS,
  );
  const lastVolumeRef = useRef<number>(
    sound.volume > 0 ? sound.volume : DEFAULT_PLAYBOOK_SOUND_SETTINGS.volume,
  );
  if (sound.volume > 0) {
    lastVolumeRef.current = sound.volume;
  }
  const soundAudible = isPlaybookSoundAudible(sound);
  const tradingVoice = sanitizeTradingSoundSettings(
    settings.tradingSounds ?? DEFAULT_TRADING_SOUND_SETTINGS,
  );
  const pack: PlaybookSoundPack = sound.pack ?? "meme";
  const volumePct = Math.round(sound.volume * 100);
  const [customClips, setCustomClips] = useState<
    Partial<Record<PlaybookSoundEventKind, string>>
  >({});
  const [demoPlaying, setDemoPlaying] = useState(false);
  const [activeKind, setActiveKind] = useState<PlaybookSoundEventKind | null>(null);
  const [voiceStatus, setVoiceStatus] = useState<TtsPlaybackStatus>("idle");
  const demoCancelRef = useRef(false);

  useEffect(() => {
    let active = true;
    void preloadCustomPlaybookClips().then((names) => {
      if (active) setCustomClips(names);
    });
    return () => {
      active = false;
      demoCancelRef.current = true;
    };
  }, []);

  useEffect(() => {
    preloadPlaybookSoundPack(pack);
  }, [pack]);

  const updateSound = (patch: Partial<PlaybookSoundSettings>) => {
    onChange({
      ...settings,
      playbookSounds: sanitizePlaybookSoundSettings({ ...sound, ...patch }),
    });
  };

  const buildPreviewCtx = (overrides?: Partial<PlaybookSoundSettings>) => {
    const merged = overrides ? { ...sound, ...overrides } : sound;
    const voiceLang = tradingVoice.voiceLang;
    return {
      symbol: "XAUUSD",
      stance: "buy" as const,
      entry: 2650.5,
      sl: 2640,
      tp1: 2670,
      tp2: 2690,
      scoreGrade: "A" as const,
      voiceAfterSound: merged.voiceAfterSound,
      ttsEngine: tradingVoice.ttsEngine,
      voiceLang,
      ttsVoice: voiceLang === "vi" ? tradingVoice.ttsVoiceVi : tradingVoice.ttsVoiceEn,
      ttsSpeed: tradingVoice.ttsSpeed,
      voiceIncludePrice: tradingVoice.voiceIncludePrice,
      interrupt: true,
      onVoiceStatusChange: setVoiceStatus,
    };
  };

  const stopDemo = () => {
    demoCancelRef.current = true;
    setDemoPlaying(false);
    setActiveKind(null);
    setVoiceStatus("idle");
    stopAllPlaybookSounds();
  };

  const previewPlaybook = (
    kind: PlaybookSoundEventKind,
    overridePack?: PlaybookSoundPack,
    overridePatch?: Partial<PlaybookSoundSettings>,
    ignoreCustomClip = false,
  ) => {
    unlockPlaybookAudio();
    demoCancelRef.current = true;
    setDemoPlaying(false);
    setActiveKind(kind);
    const targetPack = overridePack ?? pack;
    void playPlaybookSound(kind, Math.max(0.25, sound.volume), targetPack, {
      ...buildPreviewCtx(overridePatch),
      ignoreCustomClip,
    }).finally(() => {
      setActiveKind((cur) => (cur === kind ? null : cur));
    });
  };

  const handleDemoSequence = async () => {
    if (demoPlaying) {
      stopDemo();
      return;
    }
    unlockPlaybookAudio();
    stopAllPlaybookSounds();
    demoCancelRef.current = false;
    setDemoPlaying(true);

    const sequence: PlaybookSoundEventKind[] = ["signal", "fill", "tp1", "tp2"];
    for (const kind of sequence) {
      if (demoCancelRef.current) break;
      setActiveKind(kind);
      await playPlaybookSound(kind, Math.max(0.25, sound.volume), pack, {
        ...buildPreviewCtx(),
        interrupt: false,
      });
      if (demoCancelRef.current) break;
      await new Promise<void>((r) => window.setTimeout(r, 220));
    }
    if (!demoCancelRef.current) {
      setDemoPlaying(false);
      setActiveKind(null);
      setVoiceStatus("idle");
    }
  };

  const handleUploadClip = async (kind: PlaybookSoundEventKind, file: File | undefined) => {
    if (!file) return;
    try {
      const savedName = await saveCustomPlaybookClip(kind, file);
      setCustomClips((prev) => ({ ...prev, [kind]: savedName }));
      previewPlaybook(kind);
    } catch {
      /* ignore */
    }
  };

  const handleClearClip = async (kind: PlaybookSoundEventKind) => {
    await deleteCustomPlaybookClip(kind);
    setCustomClips((prev) => {
      const next = { ...prev };
      delete next[kind];
      return next;
    });
  };

  const activePackMeta =
    PLAYBOOK_SOUND_PACK_META.find((p) => p.id === pack) ?? PLAYBOOK_SOUND_PACK_META[0];

  return (
    <section
      data-testid="playbook-sound-settings"
      className="@container space-y-2.5"
    >
      {/* Master Header */}
      <div className={cn("flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5", FROSTED_PANEL_CARD)}>
        <div className="flex items-center gap-2.5 min-w-0">
          {soundAudible ? (
            <Volume2Icon className="size-4 text-primary shrink-0" aria-hidden="true" />
          ) : (
            <VolumeXIcon className="size-4 text-muted-foreground shrink-0" aria-hidden="true" />
          )}
          <div className="space-y-0.5 min-w-0">
            <Label htmlFor="playbook-sound-master" className="text-xs font-semibold block">
              {isVi ? "Âm thanh Playbook" : "Playbook Sound Alerts"}
            </Label>
            <p className="text-[11px] text-muted-foreground leading-snug">
              {isVi
                ? "Báo âm thanh + giọng AI khi có kèo, khớp lệnh, TP1/2, SL"
                : "Real chimes and AI voice for setups, fills, TP1/2, and SL"}
            </p>
          </div>
        </div>
        <Switch
          id="playbook-sound-master"
          checked={sound.enabled}
          onCheckedChange={(enabled) => {
            if (enabled) {
              unlockPlaybookAudio();
              updateSound({
                enabled: true,
                volume: sound.volume > 0 ? sound.volume : lastVolumeRef.current,
              });
            } else {
              stopDemo();
              updateSound({ enabled: false });
            }
          }}
        />
      </div>

      {/* Main Console Card */}
      <div
        className={cn(
          "rounded-2xl p-3 sm:p-3.5 space-y-3 transition-opacity",
          FROSTED_PANEL_CARD,
          !sound.enabled && "opacity-55",
        )}
      >
        {/* Sound Pack Matrix (9 packs) */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label className="text-xs font-semibold text-foreground">
              {isVi ? "Gói âm thanh (9 gói)" : "Sound Pack (9 packs)"}
            </Label>
            <div className="flex items-center gap-2">
              {voiceStatus !== "idle" && (
                <span className="text-[11px] font-mono text-primary">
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
                variant="outline"
                size="xs"
                disabled={!sound.enabled}
                onClick={() => void handleDemoSequence()}
                className="h-8 sm:h-7 px-2.5 text-[11px] gap-1.5"
              >
                {demoPlaying ? (
                  <>
                    <SquareIcon className="size-3" aria-hidden="true" />
                    <span>{isVi ? "Dừng" : "Stop"}</span>
                  </>
                ) : (
                  <>
                    <PlayIcon className="size-3" aria-hidden="true" />
                    <span>{isVi ? "Demo chuỗi" : "Demo"}</span>
                  </>
                )}
              </Button>
            </div>
          </div>

          <div
            role="radiogroup"
            aria-label={isVi ? "Gói âm thanh Playbook" : "Playbook Sound Pack"}
            className="grid grid-cols-1 @xs:grid-cols-2 @md:grid-cols-3 gap-2"
          >
            {PLAYBOOK_SOUND_PACK_META.map((meta) => {
              const active = pack === meta.id;
              return (
                <button
                  key={meta.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  disabled={!sound.enabled}
                  onClick={() => {
                    preloadPlaybookSoundPack(meta.id);
                    updateSound({ pack: meta.id });
                    previewPlaybook("signal", meta.id, { pack: meta.id }, true);
                  }}
                  className={cn(
                    "flex min-h-[42px] sm:min-h-[36px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors touch-manipulation cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? FROSTED_PANEL_CARD_ACTIVE
                      : cn(FROSTED_PANEL_CARD_INTERACTIVE, "text-muted-foreground hover:text-foreground"),
                  )}
                >
                  <span className="text-xs font-medium truncate">{meta.name}</span>
                  <span className="font-mono text-[10px] uppercase opacity-75 shrink-0">
                    {meta.tag}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="text-[11px] text-muted-foreground leading-snug">
            {isVi ? activePackMeta.descVi : activePackMeta.descEn}
          </p>
        </div>

        {/* PanelUI Fill Slider (replaces legacy raw input range) */}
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

        {/* Shared Local AI Voice Option */}
        {pack !== "voice" && (
          <div className="rounded-xl border border-border-subtle bg-muted/35 px-3 py-2.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <Label
                htmlFor="playbook-sound-voice-after"
                className="text-xs font-medium leading-tight block"
              >
                {isVi ? "Đọc giọng AI sau âm thanh" : "AI voice callout after sound"}
              </Label>
              <p className="text-[11px] text-muted-foreground leading-snug mt-0.5">
                {isVi
                  ? `Dùng chung giọng MT5 Live (${tradingVoice.ttsEngine === "kokoro" ? "Local AI" : "Browser"} · ${tradingVoice.voiceLang.toUpperCase()} · ${tradingVoice.ttsSpeed.toFixed(1)}x)`
                  : `Shares MT5 Live voice (${tradingVoice.ttsEngine === "kokoro" ? "Local AI" : "Browser"} · ${tradingVoice.voiceLang.toUpperCase()} · ${tradingVoice.ttsSpeed.toFixed(1)}x)`}
              </p>
            </div>
            <Switch
              id="playbook-sound-voice-after"
              checked={Boolean(sound.voiceAfterSound)}
              disabled={!sound.enabled}
              onCheckedChange={(voiceAfterSound) => {
                updateSound({ voiceAfterSound });
                if (voiceAfterSound) {
                  previewPlaybook("signal", pack, { voiceAfterSound: true });
                }
              }}
            />
          </div>
        )}

        {/* 5 Playbook Event Mixer Rows */}
        <div className="grid grid-cols-1 @lg:grid-cols-2 gap-1.5 border-t border-border-subtle pt-2.5">
          {PLAYBOOK_SOUND_ROWS.map((row) => {
            const checked = sound[row.key];
            const customName = customClips[row.kind];
            const hint = customName
              ? `${isVi ? "File riêng:" : "Custom:"} ${customName}`
              : pack === "meme"
                ? isVi
                  ? row.memeHintVi
                  : row.memeHintEn
                : isVi
                  ? row.hintVi
                  : row.hintEn;
            const inputId = `playbook-sound-upload-${row.kind}`;
            const durSec = getPlaybookSoundDuration(pack, row.kind);
            return (
              <div
                key={row.kind}
                className="flex flex-wrap @xs:flex-nowrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-background/40 px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <Label
                    htmlFor={`playbook-sound-${row.kind}`}
                    className="text-xs font-medium leading-tight block"
                  >
                    {isVi ? row.vi : row.en}
                  </Label>
                  <p className="text-[11px] text-muted-foreground leading-snug mt-0.5">
                    {hint}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    id={inputId}
                    type="file"
                    accept="audio/*"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      void handleUploadClip(row.kind, file);
                    }}
                  />
                  {customName ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => void handleClearClip(row.kind)}
                      title={isVi ? "Xóa file riêng, quay về gói mặc định" : "Remove custom audio clip"}
                      aria-label={isVi ? `Xóa file ${row.vi}` : `Remove custom ${row.en} audio`}
                      className="size-8 sm:size-7 text-muted-foreground hover:not-disabled:text-destructive"
                    >
                      <XIcon className="size-3.5" aria-hidden="true" />
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => document.getElementById(inputId)?.click()}
                      title={isVi ? "Tải file (.mp3/.wav) riêng" : "Upload custom audio (.mp3/.wav)"}
                      aria-label={isVi ? `Tải âm thanh ${row.vi}` : `Upload ${row.en} audio`}
                      className="size-8 sm:size-7 text-muted-foreground hover:not-disabled:text-foreground"
                    >
                      <UploadIcon className="size-3.5" aria-hidden="true" />
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => previewPlaybook(row.kind)}
                    title={isVi ? `Nghe thử: ${row.vi}` : `Preview: ${row.en}`}
                    aria-label={isVi ? `Nghe thử ${row.vi}` : `Preview ${row.en}`}
                    className={cn(
                      "h-8 sm:h-7 px-2 gap-1 font-mono",
                      activeKind === row.kind
                        ? "text-primary bg-primary/10"
                        : "text-muted-foreground hover:not-disabled:text-primary",
                    )}
                  >
                    <PlayIcon className="size-3" aria-hidden="true" />
                    <span className="text-[10px] tabular-nums opacity-80">
                      {durSec.toFixed(1)}s
                    </span>
                  </Button>
                  <Switch
                    id={`playbook-sound-${row.kind}`}
                    checked={checked}
                    disabled={!sound.enabled}
                    onCheckedChange={(val) => updateSound({ [row.key]: val })}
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
