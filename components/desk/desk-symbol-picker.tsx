"use client";

import { useMemo, useState } from "react";
import {
  CandlestickChartIcon,
  CheckIcon,
  ChevronDownIcon,
  SearchIcon,
  XIcon,
} from "lucide-react";
import {
  FOREX_PAIRS,
  classifySymbol,
  type AssetClass,
} from "@/lib/forex/instruments";
import { PHONE_CHROME_H } from "@/lib/desk/chart-viewport";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Input } from "@/components/panelui/input";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { ScrollArea } from "@/components/panelui/scroll-area";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type AssetFilter = "all" | AssetClass;

const ASSET_ORDER: AssetClass[] = ["metal", "forex", "index", "commodity", "crypto"];

const ASSET_LABELS: Record<
  AssetClass,
  { vi: string; en: string; shortVi: string; shortEn: string }
> = {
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

const ALL_DESK_SYMBOLS: SymbolItem[] = Object.values(FOREX_PAIRS).map((pair) => ({
  symbol: pair.symbol,
  label: pair.label,
  assetClass: classifySymbol(pair.symbol).assetClass,
}));

export interface DeskSymbolPickerProps {
  symbol: string;
  isVi: boolean;
  onSelect: (nextSymbol: string) => void;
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
  /** Optional Command Palette shortcut button in footer (terminal mode). */
  onOpenCommandPalette?: () => void;
  triggerTestId?: string;
  className?: string;
}

/**
 * Shared PanelUI instrument selector across Terminal and Playbook.
 * Uses PanelUI Button, Input.Group, ButtonGroup, ScrollArea, Badge, and RollingNumber.
 */
export function DeskSymbolPicker({
  symbol,
  isVi,
  onSelect,
  selectedSymbols,
  onToggleSymbol,
  onResetSymbols,
  variant = "terminal",
  livePrice = null,
  priceTrend = "flat",
  decimals = 2,
  stanceTone = null,
  onOpenCommandPalette,
  triggerTestId,
  className,
}: DeskSymbolPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [assetFilter, setAssetFilter] = useState<AssetFilter>("all");

  const activeAssetClass = useMemo(() => classifySymbol(symbol).assetClass, [symbol]);
  const activeAssetLabel = isVi
    ? ASSET_LABELS[activeAssetClass].shortVi
    : ASSET_LABELS[activeAssetClass].shortEn;

  const isMultiMode = variant === "playbook" && Array.isArray(selectedSymbols) && typeof onToggleSymbol === "function";
  const multiSet = useMemo(
    () => new Set((selectedSymbols ?? [symbol]).map((s) => s.toUpperCase())),
    [selectedSymbols, symbol],
  );
  const extraCount = isMultiMode && selectedSymbols.length > 1 ? selectedSymbols.length - 1 : 0;

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const byClass = new Map<AssetClass, SymbolItem[]>();
    for (const cat of ASSET_ORDER) byClass.set(cat, []);

    for (const item of ALL_DESK_SYMBOLS) {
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
              <CandlestickChartIcon className="size-3.5 text-primary shrink-0" aria-hidden="true" />
              <span className="font-bold text-xs tracking-tight text-foreground">{symbol}</span>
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
              <span className="font-bold text-foreground tracking-tight">{symbol}</span>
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
          <ChevronDownIcon className="size-3 text-muted-foreground shrink-0" aria-hidden="true" />
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="start"
        className="w-[min(24.5rem,calc(100dvw-1rem))] p-0 overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-lg z-50"
      >
        {isMultiMode && selectedSymbols ? (
          <div className="border-b border-border/70 bg-muted/25 px-2.5 py-2 space-y-1.5">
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
                        ? "border-primary/50 bg-primary/15 text-primary font-semibold"
                        : "border-border/70 bg-card text-foreground",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => handleChoose(sel)}
                      className="px-1.5 py-0.5 cursor-pointer"
                    >
                      {sel}
                    </button>
                    {selectedSymbols.length > 1 ? (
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

        {/* Search Bar */}
        <div className="border-b border-border/70 p-2">
          <Input.Group size="sm" className="bg-background/70">
            <Input.Addon align="start">
              <SearchIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
            </Input.Addon>
            <Input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isVi ? "Tìm mã (XAUUSD, EURUSD, BTC...)" : "Search symbol (XAUUSD, EURUSD, BTC...)"
              }
              className="text-xs font-mono placeholder:font-sans"
              autoFocus
            />
            {query ? (
              <Input.Addon align="end" className="pe-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => setQuery("")}
                  aria-label={isVi ? "Xóa tìm kiếm" : "Clear search"}
                  className="size-5 rounded text-muted-foreground"
                >
                  <XIcon className="size-3" aria-hidden="true" />
                </Button>
              </Input.Addon>
            ) : null}
          </Input.Group>
        </div>

        {/* Asset Class Filter Track */}
        <div className="overflow-x-auto border-b border-border/70 bg-muted/35 px-2 py-1.5 [scrollbar-width:none]">
          <ButtonGroup
            aria-label={isVi ? "Lọc theo loại tài sản" : "Filter by asset class"}
            className="w-max min-w-full"
          >
            <Button
              type="button"
              variant="ghost"
              size="xs"
              aria-pressed={assetFilter === "all"}
              onClick={() => setAssetFilter("all")}
              className="h-6 px-2 font-mono text-[10.5px]"
            >
              {isVi ? "Tất cả" : "All"}
            </Button>
            {ASSET_ORDER.map((cat) => (
              <Button
                key={cat}
                type="button"
                variant="ghost"
                size="xs"
                aria-pressed={assetFilter === cat}
                onClick={() => setAssetFilter(cat)}
                className="h-6 px-2 font-mono text-[10.5px]"
              >
                {isVi ? ASSET_LABELS[cat].vi : ASSET_LABELS[cat].en}
              </Button>
            ))}
          </ButtonGroup>
        </div>

        {/* Scrollable Grouped Symbol List */}
        <ScrollArea className="h-[300px] max-h-[55dvh]" viewportClassName="p-2 space-y-2.5">
          {grouped.length === 0 ? (
            <div className="py-6 text-center text-xs text-muted-foreground">
              {query
                ? isVi
                  ? `Không tìm thấy mã "${query}"`
                  : `No symbols found for "${query}"`
                : isVi
                  ? "Không tìm thấy mã phù hợp."
                  : "No matching symbols."}
            </div>
          ) : (
            grouped.map((group) => (
              <div key={group.assetClass} className="space-y-1">
                <div className="flex items-center justify-between px-1.5 text-[10px] font-mono font-semibold uppercase tracking-wider text-muted-foreground">
                  <span>
                    {isVi ? ASSET_LABELS[group.assetClass].vi : ASSET_LABELS[group.assetClass].en}
                  </span>
                  <Badge variant="outline" size="sm" className="h-4 px-1 text-[9.5px] font-mono">
                    {group.items.length}
                  </Badge>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {group.items.map((item) => {
                    const isSelected = item.symbol === symbol;
                    const isChecked = multiSet.has(item.symbol.toUpperCase());
                    const canUncheck = !isChecked || (selectedSymbols?.length ?? 1) > 1;
                    return (
                      <div
                        key={item.symbol}
                        className={cn(
                          "flex items-center justify-between gap-1 rounded-lg border transition-colors min-w-0",
                          isSelected
                            ? "border-primary/50 bg-primary/12 text-primary"
                            : isChecked && isMultiMode
                              ? "border-primary/30 bg-primary/5 text-foreground"
                              : "border-border/60 bg-card text-foreground hover:border-border hover:bg-muted/50",
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => handleChoose(item.symbol)}
                          className="flex-1 min-w-0 px-2 py-1.5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-l-lg"
                        >
                          <div className="font-mono text-[11px] font-semibold leading-tight truncate">
                            {item.symbol}
                          </div>
                          <div className="text-[10px] text-muted-foreground truncate">
                            {item.label}
                          </div>
                        </button>
                        {isMultiMode ? (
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
                              "mr-1.5 flex size-5 shrink-0 items-center justify-center rounded border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed",
                              isChecked
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border/80 bg-background/60 text-transparent hover:border-primary/60",
                            )}
                          >
                            <CheckIcon className="size-3" aria-hidden="true" />
                          </button>
                        ) : isSelected ? (
                          <CheckIcon className="mr-2 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </ScrollArea>

        {/* Optional Command Palette Shortcut */}
        {onOpenCommandPalette ? (
          <Button
            variant="link"
            size="sm"
            onClick={() => {
              setOpen(false);
              setQuery("");
              onOpenCommandPalette();
            }}
            className="w-full h-auto py-2 border-t border-border/70 bg-muted/30 rounded-none gap-1.5 text-[11px] text-primary"
          >
            <SearchIcon className="size-3" aria-hidden="true" />
            <span>{isVi ? "Mở Command Palette (⌘K)" : "Open Command Palette (⌘K)"}</span>
          </Button>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
