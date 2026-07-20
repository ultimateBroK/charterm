"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function EmptyState({
  title,
  description,
  chatQuery,
  action,
  className,
}: {
  title: string;
  description?: string;
  chatQuery?: string;
  action?: ReactNode;
  className?: string;
}) {
  const { t } = useI18n();
  const href = chatQuery
    ? `/chat?q=${encodeURIComponent(chatQuery)}`
    : "/chat";

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-dashed border-border/60 bg-muted/20 px-6 py-12 text-center",
        className,
      )}
    >
      <p className="text-sm font-medium">{title}</p>
      {description ? (
        <p className="mt-1 max-w-sm text-xs text-muted-foreground">
          {description}
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        {action}
        <Button asChild variant="outline" size="sm">
          <Link href={href}>{t.empty.askInChat}</Link>
        </Button>
      </div>
    </div>
  );
}
