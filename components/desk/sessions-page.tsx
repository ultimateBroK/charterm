"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MessageSquareIcon, RefreshCwIcon } from "lucide-react";

import { DeskLoadingState } from "@/components/loaders/dot-matrix";
import { Button } from "@/components/ui/button";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { DeskSessionResponse } from "@/lib/desk";
import {
  FOREX_SESSIONS,
  ICT_KILLZONES,
  utcMinuteOfDay,
} from "@/lib/forex/sessions/definitions";
import { SILVER_BULLET_WINDOWS } from "@/lib/forex/sessions/silver-bullet";
import { DEFAULT_FOCUS_SYMBOL } from "@/lib/desk/defaults";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { DeskCard } from "./desk-card";
import { EmptyState } from "./empty-state";
import { PageHeader } from "./page-header";
import { SessionHero } from "./session-hero";
import { SessionTimeline } from "./session-timeline";
import {
  SessionWindowList,
  SilverBulletList,
} from "./session-window-list";

export function SessionsPage() {
  const { t } = useI18n();
  const { data, error, loading, refetch } =
    useDeskFetch<DeskSessionResponse>("/api/desk/session");

  // null until mount — same clock pattern as DualClock / SessionHero
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const minuteOfDay = utcMinuteOfDay(now ?? 0);

  return (
    <div className="flex flex-col space-y-2">
      <PageHeader
        title={t.sessions.title}
        description={t.sessions.description}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              className="h-8"
              onClick={refetch}
              disabled={loading}
            >
              <RefreshCwIcon
                className={cn("size-3.5", loading && "animate-spin")}
              />
              {t.common.refresh}
            </Button>
            <Button asChild size="sm" variant="secondary" className="h-8">
              <Link
                href={`/chat?q=${encodeURIComponent(
                  `${DEFAULT_FOCUS_SYMBOL} m15: forex_session includeSilverBullet`,
                )}`}
              >
                <MessageSquareIcon className="size-3.5" />
                <span className="hidden sm:inline">{t.common.chat} OHLC</span>
              </Link>
            </Button>
          </>
        }
      />

      {error ? (
        <EmptyState title={t.sessions.error} description={error} />
      ) : loading && !data ? (
        <DeskLoadingState
          pattern="radar"
          label={t.sessions.loading}
          className="min-h-48"
        />
      ) : (
        <div className="space-y-3">
          <SessionHero />

          <DeskCard
            flush
            title={t.sessions.dayMapTitle}
            description={t.sessions.dayMapDesc}
          >
            <SessionTimeline minuteOfDay={minuteOfDay} />
          </DeskCard>

          <div className="grid gap-3 lg:grid-cols-3">
            <DeskCard
              flush
              title={t.sessions.sessionsCard}
              description={t.sessions.sessionsCardDesc}
            >
              <SessionWindowList
                windows={FOREX_SESSIONS}
                minuteOfDay={minuteOfDay}
                accent="emerald"
              />
            </DeskCard>

            <DeskCard
              flush
              title={t.sessions.killzonesCard}
              description={t.sessions.killzonesCardDesc}
            >
              <SessionWindowList
                windows={ICT_KILLZONES}
                minuteOfDay={minuteOfDay}
                accent="amber"
              />
            </DeskCard>

            <DeskCard
              flush
              title={t.sessions.silverBulletCard}
              description={t.sessions.silverBulletDesc}
            >
              <SilverBulletList
                windows={SILVER_BULLET_WINDOWS}
                at={now ?? Date.now()}
              />
            </DeskCard>
          </div>

          <p className="pt-0.5 text-center text-[10px] text-muted-foreground/60">
            {t.sessions.footerNote}
          </p>
        </div>
      )}
    </div>
  );
}
