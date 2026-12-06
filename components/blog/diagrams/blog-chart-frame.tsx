"use client";

import type { ComponentType, ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { AlertTone } from "@/components/panelui/alert";
import { Badge, type BadgeVariant } from "@/components/panelui/badge";
import { Card } from "@/components/panelui/card";
import { Frame } from "@/components/panelui/frame";
import { Stat } from "@/components/panelui/stat";

export type BlogChartTone = "primary" | "info" | "success" | "warning" | "destructive";

export const BLOG_CHART_TONE_META: Record<
  BlogChartTone,
  {
    iconClass: string;
    textClass: string;
    badgeVariant: BadgeVariant;
    alertTone: AlertTone;
    accentSurface: string;
  }
> = {
  primary: {
    iconClass: "text-primary",
    textClass: "text-primary",
    badgeVariant: "success",
    alertTone: "info",
    accentSurface: "border-primary/25 bg-primary/5",
  },
  info: {
    iconClass: "text-info",
    textClass: "text-info",
    badgeVariant: "info",
    alertTone: "info",
    accentSurface: "border-info/25 bg-info/5",
  },
  success: {
    iconClass: "text-success",
    textClass: "text-success",
    badgeVariant: "success",
    alertTone: "success",
    accentSurface: "border-success/25 bg-success/5",
  },
  warning: {
    iconClass: "text-warning",
    textClass: "text-warning",
    badgeVariant: "warning",
    alertTone: "warning",
    accentSurface: "border-warning/25 bg-warning/5",
  },
  destructive: {
    iconClass: "text-destructive",
    textClass: "text-destructive",
    badgeVariant: "destructive",
    alertTone: "destructive",
    accentSurface: "border-destructive/25 bg-destructive/5",
  },
};

interface BlogChartFrameProps {
  title: string;
  description?: string;
  icon: ComponentType<{ className?: string }>;
  badge?: string;
  tone?: BlogChartTone;
  headerAction?: ReactNode;
  footer?: ReactNode;
  panelClassName?: string;
  className?: string;
  children: ReactNode;
}

export function BlogChartFrame({
  title,
  description,
  icon: Icon,
  badge,
  tone = "primary",
  headerAction,
  footer,
  panelClassName,
  className,
  children,
}: BlogChartFrameProps) {
  const meta = BLOG_CHART_TONE_META[tone];

  return (
    <Frame variant="band" className={cn("my-4", className)}>
      <Frame.Header>
        <Frame.Title className="flex items-center gap-2 text-xs sm:text-sm font-mono font-semibold">
          <Icon className={cn("size-4 shrink-0", meta.iconClass)} />
          <span>{title}</span>
        </Frame.Title>
        {description && (
          <Frame.Description className="text-xs">{description}</Frame.Description>
        )}
        {(headerAction || badge) && (
          <Frame.Action>
            {headerAction ?? (
              <Badge variant={meta.badgeVariant} dot size="sm" className="font-mono">
                {badge}
              </Badge>
            )}
          </Frame.Action>
        )}
      </Frame.Header>

      <Frame.Panel className={cn("p-3.5 sm:p-4 space-y-3", panelClassName)}>
        {children}
      </Frame.Panel>

      {footer && (
        <Frame.Footer className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-micro font-mono text-muted-foreground">
          {footer}
        </Frame.Footer>
      )}
    </Frame>
  );
}

interface BlogChartStatCardProps {
  label: string;
  value: ReactNode;
  unit?: string;
  hint?: string;
  tone?: BlogChartTone;
  className?: string;
}

export function BlogChartStatCard({
  label,
  value,
  unit,
  hint,
  tone,
  className,
}: BlogChartStatCardProps) {
  const meta = tone ? BLOG_CHART_TONE_META[tone] : null;

  return (
    <Card
      size="sm"
      className={cn(
        "p-3 shadow-none",
        meta ? meta.accentSurface : "bg-muted/25 border-border-subtle",
        className,
      )}
    >
      <Stat>
        <Stat.Content>
          <Stat.Label className="text-micro font-mono">{label}</Stat.Label>
          <Stat.Value
            size="sm"
            className={cn("font-mono", meta ? meta.textClass : "text-foreground")}
          >
            {value}
            {unit && <Stat.Unit>{unit}</Stat.Unit>}
          </Stat.Value>
          {hint && (
            <p className="text-[11px] text-muted-foreground leading-snug pt-0.5">
              {hint}
            </p>
          )}
        </Stat.Content>
      </Stat>
    </Card>
  );
}
