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
import { BrainCircuitIcon, PanelLeftIcon, PlusIcon, SparklesIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { createPortal } from "react-dom";

import { Thread } from "@/components/assistant-ui/thread";
import {
  ThreadList,
  ThreadListItems,
  ThreadListNew,
  ThreadListRoot,
} from "@/components/assistant-ui/thread-list";
import { TooltipIconButton } from "@/components/assistant-ui/tooltip-icon-button";
import { Badge } from "@/components/ui/badge";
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
import { ChatSpaceShell } from "@/components/chat/chat-space-shell";
import { SettingsSheet } from "./settings-sheet";

const THREAD_RAIL_KEY = "chat-lab:thread-rail-collapsed";

const ThreadTitle: FC = () => {
  const { t } = useI18n();
  const title = useAuiState(
    (s) =>
      s.threads.threadItems.find((th) => th.id === s.threads.mainThreadId)
        ?.title,
  );
  return (
    <span className="hidden min-w-0 max-w-[10rem] truncate text-xs text-muted-foreground sm:inline sm:max-w-[16rem] md:max-w-[24rem] lg:max-w-[36rem]">
      {title ?? t.chat.newChat}
    </span>
  );
};

const CHAT_LIST_WIDTH_KEY = "chat-lab:chat-list-width";
const DEFAULT_CHAT_LIST_WIDTH = 260;
const MIN_CHAT_LIST_WIDTH = 210;
const MAX_CHAT_LIST_WIDTH = 460;

interface ThreadRailProps {
  collapsed?: boolean;
}

const ThreadRail: FC<ThreadRailProps> = ({ collapsed }) => {
  const { locale } = useI18n();
  const [enableTransition, setEnableTransition] = useState(false);
  const [width, setWidth] = useState<number>(DEFAULT_CHAT_LIST_WIDTH);
  const [isResizing, setIsResizing] = useState(false);

  useEffect(() => {
    try {
      const savedWidth = Number(localStorage.getItem(CHAT_LIST_WIDTH_KEY));
      if (
        savedWidth &&
        savedWidth >= MIN_CHAT_LIST_WIDTH &&
        savedWidth <= MAX_CHAT_LIST_WIDTH
      ) {
        setWidth(savedWidth);
      }
    } catch {
      /* ignore */
    }
    const timer = setTimeout(() => setEnableTransition(true), 150);
    return () => clearTimeout(timer);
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
      globalThis.removeEventListener("mousemove", onMouseMove);
      globalThis.removeEventListener("mouseup", onMouseUp);
      try {
        localStorage.setItem(CHAT_LIST_WIDTH_KEY, String(width));
      } catch {
        /* ignore */
      }
    };

    globalThis.addEventListener("mousemove", onMouseMove);
    globalThis.addEventListener("mouseup", onMouseUp);
  };

  return (
    <aside
      style={{ width: collapsed ? 0 : `${width}px` }}
      className={cn(
        "glass-surface relative hidden flex-col shadow-xs md:flex overflow-hidden transform-gpu rounded-xl border border-border/20 will-change-[width]",
        isResizing || !enableTransition
          ? "transition-none select-none shadow-md"
          : "transition-[width] duration-200 ease-out",
        collapsed
          ? "w-0 border-0 opacity-0 pointer-events-none"
          : "opacity-100",
      )}
    >
      <div className="flex h-full w-full flex-col min-w-[200px]">
        <ThreadList />
      </div>

      {/* Resizable Drag Handle */}
      {!collapsed && (
        <div
          onMouseDown={handleMouseDown}
          className="absolute top-0 right-0 h-full w-2 cursor-col-resize hover:bg-primary/40 active:bg-primary z-20 group transition-colors"
          title={
            locale === "vi"
              ? "Kéo để điều chỉnh kích thước danh sách chat"
              : "Drag to resize chat list"
          }
        >
          <div className="h-full w-0.5 ml-auto opacity-0 group-hover:opacity-100 group-active:opacity-100 bg-primary/60" />
        </div>
      )}
    </aside>
  );
};

const MobileThreadSheet: FC = () => {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const mainThreadId = useAuiState((s) => s.threads.mainThreadId);

  // Auto-close sheet when active thread changes
  useEffect(() => {
    setOpen(false);
  }, [mainThreadId]);

  const handleListClick = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (
      target.closest('[data-slot="aui_thread-list-item-trigger"]') ||
      target.closest('[data-slot="aui_thread-list-new"]') ||
      target.closest('[data-slot="aui_thread-list-item"]')
    ) {
      if (!target.closest('[data-slot="aui_thread-list-item-more"]')) {
        setOpen(false);
      }
    }
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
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
        <div className="relative flex-1 overflow-y-auto p-3" onClick={handleListClick}>
          <ThreadList />
        </div>
      </SheetContent>
    </Sheet>
  );
};

import { useRouter, usePathname } from "next/navigation";

function cleanThreadId(id: string | null | undefined): string {
  if (!id) return "";
  return id.replace(/^__LOCALID_/, "");
}

