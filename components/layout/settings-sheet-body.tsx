"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckIcon,
  ChevronDownIcon,
  KeyIcon,
  PencilIcon,
  RefreshCwIcon,
  SaveIcon,
  SearchIcon,
  EyeIcon,
  EyeOffIcon,
  Volume2Icon,
  VolumeXIcon,
  PlayIcon,
  UploadIcon,
  XIcon,
} from "lucide-react";

import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Label } from "@/components/panelui/label";
import { Separator } from "@/components/ui/separator";
import { Sheet } from "@/components/panelui/sheet";
import { Switch } from "@/components/panelui/switch";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  LOCALES,
  LOCALE_LABEL,
  useI18n,
  type Locale,
} from "@/lib/i18n";
import type { LabSettings } from "@/lib/lab-settings";
import {
  DEFAULT_PLAYBOOK_SOUND_SETTINGS,
  DEFAULT_TRADING_SOUND_SETTINGS,
  sanitizePlaybookSoundSettings,
  sanitizeTradingSoundSettings,
  type PlaybookSoundPack,
  type PlaybookSoundSettings,
} from "@/lib/lab-settings";
import {
  deleteCustomPlaybookClip,
  getPlaybookSoundDuration,
  PLAYBOOK_SOUND_PACK_META,
  playPlaybookSound,
  preloadCustomPlaybookClips,
  preloadPlaybookSoundPack,
  saveCustomPlaybookClip,
  stopAllPlaybookSounds,
  unlockPlaybookAudio,
  type PlaybookSoundEventKind,
} from "@/lib/audio/playbook-sound";
import type { TtsPlaybackStatus } from "@/lib/audio/sound-packs";
import {
  PROVIDERS,
  PROVIDER_IDS,
  fetchProviderModels,
  loadApiKeys,
  saveApiKeys,
  deleteApiKey,
  type ProviderId,
  type ModelInfo,
} from "@/lib/ai/providers";
import { cn } from "@/lib/utils";

import { DualClock } from "@/components/desk/dual-clock";
import { InstallAppSection } from "@/components/install-prompt";
import { McpConfigPanel } from "@/components/mt5/mcp-config-panel";
import { TelegramConfigPanel } from "@/components/mt5/telegram-config-panel";
import { ThemeToggle } from "./theme-toggle";
import { TradingSoundSection } from "./trading-sound-section";

export type { LabSettings };

export type SettingsTab = "general" | "integrations";

export type SettingsSheetBodyProps = {
  settings: LabSettings;
  onChange: (next: LabSettings) => void;
  modelId: string;
  defaultTab?: SettingsTab;
};

