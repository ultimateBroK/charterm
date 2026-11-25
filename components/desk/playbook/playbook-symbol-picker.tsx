"use client";

import { useMemo, useState } from "react";
import { CheckIcon, ChevronDownIcon, SearchIcon } from "lucide-react";
import {
  FOREX_PAIRS,
  classifySymbol,
  type AssetClass,
} from "@/lib/forex/instruments";
import { cn } from "@/lib/utils";
import { Button } from "@/components/panelui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type AssetFilter = "all" | AssetClass;

const ASSET_ORDER: AssetClass[] = ["metal", "forex", "index", "commodity", "crypto"];

const ASSET_LABELS: Record<AssetClass, { vi: string; en: string; shortVi: string; shortEn: string }> = {
  metal: { vi: "Kim loại", en: "Metals", shortVi: "Kim loại", shortEn: "Metal" },
  forex: { vi: "Forex", en: "Forex", shortVi: "FX", shortEn: "FX" },
  index: { vi: "Chỉ số", en: "Indices", shortVi: "Chỉ số", shortEn: "Index" },
  commodity: { vi: "Hàng hóa", en: "Commodities", shortVi: "Hàng hóa", shortEn: "Cmdty" },
  crypto: { vi: "Crypto", en: "Crypto", shortVi: "Crypto", shortEn: "Crypto" },
};

type SymbolItem = {
  symbol: string;
  label: string;
  assetClass: AssetClass;
};

const ALL_PLAYBOOK_SYMBOLS: SymbolItem[] = Object.values(FOREX_PAIRS).map((pair) => ({
  symbol: pair.symbol,
  label: pair.label,
  assetClass: classifySymbol(pair.symbol).assetClass,
}));

