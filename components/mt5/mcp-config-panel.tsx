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
} from "lucide-react";
import { useI18n, fill } from "@/lib/i18n";
import type { Mt5McpConfig } from "@/lib/mt5/mcp-client";
import { DEFAULT_MT5_MCP_CONFIG } from "@/lib/mt5/mcp-client";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "chat-lab:mt5-mcp-config";

type McpConfigPanelProps = {
  onConnected?: () => void;
};

export function McpConfigPanel({ onConnected }: McpConfigPanelProps) {
  const { t } = useI18n();
  const m = t.mt5Monitor;

  const [config, setConfig] = useState<Mt5McpConfig>(DEFAULT_MT5_MCP_CONFIG);
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState<{
    type: "success" | "error";
    message: string;
    details?: string;
  } | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        setConfig({ ...DEFAULT_MT5_MCP_CONFIG, ...JSON.parse(saved) });
      }
    } catch (e) {}
  }, []);

  const updateConfig = (key: keyof Mt5McpConfig, value: any) => {
    const updated = { ...config, [key]: value };
    setConfig(updated);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {}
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
    <div className="rounded-2xl border border-border/50 bg-card/60 backdrop-blur-xl p-5 shadow-xs">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-border/40">
        <div className="flex items-center gap-2.5">
          <div className="rounded-xl bg-purple-500/10 p-2.5 text-purple-500">
            <CpuIcon className="size-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
              {m.mcpTitle}
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-500 font-bold uppercase border border-purple-500/20">
                {m.mcpNativeBadge}
              </span>
            </h3>
            <p className="text-xs text-muted-foreground">
              {m.mcpDesc}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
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
            "mt-4 p-3 rounded-xl border text-xs flex items-start gap-2.5 font-medium",
            status.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-500"
              : "bg-rose-500/10 border-rose-500/25 text-rose-500"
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

      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-foreground mb-1 flex items-center gap-1.5">
            <GlobeIcon className="size-3.5 text-muted-foreground" />
            {m.mcpEndpointLabel}
          </label>
          <input
            type="text"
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

      <div className="mt-4 flex items-center justify-between pt-3 border-t border-border/30">
        <div className="text-[11px] text-muted-foreground flex items-center gap-1">
          <ShieldCheckIcon className="size-3.5 text-emerald-500" />
          <span>{m.mcpSafetyNotice}</span>
        </div>

        <button
          type="button"
          onClick={handleTestConnection}
          disabled={testing || !config.endpoint}
          className="h-9 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold flex items-center gap-2 transition-all disabled:opacity-50 shadow-xs"
        >
          <ZapIcon className="size-3.5" />
          {testing ? m.mcpTestingBtn : m.mcpTestBtn}
        </button>
      </div>
    </div>
  );
}
