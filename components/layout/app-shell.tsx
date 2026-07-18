"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AssistantRuntimeProvider,
  AuiProvider,
  Suggestions,
  Tools,
  useAui,
} from "@assistant-ui/react";
import { AssistantChatTransport } from "@assistant-ui/react-ai-sdk";
import {
  MenuIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
} from "lucide-react";
import { useTheme } from "next-themes";

import { Thread } from "@/components/assistant-ui/thread";
import { ThreadList } from "@/components/assistant-ui/thread-list";
import { EmeraldAurora } from "@/components/effects/emerald-aurora";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useLabChatRuntime } from "@/hooks/use-lab-chat-runtime";
import { cn } from "@/lib/utils";
import { labToolkit } from "@/toolkit";

import { ChatWelcome } from "./chat-welcome";
import { SettingsSheet, type LabSettings } from "./settings-sheet";
import { ThemeToggle } from "./theme-toggle";

const MODEL_ID =
  process.env.NEXT_PUBLIC_DEEPSEEK_MODEL ?? "deepseek-v4-flash";

const SIDEBAR_COLLAPSED_KEY = "chat-lab:sidebar-collapsed";
const SIDEBAR_WIDTH_KEY = "chat-lab:sidebar-width-px";
const DEFAULT_WIDTH = 256;
const MIN_WIDTH = 200;
const MAX_WIDTH = 420;
const COLLAPSED_WIDTH = 48;

function SidebarBrand({ compact }: { compact?: boolean }) {
  if (compact) return null;
  return (
    <div className="mb-3 min-w-0 px-2">
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        Threads
      </p>
      <h1 className="mt-1 truncate text-sm font-semibold">Chat Lab</h1>
      <p className="mt-0.5 truncate text-xs text-muted-foreground">
        Forex · Weather · history
      </p>
    </div>
  );
}

