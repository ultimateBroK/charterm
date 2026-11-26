"use client";

import { useState, useEffect } from "react";
import {
  SendIcon,
  Settings2Icon,
  BotIcon,
  BellIcon,
  EyeIcon,
  EyeOffIcon,
  GlobeIcon,
  PlusIcon,
  Trash2Icon,
  ZapIcon,
  CheckSquareIcon,
  ImageIcon,
  SendHorizonalIcon,
  FlaskConicalIcon,
  TrendingUpIcon,
  KeyRoundIcon,
} from "lucide-react";
import type { TelegramNotificationConfig } from "@/lib/mt5/types";
import { DEFAULT_TELEGRAM_CONFIG } from "@/lib/mt5/types";
import { useSyncMt5ConfigToData } from "@/lib/mt5/use-sync-config";
import {
  resolveHydratedTelegramConfig,
  type ServerMt5ConfigResponse,
} from "@/lib/mt5/config-hydration";
import { useI18n } from "@/lib/i18n";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Input } from "@/components/panelui/input";
import { Label } from "@/components/panelui/label";
import { Select } from "@/components/panelui/select";
import { Switch } from "@/components/panelui/switch";
import { Tabs } from "@/components/panelui/tabs";
import { cn } from "@/lib/utils";
import { getMigratedLocalStorageItem } from "@/lib/common/storage";
import { ConfigCard } from "@/components/ui/config-card";
import { IconMorph } from "@/components/ui/icon-morph";

const STORAGE_KEY = "charterm:telegram-config";
const LEGACY_STORAGE_KEY = "chat-lab:telegram-config";

type TelegramConfigPanelProps = {
  onConfigChange?: (config: TelegramNotificationConfig) => void;
  layout?: "stacked" | "wide";
  className?: string;
};

type TelegramStackedTab = "connect" | "display";

