"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Alert } from "@/components/panelui/alert";
import { Frame } from "@/components/panelui/frame";
import {
  FROSTED_PANEL_CHROME,
  FROSTED_PANEL_SUBCARD,
} from "@/components/panelui/frosted-surface";
import { Switch } from "@/components/panelui/switch";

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
    <Alert
      tone={isSuccess ? "success" : "destructive"}
      variant="plain"
      className={cn("select-none", className)}
      {...props}
    >
      <Alert.Icon />
      <Alert.Title className="text-xs font-semibold">{mainText}</Alert.Title>
      {status.details ? (
        <Alert.Description className="text-[11px] font-mono">
          {status.details}
        </Alert.Description>
      ) : null}
    </Alert>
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
  panelClassName?: string;
}

const ICON_TONE_CLASSES: Record<ConfigTone, string> = {
  primary: "text-primary bg-primary/10",
  info: "text-info bg-info/10",
  bull: "text-bull bg-bull/10",
  warn: "text-warn bg-warn/10",
};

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
  panelClassName,
  className,
  children,
  ...props
}: ConfigCardProps) {
  return (
    <Frame
      variant="default"
      data-config-card=""
      className={cn("rounded-2xl flex flex-col min-h-0", className)}
      {...props}
    >
      <Frame.Header className="px-4 py-3 shrink-0">
        <div className="flex items-start gap-2.5 min-w-0">
          {Icon && (
            <div
              className={cn(
                "rounded-xl p-2 shrink-0 mt-0.5 border border-border",
                ICON_TONE_CLASSES[iconTone],
              )}
            >
              <Icon className="size-4" />
            </div>
          )}
          <div className="min-w-0">
            <Frame.Title className="text-sm font-semibold text-foreground flex flex-wrap items-center gap-2 leading-snug">
              <span>{title}</span>
              {badge ? <span className="shrink-0">{badge}</span> : null}
            </Frame.Title>
            {description ? (
              <Frame.Description className="text-xs mt-1 leading-relaxed">
                {description}
              </Frame.Description>
            ) : null}
          </div>
        </div>
        <Frame.Action className="flex items-center gap-2.5 shrink-0">
          {headerAction}
          {onEnabledChange !== undefined && (
            <>
              {toggleLabel && (
                <span className="text-xs font-medium text-muted-foreground select-none whitespace-nowrap">
                  {toggleLabel}
                </span>
              )}
              <Switch
                checked={Boolean(enabled)}
                onCheckedChange={onEnabledChange}
                label={typeof title === "string" ? title : "Toggle setting"}
              />
            </>
          )}
        </Frame.Action>
      </Frame.Header>

      <Frame.Panel className={cn("flex-1 min-h-0 flex flex-col divide-y-0 rounded-t-2xl p-4 sm:p-5", panelClassName)}>
        {status && (
          <div className="mb-4 shrink-0">
            <ConfigStatusBanner status={status} />
          </div>
        )}
        {children}
      </Frame.Panel>
    </Frame>
  );
}

export interface ConfigSubPanelProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  title?: React.ReactNode;
  headerRight?: React.ReactNode;
  headerClassName?: string;
  bodyClassName?: string;
}

/**
 * Shared nested sub-card inside ConfigCard / Settings panels so every grouped
 * control block shares uniform frosted luminance and hairline border tokens.
 */
export function ConfigSubPanel({
  title,
  headerRight,
  headerClassName,
  bodyClassName,
  className,
  children,
  ...props
}: ConfigSubPanelProps) {
  const hasHeader = Boolean(title || headerRight);
  return (
    <div
      data-slot="config-subpanel"
      className={cn("rounded-xl overflow-hidden", FROSTED_PANEL_SUBCARD, className)}
      {...props}
    >
      {hasHeader && (
        <div
          data-slot="config-subpanel-header"
          className={cn(
            "px-3 py-2 border-b border-border/75 flex flex-wrap items-center justify-between gap-2",
            FROSTED_PANEL_CHROME,
            headerClassName,
          )}
        >
          <div className="text-xs font-semibold text-foreground flex items-center gap-1.5 min-w-0">
            {title}
          </div>
          {headerRight ? <div className="shrink-0">{headerRight}</div> : null}
        </div>
      )}
      <div className={cn(hasHeader ? "p-2.5" : "p-3", bodyClassName)}>{children}</div>
    </div>
  );
}
