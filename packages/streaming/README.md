[Workspace](../README.md) / **`@charterm/streaming`**

# `@charterm/streaming`

Shared WebSocket reconnection, heartbeat, and listener lifecycle helpers via `BaseReconnectingWebSocket`.

<p><code>Pure TypeScript</code> <code>Host-Injected WebSocket</code> <code>Private Workspace</code></p>

## Quick usage

```ts
import { BaseReconnectingWebSocket } from "@charterm/streaming";

class Messages extends BaseReconnectingWebSocket<(text: string) => void> {
  subscribe(callback: (text: string) => void) {
    return this.addListener("messages", callback);
  }
  protected createPingMessage() { return ""; }
  protected parseAndDispatch(text: string) {
    for (const callback of this.listeners.get("messages") ?? []) callback(text);
  }
}
```

## Notes & lifecycle

- The host supplies the `WebSocket` implementation, URLs, and wire protocol. Timing options use **milliseconds**.
- The snippet forwards text locally with ping payloads disabled. For providers requiring subscriptions, implement the wire protocol in connection/subscription hooks.
- Call the returned unsubscribe function when a consumer unmounts and `disconnect()` on teardown. Automatic retry runs only while listeners remain attached.

## Verify

```sh
bun test ./packages/streaming/test/
```
