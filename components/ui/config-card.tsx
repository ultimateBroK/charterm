"use client";

import * as React from "react";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";

export type ConfigTone = "primary" | "info" | "bull" | "warn";

export interface ConfigStatusMessage {
  type: "success" | "error";
  message?: string;
  text?: string;
  details?: string;
}

export interface ConfigStatusBannerProps extends React.HTMLAttributes<HTMLDivElement> {
  status: ConfigStatusMessage | null;
}

export function ConfigStatusBanner({
  status,
  className,
  ...props
}: ConfigStatusBannerProps) {
  if (!status) return null;

  const isSuccess = status.type === "success";
  const mainText = status.message || status.text || "";

  return (
    <div
      role="status"
      className={cn(
        "p-3 rounded-xl border text-xs flex items-start gap-2.5 font-medium glass-surface transition-all duration-200 select-none",
        isSuccess
          ? "border-bull/30 text-bull bg-bull/10"
          : "border-bear/30 text-bear bg-bear/10",
        className,
      )}
      {...props}
    >
      {isSuccess ? (
        <CheckCircle2 className="size-4 shrink-0 mt-0.5" />
      ) : (
        <AlertCircle className="size-4 shrink-0 mt-0.5" />
      )}
      <div className="min-w-0">
        <p className="font-semibold leading-relaxed">{mainText}</p>
        {status.details && (
          <p className="text-[11px] opacity-90 mt-0.5 font-mono">{status.details}</p>
        )}
      </div>
    </div>
  );
}

export interface ConfigCardProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  title: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  iconTone?: ConfigTone;
  badge?: React.ReactNode;
  description?: React.ReactNode;
  enabled?: boolean;
  onEnabledChange?: (enabled: boolean) => void;
  toggleLabel?: React.ReactNode;
  headerAction?: React.ReactNode;
  status?: ConfigStatusMessage | null;
}

export function ConfigCard({
  title,
  icon: Icon,
  iconTone = "primary",
  badge,
  description,
  enabled,
  onEnabledChange,
  toggleLabel,
  headerAction,
  status,
  className,
  children,
  ...props
}: ConfigCardProps) {
  const iconToneClasses: Record<ConfigTone, string> = {
    primary: "text-primary bg-primary/10",
    info: "text-info bg-info/10",
    bull: "text-bull bg-bull/10",
    warn: "text-warn bg-warn/10",
  };

  return (
    <div
      data-slot="config-card"
      className={cn(
        "glass-surface border border-border rounded-2xl p-5 shadow-xs transition-all duration-300",
        className,
      )}
      {...props}
    >
      {/* Card Header & Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-4 border-b glass-hairline">
        <div className="flex items-start gap-2.5 min-w-0">
          {Icon && (
            <div
              className={cn(
                "glass-chip rounded-xl p-2.5 shrink-0 mt-0.5 border border-border/40",
                iconToneClasses[iconTone],
              )}
            >
              <Icon className="size-5" />
            </div>
          )}
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-foreground flex flex-wrap items-center gap-2">
              <span>{title}</span>
              {badge && (
                <span className="shrink-0">{badge}</span>
              )}
            </h3>
            {description && (
              <p className="text-xs text-muted-foreground mt-0.5">
                {description}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
          {headerAction}
          {onEnabledChange !== undefined && (
            <>
              {toggleLabel && (
                <span className="text-xs font-semibold text-muted-foreground select-none">
                  {toggleLabel}
                </span>
              )}
              <Switch
                checked={Boolean(enabled)}
                onCheckedChange={onEnabledChange}
              />
            </>
          )}
        </div>
      </div>

      {/* Optional Status Banner */}
      {status && (
        <div className="mt-4">
          <ConfigStatusBanner status={status} />
        </div>
      )}

      {/* Card Body */}
      {children}
    </div>
  );
}
