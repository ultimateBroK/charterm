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
import { BrainCircuitIcon, HistoryIcon, PanelLeftIcon, PlusIcon, SparklesIcon, XIcon, Users } from "lucide-react";
import { useLocation, useNavigate } from "@tanstack/react-router";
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
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useLabChatRuntime } from "@/hooks/use-lab-chat-runtime";
import { I18nProvider, isLocale, useI18n, type Locale } from "@/lib/i18n";
import {
  DEFAULT_LAB_SETTINGS,
  fetchServerDataSource,
  loadLabSettings,
  saveLabSettings,
  type LabSettings,
} from "@/lib/lab-settings";
import { getMigratedLocalStorageItem } from "@/lib/common/storage";
import { cn } from "@/lib/utils";
import { labToolkit } from "@/toolkit";

import { ChatWelcome } from "./chat-welcome";
import { SettingsSheet } from "./settings-sheet";
import { useDeskContext } from "./desk-providers";
const THREAD_RAIL_KEY = "charterm:thread-rail-collapsed";
const LEGACY_THREAD_RAIL_KEY = "chat-lab:thread-rail-collapsed";
const DESK_MODE_KEY = "charterm:desk-mode";
const LEGACY_DESK_MODE_KEY = "chat-lab:desk-mode";

const ThreadTitle: FC = () => {
  const { t } = useI18n();
  const title = useAuiState(
    (s) =>
      s.threads.threadItems.find((th) => th.id === s.threads.mainThreadId)
        ?.title,
  );
  return (
    <span
      aria-current="page"
      className="hidden min-w-0 max-w-[10rem] truncate text-[12.5px] font-medium text-foreground sm:inline sm:max-w-[16rem] md:max-w-[24rem] lg:max-w-[36rem]"
    >
      {title ?? t.chat.newChat}
    </span>
  );
};

const CHAT_LIST_WIDTH_KEY = "charterm:chat-list-width";
const LEGACY_CHAT_LIST_WIDTH_KEY = "chat-lab:chat-list-width";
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
      const savedWidth = Number(
        getMigratedLocalStorageItem(CHAT_LIST_WIDTH_KEY, LEGACY_CHAT_LIST_WIDTH_KEY),
      );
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
        "glass-surface relative hidden flex-col shadow-xs md:flex overflow-hidden transform-gpu rounded-l-xl border-r border-border/30 will-change-[width]",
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

const DrawerThreadPopover: FC = () => {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const mainThreadId = useAuiState((s) => s.threads.mainThreadId);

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
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 gap-1 px-2 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <HistoryIcon className="size-3.5 text-muted-foreground" />
          <span>{t.chat.threads}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        side="bottom"
        className="w-72 p-0 border border-border/40 shadow-xl overflow-hidden glass-elevated z-[110]"
      >
        <div className="flex h-9 items-center justify-between border-b border-border/30 px-3 text-xs font-semibold text-foreground">
          <span>{t.chat.threads}</span>
        </div>
        <div className="max-h-[320px] overflow-y-auto p-2" onClick={handleListClick}>
          <ThreadList />
        </div>
      </PopoverContent>
    </Popover>
  );
};

