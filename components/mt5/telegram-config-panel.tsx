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
  ShieldAlertIcon,
  ListOrderedIcon,
  LayoutDashboardIcon,
  PlusIcon,
  Trash2Icon,
  ZapIcon,
  TargetIcon,
  CheckSquareIcon,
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
  const [positionsLoading, setPositionsLoading] = useState(false);
  const [directTradeLoading, setDirectTradeLoading] = useState(false);
  const [snapshotLoading, setSnapshotLoading] = useState(false);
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

        setConfig({
          ...DEFAULT_TELEGRAM_CONFIG,
          language: (locale as "vi" | "en") || "vi",
          ...parsed,
          chatIds: parsedChatIds,
          chatId: parsedChatIds[0] || "",
        });
      } else {
        setConfig((prev) => ({ ...prev, language: (locale as "vi" | "en") || "vi" }));
      }
    } catch (e) {
      // ignore JSON parse error
    }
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

  const handleUpdateChatId = (index: number, val: string) => {
    const updated = [...currentChatIds];
    updated[index] = val;
    const newPrimary = updated.find((c) => c.trim().length > 0) || updated[0] || "";
    const newConfig = {
      ...config,
      chatIds: updated,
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
    };
    setConfig(newConfig);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newConfig));
    } catch (e) {}
    if (onConfigChange) onConfigChange(newConfig);
  };

  const handleRemoveChatId = (index: number) => {
    let updated = currentChatIds.filter((_, i) => i !== index);
    if (updated.length === 0) updated = [""];
    const newPrimary = updated.find((c) => c.trim().length > 0) || updated[0] || "";
    const newConfig = {
      ...config,
      chatIds: updated,
      chatId: newPrimary,
    };
    setConfig(newConfig);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newConfig));
    } catch (e) {}
    if (onConfigChange) onConfigChange(newConfig);
  };

  const validChatIds = currentChatIds.map((c) => (c ? c.trim() : "")).filter((c) => c.length > 0);
  const hasValidChatId = validChatIds.length > 0;

  useEffect(() => {
    if (validChatIds.length > 0 && !initializedSelected) {
      setSelectedChannels(validChatIds);
      setInitializedSelected(true);
    }
  }, [validChatIds, initializedSelected]);

  const isAllSelected = validChatIds.length > 0 && validChatIds.every((id) => selectedChannels.includes(id));

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedChannels([]);
    } else {
      setSelectedChannels([...validChatIds]);
    }
  };

  const toggleChannel = (id: string) => {
    if (selectedChannels.includes(id)) {
      setSelectedChannels(selectedChannels.filter((c) => c !== id));
    } else {
      setSelectedChannels([...selectedChannels, id]);
    }
  };

  const handleTestTelegram = async (overrideChannel?: string) => {
    setTestLoading(true);
    setStatusMessage(null);
    try {
      const targetChatIds = overrideChannel ? [overrideChannel] : selectedChannels;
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

  const handleSendPositions = async (overrideChannel?: string) => {
    setPositionsLoading(true);
    setStatusMessage(null);
    try {
      const targetChatIds = overrideChannel ? [overrideChannel] : selectedChannels;
      const res = await fetch("/api/telegram/send-positions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config, targetChatIds }),
      });
      const data = await res.json();
      if (data.success) {
        setStatusMessage({
          type: "success",
          text: data.message || m.tgPositionsSuccess,
        });
      } else {
        setStatusMessage({
          type: "error",
          text: data.error || m.tgPositionsFail,
        });
      }
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: err?.message || m.tgPositionsFail,
      });
    } finally {
      setPositionsLoading(false);
    }
  };

  const handleSendDirectPositions = async (overrideChannel?: string) => {
    setDirectTradeLoading(true);
    setStatusMessage(null);
    try {
      const targetChatIds = overrideChannel ? [overrideChannel] : selectedChannels;
      const res = await fetch("/api/telegram/send-direct-positions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config, targetChatIds }),
      });
      const data = await res.json();
      if (data.success) {
        setStatusMessage({
          type: "success",
          text: data.message || m.tgDirectTradeSuccess,
        });
      } else {
        setStatusMessage({
          type: "error",
          text: data.error || m.tgDirectTradeFail,
        });
      }
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: err?.message || m.tgDirectTradeFail,
      });
    } finally {
      setDirectTradeLoading(false);
    }
  };

  const handleSendAccountSnapshot = async (overrideChannel?: string) => {
    setSnapshotLoading(true);
    setStatusMessage(null);
    try {
      const targetChatIds = overrideChannel ? [overrideChannel] : selectedChannels;
      const res = await fetch("/api/telegram/send-account-snapshot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config, targetChatIds }),
      });
      const data = await res.json();
      if (data.success) {
        setStatusMessage({
          type: "success",
          text: data.message || m.tgSnapshotSuccess,
        });
      } else {
        setStatusMessage({
          type: "error",
          text: data.error || m.tgSnapshotFail,
        });
      }
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: err?.message || m.tgSnapshotFail,
      });
    } finally {
      setSnapshotLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-border/50 bg-card/60 backdrop-blur-xl p-5 shadow-xs">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-border/40">
        <div className="flex items-center gap-2.5">
          <div className="rounded-xl bg-sky-500/10 p-2.5 text-sky-500">
            <BotIcon className="size-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
              {m.tgHeaderTitle}
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/20 font-bold uppercase">
                {m.readOnlyBadge}
              </span>
            </h3>
            <p className="text-xs text-muted-foreground">
              {m.tgHeaderDesc}
            </p>
          </div>
        </div>

        {/* Enable Toggle */}
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-muted-foreground">
            {m.tgEnableToggle}
          </span>
          <button
            type="button"
            onClick={() => updateConfig("enabled", !config.enabled)}
            className={cn(
              "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none",
              config.enabled ? "bg-sky-500" : "bg-muted"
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

      {/* Status Banner */}
      {statusMessage && (
        <div
          className={cn(
            "mt-4 p-3 rounded-xl border text-xs flex items-center gap-2 font-medium",
            statusMessage.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-500"
              : "bg-rose-500/10 border-rose-500/25 text-rose-500"
          )}
        >
          {statusMessage.type === "success" ? (
            <CheckCircle2Icon className="size-4 shrink-0" />
          ) : (
            <AlertCircleIcon className="size-4 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Credentials Inputs */}
      <div className="mt-4 grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-foreground mb-1">
            {m.tgBotTokenLabel}
          </label>
          <input
            type="password"
            id="telegramBotToken"
            name="telegramBotToken"
            autoComplete="new-password"
            placeholder="123456789:ABCdefGHIjklMNO..."
            value={config.botToken}
            onChange={(e) => updateConfig("botToken", e.target.value)}
            className="w-full h-9 rounded-xl border border-border/60 bg-muted/40 px-3 text-xs focus:border-sky-500 focus:outline-none font-mono"
          />
          <p className="text-[10px] text-muted-foreground mt-1">
            {m.tgBotTokenHint}
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-foreground mb-1">
            {m.tgChatIdsLabel || m.tgChatIdLabel}
          </label>
          <div className="space-y-2">
            {currentChatIds.map((chatIdVal, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="e.g. 987654321 / -1001234567 / @my_channel"
                  value={chatIdVal}
                  onChange={(e) => handleUpdateChatId(idx, e.target.value)}
                  className="flex-1 h-9 min-w-0 rounded-xl border border-border/60 bg-muted/40 px-3 text-xs focus:border-sky-500 focus:outline-none font-mono"
                />
                {chatIdVal && chatIdVal.trim().length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleSendDirectPositions(chatIdVal.trim())}
                    disabled={directTradeLoading || !config.botToken}
                    className="h-9 px-3 rounded-xl border border-emerald-500/35 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all shrink-0 cursor-pointer disabled:opacity-50"
                    title={isVi ? `Đẩy lệnh trực tiếp tới kênh ${chatIdVal}` : `Push direct trade alerts to ${chatIdVal}`}
                  >
                    <ZapIcon className="size-3.5" />
                    <span>{isVi ? "Đẩy lệnh" : "Push"}</span>
                  </button>
                )}
                {currentChatIds.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveChatId(idx)}
                    className="size-9 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                    title={m.tgRemoveChatId || "Remove"}
                  >
                    <Trash2Icon className="size-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="mt-2 flex items-center justify-between">
            <button
              type="button"
              onClick={handleAddChatId}
              className="h-8 px-3 rounded-xl border border-dashed border-sky-500/40 hover:border-sky-500 bg-sky-500/5 hover:bg-sky-500/10 text-sky-500 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <PlusIcon className="size-3.5" />
              <span>{m.tgAddChatId || (locale === "vi" ? "+ Thêm Chat ID / Channel ID" : "+ Add Chat ID / Channel ID")}</span>
            </button>
          </div>

          <p className="text-[10px] text-muted-foreground mt-1.5">
            {m.tgChatIdHint}
          </p>
        </div>
      </div>

      {/* Action Buttons & Target Channel Selection (Checkboxes with Select All) */}
      <div className="mt-4 pt-3 border-t border-border/30 space-y-3">
        {validChatIds.length > 0 && (
          <div className="p-3.5 rounded-xl border border-border/40 bg-muted/20 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/30 pb-2">
              <div className="flex items-center gap-2">
                <TargetIcon className="size-4 text-sky-500" />
                <span className="text-xs font-semibold text-foreground">
                  {isVi ? "Kênh nhận thông báo (Target Channels):" : "Target Channels:"}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-400 font-mono font-medium">
                  {selectedChannels.length}/{validChatIds.length} {isVi ? "đã chọn" : "selected"}
                </span>
              </div>

              <button
                type="button"
                onClick={toggleSelectAll}
                className="h-7 px-2.5 rounded-lg border border-sky-500/30 bg-sky-500/10 hover:bg-sky-500/20 text-sky-400 text-[11px] font-semibold flex items-center gap-1.5 transition-all cursor-pointer select-none"
              >
                <CheckSquareIcon className="size-3.5" />
                <span>{isAllSelected ? (isVi ? "Bỏ chọn tất cả" : "Deselect All") : (isVi ? "Chọn tất cả" : "Select All")}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              {validChatIds.map((cid, i) => {
                const isChecked = selectedChannels.includes(cid);
                return (
                  <label
                    key={cid + i}
                    className={cn(
                      "flex items-center gap-2.5 p-2 rounded-lg border text-xs font-mono transition-all cursor-pointer select-none",
                      isChecked
                        ? "bg-sky-500/10 border-sky-500/30 text-foreground font-semibold shadow-xs"
                        : "bg-muted/30 border-border/30 text-muted-foreground hover:bg-muted/50"
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleChannel(cid)}
                      className="size-4 rounded border-border/60 text-sky-500 focus:ring-sky-500/20 accent-sky-500 cursor-pointer"
                    />
                    <span className="truncate flex-1">
                      <span className="font-sans font-bold text-sky-400 mr-1.5">
                        {isVi ? `Kênh ${i + 1}:` : `Channel ${i + 1}:`}
                      </span>
                      {cid}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <button
            type="button"
            onClick={() => handleTestTelegram()}
            disabled={testLoading || !config.botToken || selectedChannels.length === 0}
            className="h-9 px-3.5 rounded-xl bg-sky-500 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-all hover:bg-sky-600 disabled:opacity-50 disabled:cursor-not-allowed shadow-xs cursor-pointer"
          >
            <SendIcon className="size-3.5" />
            <span className="truncate">{testLoading ? m.tgTestingBtn : m.tgTestBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => handleSendDirectPositions()}
            disabled={directTradeLoading || !config.botToken || selectedChannels.length === 0}
            className="h-9 px-3.5 rounded-xl border border-emerald-500/35 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 text-xs font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-50 shadow-xs cursor-pointer"
          >
            <ZapIcon className="size-3.5" />
            <span className="truncate">{directTradeLoading ? m.tgDirectTradeLoading : m.tgDirectTradeBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => handleSendPositions()}
            disabled={positionsLoading || !config.botToken || selectedChannels.length === 0}
            className="h-9 px-3.5 rounded-xl border border-border/60 bg-card/80 hover:bg-accent text-foreground text-xs font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
          >
            <ListOrderedIcon className="size-3.5 text-primary" />
            <span className="truncate">{positionsLoading ? m.tgPositionsLoading : m.tgPositionsBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => handleSendAccountSnapshot()}
            disabled={snapshotLoading || !config.botToken || selectedChannels.length === 0}
            className="h-9 px-3.5 rounded-xl border border-violet-500/35 bg-violet-500/15 hover:bg-violet-500/25 text-violet-400 text-xs font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
          >
            <LayoutDashboardIcon className="size-3.5" />
            <span className="truncate">{snapshotLoading ? m.tgSnapshotLoading : m.tgSnapshotBtn}</span>
          </button>
        </div>
      </div>

      {/* Detailed Toggles Matching User's Settings */}
      <div className="mt-6">
        <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-2">
          <Settings2Icon className="size-4 text-sky-500" />
          {m.tgSectionDisplay}
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 text-xs">
          {/* Option: Language */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-muted/30 border border-border/20">
            <span className="font-medium flex items-center gap-2">
              <GlobeIcon className="size-3.5 text-muted-foreground" />
              {m.tgLangLabel}
            </span>
            <Select
              value={config.language}
              onValueChange={(val) => updateConfig("language", val as "vi" | "en")}
            >
              <SelectTrigger className="h-7 border border-border/60 bg-muted/40 hover:bg-muted text-xs font-semibold text-foreground focus:ring-0 shadow-none px-2.5 rounded-lg">
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end" className="bg-card/95 border-border/60 backdrop-blur-2xl shadow-xl rounded-xl">
                <SelectItem value="vi">Tiếng Việt</SelectItem>
                <SelectItem value="en">English</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Option: Notify Trade Opening */}
          <ToggleItem
            label={m.tgNotifyOpening}
            checked={config.notifyTradeOpening}
            onChange={(v) => updateConfig("notifyTradeOpening", v)}
          />

          {/* Option: Notify Trade Closing */}
          <ToggleItem
            label={m.tgNotifyClosing}
            checked={config.notifyTradeClosing}
            onChange={(v) => updateConfig("notifyTradeClosing", v)}
          />

          {/* Option: Notify TP Modifications */}
          <ToggleItem
            label={m.tgNotifyTpMod}
            checked={config.notifyTpModifications}
            onChange={(v) => updateConfig("notifyTpModifications", v)}
          />

          {/* Option: Notify SL Modifications */}
          <ToggleItem
            label={m.tgNotifySlMod}
            checked={config.notifySlModifications}
            onChange={(v) => updateConfig("notifySlModifications", v)}
          />

          {/* Option: Show Take Profit */}
          <ToggleItem
            label={m.tgShowTakeProfit}
            checked={config.showTakeProfit}
            onChange={(v) => updateConfig("showTakeProfit", v)}
          />

          {/* Option: Show Stop Loss */}
          <ToggleItem
            label={m.tgShowStopLoss}
            checked={config.showStopLoss}
            onChange={(v) => updateConfig("showStopLoss", v)}
          />

          {/* Option: Show Volume */}
          <ToggleItem
            label={m.tgShowVolume}
            checked={config.showVolume}
            onChange={(v) => updateConfig("showVolume", v)}
          />

          {/* Option: Show Trade ID */}
          <ToggleItem
            label={m.tgShowTradeId}
            checked={config.showTradeId}
            onChange={(v) => updateConfig("showTradeId", v)}
          />

          {/* Option: Show Comment */}
          <ToggleItem
            label={m.tgShowComment}
            checked={config.showComment}
            onChange={(v) => updateConfig("showComment", v)}
          />

          {/* Option: Show Account Summary On Trade Closed */}
          <ToggleItem
            label={m.tgShowAccountSummaryOnClose}
            checked={config.showAccountSummaryOnClose !== false}
            onChange={(v) => updateConfig("showAccountSummaryOnClose", v)}
          />

          {/* Option: Show Total Account PnL */}
          <ToggleItem
            label={m.tgShowTotalAccountPnl}
            checked={config.showTotalAccountPnl !== false}
            onChange={(v) => updateConfig("showTotalAccountPnl", v)}
          />

          {/* Option: Show Emoji */}
          <ToggleItem
            label={m.tgShowEmoji}
            checked={config.showEmoji}
            onChange={(v) => updateConfig("showEmoji", v)}
          />
        </div>
      </div>
    </div>
  );
}

function ToggleItem({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between p-3 rounded-xl bg-muted/30 border border-border/20">
      <span className="font-medium text-foreground">{label}</span>
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none",
          checked ? "bg-sky-500" : "bg-muted"
        )}
      >
        <span
          className={cn(
            "pointer-events-none inline-block size-4 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out",
            checked ? "translate-x-4" : "translate-x-0"
          )}
        />
      </button>
    </div>
  );
}
