"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import {
  CheckIcon,
  ChevronDownIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  SearchIcon,
  XIcon,
} from "lucide-react";
import {
  classifySymbol,
  type AssetClass,
} from "@/lib/forex/instruments";
import {
  DEFAULT_FOREX_DATA_SOURCE,
  dataSourceLabel,
  type ForexDataSource,
} from "@/lib/forex/data-source";
import {
  SOURCE_ASSET_CLASS_ORDER,
  getSourceAssetDisplayName,
  resolveDisplaySymbolForSource,
  type SourceSymbolItem,
} from "@/lib/forex/source-catalog-types";
import { useSourceSymbols } from "@/hooks/use-source-symbols";
import { useDeskContext } from "@/components/layout/desk-providers";
import { PHONE_CHROME_H } from "@/lib/desk/chart-viewport";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { ScrollArea } from "@/components/panelui/scroll-area";
import { SymbolLogo } from "@/components/desk/symbol-logo";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type AssetFilter = "all" | AssetClass;

const ASSET_ORDER: readonly AssetClass[] = SOURCE_ASSET_CLASS_ORDER;

const ASSET_LABELS: Record<
  AssetClass,
  { vi: string; en: string; shortVi: string; shortEn: string }
> = {
  metal: { vi: "Kim loại", en: "Metals", shortVi: "Kim loại", shortEn: "Metal" },
  forex: { vi: "Forex", en: "Forex", shortVi: "FX", shortEn: "FX" },
  index: { vi: "Chỉ số", en: "Indices", shortVi: "Chỉ số", shortEn: "Index" },
  commodity: { vi: "Hàng hóa", en: "Commodities", shortVi: "Hàng hóa", shortEn: "Cmdty" },
  equity: { vi: "Cổ phiếu", en: "Stocks", shortVi: "CP", shortEn: "Stock" },
  crypto: { vi: "Crypto", en: "Crypto", shortVi: "Crypto", shortEn: "Crypto" },
};

const ALL_VIEW_GROUP_CAP = 24;
const FILTERED_VIEW_CAP = 160;

export interface DeskSymbolPickerProps {
  symbol: string;
  isVi: boolean;
  onSelect: (nextSymbol: string) => void;
  /** Active market data source whose scanned symbol catalog should be shown. */
  dataSource?: ForexDataSource;
  /** Optional multi-pair selection state for Playbook scanning/monitoring. */
  selectedSymbols?: string[];
  onToggleSymbol?: (targetSymbol: string) => void;
  onResetSymbols?: () => void;
  /** Visual variant matching Terminal header or Playbook Command Deck. */
  variant?: "terminal" | "playbook";
  /** Optional live price pill for terminal mode. */
  livePrice?: number | null;
  /** Tick/candle direction for semantic livePrice badge color. */
  priceTrend?: "bull" | "bear" | "flat";
  decimals?: number;
  /** Semantic stance spine indicator for playbook mode. */
  stanceTone?: "buy" | "sell" | "wait" | null;
  /** Accepted for backward compatibility; footer shortcut was removed in sleek list layout. */
  onOpenCommandPalette?: () => void;
  triggerTestId?: string;
  className?: string;
}

export interface DeskSymbolPickerPanelProps {
  symbol: string;
  isVi: boolean;
  onChoose: (nextSymbol: string) => void;
  dataSource?: ForexDataSource;
  /** Optional explicit catalog list (useful for unit tests or custom subsets). */
  symbolsOverride?: SourceSymbolItem[];
  selectedSymbols?: string[];
  onToggleSymbol?: (targetSymbol: string) => void;
  onResetSymbols?: () => void;
  isMultiMode: boolean;
}

/**
 * Inner panel body of DeskSymbolPicker, exported for direct SSR/unit verification.
 */
