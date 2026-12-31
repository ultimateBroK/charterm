"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";
import {
  AlertCircleIcon,
  ChevronDownIcon,
  WrenchIcon,
  XCircleIcon,
} from "lucide-react";
import type { VariantProps } from "tailwind-variants";
import { useScrollLock } from "@assistant-ui/react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/panelui/collapsible";
import { ChatLoadingIndicator } from "@/components/assistant-ui/activity-indicator";
import { useI18n } from "@/lib/i18n";
import { FROSTED_CARD_SURFACE } from "@/components/panelui/frosted-surface";
import { cn, tv } from "@/lib/utils";

const ANIMATION_DURATION = 200;

type ToolGroupVariant = NonNullable<VariantProps<typeof toolGroupVariants>["variant"]>;
const ToolGroupVariantContext = createContext<ToolGroupVariant>("outline");

const toolGroupVariants = tv({
  base: "aui-tool-group-root group/tool-group w-full",
  variants: {
    variant: {
      outline: "rounded-lg border py-3",
      ghost: "",
      muted: "border-muted-foreground/30 bg-muted/30 rounded-lg border py-3",
    },
  },
  defaultVariants: { variant: "outline" },
});

export type ToolGroupRootProps = Omit<
  React.ComponentProps<typeof Collapsible>,
  "open" | "onOpenChange"
> &
  VariantProps<typeof toolGroupVariants> & {
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    defaultOpen?: boolean;
    streaming?: boolean;
  };

function ToolGroupRoot({
  className,
  variant,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  defaultOpen = false,
  streaming,
  children,
  ...props
}: ToolGroupRootProps) {
  const collapsibleRef = useRef<HTMLDivElement>(null);
  const initialOpenRef = useRef(defaultOpen);
  const [userOpen, setUserOpen] = useState<boolean | null>(null);
  const lockScroll = useScrollLock(collapsibleRef, ANIMATION_DURATION);

  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled
    ? controlledOpen
    : (userOpen ?? streaming ?? initialOpenRef.current);

  const handleOpenChange = useCallback(
    (open: boolean) => {
      lockScroll();
      if (!isControlled) {
        setUserOpen(open);
      }
      controlledOnOpenChange?.(open);
    },
    [lockScroll, isControlled, controlledOnOpenChange],
  );

  const resolvedVariant: ToolGroupVariant = variant ?? "outline";

  return (
    <ToolGroupVariantContext.Provider value={resolvedVariant}>
      <Collapsible
        ref={collapsibleRef}
        data-slot="tool-group-root"
        data-variant={resolvedVariant}
        open={isOpen}
        onOpenChange={handleOpenChange}
        className={cn(
          toolGroupVariants({ variant }),
          "group/tool-group-root",
          resolvedVariant === "outline" && [FROSTED_CARD_SURFACE, "rounded-xl py-0"],
          className,
        )}
        style={
          {
            "--animation-duration": `${ANIMATION_DURATION}ms`,
          } as React.CSSProperties
        }
        {...props}
      >
        {children}
      </Collapsible>
    </ToolGroupVariantContext.Provider>
  );
}

export type ToolGroupStatus =
  | "running"
  | "complete"
  | "incomplete"
  | "requires-action";

function formatToolGroupDuration(ms?: number) {
  if (ms === undefined || ms < 0) return "";
  if (ms < 1000) return "<1s";
  const seconds = ms / 1000;
  if (seconds < 10) return `${seconds.toFixed(1).replace(/\.0$/, "")}s`;
  if (seconds < 60) return `${Math.floor(seconds)}s`;
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

function summarizeToolNames(toolNames?: readonly string[]) {
  if (!toolNames || toolNames.length === 0) return "";
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const name of toolNames) {
    const trimmed = name.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    unique.push(trimmed);
  }
  if (unique.length === 0) return "";
  const shown = unique.slice(0, 2);
  const rest = unique.length - shown.length;
  return rest > 0 ? `${shown.join(", ")} +${rest}` : shown.join(", ");
}

