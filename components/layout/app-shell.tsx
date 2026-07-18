"use client";

import { useMemo, useState } from "react";
import {
  AssistantRuntimeProvider,
  AuiProvider,
  Suggestions,
  Tools,
  useAui,
} from "@assistant-ui/react";
import {
  AssistantChatTransport,
  useChatRuntime,
} from "@assistant-ui/react-ai-sdk";
import { MenuIcon } from "lucide-react";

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
import { labToolkit } from "@/toolkit";

import { ChatWelcome } from "./chat-welcome";
import { SettingsSheet, type LabSettings } from "./settings-sheet";
import { ThemeToggle } from "./theme-toggle";

const MODEL_ID =
  process.env.NEXT_PUBLIC_DEEPSEEK_MODEL ?? "deepseek-v4-flash";

function SidebarBrand() {
  return (
    <div className="mb-3 px-2">
      <p className="text-xs font-medium tracking-wide text-emerald-400/80 uppercase">
        Threads
      </p>
      <h1 className="mt-1 text-sm font-semibold text-emerald-50">Chat Lab</h1>
      <p className="mt-0.5 text-xs text-emerald-100/50">
        Forex · Weather · tool-ui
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
  const aui = useAui({
    tools: Tools({ toolkit: labToolkit }),
    suggestions: Suggestions([
      {
        title: "XAUUSD",
        label: "phân tích vàng 7 ngày",
        prompt:
          "Phân tích XAUUSD timeframe h1 7 ngày gần nhất: trend, biến động và chart close.",
      },
      {
        title: "DXY vs EURUSD",
        label: "so sánh sức mạnh",
        prompt:
          "So sánh DXY và EURUSD trên chart chuẩn hoá 14 ngày timeframe h1.",
      },
      {
        title: "GBPUSD range",
        label: "high/low/close",
        prompt:
          "Phân tích GBPUSD 5 ngày h1, dùng chart range high/low/close.",
      },
      {
        title: "Thời tiết Hà Nội",
        label: "Open-Meteo",
        prompt: "Thời tiết Hà Nội hôm nay và 5 ngày tới như thế nào?",
      },
    ]),
  });

  return (
    <AuiProvider value={aui}>
      <div className="relative flex h-full min-h-0 w-full bg-black">
        <EmeraldAurora className="z-0 opacity-90" />
        {/* Soft vignette so messages stay readable */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-b from-black/40 via-black/55 to-black/85"
        />

        <aside className="relative z-10 hidden w-64 shrink-0 border-r border-emerald-500/15 bg-black/55 p-3 backdrop-blur-xl md:flex md:flex-col">
          <SidebarBrand />
          <div className="min-h-0 flex-1 overflow-y-auto">
            <ThreadList />
          </div>
        </aside>

        <div className="relative z-10 flex min-w-0 flex-1 flex-col">
          <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-emerald-500/15 bg-black/50 px-3 backdrop-blur-xl">
            <div className="flex items-center gap-2">
              <Sheet>
                <SheetTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 text-emerald-100 md:hidden"
                    aria-label="Mở danh sách thread"
                  >
                    <MenuIcon className="size-4" />
                  </Button>
                </SheetTrigger>
                <SheetContent
                  side="left"
                  className="w-72 border-emerald-500/20 bg-black/95 p-3"
                >
                  <SheetHeader className="px-1 text-left">
                    <SheetTitle className="text-sm text-emerald-50">
                      Threads
                    </SheetTitle>
                  </SheetHeader>
                  <div className="mt-2">
                    <SidebarBrand />
                    <ThreadList />
                  </div>
                </SheetContent>
              </Sheet>

              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-emerald-50">Chat</span>
                <Badge
                  variant="outline"
                  className="border-emerald-500/30 bg-emerald-500/10 font-mono text-[10px] text-emerald-200"
                >
                  {MODEL_ID}
                </Badge>
                <Badge
                  variant="secondary"
                  className="bg-emerald-500/15 text-[10px] text-emerald-300"
                >
                  AMOLED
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

          <main className="min-h-0 flex-1 bg-transparent [&_.aui-thread-root]:bg-transparent">
            <Thread components={{ Welcome: ChatWelcome }} />
          </main>
        </div>
      </div>
    </AuiProvider>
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

  const runtime = useChatRuntime({ transport });

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <div className="h-full">
        <ChatBody settings={settings} onSettingsChange={setSettings} />
      </div>
    </AssistantRuntimeProvider>
  );
}
