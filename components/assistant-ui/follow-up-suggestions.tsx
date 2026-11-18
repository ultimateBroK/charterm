"use client";

import { AuiIf, useAuiState, ThreadPrimitive } from "@assistant-ui/react";
import type { FC } from "react";
import { buttonVariants } from "@/components/panelui/button";
import { cn } from "@/lib/utils";

export const ThreadFollowupSuggestions: FC = () => {
  const suggestions = useAuiState((s) => s.thread.suggestions);
  return (
    <AuiIf
      condition={(s) =>
        !s.thread.isEmpty &&
        !s.thread.isRunning &&
        s.thread.suggestions.length > 0
      }
    >
      <div className="aui-thread-followup-suggestions flex flex-wrap min-h-8 items-center justify-center gap-1.5 sm:gap-2 py-1 px-1">
        {suggestions.map((suggestion, idx) => (
          <ThreadPrimitive.Suggestion
            key={idx}
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "aui-thread-followup-suggestion h-auto py-1.5 text-xs sm:text-sm whitespace-normal",
            )}
            prompt={suggestion.prompt}
            method="replace"
            autoSend
          >
            {suggestion.prompt}
          </ThreadPrimitive.Suggestion>
        ))}
      </div>
    </AuiIf>
  );
};
