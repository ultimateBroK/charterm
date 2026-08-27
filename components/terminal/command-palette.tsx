"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  SearchIcon,
  CandlestickChartIcon,
  SparklesIcon,
  ClockIcon,
  ShieldAlertIcon,
  ActivityIcon,
  CalendarIcon,
  LayersIcon,
} from "lucide-react";

import { FOREX_PAIRS } from "@/lib/forex/instruments";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface CommandItem {
  id: string;
  category: "symbol" | "timeframe" | "tool" | "nav";
  title: string;
  subtitle?: string;
  icon: React.ElementType;
  action: () => void;
  keywords?: string[];
}

export interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectSymbol?: (symbol: string) => void;
  onSelectTimeframe?: (tf: string) => void;
  onTriggerAi?: (query: string) => void;
}

export function CommandPalette({
  isOpen,
  onClose,
  onSelectSymbol,
  onSelectTimeframe,
  onTriggerAi,
}: CommandPaletteProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-focus input on open
  useEffect(() => {
    if (isOpen) {
      setSearch("");
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Global keyboard shortcut (Ctrl+K / Cmd+K / Escape)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (isOpen) onClose();
      } else if (e.key === "Escape" && isOpen) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Build command catalogue
  const allCommands: CommandItem[] = [
    // Timeframe Commands
    {
      id: "tf-m1",
      category: "timeframe",
      title: isVi ? "Khung 1 Phút (/1m)" : "1-Minute Timeframe (/1m)",
      subtitle: isVi ? "Scalping siêu ngắn" : "Ultra-short scalping",
      icon: ClockIcon,
      action: () => {
        onSelectTimeframe?.("m1");
        onClose();
      },
      keywords: ["1m", "m1", "1min", "scalp"],
    },
    {
      id: "tf-m5",
      category: "timeframe",
      title: isVi ? "Khung 5 Phút (/5m)" : "5-Minute Timeframe (/5m)",
      subtitle: isVi ? "Khung thực thi chuẩn SMC & Silver Bullet" : "Execution frame for SMC & Silver Bullet",
      icon: ClockIcon,
      action: () => {
        onSelectTimeframe?.("m5");
        onClose();
      },
      keywords: ["5m", "m5", "5min"],
    },
    {
      id: "tf-m15",
      category: "timeframe",
      title: isVi ? "Khung 15 Phút (/15m)" : "15-Minute Timeframe (/15m)",
      subtitle: isVi ? "Khung vào lệnh và kiểm tra CHOCH" : "Entry & CHOCH confirmation frame",
      icon: ClockIcon,
      action: () => {
        onSelectTimeframe?.("m15");
        onClose();
      },
      keywords: ["15m", "m15", "15min"],
    },
    {
      id: "tf-h1",
      category: "timeframe",
      title: isVi ? "Khung 1 Giờ (/1h)" : "1-Hour Timeframe (/1h)",
      subtitle: isVi ? "Khung định hướng cấu trúc chính (HTF)" : "Main structural trend & HTF context",
      icon: ClockIcon,
      action: () => {
        onSelectTimeframe?.("h1");
        onClose();
      },
      keywords: ["1h", "h1", "hour"],
    },
    {
      id: "tf-h4",
      category: "timeframe",
      title: isVi ? "Khung 4 Giờ (/4h)" : "4-Hour Timeframe (/4h)",
      subtitle: isVi ? "Cấu trúc Swing & Vùng tranh chấp lớn" : "Swing structure & major liquidity zones",
      icon: ClockIcon,
      action: () => {
        onSelectTimeframe?.("h4");
        onClose();
      },
      keywords: ["4h", "h4"],
    },
    {
      id: "tf-d1",
      category: "timeframe",
      title: isVi ? "Khung Daily (/1d)" : "Daily Timeframe (/1d)",
      subtitle: isVi ? "Xu hướng ngày và Daily Bias" : "Daily trend & Daily Bias",
      icon: ClockIcon,
      action: () => {
        onSelectTimeframe?.("d1");
        onClose();
      },
      keywords: ["d1", "1d", "daily", "ngay"],
    },

    // AI Tools Commands
    {
      id: "ai-smc",
      category: "tool",
      title: isVi ? "AI Phân Tích SMC" : "AI SMC Analysis",
      subtitle: isVi ? "Quét FVG, Order Block, CHOCH và Premium/Discount" : "Scan FVG, Order Block, CHOCH & Premium/Discount",
      icon: SparklesIcon,
      action: () => {
        onTriggerAi?.(isVi ? "Phân tích cấu trúc SMC toàn diện: FVG, Order Block, CHOCH và vùng thanh khoản." : "Comprehensive SMC analysis: FVG, Order Block, CHOCH & Liquidity pools.");
        onClose();
      },
      keywords: ["ai", "smc", "fvg", "ob", "liquidity"],
    },
    {
      id: "ai-calendar",
      category: "tool",
      title: isVi ? "AI Lịch Kinh Tế" : "AI Economic Calendar",
      subtitle: isVi ? "Tra cứu sự kiện tin tức tác động cao trong 24h tới" : "Upcoming high-impact economic news in next 24h",
      icon: CalendarIcon,
      action: () => {
        onTriggerAi?.(isVi ? "Tổng hợp các sự kiện lịch kinh tế tác động cao (High Impact) sắp diễn ra." : "Summarize upcoming high-impact economic calendar events.");
        onClose();
      },
      keywords: ["tin", "calendar", "news", "fomc", "cpi", "nfp"],
    },
    {
      id: "ai-risk",
      category: "tool",
      title: isVi ? "AI Quản Trị Rủi Ro & Lot" : "AI Risk & Position Sizer",
      subtitle: isVi ? "Tính khối lượng lot theo mức rủi ro % tài khoản" : "Calculate position lot size based on % risk",
      icon: ShieldAlertIcon,
      action: () => {
        onTriggerAi?.(isVi ? "Tính toán khối lượng vào lệnh (lot size) theo mức rủi ro 1% tài khoản." : "Calculate recommended lot size based on 1% account risk.");
        onClose();
      },
      keywords: ["risk", "lot", "size", "quan tri von", "sl"],
    },

    // Symbol commands
    ...Object.values(FOREX_PAIRS).map((inst) => ({
      id: `sym-${inst.symbol}`,
      category: "symbol" as const,
      title: `${inst.symbol} — ${inst.label}`,
      subtitle: `Decimals: ${inst.decimals}`,
      icon: ActivityIcon,
      action: () => {
        onSelectSymbol?.(inst.symbol);
        onClose();
      },
      keywords: [inst.symbol.toLowerCase(), inst.label.toLowerCase()],
    })),
  ];

  // Filter commands
  const query = search.trim().toLowerCase();
  const filteredCommands = allCommands.filter((cmd) => {
    if (!query) return true;
    if (cmd.title.toLowerCase().includes(query)) return true;
    if (cmd.subtitle?.toLowerCase().includes(query)) return true;
    if (cmd.keywords?.some((k) => k.includes(query))) return true;
    return false;
  }).slice(0, 12);

  // Keyboard navigation
  const handleKeyDownList = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, filteredCommands.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filteredCommands.length) % Math.max(1, filteredCommands.length));
    } else if (e.key === "Enter" && filteredCommands[selectedIndex]) {
      e.preventDefault();
      filteredCommands[selectedIndex]?.action();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4 bg-background/80 backdrop-blur-md animate-in fade-in duration-150">
      <div
        className="w-full max-w-xl rounded-2xl border border-border/60 bg-popover shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-border/40 bg-muted/20">
          <SearchIcon className="size-4 text-muted-foreground shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDownList}
            placeholder={isVi ? "Gõ tìm cặp tiền, khung giờ (/15m), hoặc lệnh AI..." : "Type symbol, timeframe (/15m), or AI command..."}
            className="w-full bg-transparent text-sm font-mono placeholder:text-muted-foreground/60 outline-none text-foreground"
          />
          <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-background border border-border text-muted-foreground shrink-0">
            ESC
          </kbd>
        </div>

        {/* Results List */}
        <div className="max-h-[360px] overflow-y-auto p-1.5 flex flex-col gap-0.5">
          {filteredCommands.length === 0 ? (
            <div className="py-8 text-center text-xs font-mono text-muted-foreground">
              {isVi ? "Không tìm thấy lệnh hoặc cặp tiền phù hợp." : "No matching command or symbol found."}
            </div>
          ) : (
            filteredCommands.map((cmd, idx) => {
              const Icon = cmd.icon;
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={cmd.id}
                  type="button"
                  onClick={cmd.action}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={cn(
                    "flex items-center justify-between px-3 py-2 rounded-xl text-left transition-colors font-mono",
                    isSelected ? "bg-primary/15 text-primary" : "text-foreground hover:bg-muted/40"
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={cn(
                        "size-7 rounded-lg flex items-center justify-center shrink-0 border",
                        isSelected
                          ? "bg-primary/20 border-primary/40 text-primary"
                          : "bg-muted/40 border-border/40 text-muted-foreground"
                      )}
                    >
                      <Icon className="size-3.5" />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-semibold truncate">{cmd.title}</span>
                      {cmd.subtitle && (
                        <span className="text-[10.5px] text-muted-foreground truncate">{cmd.subtitle}</span>
                      )}
                    </div>
                  </div>

                  <span className="text-[10px] text-muted-foreground/60 shrink-0 ml-2 uppercase font-medium">
                    {cmd.category}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {/* Footer Hint */}
        <div className="flex items-center justify-between px-4 py-2 border-t border-border/30 bg-muted/10 text-[10.5px] font-mono text-muted-foreground">
          <div className="flex items-center gap-3">
            <span>{isVi ? "↑↓ di chuyển" : "↑↓ navigate"}</span>
            <span>{isVi ? "↵ chọn" : "↵ select"}</span>
            <span>{isVi ? "ESC thoát" : "ESC close"}</span>
          </div>
          <span>Chart Lab Terminal v2</span>
        </div>
      </div>
    </div>
  );
}
