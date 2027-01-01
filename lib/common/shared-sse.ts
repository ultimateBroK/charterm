"use client";

export interface SharedSseEventLike {
  type: string;
  data: string;
}

export interface SharedSseConnection {
  close(): void;
}

export interface SharedSseOptions {
  /** Named SSE events to listen for (e.g. ["tick", "account_state"]). Default "message" is always forwarded when listenMessage is true. */
  events?: string[];
  /** Whether to attach `onmessage` (default true). */
  listenMessage?: boolean;
  onOpen?: () => void;
  onError?: (closed: boolean) => void;
  onEvent: (eventName: string, data: string) => void;
}

type BroadcastPayload =
  | { kind: "hello"; url: string }
  | { kind: "open"; url: string }
  | { kind: "error"; url: string; closed: boolean }
  | { kind: "event"; url: string; event: string; data: string };

const LOCK_PREFIX = "charterm:sse-lock:";
const CHANNEL_PREFIX = "charterm:sse-ch:";

function openDirectEventSource(
  url: string,
  options: SharedSseOptions,
  relay?: (msg: BroadcastPayload) => void,
): { close: () => void } {
  const es = new EventSource(url);
  const listeners: Array<[string, EventListener]> = [];

  es.onopen = () => {
    options.onOpen?.();
    relay?.({ kind: "open", url });
  };

  if (options.listenMessage !== false) {
    es.onmessage = (evt: MessageEvent) => {
      const data = String(evt.data);
      options.onEvent("message", data);
      relay?.({ kind: "event", url, event: "message", data });
    };
  }

  for (const name of options.events ?? []) {
    if (name === "message") continue;
    const handler: EventListener = (evt) => {
      if (!(evt instanceof MessageEvent)) return;
      const data = String(evt.data);
      options.onEvent(name, data);
      relay?.({ kind: "event", url, event: name, data });
    };
    es.addEventListener(name, handler);
    listeners.push([name, handler]);
  }

  es.onerror = () => {
    const closed = es.readyState === EventSource.CLOSED;
    options.onError?.(closed);
    relay?.({ kind: "error", url, closed });
  };

  return {
    close() {
      for (const [name, handler] of listeners) {
        es.removeEventListener(name, handler);
      }
      es.close();
    },
  };
}

/**
 * Cross-tab shared SSE subscription using Web Locks + BroadcastChannel.
 *
 * Browsers cap HTTP/1.1 connections at 6 per origin. Opening multiple tabs of
 * `http://localhost:3000` with 3 SSE streams each starves every `fetch()` call.
 * With `openSharedSse`, only the elected leader tab holds a real `EventSource`
 * per URL and broadcasts frames to all sibling tabs. When the leader closes,
 * the browser releases the Web Lock immediately and a waiting follower takes over.
 */
export function openSharedSse(url: string, options: SharedSseOptions): SharedSseConnection {
  if (typeof window === "undefined" || typeof EventSource === "undefined") {
    return { close() {} };
  }

  const canShare =
    typeof BroadcastChannel !== "undefined" &&
    typeof navigator !== "undefined" &&
    Boolean(navigator.locks?.request);

  if (!canShare) {
    return openDirectEventSource(url, options);
  }

  let disposed = false;
  let direct: { close: () => void } | null = null;
  let leaderOpen = false;
  let releaseLock: (() => void) | null = null;
  const abortController = typeof AbortController !== "undefined" ? new AbortController() : null;
  const channel = new BroadcastChannel(`${CHANNEL_PREFIX}${url}`);

  // Followers receive events relayed by the leader tab; leader replies to follower hello pings.
  channel.onmessage = (evt: MessageEvent<BroadcastPayload>) => {
    if (disposed) return;
    const msg = evt.data;
    if (!msg || msg.url !== url) return;
    if (direct) {
      if (msg.kind === "hello" && leaderOpen) {
        try {
          channel.postMessage({ kind: "open", url });
        } catch {
          // ignore closing channel
        }
      }
      return;
    }
    if (msg.kind === "open") {
      options.onOpen?.();
    } else if (msg.kind === "error") {
      options.onError?.(msg.closed);
    } else if (msg.kind === "event") {
      if (msg.event === "message" && options.listenMessage === false) return;
      if (msg.event !== "message" && options.events && !options.events.includes(msg.event)) {
        return;
      }
      options.onEvent(msg.event, msg.data);
    }
  };

  // Announce presence so an existing leader immediately sends `open`.
  try {
    channel.postMessage({ kind: "hello", url });
  } catch {
    // ignore
  }

  // Compete for the per-URL lock; whoever holds it runs the single EventSource.
  const lockOpts: LockOptions = abortController ? { signal: abortController.signal } : {};
  navigator.locks
    .request(`${LOCK_PREFIX}${url}`, lockOpts, async () => {
      if (disposed) return;
      const wrappedOptions: SharedSseOptions = {
        ...options,
        onOpen: () => {
          leaderOpen = true;
          options.onOpen?.();
        },
        onError: (closed) => {
          if (closed) leaderOpen = false;
          options.onError?.(closed);
        },
      };
      direct = openDirectEventSource(url, wrappedOptions, (payload) => {
        try {
          channel.postMessage(payload);
        } catch {
          // channel may already be closing
        }
      });
      await new Promise<void>((resolve) => {
        releaseLock = resolve;
      });
      leaderOpen = false;
      direct?.close();
      direct = null;
    })
    .catch(() => {
      // Aborted while waiting for lock (normal cleanup when follower tab unmounts).
    });

  return {
    close() {
      if (disposed) return;
      disposed = true;
      try {
        abortController?.abort();
      } catch {
        // ignore abort error
      }
      releaseLock?.();
      releaseLock = null;
      direct?.close();
      direct = null;
      try {
        channel.close();
      } catch {
        // ignore
      }
    },
  };
}
