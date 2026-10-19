"use client";

import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { RefreshCwIcon, Settings2Icon } from "lucide-react";
import { toast } from "sonner";

import { DeskLoadingState } from "@/components/ui/dot-matrix-loader";
import { Button } from "@/components/ui/button";
import { useDeskFetch } from "@/hooks/use-desk-fetch";
import type { WatchlistResponse } from "@/lib/desk";
import {
  DEFAULT_ANALYZE_SYMBOL,
  DEFAULT_WATCHLIST,
} from "@/lib/desk/defaults";
import type { DeskWatchlistPrefs } from "@/lib/desk/prefs";
import { useI18n, localizeError } from "@/lib/i18n";

import { DeskCard } from "./desk-card";
import { EmptyState } from "./empty-state";
import { PageHeader } from "./page-header";
import { WatchlistEditor } from "./watchlist-editor";
import { WatchlistTable } from "./watchlist-table";

export function WatchlistPage() {
  const { t, locale } = useI18n();
  const queryClient = useQueryClient();
  const [edit, setEdit] = useState(false);
  const [prefs, setPrefs] = useState<DeskWatchlistPrefs | null>(null);
  const [prefsError, setPrefsError] = useState<string | null>(null);
  const loadPrefs = useCallback(async () => {
    try {
      const res = await fetch("/api/desk/prefs", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || `HTTP ${res.status}`);
      }
      setPrefs(json as DeskWatchlistPrefs);
      setPrefsError(null);
    } catch (e) {
      setPrefsError(
        e instanceof Error ? e.message : "Prefs load failed",
      );
    }
  }, []);

  useEffect(() => {
    void loadPrefs();
  }, [loadPrefs]);

  const { data, error, loading, refetch } = useDeskFetch<WatchlistResponse>(
    "/api/desk/watchlist?timeframe=h1",
  );
  const savePrefsMutation = useMutation({
    mutationFn: async (next: string[]) => {
      const res = await fetch("/api/desk/prefs", {
        method: "PUT",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbols: next }),
      });
      const json = await res.json().catch(() => ({}));
      const errMessage =
        json && typeof json === "object" && "error" in json && typeof json.error === "string"
          ? json.error
          : undefined;
      if (!res.ok) {
        throw new Error(
          errMessage || `${t.watchlist.saveFailed} (HTTP ${res.status})`,
        );
      }
      return json as DeskWatchlistPrefs;
    },
    onSuccess: (saved) => {
      setPrefs(saved);
      setEdit(false);
      queryClient.invalidateQueries({
        queryKey: ["/api/desk/watchlist?timeframe=h1"],
      });
      refetch();
      toast.success(
        `${t.common.save}: ${saved.symbols.length} — ${saved.symbols.join(", ")}`,
      );
    },
  });


  const editorSymbols =
    prefs?.symbols ??
    data?.items.map((i) => i.symbol) ??
    [...DEFAULT_WATCHLIST];

  return (
    <div className="flex flex-col space-y-2">
      <PageHeader
        title={t.watchlist.title}
        description={t.watchlist.description}
        actions={
          <>
            <Button
              variant={edit ? "default" : "outline"}
              size="sm"
              onClick={() => setEdit((e) => !e)}
            >
              <Settings2Icon className="size-3.5" />
              <span className="hidden sm:inline">
                {edit ? t.common.done : t.common.edit}
              </span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void loadPrefs();
                refetch();
              }}
              disabled={loading}
            >
              <RefreshCwIcon
                className={`size-3.5 ${loading ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline">{t.common.refresh}</span>
            </Button>
          </>
        }
      />

      {edit ? (
        <DeskCard title={t.watchlist.editSymbols} className="mb-4">
          {prefsError ? (
            <p className="mb-2 text-xs text-destructive">{prefsError}</p>
          ) : null}
          <WatchlistEditor
            key={editorSymbols.join("|")}
            symbols={editorSymbols}
            onSave={async (next) => {
              await savePrefsMutation.mutateAsync(next);
            }}
          />
        </DeskCard>
      ) : null}

      <DeskCard>
        {error ? (
          <EmptyState
            title={t.watchlist.loadFailed}
            description={localizeError(error, locale)}
            chatQuery={`analyze_forex ${DEFAULT_ANALYZE_SYMBOL} h1 overview`}
          />
        ) : loading && !data ? (
          <DeskLoadingState
            pattern="scan"
            label={t.watchlist.loading}
            className="min-h-48 border-0 bg-transparent"
          />
        ) : data ? (
          <>
            <WatchlistTable items={data.items} />
            <p className="mt-3 text-[11px] text-muted-foreground">
              {new Date(data.fetchedAt).toLocaleString()} ·{" "}
              {data.timeframe.toUpperCase()}
              {prefs?.updatedAt &&
              prefs.updatedAt !== new Date(0).toISOString()
                ? ` · ${new Date(prefs.updatedAt).toLocaleString()}`
                : ""}
              {" · "}
              <Link
                to="/"
                className="text-bull hover:underline"
              >
                Analyze
              </Link>
              {" · "}
              <Link
                to="/macro"
                search={{ tab: "correlation" }}
                className="text-bull hover:underline"
              >
                Correlation
              </Link>
            </p>
          </>
        ) : null}
      </DeskCard>
    </div>
  );
}
