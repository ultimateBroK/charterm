"use client";

import { useMessageError } from "@assistant-ui/core/react";

import { UserMessageAttachments } from "@/components/assistant-ui/attachment";
import { ThreadFollowupSuggestions } from "@/components/assistant-ui/follow-up-suggestions";
import { AnalysisWidgetsEnabled } from "./analysis-widget";
import { MarkdownText } from "@/components/assistant-ui/markdown-text";
import { MessageTiming } from "@/components/assistant-ui/message-timing";
import {
  Reasoning,
  ReasoningContent,
  ReasoningRoot,
  ReasoningText,
  ReasoningTrigger,
} from "@/components/assistant-ui/reasoning";
import { toolSummaryLabel } from "./tool-summary";
import { getToolError } from "@/components/tool-ui/shared/create-tool-renderer";
import { ToolFallback } from "@/components/assistant-ui/tool-fallback";
import {
  ToolGroupContent,
  ToolGroupRoot,
  ToolGroupTrigger,
} from "@/components/assistant-ui/tool-group";
import { ChatLoadingIndicator } from "@/components/assistant-ui/activity-indicator";
import { TooltipIconButton } from "@/components/assistant-ui/tooltip-icon-button";
import { Button } from "@/components/panelui/button";
import { Menu } from "@/components/panelui/menu";
import { Message } from "@/components/panelui/message";
import {
  Prompt,
  type PromptCommandItem,
  type PromptMessage,
  type PromptModelItem,
  type PromptState,
} from "@/components/panelui/prompt";
import { Usage } from "@/components/panelui/usage";
import { useDeskContext } from "@/components/layout/desk-providers";
import { cn } from "@/lib/utils";
import {
  FROSTED_DOCK_SURFACE,
  FROSTED_POPOVER_SURFACE,
} from "@/components/panelui/frosted-surface";
import { formatDateTimeSeparated } from "@/lib/time/display";
import {
  PROVIDERS,
  fetchProviderModels,
  getModelContextWindow,
  isModelVisionCapable,
  type ModelInfo,
  type ProviderId,
} from "@/lib/ai/providers";
import { DEFAULT_LAB_SETTINGS } from "@/lib/lab-settings";
import {
  ActionBarMorePrimitive,
  ActionBarPrimitive,
  AuiIf,
  type AssistantState,
  BranchPickerPrimitive,
  ComposerPrimitive,
  groupPartByType,
  MessagePrimitive,
  ThreadPrimitive,
  type ToolCallMessagePartComponent,
  useAuiState,
  useAui,
} from "@assistant-ui/react";
import { ComposerQueue } from "@/components/assistant-ui/composer-queue";
import { useComposerMessageQueue } from "@/hooks/use-composer-message-queue";
import { deriveAgentTasks } from "@/lib/chat/agent-tasks";
import { DESK_SLASH_COMMANDS, type DeskSlashCommand } from "@/lib/desk/slash-commands";
import { useI18n } from "@/lib/i18n";
import {
  AlertCircleIcon,
  ArrowDownIcon,
  BookOpenIcon,
  BrainIcon,
  CalendarIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  CopyIcon,
  CpuIcon,
  DollarSignIcon,
  DownloadIcon,
  EyeIcon,
  GlobeIcon,
  HelpCircleIcon,
  LayersIcon,
  LineChartIcon,
  ListPlusIcon,
  MoreHorizontalIcon,
  PencilIcon,
  RefreshCwIcon,
  ScanLineIcon,
  XIcon,
} from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type FC,
} from "react";

/**
 * Optional component overrides for the thread. `AssistantMessage` and
 * `Welcome` replace whole sections; `ToolFallback` overrides how the
 * assistant message renders unregistered tool calls. Tool UIs registered
 * by name (toolkit `render`, `useAssistantDataUI`) take precedence over
 * `ToolFallback`.
 */
export type ThreadComponents = {
  AssistantMessage?: ComponentType | undefined;
  Welcome?: ComponentType | undefined;
  ToolFallback?: ToolCallMessagePartComponent | undefined;
};

export type ThreadProps = {
  components?: ThreadComponents | undefined;
  prefilledPrompt?: string;
  onDismissPrefill?: () => void;
};

const EMPTY_COMPONENTS: ThreadComponents = {};

const ThreadComponentsContext =
  createContext<ThreadComponents>(EMPTY_COMPONENTS);

type ThreadWorkspaceMeta = {
  prefilledPrompt?: string;
  onDismissPrefill?: () => void;
};

const ThreadWorkspaceContext = createContext<ThreadWorkspaceMeta>({});

// Startup exposes a loading placeholder thread; treat it as a new chat so
// the composer mounts centered. Loads after startup keep the docked layout.
const isNewChatView = (s: AssistantState) =>
  s.thread.messages.length === 0 &&
  (!s.thread.isLoading || s.threads.isLoading);

export const Thread: FC<ThreadProps> = ({
  components = EMPTY_COMPONENTS,
  prefilledPrompt,
  onDismissPrefill,
}) => {
  const isEmpty = useAuiState(isNewChatView);
  const workspaceMeta = useMemo<ThreadWorkspaceMeta>(
    () => ({ prefilledPrompt, onDismissPrefill }),
    [prefilledPrompt, onDismissPrefill],
  );

  return (
    <ThreadComponentsContext.Provider value={components}>
      <ThreadWorkspaceContext.Provider value={workspaceMeta}>
        <ThreadRoot isEmpty={isEmpty} />
      </ThreadWorkspaceContext.Provider>
    </ThreadComponentsContext.Provider>
  );
};

