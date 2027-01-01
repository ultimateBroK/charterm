"use client";

import {
  memo,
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
  isKnownNonCryptoPair,
  type AssetClass,
} from "@/lib/forex/instruments";
import { Spinner } from "@/components/panelui/spinner";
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
import { useDemo } from "@/lib/gate/use-demo";
import { useExness } from "@/lib/exness/use-exness";
import { useSourceSymbols } from "@/hooks/use-source-symbols";
import { scrollChildIntoContainer } from "@/lib/ui/scroll-into-view";
import { useDeskContext } from "@/components/layout/desk-providers";
import { PHONE_CHROME_H } from "@/lib/desk/chart-viewport";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { ScrollArea } from "@/components/panelui/scroll-area";
import { Tabs } from "@/components/panelui/tabs";
import { SymbolLogo } from "@/components/desk/symbol-logo";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/panelui/popover";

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
  /** Optional live price pill for terminal mode. */
  livePrice?: number | null;
  /** Tick/candle direction for semantic livePrice badge color. */
  priceTrend?: "bull" | "bear" | "flat";
  decimals?: number;
  /** Accepted for backward compatibility; footer shortcut was removed in sleek list layout. */
  onOpenCommandPalette?: () => void;
  triggerTestId?: string;
  surface?: "pill" | "island";
  className?: string;
}

export interface DeskSymbolPickerPanelProps {
  symbol: string;
  isVi: boolean;
  onChoose: (nextSymbol: string) => void;
  dataSource?: ForexDataSource;
  /** Optional explicit catalog list (useful for unit tests or custom subsets). */
  symbolsOverride?: SourceSymbolItem[];
}

interface SymbolPickerRowProps {
  item: SourceSymbolItem;
  flatIdx: number;
  isHighlighted: boolean;
  isSelected: boolean;
  effectiveSource: ForexDataSource;
  setRowRef: (flatIdx: number, el: HTMLDivElement | null) => void;
  onPointerMove: (flatIdx: number, e: PointerEvent<HTMLDivElement>) => void;
  onChoose: (sym: string) => void;
}

const SymbolPickerRow = memo(function SymbolPickerRow({
  item,
  flatIdx,
  isHighlighted,
  isSelected,
  effectiveSource,
  setRowRef,
  onPointerMove,
  onChoose,
}: SymbolPickerRowProps) {
  const displaySymbol = getSourceAssetDisplayName(item);
  return (
    <div
      ref={(el) => setRowRef(flatIdx, el)}
      role="option"
      aria-selected={isSelected}
      data-highlighted={isHighlighted ? "true" : undefined}
      onPointerMove={(e) => onPointerMove(flatIdx, e)}
      className={cn(
        "group/row flex items-center justify-between gap-1 rounded-xl border transition-colors duration-100 min-w-0",
        isSelected && isHighlighted
          ? "border-primary/55 bg-primary/18 text-primary"
          : isSelected
            ? "border-primary/30 bg-primary/10 text-primary"
            : isHighlighted
              ? "border-border-strong/80 bg-foreground/[0.09] text-foreground"
              : "border-transparent bg-transparent text-foreground",
      )}
    >
      <button
        type="button"
        onClick={() => onChoose(item.symbol)}
        className="flex h-8.5 flex-1 min-w-0 items-center gap-2 px-2 py-1 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring rounded-xl"
      >
        <SymbolLogo
          symbol={item.symbol}
          iconUrl={item.iconUrl}
          iconAsset={effectiveSource === "propr" ? item.providerSymbol : undefined}
          size="md"
          ringClassName="ring-popover"
        />
        <span className="font-mono text-caption font-semibold tracking-tight shrink-0">
          {displaySymbol}
        </span>
        {item.providerSymbol && item.providerSymbol !== displaySymbol && effectiveSource === "propr" ? (
          <span className="inline-flex items-center gap-1 rounded bg-foreground/[0.06] px-1 py-0.5 font-mono text-micro text-muted-foreground shrink-0">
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
            "ml-auto text-right text-micro truncate",
            isSelected
              ? "text-primary/80"
              : isHighlighted
                ? "text-foreground/75"
                : "text-muted-foreground",
          )}
        >
          {item.label}
        </span>
        <span className="w-4 shrink-0 flex items-center justify-center">
          {isSelected ? (
            <CheckIcon className="size-3.5" aria-hidden="true" />
          ) : null}
        </span>
      </button>
    </div>
  );
});

