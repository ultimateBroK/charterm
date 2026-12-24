"use client";

import type {
  GenericThreadHistoryAdapter,
  MessageFormatAdapter,
  MessageFormatItem,
  MessageFormatRepository,
  MessageStorageEntry,
  ThreadHistoryAdapter,
} from "@assistant-ui/core";
import type { AsyncStorageLike } from "@assistant-ui/core/react";
import { RuntimeAdapterProvider, useAui } from "@assistant-ui/react";
import {
  useMemo,
  type FC,
  type PropsWithChildren,
} from "react";

/**
 * ThreadHistoryAdapter with `withFormat` (required by useAISDKRuntime).
 * Persists encoded AI SDK messages via AsyncStorageLike (SQLite API / localStorage).
 */
class FormattedStorageHistoryAdapter implements ThreadHistoryAdapter {
  constructor(
    private storage: AsyncStorageLike,
    private prefix: string,
    private getRemoteId: () => string | undefined,
    private initializeRemoteId: () => Promise<string>,
  ) {}

  private messagesKey(remoteId: string, format: string) {
    return `${this.prefix}fmt:${format}:messages:${remoteId}`;
  }

  async load() {
    // Raw ThreadMessage path unused when withFormat is present
    return { messages: [] };
  }

  async append(_item: unknown) {
    // unused when withFormat is present
  }

  withFormat<TMessage, TStorageFormat extends Record<string, unknown>>(
    formatAdapter: MessageFormatAdapter<TMessage, TStorageFormat>,
  ): GenericThreadHistoryAdapter<TMessage> {
    const self = this;
    const format = formatAdapter.format;

    return {
      async load(): Promise<MessageFormatRepository<TMessage>> {
        const remoteId = self.getRemoteId();
        if (!remoteId) return { messages: [] };
        const raw = await self.storage.getItem(
          self.messagesKey(remoteId, format),
        );
        if (!raw) return { messages: [] };
        try {
          const stored = JSON.parse(raw) as {
            headId?: string | null;
            entries: MessageStorageEntry<TStorageFormat>[];
          };
          const messages = stored.entries.map((entry) =>
            formatAdapter.decode(entry),
          );
          return {
            headId: stored.headId ?? null,
            messages,
          };
        } catch {
          return { messages: [] };
        }
      },

      async append(item: MessageFormatItem<TMessage>) {
        const remoteId = await self.initializeRemoteId();
        const key = self.messagesKey(remoteId, format);
        const raw = await self.storage.getItem(key);
        let stored: {
          headId?: string | null;
          entries: MessageStorageEntry<TStorageFormat>[];
        } = { entries: [] };
        if (raw) {
          try {
            stored = JSON.parse(raw);
            if (!Array.isArray(stored.entries)) stored.entries = [];
          } catch {
            stored = { entries: [] };
          }
        }

        const encoded = formatAdapter.encode(item);
        const id = formatAdapter.getId(item.message);
        const entry: MessageStorageEntry<TStorageFormat> = {
          id,
          parent_id: item.parentId,
          format,
          content: encoded as TStorageFormat,
        };

        const idx = stored.entries.findIndex((e) => e.id === id);
        if (idx >= 0) stored.entries[idx] = entry;
        else stored.entries.push(entry);
        stored.headId = id;

        await self.storage.setItem(key, JSON.stringify(stored));
      },
    };
  }
}

export function createFormattedHistoryAdapter(
  storage: AsyncStorageLike,
  prefix: string,
  getRemoteId: () => string | undefined,
  initializeRemoteId: () => Promise<string>,
): ThreadHistoryAdapter {
  return new FormattedStorageHistoryAdapter(
    storage,
    prefix,
    getRemoteId,
    initializeRemoteId,
  );
}

export function createFormattedHistoryProvider(
  storage: AsyncStorageLike,
  prefix: string,
): FC<PropsWithChildren> {
  const Provider: FC<PropsWithChildren> = ({ children }) => {
    const aui = useAui();
    const history = useMemo(() => {
      return createFormattedHistoryAdapter(
        storage,
        prefix,
        () => aui.threadListItem.getState().remoteId,
        async () => {
          const { remoteId } = await aui.threadListItem.initialize();
          return remoteId;
        },
      );
    }, [aui, storage, prefix]);

    const adapters = useMemo(() => ({ history }), [history]);
    return (
      <RuntimeAdapterProvider adapters={adapters}>
        {children}
      </RuntimeAdapterProvider>
    );
  };
  return Provider;
}