export function SettingsSheetBody({
  settings,
  onChange,
  modelId,
  defaultTab = "general",
}: SettingsSheetBodyProps) {
  const { t, locale } = useI18n();
  const [activeTab, setActiveTab] = useState<SettingsTab>(defaultTab);

  return (
    <Sheet.Content
      detached={false}
      className={cn(
        "overflow-y-auto overscroll-contain p-3.5 sm:p-4 w-full pb-[max(1rem,env(safe-area-inset-bottom))] transition-all",
        activeTab === "integrations" ? "sm:max-w-[540px]" : "sm:max-w-[340px]"
      )}
    >
        <Sheet.Header className="ps-1 pt-1">
          <Sheet.Title className="text-base">{t.settings.title}</Sheet.Title>
          <Sheet.Description className="text-xs">{t.settings.description}</Sheet.Description>
        </Sheet.Header>

        {/* Tabs: General vs Integrations (MT5 MCP + Telegram Bot) */}
        <ButtonGroup
          aria-label={t.settings.title}
          className="mt-2 w-full *:flex-1"
        >
          <Button
            variant="ghost"
            size="sm"
            aria-pressed={activeTab === "general"}
            onClick={() => setActiveTab("general")}
            className="text-xs font-medium"
          >
            {locale === "vi" ? "Chung & AI" : "General & AI"}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            aria-pressed={activeTab === "integrations"}
            onClick={() => setActiveTab("integrations")}
            className="text-xs font-medium"
          >
            {locale === "vi" ? "Tích hợp MT5 & Bot" : "Integrations"}
          </Button>
        </ButtonGroup>

        {activeTab === "integrations" ? (
          <div className="mt-2 space-y-4 px-0.5 pb-4">
            <McpConfigPanel />
            <Separator />
            <TelegramConfigPanel />
          </div>
        ) : (
          <>
        {/* Live Market Clock Section (especially useful on mobile) */}
        <div className="mt-2 rounded-xl border border-border bg-muted/40 px-2.5 py-2">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
              {locale === "vi" ? "Đồng hồ thị trường (UTC / UTC+7)" : "Live Market Clock (UTC / UTC+7)"}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] text-bull font-medium font-mono">
              <span className="size-1.5 rounded-full bg-bull" />
              LIVE
            </span>
          </div>
          <DualClock variant="panel" live />
        </div>

        <div className="mt-2 space-y-3 px-0.5 pb-4">
          <ProviderSection
            settings={settings}
            onChange={onChange}
            modelId={modelId}
          />

          <Separator />

          <ApiKeySection settings={settings} onChange={onChange} />

          <Separator />

          <section className="space-y-2.5">
            <div className="border border-border bg-muted/40 flex items-center justify-between gap-3 rounded-xl px-3.5 py-2">
              <div className="space-y-0.5 min-w-0">
                <Label htmlFor="thinking" className="text-xs font-semibold">{t.settings.thinking}</Label>
                <p className="text-[11px] text-muted-foreground leading-tight">
                  {t.settings.thinkingHint}
                </p>
              </div>
              <Switch
                id="thinking"
                checked={settings.thinking}
                onCheckedChange={(thinking) =>
                  onChange({ ...settings, thinking })
                }
              />
            </div>

            <div className="border border-border bg-muted/40 flex items-center justify-between gap-3 rounded-xl px-3.5 py-2">
              <div className="space-y-0.5 min-w-0">
                <Label className="text-xs font-semibold">{t.settings.appearance}</Label>
                <p className="text-[11px] text-muted-foreground leading-tight">
                  {t.settings.appearanceHint}
                </p>
              </div>
              <ThemeToggle />
            </div>

            <div className="space-y-1">
              <div className="space-y-0.5">
                <Label htmlFor="locale" className="text-xs font-semibold">{t.settings.language}</Label>
              </div>
              <ButtonGroup
                id="locale"
                role="radiogroup"
                aria-label={t.settings.language}
                className="w-full *:flex-1"
              >
                {LOCALES.map((loc) => {
                  const active = settings.locale === loc;
                  return (
                    <Button
                      key={loc}
                      variant="ghost"
                      size="sm"
                      role="radio"
                      aria-checked={active}
                      data-active={active || undefined}
                      onClick={() =>
                        onChange({
                          ...settings,
                          locale: loc as Locale,
                        })
                      }
                      className="text-xs font-medium touch-manipulation"
                    >
                      <span className="font-mono text-[10px] uppercase opacity-70">
                        {loc}
                      </span>
                      <span className="ml-1.5">{LOCALE_LABEL[loc]}</span>
                    </Button>
                  );
                })}
              </ButtonGroup>
            </div>

            <div className="space-y-1">
              <Label id="data-source-label" className="text-xs font-semibold">{t.settings.dataSource}</Label>
              <div className="border border-border bg-muted/40 rounded-xl px-3.5 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold">{t.settings.dataSourceGate}</span>
                  <Badge variant="success" size="sm" dot>active</Badge>
                </div>
                <p className="mt-0.5 text-[11px] text-muted-foreground leading-tight">
                  {t.settings.dataSourceGateHint}
                </p>
              </div>
            </div>

            <AudioSettingsTabs settings={settings} onChange={onChange} />

            <Separator />

            <InstallAppSection />
          </section>

          <Separator />

          <section className="space-y-1 text-[11px] text-muted-foreground/80 leading-relaxed">
            <p>
              Tools:{" "}
              <code className="text-foreground">analyze_forex</code>,{" "}
              <code className="text-foreground">compare_forex</code>,{" "}
              <code className="text-foreground">economic_calendar</code>,{" "}
              <code className="text-foreground">forex_session</code>,{" "}
              <code className="text-foreground">forex_smc</code>,{" "}
              <code className="text-foreground">forex_correlation</code>.
            </p>
          </section>
        </div>
          </>
        )}
      </Sheet.Content>
  );
}