function ToolGroupTrigger({
  count,
  active = false,
  toolNames,
  summaries,
  status,
  errorCount = 0,
  durationMs,
  className,
  ...props
}: React.ComponentProps<typeof CollapsibleTrigger> & {
  count: number;
  active?: boolean;
  toolNames?: readonly string[];
  summaries?: readonly string[];
  status?: ToolGroupStatus;
  errorCount?: number;
  durationMs?: number;
}) {
  const { locale, t } = useI18n();
  const variant = useContext(ToolGroupVariantContext);
  const label = `${count} ${count === 1 ? t.chat.toolCallsSingular : t.chat.toolCallsPlural}`;
  const resolvedStatus: ToolGroupStatus = active ? "running" : (status ?? "complete");
  const toolSummary = summaries?.join(", ") || summarizeToolNames(toolNames);
  const durationText = formatToolGroupDuration(durationMs);
  const statusLabel =
    resolvedStatus === "running"
      ? t.chat.toolRunning
      : resolvedStatus === "requires-action"
        ? locale === "vi"
          ? "Chờ xác nhận"
          : "Action needed"
        : resolvedStatus === "incomplete"
          ? errorCount > 0
            ? locale === "vi"
              ? `${errorCount} lỗi`
              : `${errorCount} failed`
            : locale === "vi"
              ? "Chưa xong"
              : "Incomplete"
          : t.chat.toolCompleted;

  return (
    <CollapsibleTrigger
      data-slot="tool-group-trigger"
      title={toolNames?.join(", ")}
      className={cn(
        "aui-tool-group-trigger group/trigger flex min-h-10 w-full cursor-pointer items-center justify-between gap-2 text-xs transition-colors duration-150 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:min-h-9",
        variant === "ghost"
          ? "rounded-lg px-3 py-2 text-muted-foreground hover:text-foreground"
          : "rounded-xl px-3.5 py-2",
        className,
      )}
      {...props}
    >
      <span className="flex min-w-0 items-center gap-2">
        <span
          aria-hidden="true"
          className={cn(
            "flex size-5 shrink-0 items-center justify-center rounded-md transition-colors",
            resolvedStatus === "running" && "text-primary",
            resolvedStatus === "complete" &&
              "border border-border/60 bg-muted/50 text-muted-foreground dark:border-white/[0.08] dark:bg-white/[0.04]",
            resolvedStatus === "requires-action" &&
              "border border-warn/35 bg-warn/10 text-warn",
            resolvedStatus === "incomplete" &&
              "border border-destructive/35 bg-destructive/10 text-destructive",
          )}
        >
          {resolvedStatus === "running" ? (
            <>
              <ChatLoadingIndicator className="group-data-open/trigger:hidden group-data-panel-open/trigger:hidden" />
              <WrenchIcon
                data-slot="tool-group-trigger-icon"
                className="aui-tool-group-trigger-icon hidden size-3 shrink-0 group-data-open/trigger:block group-data-panel-open/trigger:block"
              />
            </>
          ) : resolvedStatus === "requires-action" ? (
            <AlertCircleIcon
              data-slot="tool-group-trigger-icon"
              className="aui-tool-group-trigger-icon size-3 shrink-0"
            />
          ) : resolvedStatus === "incomplete" ? (
            <XCircleIcon
              data-slot="tool-group-trigger-icon"
              className="aui-tool-group-trigger-icon size-3 shrink-0"
            />
          ) : (
            <WrenchIcon
              data-slot="tool-group-trigger-icon"
              className="aui-tool-group-trigger-icon size-3 shrink-0"
            />
          )}
        </span>
        <span
          data-slot="tool-group-trigger-label"
          className={cn(
            "aui-tool-group-trigger-label-wrapper shrink-0 text-xs font-medium tabular-nums",
            resolvedStatus === "running"
              ? "text-foreground"
              : "text-foreground/85 group-hover/trigger:text-foreground",
          )}
        >
          {label}
        </span>
        {toolSummary && (
          <span
            data-slot="tool-group-trigger-summary"
            className="min-w-0 truncate text-xs text-muted-foreground"
          >
            {toolSummary}
          </span>
        )}
        <span className="sr-only">{statusLabel}</span>
      </span>

      <span className="flex shrink-0 items-center gap-1.5">
        {(resolvedStatus === "incomplete" || resolvedStatus === "requires-action") && (
          <span
            className={cn(
              "font-mono text-micro font-medium tabular-nums",
              resolvedStatus === "incomplete" ? "text-destructive" : "text-warn",
            )}
          >
            {statusLabel}
          </span>
        )}
        {resolvedStatus !== "running" && durationText && (
          <span className="font-mono text-micro text-muted-foreground tabular-nums">
            {durationText}
          </span>
        )}
        <ChevronDownIcon
          data-slot="tool-group-trigger-chevron"
          className={cn(
            "aui-tool-group-trigger-chevron size-3.5 shrink-0 text-muted-foreground",
            "transition-transform duration-(--animation-duration) ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
            "-rotate-90",
            "group-data-open/trigger:rotate-0",
            "group-data-panel-open/trigger:rotate-0",
          )}
        />
      </span>
    </CollapsibleTrigger>
  );
}

function ToolGroupContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof CollapsibleContent>) {
  return (
    <CollapsibleContent
      data-slot="tool-group-content"
      className={cn(
        "aui-tool-group-content relative overflow-hidden text-sm outline-none",
        "group/collapsible-content ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:animate-none",
        "data-closed:animate-collapsible-up",
        "data-open:animate-collapsible-down",
        "data-closed:fill-mode-forwards",
        "data-closed:pointer-events-none",
        "data-open:duration-(--animation-duration)",
        "data-closed:duration-(--animation-duration)",
        className,
      )}
      {...props}
    >
      <div
        className={cn(
          "mt-2 flex flex-col gap-2",
          "group-data-[variant=ghost]/tool-group-root:mt-0 group-data-[variant=ghost]/tool-group-root:ml-5 group-data-[variant=ghost]/tool-group-root:gap-0 group-data-[variant=ghost]/tool-group-root:divide-y group-data-[variant=ghost]/tool-group-root:divide-border/40 group-data-[variant=ghost]/tool-group-root:border-l group-data-[variant=ghost]/tool-group-root:border-border/50 group-data-[variant=ghost]/tool-group-root:pb-1 dark:group-data-[variant=ghost]/tool-group-root:divide-white/[0.05] dark:group-data-[variant=ghost]/tool-group-root:border-white/[0.08] group-data-[variant=ghost]/tool-group-root:[&>*]:my-0",
          "group-data-[variant=outline]/tool-group-root:mt-0 group-data-[variant=outline]/tool-group-root:border-t group-data-[variant=outline]/tool-group-root:px-4 group-data-[variant=outline]/tool-group-root:py-3",
          "group-data-[variant=muted]/tool-group-root:mt-3 group-data-[variant=muted]/tool-group-root:border-t group-data-[variant=muted]/tool-group-root:px-4 group-data-[variant=muted]/tool-group-root:pt-3",
          "[&>*]:animate-in [&>*]:fade-in-0 [&>*]:slide-in-from-top-1 [&>*]:duration-(--animation-duration) [&>*]:ease-[cubic-bezier(0.32,0.72,0,1)]",
          "[&>*]:motion-reduce:animate-none",
          "[&>*:nth-child(2)]:[animation-delay:40ms]",
          "[&>*:nth-child(3)]:[animation-delay:80ms]",
          "[&>*:nth-child(4)]:[animation-delay:120ms]",
          "[&>*:nth-child(n+5)]:[animation-delay:160ms]",
        )}
      >
        {children}
      </div>
    </CollapsibleContent>
  );
}

export {
  ToolGroupRoot,
  ToolGroupTrigger,
  ToolGroupContent,
  toolGroupVariants,
};
