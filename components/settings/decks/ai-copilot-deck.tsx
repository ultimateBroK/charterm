"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckIcon,
  EyeIcon,
  EyeOffIcon,
  KeyIcon,
  RefreshCwIcon,
  SaveIcon,
  SearchIcon,
  Trash2Icon,
} from "lucide-react";
import { CollapsibleContent, ToggleChevron } from "@/components/panelui/collapsible-motion";
import { IconMorph } from "@/components/ui/icon-morph";

import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Spinner } from "@/components/panelui/spinner";
import { Input } from "@/components/panelui/input";
import { Label } from "@/components/panelui/label";
import { Switch } from "@/components/panelui/switch";
import {
  PROVIDERS,
  PROVIDER_IDS,
  deleteApiKey,
  fetchProviderModels,
  loadApiKeys,
  saveApiKeys,
  type ModelInfo,
} from "@/lib/ai/providers";
import { useI18n } from "@/lib/i18n";
import type { LabSettings } from "@/lib/lab-settings";
import { cn } from "@/lib/utils";
import { SETTINGS_OPTION, SETTINGS_SECTION } from "../settings-styles";
import {
  FROSTED_PANEL_CARD_INTERACTIVE,
  FROSTED_PANEL_SUBCARD,
} from "@/components/panelui/frosted-surface";

export type AiCopilotDeckProps = {
  settings: LabSettings;
  onChange: (next: LabSettings) => void;
  modelId: string;
  highlightedSection: string | null;
};

