"use client";

import { fetchMt5Account, type DetectedEndpoint } from "@/lib/mt5/account-client";
import { clearMt5PausedForPropr, isMt5Enabled, setMt5Enabled, subscribeMt5Enabled } from "@/lib/mt5/enabled";
import { useState, useEffect, useMemo } from "react";
import {
  CheckIcon,
  RadioIcon,
  ShieldCheckIcon,
  KeyIcon,
  GlobeIcon,
  ZapIcon,
  TimerIcon,
  EyeIcon,
  EyeOffIcon,
} from "lucide-react";
import { useI18n, fill } from "@/lib/i18n";
import type { Mt5McpConfig } from "@/lib/mt5/mcp-client";
import { DEFAULT_MT5_MCP_CONFIG } from "@/lib/mt5/mcp-client";
import { useSyncMt5ConfigToData } from "@/lib/mt5/use-sync-config";
import {
  resolveHydratedMcpConfig,
  type ServerMt5ConfigResponse,
} from "@/lib/mt5/config-hydration";
import { cn } from "@/lib/utils";
import { SETTINGS_SEGMENT } from "@/components/settings/settings-styles";
import { useMt5AutoRefresh } from "@/lib/mt5/use-mt5-auto-refresh";
import { getMigratedLocalStorageItem } from "@/lib/common/storage";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Input } from "@/components/panelui/input";
import { Label } from "@/components/panelui/label";
import { ConfigCard, ConfigSubPanel } from "@/components/ui/config-card";
import { IconMorph } from "@/components/ui/icon-morph";
import { SaveStatusBadge } from "@/components/ui/save-status-badge";

const STORAGE_KEY = "charterm:mt5-mcp-config";
const LEGACY_STORAGE_KEY = "chat-lab:mt5-mcp-config";
const CANDIDATE_PORTS = [22345, 22346, 22347, 22348, 22349, 22350] as const;

type McpConfigPanelProps = {
  onConnected?: () => void;
  className?: string;
};

function extractPort(endpoint: string): number | null {
  try {
    const parsed = new URL(endpoint);
    if (parsed.port) return Number(parsed.port);
  } catch {
    const m = endpoint.match(/:(\d{4,5})/);
    if (m) return Number(m[1]);
  }
  return null;
}

