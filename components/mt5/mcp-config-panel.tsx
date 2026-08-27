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

const STORAGE_KEY = "chat-lab:mt5-mcp-config";
const REFRESH_STORAGE_KEY = "chat-lab:mt5-auto-refresh";

type McpConfigPanelProps = {
  onConnected?: () => void;
};

export function McpConfigPanel({ onConnected }: McpConfigPanelProps) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const m = t.mt5Monitor;

  const [config, setConfig] = useState<Mt5McpConfig>(DEFAULT_MT5_MCP_CONFIG);
  const [autoRefreshSec, setAutoRefreshSec] = useState<number>(1);
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState<{
    type: "success" | "error";
    message: string;
    details?: string;
  } | null>(null);

  const [detectedEndpoints, setDetectedEndpoints] = useState<any[]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        setConfig({ ...DEFAULT_MT5_MCP_CONFIG, ...JSON.parse(saved) });
      }
      const savedRefresh = localStorage.getItem(REFRESH_STORAGE_KEY);
      if (savedRefresh !== null) {
        const parsed = parseFloat(savedRefresh);
        if (!isNaN(parsed) && parsed >= 0) {
          setAutoRefreshSec(parsed);
        }
      }
    } catch (e) {}
  }, []);

  const updateRefreshSec = (sec: number) => {
    setAutoRefreshSec(sec);
    try {
      localStorage.setItem(REFRESH_STORAGE_KEY, String(sec));
    } catch (e) {}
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
    <div className="glass-surface rounded-2xl p-5 shadow-xs transition-all duration-300">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-4 border-b glass-hairline">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="glass-chip rounded-xl p-2.5 text-purple-400 shrink-0 mt-0.5">
            <CpuIcon className="size-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-foreground flex flex-wrap items-center gap-2">
              <span>{m.mcpTitle}</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-400 font-bold uppercase border border-purple-500/20 glass-chip shrink-0">
                {m.mcpNativeBadge}
              </span>
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              {m.mcpDesc}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
          <span className="text-xs font-semibold text-muted-foreground">
            {m.mcpEnableToggle}
          </span>
          <button
            type="button"
            onClick={() => updateConfig("enabled", !config.enabled)}
            className={cn(
              "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none",
              config.enabled ? "bg-purple-500" : "bg-muted"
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

      {status && (
        <div
          className={cn(
            "mt-4 p-3 rounded-xl border text-xs flex items-start gap-2.5 font-medium glass-surface",
            status.type === "success"
              ? "border-emerald-500/30 text-emerald-400 bg-emerald-500/10"
              : "border-rose-500/30 text-rose-400 bg-rose-500/10"
          )}
        >
          {status.type === "success" ? (
            <CheckCircle2Icon className="size-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircleIcon className="size-4 shrink-0 mt-0.5" />
          )}
          <div>
            <p className="font-semibold">{status.message}</p>
            {status.details && (
              <p className="text-[11px] opacity-90 mt-0.5">{status.details}</p>
            )}
          </div>
        </div>
      )}

      {/* Auto-detected Candidate Ports Section */}
      <div className="mt-4 p-3.5 rounded-xl border border-purple-500/20 bg-purple-500/5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
            <RadioIcon className="size-3.5 text-purple-400 animate-pulse" />
            {isVi ? "Tự phát hiện cổng MT5 MCP (Auto-Detected Ports):" : "Auto-Detected MT5 MCP Ports:"}
          </span>
          <span className="text-[10px] text-muted-foreground font-mono">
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
                <button
                  key={ep.endpoint}
                  type="button"
                  onClick={() => ep.online && updateConfig("endpoint", ep.endpoint)}
                  disabled={!ep.online}
                  className={cn(
                    "flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-medium border transition-all",
                    ep.online
                      ? isSelected
                        ? "bg-purple-500/25 border-purple-500/60 text-purple-300 font-bold shadow-xs"
                        : "bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20 cursor-pointer"
                      : "bg-muted/40 border-border/40 text-muted-foreground/50 opacity-60 cursor-not-allowed"
                  )}
                >
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      ep.online ? "bg-emerald-500" : "bg-muted-foreground/40"
                    )}
                  />
                  <span>Port {ep.port || ep.endpoint}</span>
                  {ep.online && isSelected && (
                    <span className="text-[9px] px-1 bg-purple-500/40 rounded text-purple-200 font-sans">
                      Active
                    </span>
                  )}
                  {!ep.online && (
                    <span className="text-[9px] text-muted-foreground/60 font-sans">
                      Offline
                    </span>
                  )}
                </button>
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
            className="w-full h-9 rounded-xl border border-border/60 bg-muted/40 px-3 text-xs focus:border-purple-500 focus:outline-none font-mono"
          />
          <p className="text-[10px] text-muted-foreground mt-1">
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
            className="w-full h-9 rounded-xl border border-border/60 bg-muted/40 px-3 text-xs focus:border-purple-500 focus:outline-none font-mono"
          />
          <p className="text-[10px] text-muted-foreground mt-1">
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
          <span className="font-mono text-purple-600 dark:text-purple-400 font-bold text-xs">
            {autoRefreshSec === 0 ? (locale === "vi" ? "Tắt (Thủ công)" : "Off (Manual)") : `${autoRefreshSec}s`}
          </span>
        </div>
        <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
          {[0.5, 1, 2, 3, 5, 10, 0].map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => updateRefreshSec(sec)}
              className={cn(
                "py-1.5 px-2 rounded-lg text-xs font-mono transition-all cursor-pointer border text-center",
                autoRefreshSec === sec
                  ? "bg-purple-600 border-purple-500 text-white font-bold shadow-xs"
                  : "bg-muted/40 border-border/40 text-muted-foreground hover:text-foreground hover:bg-muted"
              )}
            >
              {sec === 0 ? (locale === "vi" ? "Tắt" : "Off") : `${sec}s`}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-border/40 bg-card/40">
        <div className="text-[11px] text-muted-foreground flex items-center gap-1.5 min-w-0">
          <ShieldCheckIcon className="size-4 text-emerald-500 shrink-0" />
          <span className="truncate">{m.mcpSafetyNotice}</span>
        </div>

        <button
          type="button"
          onClick={handleTestConnection}
          disabled={testing || !config.endpoint}
          className="h-9 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-50 shadow-sm cursor-pointer shrink-0"
        >
          <ZapIcon className="size-3.5" />
          {testing
            ? (isVi ? "Đang quét..." : "Scanning...")
            : (isVi ? "Kiểm tra / Auto-Detect" : "Test / Auto-Detect")}
        </button>
      </div>
    </div>
  );
}
