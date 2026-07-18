"use client";

import { Thread } from "@/components/assistant-ui/thread";
import { ThreadList } from "@/components/assistant-ui/thread-list";
import {
  AssistantRuntimeProvider,
  useAui,
  AuiProvider,
  Suggestions,
  Tools,
} from "@assistant-ui/react";
import { useChatRuntime } from "@assistant-ui/react-ai-sdk";

import { weatherToolkit } from "@/toolkit/weather";

function ChatShell() {
  const aui = useAui({
    tools: Tools({ toolkit: weatherToolkit }),
    suggestions: Suggestions([
      {
        title: "Thời tiết Hà Nội",
        label: "hôm nay & 5 ngày tới",
        prompt: "Thời tiết Hà Nội hôm nay và 5 ngày tới như thế nào?",
      },
      {
        title: "Weather in Tokyo",
        label: "current + forecast",
        prompt: "What's the weather in Tokyo right now and the next few days?",
      },
      {
        title: "TP. Hồ Chí Minh",
        label: "nhiệt độ & mưa",
        prompt: "Cho tôi biết nhiệt độ và khả năng mưa ở TP. Hồ Chí Minh.",
      },
    ]),
  });

  return (
    <AuiProvider value={aui}>
      <div className="flex h-full min-h-0 w-full">
        <aside className="hidden w-64 shrink-0 border-r border-border/60 bg-muted/20 p-3 md:flex md:flex-col">
          <div className="mb-3 px-2">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Threads
            </p>
            <h1 className="mt-1 text-sm font-semibold">Chat Lab</h1>
            <p className="mt-0.5 text-xs text-muted-foreground">
              DeepSeek V4 Flash · tool-ui weather
            </p>
          </div>
          <ThreadList />
        </aside>
        <main className="min-w-0 flex-1">
          <Thread />
        </main>
      </div>
    </AuiProvider>
  );
}

export default function Home() {
  const runtime = useChatRuntime();

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <div className="h-full">
        <ChatShell />
      </div>
    </AssistantRuntimeProvider>
  );
}
