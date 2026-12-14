import type { AddressInfo } from "node:net";
import { WebSocketServer, type WebSocket } from "ws";

import type { RepRequestHandler } from "../../application/index.js";
import type { RoomRuntimeEvent } from "../../room/events.js";
import {
  DEFAULT_MAX_CRITICAL_EVENT_QUEUE_BYTES,
  DEFAULT_MAX_CRITICAL_EVENT_QUEUE_EVENTS,
  WebSocketConnection,
  type RepConnectionBackpressureStats,
} from "./WebSocketConnection.js";
import { ConsoleRepLogger, type RepLogger } from "./logger.js";
import { generateRepToken, hashRepToken } from "./token.js";

const LOOPBACK_HOST = "127.0.0.1";
const DEFAULT_PORT = 0;
const DEFAULT_MAX_PAYLOAD_BYTES = 1024 * 1024;
const DEFAULT_MAX_BINARY_BYTES = 16 * 1024 * 1024;
const DEFAULT_HEARTBEAT_INTERVAL_MS = 30_000;
const DEFAULT_AUTH_TIMEOUT_MS = 5_000;
const DEFAULT_MAX_EVENT_BUFFERED_BYTES = 1024 * 1024;
const CLOSE_TIMEOUT_MS = 1_000;

export interface RepServerEventSource {
  subscribe(listener: (event: RoomRuntimeEvent) => void): () => void;
}

export interface RepWebSocketServerOptions {
  requestHandler: RepRequestHandler;
  events: RepServerEventSource;
  port?: number;
  /** Test-only override. Production servers always generate a fresh token. */
  token?: string;
  maxPayloadBytes?: number;
  maxBinaryBytes?: number;
  /** Buffer/drop events once a client's socket queue exceeds this size. */
  maxEventBufferBytes?: number;
  /** Bound for serialized critical events awaiting socket capacity. */
  maxCriticalEventQueueBytes?: number;
  /** Bound for the number of critical events awaiting socket capacity. */
  maxCriticalEventQueueEvents?: number;
  heartbeatIntervalMs?: number;
  authTimeoutMs?: number;
  logger?: RepLogger;
}

export interface RepServerDiagnostics {
  connections: number;
  eventsSent: number;
  eventsDropped: number;
  eventsDroppedNormal: number;
  eventsDroppedHighFrequency: number;
  criticalEventsPending: number;
  criticalQueueMaxEvents: number;
  criticalQueueMaxBytes: number;
  backpressureDisconnects: number;
  perConnection: Array<{ connectionId: number } & RepConnectionBackpressureStats>;
}

export interface RepServerInfo {
  host: string;
  port: number;
  url: string;
  token: string;
}

/**
 * Local-only WebSocket transport for REP. It binds exclusively to 127.0.0.1 and
 * rejects every connection that does not authenticate during the handshake.
 */
export class RepWebSocketServer {
  private readonly options: RepWebSocketServerOptions;
  private readonly logger: RepLogger;
  private readonly port: number;
  private readonly maxPayloadBytes: number;
  private readonly maxBinaryBytes: number;
  private readonly maxEventBufferBytes: number;
  private readonly maxCriticalEventQueueBytes: number;
  private readonly maxCriticalEventQueueEvents: number;
  private readonly heartbeatIntervalMs: number;
  private readonly authTimeoutMs: number;

  private server: WebSocketServer | null = null;
  private info: RepServerInfo | null = null;
  private heartbeat: NodeJS.Timeout | null = null;
  private unsubscribeEvents: (() => void) | null = null;
  private readonly connections = new Map<number, WebSocketConnection>();
  private nextConnectionId = 1;

  public constructor(options: RepWebSocketServerOptions) {
    this.options = options;
    this.logger = options.logger ?? new ConsoleRepLogger();
    this.port = options.port ?? DEFAULT_PORT;
    this.maxPayloadBytes = options.maxPayloadBytes ?? DEFAULT_MAX_PAYLOAD_BYTES;
    this.maxBinaryBytes = options.maxBinaryBytes ?? DEFAULT_MAX_BINARY_BYTES;
    this.maxEventBufferBytes =
      options.maxEventBufferBytes ?? DEFAULT_MAX_EVENT_BUFFERED_BYTES;
    this.maxCriticalEventQueueBytes =
      options.maxCriticalEventQueueBytes ?? DEFAULT_MAX_CRITICAL_EVENT_QUEUE_BYTES;
    this.maxCriticalEventQueueEvents =
      options.maxCriticalEventQueueEvents ?? DEFAULT_MAX_CRITICAL_EVENT_QUEUE_EVENTS;
    this.heartbeatIntervalMs = options.heartbeatIntervalMs ?? DEFAULT_HEARTBEAT_INTERVAL_MS;
    this.authTimeoutMs = options.authTimeoutMs ?? DEFAULT_AUTH_TIMEOUT_MS;
  }

  public getInfo(): RepServerInfo | null {
    return this.info;
  }