// ── Unified Audio Settings Tab Switcher (MT5 Live | Playbook) ──

function AudioSettingsTabs({
  settings,
  onChange,
}: {
  settings: LabSettings;
  onChange: (next: LabSettings) => void;
}) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [audioTab, setAudioTab] = useState<"mt5" | "playbook">("mt5");

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Label className="text-xs font-semibold">
          {isVi ? "Âm thanh & Giọng đọc" : "Audio & Voice Alerts"}
        </Label>
        <ButtonGroup className="h-6">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            data-active={audioTab === "mt5" || undefined}
            onClick={() => setAudioTab("mt5")}
            className="h-6 px-2.5 text-[10px] font-medium"
          >
            MT5 Live
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            data-active={audioTab === "playbook" || undefined}
            onClick={() => setAudioTab("playbook")}
            className="h-6 px-2.5 text-[10px] font-medium"
          >
            Playbook
          </Button>
        </ButtonGroup>
      </div>

      {audioTab === "mt5" ? (
        <TradingSoundSection settings={settings} onChange={onChange} />
      ) : (
        <PlaybookSoundSection settings={settings} onChange={onChange} />
      )}
    </div>
  );
}

// ── Playbook Audio Notification Section ──────────────────────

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

function PlaybookSoundSection({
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
  const tradingVoice = sanitizeTradingSoundSettings(
    settings.tradingSounds ?? DEFAULT_TRADING_SOUND_SETTINGS,
  );
  const pack: PlaybookSoundPack = sound.pack ?? "meme";
  const volumePct = Math.round(sound.volume * 100);
  const [customClips, setCustomClips] = useState<Partial<Record<PlaybookSoundEventKind, string>>>({});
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
      className="space-y-2"
    >
      <div className="border border-border bg-muted/40 flex items-center justify-between gap-3 rounded-xl px-3.5 py-2">
        <div className="flex items-center gap-2 min-w-0">
          {sound.enabled ? (
            <Volume2Icon className="size-4 text-primary shrink-0" aria-hidden="true" />
          ) : (
            <VolumeXIcon className="size-4 text-muted-foreground shrink-0" aria-hidden="true" />
          )}
          <div className="space-y-0.5 min-w-0">
            <Label htmlFor="playbook-sound-master" className="text-xs font-semibold">
              {isVi ? "Âm thanh Playbook" : "Playbook Sound Alerts"}
            </Label>
            <p className="text-[11px] text-muted-foreground leading-tight">
              {isVi
                ? "Báo âm thanh + giọng AI khi có kèo, khớp lệnh, TP1/2, SL"
                : "Real chimes + AI voice for setups, fills, TP1/2 & SL"}
            </p>
          </div>
        </div>
        <Switch
          id="playbook-sound-master"
          checked={sound.enabled}
          onCheckedChange={(enabled) => {
            if (enabled) unlockPlaybookAudio();
            else stopDemo();
            updateSound({ enabled });
          }}
        />
      </div>

      <div
        className={cn(
          "border border-border bg-muted/40 rounded-xl px-3.5 py-2.5 space-y-2.5 transition-opacity",
          !sound.enabled && "opacity-55",
        )}
      >
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label className="text-[11px] font-medium text-muted-foreground">
              {isVi ? "Gói âm thanh (9 gói)" : "Sound Pack (9 packs)"}
            </Label>
            <div className="flex items-center gap-1.5">
              {voiceStatus !== "idle" && (
                <span className="text-[10px] font-mono text-primary">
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
                <PlayIcon className="size-2.5" aria-hidden="true" />
                <span>{demoPlaying ? (isVi ? "Dừng" : "Stop") : isVi ? "Demo chuỗi" : "Demo"}</span>
              </Button>
            </div>
          </div>

          <div
            role="radiogroup"
            aria-label={isVi ? "Gói âm thanh Playbook" : "Playbook Sound Pack"}
            className="grid grid-cols-2 gap-1.5"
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
                    "flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-1.5 text-left transition-colors touch-manipulation cursor-pointer",
                    active
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border/60 bg-background/40 text-muted-foreground hover:border-border hover:text-foreground",
                  )}
                >
                  <span className="text-[11px] font-medium truncate">{meta.name}</span>
                  <span className="font-mono text-[9px] uppercase opacity-75 shrink-0">
                    {meta.tag}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="text-[10px] text-muted-foreground leading-snug">
            {isVi ? activePackMeta.descVi : activePackMeta.descEn}
          </p>
        </div>

        {/* Optional Local AI Voice after Playbook chime (reuses MT5 Live TTS config) */}
        {pack !== "voice" && (
          <div className="rounded-lg border border-border/50 bg-background/30 px-2.5 py-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <Label
                htmlFor="playbook-sound-voice-after"
                className="text-[11px] font-medium leading-none block"
              >
                {isVi ? "Đọc giọng AI sau âm thanh" : "AI voice callout after sound"}
              </Label>
              <p className="text-[10px] text-muted-foreground leading-tight mt-0.5 truncate">
                {isVi
                  ? `Dùng chung giọng tab MT5 Live (${tradingVoice.ttsEngine === "kokoro" ? "Local AI" : "Browser"} · ${tradingVoice.voiceLang.toUpperCase()} · ${tradingVoice.ttsSpeed.toFixed(1)}x)`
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

        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="playbook-sound-volume" className="text-[11px] font-medium text-muted-foreground">
            {isVi ? "Âm lượng" : "Volume"}
          </Label>
          <div className="flex items-center gap-2 flex-1 max-w-[170px]">
            <input
              id="playbook-sound-volume"
              type="range"
              min={0}
              max={100}
              step={10}
              value={volumePct}
              disabled={!sound.enabled}
              onChange={(e) =>
                updateSound({ volume: Number(e.target.value) / 100 })
              }
              aria-label={isVi ? "Âm lượng thông báo Playbook" : "Playbook notification volume"}
              className="w-full accent-primary cursor-pointer h-1.5"
            />
            <span className="font-mono text-[10px] tabular-nums w-8 text-right text-foreground">
              {volumePct}%
            </span>
          </div>
        </div>

        <div className="space-y-1.5 border-t border-border/40 pt-2">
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
                className="flex items-center justify-between gap-2 py-0.5"
              >
                <div className="min-w-0 flex-1">
                  <Label
                    htmlFor={`playbook-sound-${row.kind}`}
                    className="text-[11px] font-medium leading-none block"
                  >
                    {isVi ? row.vi : row.en}
                  </Label>
                  <p className="text-[10px] text-muted-foreground leading-tight mt-0.5 truncate">
                    {hint}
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
                      title={isVi ? "Tải file (.mp3/.wav) riêng" : "Upload custom audio (.mp3/.wav)"}
                      aria-label={isVi ? `Tải âm thanh ${row.vi}` : `Upload ${row.en} audio`}
                      className="size-6 text-muted-foreground hover:text-foreground"
                    >
                      <UploadIcon className="size-3" aria-hidden="true" />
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
                      "h-6 px-1.5 gap-1",
                      activeKind === row.kind
                        ? "text-primary"
                        : "text-muted-foreground hover:text-primary",
                    )}
                  >
                    <PlayIcon className="size-3" aria-hidden="true" />
                    <span className="font-mono text-[9px] tabular-nums opacity-75">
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

// ── Provider / Model Section ───────────────────────────────────

function ProviderSection({
  settings,
  onChange,
  modelId: _modelId,
}: {
  settings: LabSettings;
  onChange: (next: LabSettings) => void;
  modelId: string;
}) {
  const { t, locale } = useI18n();
  const provider = PROVIDERS[settings.provider];
  const [models, setModels] = useState<ModelInfo[]>(provider?.models ?? []);
  const [allModels, setAllModels] = useState<ModelInfo[]>(provider?.models ?? []);
  const [fetching, setFetching] = useState(false);
  const [modelOpen, setModelOpen] = useState(false);
  const [customMode, setCustomMode] = useState(false);
  const [customId, setCustomId] = useState("");

  const apiKey = settings.apiKeys[settings.provider] ?? "";

  useEffect(() => {
    setCustomMode(false);
    setCustomId("");

    let cancelled = false;
    const initialModels = provider?.models ?? [];
    setModels(initialModels);
    setAllModels(initialModels);

    // Auto-discover models for local LM Studio without requiring manual refresh
    if (settings.provider === "lmstudio") {
      setFetching(true);
      fetchProviderModels("lmstudio", apiKey)
        .then((fetched) => {
          if (!cancelled && fetched.length > 0) {
            setModels(fetched);
            setAllModels(fetched);
            // If current model is empty, default or not in fetched list, auto-select first discovered model
            if (!settings.modelId || settings.modelId === "local-model" || !fetched.some((m) => m.id === settings.modelId)) {
              onChange({ ...settings, modelId: fetched[0].id });
            }
          }
        })
        .finally(() => {
          if (!cancelled) setFetching(false);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [settings.provider, apiKey]);

  const selectedModel = allModels.find((m) => m.id === settings.modelId) || models.find((m) => m.id === settings.modelId);

  const handleRefreshModels = useCallback(async () => {
    if (!apiKey && settings.provider !== "lmstudio") return;
    setFetching(true);
    try {
      const fetched = await fetchProviderModels(settings.provider, apiKey);
      const nextModels = fetched.length > 0 ? fetched : provider?.models ?? [];
      setModels(nextModels);
      setAllModels(nextModels);
      if (fetched.length > 0 && (!settings.modelId || !fetched.some((m) => m.id === settings.modelId))) {
        onChange({ ...settings, modelId: fetched[0].id });
      }
    } finally {
      setFetching(false);
    }
  }, [settings.provider, apiKey, provider?.models, settings.modelId, onChange]);

  const applyCustomModel = () => {
    const id = customId.trim();
    if (!id) return;
    onChange({ ...settings, modelId: id });
    setCustomMode(false);
    setCustomId("");
  };

  return (
    <section className="space-y-3">
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {t.settings.model}
      </p>

      {/* Provider grid */}
      <div className="bg-muted/60 border border-border grid grid-cols-2 gap-1 rounded-xl p-1">
        {PROVIDER_IDS.map((pid) => {
          const p = PROVIDERS[pid];
          const active = settings.provider === pid;
          return (
            <Button
              key={pid}
              variant="ghost"
              size="sm"
              onClick={() => {
                let nextModelId = settings.modelId;
                if (p) {
                  if (p.models.length > 0) {
                    const isValidInTarget = p.models.some((m) => m.id === settings.modelId);
                    if (!isValidInTarget) {
                      nextModelId = p.defaultModel || p.models[0]?.id || "deepseek-flash";
                    }
                  } else if (pid === "lmstudio") {
                    nextModelId = settings.provider === "lmstudio" ? settings.modelId : (p.defaultModel || "");
                  }
                }
                const freshKeys = loadApiKeys();
                onChange({
                  ...settings,
                  apiKeys: {
                    ...freshKeys,
                    ...settings.apiKeys,
                  },
                  provider: pid,
                  modelId: nextModelId,
                });
              }}
              className={cn(
                "h-auto flex-col items-center gap-1 rounded-lg px-2 py-2 text-xs touch-manipulation",
                active
                  ? "bg-primary-soft text-primary shadow-sm hover:not-disabled:bg-primary-soft hover:not-disabled:text-primary"
                  : "text-muted-foreground hover:not-disabled:bg-muted/40 hover:not-disabled:text-foreground",
              )}
            >
              <span
                className="size-2.5 rounded-full shrink-0 ring-1 ring-black/10 dark:ring-white/10"
                style={{ backgroundColor: p.accent }}
              />
              <span className="font-medium truncate w-full text-center">
                {p.label}
              </span>
            </Button>
          );
        })}
      </div>

      {/* Model selector for preset providers */}
      <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-[11px] text-muted-foreground">Model</Label>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon-xs"
                className="size-6"
                disabled={fetching || (!apiKey && settings.provider !== "lmstudio")}
                onClick={handleRefreshModels}
                title="Fetch latest models from API"
              >
                <RefreshCwIcon
                  className={cn("size-3", fetching && "animate-spin")}
                />
              </Button>
              <Button
                variant="ghost"
                size="icon-xs"
                className="size-6"
                onClick={() => {
                  setCustomMode(!customMode);
                  setCustomId("");
                }}
                title="Enter custom model ID"
              >
                <PencilIcon className="size-3" />
              </Button>
            </div>
          </div>

        {customMode ? (
          <div className="flex gap-1.5">
            <input
              type="text"
              value={customId}
              onChange={(e) => setCustomId(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && applyCustomModel()}
              placeholder="model-id-here"
              className="border border-border bg-muted/40 flex-1 rounded-xl px-3 py-2 text-sm font-mono outline-none placeholder:text-muted-foreground/50 focus:ring-1 focus:ring-primary/30"
              autoFocus
              spellCheck={false}
            />
            <Button
              size="sm"
              onClick={applyCustomModel}
              disabled={!customId.trim()}
            >
              Set
            </Button>
          </div>
        ) : (
          <Popover open={modelOpen} onOpenChange={setModelOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                size="md"
                fullWidth
                className="justify-between px-3 text-sm font-normal"
              >
                <span className="truncate">
                  {(selectedModel?.name ?? settings.modelId) ||
                    (fetching
                      ? locale === "vi"
                        ? "Đang quét model từ LM Studio..."
                        : "Detecting models from LM Studio..."
                      : settings.provider === "lmstudio"
                        ? locale === "vi"
                          ? "Chưa phát hiện model (bấm Quét lại)"
                          : "No model detected (click Refresh)"
                        : "Select model...")}
                </span>
                <ChevronDownIcon className="size-3.5 shrink-0 text-muted-foreground" />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="start"
              className="bg-popover border border-border shadow-md z-50 max-h-80 sm:max-h-96 w-[var(--radix-popover-trigger-width)] overflow-y-auto rounded-2xl p-1 shadow-lg"
            >
              <div className="sticky top-0 z-10 bg-background/95 backdrop-blur-md px-2 py-1.5 mb-1 rounded-t-xl">
                <div className="flex items-center gap-1.5 rounded-xl bg-muted/40 px-2 py-1">
                  <SearchIcon className="size-3 text-muted-foreground shrink-0" />
                  <input
                    type="search"
                    name="settings_models_filter_search"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    data-lpignore="true"
                    data-1p-ignore="true"
                    data-bwignore="true"
                    data-form-type="other"
                    className="flex-1 bg-transparent text-xs outline-none placeholder:text-muted-foreground/60 [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
                    placeholder="Filter models..."
                    onChange={(e) => {
                      const q = e.target.value.toLowerCase().trim();
                      if (!q) {
                        setModels(allModels);
                        return;
                      }
                      setModels(allModels.filter((m) => m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q)));
                    }}
                  />
                </div>
              </div>
              <div className="space-y-0.5 pb-2.5 px-0.5">
                {models.map((m) => {
                  const active = m.id === settings.modelId;
                  return (
                    <Button
                      key={m.id}
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        onChange({ ...settings, modelId: m.id });
                        setModelOpen(false);
                      }}
                      className={cn(
                        "h-auto w-full justify-start gap-2 rounded-md px-2.5 py-2 text-xs font-normal",
                        active
                          ? "bg-primary-soft text-primary font-medium hover:not-disabled:bg-primary-soft hover:not-disabled:text-primary"
                          : "text-muted-foreground hover:not-disabled:bg-muted/40 hover:not-disabled:text-foreground",
                      )}
                    >
                      <span className="flex-1 truncate text-left">{m.name}</span>
                      {m.vision && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-info/15 px-1.5 py-0.5 text-[9px] font-bold text-info dark:text-info">
                          <span>Vision</span>
                          <EyeIcon className="size-2.5 text-info" />
                        </span>
                      )}
                      <span className="text-[10px] text-muted-foreground/60 truncate max-w-[120px]">
                        {m.id}
                      </span>
                      {active && <CheckIcon className="size-3.5 shrink-0 text-primary" />}
                    </Button>
                  );
                })}
                {models.length === 0 && (
                  <div className="px-3 py-3.5 text-center text-xs text-muted-foreground space-y-1">
                    <p className="font-medium text-foreground">
                      {settings.provider === "lmstudio"
                        ? locale === "vi"
                          ? "Chưa phát hiện model nào từ LM Studio"
                          : "No models detected from LM Studio"
                        : locale === "vi"
                          ? "Không có model"
                          : "No models available"}
                    </p>
                    <p className="text-[11px] leading-relaxed">
                      {settings.provider === "lmstudio"
                        ? locale === "vi"
                          ? "Hãy chắc chắn LM Studio đang chạy Local Server (cổng 1234) rồi bấm nút Quét để tìm model, hoặc bấm nút Sửa để nhập ID model."
                          : "Ensure LM Studio Local Server is running (port 1234), then click Scan to discover models or Edit to type ID."
                        : locale === "vi"
                          ? "Nhập API key và bấm Quét để tải danh sách model, hoặc bấm Sửa để nhập ID."
                          : "Enter API key and click Scan to load models, or click Edit to type ID manually."}
                    </p>
                  </div>
                )}
              </div>
            </PopoverContent>
          </Popover>
        )}
      </div>

      {/* Active provider info */}
      <div className="border border-border bg-muted/40 rounded-xl px-4 py-2.5 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-medium">{provider?.name ?? settings.provider}</span>
          <div className="flex items-center gap-1.5">
            {selectedModel?.reasoning && (
              <Badge variant="outline" size="sm">thinking</Badge>
            )}
            {selectedModel?.tools && (
              <Badge variant="secondary" size="sm">tools</Badge>
            )}
          </div>
        </div>
        <p className="mt-0.5 text-[10px] text-muted-foreground font-mono truncate">
          {settings.modelId}
        </p>
      </div>
    </section>
  );
}

// ── API Key Section ────────────────────────────────────────────

function ApiKeySection({
  settings,
  onChange,
}: {
  settings: LabSettings;
  onChange: (next: LabSettings) => void;
}) {
  const { t, locale } = useI18n();
  const provider = PROVIDERS[settings.provider];
  const currentKeys = typeof window !== "undefined" ? loadApiKeys() : {};
  const storedKey = settings.apiKeys[settings.provider] || currentKeys[settings.provider] || "";

  const [inputKey, setInputKey] = useState(storedKey);
  const [showKey, setShowKey] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    const keys = loadApiKeys();
    const activeKey = settings.apiKeys[settings.provider] || keys[settings.provider] || "";
    setInputKey(activeKey);
    setSavedSuccess(false);
  }, [settings.provider, settings.apiKeys]);

  const handleSave = () => {
    const trimmed = inputKey.trim();
    saveApiKeys({ [settings.provider]: trimmed });
    const freshKeys = loadApiKeys();
    const nextSettings = {
      ...settings,
      apiKeys: {
        ...freshKeys,
        ...settings.apiKeys,
        [settings.provider]: trimmed,
      },
    };
    onChange(nextSettings);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  const handleClear = () => {
    setInputKey("");
    deleteApiKey(settings.provider);
    const freshKeys = loadApiKeys();
    const nextApiKeys = { ...freshKeys, ...settings.apiKeys };
    delete nextApiKeys[settings.provider];
    const nextSettings = {
      ...settings,
      apiKeys: nextApiKeys,
    };
    onChange(nextSettings);
    setSavedSuccess(false);
  };

  const handleBlur = () => {
    if (inputKey.trim() !== storedKey) {
      handleSave();
    }
  };

  const isDirty = inputKey !== storedKey;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          <KeyIcon className="inline size-3 -mt-0.5 mr-1" />
          API Key
        </p>
        {storedKey && (
          <Badge variant="success" size="sm" dot className="font-mono">
            {showKey ? storedKey.slice(0, 10) + "..." : "✓ Key Configured"}
          </Badge>
        )}
      </div>

      <div className="space-y-1.5">
        <Label className="text-[11px] text-muted-foreground">
          {provider?.label ?? settings.provider} API Key
          {settings.provider === "lmstudio" && (
            <span className="ml-1 text-[10px] text-muted-foreground/70 font-normal">
              ({locale === "vi" ? "Tùy chọn" : "Optional"})
            </span>
          )}
        </Label>
        <div className="relative">
          <input
            type={showKey ? "text" : "password"}
            value={inputKey}
            onChange={(e) => {
              const val = e.target.value;
              setInputKey(val);
              const trimmed = val.trim();
              saveApiKeys({ [settings.provider]: trimmed });
              const freshKeys = loadApiKeys();
              onChange({
                ...settings,
                apiKeys: {
                  ...freshKeys,
                  ...settings.apiKeys,
                  [settings.provider]: trimmed,
                },
              });
            }}
            onBlur={handleBlur}
            onKeyDown={(e) => e.key === "Enter" && handleSave()}
            placeholder={
              settings.provider === "lmstudio"
                ? "lm-studio (Tùy chọn cho local server)"
                : `sk-... (${provider?.envKey ?? "API key"})`
            }
            className="border border-border bg-muted/40 w-full rounded-xl px-3 py-2 pr-9 text-sm font-mono outline-none placeholder:text-muted-foreground/50 focus:ring-1 focus:ring-primary/30"
            autoComplete="off"
            spellCheck={false}
          />
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setShowKey(!showKey)}
            aria-label={showKey ? (locale === "vi" ? "Ẩn API key" : "Hide API key") : (locale === "vi" ? "Hiện API key" : "Show API key")}
            className="absolute right-2 top-1/2 -translate-y-1/2 size-6 text-muted-foreground hover:not-disabled:text-foreground"
          >
            {showKey ? (
              <EyeOffIcon className="size-4" />
            ) : (
              <EyeIcon className="size-4" />
            )}
          </Button>
        </div>
        <p className="text-[10px] text-muted-foreground/70">
          {settings.provider === "lmstudio"
            ? locale === "vi"
              ? "LM Studio chạy local tại http://localhost:1234/v1. Không bắt buộc nhập API Key."
              : "LM Studio runs locally at http://localhost:1234/v1. API Key is optional."
            : locale === "vi"
              ? "Key chỉ lưu trong trình duyệt, gửi trực tiếp đến API. Không lưu trên server."
              : "Key is stored in browser only and sent directly to API. Never saved on server."}
        </p>
      </div>

      <div className="flex items-center justify-between gap-2 pt-0.5">
        <Button
          variant={isDirty ? "default" : "secondary"}
          size="sm"
          onClick={handleSave}
          className={cn(
            "text-xs font-semibold",
            savedSuccess && "bg-bull hover:not-disabled:bg-bull text-white",
          )}
        >
          {savedSuccess ? (
            <>
              <CheckIcon className="size-3.5" />
              {locale === "vi" ? "Đã lưu!" : "Saved!"}
            </>
          ) : (
            <>
              <SaveIcon className="size-3.5" />
              {locale === "vi" ? "Lưu API Key" : "Save API Key"}
            </>
          )}
        </Button>

        {storedKey && (
          <Button
            variant="ghost"
            size="sm"
            className="text-[11px] text-muted-foreground hover:not-disabled:text-destructive"
            onClick={handleClear}
          >
            {locale === "vi" ? "Xóa Key" : "Clear Key"}
          </Button>
        )}
      </div>
    </section>
  );
}
