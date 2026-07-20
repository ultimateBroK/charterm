"use client";

import { useState } from "react";
import Link from "next/link";
import { MessageSquareIcon, RefreshCwIcon } from "lucide-react";

import { CalendarPanel } from "@/components/forex/calendar-panel";
import { DeskLoadingState } from "@/components/loaders/dot-matrix";
import { Button } from "@/components/ui/button";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskCalendarResponse } from "@/lib/desk";
import type { DeskCalendarScope } from "@/lib/desk/calendar";
import { fill, useI18n } from "@/lib/i18n";

import { DeskCard } from "./desk-card";
import { EmptyState } from "./empty-state";
import { PageHeader } from "./page-header";

export function CalendarPage() {
  const { t } = useI18n();
  const [scope, setScope] = useState<DeskCalendarScope>("next_24h");
  const { data, error, loading, refetch } = useDeskFetch<DeskCalendarResponse>(
    `/api/desk/calendar?scope=${scope}&limit=50`,
  );

  const scopes: { id: DeskCalendarScope; label: string }[] = [
    { id: "next_24h", label: t.calendar.next24h },
    { id: "today", label: t.calendar.today },
    { id: "tomorrow", label: t.calendar.tomorrow },
    { id: "upcoming_high", label: t.calendar.highImpact },
    { id: "week", label: t.calendar.week },
  ];

  return (
    <div>
      <PageHeader
        title={t.calendar.title}
        description={t.calendar.description}
        actions={
          <>
            <div className="flex flex-wrap gap-1">
              {scopes.map((s) => (
                <Button
                  key={s.id}
                  size="sm"
                  variant={scope === s.id ? "default" : "outline"}
                  className="h-8 text-xs"
                  onClick={() => setScope(s.id)}
                >
                  {s.label}
                </Button>
              ))}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={refetch}
              disabled={loading}
            >
              <RefreshCwIcon
                className={`size-3.5 ${loading ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline">{t.common.refresh}</span>
            </Button>
            <Button asChild size="sm" variant="secondary">
              <Link
                href={`/chat?q=${encodeURIComponent(`economic_calendar scope=${scope}`)}`}
              >
                <MessageSquareIcon className="size-3.5" />
                {t.common.chat}
              </Link>
            </Button>
          </>
        }
      />

      <DeskCard
        title={data?.scopeLabel ?? scope}
        description={
          data
            ? fill(t.calendar.eventsCount, {
                n: data.events.length,
                h: data.highImpactCount,
              })
            : undefined
        }
        bodyClassName="p-3 sm:p-4"
      >
        {error ? (
          <EmptyState title={t.calendar.error} description={error} />
        ) : loading && !data ? (
          <DeskLoadingState
            pattern="loading"
            label={t.calendar.loading}
            className="min-h-56 border-0 bg-transparent"
          />
        ) : data ? (
          <CalendarPanel
            variant="table"
            events={data.events}
            from={data.from}
            to={data.to}
            highImpactCount={data.highImpactCount}
            cached={data.cached}
            maxHeightClassName="max-h-[min(70vh,40rem)]"
          />
        ) : null}
      </DeskCard>
    </div>
  );
}
