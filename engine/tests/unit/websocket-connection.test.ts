import { EventEmitter } from "node:events";
import type { WebSocket } from "ws";
import { describe, expect, it } from "vitest";

import type { RepRequestHandler } from "../../src/application/index.js";
import {
  REP_EVENT_OVERFLOW_CLOSE_CODE,
  WebSocketConnection,
  type WebSocketConnectionOptions,
} from "../../src/transport/websocket/WebSocketConnection.js";
import { silentRepLogger } from "../../src/transport/websocket/logger.js";
import { hashRepToken } from "../../src/transport/websocket/token.js";

class FakeSocket extends EventEmitter {
  public bufferedAmount = 0;
  public sent: string[] = [];
  public closeCode: number | undefined;
  public closeReason: string | undefined;

  public send(data: unknown, callback?: (error?: Error) => void): void {
    this.sent.push(String(data));
    callback?.();
  }

  public close(code?: number, reason?: string): void {
    this.closeCode = code;
    this.closeReason = reason;
    this.emit("close");
  }

  public terminate(): void {
    this.emit("close");
  }

  public ping(): void {
    // No-op for the fake transport.
  }
}

interface CreateConnectionOptions {
  maxBufferedEventBytes?: number;
  maxCriticalEventQueueBytes?: number;
  maxCriticalEventQueueEvents?: number;
  onClosed?: (connection: WebSocketConnection) => void;
}

function createConnection(options: CreateConnectionOptions = {}): {
  connection: WebSocketConnection;
  socket: FakeSocket;
} {
  const socket = new FakeSocket();
  const connectionOptions: WebSocketConnectionOptions = {
    id: 1,
    socket: socket as unknown as WebSocket,
    expectedTokenHash: hashRepToken("secret"),
    requestHandler: {
      handle: async (request: { id: string }) => ({
        protocol: "REP",
        version: 1,
        type: "RESPONSE",
        id: request.id,
        ok: true,
        result: { pong: true },
      }),
    } as unknown as RepRequestHandler,
    logger: silentRepLogger,
    maxMessageBytes: 1024,
    maxBinaryBytes: 1024,
    maxBufferedEventBytes: options.maxBufferedEventBytes ?? 64,
    ...(options.maxCriticalEventQueueBytes !== undefined
      ? { maxCriticalEventQueueBytes: options.maxCriticalEventQueueBytes }
      : {}),
    ...(options.maxCriticalEventQueueEvents !== undefined
      ? { maxCriticalEventQueueEvents: options.maxCriticalEventQueueEvents }
      : {}),
    authTimeoutMs: 10_000,
    onClosed: options.onClosed ?? (() => undefined),
  };
  const connection = new WebSocketConnection(connectionOptions);
  socket.emit(
    "message",
    Buffer.from(JSON.stringify({ protocol: "REP", version: 1, type: "AUTH", token: "secret" })),
    false,
  );
  socket.sent = [];
  return { connection, socket };
}

function eventMessages(socket: FakeSocket): Array<Record<string, unknown>> {
  return socket.sent
    .map((entry) => JSON.parse(entry) as Record<string, unknown>)
    .filter((message) => message.type === "EVENT");
}