export function TelegramConfigPanel({
  onConfigChange,
  layout = "stacked",
  className,
}: TelegramConfigPanelProps) {
  const { locale, t } = useI18n();
  const m = t.mt5Monitor;
  const isVi = locale === "vi";
  const sysLang: "vi" | "en" = locale === "en" ? "en" : "vi";

  const [config, setConfig] = useState<TelegramNotificationConfig>({
    ...DEFAULT_TELEGRAM_CONFIG,
    language: sysLang,
  });
  const [stackedTab, setStackedTab] = useState<TelegramStackedTab>("connect");
  const [showBotToken, setShowBotToken] = useState(false);
  const [configSource, setConfigSource] = useState<"local" | "server" | "default">("default");
  const [hasUserEdited, setHasUserEdited] = useState(false);

  const [testLoading, setTestLoading] = useState(false);
  const [chartLoading, setChartLoading] = useState(false);
  const [realPosLoading, setRealPosLoading] = useState(false);
  const [demoPosLoading, setDemoPosLoading] = useState(false);
  const [realDispatchLoading, setRealDispatchLoading] = useState(false);

  const [selectedChannels, setSelectedChannels] = useState<string[]>([]);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Hydrate from localStorage immediately, then reconcile with persisted server config (/api/mt5/config).
  useEffect(() => {
    let localParsed: Partial<TelegramNotificationConfig> | null = null;
    try {
      const saved = getMigratedLocalStorageItem(STORAGE_KEY, LEGACY_STORAGE_KEY);
      if (saved) {
        localParsed = JSON.parse(saved);
        const immediate = resolveHydratedTelegramConfig(localParsed, null, sysLang);
        setConfig(immediate.config);
        setSelectedChannels(immediate.selectedChannels);
        setConfigSource(immediate.source);
        onConfigChange?.(immediate.config);
      }
    } catch {
      // ignore malformed localStorage
    }

    const controller = new AbortController();
    fetch("/api/mt5/config", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((serverData: ServerMt5ConfigResponse | null) => {
        if (!serverData || controller.signal.aborted) return;
        const hydrated = resolveHydratedTelegramConfig(
          localParsed,
          serverData.telegramConfig,
          sysLang,
        );
        setConfig(hydrated.config);
        setSelectedChannels(hydrated.selectedChannels);
        setConfigSource(hydrated.source);
        if (hydrated.source === "server") {
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(hydrated.config));
          } catch {
            // ignore storage errors
          }
        }
        onConfigChange?.(hydrated.config);
      })
      .catch(() => {
        // non-fatal — localStorage fallback already applied
      });

    return () => controller.abort();
  }, [sysLang]);

  // Persist Telegram config to data/mt5/mt5-server-config.json only after user edits.
  useSyncMt5ConfigToData(undefined, hasUserEdited ? config : undefined);

  const persistLocal = (next: TelegramNotificationConfig) => {
    setHasUserEdited(true);
    setConfig(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
    onConfigChange?.(next);
  };

  const updateConfig = (key: keyof TelegramNotificationConfig, value: any) => {
    persistLocal({ ...config, [key]: value });
  };

  const currentChatIds = Array.isArray(config.chatIds) && config.chatIds.length > 0
    ? config.chatIds
    : [config.chatId || ""];

  const validChatIds = currentChatIds
    .map((c) => (c ? c.trim() : ""))
    .filter((c) => c.length > 0);
  const hasValidChatId = validChatIds.length > 0;
  const isConfigured = Boolean(config.botToken?.trim()) && hasValidChatId;

  const handleUpdateChatId = (index: number, val: string) => {
    const oldVal = currentChatIds[index]?.trim();
    const updated = [...currentChatIds];
    updated[index] = val;
    const newPrimary = updated.find((c) => c.trim().length > 0) || updated[0] || "";

    let updatedActive = [...selectedChannels];
    if (oldVal && updatedActive.includes(oldVal)) {
      updatedActive = updatedActive
        .map((c) => (c === oldVal ? val.trim() : c))
        .filter((c) => c.length > 0);
    } else if (val.trim() && !updatedActive.includes(val.trim())) {
      updatedActive.push(val.trim());
    }

    setSelectedChannels(updatedActive);
    persistLocal({
      ...config,
      chatIds: updated,
      activeChatIds: updatedActive,
      chatId: newPrimary,
    });
  };

  const handleAddChatId = () => {
    persistLocal({
      ...config,
      chatIds: [...currentChatIds, ""],
      activeChatIds: selectedChannels,
    });
  };

  const handleRemoveChatId = (index: number) => {
    const removedVal = currentChatIds[index]?.trim();
    let updated = currentChatIds.filter((_, i) => i !== index);
    if (updated.length === 0) updated = [""];

    const updatedActive = selectedChannels.filter((c) => c !== removedVal);
    setSelectedChannels(updatedActive);

    const newPrimary = updated.find((c) => c.trim().length > 0) || updated[0] || "";
    persistLocal({
      ...config,
      chatIds: updated,
      activeChatIds: updatedActive,
      chatId: newPrimary,
    });
  };

  const toggleChannel = (id: string) => {
    if (!id) return;
    const updatedActive = selectedChannels.includes(id)
      ? selectedChannels.filter((c) => c !== id)
      : [...selectedChannels, id];
    setSelectedChannels(updatedActive);
    updateConfig("activeChatIds", updatedActive);
  };

  const handleTestChart = async () => {
    setChartLoading(true);
    setStatusMessage(null);
    try {
      const targetChatIds = selectedChannels.length > 0 ? selectedChannels : validChatIds;
      const res = await fetch("/api/telegram/test-chart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config, targetChatIds }),
      });
      const data = await res.json();
      setStatusMessage(
        data.success
          ? { type: "success", text: data.message || m.tgChartSuccess }
          : { type: "error", text: data.error || m.tgChartFail },
      );
    } catch (err: any) {
      setStatusMessage({ type: "error", text: err?.message || m.tgChartFail });
    } finally {
      setChartLoading(false);
    }
  };

  const handleSendPositionCharts = async (demo: boolean) => {
    const setLoading = demo ? setDemoPosLoading : setRealPosLoading;
    setLoading(true);
    setStatusMessage(null);
    try {
      const targetChatIds = selectedChannels.length > 0 ? selectedChannels : validChatIds;
      const res = await fetch("/api/telegram/send-position-charts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config, targetChatIds, demo }),
      });
      const data = await res.json();
      setStatusMessage(
        data.success
          ? { type: "success", text: data.message || m.tgChartSuccess }
          : { type: "error", text: data.error || m.tgChartFail },
      );
    } catch (err: any) {
      setStatusMessage({ type: "error", text: err?.message || m.tgChartFail });
    } finally {
      setLoading(false);
    }
  };

  const handleRunTestAlert = async (mode: "ping" | "chart" | "demo_positions") => {
    if (mode === "chart") return handleTestChart();
    if (mode === "demo_positions") return handleSendPositionCharts(true);

    setTestLoading(true);
    setStatusMessage(null);
    try {
      const targetChatIds = selectedChannels.length > 0 ? selectedChannels : validChatIds;
      const res = await fetch("/api/telegram/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config, targetChatIds }),
      });
      const data = await res.json();
      setStatusMessage(
        data.success
          ? { type: "success", text: data.message || m.tgTestSuccess }
          : { type: "error", text: data.error || m.tgTestFail },
      );
    } catch (err: any) {
      setStatusMessage({ type: "error", text: err?.message || m.tgTestFail });
    } finally {
      setTestLoading(false);
    }
  };

  const handleRunRealDispatch = async (
    mode: "real_charts" | "direct" | "positions" | "snapshot" | "growth",
  ) => {
    if (mode === "real_charts") return handleSendPositionCharts(false);

    setRealDispatchLoading(true);
    setStatusMessage(null);

    let endpoint = "/api/telegram/send-direct-positions";
    let fallbackSuccess = m.tgDirectTradeSuccess;
    let fallbackFail = m.tgDirectTradeFail;

    if (mode === "positions") {
      endpoint = "/api/telegram/send-positions";
      fallbackSuccess = m.tgPositionsSuccess;
      fallbackFail = m.tgPositionsFail;
    } else if (mode === "snapshot" || mode === "growth") {
      endpoint = "/api/telegram/send-account-growth";
      fallbackSuccess = m.tgSnapshotGrowthSuccess || m.tgGrowthSuccess;
      fallbackFail = m.tgSnapshotGrowthFail || m.tgGrowthFail;
    }

    try {
      const targetChatIds = selectedChannels.length > 0 ? selectedChannels : validChatIds;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config, targetChatIds }),
      });
      const data = await res.json();
      setStatusMessage(
        data.success
          ? { type: "success", text: data.message || fallbackSuccess }
          : { type: "error", text: data.error || fallbackFail },
      );
    } catch (err: any) {
      setStatusMessage({ type: "error", text: err?.message || fallbackFail });
    } finally {
      setRealDispatchLoading(false);
    }
  };

  /* ── Section 1: Credentials & Quick Dispatch ── */
  const credentialsAndDispatchSection = (
    <div className="space-y-3.5 min-w-0">
      {/* Bot Token & Chat IDs */}
      <div className="space-y-3">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="tgBotToken" className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <BotIcon className="size-3.5 text-muted-foreground" />
              <span>{m.tgBotTokenLabel}</span>
            </Label>
            {config.botToken && (
              <span className="text-[11px] font-mono text-bull whitespace-nowrap shrink-0">
                {isVi ? "✓ Đã nạp" : "✓ Loaded"}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <Input
              type={showBotToken ? "text" : "password"}
              id="tgBotToken"
              name="tgBotToken"
              size="sm"
              autoComplete="new-password"
              placeholder="1234567890:ABCdefGHIjklMNOpqrsTUVwxyZ..."
              value={config.botToken}
              onChange={(e) => updateConfig("botToken", e.target.value)}
              className="font-mono text-xs flex-1"
            />
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              onClick={() => setShowBotToken((v) => !v)}
              aria-label={showBotToken ? (isVi ? "Ẩn Bot Token" : "Hide Bot Token") : (isVi ? "Hiện Bot Token" : "Show Bot Token")}
            >
              <IconMorph
                active={showBotToken}
                iconOn={<EyeOffIcon className="size-3.5" aria-hidden="true" />}
                iconOff={<EyeIcon className="size-3.5" aria-hidden="true" />}
              />
            </Button>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <SendIcon className="size-3.5 text-muted-foreground" />
              <span>{m.tgChatIdsLabel}</span>
            </Label>
            <span className="text-[11px] text-muted-foreground font-mono whitespace-nowrap shrink-0">
              {selectedChannels.length}/{validChatIds.length} {isVi ? "kênh bật" : "active"}
            </span>
          </div>

          <div className="space-y-1.5">
            {currentChatIds.map((chatId, idx) => {
              const isSelected = selectedChannels.includes(chatId.trim());
              return (
                <div key={idx} className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    onClick={() => toggleChannel(chatId.trim())}
                    title={
                      isSelected
                        ? isVi
                          ? "Đang bật gửi kênh này"
                          : "Enabled for alerts"
                        : isVi
                          ? "Đang tắt gửi kênh này"
                          : "Disabled for alerts"
                    }
                    className={cn(
                      "shrink-0",
                      isSelected
                        ? "bg-info/15 border-info/40 text-info hover:not-disabled:bg-info/25 hover:not-disabled:text-info"
                        : "text-muted-foreground",
                    )}
                  >
                    <CheckSquareIcon className="size-3.5" />
                  </Button>

                  <Input
                    type="text"
                    size="sm"
                    placeholder="-100xxxxxxxxx or @channel_name"
                    value={chatId}
                    onChange={(e) => handleUpdateChatId(idx, e.target.value)}
                    className="flex-1 font-mono text-xs"
                  />

                  {currentChatIds.length > 1 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      onClick={() => handleRemoveChatId(idx)}
                      className="hover:not-disabled:bg-bear/10 hover:not-disabled:border-bear/30 text-muted-foreground hover:not-disabled:text-bear shrink-0"
                    >
                      <Trash2Icon className="size-3.5" />
                    </Button>
                  )}
                </div>
              );
            })}

            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={handleAddChatId}
              className="text-xs font-semibold text-muted-foreground"
            >
              <PlusIcon className="size-3.5" />
              <span>{m.tgAddChatId}</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Live MT5 Dispatch (Compact) */}
      <div className="p-3 rounded-xl border border-info/30 bg-info/5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <SendHorizonalIcon className="size-3.5 text-info shrink-0" />
            <span className="text-xs font-bold text-foreground leading-snug">
              {m.tgManualPushSectionTitle}
            </span>
          </div>
          <Badge variant="info" size="sm" dot="pulse" className="font-mono text-[10px] shrink-0">
            MT5 Live
          </Badge>
        </div>

        <Button
          variant="default"
          size="sm"
          fullWidth
          onClick={() =>
            config.showPositionChart
              ? handleSendPositionCharts(false)
              : handleRunRealDispatch("direct")
          }
          disabled={realPosLoading || realDispatchLoading || !config.botToken || !hasValidChatId}
          className="text-xs font-semibold gap-2"
        >
          <SendHorizonalIcon className={cn("size-3.5 shrink-0", (realPosLoading || realDispatchLoading) && "animate-pulse")} />
          <span className="truncate">
            {realPosLoading || realDispatchLoading
              ? isVi
                ? "Đang gửi..."
                : "Sending..."
              : isVi
                ? `Đẩy Vị Thế ${config.showPositionChart ? "(Chart)" : "(Text)"}`
                : `Push Position ${config.showPositionChart ? "(Chart)" : "(Text)"}`}
          </span>
        </Button>

        <div className="grid grid-cols-2 gap-1.5">
          <Button
            variant="outline"
            size="xs"
            onClick={() => handleRunRealDispatch("positions")}
            disabled={realDispatchLoading || !config.botToken || !hasValidChatId}
            className="text-[11px] font-semibold gap-1.5"
          >
            <SendIcon className="size-3 text-info shrink-0" />
            <span className="truncate">{isVi ? "Tóm Tắt Lệnh" : "Summary"}</span>
          </Button>

          <Button
            variant="outline"
            size="xs"
            onClick={() => handleRunRealDispatch("growth")}
            disabled={realDispatchLoading || !config.botToken || !hasValidChatId}
            className="text-[11px] font-semibold gap-1.5"
          >
            <TrendingUpIcon className="size-3 text-bull shrink-0" />
            <span className="truncate">{isVi ? "Tăng Trưởng" : "Growth"}</span>
          </Button>
        </div>
      </div>

      {/* Test & Demo Alerts (Compact) */}
      <div className="p-3 rounded-xl border border-border bg-muted/30 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <FlaskConicalIcon className="size-3.5 text-primary shrink-0" />
            <span className="text-xs font-bold text-foreground leading-snug">
              {m.tgTestSectionTitle}
            </span>
          </div>
          <Badge variant="secondary" size="sm" className="font-mono text-[10px] shrink-0">
            Test
          </Badge>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          <Button
            variant="outline"
            size="xs"
            onClick={() => handleRunTestAlert("ping")}
            disabled={testLoading || !config.botToken || !hasValidChatId}
            className="text-[11px] font-semibold gap-1 px-2"
          >
            <ZapIcon className={cn("size-3 text-primary shrink-0", testLoading && "animate-spin")} />
            <span className="truncate">{testLoading ? "..." : "Ping"}</span>
          </Button>

          <Button
            variant="outline"
            size="xs"
            onClick={handleTestChart}
            disabled={chartLoading || !config.botToken || !hasValidChatId}
            className="text-[11px] font-semibold gap-1 px-2"
          >
            <ImageIcon className={cn("size-3 text-primary shrink-0", chartLoading && "animate-pulse")} />
            <span className="truncate">{chartLoading ? "..." : "Chart"}</span>
          </Button>

          <Button
            variant="outline"
            size="xs"
            onClick={() => handleSendPositionCharts(true)}
            disabled={demoPosLoading || !config.botToken || !hasValidChatId}
            className="text-[11px] font-semibold gap-1 px-2"
          >
            <FlaskConicalIcon className={cn("size-3 text-primary shrink-0", demoPosLoading && "animate-pulse")} />
            <span className="truncate">{demoPosLoading ? "..." : "Demo"}</span>
          </Button>
        </div>
      </div>
    </div>
  );

  /* ── Section 2: Events & Display Settings ── */
  const displaySettingsSection = (
    <div className="@container space-y-3 min-w-0">
      {/* Group 1: Notification Triggers */}
      <div className="rounded-xl border border-border bg-muted/25 overflow-hidden">
        <div className="px-3 py-2 bg-muted/45 border-b border-border flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
            <BellIcon className="size-3.5 text-info shrink-0" />
            <span>{m.tgSectionEvents}</span>
          </span>
          <Select
            value={config.language}
            onValueChange={(val) => {
              if (val === "vi" || val === "en") updateConfig("language", val);
            }}
            items={[
              { value: "vi", label: "Tiếng Việt" },
              { value: "en", label: "English" },
            ]}
          >
            <Select.Trigger size="sm" className="h-6 w-[104px] text-[11px] px-2">
              <GlobeIcon className="size-3 text-muted-foreground mr-1 shrink-0" />
              <Select.Value />
            </Select.Trigger>
            <Select.Content align="end">
              <Select.Item value="vi">Tiếng Việt</Select.Item>
              <Select.Item value="en">English</Select.Item>
            </Select.Content>
          </Select>
        </div>

        <div className="grid grid-cols-1 @md:grid-cols-2 gap-x-2 p-1.5">
          <ToggleRow
            label={m.tgNotifyOpening}
            checked={config.notifyTradeOpening}
            onChange={(val) => updateConfig("notifyTradeOpening", val)}
          />
          <ToggleRow
            label={m.tgNotifyClosing}
            checked={config.notifyTradeClosing}
            onChange={(val) => updateConfig("notifyTradeClosing", val)}
          />
          <ToggleRow
            label={m.tgNotifyTpMod}
            checked={config.notifyTpModifications}
            onChange={(val) => updateConfig("notifyTpModifications", val)}
          />
          <ToggleRow
            label={m.tgNotifySlMod}
            checked={config.notifySlModifications}
            onChange={(val) => updateConfig("notifySlModifications", val)}
          />
        </div>
      </div>

      {/* Group 2: Message Content Elements */}
      <div className="rounded-xl border border-border bg-muted/25 overflow-hidden">
        <div className="px-3 py-2 bg-muted/45 border-b border-border flex items-center gap-1.5">
          <EyeIcon className="size-3.5 text-primary" />
          <span className="text-xs font-semibold text-foreground">
            {m.tgSectionDisplay}
          </span>
        </div>

        <div className="grid grid-cols-1 @md:grid-cols-2 gap-x-2 p-1.5">
          <ToggleRow
            label={m.tgShowStopLoss}
            checked={config.showStopLoss}
            onChange={(val) => updateConfig("showStopLoss", val)}
          />
          <ToggleRow
            label={m.tgShowTakeProfit}
            checked={config.showTakeProfit}
            onChange={(val) => updateConfig("showTakeProfit", val)}
          />
          <ToggleRow
            label={m.tgShowVolume}
            checked={config.showVolume}
            onChange={(val) => updateConfig("showVolume", val)}
          />
          <ToggleRow
            label={m.tgShowTradeId}
            checked={config.showTradeId}
            onChange={(val) => updateConfig("showTradeId", val)}
          />
          <ToggleRow
            label={m.tgShowComment}
            checked={config.showComment}
            onChange={(val) => updateConfig("showComment", val)}
          />
          <ToggleRow
            label={m.tgShowAccountSummaryOnClose}
            checked={config.showAccountSummaryOnClose}
            onChange={(val) => updateConfig("showAccountSummaryOnClose", val)}
          />
          <ToggleRow
            label={m.tgShowTotalAccountPnl}
            checked={config.showTotalAccountPnl}
            onChange={(val) => updateConfig("showTotalAccountPnl", val)}
          />
          <ToggleRow
            label={m.tgShowEmoji}
            checked={config.showEmoji}
            onChange={(val) => updateConfig("showEmoji", val)}
          />
          <ToggleRow
            label={m.tgShowPositionChart}
            checked={config.showPositionChart !== false}
            onChange={(val) => updateConfig("showPositionChart", val)}
          />
        </div>
      </div>
    </div>
  );

  return (
    <ConfigCard
      icon={BotIcon}
      iconTone="info"
      title={m.tgHeaderTitle}
      badge={
        <div className="flex items-center gap-1.5 flex-wrap">
          {isConfigured ? (
            <Badge variant="success" size="sm" dot className="font-mono text-[10px]">
              {configSource === "server"
                ? isVi
                  ? `Đã đồng bộ · ${selectedChannels.length} kênh`
                  : `Synced · ${selectedChannels.length} ch`
                : isVi
                  ? `Đã cấu hình · ${selectedChannels.length} kênh`
                  : `Configured · ${selectedChannels.length} ch`}
            </Badge>
          ) : (
            <Badge variant="warning" size="sm" className="font-mono text-[10px]">
              {isVi ? "Chưa cấu hình" : "Not Configured"}
            </Badge>
          )}
          <Badge variant="secondary" size="sm" className="uppercase font-mono text-[10px]">
            Read-Only Safe
          </Badge>
        </div>
      }
      description={m.tgHeaderDesc}
      enabled={config.enabled}
      onEnabledChange={(val) => updateConfig("enabled", val)}
      toggleLabel={isVi ? "Bật Telegram" : "Enable"}
      status={statusMessage}
      className={className}
    >
      {layout === "wide" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Sub-col A: Credentials + Quick Dispatch (5 cols) */}
          <div className="lg:col-span-5 min-w-0">
            {credentialsAndDispatchSection}
          </div>

          {/* Sub-col B: Events & Display directly visible (7 cols, hairline divider on lg+) */}
          <div className="lg:col-span-7 min-w-0 lg:border-l lg:border-border lg:pl-4">
            {displaySettingsSection}
          </div>
        </div>
      ) : (
        <Tabs
          variant="segmented"
          value={stackedTab}
          onValueChange={(val) => setStackedTab(val as TelegramStackedTab)}
          className="w-full gap-3.5"
        >
          <Tabs.List className="w-full grid grid-cols-2">
            <Tabs.Trigger value="connect" className="gap-1.5 text-xs font-semibold">
              <KeyRoundIcon className="size-3.5 shrink-0" />
              <span className="truncate">{isVi ? "Kết nối & Gửi" : "Connect & Push"}</span>
            </Tabs.Trigger>
            <Tabs.Trigger value="display" className="gap-1.5 text-xs font-semibold">
              <Settings2Icon className="size-3.5 shrink-0" />
              <span className="truncate">{isVi ? "Sự kiện & Hiển thị" : "Events & Display"}</span>
            </Tabs.Trigger>
          </Tabs.List>

          <Tabs.Content value="connect" className="focus-visible:outline-none">
            {credentialsAndDispatchSection}
          </Tabs.Content>
          <Tabs.Content value="display" className="focus-visible:outline-none">
            {displaySettingsSection}
          </Tabs.Content>
        </Tabs>
      )}
    </ConfigCard>
  );
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <div className="px-2.5 py-1.5 flex items-center justify-between gap-3 hover:bg-muted/40 rounded-lg transition-colors">
      <span className="text-[11px] font-medium text-foreground leading-snug">{label}</span>
      <Switch
        size="xs"
        checked={checked}
        onCheckedChange={onChange}
        aria-label={label}
        color="info"
      />
    </div>
  );
}
