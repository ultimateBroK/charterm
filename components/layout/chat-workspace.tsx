"use client";

import {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FC,
  type ReactNode,
} from "react";
import {
  AssistantRuntimeProvider,
  AuiProvider,
  Suggestions,
  Tools,
  useAui,
  useAuiState,
} from "@assistant-ui/react";
import { AssistantChatTransport } from "@assistant-ui/react-ai-sdk";
import { HistoryIcon, PanelLeftIcon, PlusIcon } from "lucide-react";
import { useLocation } from "@tanstack/react-router";
import { createPortal } from "react-dom";

import { Thread } from "@/components/assistant-ui/thread";
import {
  ThreadList,
  ThreadListNew,
} from "@/components/assistant-ui/thread-list";
import { TooltipIconButton } from "@/components/assistant-ui/tooltip-icon-button";
import { Button } from "@/components/panelui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/panelui/popover";
import { Sheet } from "@/components/panelui/sheet";
import { useLabChatRuntime } from "@/hooks/use-lab-chat-runtime";
import { I18nProvider, isLocale, useI18n, type Locale } from "@/lib/i18n";
import {
  DEFAULT_LAB_SETTINGS,
  UI_TEXT_SCALE_CONFIG,
  fetchServerDataSource,
  loadLabSettings,
  normalizeUiTextScale,
  resolveAiOutputLocale,
  saveLabSettings,
  type LabSettings,
} from "@/lib/lab-settings";
import { getMigratedLocalStorageItem } from "@/lib/common/storage";
import { cn } from "@/lib/utils";
import { labToolkit } from "@/toolkit";

import { ChatWelcome } from "./chat-welcome";
import { useDeskContext } from "./desk-providers";
const THREAD_RAIL_KEY = "charterm:thread-rail-collapsed";
const LEGACY_THREAD_RAIL_KEY = "chat-lab:thread-rail-collapsed";