function ThreadUrlSync({ initialThreadId }: { initialThreadId?: string }) {
  const pathname = usePathname() || "/chat";
  const mainThreadId = useAuiState((s) => s.threads.mainThreadId);
  const messagesCount = useAuiState((s) => s.thread.messages.length);
  const isLoading = useAuiState((s) => s.threads.isLoading);
  const aui = useAui();

  const normalizedInitialId = cleanThreadId(initialThreadId);
  const normalizedMainId = cleanThreadId(mainThreadId);

  // 1. Initial sync from URL route param to assistant-ui state
  useEffect(() => {
    if (isLoading || !normalizedInitialId) return;
    if (normalizedMainId !== normalizedInitialId) {
      aui.threads.switchToThread(normalizedInitialId);
    }
  }, [isLoading, normalizedInitialId]); // eslint-disable-line react-hooks/exhaustive-deps

  // 2. Continuous sync: update URL to /chat/[threadId] ONLY when conversation has messages
  useEffect(() => {
    if (isLoading) return;
    if (normalizedMainId && (messagesCount > 0 || normalizedInitialId === normalizedMainId)) {
      const targetPath = `/chat/${normalizedMainId}`;
      if (pathname !== targetPath) {
        globalThis.history.replaceState(null, "", targetPath);
      }
    } else {
      if (pathname !== "/chat" && pathname.startsWith("/chat/")) {
        globalThis.history.replaceState(null, "", "/chat");
      }
    }
  }, [normalizedMainId, messagesCount, pathname, isLoading, normalizedInitialId]);

  return null;
}

function ChatInner({
  settings,
  onSettingsChange,
  embedInDesk,
  initialThreadId,
}: {
  settings: LabSettings;
  onSettingsChange: (next: LabSettings) => void;
  embedInDesk?: boolean;
  initialThreadId?: string;
}) {
  const { t, locale } = useI18n();
  const [railCollapsed, setRailCollapsed] = useState<boolean>(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(THREAD_RAIL_KEY) === "1") {
        setRailCollapsed(true);
      }
    } catch {
      /* ignore */
    }
  }, []);
  const searchParams = useSearchParams();
  const q = searchParams.get("q");

  const isCollapsed = railCollapsed;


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
        label: "H1/H4",
        prompt:
          locale === "vi"
            ? "Phân tích SMC XAUUSD khung H1, kèm khung H4 để xác nhận xu hướng. Xem thanh khoản, premium/discount, và confluence đa khung."
            : "Analyze SMC XAUUSD on H1 with H4 context. Check liquidity, premium/discount, and multi-timeframe confluence.",
      },
      {
        title: t.chat.suggestionSilverBullet,
        label: "NY AM",
        prompt:
          locale === "vi"
            ? "Kiểm tra Silver Bullet NY AM hôm nay cho XAUUSD khung M5. Có setup nào trong killzone không?"
            : "Check today's NY AM Silver Bullet for XAUUSD M5. Any setup inside the killzone?",
      },
      {
        title: t.chat.suggestionNews,
        label: "USD",
        prompt:
          locale === "vi"
            ? "Tin tức kinh tế USD tác động mạnh sắp tới trong tuần này là gì?"
            : "What are the upcoming high-impact USD economic events this week?",
      },
      {
        title: t.chat.suggestionCorr,
        label: "30d",
        prompt:
          locale === "vi"
            ? "Phân tích tương quan giữa XAUUSD với EURUSD, GBPUSD, USDJPY khung H1 trong 30 ngày gần nhất."
            : "Analyze correlation between XAUUSD, EURUSD, GBPUSD, and USDJPY on H1 over the past 30 days.",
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

  const content = (
    <div
      className={cn(
        "flex h-full min-h-0 flex-1 w-full overflow-hidden",
        !isCollapsed ? "gap-2" : "gap-0"
      )}
    >
      <ThreadRail collapsed={isCollapsed} />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {q ? (
          <div className="mb-2 shrink-0 rounded-lg border border-primary/25 bg-primary-soft px-3 py-2 text-xs text-primary">
            <span className="font-medium text-primary">{t.chat.fromDesk} · </span>
            <span className="line-clamp-2 text-muted-foreground sm:line-clamp-1">{q}</span>
            <span className="mt-0.5 block text-[10px] text-muted-foreground">
              {t.chat.fromDeskHint}
            </span>
          </div>
        ) : null}
        <div
          className={cn(
            "glass-surface border border-border/20 flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl"
          )}
        >
          <main className="flex h-full min-h-0 flex-1 flex-col overflow-hidden [&_.aui-thread-root]:bg-transparent">
            <Thread components={{ Welcome: ChatWelcome }} />
          </main>
        </div>
      </div>
    </div>
  );

  const topbarTrailingContent = (
    <>
      <span className="text-muted-foreground/40 font-mono text-xs shrink-0 select-none">/</span>
      <div className="flex items-center gap-1.5 min-w-0">
        <MobileThreadSheet />
        <TooltipIconButton
          variant="ghost"
          size="icon"
          onClick={toggleRail}
          className="hidden size-7 rounded-md md:flex text-muted-foreground hover:text-foreground"
          title={isCollapsed ? t.common.expandNav : t.common.collapseNav}
        >
          <PanelLeftIcon
            className={cn(
              "size-3.5 transition-transform duration-300 ease-in-out",
              isCollapsed && "rotate-180 text-primary"
            )}
          />
        </TooltipIconButton>
        <TooltipIconButton
          variant="ghost"
          size="icon"
          className="hidden size-7 rounded-md md:flex"
          asChild
        >
          <ThreadListNew className="size-7 p-0 justify-center">
            <PlusIcon className="size-3.5 shrink-0 text-primary" />
            <span className="sr-only">{t.chat.newChat}</span>
          </ThreadListNew>
        </TooltipIconButton>
        <ThreadTitle />
      </div>
    </>
  );

  const topbarActions = (
    <div className="flex items-center gap-1.5">
      {/* Model & Provider Badge Indicator */}
      <div className="hidden sm:inline-flex items-center gap-1">
        <Badge
          variant="outline"
          className="font-mono text-[10px] glass-chip border-border/40 text-muted-foreground/90 px-2 py-0.5"
          title={`${settings.provider.toUpperCase()} · ${settings.modelId}`}
        >
          <SparklesIcon className="size-2.5 text-amber-400 mr-1 shrink-0" />
          <span className="font-semibold text-foreground/80 uppercase mr-1">
            {settings.provider}
          </span>
          <span className="opacity-40">/</span>
          <span className="truncate max-w-[120px] ml-1">
            {settings.modelId}
          </span>
        </Badge>
        {settings.thinking ? (
          <Badge
            variant="outline"
            className="font-mono text-[9px] glass-chip border-purple-500/30 text-purple-400 px-1.5 py-0.5"
            title="Thinking / Reasoning mode active"
          >
            <BrainCircuitIcon className="size-2.5 mr-0.5 text-purple-400" />
            Think
          </Badge>
        ) : null}
      </div>

      {/* Full AI Model & Provider Settings Sheet */}
      <SettingsSheet
        settings={settings}
        onChange={onSettingsChange}
        modelId={settings.modelId}
      />
    </div>
  );

  return (
    <AuiProvider value={aui}>
      <ThreadUrlSync initialThreadId={initialThreadId} />
      <ChatSpaceShell
        headerTrailing={topbarTrailingContent}
        headerActions={topbarActions}
      >
        {content}
      </ChatSpaceShell>
    </AuiProvider>
  );
}

