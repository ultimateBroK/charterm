"use client";

import { type FC, memo, useCallback, useMemo } from "react";
import { FileTextIcon, PlusIcon, SearchIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  useNotebookStore,
  todayStr,
  formatDateDisplay,
  formatDateWeekday,
  type NotebookEntry,
} from "./notebook-store";

type NotebookSidebarProps = {
  activeDate: string;
  onSelectDate: (date: string) => void;
  className?: string;
};

export const NotebookSidebar: FC<NotebookSidebarProps> = memo(({
  activeDate,
  onSelectDate,
  className,
}) => {
  const entries = useNotebookStore((s) => s.entries);
  const searchQuery = useNotebookStore((s) => s.searchQuery);
  const setSearchQuery = useNotebookStore((s) => s.setSearchQuery);
  const today = todayStr();

  const filtered: NotebookEntry[] = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const all = Object.values(entries);
    if (!q) {
      return all.sort((a, b) => b.date.localeCompare(a.date));
    }
    return all
      .filter(
        (e) =>
          e.content.toLowerCase().includes(q) ||
          formatDateDisplay(e.date).includes(q),
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [entries, searchQuery]);

  const handleToday = useCallback(() => {
    onSelectDate(today);
  }, [onSelectDate, today]);

  return (
    <aside
      className={cn(
        "flex h-full flex-col border-r border-border/40",
        className,
      )}
    >
      <div className="flex shrink-0 items-center gap-2 border-b border-border/15 px-3 py-3">
        <button
          type="button"
          onClick={handleToday}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-500 transition-all hover:bg-emerald-500/20"
        >
          <PlusIcon className="size-3.5" />
          Hôm nay
        </button>
      </div>

      <div className="shrink-0 px-3 py-2">
        <div className="relative">
          <SearchIcon className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm kiếm..."
            className="h-8 rounded-lg border-border bg-muted/40 pl-9 text-xs"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2 py-1">
        {filtered.length === 0 && (
          <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
            <FileTextIcon className="size-8 text-muted-foreground/30" />
            <p className="text-xs text-muted-foreground">Chưa có ghi chú nào</p>
          </div>
        )}
        {filtered.map((entry) => {
          const isActive = entry.date === activeDate;
          const wordCount = entry.content.trim()
            ? entry.content.trim().split(/\s+/).length
            : 0;
          const charCount = entry.content.length;

          return (
            <button
              key={entry.date}
              type="button"
              onClick={() => onSelectDate(entry.date)}
              className={cn(
                "group relative flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition-all",
                isActive
                  ? "bg-primary/10 border border-primary/25 font-bold text-primary"
                  : "border border-transparent hover:bg-muted/50 text-muted-foreground",
              )}
            >
              <div className="flex shrink-0 flex-col items-center">
                <span className="text-[11px] font-semibold leading-tight">
                  {formatDateWeekday(entry.date)}
                </span>
              </div>
              <div className="flex flex-1 flex-col overflow-hidden">
                <span
                  className={cn(
                    "truncate text-sm font-semibold",
                    isActive && "text-primary",
                  )}
                >
                  {formatDateDisplay(entry.date)}
                </span>
                <span className="truncate text-[11px] text-muted-foreground/70">
                  {wordCount > 0
                    ? `${wordCount} từ · ${charCount} ký tự`
                    : "Trống"}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </aside>
  );
});
NotebookSidebar.displayName = "NotebookSidebar";
