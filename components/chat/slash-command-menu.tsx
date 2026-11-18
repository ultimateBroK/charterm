"use client";

import React, { useEffect, useState, useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { SPRING_SNAPPY, useMotionSafe } from "@/lib/motion";
import {
  BookOpenIcon,
  CalendarIcon,
  ClockIcon,
  GlobeIcon,
  HelpCircleIcon,
  LineChartIcon,
  LayersIcon,
  TrendingUpIcon,
  DollarSignIcon,
  SparklesIcon,
} from "lucide-react";
import {
  filterSlashCommands,
  shouldShowSlashMenu,
  slashMenuQuery,
} from "@/lib/chat/slash-menu-state";
import type { DeskSlashCommand } from "@/lib/desk/slash-commands";
import { Button } from "@/components/panelui/button";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

function getCategoryIcon(cmd: DeskSlashCommand) {
  switch (cmd.id) {
    case "plan-news":
      return <SparklesIcon className="size-4 text-warn" />;
    case "plan":
      return <BookOpenIcon className="size-4 text-bull" />;
    case "smc":
      return <LayersIcon className="size-4 text-info" />;
    case "news":
      return <CalendarIcon className="size-4 text-info" />;
    case "session":
      return <ClockIcon className="size-4 text-warn" />;
    case "web":
      return <GlobeIcon className="size-4 text-info" />;
    case "corr":
    case "compare":
      return <LineChartIcon className="size-4 text-info" />;
    case "price":
      return <DollarSignIcon className="size-4 text-bull" />;
    default:
      return <HelpCircleIcon className="size-4 text-muted-foreground" />;
  }
}

export function SlashCommandMenu({
  input,
  onSelect,
  onClose,
}: {
  input: string;
  onSelect: (cmd: DeskSlashCommand) => void;
  onClose?: () => void;
}) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const { shouldReduceMotion } = useMotionSafe();
  const [selectedIndex, setSelectedIndex] = useState(0);
  // Raw input the user dismissed with Escape; typing a different token reopens the menu.
  const [dismissedQuery, setDismissedQuery] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const trimmed = input.trim();
  const query = slashMenuQuery(input) ?? "";
  const isSlash = shouldShowSlashMenu(input, dismissedQuery);
  const filtered = filterSlashCommands(input);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isSlash || filtered.length === 0) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        e.stopPropagation();
        setSelectedIndex((prev) => (prev + 1) % filtered.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        e.stopPropagation();
        setSelectedIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
      } else if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        const selected = filtered[selectedIndex];
        if (selected) {
          onSelect(selected);
          onClose?.();
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setDismissedQuery(trimmed);
        onClose?.();
      }
    };

    // Use capture phase so we intercept Enter/Tab before textarea form submission
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [isSlash, filtered, selectedIndex, onSelect, onClose, trimmed]);

  useEffect(() => {
    const el = itemRefs.current[selectedIndex];
    if (el) {
      el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [selectedIndex]);

  const handleItemClick = (e: React.MouseEvent, cmd: DeskSlashCommand) => {
    e.preventDefault();
    e.stopPropagation();
    onSelect(cmd);
    onClose?.();
  };

  return (
    <AnimatePresence>
      {isSlash && filtered.length > 0 && (
        <motion.div
          key="slash-command-menu-popup"
          ref={menuRef}
          role="menu"
          aria-label="Slash Commands Menu"
          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
          animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.98, transition: { duration: 0.12 } }}
          transition={shouldReduceMotion ? { duration: 0.1 } : SPRING_SNAPPY}
          className="absolute bottom-full left-0 right-0 z-50 mb-2 max-h-72 overflow-y-auto rounded-xl border border-border/80 bg-background/95 p-1.5 shadow-[var(--glass-shadow-elevated)] backdrop-blur-md"
        >
          <div className="flex items-center justify-between px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground border-b border-border/40 mb-1">
            <span>{isVi ? `Gợi ý Slash Commands (${filtered.length})` : `Suggested Slash Commands (${filtered.length})`}</span>
            <span className="font-mono text-[9px] lowercase opacity-75">{isVi ? "Enter / Tab / ↑↓ để chọn" : "Enter / Tab / ↑↓ to select"}</span>
          </div>

          <div className="flex flex-col gap-0.5">
            {filtered.map((cmd, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <Button
                  key={cmd.id}
                  ref={(el) => {
                    itemRefs.current[idx] = el;
                  }}
                  variant="ghost"
                  fullWidth
                  onMouseDown={(e) => {
                    e.preventDefault(); // Prevents textarea from losing focus
                  }}
                  onClick={(e) => handleItemClick(e, cmd)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={cn(
                    "h-auto items-start justify-start gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-normal whitespace-normal touch-manipulation select-none",
                    isSelected
                      ? "bg-primary-soft text-primary font-medium shadow-xs ring-1 ring-primary/20 hover:not-disabled:bg-primary-soft hover:not-disabled:text-primary"
                      : "text-foreground hover:not-disabled:bg-muted/60",
                  )}
                >
                  <div className="mt-0.5 shrink-0">{getCategoryIcon(cmd)}</div>
                  <div className="flex flex-1 flex-col gap-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold tracking-tight text-foreground">
                        {cmd.command}
                      </span>
                      {cmd.aliases.length > 0 ? (
                        <span className="font-mono text-[10px] text-muted-foreground/80">
                          ({cmd.aliases.join(", ")})
                        </span>
                      ) : null}
                      <span className="ml-auto text-[10px] font-mono text-muted-foreground/60 truncate">
                        {cmd.example}
                      </span>
                    </div>
                    <span className="text-[11px] text-muted-foreground line-clamp-1">
                      {cmd.label} · {cmd.description}
                    </span>
                  </div>
                </Button>
              );
            })}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