export function PlaybookSymbolPicker({
  symbol,
  isVi,
  onSelect,
  stanceTone = null,
  className,
}: {
  symbol: string;
  isVi: boolean;
  onSelect: (nextSymbol: string) => void;
  stanceTone?: "buy" | "sell" | "wait" | null;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [assetFilter, setAssetFilter] = useState<AssetFilter>("all");

  const activeAssetClass = useMemo(() => classifySymbol(symbol).assetClass, [symbol]);
  const activeAssetLabel = isVi
    ? ASSET_LABELS[activeAssetClass].shortVi
    : ASSET_LABELS[activeAssetClass].shortEn;

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const byClass = new Map<AssetClass, SymbolItem[]>();
    for (const cat of ASSET_ORDER) byClass.set(cat, []);

    for (const item of ALL_PLAYBOOK_SYMBOLS) {
      if (assetFilter !== "all" && item.assetClass !== assetFilter) continue;
      if (q) {
        const catMeta = ASSET_LABELS[item.assetClass];
        const hay = `${item.symbol} ${item.label} ${catMeta.vi} ${catMeta.en}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      byClass.get(item.assetClass)?.push(item);
    }

    return ASSET_ORDER.map((cat) => ({
      assetClass: cat,
      items: byClass.get(cat) ?? [],
    })).filter((g) => g.items.length > 0);
  }, [assetFilter, query]);

  const handleChoose = (nextSymbol: string) => {
    onSelect(nextSymbol);
    setOpen(false);
    setQuery("");
  };

  const spineToneClass =
    stanceTone === "buy"
      ? "bg-bull"
      : stanceTone === "sell"
        ? "bg-bear"
        : stanceTone === "wait"
          ? "bg-warn"
          : "bg-primary";

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="xs"
          data-testid="playbook-symbol-picker-trigger"
          aria-label={isVi ? "Chọn mã tài sản" : "Select symbol"}
          className={cn(
            "h-9 @[1180px]/deck:h-8 gap-1.5 px-2 rounded-lg font-mono text-[11px] border-border/75 bg-background/70 hover:not-disabled:border-primary/50 hover:not-disabled:bg-muted/40 active:scale-[0.98] transition-all touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75",
            className,
          )}
        >
          <span className={cn("w-[3px] h-4 rounded-full shrink-0", spineToneClass)} aria-hidden="true" />
          <span className="font-bold text-foreground tracking-tight">{symbol}</span>
          <span className="hidden @[400px]/deck:inline-flex rounded bg-muted/70 px-1 py-0.5 text-[9px] font-medium text-muted-foreground border border-border/50 leading-none">
            {activeAssetLabel}
          </span>
          <ChevronDownIcon className="size-3 text-muted-foreground shrink-0" aria-hidden="true" />
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="start"
        className="w-[min(24.5rem,calc(100dvw-1rem))] p-0 overflow-hidden rounded-xl border border-border/80 bg-popover"
      >
        {/* Search Bar */}
        <div className="flex items-center gap-2 border-b border-border/55 px-3 py-2">
          <SearchIcon className="size-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isVi ? "Tìm mã (XAUUSD, EURUSD, BTC...)" : "Search symbol (XAUUSD, EURUSD, BTC...)"}
            className="w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground/75 outline-none"
            autoFocus
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="text-[10px] font-mono text-muted-foreground hover:text-foreground"
            >
              ESC
            </button>
          ) : null}
        </div>

        {/* Asset Class Filter Tabs */}
        <div
          role="tablist"
          aria-label={isVi ? "Lọc theo loại tài sản" : "Filter by asset class"}
          className="flex items-center gap-1 overflow-x-auto border-b border-border/55 bg-background/40 px-2.5 py-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={assetFilter === "all"}
            onClick={() => setAssetFilter("all")}
            className={cn(
              "shrink-0 rounded-md px-2 py-1 font-mono text-[10px] transition-colors",
              assetFilter === "all"
                ? "bg-primary/18 text-primary font-semibold border border-primary/40"
                : "text-muted-foreground hover:text-foreground border border-transparent",
            )}
          >
            {isVi ? "Tất cả" : "All"}
          </button>
          {ASSET_ORDER.map((cat) => {
            const active = assetFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setAssetFilter(cat)}
                className={cn(
                  "shrink-0 rounded-md px-2 py-1 font-mono text-[10px] transition-colors",
                  active
                    ? "bg-primary/18 text-primary font-semibold border border-primary/40"
                    : "text-muted-foreground hover:text-foreground border border-transparent",
                )}
              >
                {isVi ? ASSET_LABELS[cat].vi : ASSET_LABELS[cat].en}
              </button>
            );
          })}
        </div>

        {/* Grouped Symbol List */}
        <div className="max-h-[320px] overflow-y-auto p-2 space-y-2.5">
          {grouped.length === 0 ? (
            <div className="py-6 text-center text-xs text-muted-foreground">
              {isVi ? "Không tìm thấy mã phù hợp." : "No matching symbols."}
            </div>
          ) : (
            grouped.map((group) => (
              <div key={group.assetClass} className="space-y-1">
                <div className="flex items-center justify-between px-1.5 text-[9.5px] font-mono font-semibold uppercase tracking-wider text-muted-foreground">
                  <span>{isVi ? ASSET_LABELS[group.assetClass].vi : ASSET_LABELS[group.assetClass].en}</span>
                  <span className="tabular-nums opacity-70">{group.items.length}</span>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {group.items.map((item) => {
                    const isSelected = item.symbol === symbol;
                    return (
                      <button
                        key={item.symbol}
                        type="button"
                        onClick={() => handleChoose(item.symbol)}
                        className={cn(
                          "flex items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 text-left transition-colors min-w-0",
                          isSelected
                            ? "border-primary/50 bg-primary/12 text-primary"
                            : "border-border/45 bg-background/45 text-foreground hover:border-border hover:bg-muted/35",
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-mono text-[11px] font-semibold leading-tight truncate">
                            {item.symbol}
                          </div>
                          <div className="text-[9.5px] text-muted-foreground truncate">
                            {item.label}
                          </div>
                        </div>
                        {isSelected ? (
                          <CheckIcon className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
