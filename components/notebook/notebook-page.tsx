"use client";

import { useCallback, useEffect, useState } from "react";
import { PanelLeftOpenIcon } from "lucide-react";
import { todayStr } from "./notebook-store";
import { NotebookSidebar } from "./notebook-sidebar";
import { NotebookEditor } from "./notebook-editor";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const SIDEBAR_WIDTH_KEY = "chat-lab:notebook-sidebar-width";
const SIDEBAR_COLLAPSED_KEY = "chat-lab:notebook-sidebar-collapsed";
const DEFAULT_SIDEBAR_WIDTH = 280;
const MIN_SIDEBAR_WIDTH = 200;
const MAX_SIDEBAR_WIDTH = 450;

export function NotebookPage() {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [activeDate, setActiveDate] = useState<string>(() => todayStr());

  const [collapsed, setCollapsed] = useState<boolean>(false);
  const [sidebarWidth, setSidebarWidth] = useState<number>(DEFAULT_SIDEBAR_WIDTH);
  const [isResizing, setIsResizing] = useState<boolean>(false);
  const [enableTransition, setEnableTransition] = useState<boolean>(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "1") {
        setCollapsed(true);
      }
      const savedWidth = localStorage.getItem(SIDEBAR_WIDTH_KEY);
      if (savedWidth) {
        const num = parseInt(savedWidth, 10);
        if (!isNaN(num) && num >= MIN_SIDEBAR_WIDTH && num <= MAX_SIDEBAR_WIDTH) {
          setSidebarWidth(num);
        }
      }
    } catch {
      /* ignore */
    }

    const timer = setTimeout(() => setEnableTransition(true), 150);
    return () => clearTimeout(timer);
  }, []);

  const handleSelectDate = useCallback((date: string) => {
    setActiveDate(date);
  }, []);

  const toggleCollapsed = useCallback(() => {
    setEnableTransition(true);
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (collapsed) return;
      e.preventDefault();
      setIsResizing(true);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
      const startX = e.clientX;
      const startWidth = sidebarWidth;

      const onMouseMove = (moveEvent: MouseEvent) => {
        const delta = moveEvent.clientX - startX;
        const nextWidth = Math.min(
          Math.max(startWidth + delta, MIN_SIDEBAR_WIDTH),
          MAX_SIDEBAR_WIDTH
        );
        setSidebarWidth(nextWidth);
      };

      const onMouseUp = () => {
        setIsResizing(false);
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
        globalThis.removeEventListener("mousemove", onMouseMove);
        globalThis.removeEventListener("mouseup", onMouseUp);
        setSidebarWidth((latestWidth) => {
          try {
            localStorage.setItem(SIDEBAR_WIDTH_KEY, String(latestWidth));
          } catch {
            /* ignore */
          }
          return latestWidth;
        });
      };

      globalThis.addEventListener("mousemove", onMouseMove);
      globalThis.addEventListener("mouseup", onMouseUp);
    },
    [collapsed, sidebarWidth]
  );

  const handleDoubleClick = useCallback(() => {
    setSidebarWidth(DEFAULT_SIDEBAR_WIDTH);
    try {
      localStorage.setItem(SIDEBAR_WIDTH_KEY, String(DEFAULT_SIDEBAR_WIDTH));
    } catch {
      /* ignore */
    }
  }, []);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (collapsed) return;
      let nextWidth = sidebarWidth;
      if (e.key === "ArrowLeft") {
        nextWidth = Math.max(sidebarWidth - 10, MIN_SIDEBAR_WIDTH);
      } else if (e.key === "ArrowRight") {
        nextWidth = Math.min(sidebarWidth + 10, MAX_SIDEBAR_WIDTH);
      } else if (e.key === "Home") {
        nextWidth = MIN_SIDEBAR_WIDTH;
      } else if (e.key === "End") {
        nextWidth = MAX_SIDEBAR_WIDTH;
      } else {
        return;
      }
      e.preventDefault();
      setSidebarWidth(nextWidth);
      try {
        localStorage.setItem(SIDEBAR_WIDTH_KEY, String(nextWidth));
      } catch {
        /* ignore */
      }
    },
    [collapsed, sidebarWidth]
  );

  return (
    <div
      className={cn(
        "relative flex h-full w-full gap-2 md:gap-3 p-3 overflow-hidden bg-background select-none",
        isResizing && "cursor-col-resize select-none"
      )}
    >
      {/* Sidebar container matching DashboardShell main sidebar mechanism */}
      <div
        style={{ width: collapsed ? "0px" : `${sidebarWidth}px` }}
        className={cn(
          "relative shrink-0 flex h-full overflow-hidden",
          collapsed && "opacity-0 pointer-events-none -mr-2 md:-mr-3",
          isResizing || !enableTransition
            ? "transition-none select-none"
            : "transition-[width,opacity,margin] duration-200 ease-out"
        )}
      >
        <NotebookSidebar
          activeDate={activeDate}
          onSelectDate={handleSelectDate}
          onToggleCollapse={toggleCollapsed}
          style={{ width: `${sidebarWidth}px` }}
          className="shrink-0 h-full w-full"
        />

        {/* Resizable handle divider */}
        {!collapsed && (
          <div
            role="slider"
            aria-valuenow={sidebarWidth}
            aria-valuemin={MIN_SIDEBAR_WIDTH}
            aria-valuemax={MAX_SIDEBAR_WIDTH}
            tabIndex={0}
            onMouseDown={handleMouseDown}
            onDoubleClick={handleDoubleClick}
            onKeyDown={handleKeyDown}
            className={cn(
              "absolute -right-2 top-0 bottom-0 z-20 w-3 cursor-col-resize group flex items-center justify-center select-none touch-none",
              isResizing && "cursor-col-resize"
            )}
            title={isVi ? "Kéo để thay đổi kích thước danh sách ghi chú (Nhấp đôi để đặt lại)" : "Drag to resize note list (Double click to reset)"}
          >
            <div
              className={cn(
                "h-12 w-1.5 rounded-full bg-border/60 group-hover:bg-emerald-500/80 group-hover:w-2 transition-all shadow-xs",
                isResizing && "bg-emerald-500 w-2 scale-y-110"
              )}
            />
          </div>
        )}
      </div>

      {/* Button to expand sidebar when collapsed */}
      {collapsed && (
        <button
          type="button"
          onClick={toggleCollapsed}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-border/40 bg-card/60 text-muted-foreground transition-all duration-200 hover:bg-emerald-500/10 hover:text-emerald-600 dark:hover:text-emerald-400 shadow-xs cursor-pointer animate-in fade-in-0 zoom-in-95"
          title={isVi ? "Mở danh sách ghi chú" : "Open note list"}
        >
          <PanelLeftOpenIcon className="size-4" />
        </button>
      )}

      <NotebookEditor
        date={activeDate}
        className="flex-1 min-w-0"
      />
    </div>
  );
}



