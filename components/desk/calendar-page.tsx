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

import { DeskCard } from "./desk-card";
import { EmptyState } from "./empty-state";
import { PageHeader } from "./page-header";

const SCOPES: { id: DeskCalendarScope; label: string }[] = [
  { id: "next_24h", label: "Next 24h" },
  { id: "today", label: "Today" },
  { id: "tomorrow", label: "Tomorrow" },
  { id: "upcoming_high", label: "High impact" },
  { id: "week", label: "Week" },
];

export function CalendarPage() {
  const [scope, setScope] = useState<DeskCalendarScope>("next_24h");
  const { data, error, loading, refetch } = useDeskFetch<DeskCalendarResponse>(
    `/api/desk/calendar?scope=${scope}&limit=50`,
  );

  return (
    <div>
      <PageHeader
        title="Economic Calendar"
        description="Columns: Actual · Forecast · Previous · Forex Factory (UTC)."
        actions={
          <>
            <div className="flex flex-wrap gap-1">
              {SCOPES.map((s) => (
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
            </Button>
            <Button asChild size="sm" variant="secondary">
              <Link
                href={`/chat?q=${encodeURIComponent(`economic_calendar scope=${scope}`)}`}
              >
                <MessageSquareIcon className="size-3.5" />
                Chat
              </Link>
            </Button>
          </>
        }
      />

      <DeskCard
        title={data?.scopeLabel ?? scope}
        description={
          data
            ? `${data.events.length} events · ${data.highImpactCount} high`
            : undefined
        }
        bodyClassName="p-3 sm:p-4"
      >
        {error ? (
          <EmptyState title="Calendar error" description={error} />
        ) : loading && !data ? (
          <DeskLoadingState
            pattern="loading"
            label="Loading calendar…"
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
