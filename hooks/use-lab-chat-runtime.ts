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

import { createFormattedHistoryAdapter } from "@/lib/chat/history-provider";
import { createSqliteApiStorage } from "@/lib/chat/sqlite-storage";
import type { AsyncStorageLike } from "@assistant-ui/core/react";

import { loadLabSettings, resolveAiOutputLocale } from "@/lib/lab-settings";

// assistant-ui assigns "__LOCALID_<id>" placeholders to threads that have not
// been persisted yet; the adapter's initialize() decides the permanent remoteId.
const LOCAL_ID_PREFIX = "__LOCALID_";

type LabChatOptions = {
  transport?: ChatTransport<UIMessage>;
};

function createDefaultLabTransport(): ChatTransport<UIMessage> {
  return new AssistantChatTransport({
    api: "/api/chat",
    headers: () => {
      const current = loadLabSettings();
      const aiLocale = resolveAiOutputLocale(current);
      const apiKey = current.apiKeys[current.provider] ?? "";
      return {
        "x-ai-provider": current.provider,
        "x-ai-model": current.modelId,
        "x-locale": aiLocale,
        ...(apiKey ? { "x-api-key": apiKey } : {}),
      };
    },
    body: () => {
      const current = loadLabSettings();
      const aiLocale = resolveAiOutputLocale(current);
      return {
        thinking: current.thinking,
        provider: current.provider,
        modelId: current.modelId,
        locale: aiLocale,
        apiKey: current.apiKeys[current.provider] ?? "",
      };
    },
  });
}

function useDynamicChatTransport(
  transport: ChatTransport<UIMessage>,
): ChatTransport<UIMessage> {
  const transportRef = useRef(transport);
  transportRef.current = transport;

  return useMemo(
    () =>
      new Proxy({} as ChatTransport<UIMessage>, {
        get(_, prop) {
          const target = transportRef.current;
          const res = Reflect.get(target, prop, target);
          return typeof res === "function" ? res.bind(target) : res;
        },
      }),
    [],
  );
}

function useChatThreadRuntime(
  storage: AsyncStorageLike,
  prefix: string,
  options?: LabChatOptions,
): AssistantRuntime {
  const defaultTransport = useMemo(() => createDefaultLabTransport(), []);
  const rawTransport = options?.transport ?? defaultTransport;
  const transport = useDynamicChatTransport(rawTransport);

  const id = useAuiState((s) => s.threadListItem.id);
  const aui = useAui();

  const chat = useChat({
    id,
    transport,
  });

  // Pass history adapter directly to useAISDKRuntime to bypass RuntimeAdaptersContext
  // (which splits when bun resolves two peer-hashed copies of @assistant-ui/core).
  const history = useMemo(
    () =>
      createFormattedHistoryAdapter(
        storage,
        prefix,
        () => aui.threadListItem.getState().remoteId,
        async () => {
          const { remoteId } = await aui.threadListItem.initialize();
          return remoteId;
        },
      ),
    [aui, storage, prefix],
  );

  const runtime = useAISDKRuntime(chat, { adapters: { history } });

  useEffect(() => {
    if (rawTransport instanceof AssistantChatTransport) {
      rawTransport.setRuntime(runtime);
      rawTransport.__internal_setGetThreadListItem(() =>
        aui.threadListItem.source ? aui.threadListItem : undefined,
      );
    }
  }, [rawTransport, runtime, aui]);

  return runtime;
}

/**
 * Chat runtime with:
 * - Thread list + auto titles (createLocalStorageAdapter + createSimpleTitleAdapter)
 * - Message history via SQLite API (withFormat-compatible history adapter)
 */
export function useLabChatRuntime(options?: LabChatOptions): AssistantRuntime {
  const storage = useMemo(() => createSqliteApiStorage(), []);
  const prefix = "charterm:";

  const adapter = useMemo((): RemoteThreadListAdapter => {
    const base = createLocalStorageAdapter({
      storage,
      prefix,
      titleGenerator: {
        async generateTitle(messages) {
          const firstUserMessage = messages.find((m) => m.role === "user");
          if (!firstUserMessage) return "New Chat";

          let text = "";
          if (typeof firstUserMessage.content === "string") {
            text = firstUserMessage.content;
          } else if (Array.isArray(firstUserMessage.content)) {
            const textPart = firstUserMessage.content.find(
              (p): p is { type: "text"; text: string } =>
                typeof p === "object" && p !== null && "type" in p && p.type === "text" && "text" in p && typeof p.text === "string",
            );
            text = textPart?.text ?? "";
          }

          text = text.trim().replace(/\s+/g, " ");
          if (!text) return "New Chat";

          // Keep full title up to 250 characters without hardcoded '...'
          return text.length > 250 ? text.slice(0, 250) : text;
        },
      },
    });
    // Replace history provider with AI-SDK-compatible withFormat implementation
    // and wrap fetch to safely handle non-existent / deleted thread IDs without crashing
    return {
      ...base,
      async initialize(threadId) {
        // Persist new threads under the clean id (without the __LOCALID_ prefix)
        // so the stored remoteId matches the /chat/[threadId] URL after reload.
        const remoteId = threadId.startsWith(LOCAL_ID_PREFIX)
          ? threadId.slice(LOCAL_ID_PREFIX.length)
          : threadId;
        return base.initialize(remoteId);
      },
      async fetch(threadId) {
        try {
          return await base.fetch(threadId);
        } catch {
          // Legacy threads were persisted with the __LOCALID_ prefix intact
          try {
            return await base.fetch(LOCAL_ID_PREFIX + threadId);
          } catch {
            return {
              remoteId: threadId,
              status: "regular" as const,
              title: "New Chat",
            };
          }
        }
      },
      async delete(threadId) {
        const remoteId = threadId.startsWith(LOCAL_ID_PREFIX)
          ? threadId.slice(LOCAL_ID_PREFIX.length)
          : threadId;

        if (base.delete) {
          try {
            await base.delete(remoteId);
          } catch {
            try {
              await base.delete(threadId);
            } catch {
              /* ignore */
            }
          }
        }

        // Clean up formatted AI SDK message keys from SQLite DB (/api/storage)
        await storage.removeItem(`${prefix}fmt:ai-sdk/v6:messages:${remoteId}`);
        await storage.removeItem(`${prefix}fmt:ai-sdk/v6:messages:${threadId}`);
        await storage.removeItem(`${prefix}messages:${remoteId}`);
        await storage.removeItem(`${prefix}messages:${threadId}`);
      },
      async archive(threadId) {
        const remoteId = threadId.startsWith(LOCAL_ID_PREFIX)
          ? threadId.slice(LOCAL_ID_PREFIX.length)
          : threadId;

        if (base.archive) {
          try {
            await base.archive(remoteId);
          } catch {
            try {
              await base.archive(threadId);
            } catch {
              /* ignore */
            }
          }
        }
      },
      unstable_useAdapters: undefined,
    };
  }, [storage]);

  return useRemoteThreadListRuntime({
    runtimeHook: function RuntimeHook() {
      return useChatThreadRuntime(storage, prefix, options);
    },
    adapter,
    allowNesting: true,
  });
}
