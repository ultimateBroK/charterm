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
    <div className="flex flex-col md:flex-1 md:min-h-0 md:h-full gap-2.5">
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
                    size="sm"
                    aria-pressed={cal.scope === s.id}
                    onClick={() => cal.setScope(s.id)}
                    className="px-3 text-xs font-semibold touch-manipulation"
                  >
                    {s.label}
                  </Button>
                ))}
              </ButtonGroup>

              <ButtonGroup aria-label={t.common.refresh}>
                <Button
                  variant="outline"
                  size="sm"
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
                  size="sm"
                  variant="outline"
                  render={
                    <Link
                      to="/chat"
                      search={{ q: `market_calendar scope=${cal.scope}` }}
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

      <div className="grid grid-cols-1 lg:grid-cols-[348px_minmax(0,1fr)] xl:grid-cols-[376px_minmax(0,1fr)] md:flex-1 md:min-h-0 gap-3">
        <aside className="lg:overflow-y-auto scrollbar-thin pr-0.5">
          <MacroCatalystSidebarSection cal={cal} />
        </aside>
        <MacroCalendarDock cal={cal} />
      </div>
    </div>
  );
}
