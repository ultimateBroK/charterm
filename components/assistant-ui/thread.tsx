"use client";

import {
  ComposerAddAttachment,
  ComposerAttachments,
  UserMessageAttachments,
} from "@/components/assistant-ui/attachment";
import { ThreadFollowupSuggestions } from "@/components/assistant-ui/follow-up-suggestions";
import { MarkdownText } from "@/components/assistant-ui/markdown-text";
import { MessageTiming } from "@/components/assistant-ui/message-timing";
import {
  Reasoning,
  ReasoningContent,
  ReasoningRoot,
  ReasoningText,
  ReasoningTrigger,
} from "@/components/assistant-ui/reasoning";
import { ToolFallback } from "@/components/assistant-ui/tool-fallback";
import {
  ToolGroupContent,
  ToolGroupRoot,
  ToolGroupTrigger,
} from "@/components/assistant-ui/tool-group";
import { TooltipIconButton } from "@/components/assistant-ui/tooltip-icon-button";
import { DotMatrixLoader } from "@/components/ui/dot-matrix-loader";
import { Button } from "@/components/panelui/button";
import { Message } from "@/components/panelui/message";
import { Usage } from "@/components/panelui/usage";
import { cn } from "@/lib/utils";
import {
  ActionBarMorePrimitive,
  ActionBarPrimitive,
  AuiIf,
  type AssistantState,
  BranchPickerPrimitive,
  ComposerPrimitive,
  ErrorPrimitive,
  groupPartByType,
  MessagePrimitive,
  ThreadPrimitive,
  type ToolCallMessagePartComponent,
  useAuiState,
  useAui,
} from "@assistant-ui/react";
import { SlashCommandMenu } from "@/components/chat/slash-command-menu";
import { ComposerQueue } from "@/components/assistant-ui/composer-queue";
import { useComposerMessageQueue } from "@/hooks/use-composer-message-queue";
import type { DeskSlashCommand } from "@/lib/desk/slash-commands";
import { useI18n } from "@/lib/i18n";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  DownloadIcon,
  ListPlusIcon,
  MicIcon,
  MoreHorizontalIcon,
  PencilIcon,
  RefreshCwIcon,
  SquareIcon,
} from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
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
};

const EMPTY_COMPONENTS: ThreadComponents = {};

const ThreadComponentsContext =
  createContext<ThreadComponents>(EMPTY_COMPONENTS);

// Startup exposes a loading placeholder thread; treat it as a new chat so
// the composer mounts centered. Loads after startup keep the docked layout.
const isNewChatView = (s: AssistantState) =>
  s.thread.messages.length === 0 &&
  (!s.thread.isLoading || s.threads.isLoading);

export const Thread: FC<ThreadProps> = ({ components = EMPTY_COMPONENTS }) => {
  const isEmpty = useAuiState(isNewChatView);

  return (
    <ThreadComponentsContext.Provider value={components}>
      <ThreadRoot isEmpty={isEmpty} />
    </ThreadComponentsContext.Provider>
  );
};

