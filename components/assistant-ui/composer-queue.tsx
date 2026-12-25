"use client";

import { PlayIcon, XIcon } from "lucide-react";
import type { FC } from "react";

import { TooltipIconButton } from "@/components/assistant-ui/tooltip-icon-button";
import { Button } from "@/components/panelui/button";
import { FROSTED_CARD_SURFACE } from "@/components/panelui/frosted-surface";
import type { MessageQueue } from "@/lib/chat/message-queue-state";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type ComposerQueueProps = {
  queue: MessageQueue;
  /** True when a cancel stopped the automatic draining. */
  paused: boolean;
  onRemove: (id: string) => void;
  onResume: () => void;
};

/** Messages parked while the assistant is still answering. */
export const ComposerQueue: FC<ComposerQueueProps> = ({
  queue,
  paused,
  onRemove,
  onResume,
}) => {
  const { t } = useI18n();

  if (queue.length === 0) return null;

  return (
    <div
      data-slot="aui_composer-queue"
      className={cn("mb-1 flex flex-col gap-1 rounded-xl px-2 py-1", FROSTED_CARD_SURFACE)}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-muted-foreground text-xs font-medium">
          {t.chat.queueTitle} ({queue.length})
        </span>
        {paused && (
          <Button
            variant="ghost"
            size="xs"
            onClick={onResume}
            className="h-8 gap-1 px-2 text-xs text-primary hover:not-disabled:bg-primary-soft hover:not-disabled:text-primary"
          >
            <PlayIcon className="size-3" />
            {t.chat.queueResume}
          </Button>
        )}
      </div>
      <ul className="flex max-h-[min(18dvh,8rem)] flex-col overflow-y-auto overscroll-contain">
        {queue.map((item, index) => (
          <li
            key={item.id}
            className={cn(
              "flex items-start gap-2 rounded-md px-1 text-xs",
              "text-muted-foreground hover:bg-muted/50",
            )}
          >
            <span className="py-2 font-mono text-[11px] tabular-nums">{index + 1}</span>
            <span className="min-w-0 flex-1 py-2 text-foreground [overflow-wrap:anywhere]">{item.text}</span>
            <TooltipIconButton
              tooltip={t.chat.queueRemove}
              side="top"
              type="button"
              onClick={() => onRemove(item.id)}
              className="size-8 shrink-0 text-muted-foreground"
              aria-label={t.chat.queueRemove}
            >
              <XIcon className="size-3" />
            </TooltipIconButton>
          </li>
        ))}
      </ul>
    </div>
  );
};
