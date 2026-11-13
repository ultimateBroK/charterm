"use client";

import { useState, useEffect } from "react";
import {
  CpuIcon,
  CheckCircle2Icon,
  AlertCircleIcon,
  RadioIcon,
  ShieldCheckIcon,
  KeyIcon,
  GlobeIcon,
  ZapIcon,
  TimerIcon,
} from "lucide-react";
import { useI18n, fill } from "@/lib/i18n";
import type { Mt5McpConfig } from "@/lib/mt5/mcp-client";
import { DEFAULT_MT5_MCP_CONFIG } from "@/lib/mt5/mcp-client";
import { useSyncMt5ConfigToData } from "@/lib/mt5/use-sync-config";
import { cn } from "@/lib/utils";
import { useMt5AutoRefresh, AUTO_REFRESH_OPTIONS } from "@/lib/mt5/use-mt5-auto-refresh";
import { getMigratedLocalStorageItem } from "@/lib/common/storage";
import { Button } from "@/components/panelui/button";
import { ConfigCard } from "@/components/ui/config-card";

const STORAGE_KEY = "charterm:mt5-mcp-config";
const LEGACY_STORAGE_KEY = "chat-lab:mt5-mcp-config";

type McpConfigPanelProps = {
  onConnected?: () => void;
};

