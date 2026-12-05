import WS from "ws";

export type WebSocketConstructor = typeof WebSocket;

/**
 * Node 20 has no global WebSocket. The official signaling transport reads
 * `globalThis.WebSocket`, so the adapter exposes the `ws` implementation.
 */
export function createWebSocketConstructor(): WebSocketConstructor {
  const candidate = WS as unknown as { WebSocket?: unknown };
  return (candidate.WebSocket ?? WS) as unknown as WebSocketConstructor;
}
