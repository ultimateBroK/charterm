"use client";

import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { InboxIcon, type LucideIcon } from "lucide-react";

import { Button } from "@/components/panelui/button";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function EmptyState({
  title,
  description,
  chatQuery,
  icon: Icon = InboxIcon,
  action,
  className,
}: {
  title: string;
  description?: string;
  chatQuery?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  className?: string;
}) {
  const { t } = useI18n();
  const search = chatQuery ? { q: chatQuery } : undefined;

  return (
    <div
      className={cn(
        "surface-card flex flex-col items-center justify-center rounded-2xl border border-border/70 bg-card/60 px-6 py-10 text-center shadow-xs",
        className,
      )}
    >
      <div className="size-10 rounded-xl bg-muted/60 border border-border/60 flex items-center justify-center text-muted-foreground mb-3 shadow-xs">
        <Icon className="size-5" />
      </div>
      <p className="text-sm font-semibold tracking-tight text-foreground">{title}</p>
      {description ? (
        <p className="mt-1 max-w-sm text-xs text-muted-foreground leading-relaxed">
          {description}
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        {action}
        <Button
          variant="outline"
          size="sm"
          className="h-8 text-xs font-medium"
          render={<Link to="/chat" search={search} />}
        >
          {t.empty.askInChat}
        </Button>
      </div>
    </div>
  );
}
