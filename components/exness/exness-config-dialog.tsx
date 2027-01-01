"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2Icon, Loader2Icon, Trash2Icon } from "lucide-react";
import { Alert } from "@/components/panelui/alert";
import { Button } from "@/components/panelui/button";
import { Dialog } from "@/components/panelui/dialog";
import { Input } from "@/components/panelui/input";
import { Label } from "@/components/panelui/label";
import { Select } from "@/components/panelui/select";
import type { ExnessConfigStatus } from "@/lib/exness/types";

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

export function ExnessConfigDialog({
  open,
  onOpenChange,
  config,
  isVi,
  onSaved,
}: ExnessConfigDialogProps) {
  const [accountId, setAccountId] = useState(config?.accountId ?? "");
  const [apiKey, setApiKey] = useState("");
  const [privateKey, setPrivateKey] = useState("");
  const [hostChoice, setHostChoice] = useState<string>(HOST_MAIN);
  const [customHost, setCustomHost] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{
    tone: "info" | "warning" | "destructive" | "success";
    text: string;
  } | null>(null);

  const savedAccounts = config?.savedAccounts ?? [];

  const hostItems = useMemo(
    () => [
      { value: HOST_MAIN, label: isVi ? "Main · api.exness.com (Mặc định)" : "Main · api.exness.com (Default)" },
      { value: HOST_ALT, label: isVi ? "Alternative · api.exness-api.com" : "Alternative · api.exness-api.com" },
      { value: HOST_CUSTOM, label: isVi ? "Tùy chỉnh URL…" : "Custom URL…" },
    ],
    [isVi],
  );

  const savedAccountItems = useMemo(
    () =>
      savedAccounts.map((a) => ({
        value: a.accountId,
        label: `#${a.accountId} · ${a.isDemo ? "Demo" : "Real"} ${a.accountType} (${a.currency} 1:${a.leverage})`,
      })),
    [savedAccounts],
  );

  useEffect(() => {
    if (!open) return;
    if (config?.accountId && !accountId) {
      setAccountId(config.accountId);
    }
    const url = config?.discoveryBaseUrl;
    if (url) {
      if (url === HOST_MAIN || url === HOST_ALT) {
        setHostChoice(url);
      } else {
        setHostChoice(HOST_CUSTOM);
        setCustomHost(url);
      }
    }
  }, [open, config?.accountId, config?.discoveryBaseUrl, accountId]);

  const effectiveHost =
    hostChoice === HOST_CUSTOM ? customHost.trim() || HOST_MAIN : hostChoice;

  const handleSave = async () => {
    setBusy(true);
    setMsg(null);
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
        setMsg({ tone: "destructive", text: json?.message || `HTTP ${res.status}` });
        return;
      }
      setApiKey("");
      setPrivateKey("");
      setMsg({
        tone: "success",
        text: isVi
          ? "Đã lưu cấu hình Exness cục bộ (0600)."
          : "Saved Exness credentials locally (0600).",
      });
      onSaved?.();
    } catch (e) {
      setMsg({ tone: "destructive", text: e instanceof Error ? e.message : "Network error" });
    } finally {
      setBusy(false);
    }
  };

  const handleTest = async () => {
    setBusy(true);
    setMsg(null);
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
        setMsg({ tone: "destructive", text: json?.message || `HTTP ${res.status}` });
        return;
      }
      const modeLabel = json?.account?.isDemo ? "Demo" : "Real";
      setMsg({
        tone: "success",
        text: `${modeLabel} #${json?.account?.accountId} · ${json?.account?.accountType} (${json?.account?.currency} 1:${json?.account?.leverage}) · ${json?.accessPoint}`,
      });
      onSaved?.();
    } catch (e) {
      setMsg({ tone: "destructive", text: e instanceof Error ? e.message : "Network error" });
    } finally {
      setBusy(false);
    }
  };

  const handleClear = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/exness/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "clear" }),
      });
      if (!res.ok) {
        setMsg({ tone: "destructive", text: `HTTP ${res.status}` });
        return;
      }
      setMsg({
        tone: "info",
        text: isVi ? "Đã xóa file cấu hình cục bộ." : "Cleared stored config file.",
      });
      onSaved?.();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <Dialog.Content size="md" variant="plain">
        <Dialog.Header
          title={isVi ? "Kết nối Exness Trader API" : "Connect Exness Trader API"}
          description={
            isVi
              ? "Khóa Ed25519 (128-hex hoặc PKCS#8 PEM). Chỉ lưu cục bộ trên máy này."
              : "Ed25519 key (128-hex or PKCS#8 PEM). Stored locally on this machine."
          }
        />

        <Dialog.Body className="flex flex-col gap-3.5">
          {config?.configured ? (
            <Alert tone="info" variant="plain">
              <Alert.Icon />
              <Alert.Description className="text-micro font-mono">
                #{config.accountId} · {config.apiKeyMasked} ({config.source})
              </Alert.Description>
            </Alert>
          ) : null}

          {savedAccountItems.length > 0 ? (
            <div className="flex flex-col gap-1.5">
              <Label>{isVi ? "Tài khoản đã lưu" : "Saved accounts"}</Label>
              <Select
                items={savedAccountItems}
                value={savedAccounts.some((a) => a.accountId === accountId) ? accountId : undefined}
                onValueChange={(val) => {
                  if (typeof val === "string") setAccountId(val);
                }}
              >
                <Select.Trigger>
                  <Select.Value
                    placeholder={isVi ? "Chọn tài khoản đã xác minh" : "Pick a verified account"}
                  />
                </Select.Trigger>
                <Select.Content>
                  {savedAccountItems.map((item) => (
                    <Select.Item key={item.value} value={item.value}>
                      {item.label}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
            </div>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="exn-account-id">{isVi ? "Mã tài khoản (Account ID)" : "Account ID"}</Label>
            <Input
              id="exn-account-id"
              placeholder="30000371605"
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="font-mono"
            />
            <p className="text-micro text-muted-foreground leading-snug">
              {isVi
                ? "Exness Trader API chưa có endpoint liệt kê tài khoản từ API Key (bắt buộc nhập ID lần đầu). Sau khi lưu/kiểm tra sẽ xuất hiện ở danh sách trên."
                : "Exness Trader API has no endpoint to list accounts from an API key alone. Verified IDs are saved above for quick switching."}
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="exn-api-key">{isVi ? "Khóa API (API Key)" : "API Key"}</Label>
            <Input
              id="exn-api-key"
              placeholder={config?.apiKeyMasked || "exnsk-..."}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="font-mono"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="exn-private-key">
              {isVi ? "Private Key (128-hex hoặc PEM)" : "Private Key (128-hex or PEM)"}
            </Label>
            <textarea
              id="exn-private-key"
              rows={3}
              placeholder={
                config?.hasPrivateKey
                  ? isVi
                    ? "Để trống để giữ khóa hiện tại"
                    : "Leave blank to keep existing key"
                  : isVi
                    ? "7af8... hoặc -----BEGIN PRIVATE KEY-----"
                    : "7af8... or -----BEGIN PRIVATE KEY-----"
              }
              value={privateKey}
              onChange={(e) => setPrivateKey(e.target.value)}
              className="w-full rounded-lg border border-input bg-background dark:bg-input/30 px-3 py-2 font-mono text-micro text-foreground placeholder:text-muted-foreground/80 outline-none transition-[border-color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30 resize-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>{isVi ? "Discovery Host" : "Discovery Host"}</Label>
            <Select
              items={hostItems}
              value={hostChoice}
              onValueChange={(val) => {
                if (typeof val === "string") setHostChoice(val);
              }}
            >
              <Select.Trigger>
                <Select.Value />
              </Select.Trigger>
              <Select.Content>
                {hostItems.map((item) => (
                  <Select.Item key={item.value} value={item.value}>
                    {item.label}
                  </Select.Item>
                ))}
              </Select.Content>
            </Select>
            {hostChoice === HOST_CUSTOM ? (
              <Input
                placeholder="https://gateway.example"
                value={customHost}
                onChange={(e) => setCustomHost(e.target.value)}
                className="font-mono mt-1"
              />
            ) : null}
          </div>

          {msg ? (
            <Alert tone={msg.tone === "success" ? "info" : msg.tone} variant="plain">
              <Alert.Icon />
              <Alert.Description className="text-micro font-mono break-all">
                {msg.text}
              </Alert.Description>
            </Alert>
          ) : null}
        </Dialog.Body>

        <Dialog.Footer className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {config?.configured && config.source === "file" ? (
              <Button variant="ghost" size="sm" disabled={busy} onClick={handleClear}>
                <Trash2Icon className="size-3.5" />
                <span>{isVi ? "Xóa" : "Clear"}</span>
              </Button>
            ) : null}
            <Button variant="outline" size="sm" disabled={busy} onClick={handleTest}>
              {busy ? (
                <Loader2Icon className="size-3.5 animate-spin" />
              ) : (
                <CheckCircle2Icon className="size-3.5" />
              )}
              <span>{isVi ? "Kiểm tra kết nối" : "Test connection"}</span>
            </Button>
          </div>
          <div className="ms-auto flex items-center gap-2">
            <Dialog.Close render={<Button variant="secondary" size="sm" disabled={busy} />}>
              {isVi ? "Đóng" : "Cancel"}
            </Dialog.Close>
            <Button size="sm" disabled={busy} onClick={handleSave}>
              {isVi ? "Lưu cấu hình" : "Save credentials"}
            </Button>
          </div>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>
  );
}
