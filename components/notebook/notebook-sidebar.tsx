"use client";

import { type FC, memo, useCallback, useMemo, useState } from "react";
import {
  FileTextIcon,
  PanelLeftCloseIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
  CalendarIcon,
  SparklesIcon,
  TagIcon,
  FilterIcon,
  ClockIcon,
} from "lucide-react";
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

type FilterType = "all" | "written" | "recent";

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

  const [activeFilter, setActiveFilter] = useState<FilterType>("all");

  // Generate past 7 days for quick day-strip navigation
  const past7Days = useMemo(() => {
    const list: string[] = [];
    const todayDate = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(todayDate);
      d.setDate(todayDate.getDate() - i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      list.push(`${y}-${m}-${day}`);
    }
    return list;
  }, []);

  const filtered: NotebookEntry[] = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    let all = Object.values(entries);

    // Apply quick filters
    if (activeFilter === "written") {
      all = all.filter((e) => e.content && e.content.trim().length > 0);
    } else if (activeFilter === "recent") {
      const recentDates = new Set(past7Days);
      all = all.filter((e) => recentDates.has(e.date));
    }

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
  }, [entries, searchQuery, activeFilter, past7Days]);

  const totalEntriesCount = Object.keys(entries).length;
  const writtenEntriesCount = Object.values(entries).filter((e) => e.content?.trim()).length;

  const handleToday = useCallback(() => {
    onSelectDate(today);
  }, [onSelectDate, today]);

  const handleDelete = useCallback(
    (e: React.MouseEvent, date: string) => {
      e.stopPropagation();
      deleteEntry(date);
      if (date === activeDate) {
        const remainingDates = Object.keys(entries).filter((d) => d !== date);
        if (remainingDates.length > 0) {
          onSelectDate(remainingDates.sort().reverse()[0]);
        } else {
          onSelectDate(today);
        }
      }
    },
    [deleteEntry, activeDate, entries, onSelectDate, today],
  );

  return (
    <aside
      style={style}
      className={cn(
        "glass-surface flex h-full flex-col rounded-2xl md:rounded-3xl shadow-xs overflow-hidden select-none",
        className,
      )}
    >
      {/* 1. Header Toolbar */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b glass-hairline px-3.5 py-3 glass-nav">
        <div className="flex items-center gap-2">
          <div className="glass-chip flex h-8 w-8 items-center justify-center rounded-xl text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/20 shadow-xs">
            <FileTextIcon className="size-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-foreground">
              {isVi ? "Nhật Ký & Ghi Chú" : "Journal & Notes"}
            </h3>
            <span className="text-[10px] text-muted-foreground font-mono">
              {writtenEntriesCount} {isVi ? "bản ghi" : "entries"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <motion.button
            type="button"
            onClick={handleToday}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="flex items-center gap-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1.5 text-xs font-bold shadow-xs cursor-pointer transition-all"
            title={isVi ? "Mở ngày hôm nay" : "Open today"}
          >
            <PlusIcon className="size-3.5" />
            <span className="text-[11px]">{isVi ? "Hôm nay" : "Today"}</span>
          </motion.button>

          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="glass-chip flex size-8 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-all hover:text-foreground cursor-pointer"
              title={isVi ? "Thu gọn danh sách" : "Collapse list"}
            >
              <PanelLeftCloseIcon className="size-4" />
            </button>
          )}
        </div>
      </div>

      {/* 2. Mini Day-Strip Switcher (Past 7 Days quick access) */}
      <div className="shrink-0 px-3 py-2 border-b glass-hairline bg-card/20">
        <div className="flex items-center justify-between mb-1 text-[10px] text-muted-foreground font-medium px-0.5">
          <span className="flex items-center gap-1">
            <CalendarIcon className="size-3 text-emerald-500" />
            {isVi ? "Tuần này" : "This Week"}
          </span>
          <span className="font-mono text-[9px]">{formatDateDisplay(today)}</span>
        </div>
        <div className="grid grid-cols-7 gap-1">
          {past7Days.map((dateStr) => {
            const isSelected = activeDate === dateStr;
            const isToday = dateStr === today;
            const hasContent = Boolean(entries[dateStr]?.content?.trim());
            const dayNum = dateStr.split("-")[2];
            const weekday = formatDateWeekday(dateStr);

            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => onSelectDate(dateStr)}
                className={cn(
                  "relative flex flex-col items-center py-1 px-0.5 rounded-lg text-[10px] transition-all cursor-pointer",
                  isSelected
                    ? "bg-emerald-600 text-white font-bold shadow-xs glass-accent-ring"
                    : isToday
                      ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold border border-emerald-500/30"
                      : "glass-chip text-muted-foreground hover:text-foreground hover:bg-muted/50"
                )}
                title={formatDateDisplay(dateStr)}
              >
                <span className="text-[8px] uppercase tracking-tighter opacity-80">{weekday}</span>
                <span className="text-xs font-mono font-bold leading-tight">{dayNum}</span>
                {hasContent && !isSelected && (
                  <span className="size-1 rounded-full bg-emerald-500 mt-0.5" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Search & Filter Bar */}
      <div className="shrink-0 px-3 py-2 space-y-2 border-b glass-hairline">
        <div className="relative">
          <SearchIcon className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            name="notebook_notes_search"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            data-lpignore="true"
            data-1p-ignore="true"
            data-bwignore="true"
            data-form-type="other"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isVi ? "Tìm kiếm nội dung ghi chú..." : "Search note contents..."}
            className="glass-inset h-8 rounded-xl pl-8 pr-2 text-xs shadow-inner focus-visible:ring-emerald-500/30 [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1">
          {(
            [
              { key: "all", labelVi: "Tất cả", labelEn: "All" },
              { key: "written", labelVi: "Đã viết", labelEn: "Written" },
              { key: "recent", labelVi: "Gần đây", labelEn: "Recent" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveFilter(tab.key)}
              className={cn(
                "px-2 py-0.5 rounded-lg text-[10px] font-semibold transition-all cursor-pointer",
                activeFilter === tab.key
                  ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-bold"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
              )}
            >
              {isVi ? tab.labelVi : tab.labelEn}
            </button>
          ))}
        </div>
      </div>

      {/* 4. Filtered Entries List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5 scrollbar-thin">
        {filtered.length === 0 && (
          <div className="flex flex-col items-center justify-center gap-2 py-10 px-4 text-center">
            <div className="glass-chip flex size-10 items-center justify-center rounded-2xl text-muted-foreground/40">
              <FileTextIcon className="size-5" />
            </div>
            <p className="text-xs text-muted-foreground font-medium">
              {searchQuery
                ? (isVi ? "Không tìm thấy ghi chú phù hợp" : "No matching notes found")
                : (isVi ? "Chưa có ghi chú nào được tạo" : "No notes yet")}
            </p>
          </div>
        )}

        <AnimatePresence initial={false} mode="popLayout">
          {filtered.map((entry) => {
            const isActive = entry.date === activeDate;
            const content = entry.content.trim();
            const wordCount = content ? content.split(/\s+/).length : 0;
            const lines = content.split("\n").filter(Boolean);
            const firstLine = lines[0]?.replace(/^[#\s\-*]+/, "") || (isVi ? "Ghi chú trống" : "Empty note");
            const previewSnippet = lines.slice(1).join(" ").slice(0, 65);

            return (
              <motion.div
                key={entry.date}
                layout
                initial={{ opacity: 0, scale: 0.94, y: -8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{
                  opacity: 0,
                  scale: 0.9,
                  height: 0,
                  marginTop: 0,
                  marginBottom: 0,
                  transition: { duration: 0.2, ease: [0.32, 0, 0.67, 0] },
                }}
                transition={{
                  type: "spring",
                  stiffness: 420,
                  damping: 32,
                  mass: 0.8,
                }}
                className="relative overflow-hidden rounded-xl"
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
                    "group relative flex w-full flex-col gap-1 rounded-xl p-2.5 text-left transition-colors cursor-pointer select-none",
                    isActive
                      ? "text-foreground"
                      : "hover:bg-muted/40 text-muted-foreground hover:text-foreground border border-transparent"
                  )}
                >
                  {/* Active selection glowing pill that smoothly glides between notes */}
                  {isActive && (
                    <motion.div
                      layoutId="active-notebook-item-pill"
                      className="absolute inset-0 rounded-xl glass-surface glass-accent-ring shadow-xs z-0 pointer-events-none"
                      transition={{ type: "spring", stiffness: 450, damping: 32 }}
                    />
                  )}

                  <div className="relative z-10 flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className={cn(
                        "text-[10px] font-bold px-1.5 py-0.5 rounded-md transition-colors",
                        isActive
                          ? "bg-emerald-500 text-white font-extrabold"
                          : "glass-chip text-muted-foreground"
                      )}>
                        {formatDateWeekday(entry.date)}
                      </span>
                      <span className={cn(
                        "text-xs font-bold font-mono tracking-tight transition-colors",
                        isActive ? "text-emerald-600 dark:text-emerald-400 font-extrabold" : "text-foreground"
                      )}>
                        {formatDateDisplay(entry.date)}
                      </span>
                      {entry.date === today && (
                        <span className="text-[9px] px-1 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold uppercase">
                          {isVi ? "Nay" : "Today"}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <span className="text-[10px] text-muted-foreground font-mono">
                        {wordCount > 0 ? `${wordCount}w` : "0w"}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => handleDelete(e, entry.date)}
                        title={isVi ? "Xóa ghi chú này" : "Delete this note"}
                        className="opacity-0 group-hover:opacity-100 p-1 text-muted-foreground hover:text-rose-500 rounded-md hover:bg-rose-500/10 transition-all cursor-pointer"
                      >
                        <Trash2Icon className="size-3" />
                      </button>
                    </div>
                  </div>

                  {/* Preview Title & Excerpt */}
                  <div className="relative z-10 pl-0.5 space-y-0.5">
                    <p className={cn(
                      "text-xs font-semibold truncate transition-colors",
                      isActive ? "text-foreground font-bold" : "text-foreground/90"
                    )}>
                      {firstLine}
                    </p>
                    {previewSnippet && (
                      <p className="text-[11px] text-muted-foreground truncate leading-tight">
                        {previewSnippet}...
                      </p>
                    )}
                  </div>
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