export function AiCopilotDeck({
  settings,
  onChange,
  highlightedSection,
}: AiCopilotDeckProps) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";

  const provider = PROVIDERS[settings.provider];
  const [models, setModels] = useState<ModelInfo[]>(provider?.models ?? []);
  const [allModels, setAllModels] = useState<ModelInfo[]>(provider?.models ?? []);
  const [fetching, setFetching] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [modelFilter, setModelFilter] = useState("");

  const currentKeys = typeof window !== "undefined" ? loadApiKeys() : {};
  const apiKey = settings.apiKeys[settings.provider] || currentKeys[settings.provider] || "";
  const [inputKey, setInputKey] = useState(apiKey);
  const [showKey, setShowKey] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    const keys = typeof window !== "undefined" ? loadApiKeys() : {};
    const activeKey = settings.apiKeys[settings.provider] || keys[settings.provider] || "";
    setInputKey(activeKey);
    setSavedSuccess(false);
  }, [settings.provider, settings.apiKeys]);

  useEffect(() => {
    setModelFilter("");
    setPickerOpen(false);

    let cancelled = false;
    const initialModels = provider?.models ?? [];
    setModels(initialModels);
    setAllModels(initialModels);

    if (provider?.modelsEndpoint) {
      setFetching(true);
      fetchProviderModels(settings.provider, apiKey)
        .then((fetched) => {
          if (!cancelled && fetched.length > 0) {
            setModels(fetched);
            setAllModels(fetched);
          }
        })
        .finally(() => {
          if (!cancelled) setFetching(false);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [settings.provider, apiKey, provider?.models, provider?.modelsEndpoint]);

  const selectedModel =
    allModels.find((m) => m.id === settings.modelId) ||
    models.find((m) => m.id === settings.modelId);

  const handleRefreshModels = useCallback(async () => {
    if (!provider?.modelsEndpoint) return;
    setFetching(true);
    try {
      const fetched = await fetchProviderModels(settings.provider, apiKey);
      const nextModels = fetched.length > 0 ? fetched : provider?.models ?? [];
      setModels(nextModels);
      setAllModels(nextModels);
      setModelFilter("");
      if (
        fetched.length > 0 &&
        (!settings.modelId || !fetched.some((m) => m.id === settings.modelId))
      ) {
        onChange({ ...settings, modelId: fetched[0].id });
      }
    } finally {
      setFetching(false);
    }
  }, [settings.provider, apiKey, provider?.models, provider?.modelsEndpoint, settings.modelId, onChange]);

  const handleSaveKey = () => {
    const trimmed = inputKey.trim();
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
    setSavedSuccess(true);
    window.setTimeout(() => setSavedSuccess(false), 2500);
  };

  const handleClearKey = () => {
    setInputKey("");
    deleteApiKey(settings.provider);
    const freshKeys = loadApiKeys();
    const nextApiKeys = { ...freshKeys, ...settings.apiKeys };
    delete nextApiKeys[settings.provider];
    onChange({
      ...settings,
      apiKeys: nextApiKeys,
    });
    setSavedSuccess(false);
  };

  const filteredModels = modelFilter.trim()
    ? allModels.filter((m) => {
        const q = modelFilter.toLowerCase().trim();
        return m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q);
      })
    : allModels;

  const isKeyDirty = inputKey !== apiKey;

  return (
    <div className="space-y-5">
      {/* 1. Provider & Model Card */}
      <section
        data-setting-section="ai-provider"
        className={cn(
          "space-y-3",
          SETTINGS_SECTION,
          highlightedSection === "ai-provider" && "bg-primary/5 ring-2 ring-primary/45 ring-offset-4 ring-offset-background",
        )}
      >
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label className="text-xs font-semibold text-foreground">
              {isVi ? "Nhà cung cấp AI" : "AI provider"}
            </Label>
          </div>

          <div
            role="radiogroup"
            aria-label={isVi ? "Nhà cung cấp AI" : "AI provider"}
            className="grid grid-cols-2 gap-2"
          >
            {PROVIDER_IDS.map((pid) => {
              const p = PROVIDERS[pid];
              const active = settings.provider === pid;
              const hasKey = Boolean(settings.apiKeys[pid] || currentKeys[pid]);
              return (
                <button
                  key={pid}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    let nextModelId = settings.modelId;
                    if (p && p.models.length > 0) {
                      const isValidInTarget = p.models.some((m) => m.id === settings.modelId);
                      if (!isValidInTarget) {
                        nextModelId = p.defaultModel || p.models[0]?.id || "deepseek-flash";
                      }
                    }
                    const freshKeys = loadApiKeys();
                    onChange({
                      ...settings,
                      apiKeys: { ...freshKeys, ...settings.apiKeys },
                      provider: pid,
                      modelId: nextModelId,
                    });
                  }}
                  className={cn(
                    "flex min-h-[52px] items-center justify-between gap-1.5 rounded-lg border p-2.5 text-left transition-colors cursor-pointer touch-manipulation outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    SETTINGS_OPTION,
                  )}
                >
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold">{p.label}</span>
                    {hasKey && (
                      <span className="text-micro text-muted-foreground">{isVi ? "Đã lưu khóa" : "Key saved"}</span>
                    )}
                  </span>
                  {active && <CheckIcon className="size-4 shrink-0" aria-hidden />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Model Selector (inline searchable drawer — zero legacy Popover overflow) */}
        <div className="space-y-2 border-t border-border-subtle pt-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label className="text-xs font-semibold text-foreground">{t.settings.model}</Label>
            {provider?.modelsEndpoint && (
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  disabled={fetching}
                  onClick={handleRefreshModels}
                  className="h-8 sm:h-7 px-2.5 text-micro gap-1.5"
                >
                  {fetching ? (
                    <Spinner variant="dither" size="sm" aria-hidden="true" role={undefined} className="size-3" />
                  ) : (
                    <RefreshCwIcon className="size-3" aria-hidden="true" />
                  )}
                  <span>{isVi ? "Quét model" : "Refresh"}</span>
                </Button>
              </div>
            )}
          </div>

          <div className="space-y-2">
              <button
                type="button"
                onClick={() => setPickerOpen((v) => !v)}
                aria-expanded={pickerOpen}
                className={cn(
                  "w-full min-h-[44px] flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 text-left transition-colors cursor-pointer touch-manipulation outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  FROSTED_PANEL_CARD_INTERACTIVE,
                )}
              >
                <div className="min-w-0 flex-auto">
                  <p className="text-xs font-semibold text-foreground truncate">
                    {(selectedModel?.name ?? settings.modelId) ||
                      (fetching
                        ? isVi
                          ? "Đang tải danh sách model..."
                          : "Loading models..."
                        : isVi
                          ? "Chọn model..."
                          : "Select model...")}
                  </p>
                  {settings.modelId && (
                    <p className="font-mono text-micro text-muted-foreground truncate mt-0.5">
                      {settings.modelId}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {selectedModel?.reasoning && (
                    <Badge variant="outline" size="sm">
                      thinking
                    </Badge>
                  )}
                  {selectedModel?.tools && (
                    <Badge variant="secondary" size="sm">
                      tools
                    </Badge>
                  )}
                  <ToggleChevron
                    open={pickerOpen}
                    className="size-4 text-muted-foreground"
                  />
                </div>
              </button>

              <CollapsibleContent open={pickerOpen} innerClassName={cn("rounded-lg p-2 space-y-2", FROSTED_PANEL_SUBCARD)}>
                  <Input.Group size="sm" className={cn("rounded-lg", FROSTED_PANEL_SUBCARD)}>
                    <Input.Addon align="start">
                      <SearchIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                    </Input.Addon>
                    <Input
                      type="search"
                      value={modelFilter}
                      onChange={(e) => setModelFilter(e.target.value)}
                      aria-label={isVi ? "Tìm mô hình" : "Search models"}
                      placeholder={isVi ? "Tên hoặc ID" : "Name or ID"}
                      autoComplete="off"
                      spellCheck={false}
                      className="text-xs [&::-webkit-search-cancel-button]:hidden"
                    />
                  </Input.Group>

                  <div className="max-h-56 overflow-y-auto space-y-1 pr-0.5">
                    {filteredModels.map((m) => {
                      const active = m.id === settings.modelId;
                      return (
                        <button
                          key={m.id}
                          aria-pressed={active}
                          type="button"
                          onClick={() => {
                            onChange({ ...settings, modelId: m.id });
                            setPickerOpen(false);
                          }}
                          className={cn(
                            "w-full min-h-[40px] sm:min-h-[34px] flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left transition-colors cursor-pointer touch-manipulation",
                            active
                              ? "bg-muted text-foreground"
                              : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                          )}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium [overflow-wrap:anywhere]">{m.name}</p>
                            <p className="font-mono text-micro text-muted-foreground [overflow-wrap:anywhere]">{m.id}</p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {m.vision && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-info/15 px-1.5 py-0.5 text-micro font-semibold text-info">
                                Vision
                              </span>
                            )}
                            {active && <CheckIcon className="size-3.5" aria-hidden="true" />}
                          </div>
                        </button>
                      );
                    })}
                    {filteredModels.length === 0 && (
                      <div className="px-3 py-4 text-center text-xs text-muted-foreground space-y-1">
                        <p className="font-medium text-foreground">
                          {isVi ? "Không tìm thấy model phù hợp" : "No matching models"}
                        </p>
                        <p className="text-micro leading-relaxed">
                          {isVi
                            ? "Nhập API key và bấm Quét model."
                            : "Enter your API key and click Refresh."}
                        </p>
                      </div>
                    )}
                  </div>
              </CollapsibleContent>
            </div>
          <div className="space-y-2 pt-2 border-t border-border/45">
            <Label className="text-xs font-semibold text-foreground">
              {isVi ? "Ngôn ngữ trả lời AI" : "AI output language"}
            </Label>
            <div
              role="radiogroup"
              aria-label={isVi ? "Ngôn ngữ trả lời AI" : "AI output language"}
              className="grid grid-cols-3 gap-2"
            >
              {(
                [
                  { id: "auto", label: isVi ? "Theo UI" : "Follow UI" },
                  { id: "vi", label: "Tiếng Việt" },
                  { id: "en", label: "English" },
                ] as const
              ).map((opt) => {
                const active = (settings.aiOutputLocale ?? "auto") === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() =>
                      onChange({
                        ...settings,
                        aiOutputLocale: opt.id,
                      })
                    }
                    className={cn(
                      "flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer touch-manipulation outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      SETTINGS_OPTION,
                    )}
                  >
                    <span>{opt.label}</span>
                    {active && <CheckIcon className="size-3.5 shrink-0" aria-hidden />}
                  </button>
                );
              })}
            </div>
            <p className="text-micro text-muted-foreground leading-snug">
              {isVi
                ? "Khóa ngôn ngữ cho cả câu trả lời AI và chi tiết phân tích công cụ để tránh trộn Việt – Anh."
                : "Locks both AI replies and tool factor explanations to one language so outputs stay consistent."}
            </p>
          </div>
        </div>
      </section>

      {/* 2. Thinking Mode Card */}
      <section
        data-setting-section="ai-thinking"
        className={cn(
          "flex items-center justify-between gap-3",
          SETTINGS_SECTION,
          highlightedSection === "ai-thinking" && "bg-primary/5 ring-2 ring-primary/45 ring-offset-4 ring-offset-background",
        )}
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="min-w-0 space-y-0.5">
            <Label htmlFor="settings-thinking-toggle" className="text-xs font-semibold block">
              {t.settings.thinking}
            </Label>
            <p className="text-micro text-muted-foreground leading-snug">
              {t.settings.thinkingHint}
            </p>
          </div>
        </div>
        <Switch
          id="settings-thinking-toggle"
          checked={settings.thinking}
          onCheckedChange={(thinking) => onChange({ ...settings, thinking })}
        />
      </section>

      {/* 3. API Key Vault */}
      <section
        data-setting-section="ai-apikey"
        className={cn(
          "space-y-2.5",
          SETTINGS_SECTION,
          highlightedSection === "ai-apikey" && "bg-primary/5 ring-2 ring-primary/45 ring-offset-4 ring-offset-background",
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <KeyIcon className="size-4 shrink-0" aria-hidden="true" />
            <Label htmlFor="settings-api-key-input" className="text-xs font-semibold">
              {provider?.label ?? settings.provider} API Key
            </Label>
          </div>
          {apiKey && (
            <Badge variant="success" size="sm" dot className={showKey ? "font-mono" : undefined}>
              {showKey ? `${apiKey.slice(0, 10)}...` : isVi ? "Đã cấu hình" : "Configured"}
            </Badge>
          )}
        </div>

        <Input.Group size="md" className={cn("rounded-lg", FROSTED_PANEL_SUBCARD)}>
          <Input
            id="settings-api-key-input"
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
            onBlur={() => {
              if (inputKey.trim() !== apiKey) handleSaveKey();
            }}
            onKeyDown={(e) => e.key === "Enter" && handleSaveKey()}
            placeholder={
              settings.provider === "google"
                ? `AIza... (${provider?.envKey ?? "GEMINI_API_KEY"})`
                : `sk-... (${provider?.envKey ?? "API key"})`
            }
            autoComplete="off"
            spellCheck={false}
            className="font-mono text-xs"
          />
          <Input.Addon align="end">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => setShowKey((v) => !v)}
              aria-label={
                showKey
                  ? isVi
                    ? "Ẩn API key"
                    : "Hide API key"
                  : isVi
                    ? "Hiện API key"
                    : "Show API key"
              }
              className="size-7 text-muted-foreground hover:not-disabled:text-foreground"
            >
              <IconMorph
                active={showKey}
                iconOn={<EyeOffIcon className="size-3.5" aria-hidden="true" />}
                iconOff={<EyeIcon className="size-3.5" aria-hidden="true" />}
              />
            </Button>
          </Input.Addon>
        </Input.Group>

        <p className="text-micro text-muted-foreground leading-snug">
          {settings.provider === "google"
            ? isVi
              ? "Lấy API Key từ Google AI Studio (aistudio.google.com/docs). Key chỉ lưu trong trình duyệt, không lưu trên server."
              : "Get an API Key from Google AI Studio (aistudio.google.com/docs). Stored in your browser only and never saved server-side."
            : isVi
              ? "Key chỉ lưu trong trình duyệt, gửi trực tiếp đến API nhà cung cấp và không lưu trên server."
              : "Stored in your browser only and forwarded directly to the provider API. Never saved server-side."}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <Button
            type="button"
            variant={isKeyDirty ? "default" : "secondary"}
            size="sm"
            onClick={handleSaveKey}
            className={cn(
              "min-h-[38px] sm:min-h-[32px] px-3.5 text-xs font-semibold gap-1.5",
              savedSuccess && "bg-bull hover:not-disabled:bg-bull text-primary-foreground",
            )}
          >
            {savedSuccess ? (
              <>
                <CheckIcon className="size-3.5" aria-hidden="true" />
                <span>{isVi ? "Đã lưu" : "Saved"}</span>
              </>
            ) : (
              <>
                <SaveIcon className="size-3.5" aria-hidden="true" />
                <span>{isVi ? "Lưu API Key" : "Save API Key"}</span>
              </>
            )}
          </Button>

          {apiKey && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClearKey}
              className="min-h-[38px] sm:min-h-[32px] text-xs text-muted-foreground hover:not-disabled:text-destructive gap-1.5"
            >
              <Trash2Icon className="size-3.5" aria-hidden="true" />
              <span>{isVi ? "Xóa Key" : "Clear Key"}</span>
            </Button>
          )}
        </div>
      </section>
    </div>
  );
}
