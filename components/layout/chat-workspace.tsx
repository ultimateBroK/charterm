"use client";

import { useEffect, useMemo, useRef, useState, type FC } from "react";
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
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { ScrollArea } from "@/components/panelui/scroll-area";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Sheet } from "@/components/panelui/sheet";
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
import { useSlidingDoor } from "@/components/ui/collapsible-motion";
import { cn } from "@/lib/utils";
import { labToolkit } from "@/toolkit";

import { ChatWelcome } from "./chat-welcome";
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
      className="hidden min-w-0 max-w-[10rem] truncate text-[13px] font-medium text-foreground sm:inline sm:max-w-[16rem] md:max-w-[24rem] lg:max-w-[36rem]"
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
  animateOnChange?: boolean;
}

const ThreadRail: FC<ThreadRailProps> = ({
  collapsed = false,
  animateOnChange = false,
}) => {
  const { locale } = useI18n();
  const [width, setWidth] = useState<number>(DEFAULT_CHAT_LIST_WIDTH);
  const latestWidthRef = useRef<number>(DEFAULT_CHAT_LIST_WIDTH);
  const [isResizing, setIsResizing] = useState(false);
  const door = useSlidingDoor(!collapsed, {
    durationMs: 300,
    animateOnChange,
  });
  const [hasMountedRail, setHasMountedRail] = useState(!collapsed);
  const wasRailMountedRef = useRef(!collapsed);

  if (door.isMounted && !hasMountedRail) {
    setHasMountedRail(true);
  }

  useEffect(() => {
    wasRailMountedRef.current = hasMountedRail;
  }, [hasMountedRail]);

  const isRailVisible = wasRailMountedRef.current ? !collapsed : door.slidIn;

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
        latestWidthRef.current = savedWidth;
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
    latestWidthRef.current = startWidth;

    const onMouseMove = (moveEvent: MouseEvent) => {
      const delta = moveEvent.clientX - startX;
      const nextWidth = Math.min(
        Math.max(startWidth + delta, MIN_CHAT_LIST_WIDTH),
        MAX_CHAT_LIST_WIDTH,
      );
      latestWidthRef.current = nextWidth;
      setWidth(nextWidth);
    };

    const onMouseUp = () => {
      setIsResizing(false);
      globalThis.removeEventListener("mousemove", onMouseMove);
      globalThis.removeEventListener("mouseup", onMouseUp);
      try {
        localStorage.setItem(CHAT_LIST_WIDTH_KEY, String(latestWidthRef.current));
      } catch {
        /* ignore */
      }
    };

    globalThis.addEventListener("mousemove", onMouseMove);
    globalThis.addEventListener("mouseup", onMouseUp);
  };

  if (!hasMountedRail) return null;

  return (
    <aside
      style={{ width: collapsed ? "0px" : `${width}px` }}
      aria-hidden={door.phase === "closed" || undefined}
      inert={door.phase === "closed" ? true : undefined}
      className={cn(
        "hidden md:flex relative h-full min-h-0 overflow-hidden shrink-0 rounded-l-xl [contain:layout_style]",
        !isResizing &&
          animateOnChange &&
          "transition-[width] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
        isResizing && "select-none",
      )}
    >
      <div
        style={{ width: `${width}px` }}
        onTransitionEnd={door.onTransitionEnd}
        className={cn(
          "bg-card relative flex flex-col h-full shrink-0 rounded-l-xl border-r border-border/40 [contain:layout_style_paint]",
          animateOnChange &&
            "transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
          door.isOverlay && "will-change-[transform,opacity]",
          isRailVisible
            ? "translate-x-0 opacity-100"
            : "-translate-x-4 opacity-0 pointer-events-none",
          door.phase === "closed" && "invisible pointer-events-none",
          !door.isOverlay && "shadow-xs",
          isResizing && "shadow-md",
        )}
      >
        <ScrollArea className="flex-1 min-h-0 w-full min-w-[200px]">
          <ThreadList />
        </ScrollArea>

        {/* Resizable Drag Handle */}
        {!collapsed && !door.isOverlay && (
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
      </div>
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
          size="xs"
          className="gap-1 px-2 text-muted-foreground"
        >
          <HistoryIcon className="size-3.5 text-muted-foreground" />
          <span>{t.chat.threads}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        side="bottom"
        className="w-72 p-0 overflow-hidden bg-popover border border-border shadow-md z-[110]"
      >
        <div className="flex h-9 items-center justify-between border-b border-border/30 px-3 text-xs font-semibold text-foreground">
          <span>{t.chat.threads}</span>
        </div>
        <ScrollArea className="max-h-[320px]" viewportClassName="p-2" onClick={handleListClick}>
          <ThreadList />
        </ScrollArea>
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
    <Sheet side="left" open={open} onOpenChange={setOpen}>
      <Sheet.Trigger
        render={
          <Button
            variant="ghost"
            size="xs"
            aria-label={t.chat.threads}
            title={t.chat.threads}
            className={cn(
              "gap-1.5 px-2 text-muted-foreground",
              !forceVisible && "md:hidden",
            )}
          />
        }
      >
        <PanelLeftIcon className="size-3.5 shrink-0" />
        <span className="max-[460px]:hidden">{t.chat.threads}</span>
        <span className="hidden max-[460px]:inline">
          {locale === "vi" ? "Chat" : "Chats"}
        </span>
      </Sheet.Trigger>
      <Sheet.Content
        detached={false}
        className="flex w-72 flex-col p-0"
      >
        <div className="flex h-12 items-center border-b border-border px-4 text-sm font-medium">
          <Sheet.Title className="text-sm font-medium">{t.chat.threads}</Sheet.Title>
        </div>
        <ScrollArea className="relative flex-1 min-h-0" viewportClassName="p-3" onClick={handleListClick}>
          <ThreadList />
        </ScrollArea>
      </Sheet.Content>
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
  const [hasToggledRail, setHasToggledRail] = useState(false);

  const toggleRail = () => {
    setHasToggledRail(true);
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
        <ThreadListNew
          variant="ghost"
          size="icon-sm"
          fullWidth={false}
          aria-label={t.chat.newChat}
          title={t.chat.newChat}
          className="size-7 rounded-md p-0 justify-center"
        >
          <PlusIcon className="size-3.5 shrink-0 text-primary" />
          <span className="sr-only">{t.chat.newChat}</span>
        </ThreadListNew>
      </div>
    </div>
  ) : null;

  const content = (
    <div className="relative flex h-full min-h-0 flex-1 w-full overflow-hidden">
      {embedInDesk ? null : (
        <ThreadRail collapsed={isCollapsed} animateOnChange={hasToggledRail} />
      )}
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
              className="size-6 text-muted-foreground"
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
        <ThreadListNew
          variant="ghost"
          size="icon-sm"
          fullWidth={false}
          aria-label={t.chat.newChat}
          title={t.chat.newChat}
          className="hidden size-7 rounded-md md:flex p-0 justify-center"
        >
          <PlusIcon className="size-3.5 shrink-0 text-primary" />
          <span className="sr-only">{t.chat.newChat}</span>
        </ThreadListNew>
        <ThreadTitle />
        <ButtonGroup
          aria-label={locale === "vi" ? "Chế độ AI Copilot" : "AI Copilot mode"}
          className="ml-1 shrink-0"
        >
          <Button
            variant="ghost"
            size="xs"
            aria-pressed={deskMode === "solo"}
            onClick={() => handleDeskModeChange("solo")}
            className="h-6 px-2 text-[11px] font-medium"
            title={locale === "vi" ? "Chế độ Solo 1-1" : "Solo Mode"}
          >
            Solo
          </Button>
          <Button
            variant="ghost"
            size="xs"
            aria-pressed={deskMode === "swarm"}
            onClick={() => handleDeskModeChange("swarm")}
            className="h-6 px-2 text-[11px] font-medium gap-1"
            title={locale === "vi" ? "Hội đồng giao dịch đa tác nhân (HKUDS Swarm)" : "Trading Desk Swarm"}
          >
            <Users className={cn("h-3 w-3", deskMode === "swarm" && "text-primary")} aria-hidden="true" />
            <span>Swarm</span>
          </Button>
        </ButtonGroup>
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
            : "rounded-xl border border-border/40 bg-card/20"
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
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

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
        const merged = { ...prev, ...local };
        settingsRef.current = merged;
        return merged;
      });
    } catch {
      /* ignore */
    }
  }, []);

  // fetchServerDataSource is async; persist outside the state updater so event
  // dispatches never trigger sibling setState calls during React's render phase.
  useEffect(() => {
    let cancelled = false;
    void fetchServerDataSource().then((dataSource) => {
      if (cancelled) return;
      const current = settingsRef.current;
      if (current.dataSource === dataSource) return;
      const next = { ...current, dataSource };
      settingsRef.current = next;
      setSettings(next);
      saveLabSettings(next);
    });
    return () => {
      cancelled = true;
    };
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
