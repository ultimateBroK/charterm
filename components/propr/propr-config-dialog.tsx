"use client";

import { useState, type SyntheticEvent } from "react";
import { CheckCircle2Icon, KeyRoundIcon, ShieldAlertIcon } from "lucide-react";
import { Alert } from "@/components/panelui/alert";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Dialog } from "@/components/panelui/dialog";
import { Input } from "@/components/panelui/input";
import {
  FROSTED_PANEL_CARD_ACTIVE,
  FROSTED_PANEL_CARD_INTERACTIVE,
  FROSTED_PANEL_SUBCARD,
} from "@/components/panelui/frosted-surface";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import type { ProprConfigStatus, ProprEnvironment } from "@/lib/propr/types";

type ProprConfigDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  configStatus: ProprConfigStatus | null;
  onSave: (input: {
    apiKey: string;
    builderCode?: string;
    env?: ProprEnvironment;
    testConnection?: boolean;
  }) => Promise<unknown>;
};

export function ProprConfigDialog({
  open,
  onOpenChange,
  configStatus,
  onSave,
}: ProprConfigDialogProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [apiKey, setApiKey] = useState("");
  const [builderCode, setBuilderCode] = useState("");
  const [env, setEnv] = useState<ProprEnvironment>(configStatus?.env ?? "live");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (apiKey.trim().length < 12) {
      setFormError(
        isVi
          ? "Vui lòng nhập Propr API Key hợp lệ (bắt đầu bằng pk_live_ hoặc pk_beta_)."
          : "Please enter a valid Propr API Key (starting with pk_live_ or pk_beta_).",
      );
      return;
    }

    setSubmitting(true);
    try {
      await onSave({
        apiKey: apiKey.trim(),
        builderCode: builderCode.trim() || undefined,
        env,
        testConnection: true,
      });
      setFormSuccess(
        isVi
          ? `Xác thực Propr ${env.toUpperCase()} API thành công và đã lưu an toàn trên server.`
          : `Propr ${env.toUpperCase()} API verified and saved securely on server.`,
      );
      setApiKey("");
      setBuilderCode("");
      window.setTimeout(() => onOpenChange(false), 650);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save Propr config");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <Dialog.Content size="md" variant="plain">
        <Dialog.Header
          title={isVi ? "Kết Nối Cổng Propr.xyz (Live / Beta)" : "Propr.xyz API Gateway (Live / Beta)"}
          description={
            isVi
              ? "API Key và Builder Code chỉ lưu trên server (data/propr/, quyền 0600) và không bao giờ gửi xuống trình duyệt."
              : "API Key and Builder Code stay strictly on the server (data/propr/, mode 0600) and are never exposed to the browser."
          }
        />
        <form onSubmit={handleSubmit} className="contents">
          <Dialog.Body className="space-y-3 py-1">
            <div className={cn("flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs", FROSTED_PANEL_SUBCARD)}>
              <div className="flex items-center gap-2 min-w-0">
                <KeyRoundIcon className="size-3.5 text-muted-foreground shrink-0" />
                <span className="text-muted-foreground">
                  {isVi ? "API Key:" : "API Key:"}
                </span>
                <span className="font-mono text-foreground truncate">
                  {configStatus?.apiKeyPreview ?? (isVi ? "Chưa cấu hình" : "Not configured")}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {configStatus?.builderCodePreview && (
                  <Badge size="sm" variant="secondary">
                    {configStatus.builderCodePreview}
                  </Badge>
                )}
                <Badge
                  size="sm"
                  variant={configStatus?.configured ? "success" : "warning"}
                  dot={configStatus?.configured}
                >
                  {configStatus?.configured
                    ? `${configStatus.env.toUpperCase()} · ${configStatus.source === "env" ? ".env" : "Server"}`
                    : isVi
                      ? "Chưa kết nối"
                      : "Disconnected"}
                </Badge>
              </div>
            </div>

            <Alert tone="info" variant="plain">
              <Alert.Icon>
                <ShieldAlertIcon />
              </Alert.Icon>
              <Alert.Title className="text-xs">
                {isVi ? "Chế độ chỉ theo dõi (Read-Only Monitoring)" : "Read-Only Monitoring Mode"}
              </Alert.Title>
              <Alert.Description className="text-xs">
                {isVi
                  ? "Charterm chỉ đọc dữ liệu tài khoản, vị thế, lịch sử lệnh và luật quỹ Propr (không đặt/hủy lệnh). Mọi route đều khóa bởi localhost / LAN PIN."
                  : "Charterm only reads Propr account, positions, trade history, and drawdown rules (no order placement). All routes require localhost or LAN PIN."}
              </Alert.Description>
            </Alert>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                {isVi ? "Môi trường" : "Environment"}
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(["live", "beta"] as const).map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setEnv(item)}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-left text-xs transition-colors",
                      env === item
                        ? FROSTED_PANEL_CARD_ACTIVE
                        : cn(FROSTED_PANEL_CARD_INTERACTIVE, "text-muted-foreground hover:text-foreground"),
                    )}
                  >
                    <div className="font-mono uppercase">{item}</div>
                    <div className="text-[11px] opacity-70 truncate">
                      {item === "live" ? "api.propr.xyz/v1" : "api.beta.propr.xyz/v1"}
                    </div>
                    <div className="text-[10px] opacity-60 truncate">
                      {item === "live" ? "app.propr.xyz · Production" : "app.beta.propr.xyz · Testing"}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Propr API Key (`X-API-Key`)
              </label>
              <Input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={env === "beta" ? "pk_beta_..." : "pk_live_..."}
                autoComplete="off"
                className="font-mono text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Builder Code (`X-Builder-Code`, {isVi ? "tùy chọn — khuyên dùng" : "optional — recommended"})
              </label>
              <Input
                type="text"
                value={builderCode}
                onChange={(e) => setBuilderCode(e.target.value)}
                placeholder={configStatus?.builderCodePreview ?? "builder_..."}
                autoComplete="off"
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

          <Dialog.Footer>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              {isVi ? "Đóng" : "Cancel"}
            </Button>
            <Button type="submit" size="sm" disabled={submitting}>
              {submitting
                ? isVi
                  ? "Đang xác thực..."
                  : "Verifying..."
                : isVi
                  ? "Xác thực & Lưu"
                  : "Verify & Save"}
            </Button>
          </Dialog.Footer>
        </form>
      </Dialog.Content>
    </Dialog>
  );
}
