"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BotIcon,
  ExternalLinkIcon,
  RefreshCwIcon,
  SatelliteIcon,
  SignalIcon,
} from "lucide-react";

import { DeskLoadingState } from "@/components/loaders/dot-matrix";
import { Button } from "@/components/ui/button";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import { loadLabSettings } from "@/lib/lab-settings";
import type {
  DeskCalendarResponse,
  DeskCalendarEvent,
  GeopoliticalArticle,
  GeopoliticalResponse,
  GeoRegion,
  WatchlistResponse,
} from "@/lib/desk";
import { isMarketClosed } from "@/lib/forex/holiday-utils";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { EmptyState } from "./empty-state";
import { PageHeader } from "./page-header";

/* Không import từ lib/desk/geopolitics.ts — file đó là server-only
   (execFile node:child_process) sẽ kéo node:fs vào client bundle. */
const GEO_REGIONS: GeoRegion[] = ["us", "cn", "eu", "ru", "me", "global"];

/* ── Helpers ─────────────────────────────────────────────── */

function relativeTime(iso: string, now: number): string {
  if (!iso) return "—";
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "—";
  const diff = Math.max(0, now - t);
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "now";
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

function countdown(iso: string, now: number): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "—";
  const diff = Math.max(0, t - now);
  const s = Math.floor(diff / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(h)}:${pad(m)}:${pad(sec)}`;
}

const REGION_COLORS: Record<GeoRegion, string> = {
  us: "text-info border-info/30 bg-info/10",
  cn: "text-bear border-bear/30 bg-bear/10",
  eu: "text-primary border-primary/30 bg-primary/10",
  ru: "text-warn border-warn/30 bg-warn/10",
  me: "text-bear border-bear/30 bg-bear/10",
  global: "text-muted-foreground border-border/60 bg-muted/40",
};

const REGION_DOTS: Record<GeoRegion, string> = {
  us: "bg-info",
  cn: "bg-bear",
  eu: "bg-primary",
  ru: "bg-warn",
  me: "bg-bear",
  global: "bg-muted-foreground/50",
};

function ImportanceBadge({ level }: { level: number }) {
  const { t } = useI18n();
  if (level === 2) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-bear/30 bg-bear/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-bear">
        <span className="h-1.5 w-1.5 rounded-full bg-bear animate-pulse" />
        {t.geopolitics.impHigh}
      </span>
    );
  }
  if (level === 1) {
    return (
      <span className="inline-flex items-center rounded-md border border-warn/30 bg-warn/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-warn">
        {t.geopolitics.impMed}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md border border-border/60 bg-muted/40 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
      {t.geopolitics.impLow}
    </span>
  );
}

/* ── Ticker tape ─────────────────────────────────────────── */

function TickerTape({
  articles,
  watchlist,
  className,
}: {
  articles: GeopoliticalArticle[];
  watchlist: WatchlistResponse | null;
  className?: string;
}) {
  const { t } = useI18n();
  const items = useMemo(() => {
    const quotes = (watchlist?.items ?? [])
      .filter((i) => !i.error && Number.isFinite(i.last))
      .slice(0, 14)
      .map((i) => ({
        kind: "quote" as const,
        text: `${i.symbol} ${i.last.toFixed(i.decimals ?? 2)}`,
        pct: i.changePct,
      }));
    const heads = articles.slice(0, 8).map((a) => ({
      kind: "headline" as const,
      text: a.title.slice(0, 90),
      pct: null as number | null,
    }));
    return [...quotes, ...heads];
  }, [articles, watchlist]);

  if (!items.length) return null;

  const renderItem = (it: { kind: string; text: string; pct: number | null }, i: number) => (
    <span key={i} className="flex shrink-0 items-center gap-2 font-mono text-[11px]">
      {it.kind === "quote" ? (
        <>
          <span className="text-muted-foreground">{it.text}</span>
          {it.pct != null && (
            <span className={it.pct >= 0 ? "text-bull" : "text-bear"}>
              {it.pct >= 0 ? "+" : ""}
              {it.pct.toFixed(2)}%
            </span>
          )}
          <span className="text-border">◆</span>
        </>
      ) : (
        <>
          <span className="hud-cyan">●</span>
          <span className="max-w-64 truncate text-muted-foreground">{it.text}</span>
          <span className="text-border">◆</span>
        </>
      )}
    </span>
  );

  return (
    <div
      className={cn(
        "glass-inset flex h-8 items-center overflow-hidden rounded-xl border glass-hairline",
        className,
      )}
      aria-hidden
    >
      <span className="hud-boot z-10 flex shrink-0 items-center gap-1.5 border-r border-border/40 bg-background/60 px-3">
        <SatelliteIcon className="size-3" />
        {t.geopolitics.uplink}
      </span>
      <div className="relative flex-1 overflow-hidden">
        <div className="hud-ticker">
          {[...items, ...items].map((it, i) => renderItem(it, i))}
        </div>
      </div>
    </div>
  );
}

/* ── Arc reactor ─────────────────────────────────────────── */

function ArcReactor({ watchlist }: { watchlist: WatchlistResponse | null }) {
  const items = useMemo(() => {
    const rows = watchlist?.items ?? [];
    const pick = (syms: string[]) => {
      for (const s of syms) {
        const found = rows.find((i) => i.symbol === s && !i.error);
        if (found) return found;
      }
      return null;
    };
    const core = pick(["XAUUSD", "BTCUSD", "EURUSD", "USDJPY"]);
    const orbit = [pick(["BTCUSD", "EURUSD", "USDJPY"]), pick(["EURUSD", "USDJPY", "GBPUSD"]), pick(["USDJPY", "GBPUSD", "US30"]), pick(["GBPUSD", "US30", "WTIUSD"])].filter(Boolean) as NonNullable<typeof core>[];
    return { core, orbit: orbit.slice(0, 4) };
  }, [watchlist]);

  if (!items.core) return null;

  const fmt = (v: number | undefined, d?: number) =>
    v == null ? "—" : v.toFixed(d ?? 2);

  return (
    <div className="flex flex-col items-center gap-4 py-2">
      <div className="relative grid place-items-center">
        <div className="hud-reactor absolute inset-0" />
        <div className="hud-grid absolute inset-3 rounded-full opacity-60" />
        {/* Core */}
        <div className="relative z-10 flex flex-col items-center gap-0.5">
          <span className="hud-boot">{items.core.symbol}</span>
          <span className="hud-glow-text font-mono text-2xl font-bold tracking-tight">
            {fmt(items.core.last, items.core.decimals)}
          </span>
          <span
            className={cn(
              "font-mono text-[11px] font-semibold",
              items.core.changePct >= 0 ? "text-bull" : "text-bear",
            )}
          >
            {items.core.changePct >= 0 ? "+" : ""}
            {items.core.changePct.toFixed(2)}%
          </span>
        </div>
        {/* Orbit quotes */}
        {items.orbit.map((it, i) => {
          const angle = (i / Math.max(items.orbit.length, 1)) * 360 - 90;
          return (
            <div
              key={it.symbol}
              className="absolute z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center rounded-lg border border-border/50 bg-background/80 px-1.5 py-0.5 backdrop-blur-sm"
              style={{
                left: `${50 + 40 * Math.cos((angle * Math.PI) / 180)}%`,
                top: `${50 + 40 * Math.sin((angle * Math.PI) / 180)}%`,
              }}
            >
              <span className="font-mono text-[9px] uppercase text-muted-foreground">
                {it.symbol}
              </span>
              <span
                className={cn(
                  "font-mono text-[10px] font-semibold",
                  it.changePct >= 0 ? "text-bull" : "text-bear",
                )}
              >
                {it.changePct >= 0 ? "+" : ""}
                {it.changePct.toFixed(2)}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── Event countdown ─────────────────────────────────────── */

function EventCountdown({
  calendar,
  now,
}: {
  calendar: DeskCalendarResponse | null;
  now: number;
}) {
  const { t } = useI18n();
  const events = useMemo(() => {
    const list = calendar?.events ?? [];
    return list
      .filter((e) => new Date(e.at).getTime() >= now)
      .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime())
      .slice(0, 5);
  }, [calendar, now]);

  if (!events.length) return null;

  const impactColor = (e: DeskCalendarEvent) =>
    e.impact === "high" ? "text-bear" : e.impact === "medium" ? "text-warn" : "text-muted-foreground";

  return (
    <div className="flex flex-col gap-1.5">
      {events.map((e) => (
        <div
          key={`${e.at}-${e.title}`}
          className="glass-inset flex items-center justify-between gap-2 rounded-lg border glass-hairline px-2.5 py-1.5"
        >
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium">{e.title}</p>
            <p className="font-mono text-[9px] uppercase tracking-wide text-muted-foreground">
              {e.currency} · {new Date(e.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </p>
          </div>
          <span className={cn("shrink-0 font-mono text-[11px] font-bold tabular-nums", impactColor(e))}>
            {countdown(e.at, now)}
          </span>
        </div>
      ))}
    </div>
  );
}

/* ── Feed row ────────────────────────────────────────────── */

function FeedRow({
  article,
  now,
}: {
  article: GeopoliticalArticle;
  now: number;
}) {
  const { t } = useI18n();
  return (
    <a
      href={article.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex gap-2.5 rounded-xl px-2 py-2 transition-colors hover:bg-accent/30"
    >
      <div className="flex flex-col items-center gap-1 pt-0.5">
        <span className={cn("h-1.5 w-1.5 rounded-full", REGION_DOTS[article.region])} />
        <span className="w-px flex-1 bg-border/60" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[12.5px] leading-snug text-foreground/90 group-hover:text-primary">
          {article.title}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-[10px] text-muted-foreground">
            {relativeTime(article.publishedAt, now)}
          </span>
          <span
            className={cn(
              "rounded border px-1 py-px font-mono text-[9px] uppercase tracking-wide",
              REGION_COLORS[article.region],
            )}
          >
            {t.geopolitics[`region${article.region === "global" ? "Global" : article.region.toUpperCase()}` as keyof typeof t.geopolitics]}
          </span>
          <ImportanceBadge level={article.importance} />
          <span className="text-[10px] text-muted-foreground/80">{article.source}</span>
          <span className="rounded border border-border/50 px-1 py-px font-mono text-[9px] text-muted-foreground/70">
            {article.lang === "zh" ? t.geopolitics.zh : t.geopolitics.en}
          </span>
        </div>
      </div>
      <ExternalLinkIcon className="mt-1 size-3 shrink-0 text-muted-foreground/40 transition-colors group-hover:text-primary" />
    </a>
  );
}

/* ── Page ────────────────────────────────────────────────── */

export function GeopoliticsPage() {
  const { t, locale } = useI18n();
  const [region, setRegion] = useState<GeoRegion | "all">("all");
  const [now, setNow] = useState(() => Date.now());
  const [briefing, setBriefing] = useState<string | null>(null);
  const [briefingState, setBriefingState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const abortRef = useRef<AbortController | null>(null);

  const feedUrl = `/api/desk/geopolitics?region=${region}&limit=60`;
  const feed = useDeskFetch<GeopoliticalResponse>(feedUrl);
  const cal = useDeskFetch<DeskCalendarResponse>(
    "/api/desk/calendar?scope=next_24h&limit=20",
  );
  const wl = useDeskFetch<WatchlistResponse>("/api/desk/watchlist?timeframe=h1");

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const marketClosed = isMarketClosed(new Date(now));
  const articles = useMemo(
    () =>
      (feed.data?.articles ?? []).slice(
        0,
        region === "all" ? 50 : 40,
      ),
    [feed.data, region],
  );
  const activeSources = feed.data?.activeSourcesCount ?? 0;
  const failedSources = feed.data?.failedSourcesCount ?? 0;

  const refreshAll = () => {
    feed.refetch();
    cal.refetch();
    wl.refetch();
  };

  /* ── AI Briefing (Phase D) ─────────────────────────── */
  const runBriefing = useCallback(async () => {
    if (briefingState === "loading") return;
    abortRef.current?.abort();
    const abort = new AbortController();
    abortRef.current = abort;
    setBriefingState("loading");
    setBriefing(null);

    const settings = loadLabSettings();
    const promptArticles = (feed.data?.articles ?? []).slice(0, 30);
    const headlineBlock = promptArticles
      .map((a) => `[${a.region}|${a.importance}] ${a.title}`)
      .join("\n");
    const system =
      locale === "vi"
        ? "Bạn là Jarvis, trợ lý tình báo thị trường. Tóm tắt tin địa chính trị 24h qua thành briefing ngắn gọn (tiếng Việt): 3-5 bullet chính, mỗi bullet kèm hàm ý thị trường (XAU, USD, dầu). Không dùng tool, chỉ trả lời text."
        : "You are Jarvis, a market intelligence assistant. Summarize the last 24h of geopolitical headlines into a short briefing: 3-5 key bullets, each with market implication (XAU, USD, oil). Do not call tools; reply with text only.";

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        signal: abort.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [
            {
              role: "user",
              content: `Headlines (last 24h):\n${headlineBlock}`,
              parts: [
                {
                  type: "text",
                  text: `Headlines (last 24h):\n${headlineBlock}`,
                },
              ],
            },
          ],
          system,
          provider: settings.provider,
          modelId: settings.modelId,
          apiKey: settings.apiKeys[settings.provider],
          thinking: false,
          tools: {},
        }),
      });

      if (!res.ok || !res.body) {
        throw new Error(`HTTP ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let text = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const payload = trimmed.slice(5).trim();
          if (payload === "[DONE]") continue;
          try {
            const evt = JSON.parse(payload);
            if (evt.type === "text-delta" && typeof evt.delta === "string") {
              text += evt.delta;
            }
          } catch {
            /* partial JSON line — ignore */
          }
        }
      }

      if (abort.signal.aborted) return;
      setBriefing(text.trim() || null);
      setBriefingState(text.trim() ? "done" : "error");
    } catch (err) {
      if (abort.signal.aborted) return;
      console.error("[geopolitics] briefing failed", err);
      setBriefingState("error");
    }
  }, [feed.data, briefingState, locale]);

  useEffect(() => () => abortRef.current?.abort(), []);

  /* ── Render ─────────────────────────────────────────── */
  return (
    <div className="flex flex-col space-y-3">
      <PageHeader
        title={t.geopolitics.title}
        description={t.geopolitics.description}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={refreshAll}
              disabled={feed.loading}
              className="h-8 border-border/60 bg-transparent hover:bg-accent/40"
            >
              <RefreshCwIcon
                className={cn("size-3.5", feed.loading && "animate-spin")}
                aria-hidden
              />
              <span className="hidden sm:inline">{t.common.refresh}</span>
            </Button>
            <Button
              size="sm"
              onClick={runBriefing}
              disabled={briefingState === "loading"}
              className="h-8 bg-primary text-primary-foreground hover:bg-primary/90"
            >
              <BotIcon className="size-3.5" aria-hidden />
              {briefingState === "loading"
                ? t.geopolitics.briefingPending
                : t.geopolitics.briefing}
            </Button>
          </>
        }
      />

      {/* Status bar */}
      <div className="glass-inset flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border glass-hairline px-3 py-1.5">
        <span className="hud-boot flex items-center gap-1.5">
          <span className={cn("hud-pulse-dot size-1.5", marketClosed ? "bg-warn" : "bg-bull")} />
          {t.geopolitics.systemOnline}
        </span>
        <span className="hidden font-mono text-[10px] text-muted-foreground sm:inline">
          {marketClosed ? "MARKET CLOSED" : "MARKET OPEN"}
        </span>
        <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
          UTC {new Date(now).toISOString().slice(11, 19)}
        </span>
        <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
          UTC+7 {new Date(now + 7 * 3600_000).toISOString().slice(11, 19)}
        </span>
        <span className="ml-auto flex items-center gap-2 font-mono text-[10px]">
          <span className="flex items-center gap-1 text-bull">
            <SignalIcon className="size-3" />
            {activeSources} {t.geopolitics.activeSources}
          </span>
          {failedSources > 0 && (
            <span className="flex items-center gap-1 text-warn">
              {failedSources} {t.geopolitics.failedSources}
            </span>
          )}
          <span className="text-muted-foreground">
            {t.geopolitics.lastUpdated} {relativeTime(feed.data?.fetchedAt ?? "", now)}
          </span>
        </span>
      </div>

      {/* Region filter */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(["all", ...GEO_REGIONS] as const).map((r) => (
          <button
            key={r}
            onClick={() => setRegion(r)}
            className={cn(
              "glass-chip rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors",
              region === r
                ? "hud-border hud-cyan bg-primary-soft"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.geopolitics[`region${r === "all" ? "All" : r === "global" ? "Global" : r.toUpperCase()}` as keyof typeof t.geopolitics]}
            <span className="ml-1 font-mono text-[9px] opacity-60">
              {r === "all"
                ? feed.data?.totalArticles ?? 0
                : articles.filter((a) => a.region === r).length}
            </span>
          </button>
        ))}
      </div>

      {/* Main grid */}
      {feed.loading && !feed.data ? (
        <DeskLoadingState
          pattern="scan"
          label={t.geopolitics.loading}
          className="min-h-64 py-10"
        />
      ) : feed.error && !feed.data ? (
        <EmptyState
          title={t.geopolitics.unavailable}
          description={feed.error}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:gap-3">
          {/* Feed */}
          <section className="hud-corners glass-surface hud-scanline flex min-h-[420px] flex-col overflow-hidden rounded-2xl lg:col-span-7">
            <header className="flex items-center justify-between border-b glass-hairline px-3.5 py-2">
              <h3 className="hud-boot flex items-center gap-2">
                <SatelliteIcon className="size-3.5" />
                {t.geopolitics.title}
              </h3>
              <span className="font-mono text-[10px] text-muted-foreground">
                {articles.length} SIG
              </span>
            </header>
            <div className="desk-scroll-x flex-1 overflow-y-auto px-1 py-1">
              {articles.length === 0 ? (
                <p className="px-3 py-6 text-center text-[12px] text-muted-foreground">
                  {t.geopolitics.empty}
                </p>
              ) : (
                articles.map((a) => <FeedRow key={a.id} article={a} now={now} />)
              )}
            </div>
          </section>

          {/* Right rail */}
          <div className="flex flex-col gap-3 lg:col-span-5">
            {/* Arc reactor */}
            <section className="hud-panel hud-corners relative overflow-hidden rounded-2xl p-3">
              <div className="hud-grid pointer-events-none absolute inset-0 opacity-40" />
              <div className="relative">
                <div className="mb-1 flex items-center justify-between">
                  <h3 className="hud-boot flex items-center gap-2">
                    <SignalIcon className="size-3.5" />
                    ARC REACTOR
                  </h3>
                  <span className="font-mono text-[9px] text-muted-foreground">
                    {t.geopolitics.sources}: {activeSources + failedSources}
                  </span>
                </div>
                <ArcReactor watchlist={wl.data} />
              </div>
            </section>

            {/* Event countdown */}
            <section className="hud-panel hud-corners relative overflow-hidden rounded-2xl p-3">
              <div className="mb-2 flex items-center gap-2">
                <span className="hud-radar inline-block size-3" />
                <h3 className="hud-boot">EVENT COUNTDOWN</h3>
              </div>
              <EventCountdown calendar={cal.data} now={now} />
            </section>

            {/* AI Briefing */}
            {(briefing || briefingState !== "idle") && (
              <section className="hud-panel hud-corners relative overflow-hidden rounded-2xl p-3">
                <div className="mb-1.5 flex items-center justify-between">
                  <h3 className="hud-boot flex items-center gap-2">
                    <BotIcon className="size-3.5" />
                    {t.geopolitics.briefingTitle}
                  </h3>
                  {briefingState === "loading" && (
                    <span className="font-mono text-[10px] text-warn animate-pulse">
                      {t.geopolitics.briefingPending}
                    </span>
                  )}
                </div>
                {briefingState === "error" && !briefing && (
                  <p className="text-[11px] text-bear">{t.geopolitics.briefingError}</p>
                )}
                {briefing && (
                  <p className="whitespace-pre-wrap text-[12px] leading-relaxed text-foreground/85">
                    {briefing}
                  </p>
                )}
              </section>
            )}
          </div>
        </div>
      )}

      {/* Ticker */}
      <TickerTape articles={articles} watchlist={wl.data} />

      <p className="pt-0.5 text-center text-[10px] tracking-wide text-muted-foreground/50">
        {t.common.educational}
      </p>
    </div>
  );
}
