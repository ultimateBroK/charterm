"use client";

import { useEffect, useEffectEvent, useId, useRef, useState, type SyntheticEvent } from "react";
import { ChevronDownIcon, KeyRoundIcon } from "lucide-react";
import { Button } from "@/components/panelui/button";
import { CollapsibleContent } from "@/components/panelui/collapsible-motion";
import { Dialog } from "@/components/panelui/dialog";
import { Input } from "@/components/panelui/input";
import { SETTINGS_OPTION } from "@/components/settings/settings-styles";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import type { ProprConfigStatus, ProprEnvironment } from "@/lib/propr/types";

type ProprConfigProps = {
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
  ...props
}: ProprConfigProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { locale } = useI18n();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <Dialog.Content size="md" variant="plain">
        <Dialog.Header title={locale === "vi" ? "Kết nối Propr.xyz" : "Connect Propr.xyz"} />
        <ProprConfigForm {...props} inDialog onClose={() => onOpenChange(false)} />
      </Dialog.Content>
    </Dialog>
  );
}

/** Settings already owns a sheet, so keep the editor in the current focus scope. */
export function ProprConfigSection(props: ProprConfigProps) {
  const { locale } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const [saving, setSaving] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const id = useId();
  const status = props.configStatus;

  return (
    <div>
      <button
        ref={toggle}
        type="button"
        aria-expanded={expanded}
        aria-controls={id}
        disabled={saving}
        className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-xs hover:bg-muted/50 focus-visible:outline-ring"
        onClick={() => setExpanded(!expanded)}
      >
        <KeyRoundIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="shrink-0 font-semibold">Propr API</span>
        <span className="ml-auto truncate text-muted-foreground">
          {status?.configured
            ? `${status.env.toUpperCase()} (${status.apiKeyPreview ?? status.source})`
            : locale === "vi" ? "Kết nối" : "Connect"}
        </span>
        <ChevronDownIcon aria-hidden className={cn("size-4 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none", expanded && "rotate-180")} />
      </button>
      <CollapsibleContent open={expanded} fast>
        <div id={id}>
          <ProprConfigForm
            {...props}
            onSave={async (input) => {
              setSaving(true);
              try {
                return await props.onSave(input);
              } finally {
                setSaving(false);
              }
            }}
            onClose={() => {
              setExpanded(false);
              toggle.current?.focus();
            }}
          />
        </div>
      </CollapsibleContent>
    </div>
  );
}

function ProprConfigForm({
  configStatus,
  onSave,
  onClose,
  inDialog = false,
}: ProprConfigProps & { onClose: () => void; inDialog?: boolean }) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const id = useId();
  const [apiKey, setApiKey] = useState("");
  const [builderCode, setBuilderCode] = useState("");
  const [selectedEnv, setSelectedEnv] = useState<ProprEnvironment>();
  const env = selectedEnv ?? configStatus?.env ?? "live";
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const closeAfterSave = useEffectEvent(onClose);
  useEffect(() => {
    if (!saved) return;
    const timeout = window.setTimeout(() => closeAfterSave(), 650);
    return () => window.clearTimeout(timeout);
  }, [saved]);

  const handleSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting || saved) return;
    setFormError(null);
    if (apiKey.trim().length < 12) {
      setFormError(isVi ? "Nhập khóa API Propr hợp lệ." : "Enter a valid Propr API key.");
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
      setApiKey("");
      setBuilderCode("");
      setSaved(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : isVi ? "Không lưu được cấu hình." : "Could not save settings.");
    } finally {
      setSubmitting(false);
    }
  };

  const Body = inDialog ? Dialog.Body : "div";
  const Footer = inDialog ? Dialog.Footer : "div";
  return (
    <form onSubmit={handleSubmit} className={inDialog ? "contents" : "space-y-2 px-2 pb-2"}>
      <Body className="space-y-3 py-1 text-xs">
        <p className="leading-relaxed text-muted-foreground">
          {isVi
            ? "Charterm lưu khóa trên máy chủ. Thao tác này chỉ kiểm tra kết nối, không đặt lệnh."
            : "Charterm stores the key on the server. Verification checks the connection without placing orders."}
        </p>
        {configStatus?.configured && (
          <p className="break-words text-muted-foreground">
            {isVi ? "Đang dùng" : "Current"}: {configStatus.env.toUpperCase()} ({configStatus.source === "env" ? ".env" : "Server"})
            {inDialog && configStatus.apiKeyPreview && `, ${configStatus.apiKeyPreview}`}
            {configStatus.builderCodePreview && `, ${configStatus.builderCodePreview}`}
          </p>
        )}
        <fieldset disabled={submitting || saved} className="min-w-0 space-y-3">
          <legend className="font-medium">{isVi ? "Môi trường" : "Environment"}</legend>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2">
            {(["live", "beta"] as const).map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={env === item}
                onClick={() => setSelectedEnv(item)}
                className={cn(
                  "min-w-0 cursor-pointer px-2 py-2 text-left focus-visible:outline-ring",
                  SETTINGS_OPTION,
                )}
              >
                <span className="block font-mono uppercase">{item}</span>
                <span className="text-micro text-muted-foreground [overflow-wrap:anywhere]">
                  {item === "live" ? "api.propr.xyz" : "api.beta.propr.xyz"}
                </span>
              </button>
            ))}
          </div>
          <div className="space-y-1.5">
            <label htmlFor={id + "-key"} className="font-medium">{isVi ? "Khóa API" : "API key"}</label>
            <Input
              id={id + "-key"}
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={env === "beta" ? "pk_beta_..." : "pk_live_..."}
              autoComplete="off"
              className="font-mono text-xs"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor={id + "-builder"} className="font-medium">
              Builder Code ({isVi ? "tùy chọn" : "optional"})
            </label>
            <Input
              id={id + "-builder"}
              type="text"
              value={builderCode}
              onChange={(e) => setBuilderCode(e.target.value)}
              placeholder={configStatus?.builderCodePreview ?? "builder_..."}
              autoComplete="off"
              className="font-mono text-xs"
            />
          </div>
        </fieldset>
        <p role="status" className={cn("min-h-4 break-words", formError ? "text-destructive" : submitting ? "text-muted-foreground" : "text-primary")}>
          {formError ??
            (submitting
              ? isVi
                ? "Đang xác thực và lưu lên máy chủ..."
                : "Verifying and saving to server..."
              : saved
                ? isVi
                  ? "Đã xác thực và lưu."
                  : "Verified and saved."
                : null)}
        </p>
      </Body>
      <Footer className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={submitting}>
          {isVi ? "Hủy" : "Cancel"}
        </Button>
        <Button type="submit" size="sm" loading={submitting} disabled={saved}>
          {isVi ? "Kiểm tra và lưu" : "Verify and save"}
        </Button>
      </Footer>
    </form>
  );
}
