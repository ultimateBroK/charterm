"use client";

import { useState, useEffect, useRef } from "react";
import {
  SearchIcon,
  ClockIcon,
  ActivityIcon,
  BookOpenCheckIcon,
} from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { Dialog } from "@/components/panelui/dialog";
import { FOREX_PAIRS } from "@/lib/forex/instruments";
import { getBrand } from "@/lib/brand";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface CommandItem {
  id: string;
  category: "symbol" | "timeframe";
  title: string;
  subtitle?: string;
  icon: React.ElementType;
  action: () => void;
  keywords?: string[];
}

export interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onOpen?: () => void;
  onSelectSymbol?: (symbol: string) => void;
  onSelectTimeframe?: (tf: string) => void;
}

export function CommandPalette({
  isOpen,
  onClose,
  onOpen,
  onSelectSymbol,
  onSelectTimeframe,
}: CommandPaletteProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [search, setSearch] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const navigate = useNavigate();

  // Auto-focus input on open
  useEffect(() => {
    if (isOpen) {
      setSearch("");
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Global keyboard shortcut (Ctrl+K / Cmd+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (isOpen) onClose();
        else onOpen?.();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose, onOpen]);

  // Build command catalogue
  const allCommands: CommandItem[] = [
    // Navigation Commands
    {
      id: "nav-playbook",
      category: "symbol" as const,
      title: isVi ? "Mở Price Action Playbook 2026" : "Open Price Action Playbook 2026",
      subtitle: isVi ? "Phễu 8 tầng, scorecard A+ và kiểm chứng 100 lệnh" : "8-stage funnel, A+ scorecard, and 100-trade audit",
      icon: BookOpenCheckIcon,
      action: () => {
        navigate({ to: "/model-lab" });
        onClose();
      },
      keywords: ["playbook", "price action", "scorecard", "dca", "a+", "model", "lab"],
    },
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

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <Dialog.Content
        variant="plain"
        blur
        showClose={false}
        className="sm:max-w-xl max-h-[min(32rem,calc(100dvh-2rem))] self-start mt-16 max-sm:self-end max-sm:mt-0"
      >
        <Dialog.Title className="sr-only">
          {isVi ? "Bảng lệnh nhanh" : "Command Palette"}
        </Dialog.Title>

        {/* Search Input Bar */}
        <Dialog.Header className="p-0">
          <div className="flex items-center gap-2.5 px-4 py-3 border-b border-border/40 dark:border-white/[0.08] bg-muted/20 dark:bg-[#030405]">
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
              placeholder={isVi ? "Gõ để tìm cặp tiền hoặc khung giờ (/15m)..." : "Type to search symbols or timeframes (/15m)..."}
              className="w-full bg-transparent text-sm font-mono placeholder:text-muted-foreground outline-none text-foreground"
            />
            <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-background dark:bg-black border border-border dark:border-white/[0.1] text-muted-foreground shrink-0">
              ESC
            </kbd>
          </div>
        </Dialog.Header>

        {/* Results List */}
        <Dialog.Body className="p-1.5">
          {filteredCommands.length === 0 ? (
            <div className="py-8 text-center text-xs font-mono text-muted-foreground">
              {isVi ? "Không tìm thấy lệnh hoặc cặp tiền phù hợp." : "No matching command or symbol found."}
            </div>
          ) : (
            <Dialog.List className="mx-0 gap-0.5">
              {filteredCommands.map((cmd, idx) => {
                const Icon = cmd.icon;
                const isSelected = idx === selectedIndex;
                return (
                  <Dialog.ListItem
                    key={cmd.id}
                    selected={isSelected}
                    onSelect={cmd.action}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    meta={
                      <span className="text-[10px] uppercase font-semibold font-mono">
                        {cmd.category}
                      </span>
                    }
                    className={cn(
                      "h-auto py-2 px-3 font-mono",
                      isSelected ? "text-primary" : "text-foreground"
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
                          <span className="text-[11px] text-muted-foreground truncate">{cmd.subtitle}</span>
                        )}
                      </div>
                    </div>
                  </Dialog.ListItem>
                );
              })}
            </Dialog.List>
          )}
        </Dialog.Body>

        {/* Footer Hint */}
        <Dialog.Footer className="justify-between px-4 py-2 bg-muted/10 dark:bg-[#030405] dark:border-white/[0.08] text-[11px] font-mono text-muted-foreground">
          <div className="flex items-center gap-3">
            <span>{isVi ? "↑↓ di chuyển" : "↑↓ navigate"}</span>
            <span>{isVi ? "↵ chọn" : "↵ select"}</span>
            <span>{isVi ? "ESC thoát" : "ESC close"}</span>
          </div>
          <span>{`${getBrand().name} Terminal v2`}</span>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>
  );
}
