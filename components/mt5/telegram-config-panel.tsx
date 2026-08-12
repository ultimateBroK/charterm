"use client";

import { useState, useEffect } from "react";
import {
  SendIcon,
  CheckCircle2Icon,
  AlertCircleIcon,
  Settings2Icon,
  BotIcon,
  BellIcon,
  EyeIcon,
  GlobeIcon,
  PlusIcon,
  Trash2Icon,
  ZapIcon,
  CheckSquareIcon,
  ImageIcon,
  SendHorizonalIcon,
  FlaskConicalIcon,
} from "lucide-react";
import type { TelegramNotificationConfig } from "@/lib/mt5/types";
import { DEFAULT_TELEGRAM_CONFIG } from "@/lib/mt5/types";
import { useI18n } from "@/lib/i18n";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "chat-lab:telegram-config";

type TelegramConfigPanelProps = {
  onConfigChange?: (config: TelegramNotificationConfig) => void;
};

export function TelegramConfigPanel({ onConfigChange }: TelegramConfigPanelProps) {
  const { locale, t } = useI18n();
  const m = t.mt5Monitor;
  const isVi = locale === "vi";

  const [config, setConfig] = useState<TelegramNotificationConfig>({
    ...DEFAULT_TELEGRAM_CONFIG,
    language: (locale as "vi" | "en") || "vi",
  });
  const [testLoading, setTestLoading] = useState(false);
  const [chartLoading, setChartLoading] = useState(false);
  const [realPosLoading, setRealPosLoading] = useState(false);
  const [demoPosLoading, setDemoPosLoading] = useState(false);
  const [realDispatchLoading, setRealDispatchLoading] = useState(false);

  const [selectedChannels, setSelectedChannels] = useState<string[]>([]);
  const [initializedSelected, setInitializedSelected] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Load configuration from localStorage on mount and sync language when locale changes
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        const parsedChatIds = Array.isArray(parsed.chatIds) && parsed.chatIds.length > 0
          ? parsed.chatIds
          : parsed.chatId ? [parsed.chatId] : [""];

        const validIds = parsedChatIds.map((c: string) => c.trim()).filter((c: string) => c.length > 0);
        const activeIds = Array.isArray(parsed.activeChatIds)
          ? parsed.activeChatIds
          : validIds;

        setConfig({
          ...DEFAULT_TELEGRAM_CONFIG,
          language: (locale as "vi" | "en") || "vi",
          ...parsed,
          chatIds: parsedChatIds,
          activeChatIds: activeIds,
          chatId: parsedChatIds[0] || "",
        });
        setSelectedChannels(activeIds);
        setInitializedSelected(true);
      } else {
        setConfig((prev) => ({ ...prev, language: (locale as "vi" | "en") || "vi" }));
      }
    } catch (e) {}
  }, [locale]);

  const updateConfig = (key: keyof TelegramNotificationConfig, value: any) => {
    const updated = { ...config, [key]: value };
    setConfig(updated);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {}
    if (onConfigChange) {
      onConfigChange(updated);
    }
  };

  const currentChatIds = Array.isArray(config.chatIds) && config.chatIds.length > 0
    ? config.chatIds
    : [config.chatId || ""];

  const validChatIds = currentChatIds.map((c) => (c ? c.trim() : "")).filter((c) => c.length > 0);
  const hasValidChatId = validChatIds.length > 0;

  const handleUpdateChatId = (index: number, val: string) => {
    const oldVal = currentChatIds[index]?.trim();
    const updated = [...currentChatIds];
    updated[index] = val;
    const newPrimary = updated.find((c) => c.trim().length > 0) || updated[0] || "";

    let updatedActive = [...selectedChannels];
    if (oldVal && updatedActive.includes(oldVal)) {
      updatedActive = updatedActive.map((c) => (c === oldVal ? val.trim() : c)).filter((c) => c.length > 0);
    } else if (val.trim() && !updatedActive.includes(val.trim())) {
      updatedActive.push(val.trim());
    }

    setSelectedChannels(updatedActive);

    const newConfig = {
      ...config,
      chatIds: updated,
      activeChatIds: updatedActive,
      chatId: newPrimary,
    };
    setConfig(newConfig);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newConfig));
    } catch (e) {}
    if (onConfigChange) onConfigChange(newConfig);
  };

  const handleAddChatId = () => {
    const updated = [...currentChatIds, ""];
    const newConfig = {
      ...config,
      chatIds: updated,
      activeChatIds: selectedChannels,
    };
    setConfig(newConfig);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newConfig));
    } catch (e) {}
    if (onConfigChange) onConfigChange(newConfig);
  };

  const handleRemoveChatId = (index: number) => {
    const removedVal = currentChatIds[index]?.trim();
    let updated = currentChatIds.filter((_, i) => i !== index);
    if (updated.length === 0) updated = [""];

    const updatedActive = selectedChannels.filter((c) => c !== removedVal);
    setSelectedChannels(updatedActive);

    const newPrimary = updated.find((c) => c.trim().length > 0) || updated[0] || "";
    const newConfig = {
      ...config,
      chatIds: updated,
      activeChatIds: updatedActive,
      chatId: newPrimary,
    };
    setConfig(newConfig);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newConfig));
    } catch (e) {}
    if (onConfigChange) onConfigChange(newConfig);
  };

  useEffect(() => {
    if (validChatIds.length > 0 && !initializedSelected) {
      const activeIds = Array.isArray(config.activeChatIds)
        ? config.activeChatIds
        : validChatIds;
      setSelectedChannels(activeIds);
      setInitializedSelected(true);
    }
  }, [validChatIds, initializedSelected, config.activeChatIds]);

  const toggleChannel = (id: string) => {
    if (!id) return;
    let updatedActive: string[];
    if (selectedChannels.includes(id)) {
      updatedActive = selectedChannels.filter((c) => c !== id);
    } else {
      updatedActive = [...selectedChannels, id];
    }
    setSelectedChannels(updatedActive);
    updateConfig("activeChatIds", updatedActive);
  };

  /** Demo: render ONE position chart image (real klines + demo position). */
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
      if (data.success) {
        setStatusMessage({ type: "success", text: data.message || m.tgChartSuccess });
      } else {
        setStatusMessage({ type: "error", text: data.error || m.tgChartFail });
      }
    } catch (err: any) {
      setStatusMessage({ type: "error", text: err?.message || m.tgChartFail });
    } finally {
      setChartLoading(false);
    }
  };

  /** Push position-status charts for REAL MT5 MCP orders (or demo). */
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
      if (data.success) {
        setStatusMessage({ type: "success", text: data.message || m.tgChartSuccess });
      } else {
        setStatusMessage({ type: "error", text: data.error || m.tgChartFail });
      }
    } catch (err: any) {
      setStatusMessage({ type: "error", text: err?.message || m.tgChartFail });
    } finally {
      setLoading(false);
    }
  };

  /** Test Alert Dispatch (Mock / Test Mode Only) */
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
      if (data.success) {
        setStatusMessage({
          type: "success",
          text: data.message || m.tgTestSuccess,
        });
      } else {
        setStatusMessage({
          type: "error",
          text: data.error || m.tgTestFail,
        });
      }
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: err?.message || m.tgTestFail,
      });
    } finally {
      setTestLoading(false);
    }
  };

  /** Real Position & Account Dispatch (MT5 MCP Real Data) */
  const handleRunRealDispatch = async (
    mode: "real_charts" | "direct" | "positions" | "snapshot"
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
    } else if (mode === "snapshot") {
      endpoint = "/api/telegram/send-account-snapshot";
      fallbackSuccess = m.tgSnapshotSuccess;
      fallbackFail = m.tgSnapshotFail;
    }

    try {
      const targetChatIds = selectedChannels.length > 0 ? selectedChannels : validChatIds;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config, targetChatIds }),
      });
      const data = await res.json();
      if (data.success) {
        setStatusMessage({
          type: "success",
          text: data.message || fallbackSuccess,
        });
      } else {
        setStatusMessage({
          type: "error",
          text: data.error || fallbackFail,
        });
      }
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: err?.message || fallbackFail,
      });
    } finally {
      setRealDispatchLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-border/50 bg-card/60 backdrop-blur-xl p-5 shadow-xs">
      {/* Header & Enable Toggle */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-border/40">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="rounded-xl bg-blue-500/10 p-2.5 text-blue-500 shrink-0 mt-0.5">
            <BotIcon className="size-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-foreground flex flex-wrap items-center gap-2">
              <span>{m.tgHeaderTitle}</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-bold uppercase border border-emerald-500/20 shrink-0">
                100% Read-Only Safe
              </span>
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              {m.tgHeaderDesc}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
          <span className="text-xs font-semibold text-muted-foreground">
            {m.tgEnableToggle}
          </span>
          <button
            type="button"
            onClick={() => updateConfig("enabled", !config.enabled)}
            className={cn(
              "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none",
              config.enabled ? "bg-blue-600" : "bg-muted"
            )}
          >
            <span
              className={cn(
                "pointer-events-none inline-block size-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out",
                config.enabled ? "translate-x-5" : "translate-x-0"
              )}
            />
          </button>
        </div>
      </div>

      {/* Status Message */}
      {statusMessage && (
        <div
          className={cn(
            "mt-4 p-3 rounded-xl border text-xs flex items-start gap-2.5 font-medium",
            statusMessage.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-500"
              : "bg-rose-500/10 border-rose-500/25 text-rose-500"
          )}
        >
          {statusMessage.type === "success" ? (
            <CheckCircle2Icon className="size-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircleIcon className="size-4 shrink-0 mt-0.5" />
          )}
          <div>
            <p className="font-semibold">{statusMessage.text}</p>
          </div>
        </div>
      )}

      {/* Bot Credentials & Unified Channels List */}
      <div className="mt-4 space-y-4">
        <div>
          <label className="block text-xs font-semibold text-foreground mb-1 flex items-center gap-1.5">
            <BotIcon className="size-3.5 text-muted-foreground" />
            {m.tgBotTokenLabel}
          </label>
          <input
            type="password"
            id="tgBotToken"
            name="tgBotToken"
            autoComplete="new-password"
            placeholder="1234567890:ABCdefGHIjklMNOpqrsTUVwxyZ..."
            value={config.botToken}
            onChange={(e) => updateConfig("botToken", e.target.value)}
            className="w-full h-9 rounded-xl border border-border/60 bg-muted/40 px-3 text-xs focus:border-blue-500 focus:outline-none font-mono"
          />
          <p className="text-[10px] text-muted-foreground mt-1">
            {m.tgBotTokenHint}
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <SendIcon className="size-3.5 text-muted-foreground" />
              <span>{m.tgChatIdsLabel}</span>
            </label>
            <span className="text-[10px] text-muted-foreground font-mono">
              {selectedChannels.length}/{validChatIds.length} {isVi ? "kênh đang bật" : "active channels"}
            </span>
          </div>

          <div className="space-y-2">
            {currentChatIds.map((chatId, idx) => {
              const isSelected = selectedChannels.includes(chatId.trim());
              return (
                <div key={idx} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleChannel(chatId.trim())}
                    title={isSelected ? (isVi ? "Đang bật gửi kênh này" : "Enabled for alerts") : (isVi ? "Đang tắt gửi kênh này" : "Disabled for alerts")}
                    className={cn(
                      "size-9 rounded-xl border flex items-center justify-center shrink-0 transition-colors cursor-pointer",
                      isSelected
                        ? "bg-blue-600/15 border-blue-500/40 text-blue-400"
                        : "bg-muted/30 border-border/40 text-muted-foreground/40 hover:bg-muted/50"
                    )}
                  >
                    <CheckSquareIcon className="size-4" />
                  </button>

                  <input
                    type="text"
                    placeholder="-100xxxxxxxxx or @channel_name"
                    value={chatId}
                    onChange={(e) => handleUpdateChatId(idx, e.target.value)}
                    className="flex-1 h-9 rounded-xl border border-border/60 bg-muted/40 px-3 text-xs focus:border-blue-500 focus:outline-none font-mono"
                  />

                  {currentChatIds.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveChatId(idx)}
                      className="size-9 rounded-xl border border-border/40 bg-muted/30 hover:bg-rose-500/10 hover:border-rose-500/30 text-muted-foreground hover:text-rose-400 flex items-center justify-center shrink-0 transition-all cursor-pointer"
                    >
                      <Trash2Icon className="size-4" />
                    </button>
                  )}
                </div>
              );
            })}

            <button
              type="button"
              onClick={handleAddChatId}
              className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border/40 bg-muted/20 hover:bg-muted/40 text-xs font-semibold text-muted-foreground hover:text-foreground transition-all cursor-pointer"
            >
              <PlusIcon className="size-3.5" />
              <span>{m.tgAddChatId}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Test Mode & Demo Alerts Section */}
      <div className="mt-5 p-4 rounded-2xl border border-purple-500/20 bg-purple-500/5 backdrop-blur-md space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <FlaskConicalIcon className="size-4 text-purple-400" />
            <span className="text-xs font-bold text-foreground">{m.tgTestSectionTitle}</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-400 font-bold uppercase border border-purple-500/20">
              Test Mode
            </span>
          </div>
        </div>

        <p className="text-[11px] text-muted-foreground leading-relaxed">
          {m.tgTestSectionDesc}
        </p>

        {/* Direct Action Buttons Grid for Test / Demo */}
        <div className="pt-1 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => handleRunTestAlert("ping")}
            disabled={testLoading || !config.botToken || !hasValidChatId}
            className="h-9.5 px-3.5 rounded-xl border border-purple-500/30 bg-purple-500/10 hover:bg-purple-500/20 text-purple-200 text-xs font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer shadow-xs"
          >
            <ZapIcon className={cn("size-4 text-purple-400", testLoading && "animate-spin")} />
            <span>{testLoading ? (isVi ? "Đang ping..." : "Pinging...") : (isVi ? "Ping Bot Test" : "Basic Ping Test")}</span>
          </button>

          <button
            type="button"
            onClick={handleTestChart}
            disabled={chartLoading || !config.botToken || !hasValidChatId}
            className="h-9.5 px-3.5 rounded-xl border border-purple-500/30 bg-purple-500/10 hover:bg-purple-500/20 text-purple-200 text-xs font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-50 shadow-xs cursor-pointer"
          >
            <ImageIcon className={cn("size-4 text-purple-400", chartLoading && "animate-pulse")} />
            <span>{chartLoading ? m.tgTestChartLoading : (isVi ? "Test Ảnh Chart (Demo)" : "Single Chart Demo")}</span>
          </button>

          <button
            type="button"
            onClick={() => handleSendPositionCharts(true)}
            disabled={demoPosLoading || !config.botToken || !hasValidChatId}
            className="h-9.5 px-3.5 rounded-xl border border-purple-500/30 bg-purple-500/10 hover:bg-purple-500/20 text-purple-200 text-xs font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer shadow-xs"
          >
            <FlaskConicalIcon className={cn("size-4 text-purple-400", demoPosLoading && "animate-pulse")} />
            <span>{demoPosLoading ? (isVi ? "Đang vẽ demo..." : "Rendering...") : (isVi ? "Demo Vị Thế (Chart)" : "Demo Position (Chart)")}</span>
          </button>
        </div>
      </div>

      {/* Dedicated Manual Position Dispatch Section (Vùng Đẩy Vị Thế Thủ Công - MT5 MCP Real Data) */}
      <div className="mt-4 p-4 rounded-2xl border border-blue-500/30 bg-blue-500/5 backdrop-blur-md space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <SendHorizonalIcon className="size-4 text-blue-400" />
            <span className="text-xs font-bold text-foreground">{m.tgManualPushSectionTitle}</span>
            <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-blue-500/15 text-blue-400 font-bold uppercase border border-blue-500/20 flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
              {isVi ? "Dữ liệu thực tế MT5" : "Real MT5 Data"}
            </span>
          </div>
        </div>

        <p className="text-[11px] text-muted-foreground leading-relaxed">
          {m.tgManualPushSectionDesc}
        </p>

        {/* Direct Action Buttons Grid for Real MT5 Data (Symmetrical 3-column layout) */}
        <div className="pt-1 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() =>
              config.showPositionChart
                ? handleSendPositionCharts(false)
                : handleRunRealDispatch("direct")
            }
            disabled={realPosLoading || realDispatchLoading || !config.botToken || !hasValidChatId}
            className="h-9.5 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-50 shadow-md shadow-blue-500/20 cursor-pointer"
          >
            <SendHorizonalIcon className={cn("size-4 text-white", (realPosLoading || realDispatchLoading) && "animate-pulse")} />
            <span>
              {realPosLoading || realDispatchLoading
                ? (isVi ? "Đang gửi vị thế..." : "Sending position...")
                : (isVi
                    ? `Đẩy Vị Thế Hiện Tại ${config.showPositionChart ? "(Kèm Chart)" : "(Chỉ Text)"}`
                    : `Push Active Position ${config.showPositionChart ? "(With Chart)" : "(Text Only)"}`)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleRunRealDispatch("positions")}
            disabled={realDispatchLoading || !config.botToken || !hasValidChatId}
            className="h-9.5 px-3.5 rounded-xl border border-blue-500/30 bg-blue-500/10 hover:bg-blue-500/20 text-blue-200 text-xs font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer shadow-xs"
          >
            <SendIcon className="size-4 text-blue-400" />
            <span>{isVi ? "Tóm Tắt Vị Thế (Text)" : "Positions Summary"}</span>
          </button>

          <button
            type="button"
            onClick={() => handleRunRealDispatch("snapshot")}
            disabled={realDispatchLoading || !config.botToken || !hasValidChatId}
            className="h-9.5 px-3.5 rounded-xl border border-blue-500/30 bg-blue-500/10 hover:bg-blue-500/20 text-blue-200 text-xs font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer shadow-xs"
          >
            <SendHorizonalIcon className="size-4 text-blue-400" />
            <span>{isVi ? "Snapshot Tài Khoản" : "Account Snapshot"}</span>
          </button>
        </div>
      </div>

      {/* Message Settings & Display Options - Clean Grouped Container */}
      <div className="mt-6 space-y-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Settings2Icon className="size-3.5" />
          {isVi ? "Cấu hình tùy chọn & Hiển thị tin nhắn" : "Message Display Settings"}
        </h4>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Group 1: Notification Triggers */}
          <div className="rounded-xl border border-border/40 bg-card/30 backdrop-blur-md overflow-hidden">
            <div className="px-3.5 py-2.5 bg-muted/30 border-b border-border/40 flex items-center gap-2">
              <BellIcon className="size-3.5 text-blue-400" />
              <span className="text-xs font-semibold text-foreground">
                {m.tgSectionEvents}
              </span>
            </div>

            <div className="p-1 space-y-0.5">
              {/* Language Selector */}
              <div className="px-3 py-2 flex items-center justify-between border-b border-border/20">
                <span className="text-xs font-medium text-foreground flex items-center gap-1.5">
                  <GlobeIcon className="size-3.5 text-muted-foreground" />
                  {m.tgLangLabel}
                </span>
                <Select
                  value={config.language}
                  onValueChange={(val: "vi" | "en") => updateConfig("language", val)}
                >
                  <SelectTrigger className="h-8 px-2.5 text-xs font-semibold rounded-lg border border-border/60 bg-muted/40 w-[110px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent align="end" className="bg-card/95 border-border/60 rounded-xl">
                    <SelectItem value="vi">Tiếng Việt</SelectItem>
                    <SelectItem value="en">English</SelectItem>
                  </SelectContent>
                </Select>
              </div>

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
          <div className="rounded-xl border border-border/40 bg-card/30 backdrop-blur-md overflow-hidden">
            <div className="px-3.5 py-2.5 bg-muted/30 border-b border-border/40 flex items-center gap-2">
              <EyeIcon className="size-3.5 text-purple-400" />
              <span className="text-xs font-semibold text-foreground">
                {m.tgSectionDisplay}
              </span>
            </div>

            <div className="p-1 space-y-0.5">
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
      </div>
    </div>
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
    <div className="px-3 py-2 flex items-center justify-between hover:bg-muted/20 rounded-lg transition-colors border-b border-border/15 last:border-b-0">
      <span className="text-xs font-medium text-foreground">{label}</span>
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none",
          checked ? "bg-blue-600" : "bg-muted"
        )}
      >
        <span
          className={cn(
            "pointer-events-none inline-block size-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out",
            checked ? "translate-x-4" : "translate-x-0"
          )}
        />
      </button>
    </div>
  );
}
