"use client";

import { useEffect, useState, lazy, Suspense } from "react";
import { Link } from "@tanstack/react-router";
import {
  BotIcon,
  Maximize2Icon,
  PlusIcon,
  XIcon,
} from "lucide-react";
import { Sheet } from "@/components/panelui/sheet";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Tooltip } from "@/components/panelui/tooltip";
import { loadLabSettings } from "@/lib/lab-settings";
import { cn } from "@/lib/utils";

const LazyChatWorkspace = lazy(() =>
  import("@/components/layout/chat-workspace").then((m) => ({
    default: m.ChatWorkspace,
  })),
);

function ChatWorkspaceDynamic(props: React.ComponentProps<typeof LazyChatWorkspace>) {
  return (
    <Suspense
      fallback={
        <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
          Đang nạp AI Copilot...
        </div>
      }
    >
      <LazyChatWorkspace {...props} />
    </Suspense>
  );
}

export type ChatDrawerProps = {
  className?: string;
  iconClassName?: string;
};

/**
 * Global trigger to open AI Copilot drawer from anywhere in the terminal.
 * Optionally accepts a query string to prefill.
 */
export function openCopilotDrawer(query?: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("charterm:open-copilot", {
      detail: { query },
    }),
  );
}

function CopilotDrawerHeader({
  onClose,
  modelName = "DeepSeek Flash",
}: {
  onClose: () => void;
  modelName?: string;
}) {
  return (
    <div className="flex h-12 shrink-0 items-center justify-between border-b border-border px-3.5 bg-card">
      {/* Left: Bot Icon + Title + Model Badge */}
      <div className="flex items-center gap-2 min-w-0">
        <div className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary border border-primary/20 shrink-0 shadow-xs">
          <BotIcon className="size-3.5 text-primary" />
        </div>
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-semibold text-xs sm:text-sm tracking-tight text-foreground truncate">
            AI Copilot
          </span>
          <Badge variant="info" size="sm">
            {modelName}
          </Badge>
        </div>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-1">
        <Tooltip>
          <Tooltip.Trigger
            render={
              <Button
                variant="ghost"
                size="icon-xs"
                className="text-muted-foreground"
                aria-label="Tạo cuộc trò chuyện mới"
                onClick={() => {
                  window.dispatchEvent(new CustomEvent("charterm:new-thread"));
                }}
              />
            }
          >
            <PlusIcon className="size-3.5 text-primary" />
          </Tooltip.Trigger>
          <Tooltip.Content side="bottom">Cuộc trò chuyện mới</Tooltip.Content>
        </Tooltip>

        <Tooltip>
          <Tooltip.Trigger
            render={
              <Button
                variant="ghost"
                size="icon-xs"
                className="text-muted-foreground"
                aria-label="Mở rộng toàn màn hình"
                render={<Link to="/chat" onClick={onClose} />}
              />
            }
          >
            <Maximize2Icon className="size-3.5" />
          </Tooltip.Trigger>
          <Tooltip.Content side="bottom">Mở rộng toàn trang (/chat)</Tooltip.Content>
        </Tooltip>

        <Tooltip>
          <Tooltip.Trigger
            render={
              <Button
                variant="ghost"
                size="icon-xs"
                className="text-muted-foreground"
                aria-label="Đóng"
                onClick={onClose}
              />
            }
          >
            <XIcon className="size-3.5" />
          </Tooltip.Trigger>
          <Tooltip.Content side="bottom">Đóng (Esc)</Tooltip.Content>
        </Tooltip>
      </div>
    </div>
  );
}

export function ChatDrawer({ className, iconClassName }: ChatDrawerProps = {}) {
  const [open, setOpen] = useState(false);
  const [hasOpenedOnce, setHasOpenedOnce] = useState(false);
  const [copilotQuery, setCopilotQuery] = useState<string | undefined>(undefined);
  const [modelLabel, setModelLabel] = useState<string>("DeepSeek Flash");

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) setHasOpenedOnce(true);
  };

  // Sync model badge from settings
  useEffect(() => {
    const updateModelLabel = () => {
      try {
        const settings = loadLabSettings();
        if (settings.modelId === "deepseek-flash") {
          setModelLabel("DeepSeek Flash");
        } else if (settings.modelId === "deepseek-chat") {
          setModelLabel("DeepSeek V3");
        } else if (settings.modelId === "deepseek-reasoner") {
          setModelLabel("DeepSeek R1");
        } else {
          setModelLabel(settings.modelId || "AI Model");
        }
      } catch {
        setModelLabel("DeepSeek Flash");
      }
    };
    updateModelLabel();
    window.addEventListener("charterm:settings-changed", updateModelLabel);
    return () => window.removeEventListener("charterm:settings-changed", updateModelLabel);
  }, []);

  // Listen for Ctrl+J / Cmd+J globally to toggle Chat Drawer
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setOpen((prev) => {
          const next = !prev;
          if (next) setHasOpenedOnce(true);
          return next;
        });
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Listen for global custom trigger event
  useEffect(() => {
    const handleOpenCopilot = (e: Event) => {
      const customEvent = e as CustomEvent<{ query?: string }>;
      if (customEvent.detail?.query) {
        setCopilotQuery(customEvent.detail.query);
      }
      setOpen(true);
      setHasOpenedOnce(true);
    };
    window.addEventListener("charterm:open-copilot", handleOpenCopilot);
    return () => window.removeEventListener("charterm:open-copilot", handleOpenCopilot);
  }, []);

  return (
    <Sheet side="right" open={open} onOpenChange={handleOpenChange}>
      <Tooltip>
        <Tooltip.Trigger
          render={
            <Sheet.Trigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="AI Copilot Drawer (Ctrl+J)"
                  className={cn(
                    "relative",
                    open
                      ? "bg-primary/15 text-primary ring-1 ring-inset ring-primary/35 hover:not-disabled:bg-primary/20 hover:not-disabled:text-primary"
                      : "text-muted-foreground",
                    className,
                  )}
                />
              }
            />
          }
        >
          <BotIcon className={cn("size-4 shrink-0 text-primary", iconClassName)} />
          <span className="absolute top-1 right-1 size-1.5 rounded-full bg-primary ring-2 ring-background" />
        </Tooltip.Trigger>
        <Tooltip.Content side="bottom">AI Copilot Drawer (Ctrl+J)</Tooltip.Content>
      </Tooltip>

      <Sheet.Content
        detached={false}
        showClose={false}
        blur={false}
        className="w-full sm:w-[480px] md:w-[540px] lg:w-[600px] sm:max-w-[85vw] p-0 flex flex-col border-l border-border-strong rounded-l-[22px] rounded-r-none gap-0 overflow-hidden"
      >
        <Sheet.Title className="sr-only">AI Copilot Workspace</Sheet.Title>
        <CopilotDrawerHeader
          onClose={() => setOpen(false)}
          modelName={modelLabel}
        />
        <div className="flex-1 h-full w-full overflow-hidden flex flex-col">
          {hasOpenedOnce && (
            <div className={cn("flex-1 h-full w-full overflow-hidden flex flex-col", !open && "hidden")}>
              <ChatWorkspaceDynamic embedInDesk prefilledPrompt={copilotQuery} />
            </div>
          )}
        </div>
      </Sheet.Content>
    </Sheet>
  );
}
