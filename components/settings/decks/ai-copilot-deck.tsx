"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BrainIcon,
  CheckIcon,
  ChevronDownIcon,
  EyeIcon,
  EyeOffIcon,
  KeyIcon,
  PencilIcon,
  RefreshCwIcon,
  SaveIcon,
  SearchIcon,
  Trash2Icon,
} from "lucide-react";

import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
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
  const [customMode, setCustomMode] = useState(false);
  const [customId, setCustomId] = useState("");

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
    setCustomMode(false);
    setCustomId("");
    setModelFilter("");
    setPickerOpen(false);

    let cancelled = false;
    const initialModels = provider?.models ?? [];
    setModels(initialModels);
    setAllModels(initialModels);

    if (settings.provider === "lmstudio") {
      setFetching(true);
      fetchProviderModels("lmstudio", apiKey)
        .then((fetched) => {
          if (!cancelled && fetched.length > 0) {
            setModels(fetched);
            setAllModels(fetched);
            if (
              !settings.modelId ||
              settings.modelId === "local-model" ||
              !fetched.some((m) => m.id === settings.modelId)
            ) {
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

  const selectedModel =
    allModels.find((m) => m.id === settings.modelId) ||
    models.find((m) => m.id === settings.modelId);

  const handleRefreshModels = useCallback(async () => {
    if (!apiKey && settings.provider !== "lmstudio") return;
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
  }, [settings.provider, apiKey, provider?.models, settings.modelId, onChange]);

  const applyCustomModel = () => {
    const id = customId.trim();
    if (!id) return;
    onChange({ ...settings, modelId: id });
    setCustomMode(false);
    setCustomId("");
  };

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
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-foreground">
          {isVi ? "AI Copilot & Model" : "AI Copilot & Model"}
        </h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {isVi
            ? "Chọn nhà cung cấp, model suy luận và lưu API key cục bộ trên trình duyệt."
            : "Configure provider, reasoning model, and browser-local API key vault."}
        </p>
      </div>

      {/* 1. Provider & Model Card */}
      <section
        data-setting-section="ai-provider"
        className={cn(
          "rounded-2xl border border-border bg-card p-3.5 sm:p-4 space-y-4 transition-shadow",
          highlightedSection === "ai-provider" && "ring-2 ring-primary/60",
        )}
      >
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label className="text-xs font-semibold text-foreground">
              {isVi ? "Nhà cung cấp AI" : "AI Provider"}
            </Label>
            <span className="font-mono text-[11px] text-muted-foreground truncate">
              {provider?.name ?? settings.provider}
            </span>
          </div>

          <div
            role="radiogroup"
            aria-label={isVi ? "Nhà cung cấp AI" : "AI Provider"}
            className="grid grid-cols-2 @md:grid-cols-3 gap-2"
          >
            {PROVIDER_IDS.map((pid) => {
              const p = PROVIDERS[pid];
              const active = settings.provider === pid;
              const hasKey = Boolean(settings.apiKeys[pid] || currentKeys[pid]);
              const isLocal = pid === "lmstudio";
              return (
                <button
                  key={pid}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    let nextModelId = settings.modelId;
                    if (p) {
                      if (p.models.length > 0) {
                        const isValidInTarget = p.models.some((m) => m.id === settings.modelId);
                        if (!isValidInTarget) {
                          nextModelId = p.defaultModel || p.models[0]?.id || "deepseek-flash";
                        }
                      } else if (pid === "lmstudio") {
                        nextModelId =
                          settings.provider === "lmstudio"
                            ? settings.modelId
                            : p.defaultModel || "";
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
                    "flex min-h-[52px] flex-col justify-between gap-1.5 rounded-xl border p-2.5 text-left transition-colors cursor-pointer touch-manipulation outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border bg-background/50 text-muted-foreground hover:border-border-strong hover:text-foreground",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="size-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: p.accent }}
                    />
                    {isLocal ? (
                      <span className="font-mono text-[9px] uppercase text-muted-foreground">
                        LOCAL
                      </span>
                    ) : hasKey ? (
                      <span className="font-mono text-[9px] uppercase text-bull">KEY</span>
                    ) : null}
                  </div>
                  <span className="text-xs font-semibold truncate w-full">{p.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Model Selector (inline searchable drawer — zero legacy Popover overflow) */}
        <div className="space-y-2 border-t border-border-subtle pt-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label className="text-xs font-semibold text-foreground">{t.settings.model}</Label>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={fetching || (!apiKey && settings.provider !== "lmstudio")}
                onClick={handleRefreshModels}
                className="h-8 sm:h-7 px-2.5 text-[11px] gap-1.5"
              >
                <RefreshCwIcon
                  className={cn("size-3", fetching && "animate-spin")}
                  aria-hidden="true"
                />
                <span>{isVi ? "Quét model" : "Refresh"}</span>
              </Button>
              <Button
                type="button"
                variant={customMode ? "default" : "outline"}
                size="xs"
                onClick={() => {
                  setCustomMode((v) => !v);
                  setCustomId("");
                  setPickerOpen(false);
                }}
                className="h-8 sm:h-7 px-2.5 text-[11px] gap-1.5"
              >
                <PencilIcon className="size-3" aria-hidden="true" />
                <span>{isVi ? "Nhập ID" : "Custom ID"}</span>
              </Button>
            </div>
          </div>

          {customMode ? (
            <div className="flex flex-col @xs:flex-row gap-2">
              <Input
                type="text"
                size="md"
                value={customId}
                onChange={(e) => setCustomId(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && applyCustomModel()}
                placeholder="deepseek-reasoner / local-model-id"
                className="font-mono text-xs flex-1"
                autoFocus
                spellCheck={false}
              />
              <Button
                type="button"
                size="md"
                onClick={applyCustomModel}
                disabled={!customId.trim()}
                className="min-h-[40px] sm:min-h-[36px] px-4 text-xs"
              >
                {isVi ? "Áp dụng" : "Apply"}
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setPickerOpen((v) => !v)}
                aria-expanded={pickerOpen}
                className="w-full min-h-[44px] flex items-center justify-between gap-2 rounded-xl border border-border bg-background/70 px-3 py-2 text-left transition-colors hover:border-border-strong cursor-pointer touch-manipulation outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-foreground truncate">
                    {(selectedModel?.name ?? settings.modelId) ||
                      (fetching
                        ? isVi
                          ? "Đang quét model từ LM Studio..."
                          : "Detecting models from LM Studio..."
                        : settings.provider === "lmstudio"
                          ? isVi
                            ? "Chưa phát hiện model (bấm Quét model)"
                            : "No model detected (click Refresh)"
                          : isVi
                            ? "Chọn model..."
                            : "Select model...")}
                  </p>
                  {settings.modelId && (
                    <p className="font-mono text-[10px] text-muted-foreground truncate mt-0.5">
                      {settings.modelId}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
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
                  <ChevronDownIcon
                    className={cn(
                      "size-4 text-muted-foreground transition-transform",
                      pickerOpen && "rotate-180",
                    )}
                    aria-hidden="true"
                  />
                </div>
              </button>

              {pickerOpen && (
                <div className="rounded-xl border border-border bg-background p-2 space-y-2">
                  <Input.Group size="sm" className="bg-muted/40 border-border rounded-lg">
                    <Input.Addon align="start">
                      <SearchIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                    </Input.Addon>
                    <Input
                      type="search"
                      value={modelFilter}
                      onChange={(e) => setModelFilter(e.target.value)}
                      placeholder={isVi ? "Lọc theo tên hoặc ID model..." : "Filter models by name or ID..."}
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
                          type="button"
                          onClick={() => {
                            onChange({ ...settings, modelId: m.id });
                            setPickerOpen(false);
                          }}
                          className={cn(
                            "w-full min-h-[40px] sm:min-h-[34px] flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left transition-colors cursor-pointer touch-manipulation",
                            active
                              ? "bg-primary/12 text-foreground"
                              : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                          )}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium truncate">{m.name}</p>
                            <p className="font-mono text-[10px] opacity-70 truncate">{m.id}</p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {m.vision && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-info/15 px-1.5 py-0.5 text-[9px] font-bold text-info">
                                Vision
                              </span>
                            )}
                            {active && <CheckIcon className="size-3.5 text-primary" aria-hidden="true" />}
                          </div>
                        </button>
                      );
                    })}
                    {filteredModels.length === 0 && (
                      <div className="px-3 py-4 text-center text-xs text-muted-foreground space-y-1">
                        <p className="font-medium text-foreground">
                          {settings.provider === "lmstudio"
                            ? isVi
                              ? "Chưa phát hiện model từ LM Studio"
                              : "No models detected from LM Studio"
                            : isVi
                              ? "Không tìm thấy model phù hợp"
                              : "No matching models"}
                        </p>
                        <p className="text-[11px] leading-relaxed">
                          {settings.provider === "lmstudio"
                            ? isVi
                              ? "Mở LM Studio Local Server (cổng 1234) rồi bấm Quét model, hoặc bấm Nhập ID."
                              : "Start LM Studio Local Server (port 1234) then click Refresh, or enter a Custom ID."
                            : isVi
                              ? "Nhập API key và bấm Quét model, hoặc bấm Nhập ID để gõ trực tiếp."
                              : "Enter your API key and click Refresh, or click Custom ID."}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 2. Thinking Mode Card */}
      <section
        data-setting-section="ai-thinking"
        className={cn(
          "rounded-2xl border border-border bg-card p-3.5 sm:p-4 flex items-center justify-between gap-3 transition-shadow",
          highlightedSection === "ai-thinking" && "ring-2 ring-primary/60",
        )}
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/50 text-primary">
            <BrainIcon className="size-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <Label htmlFor="settings-thinking-toggle" className="text-xs font-semibold block">
              {t.settings.thinking}
            </Label>
            <p className="text-[11px] text-muted-foreground leading-snug">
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
          "rounded-2xl border border-border bg-card p-3.5 sm:p-4 space-y-3 transition-shadow",
          highlightedSection === "ai-apikey" && "ring-2 ring-primary/60",
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <KeyIcon className="size-4 text-primary shrink-0" aria-hidden="true" />
            <Label htmlFor="settings-api-key-input" className="text-xs font-semibold">
              {provider?.label ?? settings.provider} API Key
              {settings.provider === "lmstudio" && (
                <span className="ml-1.5 text-[11px] font-normal text-muted-foreground">
                  ({isVi ? "Tùy chọn" : "Optional"})
                </span>
              )}
            </Label>
          </div>
          {apiKey && (
            <Badge variant="success" size="sm" dot className="font-mono">
              {showKey ? `${apiKey.slice(0, 10)}...` : isVi ? "Đã cấu hình" : "Configured"}
            </Badge>
          )}
        </div>

        <Input.Group size="md" className="bg-background/80 border-border rounded-xl">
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
              settings.provider === "lmstudio"
                ? "lm-studio (Optional for local server)"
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
              {showKey ? (
                <EyeOffIcon className="size-3.5" aria-hidden="true" />
              ) : (
                <EyeIcon className="size-3.5" aria-hidden="true" />
              )}
            </Button>
          </Input.Addon>
        </Input.Group>

        <p className="text-[11px] text-muted-foreground leading-snug">
          {settings.provider === "lmstudio"
            ? isVi
              ? "LM Studio chạy local tại http://localhost:1234/v1. Không bắt buộc nhập API Key."
              : "LM Studio runs locally at http://localhost:1234/v1. API Key is optional."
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
