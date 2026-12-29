import { expect, test } from "bun:test";
import { BaseReconnectingWebSocket } from "../src";

class TestFeed extends BaseReconnectingWebSocket<() => void> {
  onConnected() {}
  createPingMessage() { return ""; }
  parseAndDispatch() {}
  retry() { return this.scheduleReconnect(); }
  get pending() { return this.reconnectTimer != null; }
}

test("retry delay is capped and teardown cancels retries without opening a socket", () => {
  const feed = new TestFeed("wss://example.invalid", undefined, { autoConnect: false, maxReconnectDelayMs: 1400 });
  try {
    expect(feed.retry()).toBe(1000);
    expect(feed.retry()).toBe(1400);
    expect(feed.pending).toBe(true);
  } finally {
    feed.disconnect();
  }
  expect(feed.pending).toBe(false);
});

test("late events cannot clear the replacement socket or dispatch obsolete data", () => {
  const saved = globalThis.WebSocket;
  const sockets: Socket[] = [];
  class Socket {
    constructor() { sockets.push(this); }
    onopen!: () => void;
    onclose!: () => void;
    onmessage!: (event: {data: string}) => void;
    close() {}
  }
  class Feed extends BaseReconnectingWebSocket<() => void> {
    messages: string[] = [];
    events: string[] = [];
    createPingMessage() { return ""; }
    parseAndDispatch(data: string) { this.messages.push(data); }
    watch() { return this.addListener("gold", () => {}); }
    onSubscription(key: string, event: string) { this.events.push(key + ":" + event); }
  }
  globalThis.WebSocket = Socket as unknown as typeof WebSocket;
  const feed = new Feed("wss://mock.invalid");
  try {
    const off = feed.watch();
    sockets[0]!.onopen();
    feed.disconnect();
    feed.connect();
    sockets[1]!.onopen();
    const off2 = feed.watch();
    sockets[0]!.onmessage({data: "old"});
    sockets[0]!.onclose();
    sockets[1]!.onmessage({data: "fresh"});
    expect(feed.connected).toBe(true);
    expect(feed.messages).toEqual(["fresh"]);
    off();
    off2();
    expect(feed.events).toEqual(["gold:subscribe", "gold:subscribe", "gold:unsubscribe"]);
  } finally {
    feed.disconnect();
    globalThis.WebSocket = saved;
  }
});
