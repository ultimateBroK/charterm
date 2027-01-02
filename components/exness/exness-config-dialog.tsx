"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2Icon,
  CheckIcon,
  PlusIcon,
  Trash2Icon,
  XCircleIcon,
} from "lucide-react";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Dialog } from "@/components/panelui/dialog";
import { Input } from "@/components/panelui/input";
import { Label } from "@/components/panelui/label";
import { Select } from "@/components/panelui/select";
import { SaveStatusBadge } from "@/components/ui/save-status-badge";
import type { ExnessConfigStatus, ExnessSavedAccount } from "@/lib/exness/types";
import { cn } from "@/lib/utils";

const HOST_MAIN = "https://api.exness.com";
const HOST_ALT = "https://api.exness-api.com";
const HOST_CUSTOM = "__custom__";

export type ExnessConfigDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  config?: ExnessConfigStatus;
  isVi: boolean;
  onSaved?: () => void;
};

type TestOutcome = {
  ok: boolean;
  summary: string;
  detail?: string;
};

export function ExnessConfigDialog({
  open,
  onOpenChange,
  config: propConfig,
  isVi,
  onSaved,
}: ExnessConfigDialogProps) {
  const [fetchedConfig, setFetchedConfig] = useState<ExnessConfigStatus | undefined>(undefined);
  const config = fetchedConfig ?? propConfig;

  const [accountId, setAccountId] = useState(config?.accountId ?? "");
  const [apiKey, setApiKey] = useState("");
  const [privateKey, setPrivateKey] = useState("");
  const [hostChoice, setHostChoice] = useState<string>(HOST_MAIN);
  const [customHost, setCustomHost] = useState("");
  const [busyAction, setBusyAction] = useState<"save" | "test" | "clear" | null>(null);
  const [outcome, setOutcome] = useState<TestOutcome | null>(null);

  const savedAccounts: ExnessSavedAccount[] = config?.savedAccounts ?? [];
  const busy = busyAction !== null;

  const hostItems = useMemo(
    () => [
      { value: HOST_MAIN, label: "api.exness.com (Default)" },
      { value: HOST_ALT, label: "api.exness-api.com (Alt)" },
      { value: HOST_CUSTOM, label: isVi ? "URL tùy chỉnh…" : "Custom URL…" },
    ],
    [isVi],
  );

  // Always hydrate directly from local /api/exness/config when opening so timeouts
  // on upstream /snapshot never disguise saved credentials as "No account configured".
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch("/api/exness/config", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<ExnessConfigStatus>) : null))
      .then((data) => {
        if (cancelled || !data) return;
        setFetchedConfig(data);
        if (data.accountId) setAccountId(data.accountId);
        if (data.discoveryBaseUrl) {
          if (data.discoveryBaseUrl === HOST_MAIN || data.discoveryBaseUrl === HOST_ALT) {
            setHostChoice(data.discoveryBaseUrl);
          } else {
            setHostChoice(HOST_CUSTOM);
            setCustomHost(data.discoveryBaseUrl);
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (propConfig?.accountId && !accountId) {
      setAccountId(propConfig.accountId);
    }
    const url = propConfig?.discoveryBaseUrl;
    if (url && !fetchedConfig) {
      if (url === HOST_MAIN || url === HOST_ALT) {
        setHostChoice(url);
      } else {
        setHostChoice(HOST_CUSTOM);
        setCustomHost(url);
      }
    }
  }, [open, propConfig?.accountId, propConfig?.discoveryBaseUrl, accountId, fetchedConfig]);

  const effectiveHost =
    hostChoice === HOST_CUSTOM ? customHost.trim() || HOST_MAIN : hostChoice;

  const handleSave = async () => {
    setBusyAction("save");
    setOutcome(null);
    try {
      const res = await fetch("/api/exness/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountId: accountId.trim() || config?.accountId,
          apiKey: apiKey.trim(),
          privateKey: privateKey.trim() || undefined,
          discoveryBaseUrl: effectiveHost,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setOutcome({
          ok: false,
          summary: isVi ? "Không lưu được cấu hình" : "Failed to save credentials",
          detail: json?.error || json?.message || `HTTP ${res.status}`,
        });
        return;
      }
      setFetchedConfig(json as ExnessConfigStatus);
      setApiKey("");
      setPrivateKey("");
      setOutcome({
        ok: true,
        summary: isVi ? "Đã lưu cấu hình" : "Credentials saved",
      });
      onSaved?.();
    } catch (e) {
      setOutcome({
        ok: false,
        summary: isVi ? "Lỗi kết nối mạng" : "Network error",
        detail: e instanceof Error ? e.message : String(e),
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleTest = async () => {
    setBusyAction("test");
    setOutcome(null);
    try {
      const res = await fetch("/api/exness/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "test",
          accountId: accountId.trim() || undefined,
          apiKey: apiKey.trim() || undefined,
          privateKey: privateKey.trim() || undefined,
          discoveryBaseUrl: effectiveHost,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.ok) {
        setOutcome({
          ok: false,
          summary: isVi ? "Kiểm tra kết nối thất bại" : "Connection check failed",
          detail: json?.error || json?.message || `HTTP ${res.status}`,
        });
        return;
      }
      if (json?.config) {
        setFetchedConfig(json.config as ExnessConfigStatus);
      }
      const rateLimit = json?.limits?.globalAccountRate;
      setOutcome({
        ok: true,
        summary: isVi ? "Kết nối thành công" : "Connection verified",
        detail: [
          json?.accessPoint,
          rateLimit ? `${rateLimit.limit} req/${rateLimit.windowSeconds}s` : null,
        ]
          .filter(Boolean)
          .join(" · "),
      });
      onSaved?.();
    } catch (e) {
      setOutcome({
        ok: false,
        summary: isVi ? "Lỗi kết nối mạng" : "Network error",
        detail: e instanceof Error ? e.message : String(e),
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleClear = async () => {
    setBusyAction("clear");
    setOutcome(null);
    try {
      const res = await fetch("/api/exness/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "clear" }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setOutcome({
          ok: false,
          summary: isVi ? "Không xóa được cấu hình" : "Failed to clear config",
          detail: `HTTP ${res.status}`,
        });
        return;
      }
      if (json) setFetchedConfig(json as ExnessConfigStatus);
      setAccountId("");
      setApiKey("");
      setPrivateKey("");
      setOutcome({
        ok: true,
        summary: isVi ? "Đã xóa cấu hình cục bộ" : "Stored config cleared",
      });
      onSaved?.();
    } catch (e) {
      setOutcome({
        ok: false,
        summary: isVi ? "Lỗi kết nối mạng" : "Network error",
        detail: e instanceof Error ? e.message : String(e),
      });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <Dialog.Content
        variant="plain"
        size="lg"
        aria-label={isVi ? "Kết nối Exness Trader API" : "Connect Exness Trader API"}
      >
        <Dialog.Header
          title={isVi ? "Kết nối Exness Trader API" : "Connect Exness Trader API"}
          description={
            config?.source === "env"
              ? isVi
                ? "Đang dùng biến môi trường của server (EXN_*)."
                : "Loaded from server environment variables (EXN_*)."
              : isVi
                ? "Khóa Ed25519 lưu cục bộ trên máy này (chmod 0600)."
                : "Ed25519 credentials saved locally (chmod 0600)."
          }
        />

        <Dialog.Body className="flex flex-col gap-4">
          {/* Account selector / connection state (single source of truth) */}
          {savedAccounts.length > 0 ? (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-3">
                <Label className="w-auto whitespace-nowrap text-micro font-medium text-muted-foreground">
                  {isVi ? "Tài khoản đã xác minh" : "Verified accounts"}
                </Label>
                <div className="flex items-center gap-2 shrink-0">
                  {config?.source === "env" ? (
                    <Badge variant="outline" size="sm" className="font-mono">
                      {isVi ? "Biến môi trường" : "Env vars"}
                    </Badge>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      setAccountId("");
                      setOutcome(null);
                    }}
                    className="inline-flex shrink-0 whitespace-nowrap items-center gap-1 text-micro font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <PlusIcon className="size-3 shrink-0" />
                    <span>{isVi ? "Nhập ID khác" : "Add ID"}</span>
                  </button>
                </div>
              </div>
              <div className="grid gap-1.5">
                {savedAccounts.map((acct) => {
                  const selected = accountId.trim() === acct.accountId;
                  const isActive = Boolean(config?.configured && config.accountId === acct.accountId);
                  return (
                    <button
                      key={acct.accountId}
                      type="button"
                      onClick={() => {
                        setAccountId(acct.accountId);
                        setOutcome(null);
                      }}
                      className={cn(
                        "flex w-full cursor-pointer flex-wrap sm:flex-nowrap items-center justify-between gap-x-3 gap-y-1.5 rounded-xl border px-3 py-2 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        selected
                          ? "border-primary/45 bg-primary/[0.06] dark:bg-white/[0.06]"
                          : "border-border/60 bg-transparent hover:border-border hover:bg-muted/35 dark:hover:bg-white/[0.03]",
                      )}
                    >
                      <div className="flex items-center gap-1.5 min-w-0 shrink-0">
                        <span
                          aria-hidden="true"
                          title={
                            isActive
                              ? isVi
                                ? "Đang kết nối"
                                : "Active"
                              : undefined
                          }
                          className={cn(
                            "size-1.5 rounded-full shrink-0",
                            isActive ? "bg-bull" : "bg-muted-foreground/35",
                          )}
                        />
                        <span className="font-mono text-caption font-semibold text-foreground tabular-nums">
                          #{acct.accountId}
                        </span>
                        <Badge
                          variant={acct.isDemo ? "outline" : "success"}
                          size="sm"
                          className={cn(
                            acct.isDemo &&
                              "border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-400",
                          )}
                        >
                          {acct.isDemo ? "Demo" : "Real"}
                        </Badge>
                        {acct.accountType ? (
                          <Badge variant="secondary" size="sm">
                            {acct.accountType}
                          </Badge>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-2 shrink-0 font-mono text-micro text-muted-foreground tabular-nums ms-auto">
                        <span className="whitespace-nowrap">
                          {acct.currency} · 1:{acct.leverage}
                        </span>
                        {selected ? <CheckIcon className="size-3.5 shrink-0 text-foreground" /> : null}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-border/65 bg-muted/30 dark:bg-white/[0.03] px-3.5 py-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-2 rounded-full shrink-0",
                    config?.configured ? "bg-bull" : "bg-muted-foreground/50",
                  )}
                />
                <span className="font-mono text-caption font-medium text-foreground truncate">
                  {config?.configured
                    ? `#${config.accountId}`
                    : isVi
                      ? "Chưa kết nối tài khoản"
                      : "No account connected"}
                </span>
              </div>
              {config?.source === "env" ? (
                <Badge variant="outline" size="sm" className="font-mono shrink-0">
                  {isVi ? "Biến môi trường" : "Env vars"}
                </Badge>
              ) : null}
            </div>
          )}

          {/* Form fields: Account ID + Host on one balanced row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5 min-w-0">
              <Label htmlFor="exn-account-id">{isVi ? "Mã tài khoản" : "Account ID"}</Label>
              <Input
                id="exn-account-id"
                placeholder="30000371605"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full h-9 font-mono tabular-nums"
              />
            </div>

            <div className="flex flex-col gap-1.5 min-w-0">
              <Label>{isVi ? "Discovery Host" : "Discovery Host"}</Label>
              <Select
                items={hostItems}
                value={hostChoice}
                onValueChange={(val) => {
                  if (typeof val === "string") setHostChoice(val);
                }}
              >
                <Select.Trigger className="w-full h-9 font-mono text-caption">
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  {hostItems.map((item) => (
                    <Select.Item key={item.value} value={item.value} className="font-mono text-caption">
                      {item.label}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
            </div>
          </div>

          {hostChoice === HOST_CUSTOM ? (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="exn-custom-host">{isVi ? "URL Discovery tùy chỉnh" : "Custom discovery URL"}</Label>
              <Input
                id="exn-custom-host"
                placeholder="https://gateway.example"
                value={customHost}
                onChange={(e) => setCustomHost(e.target.value)}
                className="h-9 font-mono text-caption"
              />
            </div>
          ) : null}

          {/* API Key */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="exn-api-key" className="w-auto whitespace-nowrap">
                {isVi ? "Khóa API" : "API Key"}
              </Label>
              {config?.apiKeyMasked ? (
                <span className="text-micro text-muted-foreground font-mono whitespace-nowrap shrink-0">
                  {config.apiKeyMasked}
                </span>
              ) : null}
            </div>
            <Input
              id="exn-api-key"
              placeholder={
                config?.apiKeyMasked
                  ? isVi
                    ? "Nhập khóa mới để thay thế"
                    : "Enter new key to replace"
                  : "exnsk-..."
              }
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="h-9 font-mono text-caption"
            />
          </div>

          {/* Private Key */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="exn-private-key" className="w-auto whitespace-nowrap">
                Private Key
              </Label>
              <span
                className={cn(
                  "text-micro font-mono whitespace-nowrap shrink-0",
                  config?.hasPrivateKey ? "text-bull" : "text-muted-foreground",
                )}
              >
                {config?.hasPrivateKey
                  ? isVi
                    ? "Đã lưu · 128-hex / PEM"
                    : "Stored · 128-hex / PEM"
                  : "128-hex / PKCS#8 PEM"}
              </span>
            </div>
            <textarea
              id="exn-private-key"
              rows={3}
              placeholder={
                config?.hasPrivateKey
                  ? isVi
                    ? "Dán khóa mới để thay thế"
                    : "Paste new key to replace"
                  : "-----BEGIN PRIVATE KEY-----"
              }
              value={privateKey}
              onChange={(e) => setPrivateKey(e.target.value)}
              className="w-full rounded-xl border border-input bg-background dark:bg-input/30 px-3 py-2 font-mono text-micro leading-relaxed text-foreground placeholder:text-muted-foreground/75 outline-none transition-[border-color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30 resize-none"
            />
          </div>

          {/* Structured test/save outcome card */}
          {outcome ? (
            <div
              className={cn(
                "rounded-xl border px-3 py-2.5 flex items-start gap-2.5 text-caption",
                outcome.ok
                  ? "border-bull/35 bg-bull/8 text-foreground"
                  : "border-bear/35 bg-bear/8 text-foreground",
              )}
            >
              {outcome.ok ? (
                <CheckCircle2Icon className="size-4 shrink-0 text-bull mt-0.5" />
              ) : (
                <XCircleIcon className="size-4 shrink-0 text-bear mt-0.5" />
              )}
              <div className="min-w-0 space-y-0.5">
                <div className="font-medium leading-snug">{outcome.summary}</div>
                {outcome.detail ? (
                  <div className="font-mono text-micro text-muted-foreground break-all leading-snug">
                    {outcome.detail}
                  </div>
                ) : null}
              </div>
            </div>
          ) : (
            <p className="text-micro text-muted-foreground leading-relaxed">
              {isVi
                ? "Exness chưa có API lấy danh sách tài khoản. ID đã xác minh sẽ lưu ở trên để chuyển nhanh."
                : "Exness has no account-list API. Verified IDs stay listed above for quick switching."}
            </p>
          )}
        </Dialog.Body>

        <Dialog.Footer className="flex flex-col-reverse sm:flex-row sm:flex-nowrap sm:items-center sm:justify-between gap-2.5">
          <div className="flex items-center gap-1.5 w-full sm:w-auto justify-between sm:justify-start">
            {config?.configured && config.source === "file" ? (
              <Button
                variant="ghost"
                size="sm"
                loading={busyAction === "clear"}
                disabled={busy}
                onClick={handleClear}
                className="shrink-0 whitespace-nowrap text-bear hover:text-bear hover:bg-bear/10"
              >
                <Trash2Icon className="size-3.5 shrink-0" />
                <span>{isVi ? "Xóa" : "Clear"}</span>
              </Button>
            ) : null}
            <Button
              variant="outline"
              size="sm"
              loading={busyAction === "test"}
              disabled={busy}
              onClick={handleTest}
              className="shrink-0 whitespace-nowrap"
            >
              <CheckCircle2Icon className="size-3.5 shrink-0" />
              <span>{isVi ? "Kiểm tra kết nối" : "Test connection"}</span>
            </Button>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
            {busyAction === "save" && (
              <SaveStatusBadge status="saving" isVi={isVi} compact />
            )}
            <Dialog.Close
              render={
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  className="shrink-0 whitespace-nowrap"
                />
              }
            >
              {isVi ? "Đóng" : "Cancel"}
            </Dialog.Close>
            <Button
              size="sm"
              loading={busyAction === "save"}
              disabled={busy}
              onClick={handleSave}
              aria-label={
                busyAction === "save"
                  ? isVi
                    ? "Đang lưu cấu hình..."
                    : "Saving credentials..."
                  : isVi
                    ? "Lưu cấu hình"
                    : "Save credentials"
              }
              className="shrink-0 whitespace-nowrap"
            >
              <span>{isVi ? "Lưu cấu hình" : "Save credentials"}</span>
            </Button>
          </div>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>
  );
}