const ThreadRoot: FC<{ isEmpty: boolean }> = ({ isEmpty }) => {
  const { Welcome = ThreadWelcome } = useContext(ThreadComponentsContext);

  return (
    <ThreadPrimitive.Root
      className="aui-root aui-thread-root @container/chat flex h-full min-h-0 flex-1 flex-col bg-transparent"
      style={{
        ["--composer-radius" as string]: "1rem",
      }}
    >
      <ThreadPrimitive.Viewport
        data-slot="aui_thread-viewport"
        className={cn(
          // overflow-y-auto (not scroll): no ghost scrollbar when content fits.
          // No turnAnchor="top"; its reserve spacer left empty scroll room after full replies.
          "scrollbar-thin [color-scheme:light] dark:[color-scheme:dark] relative flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto motion-safe:scroll-smooth px-2 @[480px]/chat:px-6 pt-2.5 @[480px]/chat:pt-3 pb-2",
        )}
      >
        <AuiIf condition={isNewChatView}>
          <div className="my-auto flex w-full shrink-0 flex-col items-center justify-center py-2 @[480px]/chat:py-4">
            <Welcome />
          </div>
        </AuiIf>

        {/* flex-1 docks the composer to the bottom when short; grows with content when long */}
        <div
          data-slot="aui_message-group"
          className={cn(
            "mx-auto flex w-full max-w-[calc(var(--thread-max-width)-3rem)] flex-col gap-y-4 empty:hidden",
            !isEmpty && "min-h-0 flex-1",
          )}
        >
          <ThreadPrimitive.Messages>
            {() => <ThreadMessage />}
          </ThreadPrimitive.Messages>
        </div>
      </ThreadPrimitive.Viewport>

      <ThreadPrimitive.ViewportFooter
        className={cn(
          "aui-thread-viewport-footer relative z-20 mx-auto flex w-full max-w-(--thread-max-width) shrink-0 flex-col gap-1 @[480px]/chat:gap-1.5 overflow-visible px-3 @[480px]/chat:px-6 pb-[max(0.625rem,env(safe-area-inset-bottom))] pt-1 bg-transparent",
          isEmpty && "bg-transparent",
        )}
      >
        <ThreadScrollToBottom />
        <ThreadFollowupSuggestions />
        <Composer />
      </ThreadPrimitive.ViewportFooter>
    </ThreadPrimitive.Root>
  );
};

const ThreadMessage: FC = () => {
  const { AssistantMessage: AssistantMessageComponent = AssistantMessage } =
    useContext(ThreadComponentsContext);
  const role = useAuiState((s) => s.message.role);
  const isEditing = useAuiState((s) => s.message.composer.isEditing);

  if (isEditing) return <EditComposer />;
  if (role === "user") return <UserMessage />;
  return <AssistantMessageComponent />;
};

const ThreadScrollToBottom: FC = () => {
  const { t } = useI18n();
  return (
    <ThreadPrimitive.ScrollToBottom asChild>
      <TooltipIconButton
        tooltip={t.chat.scrollToBottom}
        variant="outline"
        size="icon"
        className={cn(
          "aui-thread-scroll-to-bottom absolute -top-11 right-2 @[960px]/chat:-right-10 z-10 transform-gpu transition-[opacity,transform,background-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] opacity-100 data-[state=closed]:opacity-0 data-[state=closed]:pointer-events-none data-[state=closed]:scale-90 data-[state=closed]:translate-y-2 disabled:invisible disabled:opacity-0 disabled:pointer-events-none motion-reduce:transition-none",
          FROSTED_DOCK_SURFACE,
          "dark:bg-[rgb(10_10_10/0.82)] dark:ring-white/[0.11]",
        )}
      >
        <ArrowDownIcon className="size-4" />
      </TooltipIconButton>
    </ThreadPrimitive.ScrollToBottom>
  );
};

const ThreadWelcome: FC = () => {
  const { t } = useI18n();
  return (
    <div className="aui-thread-welcome-root mx-auto mb-2 sm:mb-6 flex w-full max-w-(--thread-max-width) flex-col items-center px-2 sm:px-4 text-center">
      <h1 className="aui-thread-welcome-message-inner motion-safe:fade-in motion-safe:animate-in fill-mode-both text-xl sm:text-2xl font-semibold duration-200">
        {t.chat.welcome}
      </h1>
    </div>
  );
};

function getCommandIcon(cmd: DeskSlashCommand) {
  switch (cmd.id) {
    case "plan":
      return <BookOpenIcon />;
    case "smc":
      return <LayersIcon />;
    case "scan":
      return <ScanLineIcon />;
    case "cal":
      return <CalendarIcon />;
    case "session":
      return <ClockIcon />;
    case "news":
      return <GlobeIcon />;
    case "compare":
      return <LineChartIcon />;
    case "price":
    case "lot":
    case "propr":
    case "account":
      return <DollarSignIcon />;
    default:
      return <HelpCircleIcon />;
  }
}

