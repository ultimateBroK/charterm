"use client";

import { useState, type SyntheticEvent } from "react";
import { KeyRoundIcon, ShieldAlertIcon, CheckCircle2Icon } from "lucide-react";
import { Alert } from "@/components/panelui/alert";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Dialog } from "@/components/panelui/dialog";
import { Input } from "@/components/panelui/input";
import { FROSTED_PANEL_SUBCARD } from "@/components/panelui/frosted-surface";
import { SaveStatusBadge } from "@/components/ui/save-status-badge";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import type { GateConfigStatus } from "@/lib/gate/types";

type GateConfigDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  configStatus: GateConfigStatus | null;
  onSave: (input: {
    apiKey: string;
    apiSecret: string;
    testConnection?: boolean;
  }) => Promise<unknown>;
};

export function GateConfigDialog({
  open,
  onOpenChange,
  configStatus,
  onSave,
}: GateConfigDialogProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);
    if (apiKey.trim().length < 8 || apiSecret.trim().length < 8) {
      setFormError(
        isVi
          ? "Vui lòng nhập đầy đủ API Key và API Secret hợp lệ (tối thiểu 8 ký tự)."
          : "Please enter valid API Key and API Secret (min 8 chars).",
      );
      return;
    }
    setSubmitting(true);
    try {
      await onSave({
        apiKey: apiKey.trim(),
        apiSecret: apiSecret.trim(),
        testConnection: true,
      });
      setFormSuccess(
        isVi
          ? "Xác thực Gate.io thành công và đã lưu an toàn trên server."
          : "Gate.io verified and saved securely on server.",
      );
      setApiKey("");
      setApiSecret("");
      window.setTimeout(() => onOpenChange(false), 600);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save Gate API config");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <Dialog.Content size="md" variant="plain">
        <Dialog.Header
          title={isVi ? "Kết Nối Gate.io API v4" : "Gate.io API v4 Connection"}
          description={
            isVi
              ? "Key & Secret chỉ lưu trên server (data/gate/, quyền 0600) và không bao giờ gửi xuống trình duyệt."
              : "Key & Secret stay strictly on the server (data/gate/, mode 0600) and are never sent to the browser."
          }
        />
        <form onSubmit={handleSubmit} className="contents">
          <Dialog.Body className="space-y-3 py-1">
            <div className={cn("flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs", FROSTED_PANEL_SUBCARD)}>
              <div className="flex items-center gap-2 min-w-0">
                <KeyRoundIcon className="size-3.5 text-muted-foreground shrink-0" />
                <span className="text-muted-foreground">
                  {isVi ? "Trạng thái hiện tại:" : "Current status:"}
                </span>
                <span className="font-mono text-foreground truncate">
                  {configStatus?.apiKeyPreview ?? (isVi ? "Chưa cấu hình" : "Not configured")}
                </span>
              </div>
              <Badge
                size="sm"
                variant={configStatus?.configured ? "success" : "warning"}
                dot={configStatus?.configured}
              >
                {configStatus?.configured
                  ? `${configStatus.source === "env" ? ".env" : "Server"} OK`
                  : isVi
                    ? "Chưa kết nối"
                    : "Disconnected"}
              </Badge>
            </div>

            <Alert tone="info" variant="plain">
              <Alert.Icon>
                <ShieldAlertIcon />
              </Alert.Icon>
              <Alert.Title className="text-xs">
                {isVi ? "Khuyến nghị Read-Only & IP Whitelist" : "Read-Only & IP Whitelist"}
              </Alert.Title>
              <Alert.Description className="text-xs">
                {isVi
                  ? "Chỉ bật quyền Read-Only (Wallet, Spot, Stocks/TradFi, Earn) trên Gate.io, không cấp quyền Trade hoặc Withdraw."
                  : "Enable Read-Only permissions only on Gate.io. Never enable Trade or Withdraw for monitoring keys."}
              </Alert.Description>
            </Alert>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-muted-foreground" htmlFor="gate-api-key">
                Gate API Key
              </label>
              <Input
                id="gate-api-key"
                size="sm"
                type="text"
                autoComplete="off"
                spellCheck={false}
                placeholder="bb603075..."
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                className="font-mono text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-muted-foreground" htmlFor="gate-api-secret">
                Gate API Secret
              </label>
              <Input
                id="gate-api-secret"
                size="sm"
                type="password"
                autoComplete="new-password"
                spellCheck={false}
                placeholder="••••••••••••••••••••"
                value={apiSecret}
                onChange={(e) => setApiSecret(e.target.value)}
                className="font-mono text-xs"
              />
            </div>

            {formError && (
              <Alert tone="destructive" variant="plain">
                <Alert.Description className="text-xs">{formError}</Alert.Description>
              </Alert>
            )}
            {formSuccess && (
              <Alert tone="success" variant="plain">
                <Alert.Icon>
                  <CheckCircle2Icon />
                </Alert.Icon>
                <Alert.Description className="text-xs">{formSuccess}</Alert.Description>
              </Alert>
            )}
          </Dialog.Body>

          <Dialog.Footer className="items-center justify-end gap-2">
            {submitting && (
              <SaveStatusBadge
                status="saving"
                isVi={isVi}
                scopeLabel="server"
                className="mr-auto"
              />
            )}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={submitting}
              onClick={() => onOpenChange(false)}
            >
              {isVi ? "Đóng" : "Close"}
            </Button>
            <Button type="submit" size="sm" loading={submitting}>
              {isVi ? "Kiểm tra & Lưu" : "Verify & Save"}
            </Button>
          </Dialog.Footer>
        </form>
      </Dialog.Content>
    </Dialog>
  );
}
