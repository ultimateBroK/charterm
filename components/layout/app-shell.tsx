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
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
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
const SIDEBAR_SIZE_KEY = "chat-lab:sidebar-size";

function SidebarBrand() {
  return (
    <div className="mb-3 px-2">
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        Threads
      </p>
      <h1 className="mt-1 text-sm font-semibold">Chat Lab</h1>
      <p className="mt-0.5 text-xs text-muted-foreground">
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
  const [sidebarSize, setSidebarSize] = useState(18);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "1");
      const size = Number(localStorage.getItem(SIDEBAR_SIZE_KEY));
      if (Number.isFinite(size) && size >= 12 && size <= 40) {
        setSidebarSize(size);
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

  const aui = useAui({
    tools: Tools({ toolkit: labToolkit }),
    suggestions: Suggestions([
      {
        title: "XAUUSD candle",
        label: "nến vàng 7 ngày",
        prompt:
          "Phân tích XAUUSD timeframe h1 7 ngày, dùng chart nến (candle).",
      },
      {
        title: "USDJPY",
        label: "phân tích major",
        prompt: "Phân tích USDJPY h1 5 ngày với candle chart.",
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

  const shell = (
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

      {/* Desktop layout */}
      <div className="relative z-10 hidden h-full min-h-0 w-full md:flex">
        {collapsed ? (
          <>
            <div className="flex w-12 shrink-0 flex-col items-center border-r border-border/50 bg-background/60 py-3 backdrop-blur-xl">
              <Button
                variant="ghost"
                size="icon"
                className="size-8"
                onClick={toggleCollapsed}
                aria-label="Mở sidebar"
              >
                <PanelLeftOpenIcon className="size-4" />
              </Button>
            </div>
            <div className="flex min-w-0 flex-1 flex-col">
              <ShellHeader
                collapsed={collapsed}
                onToggleSidebar={toggleCollapsed}
                settings={settings}
                onSettingsChange={onSettingsChange}
                showDesktopToggle={false}
              />
              <main className="min-h-0 flex-1 bg-transparent [&_.aui-thread-root]:bg-transparent">
                <Thread components={{ Welcome: ChatWelcome }} />
              </main>
            </div>
          </>
        ) : (
          <ResizablePanelGroup
            orientation="horizontal"
            className="h-full w-full"
            onLayoutChanged={(layout) => {
              const first = Object.values(layout)[0];
              const s =
                typeof first === "number"
                  ? first
                  : typeof first === "string"
                    ? Number(first)
                    : NaN;
              if (Number.isFinite(s) && s >= 12 && s <= 40) {
                setSidebarSize(s);
                try {
                  localStorage.setItem(SIDEBAR_SIZE_KEY, String(s));
                } catch {
                  /* ignore */
                }
              }
            }}
          >
            <ResizablePanel
              defaultSize={`${sidebarSize}`}
              minSize="12"
              maxSize="36"
              className="border-r border-border/50 bg-background/60 backdrop-blur-xl"
            >
              <div className="flex h-full flex-col p-3">
                <div className="mb-1 flex items-start justify-between gap-1">
                  <SidebarBrand />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 shrink-0"
                    onClick={toggleCollapsed}
                    aria-label="Thu nhỏ sidebar"
                  >
                    <PanelLeftCloseIcon className="size-4" />
                  </Button>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto">
                  <ThreadList />
                </div>
              </div>
            </ResizablePanel>
            <ResizableHandle withHandle className="bg-border/40" />
            <ResizablePanel defaultSize={`${100 - sidebarSize}`} minSize="50">
              <div className="flex h-full min-h-0 flex-col">
                <ShellHeader
                  collapsed={collapsed}
                  onToggleSidebar={toggleCollapsed}
                  settings={settings}
                  onSettingsChange={onSettingsChange}
                  showDesktopToggle={false}
                />
                <main className="min-h-0 flex-1 bg-transparent [&_.aui-thread-root]:bg-transparent">
                  <Thread components={{ Welcome: ChatWelcome }} />
                </main>
              </div>
            </ResizablePanel>
          </ResizablePanelGroup>
        )}
      </div>

      {/* Mobile */}
      <div className="relative z-10 flex h-full min-h-0 w-full flex-col md:hidden">
        <ShellHeader
          collapsed={collapsed}
          onToggleSidebar={toggleCollapsed}
          settings={settings}
          onSettingsChange={onSettingsChange}
          showDesktopToggle={false}
          mobileMenu
        />
        <main className="min-h-0 flex-1 bg-transparent [&_.aui-thread-root]:bg-transparent">
          <Thread components={{ Welcome: ChatWelcome }} />
        </main>
      </div>
    </div>
  );

  return <AuiProvider value={aui}>{shell}</AuiProvider>;
}

function ShellHeader({
  settings,
  onSettingsChange,
  onToggleSidebar,
  collapsed,
  showDesktopToggle,
  mobileMenu,
}: {
  settings: LabSettings;
  onSettingsChange: (next: LabSettings) => void;
  onToggleSidebar: () => void;
  collapsed: boolean;
  showDesktopToggle: boolean;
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

        {showDesktopToggle ? (
          <Button
            variant="ghost"
            size="icon"
            className="hidden size-8 md:inline-flex"
            onClick={onToggleSidebar}
            aria-label={collapsed ? "Mở sidebar" : "Thu nhỏ sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpenIcon className="size-4" />
            ) : (
              <PanelLeftCloseIcon className="size-4" />
            )}
          </Button>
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