const COMMAND_NAMES: Record<string, [string, string]> = {
  plan: ["Kế hoạch giao dịch", "Trade plan"],
  smc: ["Cấu trúc giá", "Market structure"],
  scan: ["Quét thị trường", "Market scan"],
  compare: ["So sánh các mã", "Compare symbols"],
  price: ["Giá hiện tại", "Current price"],
  session: ["Phiên giao dịch", "Market sessions"],
  cal: ["Lịch kinh tế", "Economic calendar"],
  news: ["Tin thị trường", "Market news"],
  lot: ["Tính khối lượng", "Position size"],
  propr: ["Tài khoản Propr", "Propr account"],
  account: ["Rủi ro tài khoản", "Account risk"],
  help: ["Cách dùng lệnh", "Command help"],
};

function getSlashCommands(locale: string): PromptCommandItem[] {
  return DESK_SLASH_COMMANDS.map((cmd) => ({
    value: cmd.command.slice(1),
    label: cmd.command,
    description: COMMAND_NAMES[cmd.id]?.[locale === "vi" ? 0 : 1] ?? cmd.label,
    keywords: cmd.aliases,
    icon: getCommandIcon(cmd),
  }));
}

const SUPPORTED_IMAGE_ACCEPT = "image/jpeg,image/png,image/gif,image/webp";