const ThreadRoot: FC<{ isEmpty: boolean }> = ({ isEmpty }) => {
  const { Welcome = ThreadWelcome } = useContext(ThreadComponentsContext);
  const { locale } = useI18n();
  const isVi = locale === "vi";

  return (
    <ThreadPrimitive.Root
      className="aui-root aui-thread-root @container flex h-full min-h-0 flex-1 flex-col bg-transparent"
      style={{
        ["--thread-max-width" as string]: "52rem",
        ["--composer-bg" as string]:
          "color-mix(in oklab, var(--color-muted) 30%, var(--color-background))",
        ["--composer-radius" as string]: "1rem",
        ["--composer-padding" as string]: "8px",
      }}
    >
      <ThreadPrimitive.Viewport
        data-slot="aui_thread-viewport"
        className={cn(
          // overflow-y-auto (not scroll): no ghost scrollbar when content fits.
          // No turnAnchor="top" — its reserve spacer left empty scroll room after full replies.
          "relative flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto scroll-smooth px-3 sm:px-4 pt-3 pb-2",
          isEmpty && "justify-center",
        )}
      >
        <AuiIf condition={isNewChatView}>
          <div className="my-auto flex w-full flex-col items-center justify-center py-4">
            <Welcome />
          </div>
        </AuiIf>

        {/* flex-1 docks the composer to the bottom when short; grows with content when long */}
        <div
          data-slot="aui_message-group"
          className={cn(
            "mx-auto flex w-full max-w-(--thread-max-width) flex-col gap-y-4 empty:hidden",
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
          "aui-thread-viewport-footer relative z-20 mx-auto flex w-full max-w-(--thread-max-width) shrink-0 flex-col gap-1 sm:gap-1.5 overflow-visible px-2 sm:px-3 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-0.5 bg-transparent border-t border-border/10 rounded-b-xl",
          isEmpty && "border-t-0 bg-transparent backdrop-blur-none",
        )}
      >
        <ThreadScrollToBottom />
        <ThreadFollowupSuggestions />
        <Composer />
        <p className="text-muted-foreground select-none text-center text-[11px] leading-none pt-0.5">
          {isVi
            ? "Trợ lý AI có thể mắc lỗi. Hãy kiểm chứng thông tin quan trọng."
            : "AI Assistant can make mistakes. Verify important information."}
        </p>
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
  const { locale } = useI18n();
  const isVi = locale === "vi";
  return (
    <ThreadPrimitive.ScrollToBottom asChild>
      <TooltipIconButton
        tooltip={isVi ? "Cuộn xuống cuối" : "Scroll to bottom"}
        variant="outline"
        size="icon"
        className="aui-thread-scroll-to-bottom bg-popover border border-border shadow-md absolute -top-12 z-10 self-center transition-all duration-200 ease-in-out opacity-100 data-[state=closed]:opacity-0 data-[state=closed]:pointer-events-none data-[state=closed]:scale-90 data-[state=closed]:translate-y-2 disabled:invisible disabled:opacity-0 disabled:pointer-events-none dark:hover:not-disabled:bg-accent/40"
      >
        <ArrowDownIcon className="size-4" />
      </TooltipIconButton>
    </ThreadPrimitive.ScrollToBottom>
  );
};

const ThreadWelcome: FC = () => {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  return (
    <div className="aui-thread-welcome-root mx-auto mb-2 sm:mb-6 flex w-full max-w-(--thread-max-width) flex-col items-center px-2 sm:px-4 text-center">
      <h1 className="aui-thread-welcome-message-inner fade-in slide-in-from-bottom-1 animate-in fill-mode-both text-xl sm:text-2xl font-semibold duration-200">
        {isVi ? "Tôi có thể giúp gì cho bạn hôm nay?" : "How can I help you today?"}
      </h1>
    </div>
  );
};

const Composer: FC = () => {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const aui = useAui();
  const input = useAuiState((s) => s.composer.text);
  const isRunning = useAuiState((s) => s.thread.isRunning);
  const canParkMessage = useAuiState((s) => s.composer.attachments.length === 0);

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

  const handleSelectSlashCommand = (cmd: DeskSlashCommand) => {
    const textToInsert = cmd.example ? `${cmd.example} ` : `${cmd.command} `;
    aui.composer.setText(textToInsert);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Escape" && isRunning) {
      // Let the runtime cancel, but stop the queue from firing right after.
      pause();
      return;
    }
    if (e.key !== "Enter" || e.shiftKey) return;
    // The runtime rejects sends without a queue capability; park it instead.
    if (!isRunning || !canParkMessage) return;
    if (!input.trim()) return;
    e.preventDefault();
    parkInput();
  };

  return (
    <ComposerPrimitive.Root className="aui-composer-root relative flex w-full flex-col">
      <SlashCommandMenu
        input={input}
        onSelect={handleSelectSlashCommand}
      />
      <ComposerQueue
        queue={queue}
        paused={paused}
        onRemove={remove}
        onResume={resume}
      />
      <ComposerPrimitive.AttachmentDropzone asChild>
        <div
          data-slot="aui_composer-shell"
          className="bg-popover border border-border shadow-sm data-[dragging=true]:border-ring focus-within:border-primary/50 flex w-full flex-col gap-1.5 rounded-(--composer-radius) p-(--composer-padding) transition-[border-color,box-shadow] focus-within:ring-1 focus-within:ring-primary/35 data-[dragging=true]:border-dashed"
        >
          <ComposerAttachments />
          <ComposerPrimitive.Input
            placeholder={isVi ? "Gửi tin nhắn... (gõ / để mở lệnh)" : "Send a message... (type / for commands)"}
            className="aui-composer-input caret-primary placeholder:text-muted-foreground max-h-36 min-h-10 w-full resize-none bg-transparent px-2.5 py-1 text-sm outline-none leading-relaxed"
            rows={1}
            autoFocus
            enterKeyHint="send"
            aria-label={isVi ? "Nhập tin nhắn" : "Message input"}
            onKeyDown={handleKeyDown}
          />
          <ComposerAction
            onPark={canParkMessage ? parkInput : undefined}
            onCancel={pause}
          />
        </div>
      </ComposerPrimitive.AttachmentDropzone>
    </ComposerPrimitive.Root>
  );
};