describe("WebSocketConnection backpressure", () => {
  it("sends a critical event with the next sequence when not saturated", () => {
    const { connection, socket } = createConnection();

    connection.sendEvent("room.playerJoin", { id: "p1" });

    expect(eventMessages(socket)).toMatchObject([
      { type: "EVENT", event: "room.playerJoin", sequence: 0, data: { id: "p1" } },
    ]);
    expect(connection.getBackpressureStats()).toMatchObject({
      eventsSent: 1,
      eventsDroppedTotal: 0,
      criticalEventsSent: 1,
    });
  });

  it("drops high-frequency events under saturation and advances the sequence", () => {
    const { connection, socket } = createConnection();

    connection.sendEvent("room.gameTick", { tick: 1 });
    expect(eventMessages(socket)).toHaveLength(1);

    socket.bufferedAmount = 64;
    connection.sendEvent("room.gameTick", { tick: 2 });
    connection.sendEvent("room.playerInput", { input: 1 });
    expect(eventMessages(socket)).toHaveLength(1);

    socket.bufferedAmount = 0;
    connection.sendEvent("room.gameTick", { tick: 3 });

    expect(eventMessages(socket).map((message) => message.sequence)).toEqual([0, 3]);
    expect(connection.getBackpressureStats()).toMatchObject({
      eventsDroppedHighFrequency: 2,
      eventsDroppedNormal: 0,
      eventsDroppedTotal: 2,
    });
  });

  it("uses an explicit drop policy for normal events under saturation", () => {
    const { connection, socket } = createConnection();
    socket.bufferedAmount = 64;

    connection.sendEvent("room.playerChat", { text: "hello" });

    expect(eventMessages(socket)).toHaveLength(0);
    expect(connection.getBackpressureStats()).toMatchObject({
      eventsDroppedNormal: 1,
      eventsDroppedHighFrequency: 0,
      eventsDroppedTotal: 1,
    });
  });

  it("queues critical events in order while saturated and flushes on recovery", () => {
    const { connection, socket } = createConnection();
    socket.bufferedAmount = 64;

    connection.sendEvent("room.playerJoin", { id: "p1" });
    connection.sendEvent("room.gameStart", { player: null });
    expect(eventMessages(socket)).toHaveLength(0);
    expect(connection.getBackpressureStats()).toMatchObject({
      criticalEventsPending: 2,
      criticalEventsQueued: 2,
      criticalQueueMaxEvents: 2,
    });

    socket.bufferedAmount = 0;
    connection.sendEvent("room.playerLeave", { id: "p1" });

    expect(eventMessages(socket).map((message) => message.event)).toEqual([
      "room.playerJoin",
      "room.gameStart",
      "room.playerLeave",
    ]);
    expect(eventMessages(socket).map((message) => message.sequence)).toEqual([0, 1, 2]);
    expect(connection.getBackpressureStats()).toMatchObject({
      criticalEventsPending: 0,
      criticalEventsSent: 3,
    });
  });

  it("closes a saturated connection when the bounded critical queue overflows", () => {
    let closedCount = 0;
    const { connection, socket } = createConnection({
      maxBufferedEventBytes: 1,
      maxCriticalEventQueueEvents: 2,
      onClosed: () => {
        closedCount += 1;
      },
    });
    socket.bufferedAmount = 1;

    connection.sendEvent("room.playerJoin", { id: "p1" });
    connection.sendEvent("room.playerJoin", { id: "p2" });
    connection.sendEvent("room.playerJoin", { id: "p3" });

    expect(socket.closeCode).toBe(REP_EVENT_OVERFLOW_CLOSE_CODE);
    expect(socket.closeReason).toBe("Event backpressure overflow.");
    expect(closedCount).toBe(1);
    expect(connection.getBackpressureStats()).toMatchObject({
      criticalEventsPending: 0,
      criticalEventsQueued: 2,
      backpressureDisconnects: 1,
      criticalOverflowDisconnects: 1,
    });

    connection.sendEvent("room.playerJoin", { id: "p4" });
    expect(eventMessages(socket)).toHaveLength(0);
  });

  it("keeps requests and responses flowing even when events are saturated", async () => {
    const { connection, socket } = createConnection();
    socket.bufferedAmount = 64;

    connection.sendEvent("room.gameTick", { tick: 1 });
    socket.emit(
      "message",
      Buffer.from(
        JSON.stringify({
          protocol: "REP",
          version: 1,
          type: "REQUEST",
          id: "req-1",
          method: "engine.ping",
        }),
      ),
      false,
    );
    await new Promise((resolve) => setTimeout(resolve, 0));

    const responses = socket.sent
      .map((entry) => JSON.parse(entry) as Record<string, unknown>)
      .filter((message) => message.type === "RESPONSE");
    expect(responses).toMatchObject([{ id: "req-1", ok: true, result: { pong: true } }]);
    expect(connection.getBackpressureStats().eventsDroppedTotal).toBe(1);
  });

  it("releases queued events on close and does not leak them into a new connection", () => {
    let firstClosed = 0;
    const first = createConnection({
      maxBufferedEventBytes: 1,
      onClosed: () => {
        firstClosed += 1;
      },
    });
    first.socket.bufferedAmount = 1;
    first.connection.sendEvent("room.playerJoin", { id: "p1" });
    expect(first.connection.getBackpressureStats().criticalEventsPending).toBe(1);

    first.connection.close();
    expect(firstClosed).toBe(1);
    expect(first.connection.getBackpressureStats().criticalEventsPending).toBe(0);

    const second = createConnection();
    second.connection.sendEvent("room.gameStart", { player: null });

    expect(first.socket.sent).toHaveLength(0);
    expect(eventMessages(second.socket).map((message) => message.event)).toEqual([
      "room.gameStart",
    ]);
  });
});