const Composer: FC = () => {
  const { t, locale } = useI18n();
  const aui = useAui();
  const desk = useDeskContext();
  const composerRef = useRef<HTMLDivElement>(null);
  const commands = useMemo(() => getSlashCommands(locale), [locale]);
  const { prefilledPrompt, onDismissPrefill } =
    useContext(ThreadWorkspaceContext);

  const settings = desk?.settings ?? DEFAULT_LAB_SETTINGS;

  const input = useAuiState((s) => s.composer.text);
  const isRunning = useAuiState((s) => s.thread.isRunning);
  const messages = useAuiState((s) => s.thread.messages);

  const promptStatus: PromptState = useMemo(() => {
    const last = messages.at(-1);
    if (isRunning) {
      if (!last || last.role !== "assistant" || last.content.length === 0) {
        return "submitted";
      }
      return "streaming";
    }
    if (
      last?.role === "assistant" &&
      last.status?.type === "incomplete" &&
      last.status.reason === "error"
    ) {
      return "error";
    }
    return "idle";
  }, [isRunning, messages]);

  const agentTasks = useMemo(
    () => deriveAgentTasks(messages, isRunning, locale),
    [messages, isRunning, locale],
  );

  const supportsVision = isModelVisionCapable(settings.provider, settings.modelId);
  const [rejectNotice, setRejectNotice] = useState<string | null>(null);
  const [googleModels, setGoogleModels] = useState<ModelInfo[]>(PROVIDERS.google.models);

  useEffect(() => {
    if (settings.provider !== "google") return;
    let cancelled = false;
    const apiKey = settings.apiKeys.google ?? "";
    void fetchProviderModels("google", apiKey).then((fetched) => {
      if (!cancelled && fetched.length > 0) {
        setGoogleModels(fetched);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [settings.provider, settings.apiKeys.google]);

  useEffect(() => {
    if (!rejectNotice) return;
    const timer = window.setTimeout(() => setRejectNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [rejectNotice]);

  const modelItems = useMemo<PromptModelItem[]>(() => {
    const items: PromptModelItem[] = PROVIDERS.deepseek.models.map((m) => ({
      value: `deepseek::${m.id}`,
      label: m.name,
      icon: <CpuIcon />,
      description: `${t.chat.visionSupported}, ${t.chat.thinking}, 1M`,
    }));

    const seenGoogle = new Set<string>();
    const googleList = googleModels.length > 0 ? googleModels : PROVIDERS.google.models;
    for (const m of googleList) {
      seenGoogle.add(m.id);
      items.push({
        value: `google::${m.id}`,
        label: m.name,
        icon: <CpuIcon />,
        description: `Google AI, ${t.chat.visionSupported}, 1M`,
      });
    }
    if (settings.provider === "google" && settings.modelId && !seenGoogle.has(settings.modelId)) {
      items.push({
        value: `google::${settings.modelId}`,
        label: settings.modelId,
        icon: <CpuIcon />,
        description: `Google AI, ${t.chat.visionSupported}`,
      });
    }

    return items;
  }, [googleModels, settings.provider, settings.modelId, t.chat.thinking, t.chat.visionSupported]);

  const currentModelValue = `${settings.provider}::${settings.modelId}`;

  const handleModelChange = useCallback(
    async (composite: string) => {
      const sep = composite.indexOf("::");
      if (sep === -1) return;
      const nextProvider = composite.slice(0, sep) as ProviderId;
      const nextModelId = composite.slice(sep + 2);
      if (!PROVIDERS[nextProvider]) return;

      desk?.onSettingsChange({
        ...settings,
        provider: nextProvider,
        modelId: nextModelId,
      });
      setRejectNotice(null);
    },
    [desk, settings],
  );

  const dispatchQueued = useCallback(
    (text: string) => {
      aui.composer.setText(text);
      aui.composer.send();
    },
    [aui],
  );

  const { queue, paused, enqueue, remove, resume, pause } =
    useComposerMessageQueue({ isRunning, dispatch: dispatchQueued });

  /** Park the composer content instead of losing Enter while a run is in flight. */
  const parkInput = useCallback(() => {
    const text = input.trim();
    if (!text) return;
    enqueue(text);
    aui.composer.setText("");
  }, [aui, enqueue, input]);

  const handlePromptSubmit = useCallback(
    ({ text, files }: PromptMessage) => {
      setRejectNotice(null);
      const trimmed = text.trim();
      const filesToAttach = supportsVision ? [...files] : [];

      if (filesToAttach.length === 0) {
        if (!trimmed) return;
        aui.composer.setText(trimmed);
        aui.composer.send();
        return;
      }

      void (async () => {
        for (const file of filesToAttach) {
          await aui.composer.addAttachment(file);
        }
        // Prompt resets its controlled value synchronously after onSubmit; restore text before send().
        aui.composer.setText(trimmed);
        aui.composer.send();
      })();
    },
    [aui, supportsVision],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Escape" && isRunning) {
        pause();
        return;
      }
      if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
      if (!isRunning || !input.trim()) return;
      e.preventDefault();
      parkInput();
    },
    [input, isRunning, parkInput, pause],
  );

  const handleInsertPrefill = useCallback(() => {
    if (!prefilledPrompt) return;
    aui.composer.setText(prefilledPrompt);
    onDismissPrefill?.();
    composerRef.current?.querySelector<HTMLTextAreaElement>(".aui-composer-input")?.focus();
  }, [aui, onDismissPrefill, prefilledPrompt]);

  const handleSendPrefill = useCallback(() => {
    if (!prefilledPrompt) return;
    const text = prefilledPrompt.trim();
    onDismissPrefill?.();
    if (!text) return;
    if (isRunning) {
      enqueue(text);
    } else {
      aui.composer.setText(text);
      aui.composer.send();
    }
  }, [aui, enqueue, isRunning, onDismissPrefill, prefilledPrompt]);

  const hasBanner = Boolean(rejectNotice || prefilledPrompt);
  const isSlashOpen = input.startsWith("/") && !/\s/.test(input);
  const showTasks = Boolean(
    agentTasks && agentTasks.items.length > 0 && !hasBanner && !isSlashOpen,
  );

  return (
    <div ref={composerRef} className="aui-composer-root relative flex w-full flex-col">
      <ComposerQueue
        queue={queue}
        paused={paused}
        onRemove={remove}
        onResume={resume}
      />

      <Prompt
        value={input}
        onValueChange={(next) => aui.composer.setText(next)}
        onSubmit={handlePromptSubmit}
        status={promptStatus}
        onStop={() => {
          pause();
          aui.thread.cancelRun();
        }}
        accept={supportsVision ? SUPPORTED_IMAGE_ACCEPT : undefined}
        maxFiles={supportsVision ? 4 : 0}
        onReject={(_, reason) => {
          setRejectNotice(
            !supportsVision
              ? t.chat.visionUnsupported
              : reason === "max-files"
                ? t.chat.fileRejectedMax
                : t.chat.fileRejectedType,
          );
        }}
      >
        <Prompt.Banner open={hasBanner} className="flex-wrap gap-2">
          {rejectNotice ? (
            <>
              <AlertCircleIcon className="text-warning shrink-0" />
              <span className="min-w-0 flex-1 text-xs text-foreground">
                {rejectNotice}
              </span>
              <Prompt.BannerAction
                type="button"
                variant="ghost"
                onClick={() => setRejectNotice(null)}
              >
                {t.chat.dismiss}
              </Prompt.BannerAction>
            </>
          ) : prefilledPrompt ? (
            <>
              <LineChartIcon className="shrink-0" />
              <div className="min-w-0 flex-1 basis-44 text-xs">
                <span className="font-medium text-primary">{t.chat.fromDesk}: </span>
                <span className="line-clamp-2 [overflow-wrap:anywhere] text-muted-foreground" title={prefilledPrompt}>{prefilledPrompt}</span>
              </div>
              <div className="ms-auto flex shrink-0 items-center gap-1">
                <Prompt.BannerAction
                  type="button"
                  variant="ghost"
                  onClick={handleInsertPrefill}
                >
                  {t.chat.insertPrompt}
                </Prompt.BannerAction>
                <Prompt.BannerAction
                  type="button"
                  onClick={handleSendPrefill}
                >
                  {t.chat.sendNow}
                </Prompt.BannerAction>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={t.chat.dismiss}
                  className="size-6 text-muted-foreground"
                  onClick={onDismissPrefill}
                >
                  <XIcon className="size-3" />
                </Button>
              </div>
            </>
          ) : null}
        </Prompt.Banner>

        <Prompt.Tasks
          open={showTasks}
          title={agentTasks?.title ?? ""}
          maxHeight="min(20dvh, 11rem)"
        >
          {(agentTasks?.items ?? []).map((task) => (
            <Prompt.Task key={task.id} status={task.status}>
              {task.label}
            </Prompt.Task>
          ))}
        </Prompt.Tasks>

        <Prompt.Commands
          items={commands}
          maxHeight="min(32dvh, 14rem)"
          label={t.chat.commandsHeading}
        />

        <Prompt.Field>
          <Prompt.Attachments />
          <Prompt.Textarea
            minRows={1}
            maxRows={8}
            autoFocus
            enterKeyHint="send"
            aria-label={t.chat.composerPlaceholder}
            placeholder={
              supportsVision
                ? t.chat.composerPlaceholder
                : t.chat.composerPlaceholderTextOnly
            }
            onKeyDown={handleKeyDown}
            className="aui-composer-input max-h-[25dvh]!"
          />
          <Prompt.Footer className="gap-1! px-1! pb-2! pt-1! @[340px]/chat:px-2! @[480px]/chat:px-3!">
            <Prompt.Tools className="flex-nowrap gap-1! min-w-0">
              <Prompt.Menu label={t.chat.addMenuLabel}>
                {supportsVision ? (
                  <Prompt.AttachItem>{t.chat.attachImage}</Prompt.AttachItem>
                ) : (
                  <Menu.Item disabled>
                    <EyeIcon className="size-4" />
                    {t.chat.visionUnsupported}
                  </Menu.Item>
                )}
                <Menu.Separator />
                <Menu.CheckboxItem
                  checked={settings.thinking}
                  onCheckedChange={(checked) =>
                    desk?.onSettingsChange({ ...settings, thinking: Boolean(checked) })
                  }
                >
                  <BrainIcon className="size-4" />
                  {t.chat.thinking}
                </Menu.CheckboxItem>
                <Menu.Separator />
                {(
                  [
                    { id: "auto", label: locale === "vi" ? "Ngôn ngữ AI: Theo UI" : "AI language: Follow UI" },
                    { id: "vi", label: locale === "vi" ? "Ngôn ngữ AI: Tiếng Việt" : "AI language: Tiếng Việt" },
                    { id: "en", label: locale === "vi" ? "Ngôn ngữ AI: English" : "AI language: English" },
                  ] as const
                ).map((opt) => (
                  <Menu.CheckboxItem
                    key={opt.id}
                    checked={(settings.aiOutputLocale ?? "auto") === opt.id}
                    onCheckedChange={() =>
                      desk?.onSettingsChange({ ...settings, aiOutputLocale: opt.id })
                    }
                  >
                    {opt.label}
                  </Menu.CheckboxItem>
                ))}
              </Prompt.Menu>

              <Prompt.Tool
                label={t.chat.thinking}
                showLabel
                labelClassName="hidden @[520px]/chat:inline"
                className={cn(
                  "shrink-0 @max-[520px]/chat:w-8 @max-[520px]/chat:px-0 @[520px]/chat:px-2",
                  isRunning && input.trim() && "@max-[360px]/chat:hidden",
                )}
                pressed={settings.thinking}
                onPressedChange={(checked) =>
                  desk?.onSettingsChange({ ...settings, thinking: checked })
                }
              >
                <BrainIcon className="size-3.5 @[480px]/chat:size-4" />
              </Prompt.Tool>

              <Prompt.Model
                items={modelItems}
                value={currentModelValue}
                onValueChange={(next) => {
                  void handleModelChange(next);
                }}
                variant="ghost"
                label={t.chat.modelLabel}
                className="min-w-0 gap-1! px-0! @[340px]/chat:px-1! text-xs! @max-[480px]/chat:[&_[data-slot=select-value]_svg]:hidden"
              />

              <span className="hidden @[440px]/chat:inline-flex shrink-0">
                <ThreadContextUsage />
              </span>
            </Prompt.Tools>

            <div className="flex shrink-0 items-center gap-1.5">
              {isRunning && input.trim().length > 0 && (
                <Prompt.Tool
                  label={t.chat.queueSend}
                  onClick={parkInput}
                >
                  <ListPlusIcon />
                </Prompt.Tool>
              )}
              <Prompt.Submit
                sendLabel={t.chat.sendLabel}
                stopLabel={t.chat.stopLabel}
              />
            </div>
          </Prompt.Footer>
        </Prompt.Field>
      </Prompt>
    </div>
  );
};

const ThreadContextUsage: FC = () => {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const desk = useDeskContext();
  const settings = desk?.settings ?? DEFAULT_LAB_SETTINGS;
  const isRunning = useAuiState((s) => s.thread.isRunning);
  const messages = useAuiState((s) => s.thread.messages);

  const { userTokens, assistantTokens } = useMemo(() => {
    let uChars = 0;
    let aChars = 0;
    for (const msg of messages) {
      let chars = 0;
      for (const part of msg.content) {
        if (part.type === "text" && "text" in part) {
          chars += part.text.length;
        } else if (part.type === "reasoning" && "text" in part) {
          chars += part.text.length;
        } else if (part.type === "tool-call") {
          const argsLen = "argsText" in part && typeof part.argsText === "string" ? part.argsText.length : 0;
          let resLen = 0;
          if ("result" in part && part.result != null) {
            try {
              resLen = JSON.stringify(part.result).length;
            } catch {
              resLen = 0;
            }
          }
          chars += argsLen + resLen;
        }
      }
      if (msg.role === "user") uChars += chars;
      else aChars += chars;
    }
    return {
      userTokens: Math.ceil(uChars / 4),
      assistantTokens: Math.ceil(aChars / 4),
    };
  }, [messages]);

  const systemTokens = 2_400;
  const limit = getModelContextWindow(settings.provider, settings.modelId);
  const hasMessages = userTokens + assistantTokens > 0;

  const segments = useMemo(
    () => [
      { label: isVi ? "Hệ thống & Công cụ" : "System & Tools", value: systemTokens },
      { label: isVi ? "Tin nhắn của bạn" : "User prompts", value: userTokens },
      { label: isVi ? "Phản hồi AI" : "Assistant replies", value: assistantTokens },
    ],
    [isVi, userTokens, assistantTokens],
  );

  return (
    <Usage
      limit={limit}
      state={isRunning || hasMessages ? "active" : "idle"}
      label={isVi ? "Ngữ cảnh phiên" : "Session context"}
      segments={segments}
    >
      <Usage.Trigger variant="ring" className="size-7 dark:hover:bg-white/[0.06]" />
      <Usage.Content side="top" align="start">
        <Usage.Summary
          label={isVi ? "Cửa sổ ngữ cảnh (ước tính)" : "Context window (est.)"}
          unit="tokens"
        />
        <Usage.Breakdown freeLabel={isVi ? "Còn trống" : "Available"} />
      </Usage.Content>
    </Usage>
  );
};

function readableError(raw: string, fallback: string) {
  const text = raw.trim();
  if (!text || text.startsWith("<")) return fallback;
  if (!text.startsWith("{") && !text.startsWith("[")) return text;
  try {
    const payload = JSON.parse(text);
    const message = payload?.error?.message ?? payload?.message ?? payload?.error;
    return typeof message === "string" && message.trim() ? message : fallback;
  } catch {
    return fallback;
  }
}

const MessageError: FC = () => {
  const error = useMessageError();
  const { locale } = useI18n();
  if (error == null) return null;
  const fallback = locale === "vi" ? "Không nhận được phản hồi. Hãy thử lại." : "No response received. Please try again.";
  return (
    <div role="alert" className="aui-message-error-root mt-2 flex items-start gap-2 text-sm text-bear">
      <AlertCircleIcon className="mt-0.5 size-4 shrink-0" />
      <span className="aui-message-error-message min-w-0 [overflow-wrap:anywhere]">
        {readableError(typeof error === "string" ? error : JSON.stringify(error), fallback)}
      </span>
    </div>
  );
};

const AssistantWorkingIndicator: FC = () => {
  const { t } = useI18n();
  const isEmpty = useAuiState((s) => s.message.content.length === 0);
  if (isEmpty) {
    return (
      <span
        data-slot="aui_assistant-message-indicator"
        className="inline-flex items-center gap-2 py-2 align-middle text-muted-foreground"
      >
        <ChatLoadingIndicator />
        <span className="text-xs font-medium text-muted-foreground">
          {t.chat.statusConnecting}
        </span>
      </span>
    );
  }
  return null;
};

const AssistantMessage: FC = () => {
  const { ToolFallback: ToolFallbackComponent = ToolFallback } =
    useContext(ThreadComponentsContext);

  const { locale } = useI18n();
  const complete = useAuiState((s) => s.message.status?.type === "complete");
  const content = useAuiState((s) => s.message.content);

  // reserves space for action bar and compensates with `-mb` for consistent msg spacing
  const ACTION_BAR_PT = "pt-1.5";
  const ACTION_BAR_HEIGHT = `-mb-7.5 min-h-7.5 ${ACTION_BAR_PT}`;

  return (
    <MessagePrimitive.Root
      data-slot="aui_assistant-message-root"
      data-role="assistant"
      className="motion-safe:fade-in motion-safe:animate-in relative mx-auto w-full max-w-(--thread-max-width) duration-150"
    >
      <Message from="assistant" className="gap-2">
        <Message.Content className="w-full gap-1">
          <Message.Bubble
            data-slot="aui_assistant-message-content"
            className="text-foreground px-1.5 text-[0.875rem] sm:text-sm leading-relaxed break-words [overflow-wrap:anywhere]"
          >
            <MessagePrimitive.GroupedParts
              groupBy={groupPartByType({
                reasoning: ["group-chainOfThought", "group-reasoning"],
                "tool-call": ["group-chainOfThought", "group-tool"],
              })}
            >
              {({ part, children }) => {
                switch (part.type) {
                  case "group-chainOfThought":
                    return (
                      <div
                        data-slot="aui_chain-of-thought"
                        className="my-2.5 w-full overflow-hidden rounded-2xl border border-border/70 bg-transparent divide-y divide-border/45 shadow-[0_1px_2px_0_rgb(15_23_42/0.04)] dark:border-white/[0.09] dark:divide-white/[0.06] dark:shadow-none [&_[data-slot=reasoning-trigger]]:rounded-none [&_[data-slot=tool-group-trigger]]:rounded-none [&_[data-slot=tool-result]]:rounded-none [&_[data-slot=tool-result]]:border-0 [&_[data-slot=tool-fallback-trigger]]:rounded-none [&_[data-slot=tool-fallback-trigger]]:border-0"
                      >
                        {children}
                      </div>
                    );
                  case "group-tool": {
                    const calls = part.indices
                      .map((i) => content[i])
                      .filter(
                        (item): item is Extract<(typeof content)[number], { type: "tool-call" }> =>
                          item?.type === "tool-call",
                      );
                    const toolNames = calls.map((item) => item.toolName);
                    const errorCount = Math.max(part.counts.incomplete,
                      calls.filter(item => item.isError || getToolError(item.result)).length,
                    );
                    const durationMs =
                      part.timing?.completedAt !== undefined
                        ? Math.max(0, part.timing.completedAt - part.timing.startedAt)
                        : undefined;
                    const groupStatus =
                      part.status.type === "running"
                        ? "running"
                        : part.counts.requiresAction > 0
                          ? "requires-action"
                          : errorCount > 0
                            ? "incomplete"
                            : "complete";
                    return (
                      <ToolGroupRoot variant="ghost" streaming={groupStatus === "running"}>
                        <ToolGroupTrigger
                          count={part.indices.length}
                          active={part.status.type === "running"}
                          toolNames={toolNames}
                          summaries={calls.map(item => toolSummaryLabel(item, locale === "vi"))}
                          status={groupStatus}
                          errorCount={errorCount}
                          durationMs={durationMs}
                        />
                        <ToolGroupContent>{children}</ToolGroupContent>
                      </ToolGroupRoot>
                    );
                  }
                  case "group-reasoning": {
                    const running = part.status.type === "running";
                    const duration =
                      part.timing?.completedAt !== undefined
                        ? Math.max(0, (part.timing.completedAt - part.timing.startedAt) / 1000)
                        : undefined;
                    return (
                      <ReasoningRoot streaming={running} className="mb-0 space-y-0">
                        <ReasoningTrigger active={running} duration={duration} />
                        <ReasoningContent aria-busy={running}>
                          <ReasoningText>{children}</ReasoningText>
                        </ReasoningContent>
                      </ReasoningRoot>
                    );
                  }
                  case "text":
                    return (
                      <AnalysisWidgetsEnabled.Provider value={complete}>
                        <MarkdownText />
                      </AnalysisWidgetsEnabled.Provider>
                    );
                  case "reasoning":
                    return <Reasoning {...part} />;
                  case "tool-call":
                    return part.toolUI ?? <ToolFallbackComponent {...part} />;
                  case "data":
                    return part.dataRendererUI;
                  case "indicator":
                    return <AssistantWorkingIndicator />;
                  default:
                    return null;
                }
              }}
            </MessagePrimitive.GroupedParts>
            <MessageError />
          </Message.Bubble>

          <Message.Footer
            data-slot="aui_assistant-message-footer"
            className={cn("ml-1 flex items-center gap-2", ACTION_BAR_HEIGHT)}
          >
            <BranchPicker />
            <AssistantActionBar />
            <MessageTiming />
          </Message.Footer>
        </Message.Content>
      </Message>
    </MessagePrimitive.Root>
  );
};

const MessageMetadataHeader: FC = () => {
  const { t } = useI18n();
  const createdAt = useAuiState((s) => s.message.createdAt);
  if (!createdAt) return null;

  const formatted = formatDateTimeSeparated(createdAt);

  return (
    <div className="px-2.5 py-1 text-micro font-medium text-muted-foreground border-b border-border/15 mb-1 flex items-center justify-between gap-2">
      <span className="shrink-0 font-sans">{t.chat.sent}</span>
      <span className="font-mono text-foreground/80 truncate">{formatted}</span>
    </div>
  );
};

const AssistantActionBar: FC = () => {
  const { t } = useI18n();
  return (
    <ActionBarPrimitive.Root
      hideWhenRunning
      autohide="not-last"
      className="aui-assistant-action-bar-root text-muted-foreground animate-in fade-in col-start-3 row-start-2 -ml-1 flex gap-1 duration-200"
    >
      <ActionBarPrimitive.Copy asChild>
        <TooltipIconButton tooltip={t.chat.copy}>
          <AuiIf condition={(s) => s.message.isCopied}>
            <CheckIcon className="animate-in zoom-in-50 fade-in duration-200 ease-out" />
          </AuiIf>
          <AuiIf condition={(s) => !s.message.isCopied}>
            <CopyIcon className="animate-in zoom-in-75 fade-in duration-150" />
          </AuiIf>
        </TooltipIconButton>
      </ActionBarPrimitive.Copy>
      <ActionBarPrimitive.Reload asChild>
        <TooltipIconButton tooltip={t.chat.refresh}>
          <RefreshCwIcon />
        </TooltipIconButton>
      </ActionBarPrimitive.Reload>
      <ActionBarMorePrimitive.Root>
        <ActionBarMorePrimitive.Trigger asChild>
          <TooltipIconButton
            tooltip={t.chat.more}
            className="data-[state=open]:bg-accent"
          >
            <MoreHorizontalIcon />
          </TooltipIconButton>
        </ActionBarMorePrimitive.Trigger>
        <ActionBarMorePrimitive.Content
          side="bottom"
          align="start"
          sideOffset={6}
          className={cn(
            "aui-action-bar-more-content data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=closed]:animate-out data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 min-w-40 overflow-hidden rounded-xl p-1.5",
            FROSTED_POPOVER_SURFACE,
          )}
        >
          <MessageMetadataHeader />
          <ActionBarPrimitive.Copy asChild>
            <ActionBarMorePrimitive.Item className="aui-action-bar-more-item hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm outline-none select-none">
              <CopyIcon className="size-4" />
              {t.chat.copyMessage}
            </ActionBarMorePrimitive.Item>
          </ActionBarPrimitive.Copy>
          <ActionBarPrimitive.ExportMarkdown asChild>
            <ActionBarMorePrimitive.Item className="aui-action-bar-more-item hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm outline-none select-none">
              <DownloadIcon className="size-4" />
              {t.chat.exportMarkdown}
            </ActionBarMorePrimitive.Item>
          </ActionBarPrimitive.ExportMarkdown>
        </ActionBarMorePrimitive.Content>
      </ActionBarMorePrimitive.Root>
    </ActionBarPrimitive.Root>
  );
};

const UserMessage: FC = () => {
  return (
    <MessagePrimitive.Root
      data-slot="aui_user-message-root"
      data-role="user"
      className="motion-safe:fade-in motion-safe:animate-in mx-auto grid w-full max-w-(--thread-max-width) auto-rows-auto grid-cols-[minmax(72px,1fr)_auto] content-start gap-y-2 px-2 duration-150 [&:where(>*)]:col-start-2"
    >
      <UserMessageAttachments />

      <div className="aui-user-message-content-wrapper relative col-start-2 min-w-0">
        <Message from="user" className="w-auto justify-end">
          <Message.Content className="max-w-none items-end">
            <Message.Bubble className="aui-user-message-content peer rounded-xl rounded-se-sm border border-border/60 bg-muted/70 px-3 py-2 text-sm leading-relaxed text-foreground [overflow-wrap:anywhere] empty:hidden">
              <MessagePrimitive.Parts />
            </Message.Bubble>
          </Message.Content>
        </Message>
        <div className="aui-user-action-bar-wrapper absolute top-1/2 left-0 -translate-x-full -translate-y-1/2 pr-2 peer-empty:hidden">
          <UserActionBar />
        </div>
      </div>

      <BranchPicker
        data-slot="aui_user-branch-picker"
        className="col-span-full col-start-1 row-start-3 -mr-1 justify-end"
      />
    </MessagePrimitive.Root>
  );
};

const UserActionBar: FC = () => {
  const { t } = useI18n();
  return (
    <ActionBarPrimitive.Root
      hideWhenRunning
      autohide="not-last"
      className="aui-user-action-bar-root flex items-center gap-1"
    >
      <ActionBarPrimitive.Copy asChild>
        <TooltipIconButton tooltip={t.chat.copy} className="aui-user-action-copy">
          <AuiIf condition={(s) => s.message.isCopied}>
            <CheckIcon className="animate-in zoom-in-50 fade-in duration-200 ease-out" />
          </AuiIf>
          <AuiIf condition={(s) => !s.message.isCopied}>
            <CopyIcon className="animate-in zoom-in-75 fade-in duration-150" />
          </AuiIf>
        </TooltipIconButton>
      </ActionBarPrimitive.Copy>
      <ActionBarPrimitive.Edit asChild>
        <TooltipIconButton tooltip={t.chat.edit} className="aui-user-action-edit">
          <PencilIcon />
        </TooltipIconButton>
      </ActionBarPrimitive.Edit>
    </ActionBarPrimitive.Root>
  );
};

const EditComposer: FC = () => {
  const { t } = useI18n();
  return (
    <MessagePrimitive.Root
      data-slot="aui_edit-composer-wrapper"
      className="mx-auto flex w-full max-w-(--thread-max-width) flex-col px-2"
    >
      <ComposerPrimitive.Root
        className={cn(
          "aui-edit-composer-root ml-auto flex w-full max-w-[85%] flex-col rounded-(--composer-radius) border border-border/80 bg-card/88 backdrop-blur-xl backdrop-saturate-150 dark:border-white/[0.10] dark:bg-[rgb(8_8_8/0.80)]",
        )}
      >
        <ComposerPrimitive.Input
          className="aui-edit-composer-input text-foreground min-h-14 w-full resize-none rounded-(--composer-radius) bg-transparent px-3.5 pt-3 pb-1 text-sm sm:px-4 sm:text-[0.9375rem] outline-none focus-visible:ring-2 focus-visible:ring-ring"
          autoFocus
        />
        <div className="aui-edit-composer-footer mx-2.5 mb-2.5 flex items-center gap-1.5 self-end">
          <ComposerPrimitive.Cancel asChild>
            <Button
              variant="ghost"
              size="sm"
              className="px-3.5"
            >
              {t.chat.cancel}
            </Button>
          </ComposerPrimitive.Cancel>
          <ComposerPrimitive.Send asChild>
            <Button size="sm" className="px-3.5">
              {t.chat.update}
            </Button>
          </ComposerPrimitive.Send>
        </div>
      </ComposerPrimitive.Root>
    </MessagePrimitive.Root>
  );
};

const BranchPicker: FC<BranchPickerPrimitive.Root.Props> = ({
  className,
  ...rest
}) => {
  const { t } = useI18n();
  return (
    <BranchPickerPrimitive.Root
      hideWhenSingleBranch
      className={cn(
        "aui-branch-picker-root text-muted-foreground mr-2 -ml-2 inline-flex items-center text-xs",
        className,
      )}
      {...rest}
    >
      <BranchPickerPrimitive.Previous asChild>
        <TooltipIconButton tooltip={t.chat.previous}>
          <ChevronLeftIcon />
        </TooltipIconButton>
      </BranchPickerPrimitive.Previous>
      <span className="aui-branch-picker-state font-medium">
        <BranchPickerPrimitive.Number /> / <BranchPickerPrimitive.Count />
      </span>
      <BranchPickerPrimitive.Next asChild>
        <TooltipIconButton tooltip={t.chat.next}>
          <ChevronRightIcon />
        </TooltipIconButton>
      </BranchPickerPrimitive.Next>
    </BranchPickerPrimitive.Root>
  );
};
