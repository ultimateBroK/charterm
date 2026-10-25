"use client";

import { useEffect, useState, lazy, Suspense } from "react";
import { Link } from "@tanstack/react-router";
import {
  BotIcon,
  Maximize2Icon,
  PlusIcon,
  SparklesIcon,
  XIcon,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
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
    new CustomEvent("chat-lab:open-copilot", {
      detail: { query },
    })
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
    <div className="flex h-12 shrink-0 items-center justify-between border-b border-border/30 px-3.5 bg-card/40 backdrop-blur-md">
      {/* Left: Bot Icon + Title + Model Badge */}
      <div className="flex items-center gap-2 min-w-0">
        <div className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary border border-primary/20 shrink-0 shadow-xs">
          <SparklesIcon className="size-3.5 text-primary animate-pulse" />
        </div>
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-semibold text-xs sm:text-sm tracking-tight text-foreground truncate">
            AI Copilot
          </span>
          <span className="inline-flex items-center rounded-md border border-primary/20 bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
            {modelName}
          </span>
        </div>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-1">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-xs"
              className="size-7 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/60"
              onClick={() => {
                window.dispatchEvent(new CustomEvent("chat-lab:new-thread"));
              }}
            >
              <PlusIcon className="size-3.5 text-primary" />
              <span className="sr-only">Tạo cuộc trò chuyện mới</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-xs">
            Cuộc trò chuyện mới
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Link
              to="/chat"
              onClick={onClose}
              className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
            >
              <Maximize2Icon className="size-3.5" />
              <span className="sr-only">Mở rộng toàn màn hình</span>
            </Link>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-xs">
            Mở rộng toàn trang (/chat)
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-xs"
              className="size-7 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/60"
              onClick={onClose}
            >
              <XIcon className="size-3.5" />
              <span className="sr-only">Đóng</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-xs">
            Đóng (Esc)
          </TooltipContent>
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
    window.addEventListener("chat-lab:settings-changed", updateModelLabel);
    return () => window.removeEventListener("chat-lab:settings-changed", updateModelLabel);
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
    window.addEventListener("chat-lab:open-copilot", handleOpenCopilot);
    return () => window.removeEventListener("chat-lab:open-copilot", handleOpenCopilot);
  }, []);

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <Tooltip>
        <TooltipTrigger asChild>
          <SheetTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className={cn(
                "relative flex items-center justify-center size-8 rounded-lg transition-colors shrink-0 cursor-pointer select-none",
                open
                  ? "bg-primary/15 text-primary ring-1 ring-inset ring-primary/35"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent/60",
                className
              )}
            >
              <BotIcon className={cn("size-4 shrink-0 text-primary", iconClassName)} />
              <span className="absolute top-1 right-1 size-1.5 rounded-full bg-primary ring-2 ring-background animate-pulse" />
            </Button>
          </SheetTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="text-xs">
          AI Copilot Drawer (Ctrl+J)
        </TooltipContent>
      </Tooltip>

      <SheetContent
        side="right"
        showCloseButton={false}
        forceMount={hasOpenedOnce ? true : undefined}
        className="inset-y-0 right-0 m-0 h-full w-full sm:w-[480px] md:w-[540px] lg:w-[600px] sm:max-w-[85vw] p-0 flex flex-col glass-elevated border-l border-y-0 border-r-0 border-border/40 shadow-2xl z-[100] rounded-l-2xl rounded-r-none gap-0"
      >
        <SheetHeader className="sr-only">
          <SheetTitle>AI Copilot Workspace</SheetTitle>
        </SheetHeader>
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
      </SheetContent>
    </Sheet>
  );
}
