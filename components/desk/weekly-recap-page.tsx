"use client";

import Link from "next/link";
import {
  ArrowDownRightIcon,
  ArrowUpRightIcon,
  CalendarClockIcon,
  MessageSquareIcon,
  NewspaperIcon,
  RefreshCwIcon,
} from "lucide-react";

import { DeskLoadingState } from "@/components/loaders/dot-matrix";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/desk/empty-state";
import { PageHeader } from "@/components/desk/page-header";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { WeeklyRecap } from "@/lib/desk";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const AUTO_REFRESH_MS = 5 * 60_000; // 5 phút — tự động cập nhật khi mở trang

function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    const p = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(d);
    return `${p.find((x) => x.type === "day")?.value}/${p.find((x) => x.type === "month")?.value} ${p.find((x) => x.type === "hour")?.value}:${p.find((x) => x.type === "minute")?.value} UTC+7`;
  } catch {
    return iso;
  }
}

function TrendBadge({ label }: { label: string }) {
  const map: Record<string, { cls: string; txt: string }> = {
    bullish: { cls: "bg-bull/15 text-bull", txt: "Bullish ▲" },
    bearish: { cls: "bg-bear/15 text-bear", txt: "Bearish ▼" },
    sideways: { cls: "bg-muted/60 text-muted-foreground", txt: "Sideways →" },
  };
  const item = map[label] ?? map.sideways!;
  return (
    <Badge variant="outline" className={cn("border-transparent", item.cls)}>
      {item.txt}
    </Badge>
  );
}

function ImpactBadge({ impact }: { impact: string }) {
  const cls =
    impact === "high"
      ? "bg-bear/15 text-bear"
      : impact === "medium"
        ? "bg-amber-500/15 text-amber-500"
        : "bg-muted/60 text-muted-foreground";
  return (
    <Badge variant="outline" className={cn("border-transparent", cls)}>
      {impact === "high" ? "HIGH" : impact === "medium" ? "MED" : impact.toUpperCase()}
    </Badge>
  );
}