  /** Internal, non-sensitive counters for transport diagnostics. */
  public getDiagnostics(): RepServerDiagnostics {
    const perConnection = [...this.connections.values()].map((connection) => ({
      connectionId: connection.id,
      ...connection.getBackpressureStats(),
    }));
    return {
      connections: perConnection.length,
      eventsSent: perConnection.reduce((total, stats) => total + stats.eventsSent, 0),
      eventsDropped: perConnection.reduce((total, stats) => total + stats.eventsDroppedTotal, 0),
      eventsDroppedNormal: perConnection.reduce(
        (total, stats) => total + stats.eventsDroppedNormal,
        0,
      ),
      eventsDroppedHighFrequency: perConnection.reduce(
        (total, stats) => total + stats.eventsDroppedHighFrequency,
        0,
      ),
      criticalEventsPending: perConnection.reduce(
        (total, stats) => total + stats.criticalEventsPending,
        0,
      ),
      criticalQueueMaxEvents: Math.max(
        0,
        ...perConnection.map((stats) => stats.criticalQueueMaxEvents),
      ),
      criticalQueueMaxBytes: Math.max(
        0,
        ...perConnection.map((stats) => stats.criticalQueueMaxBytes),
      ),
      backpressureDisconnects: perConnection.reduce(
        (total, stats) => total + stats.backpressureDisconnects,
        0,
      ),
      perConnection,
    };
  }

  public async start(): Promise<RepServerInfo> {
    if (this.server) {
      throw new Error("The REP WebSocket server is already running.");
    }
    if (!Number.isInteger(this.port) || this.port < 0 || this.port > 65535) {
      throw new Error(`Invalid REP server port: ${this.port}.`);
    }
    if (!Number.isFinite(this.maxPayloadBytes) || this.maxPayloadBytes <= 0) {
      throw new Error("The REP max payload must be a positive number of bytes.");
    }
    if (!Number.isFinite(this.maxBinaryBytes) || this.maxBinaryBytes <= 0) {
      throw new Error("The REP max binary payload must be a positive number of bytes.");
    }

    const token = this.options.token ?? generateRepToken();
    const expectedTokenHash = hashRepToken(token);
    const server = new WebSocketServer({
      host: LOOPBACK_HOST,
      port: this.port,
      maxPayload: Math.max(this.maxPayloadBytes, this.maxBinaryBytes + 8 * 1024),
    });
    this.server = server;

    server.on("connection", (socket) => this.handleConnection(socket, expectedTokenHash));
    server.on("error", (error) => {
      this.logger.error("server_error", { error: error.message });
    });

    try {
      await this.waitForListening(server);
    } catch (error) {
      await this.stop();
      throw error;
    }

    const address = server.address();
    if (!address || typeof address === "string") {
      await this.stop();
      throw new Error("The REP WebSocket server did not expose a TCP address.");
    }
    const port = (address as AddressInfo).port;
    this.info = {
      host: LOOPBACK_HOST,
      port,
      url: `ws://${LOOPBACK_HOST}:${port}`,
      token,
    };

    this.unsubscribeEvents = this.options.events.subscribe((event) => {
      for (const connection of this.connections.values()) {
        connection.sendEvent(event.event, event.data);
      }
    });

    this.heartbeat = setInterval(() => this.checkHeartbeats(), this.heartbeatIntervalMs);
    this.heartbeat.unref?.();

    this.logger.info("server_started", { host: LOOPBACK_HOST, port });
    return this.info;
  }

  public async stop(): Promise<void> {
    const server = this.server;
    if (!server) return;
    this.server = null;
    this.info = null;

    this.unsubscribeEvents?.();
    this.unsubscribeEvents = null;
    if (this.heartbeat) {
      clearInterval(this.heartbeat);
      this.heartbeat = null;
    }

    for (const connection of this.connections.values()) {
      connection.close(1001, "Engine is shutting down.");
    }

    const terminateTimer = setTimeout(() => {
      for (const connection of this.connections.values()) connection.terminate();
    }, CLOSE_TIMEOUT_MS);
    terminateTimer.unref?.();

    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
    clearTimeout(terminateTimer);
    this.connections.clear();
    this.logger.info("server_stopped", {});
  }

  private waitForListening(server: WebSocketServer): Promise<void> {
    return new Promise((resolve, reject) => {
      const onListening = (): void => {
        cleanup();
        resolve();
      };
      const onError = (error: Error): void => {
        cleanup();
        reject(error);
      };
      const cleanup = (): void => {
        server.off("listening", onListening);
        server.off("error", onError);
      };
      server.once("listening", onListening);
      server.once("error", onError);
    });
  }

  private handleConnection(socket: WebSocket, expectedTokenHash: Buffer): void {
    const connectionId = this.nextConnectionId;
    this.nextConnectionId += 1;
    const connection = new WebSocketConnection({
      id: connectionId,
      socket,
      expectedTokenHash,
      requestHandler: this.options.requestHandler,
      logger: this.logger,
      maxMessageBytes: this.maxPayloadBytes,
      maxBinaryBytes: this.maxBinaryBytes,
      maxBufferedEventBytes: this.maxEventBufferBytes,
      maxCriticalEventQueueBytes: this.maxCriticalEventQueueBytes,
      maxCriticalEventQueueEvents: this.maxCriticalEventQueueEvents,
      authTimeoutMs: this.authTimeoutMs,
      onClosed: (closed) => {
        this.connections.delete(closed.id);
        this.logger.info("connection_closed", { connectionId: closed.id });
      },
    });
    this.connections.set(connectionId, connection);
    this.logger.info("connection_opened", { connectionId });
  }

  private checkHeartbeats(): void {
    for (const connection of [...this.connections.values()]) {
      if (!connection.isAlive) {
        this.logger.warn("connection_heartbeat_timeout", { connectionId: connection.id });
        connection.terminate();
        continue;
      }
      connection.markAwaitingPong();
      connection.ping();
    }
  }
}
