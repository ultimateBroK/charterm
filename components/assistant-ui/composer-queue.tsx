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
      className={cn("mb-1 flex flex-col gap-1 rounded-(--composer-radius) px-2 py-1.5", FROSTED_CARD_SURFACE)}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-muted-foreground text-[10px] font-semibold uppercase tracking-wider">
          {t.chat.queueTitle} ({queue.length})
        </span>
        {paused && (
          <Button
            variant="ghost"
            size="xs"
            onClick={onResume}
            className="h-6 gap-1 px-2 text-[11px] text-primary hover:not-disabled:bg-primary-soft hover:not-disabled:text-primary"
          >
            <PlayIcon className="size-3" />
            {t.chat.queueResume}
          </Button>
        )}
      </div>
      <ul className="flex flex-col gap-0.5">
        {queue.map((item, index) => (
          <li
            key={item.id}
            className={cn(
              "group flex items-center gap-2 rounded-md px-1.5 py-0.5 text-xs",
              "text-muted-foreground hover:bg-muted/50",
            )}
          >
            <span className="font-mono text-[10px] opacity-70">{index + 1}</span>
            <span className="min-w-0 flex-1 truncate">{item.text}</span>
            <TooltipIconButton
              tooltip={t.chat.queueRemove}
              side="top"
              type="button"
              onClick={() => onRemove(item.id)}
              className="size-5 text-muted-foreground hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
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