export function McpConfigPanel({ onConnected, className }: McpConfigPanelProps) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const m = t.mt5Monitor;

  const [config, setConfig] = useState<Mt5McpConfig>(DEFAULT_MT5_MCP_CONFIG);
  const [serverHasApiKey, setServerHasApiKey] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [hasUserEdited, setHasUserEdited] = useState(false);
  const { autoRefreshSec, setAutoRefreshSec } = useMt5AutoRefresh();
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState<{
    type: "success" | "error";
    message: string;
    details?: string;
  } | null>(null);

  const [detectedEndpoints, setDetectedEndpoints] = useState<DetectedEndpoint[]>([]);

  useEffect(() => {
    let localParsed: Partial<Mt5McpConfig> | null = null;
    try {
      const saved = getMigratedLocalStorageItem(STORAGE_KEY, LEGACY_STORAGE_KEY);
      if (saved) {
        localParsed = JSON.parse(saved);
        const immediate = resolveHydratedMcpConfig(localParsed, null);
        setConfig(immediate.config);
      }
    } catch {
      // ignore malformed localStorage
    }

    const controller = new AbortController();
    fetch("/api/mt5/config", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((serverData: ServerMt5ConfigResponse | null) => {
        if (!serverData || controller.signal.aborted) return;
        const hydrated = resolveHydratedMcpConfig(localParsed, serverData);
        setMt5Enabled(hydrated.config.enabled);
        setServerHasApiKey(hydrated.serverHasApiKey);
        setConfig(hydrated.config);
        if (hydrated.source === "server") {
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(hydrated.config));
          } catch {
            // ignore storage errors
          }
        }
      })
      .catch(() => {
        // Non-fatal: localStorage fallback is already active
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    return subscribeMt5Enabled(() => {
      const enabled = isMt5Enabled();
      setConfig((prev) => {
        if (prev.enabled === enabled) return prev;
        const next = { ...prev, enabled };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore storage errors
        }
        return next;
      });
    });
  }, []);

  const updateRefreshSec = (sec: number) => {
    setAutoRefreshSec(sec);
  };

  // Persist MCP config to data/mt5/mt5-server-config.json only after user edits.
  const syncState = useSyncMt5ConfigToData(hasUserEdited ? config : undefined);

  const updateConfig = <K extends keyof Mt5McpConfig>(key: K, value: Mt5McpConfig[K]) => {
    const updated = { ...config, [key]: value };
    setHasUserEdited(true);
    setConfig(updated);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {}
    if (onConnected) {
      onConnected();
    }
  };

  const toggleMcp = async (enabled: boolean) => {
    if (testing) return;
    setTesting(true);
    setStatus(null);
    try {
      const res = await fetch("/api/mt5/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled }),
      });
      if (!res.ok || (await res.json()).enabled !== enabled) throw new Error(m.mcpConnectionError);
      clearMt5PausedForPropr();
      setMt5Enabled(enabled);
      const next = { ...config, enabled };
      setConfig(next);
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch {}
    } catch {
      setStatus({ type: "error", message: m.mcpConnectionError });
    } finally {
      setTesting(false);
    }
  };

  const handleTestConnection = async () => {
    if (!config.enabled) return;
    setTesting(true);
    setStatus(null);
    try {
      const { data } = await fetchMt5Account(config);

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
    } catch (err: unknown) {
      setStatus({
        type: "error",
        message: (err instanceof Error ? err.message : undefined) || m.mcpConnectionError,
      });
    } finally {
      setTesting(false);
    }
  };

  const activePort = useMemo(() => extractPort(config.endpoint), [config.endpoint]);
  const detectedByPort = useMemo(() => {
    const map = new Map<number, DetectedEndpoint>();
    for (const ep of detectedEndpoints) {
      const p = ep.port ?? extractPort(ep.endpoint);
      if (p) map.set(p, ep);
    }
    return map;
  }, [detectedEndpoints]);

  const keyConfigured = Boolean(config.apiKey?.trim()) || serverHasApiKey;

  return (
    <ConfigCard
      title={isVi ? "Kết nối MT5 Native MCP" : "MT5 Native MCP"}
      badge={
        <div className="flex items-center gap-1.5 flex-wrap">
          {keyConfigured && (
            <Badge variant="success" size="sm" dot className="text-micro">
              {isVi ? "Đã cấu hình" : "Configured"}
            </Badge>
          )}
          <SaveStatusBadge
            status={syncState.status}
            error={syncState.error}
            isVi={isVi}
            scopeLabel="server"
            onRetry={syncState.retry}
          />
        </div>
      }
      description={m.mcpDesc}
      enabled={config.enabled}
      onEnabledChange={toggleMcp}
      toggleLabel={isVi ? "Bật MCP" : "Enable"}
      status={status}
      className={className}
    >
      <div className="flex-1 flex flex-col gap-3.5">
        {/* Connection Endpoint & API Key */}
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="mt5McpEndpoint" className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <GlobeIcon className="size-3.5 text-muted-foreground" />
              <span>{m.mcpEndpointLabel}</span>
            </Label>
            <Input
              type="text"
              id="mt5McpEndpoint"
              name="mt5McpEndpoint"
              size="sm"
              autoComplete="off"
              placeholder="http://127.0.0.1:22346/mcp"
              value={config.endpoint}
              onChange={(e) => updateConfig("endpoint", e.target.value)}
              className="font-mono text-xs"
            />
            <p className="text-micro text-muted-foreground leading-snug">
              {m.mcpEndpointHint}
            </p>
          </div>

          <div className="space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="mt5McpApiKey" className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <KeyIcon className="size-3.5 text-muted-foreground" />
                <span>{m.mcpApiKeyLabel}</span>
              </Label>
              {serverHasApiKey && !config.apiKey && (
                <Badge variant="success" size="sm" className="font-mono text-micro shrink-0 whitespace-nowrap">
                  {isVi ? "Đã lưu trên server" : "Saved on server"}
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <Input
                type={showApiKey ? "text" : "password"}
                id="mt5McpApiKey"
                name="mt5McpApiKey"
                size="sm"
                autoComplete="new-password"
                placeholder={
                  serverHasApiKey && !config.apiKey
                    ? isVi
                      ? "•••••••• (đã lưu, bỏ trống để giữ)"
                      : "•••••••• (saved, blank to keep)"
                    : m.mcpApiKeyPlaceholder
                }
                value={config.apiKey}
                onChange={(e) => updateConfig("apiKey", e.target.value)}
                className="font-mono text-xs flex-1"
              />
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={() => setShowApiKey((v) => !v)}
                aria-label={showApiKey ? (isVi ? "Ẩn API Key" : "Hide API Key") : (isVi ? "Hiện API Key" : "Show API Key")}
              >
                <IconMorph
                  active={showApiKey}
                  iconOn={<EyeOffIcon className="size-3.5" aria-hidden="true" />}
                  iconOff={<EyeIcon className="size-3.5" aria-hidden="true" />}
                />
              </Button>
            </div>
            <p className="text-micro text-muted-foreground leading-snug">
              {m.mcpApiKeyHint}
            </p>
          </div>
        </div>

        {/* Interactive Candidate Ports Matrix (always populated, zero dead cave) */}
        <ConfigSubPanel bodyClassName="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <RadioIcon className="size-3.5" />
              {isVi ? "Chọn nhanh cổng MCP" : "MCP ports"}
            </span>
            <span className="text-micro text-muted-foreground font-mono whitespace-nowrap">
              {detectedEndpoints.length > 0
                ? `${detectedEndpoints.filter((e) => e.online).length}/${CANDIDATE_PORTS.length} online`
                : "127.0.0.1"}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {CANDIDATE_PORTS.map((port) => {
              const detected = detectedByPort.get(port);
              const isSelected = activePort === port;
              const isOffline = detected !== undefined && !detected.online;
              const isOnline = detected?.online === true;
              const targetUrl = detected?.endpoint || `http://127.0.0.1:${port}/mcp`;

              return (
                <Button
                  key={port}
                  type="button"
                  variant="outline"
                  aria-pressed={isSelected}
                  size="xs"
                  disabled={isOffline}
                  onClick={() => updateConfig("endpoint", targetUrl)}
                  className={cn("h-9 justify-between px-2 font-mono text-caption", SETTINGS_SEGMENT)}
                >
                  <span className="flex items-center gap-1.5">
                    <span
                      className={cn(
                        "size-1.5 rounded-full shrink-0",
                        isSelected
                          ? "bg-primary"
                          : isOnline
                            ? "bg-bull"
                            : isOffline
                              ? "bg-muted-foreground/30"
                              : "bg-muted-foreground/60",
                      )}
                    />
                    <span>:{port}</span>
                  </span>
                  {isSelected && (
                    <CheckIcon className="size-3.5" aria-hidden />
                  )}
                </Button>
              );
            })}
          </div>
        </ConfigSubPanel>

        {/* Auto-Refresh Rate Selector */}
        <ConfigSubPanel bodyClassName="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <TimerIcon className="size-3.5" />
              <span>{m.autoRefresh || (locale === "vi" ? "Tự động làm mới MT5" : "MT5 Auto-Refresh")}</span>
            </span>
            <Badge variant="secondary" size="sm" className="font-mono text-micro">
              {autoRefreshSec === 0 ? (locale === "vi" ? "Thủ công" : "Manual") : `${autoRefreshSec}s`}
            </Badge>
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
            {[0.5, 1, 2, 3, 5, 10, 0].map((sec) => (
              <Button
                key={sec}
                variant="outline"
                aria-pressed={autoRefreshSec === sec}
                size="xs"
                onClick={() => updateRefreshSec(sec)}
                className={cn("h-9 px-1 font-mono text-caption", SETTINGS_SEGMENT)}
              >
                {sec === 0 ? (locale === "vi" ? "Tắt" : "Off") : `${sec}s`}
              </Button>
            ))}
          </div>
        </ConfigSubPanel>

        {/* Bridge Spec & Test CTA */}
        <div className="mt-auto flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-2.5 border-t border-border">
          <div className="text-micro text-muted-foreground flex items-start sm:items-center gap-1.5 min-w-0 leading-snug">
            <ShieldCheckIcon className="size-3.5 shrink-0 mt-0.5 sm:mt-0" />
            <span>{m.mcpSafetyNotice}</span>
          </div>

          <Button
            variant="default"
            size="sm"
            onClick={handleTestConnection}
            disabled={testing || !config.endpoint}
            className="text-xs font-semibold shrink-0"
          >
            <ZapIcon className="size-3.5" />
            {testing
              ? (isVi ? "Đang quét..." : "Scanning...")
              : (isVi ? "Kiểm tra / Quét Port" : "Test / Auto-Detect")}
          </Button>
        </div>
      </div>
    </ConfigCard>
  );
}
