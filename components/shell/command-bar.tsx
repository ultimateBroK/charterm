"use client";

import { useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ChevronDownIcon, PanelRightIcon, SearchIcon } from "lucide-react";
import { SHELL_HUBS } from "@/lib/shell/nav";
import { ProductLogo } from "@/components/brand/product-logo";
import { ChatDrawer } from "@/components/layout/chat-drawer";
import { RankChip } from "./progression/rank-chip";
import type { Progression } from "@/lib/progression/derive";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const QUICK_SYMBOLS = [
  { symbol: "XAUUSD", name: "Gold Spot", cat: "Metals" },
  { symbol: "EURUSD", name: "Euro / US Dollar", cat: "Forex" },
  { symbol: "GBPUSD", name: "British Pound", cat: "Forex" },
  { symbol: "USDJPY", name: "US Dollar / Yen", cat: "Forex" },
  { symbol: "BTCUSD", name: "Bitcoin / USD", cat: "Crypto" },
  { symbol: "US30", name: "Dow Jones 30", cat: "Indices" },
];

const TIMEFRAMES = [
  { id: "m1", label: "M1" },
  { id: "m5", label: "M5" },
  { id: "m15", label: "M15" },
  { id: "h1", label: "H1" },
  { id: "h4", label: "H4" },
  { id: "d1", label: "D1" },
];

const HUB_SUBTABS: Record<string, { id: string; href: string; label: string }[]> = {
  "/": [
    { id: "analyze", href: "/", label: "Biểu Đồ" },
    { id: "overview", href: "/?tab=overview", label: "Tổng Quan" },
    { id: "watchlist", href: "/?tab=watchlist", label: "Watchlist" },
  ],
  "/macro": [
    { id: "sessions", href: "/macro", label: "Phiên ICT" },
    { id: "calendar", href: "/macro?tab=calendar", label: "Lịch Tin Đỏ" },
    { id: "correlation", href: "/macro?tab=correlation", label: "Tương Quan" },
  ],
  "/portfolio": [
    { id: "mt5", href: "/portfolio", label: "MT5 Live" },
    { id: "backtest", href: "/portfolio?tab=backtest", label: "Nhật Ký & Quỹ" },
  ],
  "/chat": [
    { id: "chat", href: "/chat", label: "AI Copilot" },
  ],
};

type CommandBarProps = {
  symbol?: string;
  timeframe?: string;
  killzoneName?: string;
  killzoneRemaining?: string;
  remainingRiskR?: number | string;
  floatingPnl?: number;
  showContextRail?: boolean;
  onToggleContextRail?: () => void;
  onOpenCommandPalette?: () => void;
  onSelectSymbol?: (symbol: string) => void;
  onSelectTimeframe?: (tf: string) => void;
  /** P4: progression derived ở DeskShell — widget chỉ render. */
  progression?: Progression | null;
  className?: string;
};

