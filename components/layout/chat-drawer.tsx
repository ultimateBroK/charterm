"use client";

import { useEffect, useState, lazy, Suspense } from "react";
import { Link } from "@tanstack/react-router";
import {
  BotIcon,
  Maximize2Icon,
  XIcon,
} from "lucide-react";
import { Sheet } from "@/components/panelui/sheet";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/panelui/button";
import { Tooltip } from "@/components/panelui/tooltip";
import { cn } from "@/lib/utils";

const LazyChatWorkspace = lazy(() =>
  import("@/components/layout/chat-workspace").then((m) => ({
    default: m.ChatWorkspace,
  })),
);

function ChatWorkspaceDynamic(props: React.ComponentProps<typeof LazyChatWorkspace>) {
  const { locale } = useI18n();
  return (
    <Suspense
      fallback={
        <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
          {locale === "vi" ? "Đang mở AI Copilot…" : "Opening AI Copilot…"}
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

function CopilotDrawerHeader({ onClose }: { onClose: () => void }) {
  const { locale } = useI18n();
  const expand = locale === "vi" ? "Mở trang AI Chat" : "Open AI Chat page";
  const close = locale === "vi" ? "Đóng" : "Close";
  return (
    <div className="flex h-11 shrink-0 items-center justify-between border-b border-border px-3">
      <span className="text-sm font-semibold text-foreground">AI Copilot</span>
      <div className="flex items-center gap-1">
        <Tooltip>
          <Tooltip.Trigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-muted-foreground"
                aria-label={expand}
                render={<Link to="/chat" onClick={onClose} />}
              />
            }
          >
            <Maximize2Icon className="size-3.5" />
          </Tooltip.Trigger>
          <Tooltip.Content side="bottom">{expand}</Tooltip.Content>
        </Tooltip>

        <Tooltip>
          <Tooltip.Trigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-muted-foreground"
                aria-label={close}
                onClick={onClose}
              />
            }
          >
            <XIcon className="size-3.5" />
          </Tooltip.Trigger>
          <Tooltip.Content side="bottom">{close} (Esc)</Tooltip.Content>
        </Tooltip>
      </div>
    </div>
  );
}

export function ChatDrawer({ className, iconClassName }: ChatDrawerProps = {}) {
  const [open, setOpen] = useState(false);
  const [hasOpenedOnce, setHasOpenedOnce] = useState(false);
  const [copilotQuery, setCopilotQuery] = useState<string | undefined>(undefined);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) setHasOpenedOnce(true);
  };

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
                      ? "bg-foreground/[0.12] text-foreground ring-1 ring-inset ring-border-strong hover:not-disabled:bg-foreground/[0.16]"
                      : "text-muted-foreground hover:text-foreground",
                    className,
                  )}
                />
              }
            />
          }
        >
          <BotIcon className={cn("size-4 shrink-0", iconClassName)} />
        </Tooltip.Trigger>
        <Tooltip.Content side="bottom">AI Copilot Drawer (Ctrl+J)</Tooltip.Content>
      </Tooltip>

      <Sheet.Content
        detached={false}
        showClose={false}
        blur={false}
        className="w-full sm:w-[480px] md:w-[540px] lg:w-[600px] sm:max-w-[85vw] p-0 flex flex-col rounded-l-[22px] rounded-r-none gap-0 overflow-hidden"
      >
        <Sheet.Title className="sr-only">AI Copilot Workspace</Sheet.Title>
        <CopilotDrawerHeader
          onClose={() => setOpen(false)}
        />
        <div data-drawer-content="" className="flex-1 h-full w-full overflow-hidden flex flex-col">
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
