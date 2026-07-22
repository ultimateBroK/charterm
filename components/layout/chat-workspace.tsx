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
import { PanelLeftIcon } from "lucide-react";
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
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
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

const ThreadRail: FC<{ collapsed?: boolean }> = ({ collapsed }) => {
  const { t } = useI18n();
  const hasThreads = useAuiState((s) => s.threads.threadIds.length > 0);
  const [search, setSearch] = useState("");

  return (
    <aside
      className={cn(
        "flex h-full flex-col overflow-hidden border-r border-border/40 transition-all duration-200",
        collapsed ? "w-12" : "w-56",
      )}
    >
      <ThreadListRoot
        className={cn(
          "relative flex-1 overflow-y-auto p-2",
          collapsed && "px-1.5",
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
            <TooltipContent side="right">{t.chat.newChat}</TooltipContent>
          )}
        </Tooltip>
        <div
          aria-hidden={collapsed}
          className={cn(
            "mt-2 transition-opacity duration-150",
            collapsed && "pointer-events-none opacity-0",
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
      className="glass-elevated flex w-72 flex-col p-0"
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
        title: "XAUUSD multi-TF",
        label: "H1 + HTF H4",
        prompt:
          "XAUUSD: forex_smc timeframe h1 lookbackDays 14, htfTimeframe h4 — liquidity, premium/discount, confluence.",
      },
      {
        title: "Silver Bullet",
        label: "XAUUSD m5",
        prompt:
          "XAUUSD m5: forex_session includeSilverBullet — Silver Bullet NY AM range hôm nay?",
      },
      {
        title: "Upcoming news",
        label: "USD high",
        prompt:
          "economic_calendar scope=upcoming_high currencies USD — tin high impact sắp tới?",
      },
      {
        title: "Correlation",
        label: "gold + majors",
        prompt:
          "forex_correlation symbols XAUUSD,EURUSD,GBPUSD,DXY timeframe h1 lookbackDays 30.",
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
          <div className="mr-1 flex items-center gap-1">
            <MobileThreadSheet />
            <TooltipIconButton
              variant="ghost"
              size="icon"
              tooltip={
                railCollapsed ? t.chat.showThreads : t.chat.hideThreads
              }
              side="bottom"
              onClick={toggleRail}
              className="hidden size-8 md:flex"
            >
              <PanelLeftIcon className="size-4" />
            </TooltipIconButton>
            <ThreadTitle />
          </div>
        }
      >
        <div className="flex h-full min-h-0 w-full overflow-hidden">
          <div className="hidden h-full md:block">
            <ThreadRail collapsed={railCollapsed} />
          </div>
          <div className="flex min-w-0 flex-1 flex-col overflow-hidden p-2 pb-1 md:pl-0 md:pb-1 md:pr-2">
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
                "glass-surface glass-accent-ring flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl",
              )}
            >
              <main className="min-h-0 flex-1 overflow-hidden [&_.aui-thread-root]:bg-transparent">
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
        },
      }),
    [settings.thinking],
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
