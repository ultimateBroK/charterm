"use client";

import { type FC, memo, useCallback, useMemo } from "react";
import { FileTextIcon, PanelLeftCloseIcon, PlusIcon, SearchIcon, Trash2Icon } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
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
  onToggleCollapse?: () => void;
  className?: string;
  style?: React.CSSProperties;
};

export const NotebookSidebar: FC<NotebookSidebarProps> = memo(({
  activeDate,
  onSelectDate,
  onToggleCollapse,
  className,
  style,
}) => {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const entries = useNotebookStore((s) => s.entries);
  const searchQuery = useNotebookStore((s) => s.searchQuery);
  const setSearchQuery = useNotebookStore((s) => s.setSearchQuery);
  const deleteEntry = useNotebookStore((s) => s.deleteEntry);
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

  const handleDelete = useCallback(
    (e: React.MouseEvent, date: string) => {
      e.stopPropagation();
      deleteEntry(date);
    },
    [deleteEntry],
  );

  return (
    <aside
      style={style}
      className={cn(
        "flex h-full flex-col rounded-2xl md:rounded-3xl border border-border/40 bg-card/85 backdrop-blur-md shadow-xs overflow-hidden",
        className,
      )}
    >
      <div className="flex shrink-0 items-center gap-2 border-b border-border/20 px-3.5 py-3 bg-card/60">
        <motion.button
          type="button"
          onClick={handleToday}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-600 dark:text-emerald-400 shadow-xs transition-all hover:bg-emerald-500/20"
        >
          <PlusIcon className="size-3.5" />
          {isVi ? "Hôm nay" : "Today"}
        </motion.button>
        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="flex size-8 shrink-0 items-center justify-center rounded-xl border border-border/30 bg-muted/40 text-muted-foreground transition-all hover:bg-muted hover:text-foreground cursor-pointer"
            title={isVi ? "Thu gọn danh sách ghi chú" : "Collapse note list"}
          >
            <PanelLeftCloseIcon className="size-4" />
          </button>
        )}
      </div>

      <div className="shrink-0 px-3.5 py-2.5">
        <div className="relative">
          <SearchIcon className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isVi ? "Tìm kiếm ghi chú..." : "Search notes..."}
            className="h-8.5 rounded-xl border-border/40 bg-muted/40 pl-9 text-xs shadow-inner focus-visible:ring-emerald-500/30"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2.5 py-1.5 space-y-1 scrollbar-thin">
        {filtered.length === 0 && (
          <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
            <FileTextIcon className="size-8 text-muted-foreground/30" />
            <p className="text-xs text-muted-foreground font-medium">{isVi ? "Chưa có ghi chú nào" : "No notes found"}</p>
          </div>
        )}
        <AnimatePresence initial={false}>
          {filtered.map((entry) => {
            const isActive = entry.date === activeDate;
            const wordCount = entry.content.trim()
              ? entry.content.trim().split(/\s+/).length
              : 0;
            const charCount = entry.content.length;

            return (
              <motion.div
                key={entry.date}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.15 }}
                className="relative"
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectDate(entry.date)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      onSelectDate(entry.date);
                    }
                  }}
                  className={cn(
                    "group relative flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-left transition-all cursor-pointer select-none",
                    isActive
                      ? "text-emerald-600 dark:text-emerald-400 font-bold"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/40",
                  )}
                >
                  {isActive && (
                    <div className="absolute inset-0 rounded-xl bg-emerald-500/10 border border-emerald-500/25 shadow-xs z-0" />
                  )}

                  <div className="relative z-10 flex items-center gap-2.5 overflow-hidden">
                    <div className="flex shrink-0 flex-col items-center rounded-lg bg-muted/40 px-1.5 py-1 border border-border/30">
                      <span className="text-[10px] font-bold leading-none text-muted-foreground">
                        {formatDateWeekday(entry.date)}
                      </span>
                    </div>
                    <div className="flex flex-1 flex-col overflow-hidden">
                      <span
                        className={cn(
                          "truncate text-xs font-semibold",
                          isActive && "text-emerald-600 dark:text-emerald-400 font-extrabold",
                        )}
                      >
                        {formatDateDisplay(entry.date)}
                      </span>
                      <span className="truncate text-[10px] text-muted-foreground/70">
                        {wordCount > 0
                          ? `${wordCount} ${isVi ? "từ" : "words"} · ${charCount} ${isVi ? "ký tự" : "chars"}`
                          : (isVi ? "Trống" : "Empty")}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => handleDelete(e, entry.date)}
                    title={isVi ? "Xóa ghi chú này" : "Delete this note"}
                    className="relative z-10 opacity-0 group-hover:opacity-100 p-1 text-muted-foreground hover:text-red-500 rounded-md hover:bg-red-500/10 transition-all"
                  >
                    <Trash2Icon className="size-3.5" />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </aside>
  );
});
NotebookSidebar.displayName = "NotebookSidebar";

