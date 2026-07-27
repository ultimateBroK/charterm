"use client";

import { useEffect, useMemo, useState, type FC } from "react";
import {
  AssistantRuntimeProvider,
  AuiProvider,
  Suggestions,
  Tools,
  useAui,
  useAuiState,
} from "@assistant-ui/react";
import { AssistantChatTransport } from "@assistant-ui/react-ai-sdk";
import { PanelLeftIcon, PlusIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";

import { Thread } from "@/components/assistant-ui/thread";
import {
  ThreadList,
  ThreadListItems,
  ThreadListNew,
  ThreadListRoot,
  ThreadListSearch,
} from "@/components/assistant-ui/thread-list";
import { TooltipIconButton } from "@/components/assistant-ui/tooltip-icon-button";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useLabChatRuntime } from "@/hooks/use-lab-chat-runtime";
import { I18nProvider, useI18n } from "@/lib/i18n";
import {
  DEFAULT_LAB_SETTINGS,
  fetchServerDataSource,
  loadLabSettings,
  saveLabSettings,
  type LabSettings,
} from "@/lib/lab-settings";
import { cn } from "@/lib/utils";
import { labToolkit } from "@/toolkit";

import { ChatWelcome } from "./chat-welcome";
import { DashboardShell } from "./dashboard-shell";

const THREAD_RAIL_KEY = "chat-lab:thread-rail-collapsed";

const ThreadTitle: FC = () => {
  const { t } = useI18n();
  const title = useAuiState(
    (s) =>
      s.threads.threadItems.find((th) => th.id === s.threads.mainThreadId)
        ?.title,
  );
  return (
    <span className="hidden min-w-0 max-w-[12rem] truncate text-xs text-muted-foreground sm:inline md:max-w-xs">
      {title ?? t.chat.newChat}
    </span>
  );
};

const CHAT_LIST_WIDTH_KEY = "chat-lab:chat-list-width";
const DEFAULT_CHAT_LIST_WIDTH = 240;
const MIN_CHAT_LIST_WIDTH = 180;
const MAX_CHAT_LIST_WIDTH = 400;

const ThreadRail: FC<{ collapsed?: boolean }> = ({ collapsed }) => {
  const hasThreads = useAuiState((s) => s.threads.threadIds.length > 0);
  const [search, setSearch] = useState("");
  const [width, setWidth] = useState(DEFAULT_CHAT_LIST_WIDTH);
  const [isResizing, setIsResizing] = useState(false);

  useEffect(() => {
    try {
      const savedWidth = localStorage.getItem(CHAT_LIST_WIDTH_KEY);
      if (savedWidth) {
        const num = parseInt(savedWidth, 10);
        if (!isNaN(num) && num >= MIN_CHAT_LIST_WIDTH && num <= MAX_CHAT_LIST_WIDTH) {
          setWidth(num);
        }
      }
    } catch {
      /* ignore */
    }
  }, []);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (collapsed) return;
    e.preventDefault();
    setIsResizing(true);
    const startX = e.clientX;
    const startWidth = width;

    const onMouseMove = (moveEvent: MouseEvent) => {
      const delta = moveEvent.clientX - startX;
      const nextWidth = Math.min(
        Math.max(startWidth + delta, MIN_CHAT_LIST_WIDTH),
        MAX_CHAT_LIST_WIDTH,
      );
      setWidth(nextWidth);
    };

    const onMouseUp = () => {
      setIsResizing(false);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      setWidth((latestWidth) => {
        try {
          localStorage.setItem(CHAT_LIST_WIDTH_KEY, String(latestWidth));
        } catch {
          /* ignore */
        }
        return latestWidth;
      });
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  };

  return (
    <aside
      style={collapsed ? undefined : { width: `${width}px` }}
      className={cn(
        "glass-surface relative flex h-full flex-col overflow-hidden rounded-xl border border-border/20 shadow-xs transform-gpu",
        isResizing ? "transition-none select-none" : "transition-[width,opacity] duration-200 ease-out",
        collapsed
          ? "w-0 border-0 opacity-0 pointer-events-none"
          : "opacity-100 max-md:border-none max-md:rounded-3xl",
      )}
    >
      <ThreadListRoot className="relative flex-1 overflow-y-auto p-2">
        <ThreadListNew className="w-full gap-2 px-2.5 has-[>svg]:px-2.5" />
        <div className="mt-2">
          {hasThreads ? (
            <ThreadListSearch value={search} onValueChange={setSearch} />
          ) : null}
          <ThreadListItems searchQuery={hasThreads ? search : ""} />
        </div>
      </ThreadListRoot>

      {/* Resizable Drag Handle */}
      {!collapsed && (
        <div
          onMouseDown={handleMouseDown}
          className="absolute top-0 right-0 h-full w-2 cursor-col-resize hover:bg-primary/40 active:bg-primary z-20 group transition-colors"
          title="Kéo để điều chỉnh kích thước danh sách chat"
        >
          <div className="h-full w-0.5 ml-auto opacity-0 group-hover:opacity-100 group-active:opacity-100 bg-primary/60" />
        </div>
      )}
    </aside>
  );
};