function normalizePickerAssetClass(item: SourceSymbolItem): AssetClass {
  if (item.source === "exness") {
    return item.assetClass;
  }
  if (item.marketType === "tradfi") {
    return item.assetClass === "crypto" && isKnownNonCryptoPair(item.symbol)
      ? classifySymbol(item.symbol).assetClass
      : item.assetClass;
  }
  if (item.marketType === "spot") return "crypto";
  const inferred = classifySymbol(item.symbol);
  if (
    inferred.assetClass === "metal" ||
    inferred.assetClass === "commodity" ||
    inferred.assetClass === "index"
  ) {
    return inferred.assetClass;
  }
  if (item.assetClass === "crypto" && !inferred.isCrypto) {
    return inferred.assetClass;
  }
  if (item.assetClass === "forex" && inferred.isCrypto) {
    return "crypto";
  }
  return item.assetClass;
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
}: DeskSymbolPickerPanelProps) {
  const deskCtx = useDeskContext();
  const demo = useDemo();
  const exness = useExness();
  const effectiveSource: ForexDataSource = exness ? "exness" : demo ? "gate" :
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
  const listViewportRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Array<HTMLDivElement | null>>([]);
  const lastPointerPosRef = useRef<{ x: number; y: number } | null>(null);

  const availableCategories = useMemo(() => {
    const present = new Set<AssetClass>();
    for (const item of allSymbols) {
      present.add(normalizePickerAssetClass(item));
    }
    return ASSET_ORDER.filter((cat) => present.has(cat));
  }, [allSymbols]);

  const demoMarket = demo?.market;
  useEffect(() => {
    if (assetFilter !== "all" && !availableCategories.includes(assetFilter)) {
      setAssetFilter("all");
    }
  }, [assetFilter, availableCategories]);

  useEffect(() => {
    if (!demoMarket) return;
    setHighlightedIndex(0);
    lastPointerPosRef.current = null;
  }, [demoMarket]);

  useEffect(() => {
    if (assetFilter !== "all" && !availableCategories.includes(assetFilter)) {
      setAssetFilter("all");
      setHighlightedIndex(0);
    }
  }, [assetFilter, availableCategories]);

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const byClass = new Map<AssetClass, SourceSymbolItem[]>();
    for (const cat of ASSET_ORDER) byClass.set(cat, []);

    for (const item of allSymbols) {
      const effectiveClass = normalizePickerAssetClass(item);
      if (assetFilter !== "all" && effectiveClass !== assetFilter) continue;
      if (q) {
        const catMeta = ASSET_LABELS[effectiveClass];
        const displayName = getSourceAssetDisplayName(item);
        const hay = `${displayName} ${item.symbol} ${item.providerSymbol} ${item.label} ${catMeta.vi} ${catMeta.en}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      byClass.get(effectiveClass)?.push(item);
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
    const rowEl = itemRefs.current[safeHighlightedIndex];
    if (!rowEl) return;
    if (listViewportRef.current) {
      scrollChildIntoContainer(listViewportRef.current, rowEl, {
        axis: "vertical",
        align: "nearest",
        edgePadding: 6,
        behavior: "auto",
      });
    } else {
      rowEl.scrollIntoView({ block: "nearest" });
    }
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

  const setRowRef = useCallback((flatIdx: number, el: HTMLDivElement | null) => {
    if (flatIdx >= 0) itemRefs.current[flatIdx] = el;
  }, []);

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
          <span className="text-micro font-semibold text-muted-foreground truncate">
            {isVi ? "Nguồn:" : "Feed:"}{" "}
            <span className="text-foreground">
              {demo
                ? demo.market === "futures"
                  ? "Gate Perps"
                  : "Gate CFD"
                : dataSourceLabel(effectiveSource)}
            </span>
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="font-mono text-micro tabular-nums text-muted-foreground">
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
              {catalog.isLoading ? (
                <Spinner variant="dither" size="sm" aria-hidden="true" role={undefined} className="size-3" />
              ) : (
                <RefreshCwIcon className="size-3" aria-hidden="true" />
              )}
            </button>
          ) : null}
        </div>
      </div>

      {/* Flush Spotlight Search Header */}
      <div className="flex h-9.5 items-center gap-2 border-b border-border/55 bg-foreground/[0.02] px-3 focus-within:bg-foreground/[0.035] transition-colors">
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
              : demo?.market === "futures"
                ? isVi
                  ? "Tìm perp (XAUUSDT, BTCUSDT, NVDA...)"
                  : "Search perp (XAUUSDT, BTCUSDT, NVDA...)"
                : isVi
                  ? "Tìm mã (XAUUSD, EURUSD, BTC...)"
                  : "Search symbol (XAUUSD, EURUSD, BTC...)"
          }
          className="h-full min-w-0 flex-1 bg-transparent font-mono text-xs text-foreground outline-none focus-visible:outline-none placeholder:font-sans placeholder:text-muted-foreground/75"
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
          <kbd className="hidden sm:inline-flex shrink-0 items-center rounded border border-border/60 bg-foreground/[0.06] px-1.5 py-0.5 font-mono text-micro font-medium leading-none text-muted-foreground/80">
            ESC
          </kbd>
        )}
      </div>

      {demo && catalog.error && !symbolsOverride ? (
        <div
          role="alert"
          className="border-b border-warn/30 bg-warn/10 px-3 py-1.5 text-micro text-warn"
        >
          {isVi
            ? "Không tải được danh sách Perps/CFD từ backend. Hãy rebuild & restart server."
            : catalog.error}
        </div>
      ) : null}

      {/* Sleek PanelUI Pills Category Filter Bar */}
      <Tabs
        variant="pills"
        value={assetFilter}
        onValueChange={(value) => handleFilterChange(value as AssetFilter)}
        className="gap-0 border-b border-border/55 px-2 py-1.5"
      >
        <Tabs.List
          aria-label={isVi ? "Lọc theo loại tài sản" : "Filter by asset class"}
          className="w-full justify-start overflow-x-auto scrollbar-none"
        >
          <Tabs.Trigger value="all" className="h-6 px-2 text-micro">
            {isVi ? "Tất cả" : "All"}
          </Tabs.Trigger>
          {availableCategories.map((cat) => (
            <Tabs.Trigger
              key={cat}
              value={cat}
              className="h-6 px-2 text-micro"
            >
              {isVi ? ASSET_LABELS[cat].vi : ASSET_LABELS[cat].en}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
      </Tabs>

      {/* Scrollable Single-Column Instrument List */}
      <ScrollArea
        viewportRef={listViewportRef}
        className="h-[316px] max-h-[56dvh]"
        viewportClassName="py-1.5 ps-1.5 pe-2.5"
      >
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
                <p className="text-micro text-muted-foreground">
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 text-micro font-medium text-foreground transition-colors hover:bg-accent cursor-pointer"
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
                  <span className="text-micro font-semibold text-muted-foreground/75">
                    {isVi ? ASSET_LABELS[group.assetClass].vi : ASSET_LABELS[group.assetClass].en}
                  </span>
                  <span className="h-px flex-1 bg-border/45" aria-hidden="true" />
                  <span className="font-mono text-micro tabular-nums text-muted-foreground">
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

                    return (
                      <SymbolPickerRow
                        key={item.symbol}
                        item={item}
                        flatIdx={flatIdx}
                        isHighlighted={isHighlighted}
                        isSelected={isSelected}
                        effectiveSource={effectiveSource}
                        setRowRef={setRowRef}
                        onPointerMove={handleRowPointerMove}
                        onChoose={onChoose}
                      />
                    );
                  })}
                </div>
                {group.truncatedCount > 0 ? (
                  assetFilter === "all" && query.trim().length === 0 ? (
                    <button
                      type="button"
                      onClick={() => handleFilterChange(group.assetClass)}
                      className="w-full rounded-lg border border-border/50 bg-foreground/[0.025] px-2.5 py-1.5 text-micro font-medium text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground cursor-pointer"
                    >
                      {isVi
                        ? `Xem tất cả ${group.totalCount} ${ASSET_LABELS[group.assetClass].vi} (+${group.truncatedCount})`
                        : `Show all ${group.totalCount} ${ASSET_LABELS[group.assetClass].en} (+${group.truncatedCount})`}
                    </button>
                  ) : (
                    <p className="px-2 py-1 text-center text-micro text-muted-foreground/75">
                      {isVi
                        ? `Đang hiển thị ${group.items.length}/${group.totalCount}; nhập từ khóa để lọc thêm`
                        : `Showing ${group.items.length}/${group.totalCount}; type to filter more`}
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
 * Shared PanelUI instrument selector for Terminal.
 * Uses PanelUI Button, ScrollArea, Badge, RollingNumber, and bespoke inline SVG SymbolLogo badges.
 */
export const DeskSymbolPicker = memo(function DeskSymbolPicker({
  symbol,
  isVi,
  onSelect,
  dataSource: propDataSource,
  livePrice = null,
  priceTrend = "flat",
  decimals = 2,
  onOpenCommandPalette: _onOpenCommandPalette,
  triggerTestId,
  surface = "pill",
  className,
}: DeskSymbolPickerProps) {
  const [open, setOpen] = useState(false);
  const deskCtx = useDeskContext();
  const demo = useDemo();
  const exness = useExness();
  const effectiveSource: ForexDataSource = exness ? "exness" : demo ? "gate" :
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

  const handleChoose = useCallback(
    (nextSymbol: string) => {
      onSelect(nextSymbol);
      setOpen(false);
    },
    [onSelect],
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant={surface === "island" ? "ghost" : "outline"}
            size="xs"
            data-testid={triggerTestId}
            aria-label={isVi ? "Đổi cặp giao dịch" : "Switch symbol"}
            title={isVi ? "Đổi cặp giao dịch" : "Switch symbol"}
            className={cn(
              `h-7 pointer-coarse:h-11 ${PHONE_CHROME_H} gap-1.5 px-2 rounded-lg font-mono touch-manipulation shrink-0`,
              surface === "island"
                ? "border border-transparent bg-transparent shadow-none backdrop-blur-none hover:not-disabled:bg-foreground/[0.06] dark:hover:not-disabled:bg-white/[0.07]"
                : "border-border bg-card",
              className,
            )}
          >
            <SymbolLogo
              symbol={symbol}
              iconUrl={activeCatalogItem?.iconUrl}
              iconAsset={effectiveSource === "propr" ? activeCatalogItem?.providerSymbol : undefined}
              size="sm"
              ringClassName="ring-card"
            />
            <span className="font-semibold text-xs text-foreground">{displaySymbol}</span>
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
                className="h-5 px-1.5 rounded-md font-mono text-micro font-semibold tabular-nums @max-[28rem]/toolbar:hidden"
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
            <ChevronDownIcon
              className={cn(
                "size-3 text-muted-foreground shrink-0 transition-transform duration-150",
                open && "rotate-180",
              )}
              aria-hidden="true"
            />
          </Button>
        }
      />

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
        />
      </PopoverContent>
    </Popover>
  );
});
