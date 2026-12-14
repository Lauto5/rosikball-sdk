import { EventEmitter } from "node:events";
import type { WebSocket } from "ws";
import { describe, expect, it } from "vitest";

import type { RepRequestHandler } from "../../src/application/index.js";
import {
  WebSocketConnection,
  type WebSocketConnectionOptions,
} from "../../src/transport/websocket/WebSocketConnection.js";
import { silentRepLogger } from "../../src/transport/websocket/logger.js";
import { hashRepToken } from "../../src/transport/websocket/token.js";

class FakeSocket extends EventEmitter {
  public bufferedAmount = 0;
  public sent: unknown[] = [];

  public send(data: unknown): void {
    this.sent.push(data);
  }

  public close(): void {
    this.emit("close");
  }

  public terminate(): void {
    this.emit("close");
  }

  public ping(): void {
    // No-op for the fake transport.
  }
}

function createConnection(maxBufferedEventBytes = 64): {
  connection: WebSocketConnection;
  socket: FakeSocket;
} {
  const socket = new FakeSocket();
  const options: WebSocketConnectionOptions = {
    id: 1,
    socket: socket as unknown as WebSocket,
    expectedTokenHash: hashRepToken("secret"),
    requestHandler: { handle: async () => ({ queued: true }) } as unknown as RepRequestHandler,
    logger: silentRepLogger,
    maxMessageBytes: 1024,
    maxBinaryBytes: 1024,
    maxBufferedEventBytes,
    authTimeoutMs: 10_000,
    onClosed: () => undefined,
  };
  const connection = new WebSocketConnection(options);
  socket.emit(
    "message",
    Buffer.from(JSON.stringify({ protocol: "REP", version: 1, type: "AUTH", token: "secret" })),
    false,
  );
  socket.sent = [];
  return { connection, socket };
}

describe("WebSocketConnection backpressure", () => {
  it("drops events when the socket queue is full and recovers afterwards", () => {
    const { connection, socket } = createConnection();

    connection.sendEvent("tick", { frame: 1 });
    expect(socket.sent).toHaveLength(1);

    socket.bufferedAmount = 64;
    connection.sendEvent("tick", { frame: 2 });
    connection.sendEvent("tick", { frame: 3 });
    expect(socket.sent).toHaveLength(1);
    expect(connection.droppedEvents).toBe(2);

    socket.bufferedAmount = 0;
    connection.sendEvent("tick", { frame: 4 });
    expect(socket.sent).toHaveLength(2);
    expect(connection.droppedEvents).toBe(2);
  });
});