const ThreadTitle: FC<{ embedded?: boolean }> = ({ embedded }) => {
  const { t } = useI18n();
  const title = useAuiState((s) => {
    const matched = s.threads.threadItems.find(
      (th) => th.id === s.threads.mainThreadId || th.remoteId === s.threads.mainThreadId,
    )?.title;
    if (matched && matched !== "New Chat" && matched !== t.chat.newChat) return matched;
    const firstUser = s.thread.messages.find((m) => m.role === "user");
    const firstText = firstUser?.content.find((p) => p.type === "text");
    if (firstText && "text" in firstText && typeof firstText.text === "string") {
      const trimmed = firstText.text.trim();
      if (trimmed) return trimmed.length > 48 ? `${trimmed.slice(0, 48)}…` : trimmed;
    }
    return undefined;
  });
  return (
    <span
      aria-current="page"
      title={title ?? t.chat.newChat}
      className={cn(
        "min-w-0 truncate text-body font-medium text-foreground",
        !embedded && "hidden sm:inline sm:max-w-[16rem] md:max-w-[24rem] lg:max-w-[36rem]",
      )}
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
const RAIL_OPEN_DURATION_MS = 240;
const RAIL_CLOSE_DURATION_MS = 220;
const RAIL_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

type PendingRailFlip = {
  contentCenterX: number | null;
  railLeft: number | null;
  railOpacity: number;
};

function getThreadContentTargets(stageEl: HTMLElement): HTMLElement[] {
  const selectors = [
    ".aui-thread-welcome-root",
    '[data-slot="aui_message-group"]',
    ".aui-thread-viewport-footer",
  ];
  const targets: HTMLElement[] = [];
  for (const selector of selectors) {
    const el = stageEl.querySelector<HTMLElement>(selector);
    if (el) targets.push(el);
  }
  return targets;
}

function measureContentCenterX(stageEl: HTMLElement | null): number | null {
  if (!stageEl) return null;
  const anchor =
    stageEl.querySelector<HTMLElement>(".aui-thread-viewport-footer") ??
    stageEl.querySelector<HTMLElement>('[data-slot="aui_message-group"]') ??
    stageEl.querySelector<HTMLElement>(".aui-thread-welcome-root");
  if (!anchor) return null;
  const rect = anchor.getBoundingClientRect();
  return rect.left + rect.width / 2;
}

type ChatRailContextValue = {
  collapsed: boolean;
  railSettledClosed: boolean;
  toggleRail: () => void;
  railRef: React.RefObject<HTMLElement | null>;
  stageRef: React.RefObject<HTMLDivElement | null>;
  pendingFlipRef: React.RefObject<PendingRailFlip | null>;
  onSettledClosed: (settled: boolean) => void;
};

const ChatRailContext = createContext<ChatRailContextValue | null>(null);

function ChatRailProvider({
  enabled,
  children,
}: {
  enabled: boolean;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [railSettledClosed, setRailSettledClosed] = useState(false);
  const railRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const pendingFlipRef = useRef<PendingRailFlip | null>(null);

  useEffect(() => {
    if (!enabled) return;
    try {
      if (getMigratedLocalStorageItem(THREAD_RAIL_KEY, LEGACY_THREAD_RAIL_KEY) === "1") {
        setCollapsed(true);
        setRailSettledClosed(true);
      }
    } catch {
      /* ignore */
    }
  }, [enabled]);

  const toggleRail = useCallback(() => {
    const railEl = railRef.current;
    const stageEl = stageRef.current;
    pendingFlipRef.current = {
      contentCenterX: measureContentCenterX(stageEl),
      railLeft: railEl ? railEl.getBoundingClientRect().left : null,
      railOpacity: railEl
        ? Number.parseFloat(getComputedStyle(railEl).opacity || "1") || 0
        : 0,
    };

    setCollapsed((prev) => {
      const next = !prev;
      if (!next) {
        setRailSettledClosed(false);
      }
      try {
        localStorage.setItem(THREAD_RAIL_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const value = useMemo<ChatRailContextValue>(
    () => ({
      collapsed,
      railSettledClosed,
      toggleRail,
      railRef,
      stageRef,
      pendingFlipRef,
      onSettledClosed: setRailSettledClosed,
    }),
    [collapsed, railSettledClosed, toggleRail],
  );

  return <ChatRailContext.Provider value={value}>{children}</ChatRailContext.Provider>;
}

function useChatRail() {
  const ctx = useContext(ChatRailContext);
  if (!ctx) {
    throw new Error("useChatRail must be used within ChatRailProvider");
  }
  return ctx;
}

const MemoThreadList = memo(ThreadList);

const CollapseRailButton: FC = () => {
  const { t } = useI18n();
  const { collapsed, toggleRail } = useChatRail();

  return (
    <TooltipIconButton
      variant="ghost"
      size="icon"
      onClick={toggleRail}
      aria-expanded={!collapsed}
      aria-label={collapsed ? t.common.expandNav : t.common.collapseNav}
      tooltip={collapsed ? t.common.expandNav : t.common.collapseNav}
      className="hidden size-7 rounded-md md:flex text-muted-foreground hover:text-foreground"
    >
      <PanelLeftIcon
        className={cn(
          "size-3.5 transition-transform duration-200 ease-out motion-reduce:transition-none",
          collapsed && "rotate-180 text-primary",
        )}
      />
    </TooltipIconButton>
  );
};

const ThreadRail: FC = memo(function ThreadRail() {
  const { locale } = useI18n();
  const {
    collapsed,
    railSettledClosed,
    railRef,
    stageRef,
    pendingFlipRef,
    onSettledClosed,
  } = useChatRail();
  const [width, setWidth] = useState<number>(DEFAULT_CHAT_LIST_WIDTH);
  const latestWidthRef = useRef<number>(DEFAULT_CHAT_LIST_WIDTH);
  const [isResizing, setIsResizing] = useState(false);
  const [hasMountedRail, setHasMountedRail] = useState(!collapsed);
  const wasMountedBeforeEffectRef = useRef(hasMountedRail);
  const railAnimRef = useRef<Animation | null>(null);
  const contentAnimsRef = useRef<Animation[]>([]);

  if (!collapsed && !hasMountedRail) {
    setHasMountedRail(true);
  }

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

  useEffect(() => {
    return () => {
      railAnimRef.current?.cancel();
      for (const anim of contentAnimsRef.current) {
        anim.cancel();
      }
      contentAnimsRef.current = [];
    };
  }, []);

  useIsomorphicLayoutEffect(() => {
    const flip = pendingFlipRef.current;
    pendingFlipRef.current = null;
    const wasMounted = wasMountedBeforeEffectRef.current;
    wasMountedBeforeEffectRef.current = hasMountedRail;

    if (!flip) {
      if (collapsed) {
        onSettledClosed(true);
      }
      return;
    }

    const railEl = railRef.current;
    const stageEl = stageRef.current;

    railAnimRef.current?.cancel();
    railAnimRef.current = null;
    for (const anim of contentAnimsRef.current) {
      anim.cancel();
    }
    contentAnimsRef.current = [];

    const contentTargets = stageEl ? getThreadContentTargets(stageEl) : [];
    for (const el of contentTargets) {
      el.style.willChange = "";
    }

    const reducedMotion =
      typeof window !== "undefined" &&
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

    if (
      reducedMotion ||
      !railEl ||
      !stageEl ||
      typeof railEl.animate !== "function"
    ) {
      if (railEl) {
        railEl.style.willChange = "";
        railEl.style.visibility = collapsed ? "hidden" : "visible";
        railEl.style.opacity = collapsed ? "0" : "";
        railEl.style.transform = collapsed ? "translate3d(-100%, 0, 0)" : "";
      }
      onSettledClosed(collapsed);
      return;
    }

    const afterRailLeft = railEl.getBoundingClientRect().left;
    const railWidth = railEl.getBoundingClientRect().width || width;
    const afterCenterX = measureContentCenterX(stageEl);
    const contentDeltaX =
      flip.contentCenterX !== null && afterCenterX !== null
        ? flip.contentCenterX - afterCenterX
        : 0;

    const animateContentColumns = (durationMs: number) => {
      if (Math.abs(contentDeltaX) < 0.5) return;
      for (const el of contentTargets) {
        if (typeof el.animate !== "function") continue;
        el.style.willChange = "transform";
        const anim = el.animate(
          [
            { transform: `translate3d(${contentDeltaX}px, 0, 0)` },
            { transform: "translate3d(0, 0, 0)" },
          ],
          { duration: durationMs, easing: RAIL_EASING },
        );
        contentAnimsRef.current.push(anim);
        anim.onfinish = () => {
          el.style.willChange = "";
          contentAnimsRef.current = contentAnimsRef.current.filter((a) => a !== anim);
        };
      }
    };

    if (!collapsed) {
      railEl.style.visibility = "visible";
      railEl.style.opacity = "";
      railEl.style.transform = "";
      const railStartX =
        wasMounted && flip.railLeft !== null
          ? flip.railLeft - afterRailLeft
          : -railWidth;
      const startOpacity = wasMounted ? flip.railOpacity : 0;

      railEl.style.willChange = "transform, opacity";

      const rAnim = railEl.animate(
        [
          { transform: `translate3d(${railStartX}px, 0, 0)`, opacity: startOpacity },
          { transform: "translate3d(0, 0, 0)", opacity: 1 },
        ],
        { duration: RAIL_OPEN_DURATION_MS, easing: RAIL_EASING },
      );

      railAnimRef.current = rAnim;
      rAnim.onfinish = () => {
        if (railAnimRef.current === rAnim) {
          railAnimRef.current = null;
          railEl.style.willChange = "";
        }
      };

      animateContentColumns(RAIL_OPEN_DURATION_MS);
      return;
    }

    // Closing: rail steps out of flex flow once; rail & centered content glide smoothly on GPU.
    railEl.style.visibility = "visible";
    const railStartX =
      flip.railLeft !== null ? flip.railLeft - afterRailLeft : 0;

    railEl.style.willChange = "transform, opacity";

    const rAnim = railEl.animate(
      [
        { transform: `translate3d(${railStartX}px, 0, 0)`, opacity: flip.railOpacity },
        { transform: `translate3d(${-railWidth}px, 0, 0)`, opacity: 0 },
      ],
      { duration: RAIL_CLOSE_DURATION_MS, easing: RAIL_EASING, fill: "forwards" },
    );

    railAnimRef.current = rAnim;
    rAnim.onfinish = () => {
      if (railAnimRef.current === rAnim) {
        railAnimRef.current = null;
        railEl.style.visibility = "hidden";
        railEl.style.opacity = "0";
        railEl.style.transform = "translate3d(-100%, 0, 0)";
        rAnim.cancel();
        railEl.style.willChange = "";
        onSettledClosed(true);
      }
    };

    animateContentColumns(RAIL_CLOSE_DURATION_MS);
  }, [collapsed, hasMountedRail, onSettledClosed, pendingFlipRef, railRef, stageRef, width]);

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

  const isClosedAtRest = collapsed && railSettledClosed;

  return (
    <aside
      ref={railRef}
      style={{
        width: `${width}px`,
        ...(isClosedAtRest
          ? {
              transform: "translate3d(-100%, 0, 0)",
              opacity: 0,
              visibility: "hidden",
            }
          : undefined),
      }}
      aria-hidden={collapsed || undefined}
      inert={collapsed ? true : undefined}
      className={cn(
        "hidden md:flex flex-col h-full min-h-0 shrink-0 rounded-2xl overflow-hidden bg-card border border-foreground/[0.16] dark:bg-black dark:border-white/[0.16] [contain:layout_style_paint]",
        collapsed ? "absolute inset-y-0 left-0 z-20 pointer-events-none" : "relative",
        isResizing && "select-none",
      )}
    >
      <MemoThreadList className="flex-1 min-h-0 w-full min-w-[200px]" />

      {/* Resizable Drag Handle */}
      {!collapsed && (
        <div
          onMouseDown={handleMouseDown}
          className="absolute inset-y-3 right-0 w-2 cursor-col-resize hover:bg-primary/40 active:bg-primary z-20 group transition-colors rounded-full"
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
});

const ChatStageShell: FC<{ embedInDesk?: boolean; children: ReactNode }> = ({
  embedInDesk,
  children,
}) => {
  const { stageRef } = useChatRail();
  return (
    <div
      ref={stageRef}
      className={cn(
        "flex min-w-0 flex-1 flex-col overflow-hidden",
        !embedInDesk &&
          "rounded-2xl bg-card border border-foreground/[0.16] dark:bg-black dark:border-white/[0.16]",
      )}
    >
      {children}
    </div>
  );
};

const MemoThreadPane = memo(function MemoThreadPane({
  prefilledPrompt,
  onDismissPrefill,
}: {
  prefilledPrompt?: string;
  onDismissPrefill: () => void;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-transparent">
      <main className="flex h-full min-h-0 flex-1 flex-col overflow-hidden [&_.aui-thread-root]:bg-transparent">
        <Thread
          components={{ Welcome: ChatWelcome }}
          prefilledPrompt={prefilledPrompt}
          onDismissPrefill={onDismissPrefill}
        />
      </main>
    </div>
  );
});

const CollapsedRailNewChat: FC = () => {
  const { collapsed } = useChatRail();
  const { t } = useI18n();
  if (!collapsed) return null;
  return (
    <ThreadListNew
      variant="ghost"
      size="icon-sm"
      fullWidth={false}
      aria-label={t.chat.newChat}
      title={t.chat.newChat}
      className="hidden size-7 rounded-md md:flex p-0 justify-center"
    >
      <PlusIcon className="size-3.5 shrink-0" />
      <span className="sr-only">{t.chat.newChat}</span>
    </ThreadListNew>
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
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t.chat.threads}
            title={t.chat.threads}
            className="size-9 shrink-0 text-muted-foreground"
          >
            <HistoryIcon className="size-4" />
          </Button>
        }
      />
      <PopoverContent
        align="start"
        side="bottom"
        className="flex w-72 max-w-[calc(100vw-1.5rem)] flex-col p-0 overflow-hidden z-[110]"
      >
        <div className="flex h-9 items-center justify-between border-b border-border/30 px-3 text-xs font-semibold text-foreground">
          <span>{t.chat.threads}</span>
        </div>
        <div className="flex h-[320px] min-h-0 flex-col" onClick={handleListClick}>
          <ThreadList className="p-2" />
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
        className="flex w-72 max-w-[92vw] flex-col p-0 dark:border-white/[0.085] dark:bg-[rgb(6_6_6/0.92)]"
      >
        <div className="flex h-12 items-center border-b border-border/50 dark:border-white/[0.075] px-4 text-sm font-medium">
          <Sheet.Title className="text-sm font-medium">{t.chat.threads}</Sheet.Title>
        </div>
        <div className="relative flex flex-1 min-h-0 flex-col" onClick={handleListClick}>
          <ThreadList className="p-3" />
        </div>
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
  const pendingInitialIdRef = useRef<string>(normalizedInitialId);

  // 1. Initial sync from URL route param to assistant-ui state
  useEffect(() => {
    if (!enabled) return;
    if (isLoading || !normalizedInitialId) return;
    if (normalizedMainId !== normalizedInitialId) {
      pendingInitialIdRef.current = normalizedInitialId;
      aui.threads.switchToThread(normalizedInitialId);
    } else {
      pendingInitialIdRef.current = "";
    }
  }, [enabled, isLoading, normalizedInitialId]); // eslint-disable-line react-hooks/exhaustive-deps

  // 2. Continuous sync: update URL to /chat/[threadId] ONLY when conversation has messages
  useEffect(() => {
    if (!enabled) return;
    if (isLoading) return;
    if (normalizedInitialId && normalizedMainId === normalizedInitialId) {
      pendingInitialIdRef.current = "";
    } else if (
      pendingInitialIdRef.current &&
      pendingInitialIdRef.current === normalizedInitialId
    ) {
      // Wait until initial switchToThread resolves before touching the URL.
      return;
    }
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
  embedInDesk,
  initialThreadId,
  prefilledPrompt,
}: {
  embedInDesk?: boolean;
  initialThreadId?: string;
  prefilledPrompt?: string;
}) {
  const { t, locale } = useI18n();
  const location = useLocation();
  const searchParams = useMemo(
    () => new URLSearchParams(location.searchStr),
    [location.searchStr],
  );
  const q = searchParams.get("q");
  const [dynamicPrompt, setDynamicPrompt] = useState<string | undefined>(prefilledPrompt);
  const [dismissedUrlQuery, setDismissedUrlQuery] = useState<string | null>(null);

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

  const effectivePrompt = dynamicPrompt || (q && q !== dismissedUrlQuery ? q : undefined);

  const handleDismissPrefill = useCallback(() => {
    setDynamicPrompt(undefined);
    if (q) {
      setDismissedUrlQuery(q);
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        if (url.searchParams.has("q")) {
          url.searchParams.delete("q");
          const nextUrl = `${url.pathname}${url.search}${url.hash}`;
          try {
            if (History.prototype.replaceState) {
              History.prototype.replaceState.call(window.history, window.history.state, "", nextUrl);
            } else {
              globalThis.history.replaceState(null, "", nextUrl);
            }
          } catch {
            globalThis.history.replaceState(null, "", nextUrl);
          }
        }
      }
    }
  }, [q]);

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

  // The drawer has no desk topbar to portal into, so it carries its own header.
  const embeddedHeader = embedInDesk ? (
    <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-border/60 px-1">
      <div className="flex min-w-0 items-center gap-1">
        <DrawerThreadPopover />
        <ThreadTitle embedded />
      </div>
      <div className="flex items-center shrink-0">
        <ThreadListNew
          variant="ghost"
          size="icon-sm"
          fullWidth={false}
          aria-label={t.chat.newChat}
          title={t.chat.newChat}
          className="size-9 rounded-md p-0 justify-center"
        >
          <PlusIcon className="size-3.5 shrink-0" />
          <span className="sr-only">{t.chat.newChat}</span>
        </ThreadListNew>
      </div>
    </div>
  ) : null;

  const content = (
    <div
      className={cn(
        "relative flex h-full min-h-0 flex-1 w-full overflow-hidden",
        !embedInDesk && "md:gap-2",
      )}
    >
      {embedInDesk ? null : <ThreadRail />}
      <ChatStageShell embedInDesk={embedInDesk}>
        {embeddedHeader}
        <MemoThreadPane
          prefilledPrompt={effectivePrompt}
          onDismissPrefill={handleDismissPrefill}
        />
      </ChatStageShell>
    </div>
  );

  const topbarTrailingContent = useMemo(
    () => (
      <>
        <span
          aria-hidden="true"
          className="hidden sm:inline text-muted-foreground/45 font-mono text-xs shrink-0 select-none"
        >
          /
        </span>
        <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 flex-1 overflow-x-auto scrollbar-none">
          <MobileThreadSheet />
          <CollapseRailButton />
          <CollapsedRailNewChat />
          <ThreadTitle />
        </div>
      </>
    ),
    [],
  );

  return (
    <AuiProvider value={aui}>
      <ChatRailProvider enabled={!embedInDesk}>
        <ThreadUrlSync initialThreadId={initialThreadId} enabled={!embedInDesk} />
        {embedInDesk ? null : (
          <ChatTopbarPortal>
            {topbarTrailingContent}
          </ChatTopbarPortal>
        )}
        <div
          data-amoled-cards="true"
          className="relative h-full w-full overflow-hidden flex flex-col border-0 bg-transparent rounded-none shadow-none"
        >
          {content}
        </div>
      </ChatRailProvider>
    </AuiProvider>
  );
}

function ChatTopbarPortal({ children }: { children: React.ReactNode }) {
  const [target, setTarget] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const findTarget = () => {
      const el = document.getElementById("chat-topbar-target");
      if (el) {
        setTarget(el);
        return true;
      }
      return false;
    };
    if (findTarget()) return;
    if (typeof MutationObserver === "undefined" || !document.body) return;
    const observer = new MutationObserver(() => {
      if (findTarget()) observer.disconnect();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  if (!target) return null;
  return createPortal(children, target);
}

function ChatWorkspaceCore({
  activeSymbol,
  activeTimeframe,
  embedInDesk,
  initialThreadId,
  prefilledPrompt,
}: {
  activeSymbol?: string;
  activeTimeframe?: string;
  embedInDesk?: boolean;
  initialThreadId?: string;
  prefilledPrompt?: string;
}) {
  const transport = useMemo(
    () =>
      new AssistantChatTransport({
        api: "/api/chat",
        headers: () => {
          const current = loadLabSettings();
          const aiLocale = resolveAiOutputLocale(current);
          const apiKey = current.apiKeys[current.provider] ?? "";
          const activeSym =
            activeSymbol ||
            (typeof window !== "undefined" ? localStorage.getItem("terminal:symbol") || "XAUUSD" : "XAUUSD");
          return {
            "x-ai-provider": current.provider,
            "x-ai-model": current.modelId,
            "x-active-symbol": activeSym,
            "x-locale": aiLocale,
            ...(apiKey ? { "x-api-key": apiKey } : {}),
          };
        },
        body: () => {
          const current = loadLabSettings();
          const aiLocale = resolveAiOutputLocale(current);
          const activeSym =
            activeSymbol ||
            (typeof window !== "undefined" ? localStorage.getItem("terminal:symbol") || "XAUUSD" : "XAUUSD");
          return {
            thinking: current.thinking,
            provider: current.provider,
            modelId: current.modelId,
            locale: aiLocale,
            apiKey: current.apiKeys[current.provider] ?? "",
            activeSymbol: activeSym,
            activeTimeframe: activeTimeframe || "m15",
          };
        },
      }),
    [activeSymbol, activeTimeframe],
  );

  const runtime = useLabChatRuntime({ transport });

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <ChatInner
        embedInDesk={embedInDesk}
        initialThreadId={initialThreadId}
        prefilledPrompt={prefilledPrompt}
      />
    </AssistantRuntimeProvider>
  );
}

function ChatWorkspaceStandalone({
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
        const merged = { ...prev, ...local };
        settingsRef.current = merged;
        return merged;
      });
    } catch {
      /* ignore */
    }
  }, []);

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
    if (typeof document === "undefined") return;
    const scaleKey = normalizeUiTextScale(settings.textScale);
    const rootPx = UI_TEXT_SCALE_CONFIG[scaleKey].rootFontPx;
    document.documentElement.style.fontSize = `${rootPx}px`;
    return () => {
      document.documentElement.style.fontSize = "";
    };
  }, [settings.textScale]);

  const onSettingsChange = (next: LabSettings) => {
    setSettings(next);
    saveLabSettings(next);
  };

  return (
    <I18nProvider
      locale={settings.locale}
      onLocaleChange={(nextLocale) =>
        onSettingsChange({ ...settings, locale: nextLocale })
      }
    >
      <ChatWorkspaceCore
        embedInDesk={embedInDesk}
        initialThreadId={initialThreadId}
        prefilledPrompt={prefilledPrompt}
      />
    </I18nProvider>
  );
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
  const desk = useDeskContext();

  if (desk) {
    return (
      <ChatWorkspaceCore
        activeSymbol={desk.activeSymbol}
        activeTimeframe={desk.activeTimeframe}
        embedInDesk={embedInDesk}
        initialThreadId={initialThreadId}
        prefilledPrompt={prefilledPrompt}
      />
    );
  }

  return (
    <ChatWorkspaceStandalone
      embedInDesk={embedInDesk}
      initialThreadId={initialThreadId}
      prefilledPrompt={prefilledPrompt}
    />
  );
}
