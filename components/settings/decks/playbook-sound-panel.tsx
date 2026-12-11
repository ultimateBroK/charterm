"use client";

import { useEffect, useRef, useState } from "react";
import {
  PlayIcon,
  SquareIcon,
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
  FROSTED_PANEL_CARD_ACTIVE,
  FROSTED_PANEL_CARD_INTERACTIVE,
  FROSTED_PANEL_SUBCARD,
} from "@/components/panelui/frosted-surface";
import {
  AudioConsoleCard,
  AudioEventRow,
  AudioMasterCard,
} from "./audio-panel-primitives";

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
      <AudioMasterCard
        id="playbook-sound-master"
        audible={soundAudible}
        enabled={sound.enabled}
        title={isVi ? "Âm thanh Playbook" : "Playbook Sound Alerts"}
        description={
          isVi
            ? "Báo âm thanh + giọng AI khi có kèo, khớp lệnh, TP1/2, SL"
            : "Real chimes and AI voice for setups, fills, TP1/2, and SL"
        }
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

      {/* Main Console Card */}
      <AudioConsoleCard enabled={sound.enabled}>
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
          <div className={cn("rounded-xl px-3 py-2.5 flex items-center justify-between gap-3", FROSTED_PANEL_SUBCARD)}>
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
              <AudioEventRow
                key={row.kind}
                switchId={`playbook-sound-${row.kind}`}
                uploadInputId={inputId}
                title={isVi ? row.vi : row.en}
                hint={hint}
                checked={checked}
                disabled={!sound.enabled}
                customName={customName}
                isPreviewActive={activeKind === row.kind}
                durationSec={durSec}
                onToggle={(val) => updateSound({ [row.key]: val })}
                onPreview={() => previewPlaybook(row.kind)}
                onUpload={(file) => void handleUploadClip(row.kind, file)}
                onClear={() => void handleClearClip(row.kind)}
                uploadTitle={isVi ? "Tải file (.mp3/.wav) riêng" : "Upload custom audio (.mp3/.wav)"}
                uploadAriaLabel={isVi ? `Tải âm thanh ${row.vi}` : `Upload ${row.en} audio`}
                clearTitle={isVi ? "Xóa file riêng, quay về gói mặc định" : "Remove custom audio clip"}
                clearAriaLabel={isVi ? `Xóa file ${row.vi}` : `Remove custom ${row.en} audio`}
                previewTitle={isVi ? `Nghe thử: ${row.vi}` : `Preview: ${row.en}`}
                previewAriaLabel={isVi ? `Nghe thử ${row.vi}` : `Preview ${row.en}`}
              />
            );
          })}
        </div>
      </AudioConsoleCard>
    </section>
  );
}
