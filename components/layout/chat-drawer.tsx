"use client";

import { useEffect, useState, lazy, Suspense } from "react";
import { BotIcon } from "lucide-react";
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

export function ChatDrawer({ className, iconClassName }: ChatDrawerProps = {}) {
  const [open, setOpen] = useState(false);

  // Listen for Ctrl+J / Cmd+J globally to toggle Chat Drawer
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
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
        className="w-full sm:max-w-xl md:max-w-2xl p-0 flex flex-col glass-elevated border-l border-border/40 shadow-[var(--glass-shadow-elevated)] z-[100]"
      >
        <SheetHeader className="sr-only">
          <SheetTitle>AI Copilot Workspace</SheetTitle>
        </SheetHeader>
        <div className="flex-1 h-full w-full overflow-hidden">
          {open && <ChatWorkspaceDynamic embedInDesk />}
        </div>
      </SheetContent>
    </Sheet>
  );
}