const MobileThreadSheet: FC = () => {
  const { t } = useI18n();
  return (
  <Sheet>
    <SheetTrigger asChild>
      <Button
        variant="ghost"
        size="sm"
        className="h-8 gap-1.5 px-2 text-xs md:hidden"
      >
        {t.chat.threads}
      </Button>
    </SheetTrigger>
    <SheetContent
      side="left"
      className="glass-elevated flex w-72 flex-col p-0 max-md:border-none max-md:rounded-3xl"
    >
      <div className="flex h-12 items-center border-b glass-hairline px-4 text-sm font-medium">
        {t.chat.threads}
      </div>
      <div className="relative flex-1 overflow-y-auto p-3">
        <ThreadList />
      </div>
    </SheetContent>
  </Sheet>
  );
};

function ChatInner({
  settings,
  onSettingsChange,
}: {
  settings: LabSettings;
  onSettingsChange: (next: LabSettings) => void;
}) {
  const { t } = useI18n();
  const [railCollapsed, setRailCollapsed] = useState(false);
  const searchParams = useSearchParams();
  const q = searchParams.get("q");

  useEffect(() => {
    try {
      setRailCollapsed(localStorage.getItem(THREAD_RAIL_KEY) === "1");
    } catch {
      /* ignore */
    }
  }, []);

  const toggleRail = () => {
    setRailCollapsed((c) => {
      const next = !c;
      try {
        localStorage.setItem(THREAD_RAIL_KEY, next ? "1" : "0");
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
        title: t.chat.suggestionXauMtf,
        label: "XAUUSD H1+H4",
        prompt:
          "Phân tích SMC XAUUSD khung H1, kèm khung H4 để xác nhận xu hướng. Xem thanh khoản, premium/discount, và confluence đa khung.",
      },
      {
        title: t.chat.suggestionSilverBullet,
        label: "XAUUSD M5",
        prompt:
          "Kiểm tra Silver Bullet NY AM hôm nay cho XAUUSD khung M5. Có setup nào trong killzone không?",
      },
      {
        title: t.chat.suggestionNews,
        label: "USD",
        prompt:
          "Tin tức kinh tế USD tác động mạnh sắp tới trong tuần này là gì?",
      },
      {
        title: t.chat.suggestionCorr,
        label: "Gold + Majors",
        prompt:
          "Phân tích tương quan giữa XAUUSD với EURUSD, GBPUSD, USDJPY khung H1 trong 30 ngày gần nhất.",
      },
      ...(q
        ? [
            {
              title: t.chat.fromDesk,
              label: "Prefill",
              prompt: q,
            },
          ]
        : []),
    ]),
  });

  return (
    <AuiProvider value={aui}>
      <DashboardShell
        contentMode="chat"
        settings={settings}
        onSettingsChange={onSettingsChange}
        topbarTrailing={
          <div className="flex items-center gap-1.5 min-w-0">
            <MobileThreadSheet />
            <TooltipIconButton
              variant="ghost"
              size="icon"
              tooltip={t.chat.newChat}
              side="bottom"
              className="hidden size-7 rounded-md md:flex"
              asChild
            >
              <ThreadListNew className="size-7 p-0 justify-center">
                <PlusIcon className="size-3.5 shrink-0 text-primary" />
                <span className="sr-only">{t.chat.newChat}</span>
              </ThreadListNew>
            </TooltipIconButton>
            <TooltipIconButton
              variant="ghost"
              size="icon"
              tooltip={
                railCollapsed ? t.chat.showThreads : t.chat.hideThreads
              }
              side="bottom"
              onClick={toggleRail}
              className="hidden size-7 rounded-md md:flex text-muted-foreground hover:text-foreground"
            >
              <PanelLeftIcon className="size-3.5" />
            </TooltipIconButton>
            <ThreadTitle />
          </div>
        }
      >
        <div className="flex h-full min-h-0 w-full overflow-hidden gap-2">
          <div className="hidden h-full md:block">
            <ThreadRail collapsed={railCollapsed} />
          </div>
          <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
            {q ? (
              <div className="mb-2 shrink-0 rounded-lg border border-primary/25 bg-primary-soft px-3 py-2 text-xs text-primary">
                <span className="font-medium text-primary">
                  {t.chat.fromDesk} ·{" "}
                </span>
                <span className="line-clamp-2 text-muted-foreground sm:line-clamp-1">
                  {q}
                </span>
                <span className="mt-0.5 block text-[10px] text-muted-foreground">
                  {t.chat.fromDeskHint}
                </span>
              </div>
            ) : null}
            <div
              className={cn(
                "glass-surface border border-border/20 flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl",
              )}
            >
              <main className="flex h-full min-h-0 flex-1 flex-col overflow-hidden [&_.aui-thread-root]:bg-transparent">
                <Thread components={{ Welcome: ChatWelcome }} />
              </main>
            </div>
          </div>
        </div>
      </DashboardShell>
    </AuiProvider>
  );
}