function ChatBody({
  settings,
  onSettingsChange,
}: {
  settings: LabSettings;
  onSettingsChange: (next: LabSettings) => void;
}) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme !== "light";

  const [collapsed, setCollapsed] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(DEFAULT_WIDTH);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "1");
      const w = Number(localStorage.getItem(SIDEBAR_WIDTH_KEY));
      if (Number.isFinite(w) && w >= MIN_WIDTH && w <= MAX_WIDTH) {
        setSidebarWidth(w);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((c) => {
      const next = !c;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: MouseEvent) => {
      const next = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, e.clientX));
      setSidebarWidth(next);
    };
    const onUp = () => {
      setDragging(false);
      try {
        localStorage.setItem(SIDEBAR_WIDTH_KEY, String(sidebarWidth));
      } catch {
        /* ignore */
      }
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [dragging, sidebarWidth]);

  const aui = useAui({
    tools: Tools({ toolkit: labToolkit }),
    suggestions: Suggestions([
      {
        title: "XAUUSD H1 nến",
        label: "7 ngày",
        prompt:
          "Phân tích XAUUSD timeframe h1 7 ngày, dùng chart nến (candle).",
      },
      {
        title: "XAUUSD M15",
        label: "từ 13/7 → nay",
        prompt:
          "Nghiên cứu chiến lược giao dịch vàng sắp tới dựa trên nến M15 từ ngày 13/7 đến mới nhất của XAUUSD. Dùng analyze_forex với timeframe m15, fromDate năm hiện tại, intent=strategy, chartStyle=candle.",
      },
      {
        title: "DXY vs EURUSD",
        label: "so sánh",
        prompt:
          "So sánh DXY và EURUSD trên chart chuẩn hoá 14 ngày timeframe h1.",
      },
      {
        title: "Thời tiết Hà Nội",
        label: "Open-Meteo",
        prompt: "Thời tiết Hà Nội hôm nay và 5 ngày tới như thế nào?",
      },
    ]),
  });

  const openWidth = sidebarWidth;
  const currentWidth = collapsed ? COLLAPSED_WIDTH : openWidth;

  return (
    <AuiProvider value={aui}>
      <div
        className={cn(
          "relative flex h-full min-h-0 w-full",
          isDark ? "bg-black" : "bg-background",
        )}
      >
        {isDark ? (
          <>
            <EmeraldAurora className="z-0 opacity-90" />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-b from-black/40 via-black/55 to-black/85"
            />
          </>
        ) : (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(ellipse_at_top,_oklch(0.95_0.04_160)_0%,_oklch(0.98_0.01_160)_45%,_white_100%)]"
          />
        )}

        {/* Desktop: animated width sidebar */}
        <div className="relative z-10 hidden h-full min-h-0 w-full md:flex">
          <aside
            className={cn(
              "relative flex h-full shrink-0 flex-col overflow-hidden border-r border-border/50 bg-background/60 backdrop-blur-xl",
              !dragging &&
                "transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
            )}
            style={{ width: currentWidth }}
            aria-label="Sidebar threads"
          >
            <div
              className={cn(
                "flex h-full flex-col p-3",
                collapsed && "items-center px-1.5",
              )}
            >
              <div
                className={cn(
                  "mb-1 flex items-start gap-1",
                  collapsed ? "justify-center" : "justify-between",
                )}
              >
                {!collapsed ? <SidebarBrand /> : null}
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 shrink-0"
                  onClick={toggleCollapsed}
                  aria-label={collapsed ? "Mở sidebar" : "Thu nhỏ sidebar"}
                  aria-expanded={!collapsed}
                >
                  {collapsed ? (
                    <PanelLeftOpenIcon className="size-4" />
                  ) : (
                    <PanelLeftCloseIcon className="size-4" />
                  )}
                </Button>
              </div>
              <div
                className={cn(
                  "min-h-0 flex-1 overflow-y-auto overflow-x-hidden transition-opacity duration-200",
                  collapsed
                    ? "pointer-events-none opacity-0"
                    : "opacity-100 delay-100",
                )}
              >
                <div className="min-w-[200px]">
                  <ThreadList />
                </div>
              </div>
            </div>

            {/* Drag handle — only when open */}
            {!collapsed ? (
              <button
                type="button"
                aria-label="Resize sidebar"
                className="absolute top-0 right-0 z-20 h-full w-1.5 cursor-col-resize bg-transparent hover:bg-emerald-500/30 active:bg-emerald-500/40"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
              />
            ) : null}
          </aside>

          <div className="flex min-w-0 flex-1 flex-col">
            <ShellHeader
              settings={settings}
              onSettingsChange={onSettingsChange}
            />
            <main className="min-h-0 flex-1 bg-transparent [&_.aui-thread-root]:bg-transparent">
              <Thread components={{ Welcome: ChatWelcome }} />
            </main>
          </div>
        </div>

        {/* Mobile */}
        <div className="relative z-10 flex h-full min-h-0 w-full flex-col md:hidden">
          <ShellHeader
            settings={settings}
            onSettingsChange={onSettingsChange}
            mobileMenu
          />
          <main className="min-h-0 flex-1 bg-transparent [&_.aui-thread-root]:bg-transparent">
            <Thread components={{ Welcome: ChatWelcome }} />
          </main>
        </div>
      </div>
    </AuiProvider>
  );
}

function ShellHeader({
  settings,
  onSettingsChange,
  mobileMenu,
}: {
  settings: LabSettings;
  onSettingsChange: (next: LabSettings) => void;
  mobileMenu?: boolean;
}) {
  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border/50 bg-background/50 px-3 backdrop-blur-xl">
      <div className="flex items-center gap-2">
        {mobileMenu ? (
          <Sheet>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-8"
                aria-label="Mở danh sách thread"
              >
                <MenuIcon className="size-4" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 p-3">
              <SheetHeader className="px-1 text-left">
                <SheetTitle className="text-sm">Threads</SheetTitle>
              </SheetHeader>
              <div className="mt-2">
                <SidebarBrand />
                <ThreadList />
              </div>
            </SheetContent>
          </Sheet>
        ) : null}

        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">Chat</span>
          <Badge variant="outline" className="font-mono text-[10px]">
            {MODEL_ID}
          </Badge>
          {settings.thinking ? (
            <Badge variant="secondary" className="text-[10px]">
              thinking
            </Badge>
          ) : null}
        </div>
      </div>

      <div className="flex items-center gap-1">
        <ThemeToggle />
        <SettingsSheet
          settings={settings}
          onChange={onSettingsChange}
          modelId={MODEL_ID}
        />
      </div>
    </header>
  );
}

export function AppShell() {
  const [settings, setSettings] = useState<LabSettings>({ thinking: false });

  const transport = useMemo(
    () =>
      new AssistantChatTransport({
        api: "/api/chat",
        body: {
          thinking: settings.thinking,
        },
      }),
    [settings.thinking],
  );

  const runtime = useLabChatRuntime({ transport });

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <div className="h-full">
        <ChatBody settings={settings} onSettingsChange={setSettings} />
      </div>
    </AssistantRuntimeProvider>
  );
}