function ChatTopbarPortal({ children }: { children: React.ReactNode }) {
  const [target, setTarget] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const el = document.getElementById("chat-topbar-target");
    if (el) setTarget(el);
  }, []);

  if (!target) return null;
  return createPortal(children, target);
}

/**
 * Full chat tab: AI runtime + thread list + thread UI inside DashboardShell.
 */
export function ChatWorkspace({
  embedInDesk,
  initialThreadId,
}: {
  embedInDesk?: boolean;
  initialThreadId?: string;
}) {
  // Lazy initializer: reads localStorage synchronously on first client render.
  // This avoids the DEFAULT → stored settings cascade that would recreate
  // the transport useMemo and the entire AI runtime tree on every mount.
  const [settings, setSettings] = useState<LabSettings>(() => {
    if (typeof window === "undefined") return DEFAULT_LAB_SETTINGS;
    try {
      return loadLabSettings();
    } catch {
      return DEFAULT_LAB_SETTINGS;
    }
  });

  // fetchServerDataSource is async so we still need a useEffect for it,
  // but it only triggers a re-render when dataSource actually differs.
  useEffect(() => {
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
        headers: () => {
          const current = loadLabSettings();
          const apiKey = current.apiKeys[current.provider] ?? "";
          return {
            "x-ai-provider": current.provider,
            "x-ai-model": current.modelId,
            ...(apiKey ? { "x-api-key": apiKey } : {}),
          };
        },
        body: () => {
          const current = loadLabSettings();
          return {
            thinking: current.thinking,
            provider: current.provider,
            modelId: current.modelId,
            apiKey: current.apiKeys[current.provider] ?? "",
          };
        },
      }),
    [],
  );

  const runtime = useLabChatRuntime({ transport });
  const locale = settings.locale;

  return (
    <I18nProvider
      locale={locale}
      onLocaleChange={(nextLocale) =>
        onSettingsChange({ ...settings, locale: nextLocale })
      }
    >
      <AssistantRuntimeProvider runtime={runtime}>
        <ChatInner
          settings={settings}
          onSettingsChange={onSettingsChange}
          embedInDesk={embedInDesk}
          initialThreadId={initialThreadId}
        />
      </AssistantRuntimeProvider>
    </I18nProvider>
  );
}