/**
 * Full chat tab: AI runtime + thread list + thread UI inside DashboardShell.
 */
export function ChatWorkspace() {
  const [settings, setSettings] = useState<LabSettings>(DEFAULT_LAB_SETTINGS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const local = loadLabSettings();
    setSettings(local);
    setReady(true);
    void fetchServerDataSource().then((dataSource) => {
      setSettings((prev) => {
        if (prev.dataSource === dataSource) return prev;
        const next = { ...prev, dataSource };
        saveLabSettings(next);
        return next;
      });
    });
  }, []);

  const onSettingsChange = (next: LabSettings) => {
    setSettings(next);
    saveLabSettings(next);
  };

  const transport = useMemo(
    () =>
      new AssistantChatTransport({
        api: "/api/chat",
        body: {
          thinking: settings.thinking,
          provider: settings.provider,
          modelId: settings.modelId,
          customEndpoint: settings.customEndpoint ?? "",
          apiKey: settings.apiKeys[settings.provider] ?? "",
        },
      }),
    [
      settings.thinking,
      settings.provider,
      settings.modelId,
      settings.customEndpoint,
      settings.apiKeys,
    ],
  );

  const runtime = useLabChatRuntime({ transport });
  const locale = ready ? settings.locale : DEFAULT_LAB_SETTINGS.locale;

  return (
    <I18nProvider
      locale={locale}
      onLocaleChange={(nextLocale) =>
        onSettingsChange({ ...settings, locale: nextLocale })
      }
    >
      <AssistantRuntimeProvider runtime={runtime}>
        <ChatInner settings={settings} onSettingsChange={onSettingsChange} />
      </AssistantRuntimeProvider>
    </I18nProvider>
  );
}
