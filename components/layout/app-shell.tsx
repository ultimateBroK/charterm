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
import {
  MenuIcon,
  PanelLeftIcon,
} from "lucide-react";
import { useTheme } from "next-themes";

import { Thread } from "@/components/assistant-ui/thread";
import {
  ThreadList,
  ThreadListItems,
  ThreadListNew,
  ThreadListRoot,
  ThreadListSearch,
} from "@/components/assistant-ui/thread-list";
import { TooltipIconButton } from "@/components/assistant-ui/tooltip-icon-button";
import { EmeraldAurora } from "@/components/effects/emerald-aurora";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useLabChatRuntime } from "@/hooks/use-lab-chat-runtime";
import { cn } from "@/lib/utils";
import { labToolkit } from "@/toolkit";

import { ChatWelcome } from "./chat-welcome";
import { SettingsSheet, type LabSettings } from "./settings-sheet";
import { ThemeToggle } from "./theme-toggle";

const MODEL_ID =
  process.env.NEXT_PUBLIC_DEEPSEEK_MODEL ?? "deepseek-v4-flash";

const SIDEBAR_COLLAPSED_KEY = "chat-lab:sidebar-collapsed";

const Logo: FC<{ className?: string }> = ({ className }) => {
  return (
    <div className={cn("flex items-center gap-2 text-sm font-medium", className)}>
      <span
        aria-hidden
        className="size-5 shrink-0 rounded-md bg-gradient-to-br from-emerald-400 to-emerald-700 shadow-[0_0_12px_-2px_rgba(16,185,129,0.7)]"
      />
      <span className="text-foreground/90">Chat Lab</span>
    </div>
  );
};

const Sidebar: FC<{ collapsed?: boolean }> = ({ collapsed }) => {
  const hasThreads = useAuiState((s) => s.threads.threadIds.length > 0);
  const [search, setSearch] = useState("");

  return (
    <aside
      className={cn(
        "relative z-10 flex h-full flex-col overflow-hidden transition-all duration-200",
        collapsed ? "w-12" : "w-65",
      )}
    >
      <div
        className={cn(
          "mt-2 flex h-12 shrink-0 items-center transition-[padding] duration-200",
          collapsed ? "px-3.5" : "px-6",
        )}
      >
        <span
          aria-hidden
          className="size-5 shrink-0 rounded-md bg-gradient-to-br from-emerald-400 to-emerald-700 shadow-[0_0_12px_-2px_rgba(16,185,129,0.7)]"
        />
        <span
          className={cn(
            "text-foreground/90 ml-2 text-sm font-medium whitespace-nowrap transition-opacity duration-200",
            collapsed && "opacity-0",
          )}
        >
          Chat Lab
        </span>
      </div>
      <ThreadListRoot
        className={cn(
          "relative flex-1 overflow-y-auto transition-[padding,width] duration-200",
          collapsed ? "w-12 px-2 pt-1" : "w-65 p-3",
        )}
      >
        <Tooltip>
          <TooltipTrigger asChild>
            <ThreadListNew
              className={cn(
                "overflow-hidden transition-all duration-200",
                collapsed
                  ? "w-8 gap-0 px-2 has-[>svg]:px-2"
                  : "w-full gap-2 px-2.5 has-[>svg]:px-2.5",
              )}
              labelClassName={cn(
                "overflow-hidden transition-all duration-200",
                collapsed ? "max-w-0 opacity-0" : "max-w-24 opacity-100",
              )}
            />
          </TooltipTrigger>
          {collapsed && (
            <TooltipContent side="right">New Thread</TooltipContent>
          )}
        </Tooltip>
        <div
          aria-hidden={collapsed}
          className={cn(
            "transition-[opacity,transform] duration-150",
            collapsed
              ? "pointer-events-none opacity-0 delay-50"
              : "translate-x-0 opacity-100",
          )}
        >
          {hasThreads && !collapsed ? (
            <ThreadListSearch value={search} onValueChange={setSearch} />
          ) : null}
          <ThreadListItems searchQuery={hasThreads ? search : ""} />
        </div>
      </ThreadListRoot>
    </aside>
  );
};

const MobileSidebar: FC = () => {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-8 shrink-0 md:hidden"
        >
          <MenuIcon className="size-4" />
          <span className="sr-only">Toggle menu</span>
        </Button>
      </SheetTrigger>
      <SheetContent
        side="left"
        className="flex w-70 flex-col border-border/40 bg-background/95 p-0 backdrop-blur-xl dark:bg-black/90"
      >
        <div className="flex h-12 shrink-0 items-center px-4">
          <Logo />
        </div>
        <div className="relative flex-1 overflow-y-auto p-3">
          <ThreadList />
        </div>
      </SheetContent>
    </Sheet>
  );
};

