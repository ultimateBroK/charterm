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
import { AmbientBackground } from "@/components/effects/ambient-bg";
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
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        Threads
      </p>
      <h1 className="mt-1 text-sm font-semibold">Chat Lab</h1>
      <p className="mt-0.5 text-xs text-muted-foreground">
        DeepSeek · tool-ui gallery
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
        title: "Thời tiết Hà Nội",
        label: "hôm nay & 5 ngày tới",
        prompt: "Thời tiết Hà Nội hôm nay và 5 ngày tới như thế nào?",
      },
      {
        title: "Stats demo",
        label: "hiển thị chỉ số lab",
        prompt: "Cho tôi xem stats demo của lab (latency, tool calls, uptime).",
      },
      {
        title: "Terminal demo",
        label: "chạy lệnh giả lập",
        prompt: "Chạy demo command kiểm tra health của chat lab.",
      },
      {
        title: "Weather Tokyo",
        label: "current + forecast",
        prompt: "What's the weather in Tokyo right now and the next few days?",
      },
    ]),
  });

  return (
    <AuiProvider value={aui}>
      <div className="relative flex h-full min-h-0 w-full">
        <AmbientBackground />

        <aside className="relative z-10 hidden w-64 shrink-0 border-r border-border/60 bg-background/70 p-3 backdrop-blur-md md:flex md:flex-col">
          <SidebarBrand />
          <div className="min-h-0 flex-1 overflow-y-auto">
            <ThreadList />
          </div>
        </aside>

        <div className="relative z-10 flex min-w-0 flex-1 flex-col">
          <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border/50 bg-background/70 px-3 backdrop-blur-md">
            <div className="flex items-center gap-2">
              <Sheet>
                <SheetTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 md:hidden"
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

          <main className="min-h-0 flex-1">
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