const MobileThreadSheet: FC<{ forceVisible?: boolean }> = ({ forceVisible }) => {
  const { locale, t } = useI18n();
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
          aria-label={t.chat.threads}
          title={t.chat.threads}
          className={cn(
            "h-7 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground shrink-0",
            !forceVisible && "md:hidden",
          )}
        >
          <PanelLeftIcon className="size-3.5 shrink-0" />
          <span className="max-[460px]:hidden">{t.chat.threads}</span>
          <span className="hidden max-[460px]:inline">
            {locale === "vi" ? "Chat" : "Chats"}
          </span>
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


function cleanThreadId(id: string | null | undefined): string {
  if (!id) return "";
  return id.replace(/^__LOCALID_/, "");
}

function ThreadUrlSync({
  initialThreadId,
  enabled = true,
}: {
  initialThreadId?: string;
  /** The drawer overlays the app, so it must not rewrite the app's URL. */
  enabled?: boolean;
}) {
  const mainThreadId = useAuiState((s) => s.threads.mainThreadId);
  const messagesCount = useAuiState((s) => s.thread.messages.length);
  const isLoading = useAuiState((s) => s.threads.isLoading);
  const aui = useAui();

  const normalizedInitialId = cleanThreadId(initialThreadId);
  const normalizedMainId = cleanThreadId(mainThreadId);

  // 1. Initial sync from URL route param to assistant-ui state
  useEffect(() => {
    if (!enabled) return;
    if (isLoading || !normalizedInitialId) return;
    if (normalizedMainId !== normalizedInitialId) {
      aui.threads.switchToThread(normalizedInitialId);
    }
  }, [enabled, isLoading, normalizedInitialId]); // eslint-disable-line react-hooks/exhaustive-deps

  // 2. Continuous sync: update URL to /chat/[threadId] ONLY when conversation has messages
  useEffect(() => {
    if (!enabled) return;
    if (isLoading) return;
    const currentPath =
      typeof window !== "undefined" ? window.location.pathname : "/chat";

    if (normalizedMainId && (messagesCount > 0 || normalizedInitialId === normalizedMainId)) {
      const targetPath = `/chat/${normalizedMainId}`;
      if (currentPath !== targetPath) {
        try {
          if (typeof window !== "undefined" && window.history && History.prototype.replaceState) {
            History.prototype.replaceState.call(window.history, window.history.state, "", targetPath);
          } else {
            globalThis.history.replaceState(null, "", targetPath);
          }
        } catch {
          globalThis.history.replaceState(null, "", targetPath);
        }
      }
    } else {
      if (currentPath !== "/chat" && currentPath.startsWith("/chat/")) {
        try {
          if (typeof window !== "undefined" && window.history && History.prototype.replaceState) {
            History.prototype.replaceState.call(window.history, window.history.state, "", "/chat");
          } else {
            globalThis.history.replaceState(null, "", "/chat");
          }
        } catch {
          globalThis.history.replaceState(null, "", "/chat");
        }
      }
    }
  }, [enabled, normalizedMainId, messagesCount, isLoading, normalizedInitialId]);

  return null;
}

function ChatInner({
  settings,
  onSettingsChange,
  embedInDesk,
  initialThreadId,
  prefilledPrompt,
}: {
  settings: LabSettings;
  onSettingsChange: (next: LabSettings) => void;
  embedInDesk?: boolean;
  initialThreadId?: string;
  prefilledPrompt?: string;
}) {
  const { t, locale } = useI18n();
  const [railCollapsed, setRailCollapsed] = useState<boolean>(false);
  const [deskMode, setDeskMode] = useState<"solo" | "swarm">("solo");

  useEffect(() => {
    try {
      if (getMigratedLocalStorageItem(THREAD_RAIL_KEY, LEGACY_THREAD_RAIL_KEY) === "1") {
        setRailCollapsed(true);
      }
      const savedMode = getMigratedLocalStorageItem(DESK_MODE_KEY, LEGACY_DESK_MODE_KEY);
      if (savedMode === "solo" || savedMode === "swarm") {
        setDeskMode(savedMode);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const handleDeskModeChange = (mode: "solo" | "swarm") => {
    setDeskMode(mode);
    try {
      localStorage.setItem(DESK_MODE_KEY, mode);
    } catch {}
  };
  const location = useLocation();
  const searchParams = useMemo(
    () => new URLSearchParams(location.searchStr),
    [location.searchStr],
  );
  const q = searchParams.get("q");
  const [dynamicPrompt, setDynamicPrompt] = useState<string | undefined>(prefilledPrompt);

  useEffect(() => {
    if (prefilledPrompt) setDynamicPrompt(prefilledPrompt);
  }, [prefilledPrompt]);

  useEffect(() => {
    const handleCopilotOpen = (e: Event) => {
      const customEvent = e as CustomEvent<{ query?: string }>;
      if (customEvent.detail?.query) {
        setDynamicPrompt(customEvent.detail.query);
      }
    };
    window.addEventListener("charterm:open-copilot", handleCopilotOpen);
    return () => window.removeEventListener("charterm:open-copilot", handleCopilotOpen);
  }, []);

  const effectivePrompt = dynamicPrompt || q;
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
      ...(effectivePrompt
        ? [
            {
              title: t.chat.fromDesk,
              label: "Prefill",
              prompt: effectivePrompt,
            },
          ]
        : []),
    ]),
  });

  useEffect(() => {
    const handleNewThread = () => {
      aui.threads.switchToNewThread();
    };
    window.addEventListener("charterm:new-thread", handleNewThread);
    return () => window.removeEventListener("charterm:new-thread", handleNewThread);
  }, [aui]);

  // The drawer has no desk topbar to portal into, so it carries its own header.
  const embeddedHeader = embedInDesk ? (
    <div className="flex shrink-0 items-center justify-between border-b border-border/25 px-2.5 py-1.5 bg-card/10">
      <div className="flex items-center gap-1.5 min-w-0">
        <DrawerThreadPopover />
        <span className="text-muted-foreground/40 font-mono text-xs select-none">/</span>
        <ThreadTitle />
      </div>
      <div className="flex items-center gap-1">
        <TooltipIconButton
          variant="ghost"
          size="icon"
          className="size-7 rounded-md"
          asChild
        >
          <ThreadListNew className="size-7 p-0 justify-center">
            <PlusIcon className="size-3.5 shrink-0 text-primary" />
            <span className="sr-only">{t.chat.newChat}</span>
          </ThreadListNew>
        </TooltipIconButton>
      </div>
    </div>
  ) : null;

  const content = (
    <div className="flex h-full min-h-0 flex-1 w-full overflow-hidden">
      {embedInDesk ? null : <ThreadRail collapsed={isCollapsed} />}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {embeddedHeader}
        {effectivePrompt ? (
          <div className="m-2 mb-0 shrink-0 rounded-lg border border-primary/25 bg-primary-soft px-3 py-1.5 text-xs text-primary flex items-start justify-between gap-2">
            <div>
              <span className="font-medium text-primary">{t.chat.fromDesk} · </span>
              <span className="line-clamp-2 text-muted-foreground sm:line-clamp-1">{effectivePrompt}</span>
              <span className="mt-0.5 block text-[10px] text-muted-foreground">
                {t.chat.fromDeskHint}
              </span>
            </div>
            <Button
              variant="ghost"
              size="icon-xs"
              className="size-5 shrink-0 text-muted-foreground hover:text-foreground"
              onClick={() => setDynamicPrompt(undefined)}
            >
              <XIcon className="size-3" />
            </Button>
          </div>
        ) : null}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-transparent">
          <main className="flex h-full min-h-0 flex-1 flex-col overflow-hidden [&_.aui-thread-root]:bg-transparent">
            <Thread components={{ Welcome: ChatWelcome }} />
          </main>
        </div>
      </div>
    </div>
  );

  const topbarTrailingContent = (
    <>
      <span
        aria-hidden="true"
        className="hidden sm:inline text-muted-foreground/45 font-mono text-xs shrink-0 select-none"
      >
        /
      </span>
      <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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
        <div
          role="group"
          aria-label={locale === "vi" ? "Chế độ AI Copilot" : "AI Copilot mode"}
          className="inline-flex items-center bg-muted/50 border border-border/60 rounded-lg p-0.5 ml-1 shrink-0"
        >
          <button
            type="button"
            aria-pressed={deskMode === "solo"}
            onClick={() => handleDeskModeChange("solo")}
            className={cn(
              "px-2 py-0.5 text-[11px] font-medium rounded-md transition-colors cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ring",
              deskMode === "solo"
                ? "bg-background dark:bg-card text-foreground border border-border/70 shadow-xs"
                : "border border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/60"
            )}
            title={locale === "vi" ? "Chế độ Solo 1-1" : "Solo Mode"}
          >
            Solo
          </button>
          <button
            type="button"
            aria-pressed={deskMode === "swarm"}
            onClick={() => handleDeskModeChange("swarm")}
            className={cn(
              "px-2 py-0.5 text-[11px] font-medium rounded-md transition-colors flex items-center gap-1 cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ring",
              deskMode === "swarm"
                ? "bg-background dark:bg-card text-foreground border border-border/70 shadow-xs"
                : "border border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/60"
            )}
            title={locale === "vi" ? "Hội đồng giao dịch đa tác nhân (HKUDS Swarm)" : "Trading Desk Swarm"}
          >
            <Users className={cn("h-3 w-3", deskMode === "swarm" && "text-primary")} aria-hidden="true" />
            <span>Swarm</span>
          </button>
        </div>
      </div>
    </>
  );

  return (
    <AuiProvider value={aui}>
      <ThreadUrlSync initialThreadId={initialThreadId} enabled={!embedInDesk} />
      {embedInDesk ? null : (
        <ChatTopbarPortal>
          {topbarTrailingContent}
        </ChatTopbarPortal>
      )}
      <div
        className={cn(
          "relative h-full w-full overflow-hidden flex flex-col",
          embedInDesk
            ? "border-0 bg-transparent rounded-none shadow-none"
            : "rounded-2xl border border-border/40 bg-card/20 shadow-[var(--glass-hairline-specular)]"
        )}
      >
        {content}
      </div>
    </AuiProvider>
  );
}

function ChatTopbarPortal({ children }: { children: React.ReactNode }) {
  const [target, setTarget] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const checkTarget = () => {
      const el = document.getElementById("chat-topbar-target");
      if (el) {
        setTarget(el);
        return true;
      }
      return false;
    };
    if (checkTarget()) return;
    const interval = setInterval(() => {
      if (checkTarget()) clearInterval(interval);
    }, 100);
    return () => clearInterval(interval);
  }, []);

  if (!target) return null;
  return createPortal(children, target);
}

