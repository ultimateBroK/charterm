# @charterm/streaming

Extend BaseReconnectingWebSocket with onConnected, createPingMessage and
parseAndDispatch. Register callbacks in the protected listeners map before
connecting. A nonempty map enables retry after a connection loss. Call
disconnect on teardown to clear retry, heartbeat and idle timers.
The host provides WebSocket and owns the endpoint and message format.
