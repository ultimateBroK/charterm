"use client";

import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ClipboardListIcon, MessageSquareIcon, RefreshCwIcon } from "lucide-react";

import {
  MacroCalendarDock,
  MacroCatalystSidebarSection,
} from "@/components/desk/macro-calendar-dock";
import { useMacroCalendar } from "@/components/desk/use-macro-calendar";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Spinner } from "@/components/panelui/spinner";
import { Sheet } from "@/components/panelui/sheet";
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
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const cal = useMacroCalendar({ refreshKey, nowMs });
  const [briefingOpen, setBriefingOpen] = useState(false);

  const scopes: { id: DeskCalendarScope; label: string }[] = [
    { id: "today", label: t.calendar.today },
    { id: "tomorrow", label: t.calendar.tomorrow },
    { id: "upcoming_high", label: t.calendar.highImpact },
    { id: "week", label: t.calendar.week },
  ];

  return (
    <div
      data-amoled-cards="true"
      className="flex flex-col flex-1 min-h-0 h-full overflow-hidden gap-2 md:gap-2.5"
    >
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
                  {cal.loading ? (
                    <Spinner variant="dither" size="sm" aria-hidden="true" role={undefined} />
                  ) : (
                    <RefreshCwIcon className="size-3.5" aria-hidden />
                  )}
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

      <div className="flex flex-col flex-1 min-h-0 lg:grid lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[336px_minmax(0,1fr)] gap-2">
        <aside className="hidden lg:block lg:overflow-y-auto scrollbar-thin pb-1">
          <MacroCatalystSidebarSection cal={cal} />
        </aside>
        <MacroCalendarDock
          cal={cal}
          headerActions={
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setBriefingOpen(true)}
              aria-label={isVi ? "Tâm điểm" : "Briefing"}
              title={isVi ? "Tóm tắt sự kiện" : "Event summary"}
              className="lg:hidden h-8 gap-1.5 rounded-full bg-foreground/[0.05] max-sm:size-[36px] max-sm:p-0 sm:px-3 text-xs font-semibold shrink-0 touch-manipulation hover:bg-foreground/[0.09]"
            >
              <ClipboardListIcon className="size-3.5" aria-hidden />
              <span className="hidden md:inline">{isVi ? "Tâm điểm" : "Briefing"}</span>
            </Button>
          }
        />
      </div>

      <Sheet side="bottom" open={briefingOpen} onOpenChange={setBriefingOpen}>
        <Sheet.Content className="max-h-[82dvh] lg:hidden">
          <Sheet.Header
            title={isVi ? "Tóm tắt sự kiện" : "Event summary"}
          />
          <Sheet.Body className="px-3 pb-4">
            <MacroCatalystSidebarSection cal={cal} />
          </Sheet.Body>
        </Sheet.Content>
      </Sheet>
    </div>
  );
}