export function WeeklyRecapPage() {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";

  const { data, error, loading, refetch } = useDeskFetch<WeeklyRecap>(
    "/api/desk/weekly-recap",
    { refreshIntervalMs: AUTO_REFRESH_MS },
  );

  const statusLabel = data
    ? data.marketClosed
      ? isVi
        ? "Thị trường đã đóng cửa"
        : "Market closed"
      : isVi
        ? "Thị trường đang mở — bản tạm thời"
        : "Market open — draft recap"
    : "";

  return (
    <div className="flex flex-col gap-2 sm:gap-2.5">
      <PageHeader
        title={isVi ? "Tổng kết tuần giao dịch" : "Weekly Market Recap"}
        description={
          isVi
            ? "Tự động tổng hợp tin tức, sự kiện kinh tế, số liệu báo cáo và diễn biến kỹ thuật khi thị trường đóng cửa (17:00 NY thứ Sáu). Cập nhật 5 phút một lần khi mở trang."
            : "Auto-aggregates news, economic events, reported figures and technical action after the weekly close (Fri 17:00 NY). Refreshes every 5 minutes while open."
        }
        actions={
          <>
            {data ? (
              <span
                className={cn(
                  "glass-chip hidden items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold sm:flex",
                  data.marketClosed ? "text-bull" : "text-amber-500",
                )}
              >
                <CalendarClockIcon className="size-3.5" aria-hidden />
                {statusLabel}
              </span>
            ) : null}
            <Button
              variant="outline"
              size="sm"
              onClick={refetch}
              disabled={loading}
              className="h-8 border-border/60"
            >
              <RefreshCwIcon
                className={cn("size-3.5", loading && "animate-spin")}
                aria-hidden
              />
              <span className="hidden sm:inline">{t.common.refresh}</span>
            </Button>
            <Button
              asChild
              size="sm"
              variant="secondary"
              className="h-8 bg-primary-soft text-primary hover:bg-primary/25"
            >
              <Link href="/chat?q=%E1%BB%95ng%20h%E1%BB%A3p%20di%E1%BB%85n%20bi%E1%BA%BFn%20tu%E1%BA%A7n%20giao%20d%E1%BB%8Bch%20n%C3%A0y">
                <MessageSquareIcon className="size-3.5" />
                <span className="hidden sm:inline">{t.common.chat}</span>
              </Link>
            </Button>
          </>
        }
      />

      {error ? (
        <EmptyState
          title={isVi ? "Không thể tổng hợp tuần" : "Weekly recap unavailable"}
          description={error}
        />
      ) : loading && !data ? (
        <DeskLoadingState
          pattern="loading"
          label={isVi ? "Đang tổng hợp diễn biến tuần…" : "Aggregating the week…"}
          className="min-h-56"
        />
      ) : data ? (
        <>
          {/* Status strip */}
          <div
            className={cn(
              "glass-surface flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/40 px-4 py-3",
            )}
          >
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-foreground">
                {data.weekLabel}
              </span>
              <span className="text-muted-foreground">
                {data.weekStart.slice(0, 10)} → {data.weekEnd.slice(0, 10)} UTC
              </span>
              <span
                className={cn(
                  "rounded-md px-1.5 py-0.5 font-semibold",
                  data.marketClosed
                    ? "bg-bull/15 text-bull"
                    : "bg-amber-500/15 text-amber-500",
                )}
              >
                {statusLabel}
              </span>
            </div>
            <div className="flex items-center gap-2 text-[10px] text-muted-foreground/70">
              {data.cached ? (
                <span>{isVi ? "cache" : "cached"}</span>
              ) : null}
              <span>
                {isVi ? "Cập nhật lúc" : "Updated at"}{" "}
                {formatTime(data.generatedAt)}
              </span>
              <span className="hidden sm:inline">
                {isVi
                  ? "· tự động mỗi 5 phút"
                  : "· auto every 5 min"}
              </span>
            </div>
          </div>

          {/* Technical */}
          <section className="glass-surface rounded-2xl border border-border/40 p-4">
            <header className="mb-2.5 flex items-center gap-2">
              <NewspaperIcon className="size-4 text-primary" aria-hidden />
              <h2 className="text-sm font-bold">
                {isVi
                  ? `Diễn biến kỹ thuật (${data.symbols.length} symbol)`
                  : `Technical action (${data.symbols.length} symbols)`}
              </h2>
            </header>
            {data.symbols.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                {isVi ? "Không có dữ liệu OHLC trong tuần này." : "No OHLC data for this week."}
              </p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {data.symbols.map((s) => {
                  const up = s.weekChangePct >= 0;
                  return (
                    <div
                      key={s.symbol}
                      className="rounded-xl border border-border/30 bg-background/40 px-3 py-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-bold">{s.symbol}</span>
                        <TrendBadge label={s.trendLabel} />
                      </div>
                      <div className="mt-1.5 flex items-center gap-1 text-sm font-semibold">
                        {up ? (
                          <ArrowUpRightIcon className="size-4 text-bull" aria-hidden />
                        ) : (
                          <ArrowDownRightIcon className="size-4 text-bear" aria-hidden />
                        )}
                        <span className={up ? "text-bull" : "text-bear"}>
                          {up ? "+" : ""}
                          {s.weekChangePct.toFixed(2)}%
                        </span>
                        <span className="ml-auto text-xs font-normal text-muted-foreground">
                          {s.closePrice}
                        </span>
                      </div>
                      <div className="mt-1.5 grid grid-cols-3 gap-1 text-[10px] text-muted-foreground">
                        <span>
                          {isVi ? "Cao" : "High"} {s.weekHigh}
                        </span>
                        <span>
                          {isVi ? "Thấp" : "Low"} {s.weekLow}
                        </span>
                        <span>
                          {s.upDays}↑ / {s.downDays}↓
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Economic events */}
          <section className="glass-surface rounded-2xl border border-border/40 p-4">
            <header className="mb-2.5 flex items-center gap-2">
              <CalendarClockIcon className="size-4 text-primary" aria-hidden />
              <h2 className="text-sm font-bold">
                {isVi
                  ? `Sự kiện kinh tế đã báo cáo (${data.events.filter((e) => e.actual).length}/${data.events.length})`
                  : `Reported economic events (${data.events.filter((e) => e.actual).length}/${data.events.length})`}
              </h2>
            </header>
            {data.events.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                {isVi ? "Không có sự kiện trong tuần." : "No events this week."}
              </p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {data.events.slice(0, 20).map((e, i) => (
                  <li
                    key={`${e.at}-${i}`}
                    className="flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg border border-border/20 bg-background/30 px-2.5 py-1.5 text-xs"
                  >
                    <ImpactBadge impact={e.impact} />
                    <span className="font-semibold">{e.currency}</span>
                    <span className="min-w-0 flex-1 truncate text-muted-foreground">
                      {e.title}
                    </span>
                    <span className="text-muted-foreground/70">
                      {formatTime(e.at)}
                    </span>
                    <span className="flex items-center gap-1.5 text-[10px]">
                      {e.actual ? (
                        <span className="rounded bg-muted/50 px-1 py-0.5 font-semibold">
                          {e.actual}
                        </span>
                      ) : null}
                      {e.forecast ? (
                        <span className="text-muted-foreground/60">
                          f: {e.forecast}
                        </span>
                      ) : null}
                      {e.previous ? (
                        <span className="text-muted-foreground/60">
                          p: {e.previous}
                        </span>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* News */}
          <section className="glass-surface rounded-2xl border border-border/40 p-4">
            <header className="mb-2.5 flex items-center gap-2">
              <NewspaperIcon className="size-4 text-primary" aria-hidden />
              <h2 className="text-sm font-bold">
                {isVi ? `Tin tức nổi bật (${data.news.length})` : `Top news (${data.news.length})`}
              </h2>
            </header>
            {data.news.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                {isVi ? "Không có tin tức." : "No news."}
              </p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {data.news.slice(0, 12).map((n, i) => (
                  <li key={`${n.url}-${i}`}>
                    <a
                      href={n.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex flex-col gap-0.5 rounded-lg border border-border/20 bg-background/30 px-2.5 py-1.5 text-xs transition-colors hover:bg-background/60"
                    >
                      <span className="font-semibold text-foreground">
                        {n.title}
                      </span>
                      <span className="text-[10px] text-muted-foreground/70">
                        {n.source} · {n.symbol} · {formatTime(n.fetchedAt)}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {data.errors.length > 0 ? (
            <p className="text-[10px] text-muted-foreground/60">
              {isVi ? "Ghi chú: " : "Notes: "}
              {data.errors.join("; ")}
            </p>
          ) : null}

          <p className="pt-0.5 text-center text-[10px] text-muted-foreground/60">
            {data.disclaimer}
          </p>
        </>
      ) : null}
    </div>
  );
}
