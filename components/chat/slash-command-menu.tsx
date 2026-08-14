"use client";

import React, { useEffect, useState, useRef } from "react";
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
import { DESK_SLASH_COMMANDS, type DeskSlashCommand } from "@/lib/desk/slash-commands";
import { cn } from "@/lib/utils";

function getCategoryIcon(cmd: DeskSlashCommand) {
  switch (cmd.id) {
    case "plan-news":
      return <SparklesIcon className="size-4 text-amber-500 animate-pulse" />;
    case "plan-forecast":
      return <TrendingUpIcon className="size-4 text-purple-500 animate-pulse" />;
    case "plan":
      return <BookOpenIcon className="size-4 text-emerald-500" />;
    case "forecast":
      return <TrendingUpIcon className="size-4 text-purple-400" />;
    case "smc":
      return <LayersIcon className="size-4 text-indigo-500" />;
    case "news":
      return <CalendarIcon className="size-4 text-blue-500" />;
    case "session":
      return <ClockIcon className="size-4 text-sky-500" />;
    case "web":
      return <GlobeIcon className="size-4 text-teal-500" />;
    case "corr":
    case "compare":
      return <LineChartIcon className="size-4 text-cyan-500" />;
    case "price":
      return <DollarSignIcon className="size-4 text-emerald-400" />;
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
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const trimmed = input.trim();
  // Menu only shows when input starts with '/' AND has NO spaces (user is typing command name)
  const isSlash = trimmed.startsWith("/") && !trimmed.includes(" ") && !dismissed;

  const query = isSlash ? trimmed.slice(1).toLowerCase() : "";
  const filtered = isSlash
    ? DESK_SLASH_COMMANDS.filter((cmd) => {
        if (!query) return true;
        const nameMatch = cmd.command.slice(1).toLowerCase().includes(query);
        const aliasMatch = cmd.aliases.some((a) => a.replace("/", "").toLowerCase().includes(query));
        const labelMatch = cmd.label.toLowerCase().includes(query);
        return nameMatch || aliasMatch || labelMatch;
      })
    : [];

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Reset dismissed state when user clears or types a new single slash
  useEffect(() => {
    if (!trimmed.startsWith("/") || trimmed === "/" || trimmed.includes(" ")) {
      setDismissed(false);
    }
  }, [trimmed]);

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
          setDismissed(true);
          onSelect(selected);
          onClose?.();
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setDismissed(true);
        onClose?.();
      }
    };

    // Use capture phase so we intercept Enter/Tab before textarea form submission
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [isSlash, filtered, selectedIndex, onSelect, onClose]);

  useEffect(() => {
    const el = itemRefs.current[selectedIndex];
    if (el) {
      el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [selectedIndex]);

  if (!isSlash || filtered.length === 0) return null;

  const handleItemClick = (e: React.MouseEvent, cmd: DeskSlashCommand) => {
    e.preventDefault();
    e.stopPropagation();
    setDismissed(true);
    onSelect(cmd);
    onClose?.();
  };

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label="Slash Commands Menu"
      className="absolute bottom-full left-0 right-0 z-50 mb-2 max-h-72 overflow-y-auto rounded-xl border border-border/80 bg-background/95 p-1.5 shadow-2xl backdrop-blur-md animate-in fade-in-0 slide-in-from-bottom-2 duration-150"
    >
      <div className="flex items-center justify-between px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground border-b border-border/40 mb-1">
        <span>Gợi ý Slash Commands ({filtered.length})</span>
        <span className="font-mono text-[9px] lowercase opacity-75">Enter / Tab / ↑↓ để chọn</span>
      </div>

      <div className="flex flex-col gap-0.5">
        {filtered.map((cmd, idx) => {
          const isSelected = idx === selectedIndex;
          return (
            <button
              key={cmd.id}
              ref={(el) => {
                itemRefs.current[idx] = el;
              }}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault(); // Prevents textarea from losing focus
              }}
              onClick={(e) => handleItemClick(e, cmd)}
              onMouseEnter={() => setSelectedIndex(idx)}
              className={cn(
                "flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition-colors touch-manipulation cursor-pointer select-none",
                isSelected
                  ? "bg-primary-soft text-primary font-medium shadow-xs ring-1 ring-primary/20"
                  : "text-foreground hover:bg-muted/60",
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
                  {cmd.label} — {cmd.description}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
