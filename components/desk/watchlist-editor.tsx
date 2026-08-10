"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { listForexSymbols } from "@/lib/forex/instruments";
import { MAX_WATCHLIST } from "@/lib/desk/defaults";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function WatchlistEditor({
  symbols,
  onSave,
  className,
}: {
  symbols: string[];
  onSave: (next: string[]) => Promise<void> | void;
  className?: string;
}) {
  const { t, locale } = useI18n();
  const all = listForexSymbols();
  const [selected, setSelected] = useState<string[]>(() => [...symbols]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Keep editor in sync when prefs load / after save
  useEffect(() => {
    setSelected([...symbols]);
  }, [symbols.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps -- stable list fingerprint

  const toggle = (s: string) => {
    setError(null);
    setSelected((prev) => {
      if (prev.includes(s)) return prev.filter((x) => x !== s);
      if (prev.length >= MAX_WATCHLIST) return prev;
      return [...prev, s];
    });
  };

  return (
    <div className={cn("space-y-3", className)}>
      <p className="text-xs text-muted-foreground">
        {locale === "vi"
          ? `Chọn tối đa ${MAX_WATCHLIST} cặp · thứ tự giữ nguyên · lưu SQLite server.`
          : `Select up to ${MAX_WATCHLIST} pairs · order preserved · saved to server.`}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {all.map((s) => {
          const on = selected.includes(s);
          const order = on ? selected.indexOf(s) + 1 : null;
          return (
            <button
              key={s}
              type="button"
              onClick={() => toggle(s)}
              className={cn(
                "rounded-md border px-2.5 py-1.5 text-xs font-medium touch-manipulation transition-colors",
                on
                  ? "border-primary/40 bg-primary-soft text-primary"
                  : "border-border/60 text-muted-foreground hover:bg-muted/40",
              )}
            >
              {order != null ? (
                <span className="mr-1 text-[10px] text-primary">
                  {order}.
                </span>
              ) : null}
              {s}
            </button>
          );
        })}
      </div>
      {error ? (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          disabled={saving || selected.length < 1}
          onClick={async () => {
            setSaving(true);
            setError(null);
            try {
              await onSave([...selected]);
            } catch (e) {
              setError(
                e instanceof Error ? e.message : t.watchlist.saveFailed,
              );
            } finally {
              setSaving(false);
            }
          }}
        >
          {saving ? t.common.saving : t.watchlist.saveWatchlist}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={saving}
          onClick={() => {
            setError(null);
            setSelected([...symbols]);
          }}
        >
          {t.watchlistExtra.reset}
        </Button>
        <span className="text-[11px] text-muted-foreground">
          {selected.length}/{MAX_WATCHLIST}
          {selected.length ? ` · ${selected.join(", ")}` : ""}
        </span>
      </div>
    </div>
  );
}
