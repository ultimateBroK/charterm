"use client";

import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { InboxIcon, type LucideIcon } from "lucide-react";

import { Button } from "@/components/panelui/button";
import { Frame } from "@/components/panelui/frame";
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
    <Frame variant="band" className={cn("rounded-2xl", className)}>
      <Frame.Panel className="items-center justify-center rounded-xl px-6 py-10 text-center">
        <div className="size-10 rounded-xl bg-muted border border-border flex items-center justify-center text-muted-foreground mb-3">
          <Icon className="size-5" aria-hidden="true" />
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
            render={<Link to="/chat" search={search} />}
          >
            {t.empty.askInChat}
          </Button>
        </div>
      </Frame.Panel>
    </Frame>
  );
}