const ThreadTitle: FC = () => {
  const title = useAuiState(
    (s) =>
      s.threads.threadItems.find((t) => t.id === s.threads.mainThreadId)?.title,
  );

  return (
    <span className="min-w-0 truncate text-sm font-medium">
      {title ?? "New Chat"}
    </span>
  );
};

const Header: FC<{
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  settings: LabSettings;
  onSettingsChange: (next: LabSettings) => void;
}> = ({ sidebarCollapsed, onToggleSidebar, settings, onSettingsChange }) => {
  return (
    <header className="flex h-12 shrink-0 items-center gap-2 px-4">
      <MobileSidebar />
      <TooltipIconButton
        variant="ghost"
        size="icon"
        tooltip={sidebarCollapsed ? "Show sidebar" : "Hide sidebar"}
        side="bottom"
        onClick={onToggleSidebar}
        className="hidden size-8 md:flex"
      >
        <PanelLeftIcon className="size-4" />
      </TooltipIconButton>
      <ThreadTitle />
      {settings.thinking ? (
        <Badge variant="secondary" className="hidden text-[10px] sm:inline-flex">
          thinking
        </Badge>
      ) : null}
      <div className="ml-auto flex items-center gap-1">
        <Badge
          variant="outline"
          className="hidden font-mono text-[10px] sm:inline-flex"
        >
          {MODEL_ID}
        </Badge>
        <ThemeToggle />
        <SettingsSheet
          settings={settings}
          onChange={onSettingsChange}
          modelId={MODEL_ID}
        />
      </div>
    </header>
  );
};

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

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "1");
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
        title: "GBPUSD multi-TF",
        label: "H1 + HTF H4",
        prompt:
          "GBPUSD: forex_smc timeframe h1 lookbackDays 14, htfTimeframe h4 — liquidity, premium/discount, confluence.",
      },
      {
        title: "Silver Bullet",
        label: "EURUSD m5",
        prompt:
          "EURUSD m5: forex_session includeSilverBullet — Silver Bullet NY AM range hôm nay?",
      },
      {
        title: "Upcoming news",
        label: "USD high",
        prompt:
          "economic_calendar scope=upcoming_high currencies USD — tin high impact sắp tới?",
      },
      {
        title: "Correlation",
        label: "majors + DXY",
        prompt:
          "forex_correlation symbols EURUSD,GBPUSD,USDJPY,DXY timeframe h1 lookbackDays 30.",
      },
    ]),
  });

  return (
    <AuiProvider value={aui}>
      <div
        className={cn(
          "relative flex h-full w-full overflow-hidden",
          isDark ? "bg-black" : "bg-muted/30",
        )}
      >
        {/* React Bits Aurora — emerald AMOLED; pure black base keeps pixels off */}
        {isDark ? (
          <EmeraldAurora
            className="z-0"
            colorStops={["#022c22", "#10b981", "#34d399"]}
            amplitude={1.05}
            blend={0.55}
            speed={0.85}
          />
        ) : null}

        <div className="relative z-10 hidden md:block">
          <Sidebar collapsed={collapsed} />
        </div>

        <div className="relative z-10 flex min-w-0 flex-1 flex-col overflow-hidden p-2 md:pl-0">
          <div
            className={cn(
              "flex flex-1 flex-col overflow-hidden rounded-lg border border-border/40 shadow-sm",
              isDark
                ? "border-emerald-500/10 bg-black/40 shadow-[0_0_0_1px_rgba(16,185,129,0.04)] backdrop-blur-md"
                : "bg-background",
            )}
          >
            <Header
              sidebarCollapsed={collapsed}
              onToggleSidebar={toggleCollapsed}
              settings={settings}
              onSettingsChange={onSettingsChange}
            />
            <main className="min-h-0 flex-1 overflow-hidden [&_.aui-thread-root]:bg-transparent">
              <Thread components={{ Welcome: ChatWelcome }} />
            </main>
          </div>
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

  const runtime = useLabChatRuntime({ transport });

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <div className="h-full">
        <ChatBody settings={settings} onSettingsChange={setSettings} />
      </div>
    </AssistantRuntimeProvider>
  );
}
