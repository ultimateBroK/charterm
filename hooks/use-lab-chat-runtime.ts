"use client";

import { useChat, type UIMessage } from "@ai-sdk/react";
import {
  createLocalStorageAdapter,
  createSimpleTitleAdapter,
} from "@assistant-ui/core/react";
import {
  useAui,
  useAuiState,
  useRemoteThreadListRuntime,
  type AssistantRuntime,
  type RemoteThreadListAdapter,
} from "@assistant-ui/react";
import {
  AssistantChatTransport,
  useAISDKRuntime,
} from "@assistant-ui/react-ai-sdk";
import type { ChatTransport } from "ai";
import { useEffect, useMemo, useRef } from "react";

import { createFormattedHistoryProvider } from "@/lib/chat/history-provider";
import { createSqliteApiStorage } from "@/lib/chat/sqlite-storage";

type LabChatOptions = {
  transport?: ChatTransport<UIMessage>;
};

function useDynamicChatTransport(
  transport: ChatTransport<UIMessage>,
): ChatTransport<UIMessage> {
  const transportRef = useRef(transport);
  useEffect(() => {
    transportRef.current = transport;
  });
  return useMemo(
    () =>
      new Proxy(transportRef.current, {
        get(_, prop) {
          const res =
            transportRef.current[prop as keyof ChatTransport<UIMessage>];
          return typeof res === "function"
            ? res.bind(transportRef.current)
            : res;
        },
      }),
    [],
  );
}

function useChatThreadRuntime(options?: LabChatOptions): AssistantRuntime {
  const transport = useDynamicChatTransport(
    options?.transport ?? new AssistantChatTransport(),
  );

  const id = useAuiState((s) => s.threadListItem.id);
  const aui = useAui();

  const chat = useChat({
    id,
    transport,
  });

  const runtime = useAISDKRuntime(chat);

  if (transport instanceof AssistantChatTransport) {
    transport.setRuntime(runtime);
    transport.__internal_setGetThreadListItem(() =>
      aui.threadListItem.source ? aui.threadListItem() : undefined,
    );
  }

  return runtime;
}

/**
 * Chat runtime with:
 * - Thread list + auto titles (createLocalStorageAdapter + createSimpleTitleAdapter)
 * - Message history via SQLite API (withFormat-compatible history adapter)
 */
export function useLabChatRuntime(options?: LabChatOptions): AssistantRuntime {
  const storage = useMemo(() => createSqliteApiStorage(), []);
  const prefix = "chat-lab:";

  const adapter = useMemo((): RemoteThreadListAdapter => {
    const base = createLocalStorageAdapter({
      storage,
      prefix,
      titleGenerator: createSimpleTitleAdapter(),
    });
    // Replace history provider with AI-SDK-compatible withFormat implementation
    return {
      ...base,
      unstable_Provider: createFormattedHistoryProvider(storage, prefix),
    };
  }, [storage]);

  return useRemoteThreadListRuntime({
    runtimeHook: function RuntimeHook() {
      return useChatThreadRuntime(options);
    },
    adapter,
    allowNesting: true,
  });
}