export function CommandBar({
  symbol = "XAUUSD",
  timeframe = "H1",
  killzoneName = "London",
  killzoneRemaining,
  remainingRiskR,
  floatingPnl,
  showContextRail = true,
  onToggleContextRail,
  onOpenCommandPalette,
  onSelectSymbol,
  onSelectTimeframe,
  progression,
  className,
}: CommandBarProps) {
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();

  const [symbolPopoverOpen, setSymbolPopoverOpen] = useState(false);
  const [tfPopoverOpen, setTfPopoverOpen] = useState(false);

  const currentTab = searchParams?.get("tab");

  const currentHubInfo = useMemo(() => {
    if (pathname === "/") return { key: "terminal", label: "Terminal", rootHref: "/" };
    const found = SHELL_HUBS.find((h) => h.href !== "/" && pathname.startsWith(h.href));
    return found
      ? { key: found.key, label: found.labelVi, rootHref: found.href }
      : { key: "terminal", label: "Terminal", rootHref: "/" };
  }, [pathname]);

  const activeSubtabs = HUB_SUBTABS[currentHubInfo.rootHref] || [];

  const isSubtabActive = (tabItem: { id: string; href: string }) => {
    if (pathname === "/") {
      if (tabItem.id === "analyze") return !currentTab || currentTab === "analyze";
      return currentTab === tabItem.id;
    }
    if (pathname === "/macro") {
      if (tabItem.id === "sessions") return !currentTab || currentTab === "sessions";
      return currentTab === tabItem.id;
    }
    if (pathname === "/portfolio") {
      if (tabItem.id === "mt5") return !currentTab || currentTab === "mt5";
      return currentTab === tabItem.id;
    }
    return pathname.startsWith(tabItem.href);
  };

  return (
    <header
      className={cn(
        "flex items-center gap-2 h-11 px-3 rounded-xl border border-border/80 bg-card/95 shrink-0 select-none z-20",
        className
      )}
    >
      {/* Brand Logo with Link to Home */}
      <Link
        href="/"
        className="shrink-0 flex items-center gap-2 transition-opacity hover:opacity-85 group mr-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary rounded"
        title="Chart Lab — Terminal"
      >
        <ProductLogo markClassName="size-6" showName={false} />
        <span className="font-bold text-[13px] tracking-tight text-foreground hidden sm:inline group-hover:text-primary transition-colors">
          Chart Lab
        </span>
      </Link>

      <span className="w-px h-4 bg-border/60" />

      {/* Hub Name + Subtabs */}
      <div className="flex items-center gap-1">
        <span className="font-semibold text-[13px] tracking-tight text-foreground pr-1">
          {currentHubInfo.label}
        </span>

        {/* Dynamic Sub-tabs for the active hub */}
        <div className="hidden md:flex items-center gap-1 bg-muted/40 p-0.5 rounded-lg border border-border/40">
          {activeSubtabs.map((tab) => {
            const active = isSubtabActive(tab);
            return (
              <Link
                key={tab.id}
                href={tab.href}
                className={cn(
                  "px-2.5 py-0.5 rounded-md text-[11px] font-medium transition-colors",
                  active
                    ? "bg-primary/20 text-primary font-semibold border border-primary/30 shadow-xs"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>

        {/* Portal target for Chat Workspace header controls */}
        <div id="chat-topbar-target" className="contents" />
      </div>

      <span className="w-px h-4 bg-border/60 hidden lg:inline" />

      {/* Interactive Symbol Quick Selector */}
      <Popover open={symbolPopoverOpen} onOpenChange={setSymbolPopoverOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="inline-flex items-center gap-1.5 py-1 px-2.5 rounded-lg border border-border/60 bg-muted/40 text-[11.5px] font-mono hover:bg-muted/70 hover:border-primary/40 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary cursor-pointer"
            title="Đổi cặp giao dịch"
          >
            <span className="font-bold text-foreground">{symbol}</span>
            <ChevronDownIcon className="size-3 text-muted-foreground" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-56 p-2 rounded-xl border border-border/70 bg-card/95 shadow-xl backdrop-blur-xl">
          <div className="flex items-center justify-between pb-1.5 px-1 border-b border-border/60 mb-1 text-[11px] font-semibold text-muted-foreground">
            <span>Cặp giao dịch phổ biến</span>
            <span className="text-[9px] font-mono">Click để chọn</span>
          </div>
          <div className="flex flex-col gap-0.5">
            {QUICK_SYMBOLS.map((item) => (
              <button
                key={item.symbol}
                type="button"
                onClick={() => {
                  onSelectSymbol?.(item.symbol);
                  setSymbolPopoverOpen(false);
                }}
                className={cn(
                  "flex items-center justify-between px-2 py-1.5 rounded-lg text-xs transition-colors text-left cursor-pointer",
                  item.symbol === symbol
                    ? "bg-primary/15 text-primary font-bold border border-primary/30"
                    : "text-foreground hover:bg-muted/60"
                )}
              >
                <span className="font-mono">{item.symbol}</span>
                <span className="text-[10px] text-muted-foreground">{item.name}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setSymbolPopoverOpen(false);
              onOpenCommandPalette?.();
            }}
            className="w-full mt-2 pt-1.5 border-t border-border/60 flex items-center justify-center gap-1.5 text-[11px] text-primary hover:underline cursor-pointer"
          >
            <SearchIcon className="size-3" />
            <span>Tìm tất cả cặp (⌘K)</span>
          </button>
        </PopoverContent>
      </Popover>

      {/* Interactive Timeframe Quick Selector */}
      <Popover open={tfPopoverOpen} onOpenChange={setTfPopoverOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="inline-flex items-center gap-1 py-1 px-2 rounded-lg border border-border/60 bg-muted/40 text-[11.5px] font-mono hover:bg-muted/70 hover:border-primary/40 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary cursor-pointer"
            title="Đổi khung thời gian"
          >
            <span className="text-foreground font-semibold uppercase">{timeframe}</span>
            <ChevronDownIcon className="size-3 text-muted-foreground" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-48 p-2 rounded-xl border border-border/70 bg-card/95 shadow-xl backdrop-blur-xl">
          <div className="pb-1.5 px-1 border-b border-border/60 mb-1.5 text-[11px] font-semibold text-muted-foreground">
            Khung thời gian (SMC)
          </div>
          <div className="grid grid-cols-3 gap-1">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf.id}
                type="button"
                onClick={() => {
                  onSelectTimeframe?.(tf.id);
                  setTfPopoverOpen(false);
                }}
                className={cn(
                  "py-1.5 px-2 rounded-lg text-xs font-mono font-bold uppercase text-center transition-colors cursor-pointer",
                  tf.id.toUpperCase() === timeframe.toUpperCase()
                    ? "bg-primary text-black"
                    : "text-foreground hover:bg-muted/60 bg-muted/20 border border-border/40"
                )}
              >
                {tf.label}
              </button>
            ))}
          </div>
        </PopoverContent>
      </Popover>

      {/* Killzone indicator */}
      <div className="hidden lg:inline-flex items-center gap-1.5 py-0.5 px-2 rounded-md border border-border/60 bg-muted/40 text-[11px]">
        <span className="text-muted-foreground">{killzoneName}</span>
        {killzoneRemaining ? (
          <span className="font-mono tabular-nums font-semibold text-foreground">
            {killzoneRemaining}
          </span>
        ) : (
          <span className="text-[10px] text-muted-foreground/80 font-medium">Phiên chính</span>
        )}
      </div>

      {/* Remaining Risk */}
      <div className="hidden xl:inline-flex items-center gap-1.5 py-0.5 px-2 rounded-md border border-border/60 bg-muted/40 text-[11px]">
        <span className="text-muted-foreground">R còn lại:</span>
        <span className="font-mono tabular-nums font-semibold text-foreground">
          {remainingRiskR !== undefined ? `${remainingRiskR} R` : "2.0 R (chuẩn)"}
        </span>
      </div>

      {/* Right Side: Floating PnL + Copilot + Context Rail + ⌘K */}
      <div className="ml-auto flex items-center gap-2">
        {floatingPnl !== undefined && (
          <div className="hidden 2xl:inline-flex items-center gap-2 py-1 px-2.5 rounded-lg border border-border/60 bg-muted/30 text-[11px] font-mono tabular-nums">
            <span className="text-muted-foreground">Floating PnL:</span>
            <span
              className={cn(
                "font-bold",
                floatingPnl >= 0 ? "text-bull" : "text-bear"
              )}
            >
              {floatingPnl >= 0
                ? `+$${floatingPnl.toFixed(2)}`
                : `-$${Math.abs(floatingPnl).toFixed(2)}`}
            </span>
          </div>
        )}

        {/* P4: RankChip — Hành trình ở chrome, không đụng chart */}
        <RankChip progression={progression ?? null} />

        {/* AI Copilot Drawer */}
        <ChatDrawer />

        {/* Toggle Context Rail Button */}
        {onToggleContextRail && (
          <button
            type="button"
            onClick={onToggleContextRail}
            className={cn(
              "hidden xl:inline-flex items-center justify-center size-8 rounded-lg border transition-colors cursor-pointer",
              showContextRail
                ? "border-primary/40 text-primary bg-primary/10 hover:bg-primary/20"
                : "border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted/60"
            )}
            title={showContextRail ? "Ẩn thanh ngữ cảnh (Context Rail)" : "Hiện thanh ngữ cảnh (Context Rail)"}
          >
            <PanelRightIcon className="size-4" />
          </button>
        )}

        {/* Command Palette Trigger (⌘K) - Desktop/Tablet only */}
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="hidden sm:inline-flex items-center gap-1.5 py-1 px-2.5 rounded-lg border border-border/70 bg-muted/40 text-[11px] font-mono text-muted-foreground hover:text-foreground hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary transition-colors cursor-pointer"
          title="Mở bảng lệnh (⌘K)"
        >
          <span>⌘K</span>
        </button>
      </div>
    </header>
  );
}
