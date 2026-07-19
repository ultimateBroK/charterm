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
  const { data, error, loading, refetch } =
    useDeskFetch<DeskSessionResponse>("/api/desk/session");

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const minuteOfDay = utcMinuteOfDay(now);

  return (
    <div>
      <PageHeader
        title="Sessions & Killzones"
        description="24h UTC map · dual clocks · progress · SB in America/New_York."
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
              Refresh
            </Button>
            <Button asChild size="sm" variant="secondary" className="h-8">
              <Link
                href={`/chat?q=${encodeURIComponent(
                  `${DEFAULT_FOCUS_SYMBOL} m15: forex_session includeSilverBullet`,
                )}`}
              >
                <MessageSquareIcon className="size-3.5" />
                <span className="hidden sm:inline">Chat OHLC</span>
              </Link>
            </Button>
          </>
        }
      />

      {error ? (
        <EmptyState title="Session error" description={error} />
      ) : loading && !data ? (
        <DeskLoadingState
          pattern="radar"
          label="Loading sessions…"
          className="min-h-48"
        />
      ) : (
        <div className="space-y-3">
          {/* Unified status strip — clocks + session/KZ/SB in one band */}
          <SessionHero />

          {/* 24h timeline */}
          <DeskCard
            flush
            title="UTC day map"
            description="White needle = now · hour axis UTC + UTC+7 below"
          >
            <SessionTimeline minuteOfDay={minuteOfDay} />
          </DeskCard>

          {/* Three columns of windows */}
          <div className="grid gap-3 lg:grid-cols-3">
            <DeskCard
              flush
              title="Sessions"
              description="Fixed UTC · dual labels"
            >
              <SessionWindowList
                windows={FOREX_SESSIONS}
                minuteOfDay={minuteOfDay}
                accent="emerald"
              />
            </DeskCard>

            <DeskCard
              flush
              title="Killzones"
              description="ICT · fixed UTC"
            >
              <SessionWindowList
                windows={ICT_KILLZONES}
                minuteOfDay={minuteOfDay}
                accent="amber"
              />
            </DeskCard>

            <DeskCard
              flush
              title="Silver Bullet"
              description="America/New_York · DST-aware"
            >
              <SilverBulletList
                windows={SILVER_BULLET_WINDOWS}
                at={now}
              />
            </DeskCard>
          </div>

          <p className="text-center text-[10px] text-muted-foreground/70">
            Session & KZ clocks are UTC-fixed · Silver Bullet uses NY local time
            · Display also shows UTC+7
          </p>
        </div>
      )}
    </div>
  );
}