export function McpConfigPanel({ onConnected }: McpConfigPanelProps) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const m = t.mt5Monitor;

  const [config, setConfig] = useState<Mt5McpConfig>(DEFAULT_MT5_MCP_CONFIG);
  const { autoRefreshSec, setAutoRefreshSec } = useMt5AutoRefresh();
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState<{
    type: "success" | "error";
    message: string;
    details?: string;
  } | null>(null);

  const [detectedEndpoints, setDetectedEndpoints] = useState<any[]>([]);

  useEffect(() => {
    try {
      const saved = getMigratedLocalStorageItem(STORAGE_KEY, LEGACY_STORAGE_KEY);
      if (saved) {
        setConfig({ ...DEFAULT_MT5_MCP_CONFIG, ...JSON.parse(saved) });
      }
    } catch (e) {}
  }, []);

  const updateRefreshSec = (sec: number) => {
    setAutoRefreshSec(sec);
  };

  // Persist MCP config to .data (boot seed) so the 24/7 monitor keeps it across restarts.
  useSyncMt5ConfigToData(config);

  const updateConfig = (key: keyof Mt5McpConfig, value: any) => {
    const updated = { ...config, [key]: value };
    setConfig(updated);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {}
    if (onConnected) {
      onConnected();
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setStatus(null);
    try {
      const url = new URL("/api/mt5/account", window.location.href);
      url.searchParams.set("mcpEndpoint", config.endpoint);

      // API key via header, never in the URL
      const headers: Record<string, string> = {};
      if (config.apiKey) {
        headers["x-mcp-api-key"] = config.apiKey;
      }

      const res = await fetch(url.toString(), { headers });
      const data = await res.json();

      if (data.detectedEndpoints && Array.isArray(data.detectedEndpoints)) {
        setDetectedEndpoints(data.detectedEndpoints);
      }

      if (data.activeEndpoint && data.activeEndpoint !== config.endpoint) {
        updateConfig("endpoint", data.activeEndpoint);
      }

      if (data.success && data.source === "mt5-mcp" && data.account) {
        setStatus({
          type: "success",
          message: fill(m.mcpSuccessMsg, { server: data.account.server }),
          details: fill(m.mcpSuccessDetails, {
            login: data.account.login,
            broker: data.account.broker,
            balance: data.account.balance.toLocaleString(),
          }),
        });
        if (onConnected) onConnected();
      } else {
        setStatus({
          type: "error",
          message: data.error || m.mcpErrorMsg,
          details: m.mcpErrorDetails,
        });
      }
    } catch (err: any) {
      setStatus({
        type: "error",
        message: err?.message || m.mcpConnectionError,
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <ConfigCard
      icon={CpuIcon}
      iconTone="primary"
      title={m.mcpTitle}
      badge={
        <span className="text-[11px] px-2 py-0.5 rounded-full bg-primary/15 text-primary font-bold uppercase border border-primary/20 glass-chip shrink-0">
          {m.mcpNativeBadge}
        </span>
      }
      description={m.mcpDesc}
      enabled={config.enabled}
      onEnabledChange={(val) => updateConfig("enabled", val)}
      toggleLabel={m.mcpEnableToggle}
      status={status}
    >
      {/* Auto-detected Candidate Ports Section */}
      <div className="mt-4 p-3.5 rounded-xl border border-primary/20 bg-primary/5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
            <RadioIcon className="size-3.5 text-primary animate-pulse" />
            {isVi ? "Tự phát hiện cổng MT5 MCP (Auto-Detected Ports):" : "Auto-Detected MT5 MCP Ports:"}
          </span>
          <span className="text-[11px] text-muted-foreground font-mono">
            Candidate range: 22345 - 22350
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {detectedEndpoints.length === 0 ? (
            <p className="text-[11px] text-muted-foreground italic">
              {isVi ? 'Nhấn "Kiểm tra / Auto-Detect" bên dưới để quét các port MT5 MCP đang chạy.' : 'Click "Test / Auto-Detect" below to scan running MT5 MCP ports.'}
            </p>
          ) : (
            detectedEndpoints.map((ep) => {
              const isSelected = config.endpoint === ep.endpoint;
              return (
                <Button
                  key={ep.endpoint}
                  variant="outline"
                  size="sm"
                  onClick={() => ep.online && updateConfig("endpoint", ep.endpoint)}
                  disabled={!ep.online}
                  className={cn(
                    "h-auto gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-medium",
                    ep.online
                      ? isSelected
                        ? "bg-primary/25 border-primary/60 text-primary font-bold shadow-xs hover:not-disabled:bg-primary/30 hover:not-disabled:text-primary"
                        : "bg-bull/10 border-bull/30 text-bull hover:not-disabled:bg-bull/20 hover:not-disabled:text-bull"
                      : "bg-muted/40 border-border/40 text-muted-foreground opacity-60"
                  )}
                >
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      ep.online ? "bg-bull" : "bg-muted-foreground/40"
                    )}
                  />
                  <span>Port {ep.port || ep.endpoint}</span>
                  {ep.online && isSelected && (
                    <span className="text-[11px] px-1 bg-primary/40 rounded text-primary font-sans">
                      Active
                    </span>
                  )}
                  {!ep.online && (
                    <span className="text-[11px] text-muted-foreground/60 font-sans">
                      Offline
                    </span>
                  )}
                </Button>
              );
            })
          )}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-foreground mb-1 flex items-center gap-1.5">
            <GlobeIcon className="size-3.5 text-muted-foreground" />
            {m.mcpEndpointLabel}
          </label>
          <input
            type="text"
            id="mt5McpEndpoint"
            name="mt5McpEndpoint"
            autoComplete="off"
            placeholder="http://127.0.0.1:22346/mcp"
            value={config.endpoint}
            onChange={(e) => updateConfig("endpoint", e.target.value)}
            className="w-full h-9 rounded-xl border border-border/60 bg-muted/40 px-3 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary focus:border-primary font-mono"
          />
          <p className="text-[11px] text-muted-foreground mt-1">
            {m.mcpEndpointHint}
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-foreground mb-1 flex items-center gap-1.5">
            <KeyIcon className="size-3.5 text-muted-foreground" />
            {m.mcpApiKeyLabel}
          </label>
          <input
            type="password"
            id="mt5McpApiKey"
            name="mt5McpApiKey"
            autoComplete="new-password"
            placeholder={m.mcpApiKeyPlaceholder}
            value={config.apiKey}
            onChange={(e) => updateConfig("apiKey", e.target.value)}
            className="w-full h-9 rounded-xl border border-border/60 bg-muted/40 px-3 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary focus:border-primary font-mono"
          />
          <p className="text-[11px] text-muted-foreground mt-1">
            {m.mcpApiKeyHint}
          </p>
        </div>
      </div>

      {/* Auto-Refresh Rate Selector */}
      <div className="mt-4 p-3.5 rounded-xl border border-border/50 bg-muted/20">
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
            <TimerIcon className="size-3.5 text-primary" />
            <span>{m.autoRefresh || (locale === "vi" ? "Tự động làm mới dữ liệu MT5:" : "MT5 Auto-Refresh Interval:")}</span>
          </label>
          <span className="font-mono text-primary dark:text-primary font-bold text-xs">
            {autoRefreshSec === 0 ? (locale === "vi" ? "Tắt (Thủ công)" : "Off (Manual)") : `${autoRefreshSec}s`}
          </span>
        </div>
        <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
          {[0.5, 1, 2, 3, 5, 10, 0].map((sec) => (
            <Button
              key={sec}
              variant={autoRefreshSec === sec ? "default" : "outline"}
              size="sm"
              onClick={() => updateRefreshSec(sec)}
              className={cn(
                "h-auto py-1.5 px-2 rounded-lg text-xs font-mono text-center",
                autoRefreshSec === sec
                  ? "border border-primary text-white font-bold shadow-xs"
                  : "bg-muted/40 border-border/40 text-muted-foreground hover:not-disabled:text-foreground hover:not-disabled:bg-muted"
              )}
            >
              {sec === 0 ? (locale === "vi" ? "Tắt" : "Off") : `${sec}s`}
            </Button>
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-border/40 bg-card/40">
        <div className="text-[11px] text-muted-foreground flex items-center gap-1.5 min-w-0">
          <ShieldCheckIcon className="size-4 text-bull shrink-0" />
          <span className="truncate">{m.mcpSafetyNotice}</span>
        </div>

        <Button
          variant="default"
          size="md"
          onClick={handleTestConnection}
          disabled={testing || !config.endpoint}
          className="h-9 px-4 rounded-xl text-white text-xs font-semibold gap-2 shadow-sm shrink-0"
        >
          <ZapIcon className="size-3.5" />
          {testing
            ? (isVi ? "Đang quét..." : "Scanning...")
            : (isVi ? "Kiểm tra / Auto-Detect" : "Test / Auto-Detect")}
        </Button>
      </div>
    </ConfigCard>
  );
}
