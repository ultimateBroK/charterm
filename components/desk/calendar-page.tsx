"use client";

import { Link } from "@tanstack/react-router";
import { MessageSquareIcon, RefreshCwIcon } from "lucide-react";

import {
  MacroCalendarDock,
  MacroCatalystSidebarSection,
} from "@/components/desk/macro-calendar-dock";
import { useMacroCalendar } from "@/components/desk/use-macro-calendar";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import type { DeskCalendarScope } from "@/lib/desk/calendar";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { PageHeader } from "./page-header";

export function CalendarPage({
  showHeader = false,
  refreshKey,
  nowMs,
}: {
  showHeader?: boolean;
  refreshKey?: number;
  nowMs?: number | null;
} = {}) {
  const { t } = useI18n();
  const cal = useMacroCalendar({ refreshKey, nowMs });

  const scopes: { id: DeskCalendarScope; label: string }[] = [
    { id: "today", label: t.calendar.today },
    { id: "tomorrow", label: t.calendar.tomorrow },
    { id: "upcoming_high", label: t.calendar.highImpact },
    { id: "week", label: t.calendar.week },
  ];

  return (
    <div className="flex flex-col md:flex-1 md:min-h-0 md:h-full gap-1.5">
      {showHeader ? (
        <PageHeader
          title={t.calendar.title}
          description={t.calendar.description}
          actions={
            <>
              <ButtonGroup
                aria-label={t.calendar.title}
                className="max-w-full flex-wrap"
              >
                {scopes.map((s) => (
                  <Button
                    key={s.id}
                    variant="ghost"
                    size="xs"
                    aria-pressed={cal.scope === s.id}
                    onClick={() => cal.setScope(s.id)}
                    className="h-7 px-2 text-[11px] font-semibold touch-manipulation sm:px-2.5"
                  >
                    {s.label}
                  </Button>
                ))}
              </ButtonGroup>

              <ButtonGroup aria-label={t.common.refresh}>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={cal.refetch}
                  disabled={cal.loading}
                >
                  <RefreshCwIcon
                    className={cn("size-3.5", cal.loading && "animate-spin")}
                    aria-hidden
                  />
                  <span className="hidden sm:inline">{t.common.refresh}</span>
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  render={
                    <Link
                      to="/chat"
                      search={{ q: `economic_calendar scope=${cal.scope}` }}
                    />
                  }
                >
                  <MessageSquareIcon className="size-3.5" />
                  <span className="hidden sm:inline">{t.common.chat}</span>
                </Button>
              </ButtonGroup>
            </>
          }
        />
      ) : null}

      <div className="rounded-2xl border border-border/75 bg-background overflow-hidden grid grid-cols-1 lg:grid-cols-[312px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)] md:flex-1 md:min-h-0 divide-y lg:divide-y-0 lg:divide-x divide-border/60">
        <aside className="lg:overflow-y-auto scrollbar-thin">
          <MacroCatalystSidebarSection cal={cal} />
        </aside>
        <MacroCalendarDock cal={cal} />
      </div>
    </div>
  );
}