/**
 * Full chat tab: AI runtime + thread list + thread UI inside DeskShell.
 */
export function ChatWorkspace({
  embedInDesk,
  initialThreadId,
  prefilledPrompt,
}: {
  embedInDesk?: boolean;
  initialThreadId?: string;
  prefilledPrompt?: string;
}) {
  const parentI18n = useI18n();
  const [settings, setSettings] = useState<LabSettings>(() => ({
    ...DEFAULT_LAB_SETTINGS,
    locale:
      parentI18n?.locale && isLocale(parentI18n.locale)
        ? parentI18n.locale
        : DEFAULT_LAB_SETTINGS.locale,
  }));

  useEffect(() => {
    try {
      const local = loadLabSettings();
      setSettings((prev) => {
        if (
          prev.locale === local.locale &&
          prev.dataSource === local.dataSource &&
          prev.thinking === local.thinking &&
          prev.provider === local.provider &&
          prev.modelId === local.modelId
        ) {
          return prev;
        }
        return { ...prev, ...local };
      });
    } catch {
      /* ignore */
    }
  }, []);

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
  useEffect(() => {
    if (parentI18n?.locale && parentI18n.locale !== settings.locale) {
      setSettings((prev) => (prev.locale === parentI18n.locale ? prev : { ...prev, locale: parentI18n.locale }));
    }
  }, [parentI18n?.locale, settings.locale]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleSettingsChanged = (e: Event) => {
      const customEvent = e as CustomEvent<LabSettings>;
      if (customEvent.detail) {
        setSettings(customEvent.detail);
      }
    };
    const handleLocaleChanged = (e: Event) => {
      const customEvent = e as CustomEvent<Locale>;
      if (customEvent.detail && isLocale(customEvent.detail)) {
        setSettings((prev) =>
          prev.locale === customEvent.detail
            ? prev
            : { ...prev, locale: customEvent.detail },
        );
      }
    };
    window.addEventListener("charterm:settings-changed", handleSettingsChanged);
    window.addEventListener("charterm:locale-changed", handleLocaleChanged);
    return () => {
      window.removeEventListener("charterm:settings-changed", handleSettingsChanged);
      window.removeEventListener("charterm:locale-changed", handleLocaleChanged);
    };
  }, []);


  const onSettingsChange = (next: LabSettings) => {
    setSettings(next);
    saveLabSettings(next);
  };

  const desk = useDeskContext();

  const transport = useMemo(
    () =>
      new AssistantChatTransport({
        api: "/api/chat",
        headers: () => {
          const current = loadLabSettings();
          const apiKey = current.apiKeys[current.provider] ?? "";
          const activeSym = desk?.activeSymbol || (typeof window !== "undefined" ? localStorage.getItem("terminal:symbol") || "XAUUSD" : "XAUUSD");
          return {
            "x-ai-provider": current.provider,
            "x-ai-model": current.modelId,
            "x-active-symbol": activeSym,
            "x-desk-mode": getMigratedLocalStorageItem(DESK_MODE_KEY, LEGACY_DESK_MODE_KEY) || "solo",
            ...(apiKey ? { "x-api-key": apiKey } : {}),
          };
        },
        body: () => {
          const current = loadLabSettings();
          const deskMode = getMigratedLocalStorageItem(DESK_MODE_KEY, LEGACY_DESK_MODE_KEY) || "solo";
          const activeSym = desk?.activeSymbol || (typeof window !== "undefined" ? localStorage.getItem("terminal:symbol") || "XAUUSD" : "XAUUSD");
          return {
            thinking: current.thinking,
            provider: current.provider,
            modelId: current.modelId,
            apiKey: current.apiKeys[current.provider] ?? "",
            deskMode,
            activeSymbol: activeSym,
            activeTimeframe: desk?.activeTimeframe || "m15",
          };
        },
      }),
    [desk?.activeSymbol, desk?.activeTimeframe],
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
          prefilledPrompt={prefilledPrompt}
        />
      </AssistantRuntimeProvider>
    </I18nProvider>
  );
}