export function DeskSymbolPickerPanel({
  symbol,
  isVi,
  onChoose,
  dataSource: propDataSource,
  symbolsOverride,
  selectedSymbols,
  onToggleSymbol,
  onResetSymbols,
  isMultiMode,
}: DeskSymbolPickerPanelProps) {
  const deskCtx = useDeskContext();
  const effectiveSource: ForexDataSource =
    propDataSource ?? deskCtx?.settings.dataSource ?? DEFAULT_FOREX_DATA_SOURCE;

  const catalog = useSourceSymbols(effectiveSource, !symbolsOverride);
  const allSymbols = symbolsOverride ?? catalog.symbols;

  const [query, setQuery] = useState("");
  const [assetFilter, setAssetFilter] = useState<AssetFilter>("all");
  const [highlightedIndex, setHighlightedIndex] = useState(() => {
    const upper = symbol.toUpperCase();
    const idx = allSymbols.findIndex((item) => item.symbol.toUpperCase() === upper);
    return idx >= 0 ? idx : 0;
  });
  const [keyboardNavTick, setKeyboardNavTick] = useState(0);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const itemRefs = useRef<Array<HTMLDivElement | null>>([]);
  const lastPointerPosRef = useRef<{ x: number; y: number } | null>(null);

  const availableCategories = useMemo(() => {
    const present = new Set<AssetClass>();
    for (const item of allSymbols) {
      present.add(item.assetClass);
    }
    return ASSET_ORDER.filter((cat) => present.has(cat));
  }, [allSymbols]);

  useEffect(() => {
    if (assetFilter !== "all" && !availableCategories.includes(assetFilter)) {
      setAssetFilter("all");
      setHighlightedIndex(0);
    }
  }, [assetFilter, availableCategories]);

  const multiSet = useMemo(
    () => new Set((selectedSymbols ?? [symbol]).map((s) => s.toUpperCase())),
    [selectedSymbols, symbol],
  );

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const byClass = new Map<AssetClass, SourceSymbolItem[]>();
    for (const cat of ASSET_ORDER) byClass.set(cat, []);

    for (const item of allSymbols) {
      if (assetFilter !== "all" && item.assetClass !== assetFilter) continue;
      if (q) {
        const catMeta = ASSET_LABELS[item.assetClass];
        const displayName = getSourceAssetDisplayName(item);
        const hay = `${displayName} ${item.symbol} ${item.providerSymbol} ${item.label} ${catMeta.vi} ${catMeta.en}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      byClass.get(item.assetClass)?.push(item);
    }

    const isAllUnfiltered = assetFilter === "all" && q.length === 0;
    const capPerGroup = isAllUnfiltered ? ALL_VIEW_GROUP_CAP : FILTERED_VIEW_CAP;

    return ASSET_ORDER.map((cat) => {
      const fullItems = byClass.get(cat) ?? [];
      const visibleItems =
        fullItems.length > capPerGroup ? fullItems.slice(0, capPerGroup) : fullItems;
      return {
        assetClass: cat,
        items: visibleItems,
        totalCount: fullItems.length,
        truncatedCount: Math.max(0, fullItems.length - visibleItems.length),
      };
    }).filter((g) => g.items.length > 0);
  }, [allSymbols, assetFilter, query]);

  const flatItems = useMemo(() => grouped.flatMap((g) => g.items), [grouped]);

  const itemIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    flatItems.forEach((item, idx) => map.set(item.symbol, idx));
    return map;
  }, [flatItems]);

  const safeHighlightedIndex =
    flatItems.length === 0 ? -1 : Math.min(highlightedIndex, flatItems.length - 1);

  useEffect(() => {
    itemRefs.current.length = flatItems.length;
  }, [flatItems.length]);

  useEffect(() => {
    if (keyboardNavTick === 0 || safeHighlightedIndex < 0) return;
    itemRefs.current[safeHighlightedIndex]?.scrollIntoView({ block: "nearest" });
  }, [safeHighlightedIndex, keyboardNavTick]);

  const handleQueryChange = useCallback((next: string) => {
    setQuery(next);
    setHighlightedIndex(0);
    setKeyboardNavTick((t) => t + 1);
  }, []);

  const handleFilterChange = useCallback((next: AssetFilter) => {
    setAssetFilter(next);
    setHighlightedIndex(0);
    setKeyboardNavTick((t) => t + 1);
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  const handlePanelKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (flatItems.length === 0) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        const nextIdx =
          safeHighlightedIndex < 0 ? 0 : (safeHighlightedIndex + 1) % flatItems.length;
        setHighlightedIndex(nextIdx);
        setKeyboardNavTick((t) => t + 1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        const nextIdx =
          safeHighlightedIndex <= 0 ? flatItems.length - 1 : safeHighlightedIndex - 1;
        setHighlightedIndex(nextIdx);
        setKeyboardNavTick((t) => t + 1);
      } else if (e.key === "Enter") {
        const targetEl = e.target as HTMLElement | null;
        const canTriggerChoice =
          targetEl === inputRef.current ||
          targetEl === e.currentTarget ||
          targetEl?.getAttribute("role") === "listbox";
        if (!canTriggerChoice) return;
        const target = flatItems[safeHighlightedIndex];
        if (target) {
          e.preventDefault();
          onChoose(target.symbol);
        }
      }
    },
    [flatItems, onChoose, safeHighlightedIndex],
  );

  const handleRowPointerMove = useCallback(
    (flatIdx: number, e: PointerEvent<HTMLDivElement>) => {
      if (flatIdx < 0) return;
      const last = lastPointerPosRef.current;
      if (last && Math.abs(e.clientX - last.x) <= 1 && Math.abs(e.clientY - last.y) <= 1) {
        return;
      }
      lastPointerPosRef.current = { x: e.clientX, y: e.clientY };
      setHighlightedIndex(flatIdx);
    },
    [],
  );

  const activeFilterLabel =
    assetFilter === "all"
      ? null
      : isVi
        ? ASSET_LABELS[assetFilter].vi
        : ASSET_LABELS[assetFilter].en;

  return (
    <div
      data-slot="symbol-picker-panel"
      onKeyDown={handlePanelKeyDown}
      className="flex flex-col"
    >
      {isMultiMode && selectedSymbols ? (
        <div className="border-b border-border/55 bg-foreground/[0.03] px-3 py-2 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[10.5px]">
            <span className="font-medium text-muted-foreground">
              {isVi
                ? `Cặp Playbook đang chọn (${selectedSymbols.length})`
                : `Playbook Pairs (${selectedSymbols.length})`}
            </span>
            {onResetSymbols && (selectedSymbols.length > 1 || selectedSymbols[0] !== "XAUUSD") ? (
              <button
                type="button"
                onClick={() => onResetSymbols()}
                className="font-mono text-[10px] text-primary hover:underline cursor-pointer"
              >
                {isVi ? "Chỉ XAUUSD" : "XAUUSD only"}
              </button>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {selectedSymbols.map((sel) => {
              const isActive = sel.toUpperCase() === symbol.toUpperCase();
              return (
                <div
                  key={sel}
                  className={cn(
                    "inline-flex items-center rounded-md border font-mono text-[10.5px] transition-colors",
                    isActive
                      ? "border-primary/45 bg-primary/12 text-primary font-semibold"
                      : "border-border/70 bg-card text-foreground",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onChoose(sel)}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 cursor-pointer"
                  >
                    <SymbolLogo symbol={sel} size="xs" ringClassName="ring-card" />
                    <span>{resolveDisplaySymbolForSource(sel, effectiveSource, allSymbols)}</span>
                  </button>
                  {selectedSymbols.length > 1 && onToggleSymbol ? (
                    <button
                      type="button"
                      onClick={() => onToggleSymbol(sel)}
                      aria-label={isVi ? `Bỏ ${sel}` : `Remove ${sel}`}
                      className="pr-1 py-0.5 text-muted-foreground hover:text-bear cursor-pointer"
                    >
                      <XIcon className="size-2.5" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Active Data Source Indicator Strip */}
      <div
        data-slot="symbol-picker-source-bar"
        className="flex items-center justify-between gap-2 border-b border-border/55 bg-foreground/[0.025] px-3 py-1.5"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={cn(
              "size-1.5 rounded-full shrink-0",
              effectiveSource === "propr"
                ? "bg-bull"
                : effectiveSource === "mt5"
                  ? "bg-primary"
                  : "bg-bull",
            )}
            aria-hidden="true"
          />
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-muted-foreground truncate">
            {isVi ? "Nguồn:" : "Feed:"}{" "}
            <span className="text-foreground">{dataSourceLabel(effectiveSource)}</span>
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
            {allSymbols.length} {isVi ? "mã" : "syms"}
          </span>
          {!symbolsOverride ? (
            <button
              type="button"
              onClick={() => catalog.refresh()}
              disabled={catalog.isLoading}
              aria-label={isVi ? "Quét lại danh sách mã" : "Rescan symbols"}
              title={isVi ? "Quét lại danh sách mã từ nguồn" : "Rescan symbols from provider"}
              className="flex size-5 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer disabled:opacity-50"
            >
              <RefreshCwIcon
                className={cn("size-3", catalog.isLoading && "animate-spin")}
                aria-hidden="true"
              />
            </button>
          ) : null}
        </div>
      </div>

      {/* Flush Spotlight Search Header */}
      <div className="flex h-9.5 items-center gap-2 border-b border-border/55 bg-foreground/[0.02] px-3">
        <SearchIcon
          className={cn(
            "size-3.5 shrink-0 transition-colors duration-150",
            query.trim().length > 0 ? "text-primary" : "text-muted-foreground",
          )}
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => handleQueryChange(e.target.value)}
          aria-label={isVi ? "Tìm mã tài sản" : "Search trading symbol"}
          placeholder={
            effectiveSource === "propr"
              ? isVi
                ? "Tìm mã (GOLD, EUR, BTC...)"
                : "Search symbol (GOLD, EUR, BTC...)"
              : isVi
                ? "Tìm mã (XAUUSD, EURUSD, BTC...)"
                : "Search symbol (XAUUSD, EURUSD, BTC...)"
          }
          className="h-full min-w-0 flex-1 bg-transparent font-mono text-xs text-foreground outline-none placeholder:font-sans placeholder:text-muted-foreground/75"
          autoFocus
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              handleQueryChange("");
              inputRef.current?.focus({ preventScroll: true });
            }}
            aria-label={isVi ? "Xóa tìm kiếm" : "Clear search"}
            className="flex size-5 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
          >
            <XIcon className="size-3.5" aria-hidden="true" />
          </button>
        ) : (
          <kbd className="hidden sm:inline-flex shrink-0 items-center rounded border border-border/60 bg-foreground/[0.06] px-1.5 py-0.5 font-mono text-[9.5px] font-medium leading-none text-muted-foreground/80">
            ESC
          </kbd>
        )}
      </div>

      {/* Sleek Flat Category Filter Bar */}
      <div
        role="tablist"
        aria-label={isVi ? "Lọc theo loại tài sản" : "Filter by asset class"}
        className="flex items-center justify-between gap-0.5 overflow-x-auto border-b border-border/55 px-2 py-1.5 [scrollbar-width:none]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={assetFilter === "all"}
          onClick={() => handleFilterChange("all")}
          className={cn(
            "shrink-0 rounded-md px-2 py-1 font-sans text-[11px] font-medium transition-colors duration-150 cursor-pointer",
            assetFilter === "all"
              ? "bg-foreground text-background"
              : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
          )}
        >
          {isVi ? "Tất cả" : "All"}
        </button>
        {availableCategories.map((cat) => {
          const isActive = assetFilter === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleFilterChange(cat)}
              className={cn(
                "shrink-0 rounded-md px-2 py-1 font-sans text-[11px] font-medium transition-colors duration-150 cursor-pointer",
                isActive
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
              )}
            >
              {isVi ? ASSET_LABELS[cat].vi : ASSET_LABELS[cat].en}
            </button>
          );
        })}
      </div>

      {/* Scrollable Single-Column Instrument List */}
      <ScrollArea className="h-[316px] max-h-[56dvh]" viewportClassName="py-1.5 ps-1.5 pe-2.5">
        {grouped.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2.5 py-10 px-4 text-center">
            <div className="space-y-1">
              <p className="text-xs font-medium text-foreground">
                {query
                  ? isVi
                    ? `Không tìm thấy mã "${query}"`
                    : `No symbols found for "${query}"`
                  : isVi
                    ? "Không có mã phù hợp trong nhóm này."
                    : "No matching symbols in this category."}
              </p>
              {activeFilterLabel ? (
                <p className="text-[11px] text-muted-foreground">
                  {isVi
                    ? `Đang lọc theo: ${activeFilterLabel}`
                    : `Filtered by: ${activeFilterLabel}`}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setAssetFilter("all");
                setHighlightedIndex(0);
                inputRef.current?.focus({ preventScroll: true });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-accent cursor-pointer"
            >
              <RotateCcwIcon className="size-3" aria-hidden="true" />
              <span>{isVi ? "Đặt lại bộ lọc" : "Reset filter"}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {grouped.map((group) => (
              <div key={group.assetClass} className="space-y-1">
                <div className="flex items-center gap-2 px-2 pt-0.5">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.09em] text-muted-foreground/75">
                    {isVi ? ASSET_LABELS[group.assetClass].vi : ASSET_LABELS[group.assetClass].en}
                  </span>
                  <span className="h-px flex-1 bg-border/45" aria-hidden="true" />
                  <span className="font-mono text-[10px] tabular-nums text-muted-foreground/60">
                    {group.totalCount}
                  </span>
                </div>

                <div
                  role="listbox"
                  aria-label={isVi ? ASSET_LABELS[group.assetClass].vi : ASSET_LABELS[group.assetClass].en}
                  className="flex flex-col gap-0.5"
                >
                  {group.items.map((item) => {
                    const flatIdx = itemIndexMap.get(item.symbol) ?? -1;
                    const isHighlighted = flatIdx === safeHighlightedIndex;
                    const isSelected = item.symbol === symbol;
                    const isChecked = multiSet.has(item.symbol.toUpperCase());
                    const canUncheck = !isChecked || (selectedSymbols?.length ?? 1) > 1;
                    const displaySymbol = getSourceAssetDisplayName(item);

                    return (
                      <div
                        key={item.symbol}
                        ref={(el) => {
                          if (flatIdx >= 0) itemRefs.current[flatIdx] = el;
                        }}
                        role="option"
                        aria-selected={isSelected}
                        data-highlighted={isHighlighted ? "true" : undefined}
                        onPointerMove={(e) => handleRowPointerMove(flatIdx, e)}
                        className={cn(
                          "group/row flex items-center justify-between gap-1 rounded-xl border transition-colors duration-100 min-w-0",
                          isSelected && isHighlighted
                            ? "border-primary/55 bg-primary/18 text-primary"
                            : isSelected
                              ? "border-primary/30 bg-primary/10 text-primary"
                              : isHighlighted
                                ? "border-border-strong/80 bg-foreground/[0.09] text-foreground"
                                : isChecked && isMultiMode
                                  ? "border-primary/25 bg-primary/5 text-foreground"
                                  : "border-transparent bg-transparent text-foreground",
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => onChoose(item.symbol)}
                          className="flex h-8.5 flex-1 min-w-0 items-center gap-2 px-2 py-1 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl"
                        >
                          <SymbolLogo
                            symbol={item.symbol}
                            iconUrl={item.iconUrl}
                            iconAsset={effectiveSource === "propr" ? item.providerSymbol : undefined}
                            size="md"
                            ringClassName="ring-popover"
                          />
                          <span className="font-mono text-[12px] font-semibold tracking-tight shrink-0">
                            {displaySymbol}
                          </span>
                          {item.providerSymbol && item.providerSymbol !== displaySymbol && effectiveSource === "propr" ? (
                            <span className="inline-flex items-center gap-1 rounded bg-foreground/[0.06] px-1 py-0.5 font-mono text-[9.5px] text-muted-foreground shrink-0">
                              {item.hasLiveWs ? (
                                <span className="size-1.5 rounded-full bg-bull" aria-hidden="true" />
                              ) : null}
                              {item.providerSymbol}
                            </span>
                          ) : effectiveSource === "propr" && item.hasLiveWs ? (
                            <span className="size-1.5 rounded-full bg-bull shrink-0" aria-hidden="true" />
                          ) : null}
                          <span
                            className={cn(
                              "ml-auto text-right text-[11px] truncate",
                              isSelected
                                ? "text-primary/80"
                                : isHighlighted
                                  ? "text-foreground/75"
                                  : "text-muted-foreground",
                            )}
                          >
                            {item.label}
                          </span>
                          {!isMultiMode ? (
                            <span className="w-4 shrink-0 flex items-center justify-center">
                              {isSelected ? (
                                <CheckIcon className="size-3.5 text-primary" aria-hidden="true" />
                              ) : null}
                            </span>
                          ) : null}
                        </button>

                        {isMultiMode && onToggleSymbol ? (
                          <button
                            type="button"
                            disabled={!canUncheck}
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleSymbol(item.symbol);
                            }}
                            aria-pressed={isChecked}
                            aria-label={
                              isChecked
                                ? isVi
                                  ? `Bỏ chọn ${item.symbol}`
                                  : `Unselect ${item.symbol}`
                                : isVi
                                  ? `Thêm ${item.symbol}`
                                  : `Add ${item.symbol}`
                            }
                            title={
                              isChecked
                                ? isVi
                                  ? "Bỏ khỏi danh sách quét"
                                  : "Remove from scan list"
                                : isVi
                                  ? "Thêm vào danh sách quét"
                                  : "Add to scan list"
                            }
                            className={cn(
                              "mr-1.5 flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed",
                              isChecked
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border/80 bg-background/60 text-transparent hover:border-primary/60",
                            )}
                          >
                            <CheckIcon className="size-3" aria-hidden="true" />
                          </button>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
                {group.truncatedCount > 0 ? (
                  assetFilter === "all" && query.trim().length === 0 ? (
                    <button
                      type="button"
                      onClick={() => handleFilterChange(group.assetClass)}
                      className="w-full rounded-lg border border-border/50 bg-foreground/[0.025] px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground cursor-pointer"
                    >
                      {isVi
                        ? `Xem tất cả ${group.totalCount} ${ASSET_LABELS[group.assetClass].vi} (+${group.truncatedCount})`
                        : `Show all ${group.totalCount} ${ASSET_LABELS[group.assetClass].en} (+${group.truncatedCount})`}
                    </button>
                  ) : (
                    <p className="px-2 py-1 text-center text-[10.5px] text-muted-foreground/75">
                      {isVi
                        ? `Đang hiển thị ${group.items.length}/${group.totalCount} — nhập từ khóa để lọc thêm`
                        : `Showing ${group.items.length}/${group.totalCount} — type to filter more`}
                    </p>
                  )
                ) : null}
              </div>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}

/**
 * Shared PanelUI instrument selector across Terminal and Playbook.
 * Uses PanelUI Button, ScrollArea, Badge, RollingNumber, and bespoke inline SVG SymbolLogo badges.
 */
export function DeskSymbolPicker({
  symbol,
  isVi,
  onSelect,
  dataSource: propDataSource,
  selectedSymbols,
  onToggleSymbol,
  onResetSymbols,
  variant = "terminal",
  livePrice = null,
  priceTrend = "flat",
  decimals = 2,
  stanceTone = null,
  onOpenCommandPalette: _onOpenCommandPalette,
  triggerTestId,
  className,
}: DeskSymbolPickerProps) {
  const [open, setOpen] = useState(false);
  const deskCtx = useDeskContext();
  const effectiveSource: ForexDataSource =
    propDataSource ?? deskCtx?.settings.dataSource ?? DEFAULT_FOREX_DATA_SOURCE;

  // Pre-warm the selected source's scanned symbol catalog in the background
  const catalog = useSourceSymbols(effectiveSource, true);
  const activeCatalogItem = useMemo(() => {
    const upper = symbol.trim().toUpperCase();
    return catalog.symbols.find(
      (item) =>
        item.symbol.toUpperCase() === upper ||
        item.providerSymbol.toUpperCase() === upper,
    );
  }, [catalog.symbols, symbol]);
  const displaySymbol = useMemo(
    () => resolveDisplaySymbolForSource(symbol, effectiveSource, catalog.symbols),
    [symbol, effectiveSource, catalog.symbols],
  );

  const activeAssetClass = useMemo(() => classifySymbol(symbol).assetClass, [symbol]);
  const activeAssetLabel = isVi
    ? ASSET_LABELS[activeAssetClass].shortVi
    : ASSET_LABELS[activeAssetClass].shortEn;

  const isMultiMode =
    variant === "playbook" &&
    Array.isArray(selectedSymbols) &&
    typeof onToggleSymbol === "function";
  const extraCount = isMultiMode && selectedSymbols.length > 1 ? selectedSymbols.length - 1 : 0;

  const handleChoose = useCallback(
    (nextSymbol: string) => {
      onSelect(nextSymbol);
      setOpen(false);
    },
    [onSelect],
  );

  const spineToneClass =
    stanceTone === "buy"
      ? "bg-bull"
      : stanceTone === "sell"
        ? "bg-bear"
        : stanceTone === "wait"
          ? "bg-warn"
          : "bg-primary";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="xs"
          data-testid={triggerTestId}
          aria-label={
            variant === "playbook"
              ? isVi
                ? "Chọn mã tài sản"
                : "Select symbol"
              : isVi
                ? "Đổi cặp giao dịch"
                : "Switch symbol"
          }
          title={isVi ? "Đổi cặp giao dịch" : "Switch symbol"}
          className={cn(
            variant === "terminal"
              ? `h-7 pointer-coarse:h-11 ${PHONE_CHROME_H} gap-1.5 px-2 rounded-lg border-border bg-card font-mono touch-manipulation shrink-0`
              : "h-9 @[1180px]/deck:h-8 gap-1.5 px-2 rounded-lg font-mono text-[11px] border-border bg-card hover:not-disabled:border-primary/50 touch-manipulation shrink-0",
            className,
          )}
        >
          {variant === "terminal" ? (
            <>
              <SymbolLogo
                symbol={symbol}
                iconUrl={activeCatalogItem?.iconUrl}
                iconAsset={effectiveSource === "propr" ? activeCatalogItem?.providerSymbol : undefined}
                size="sm"
                ringClassName="ring-card"
              />
              <span className="font-bold text-xs tracking-tight text-foreground">{displaySymbol}</span>
              {livePrice != null && Number.isFinite(livePrice) && livePrice > 0 ? (
                <Badge
                  variant={
                    priceTrend === "bull"
                      ? "success"
                      : priceTrend === "bear"
                        ? "destructive"
                        : "outline"
                  }
                  size="sm"
                  className="h-5 px-1.5 rounded-md font-mono text-[11px] font-semibold tabular-nums"
                >
                  <RollingNumber
                    value={livePrice}
                    format={{
                      minimumFractionDigits: decimals,
                      maximumFractionDigits: decimals,
                      useGrouping: false,
                    }}
                    duration={120}
                  />
                </Badge>
              ) : null}
            </>
          ) : (
            <>
              <span className={cn("w-[3px] h-4 rounded-full shrink-0", spineToneClass)} aria-hidden="true" />
              <SymbolLogo
                symbol={symbol}
                iconUrl={activeCatalogItem?.iconUrl}
                iconAsset={effectiveSource === "propr" ? activeCatalogItem?.providerSymbol : undefined}
                size="sm"
                ringClassName="ring-card"
              />
              <span className="font-bold text-foreground tracking-tight">{displaySymbol}</span>
              <Badge
                variant="secondary"
                size="sm"
                className="hidden @[400px]/deck:inline-flex h-4 px-1 text-[9px] font-medium"
              >
                {activeAssetLabel}
              </Badge>
              {extraCount > 0 ? (
                <Badge
                  variant="default"
                  size="sm"
                  data-testid="playbook-multi-symbol-count"
                  className="h-4 px-1 font-mono text-[9.5px] font-semibold"
                >
                  {`+${extraCount}`}
                </Badge>
              ) : null}
            </>
          )}
          <ChevronDownIcon
            className={cn(
              "size-3 text-muted-foreground shrink-0 transition-transform duration-150",
              open && "rotate-180",
            )}
            aria-hidden="true"
          />
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="start"
        sideOffset={6}
        data-dropdown-motion="true"
        className="w-[min(22rem,calc(100dvw-1rem))] p-0 overflow-hidden rounded-2xl z-50"
      >
        <DeskSymbolPickerPanel
          symbol={symbol}
          isVi={isVi}
          dataSource={effectiveSource}
          onChoose={handleChoose}
          selectedSymbols={selectedSymbols}
          onToggleSymbol={onToggleSymbol}
          onResetSymbols={onResetSymbols}
          isMultiMode={isMultiMode}
        />
      </PopoverContent>
    </Popover>
  );
}