const ThreadContextUsage: FC = () => {
  const { locale } = useI18n();
  const isVi = locale === "vi";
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
          const resLen = "result" in part && part.result != null ? JSON.stringify(part.result).length : 0;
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
  const limit = 128_000;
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
      <Usage.Trigger variant="ring" className="size-7" />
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

const ComposerAction: FC<{ onPark?: () => void; onCancel?: () => void }> = ({
  onPark,
  onCancel,
}) => {
  const { t } = useI18n();

  return (
    <div className="aui-composer-action-wrapper relative flex items-center justify-between px-1 pb-0.5">
      <div className="flex items-center gap-1">
        <ComposerAddAttachment />
        <ThreadContextUsage />
      </div>
      <div className="flex items-center gap-2">
        <AuiIf condition={(s) => s.thread.capabilities.dictation}>
          <AuiIf condition={(s) => s.composer.dictation == null}>
            <ComposerPrimitive.Dictate asChild>
              <TooltipIconButton
                tooltip="Voice input"
                side="bottom"
                type="button"
                variant="ghost"
                size="icon-sm"
                className="aui-composer-dictate"
                aria-label="Start voice input"
              >
                <MicIcon className="aui-composer-dictate-icon size-4.5" />
              </TooltipIconButton>
            </ComposerPrimitive.Dictate>
          </AuiIf>
          <AuiIf condition={(s) => s.composer.dictation != null}>
            <ComposerPrimitive.StopDictation asChild>
              <TooltipIconButton
                tooltip="Stop dictation"
                side="bottom"
                type="button"
                variant="ghost"
                size="icon-sm"
                className="aui-composer-stop-dictation text-destructive"
                aria-label="Stop voice input"
              >
                <SquareIcon className="aui-composer-stop-dictation-icon size-4 animate-pulse fill-current" />
              </TooltipIconButton>
            </ComposerPrimitive.StopDictation>
          </AuiIf>
        </AuiIf>
        <AuiIf condition={(s) => !s.thread.isRunning}>
          <ComposerPrimitive.Send asChild>
            <TooltipIconButton
              tooltip="Send message"
              side="bottom"
              type="button"
              variant="default"
              size="icon"
              className="aui-composer-send"
              aria-label="Send message"
            >
              <ArrowUpIcon className="aui-composer-send-icon size-5" />
            </TooltipIconButton>
          </ComposerPrimitive.Send>
        </AuiIf>
        <AuiIf condition={(s) => s.thread.isRunning}>
          {onPark && (
            <TooltipIconButton
              tooltip={t.chat.queueSend}
              side="bottom"
              type="button"
              variant="outline"
              size="icon"
              onClick={onPark}
              className="aui-composer-park"
              aria-label={t.chat.queueSend}
            >
              <ListPlusIcon className="size-4.5" />
            </TooltipIconButton>
          )}
          <ComposerPrimitive.Cancel asChild>
            <Button
              variant="default"
              size="icon"
              onClick={() => onCancel?.()}
              className="aui-composer-cancel"
              aria-label="Stop generating"
            >
              <SquareIcon className="aui-composer-cancel-icon size-4 fill-current" />
            </Button>
          </ComposerPrimitive.Cancel>
        </AuiIf>
      </div>
    </div>
  );
};

const MessageError: FC = () => {
  return (
    <MessagePrimitive.Error>
      <ErrorPrimitive.Root className="aui-message-error-root border-destructive bg-destructive/10 text-destructive dark:bg-destructive/5 mt-2 rounded-md border p-3 text-sm dark:text-bear">
        <ErrorPrimitive.Message className="aui-message-error-message line-clamp-2" />
      </ErrorPrimitive.Root>
    </MessagePrimitive.Error>
  );
};

const AssistantWorkingIndicator: FC = () => {
  const isEmpty = useAuiState((s) => s.message.content.length === 0);
  if (isEmpty) {
    return (
      <span
        data-slot="aui_assistant-message-indicator"
        className="text-muted-foreground inline-flex items-center gap-2.5 py-1.5 px-3 rounded-full border border-border bg-card align-middle"
      >
        <DotMatrixLoader
          pattern="loading"
          size={18}
          className="text-primary shrink-0"
          label="Connecting"
        />
        <span className="text-xs font-medium text-foreground/80">Connecting...</span>
      </span>
    );
  }
  return (
    <span
      data-slot="aui_assistant-message-indicator"
      className="inline-flex items-center gap-1.5 ml-1.5 align-middle"
      aria-label="Assistant is working"
    >
      <DotMatrixLoader pattern="stream" size={16} className="text-primary" />
    </span>
  );
};

const AssistantMessage: FC = () => {
  const { ToolFallback: ToolFallbackComponent = ToolFallback } =
    useContext(ThreadComponentsContext);

  // reserves space for action bar and compensates with `-mb` for consistent msg spacing
  const ACTION_BAR_PT = "pt-1.5";
  const ACTION_BAR_HEIGHT = `-mb-7.5 min-h-7.5 ${ACTION_BAR_PT}`;

  return (
    <MessagePrimitive.Root
      data-slot="aui_assistant-message-root"
      data-role="assistant"
      className="fade-in slide-in-from-bottom-1 animate-in relative mx-auto w-full max-w-(--thread-max-width) duration-150"
    >
      <Message from="assistant" className="gap-2">
        <Message.Content className="w-full gap-1">
          <Message.Bubble
            data-slot="aui_assistant-message-content"
            className="text-foreground px-1.5 text-sm leading-relaxed break-words [overflow-wrap:anywhere]"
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
                    return <div data-slot="aui_chain-of-thought">{children}</div>;
                  case "group-tool":
                    return (
                      <ToolGroupRoot variant="ghost">
                        <ToolGroupTrigger
                          count={part.indices.length}
                          active={part.status.type === "running"}
                        />
                        <ToolGroupContent>{children}</ToolGroupContent>
                      </ToolGroupRoot>
                    );
                  case "group-reasoning": {
                    const running = part.status.type === "running";
                    return (
                      <ReasoningRoot streaming={running}>
                        <ReasoningTrigger active={running} />
                        <ReasoningContent aria-busy={running}>
                          <ReasoningText>{children}</ReasoningText>
                        </ReasoningContent>
                      </ReasoningRoot>
                    );
                  }
                  case "text":
                    return <MarkdownText />;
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
  const createdAt = useAuiState((s) => s.message.createdAt);
  if (!createdAt) return null;

  const formatted =
    createdAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) +
    " · " +
    createdAt.toLocaleDateString([], { day: "2-digit", month: "2-digit" });

  return (
    <div className="px-2.5 py-1 text-[10px] font-medium text-muted-foreground/70 border-b border-border/15 mb-1 flex items-center justify-between gap-2">
      <span className="shrink-0 font-sans">Sent</span>
      <span className="font-mono text-foreground/80 truncate">{formatted}</span>
    </div>
  );
};

const AssistantActionBar: FC = () => {
  return (
    <ActionBarPrimitive.Root
      hideWhenRunning
      autohide="not-last"
      className="aui-assistant-action-bar-root text-muted-foreground animate-in fade-in col-start-3 row-start-2 -ml-1 flex gap-1 duration-200"
    >
      <ActionBarPrimitive.Copy asChild>
        <TooltipIconButton tooltip="Copy">
          <AuiIf condition={(s) => s.message.isCopied}>
            <CheckIcon className="animate-in zoom-in-50 fade-in duration-200 ease-out" />
          </AuiIf>
          <AuiIf condition={(s) => !s.message.isCopied}>
            <CopyIcon className="animate-in zoom-in-75 fade-in duration-150" />
          </AuiIf>
        </TooltipIconButton>
      </ActionBarPrimitive.Copy>
      <ActionBarPrimitive.Reload asChild>
        <TooltipIconButton tooltip="Refresh">
          <RefreshCwIcon />
        </TooltipIconButton>
      </ActionBarPrimitive.Reload>
      <ActionBarMorePrimitive.Root>
        <ActionBarMorePrimitive.Trigger asChild>
          <TooltipIconButton
            tooltip="More"
            className="data-[state=open]:bg-accent"
          >
            <MoreHorizontalIcon />
          </TooltipIconButton>
        </ActionBarMorePrimitive.Trigger>
        <ActionBarMorePrimitive.Content
          side="bottom"
          align="start"
          sideOffset={6}
          className="aui-action-bar-more-content bg-popover border border-border shadow-md text-popover-foreground data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=closed]:animate-out data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 min-w-40 overflow-hidden rounded-xl p-1.5"
        >
          <MessageMetadataHeader />
          <ActionBarPrimitive.Copy asChild>
            <ActionBarMorePrimitive.Item className="aui-action-bar-more-item hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm outline-none select-none">
              <CopyIcon className="size-4" />
              Copy message
            </ActionBarMorePrimitive.Item>
          </ActionBarPrimitive.Copy>
          <ActionBarPrimitive.ExportMarkdown asChild>
            <ActionBarMorePrimitive.Item className="aui-action-bar-more-item hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm outline-none select-none">
              <DownloadIcon className="size-4" />
              Export as Markdown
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
      className="fade-in slide-in-from-bottom-1 animate-in mx-auto grid w-full max-w-(--thread-max-width) auto-rows-auto grid-cols-[minmax(72px,1fr)_auto] content-start gap-y-2 px-2 duration-150 [&:where(>*)]:col-start-2"
    >
      <UserMessageAttachments />

      <div className="aui-user-message-content-wrapper relative col-start-2 min-w-0">
        <Message from="user" className="w-auto justify-end">
          <Message.Content className="max-w-none items-end">
            <Message.Bubble className="aui-user-message-content peer bg-muted text-foreground rounded-2xl rounded-se-sm px-3.5 py-2 text-sm leading-relaxed break-words [overflow-wrap:anywhere] empty:hidden border border-border">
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
  return (
    <ActionBarPrimitive.Root
      hideWhenRunning
      autohide="not-last"
      className="aui-user-action-bar-root flex items-center gap-1"
    >
      <ActionBarPrimitive.Copy asChild>
        <TooltipIconButton tooltip="Copy" className="aui-user-action-copy">
          <AuiIf condition={(s) => s.message.isCopied}>
            <CheckIcon className="animate-in zoom-in-50 fade-in duration-200 ease-out" />
          </AuiIf>
          <AuiIf condition={(s) => !s.message.isCopied}>
            <CopyIcon className="animate-in zoom-in-75 fade-in duration-150" />
          </AuiIf>
        </TooltipIconButton>
      </ActionBarPrimitive.Copy>
      <ActionBarPrimitive.Edit asChild>
        <TooltipIconButton tooltip="Edit" className="aui-user-action-edit">
          <PencilIcon />
        </TooltipIconButton>
      </ActionBarPrimitive.Edit>
    </ActionBarPrimitive.Root>
  );
};

const EditComposer: FC = () => {
  return (
    <MessagePrimitive.Root
      data-slot="aui_edit-composer-wrapper"
      className="mx-auto flex w-full max-w-(--thread-max-width) flex-col px-2"
    >
      <ComposerPrimitive.Root className="aui-edit-composer-root bg-popover border border-border shadow-md ml-auto flex w-full max-w-[85%] flex-col rounded-(--composer-radius)">
        <ComposerPrimitive.Input
          className="aui-edit-composer-input text-foreground min-h-14 w-full resize-none bg-transparent px-4 pt-3 pb-1 text-base outline-none"
          autoFocus
        />
        <div className="aui-edit-composer-footer mx-2.5 mb-2.5 flex items-center gap-1.5 self-end">
          <ComposerPrimitive.Cancel asChild>
            <Button
              variant="ghost"
              size="sm"
              className="px-3.5"
            >
              Cancel
            </Button>
          </ComposerPrimitive.Cancel>
          <ComposerPrimitive.Send asChild>
            <Button size="sm" className="px-3.5">
              Update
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
        <TooltipIconButton tooltip="Previous">
          <ChevronLeftIcon />
        </TooltipIconButton>
      </BranchPickerPrimitive.Previous>
      <span className="aui-branch-picker-state font-medium">
        <BranchPickerPrimitive.Number /> / <BranchPickerPrimitive.Count />
      </span>
      <BranchPickerPrimitive.Next asChild>
        <TooltipIconButton tooltip="Next">
          <ChevronRightIcon />
        </TooltipIconButton>
      </BranchPickerPrimitive.Next>
    </BranchPickerPrimitive.Root>
  );
};
