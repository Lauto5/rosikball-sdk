import type { RawData, WebSocket } from "ws";

import {
  REP_PROTOCOL,
  REP_VERSION,
  RepError,
  createRepAuthResult,
  createRepErrorResponse,
  parseRepJson,
  parseRepServerIncoming,
  serializeRepMessage,
  decodeRepBinaryFrame,
  encodeRepBinaryFrame,
  parseTransferMeta,
  verifyTransfer,
  type RepBinaryResponse,
  type RepBinaryFrame,
  type RepAuthResult,
  type RepErrorCode,
  type RepEvent,
  type RepRequest,
  type RepResponse,
} from "../../protocol/rep/index.js";
import type { RepRequestHandler } from "../../application/index.js";
import { classifyRepEvent, type RepEventDeliveryClass } from "./eventPolicy.js";
import type { RepLogger } from "./logger.js";
import { verifyRepToken } from "./token.js";

export const DEFAULT_MAX_EVENT_BUFFERED_BYTES = 1024 * 1024;
export const DEFAULT_MAX_CRITICAL_EVENT_QUEUE_BYTES = 1024 * 1024;
export const DEFAULT_MAX_CRITICAL_EVENT_QUEUE_EVENTS = 1024;
export const REP_EVENT_OVERFLOW_CLOSE_CODE = 1013;

export interface WebSocketConnectionOptions {
  id: number;
  socket: WebSocket;
  /** SHA-256 of the engine token. The raw token is never retained. */
  expectedTokenHash: Buffer;
  requestHandler: RepRequestHandler;
  logger: RepLogger;
  maxMessageBytes: number;
  maxBinaryBytes: number;
  /** Buffer events once the socket has this many bytes queued for delivery. */
  maxBufferedEventBytes?: number;
  /** Bound for serialized critical events waiting for socket capacity. */
  maxCriticalEventQueueBytes?: number;
  /** Bound for the number of critical events waiting for socket capacity. */
  maxCriticalEventQueueEvents?: number;
  authTimeoutMs: number;
  onClosed: (connection: WebSocketConnection) => void;
}

export interface RepConnectionBackpressureStats {
  eventsSent: number;
  eventsDroppedNormal: number;
  eventsDroppedHighFrequency: number;
  eventsDroppedTotal: number;
  criticalEventsQueued: number;
  criticalEventsSent: number;
  criticalEventsPending: number;
  criticalQueueMaxEvents: number;
  criticalQueueMaxBytes: number;
  criticalQueueBytesPending: number;
  backpressureDisconnects: number;
  criticalOverflowDisconnects: number;
  bufferedAmount: number;
  sequence: number;
}

interface QueuedCriticalEvent {
  serialized: string;
  bytes: number;
}

/**
 * One authenticated client connection. It owns authentication state, request
 * correlation and the per-connection event sequence.
 */
export class WebSocketConnection {
  public readonly id: number;
  public readonly socket: WebSocket;

  private readonly expectedTokenHash: Buffer;
  private readonly requestHandler: RepRequestHandler;
  private readonly logger: RepLogger;
  private readonly maxMessageBytes: number;
  private readonly maxBinaryBytes: number;
  private readonly maxBufferedEventBytes: number;
  private readonly maxCriticalEventQueueBytes: number;
  private readonly maxCriticalEventQueueEvents: number;
  private readonly onClosed: (connection: WebSocketConnection) => void;
  private readonly authTimer: NodeJS.Timeout;
  private authenticated = false;
  private closed = false;
  private nextSequence = 0;
  private keepAlive = true;
  private droppedEventCount = 0;
  private droppedNormalCount = 0;
  private droppedHighFrequencyCount = 0;
  private sentEventCount = 0;
  private queuedCriticalCount = 0;
  private sentCriticalCount = 0;
  private queueMaxEvents = 0;
  private queueMaxBytes = 0;
  private backpressureDisconnectCount = 0;
  private criticalOverflowDisconnectCount = 0;
  private readonly criticalQueue: QueuedCriticalEvent[] = [];
  private criticalQueueBytes = 0;
  private flushingCriticalQueue = false;

  public constructor(options: WebSocketConnectionOptions) {
    this.id = options.id;
    this.socket = options.socket;
    this.expectedTokenHash = options.expectedTokenHash;
    this.requestHandler = options.requestHandler;
    this.logger = options.logger;
    this.maxMessageBytes = options.maxMessageBytes;
    this.maxBinaryBytes = options.maxBinaryBytes;
    this.maxBufferedEventBytes =
      options.maxBufferedEventBytes ?? DEFAULT_MAX_EVENT_BUFFERED_BYTES;
    this.maxCriticalEventQueueBytes =
      options.maxCriticalEventQueueBytes ?? DEFAULT_MAX_CRITICAL_EVENT_QUEUE_BYTES;
    this.maxCriticalEventQueueEvents =
      options.maxCriticalEventQueueEvents ?? DEFAULT_MAX_CRITICAL_EVENT_QUEUE_EVENTS;
    this.onClosed = options.onClosed;

    this.authTimer = setTimeout(() => {
      if (this.authenticated) return;
      this.logger.warn("connection_rejected", { connectionId: this.id, reason: "AUTH_TIMEOUT" });
      this.close(1008, "Authentication timeout.", "UNAUTHORIZED");
    }, options.authTimeoutMs);
    this.authTimer.unref?.();

    this.socket.on("message", (data, isBinary) => {
      this.keepAlive = true;
      this.handleMessage(data, isBinary);
    });
    this.socket.on("pong", () => {
      this.keepAlive = true;
    });
    this.socket.on("close", () => {
      this.cleanup();
    });
    this.socket.on("error", (error) => {
      this.logger.warn("socket_error", { connectionId: this.id, error: error.message });
    });
  }

  public get isAuthenticated(): boolean {
    return this.authenticated;
  }

  public get isAlive(): boolean {
    return this.keepAlive;
  }

  public markAwaitingPong(): void {
    this.keepAlive = false;
  }

  public ping(): void {
    try {
      this.socket.ping();
    } catch {
      this.terminate();
    }
  }

  /** Number of events discarded because the client was slow. */
  public get droppedEvents(): number {
    return this.droppedEventCount;
  }

  public getBackpressureStats(): RepConnectionBackpressureStats {
    return {
      eventsSent: this.sentEventCount,
      eventsDroppedNormal: this.droppedNormalCount,
      eventsDroppedHighFrequency: this.droppedHighFrequencyCount,
      eventsDroppedTotal: this.droppedEventCount,
      criticalEventsQueued: this.queuedCriticalCount,
      criticalEventsSent: this.sentCriticalCount,
      criticalEventsPending: this.criticalQueue.length,
      criticalQueueMaxEvents: this.queueMaxEvents,
      criticalQueueMaxBytes: this.queueMaxBytes,
      criticalQueueBytesPending: this.criticalQueueBytes,
      backpressureDisconnects: this.backpressureDisconnectCount,
      criticalOverflowDisconnects: this.criticalOverflowDisconnectCount,
      bufferedAmount: this.socket.bufferedAmount,
      sequence: this.nextSequence,
    };
  }

  public sendEvent(event: string, data: unknown): void {
    if (!this.authenticated || this.closed) return;

    // The sequence advances for every accepted event attempt, including events
    // discarded under backpressure. A consumer can therefore observe a gap and
    // invalidate state instead of assuming that no event was lost.
    const sequence = this.nextSequence;
    this.nextSequence += 1;
    const delivery = classifyRepEvent(event);

    if (delivery !== "critical" && this.isSaturated()) {
      this.recordDroppedEvent(delivery);
      return;
    }

    const message: RepEvent = {
      protocol: REP_PROTOCOL,
      version: REP_VERSION,
      type: "EVENT",
      sequence,
      timestamp: Date.now(),
      event,
      data,
    };

    if (delivery !== "critical") {
      this.flushCriticalQueue();
      this.sendEventMessage(serializeRepMessage(message));
      return;
    }

    const serialized = serializeRepMessage(message);
    if (this.criticalQueue.length > 0 || this.isSaturated()) {
      this.enqueueCriticalEvent(serialized);
      return;
    }
    this.sentCriticalCount += 1;
    this.sendEventMessage(serialized);
  }

  public close(code = 1000, reason = "Closing connection.", errorCode?: RepErrorCode): void {
    if (this.closed) return;
    if (errorCode && !this.authenticated) {
      this.send(createRepAuthResult(false, new RepError(errorCode, reason).toPayload()));
    }
    try {
      this.socket.close(code, reason);
    } catch {
      this.terminate();
    }
  }

  public terminate(): void {
    if (this.closed) return;
    try {
      this.socket.terminate();
    } catch {
      this.cleanup();
    }
  }

  private handleMessage(data: RawData, isBinary: boolean): void {
    if (this.closed) return;
    if (isBinary) {
      void this.handleBinaryMessage(data);
      return;
    }

    const text = typeof data === "string" ? data : data.toString("utf8");
    if (Buffer.byteLength(text, "utf8") > this.maxMessageBytes) {
      this.logger.warn("protocol_error", { connectionId: this.id, code: "MESSAGE_TOO_LARGE" });
      this.close(1009, "Message is too large.");
      return;
    }

    const parsed = parseRepJson(text);
    if (!parsed.ok) {
      this.logger.warn("protocol_error", { connectionId: this.id, code: parsed.error.code });
      if (!this.authenticated) this.close(1007, parsed.error.message, parsed.error.code);
      else this.close(1007, parsed.error.message);
      return;
    }

    const incoming = parseRepServerIncoming(parsed.message);
    if (!incoming.ok) {
      this.logger.warn("protocol_error", {
        connectionId: this.id,
        code: incoming.error.code,
        ...(incoming.id ? { requestId: incoming.id } : {}),
      });
      if (!this.authenticated) {
        this.close(1008, incoming.error.message, incoming.error.code);
        return;
      }
      if (incoming.id) {
        this.send(createRepErrorResponse(incoming.id, incoming.error.toPayload()));
      } else {
        this.close(1007, incoming.error.message);
      }
      return;
    }

    if (incoming.message.type === "AUTH") {
      this.handleAuth(incoming.message.token);
      return;
    }

    if (!this.authenticated) {
      this.logger.warn("connection_rejected", { connectionId: this.id, reason: "AUTH_REQUIRED" });
      this.send(
        createRepErrorResponse(
          incoming.message.id,
          new RepError("AUTH_REQUIRED", "Authenticate before sending requests.").toPayload(),
        ),
      );
      this.close(1008, "Authentication required.");
      return;
    }

    void this.handleRequest(incoming.message);
  }

  private async handleBinaryMessage(data: RawData): Promise<void> {
    let frame: RepBinaryFrame;
    try {
      frame = decodeRepBinaryFrame(
        typeof data === "string" ? Buffer.from(data) : Buffer.from(data as Buffer),
      );
    } catch (error) {
      this.logger.warn("protocol_error", {
        connectionId: this.id,
        code: error instanceof RepError ? error.code : "INVALID_MESSAGE",
      });
      this.close(1007, error instanceof Error ? error.message : "Invalid binary frame.");
      return;
    }

    if (frame.payload.byteLength > this.maxBinaryBytes) {
      this.logger.warn("protocol_error", { connectionId: this.id, code: "PAYLOAD_TOO_LARGE" });
      this.close(1009, "Binary payload is too large.");
      return;
    }

    const parsed = parseRepServerIncoming(frame.header);
    if (!parsed.ok || parsed.message.type !== "REQUEST") {
      const id = parsed.ok ? undefined : parsed.id;
      if (id) {
        this.send(createRepErrorResponse(
          id,
          new RepError(
            parsed.ok ? "INVALID_MESSAGE" : parsed.error.code,
            parsed.ok ? "Binary frames must carry a REQUEST." : parsed.error.message,
          ).toPayload(),
        ));
      } else {
        this.close(1007, parsed.ok ? "Invalid binary request." : parsed.error.message);
      }
      return;
    }

    if (!this.authenticated) {
      this.logger.warn("connection_rejected", { connectionId: this.id, reason: "AUTH_REQUIRED" });
      this.send(
        createRepErrorResponse(
          parsed.message.id,
          new RepError("AUTH_REQUIRED", "Authenticate before sending requests.").toPayload(),
        ),
      );
      this.close(1008, "Authentication required.");
      return;
    }

    const request = parsed.message;
    if (request.method !== "room.saveReplay" && request.method !== "room.stopRecording") {
      this.send(
        createRepErrorResponse(
          request.id,
          new RepError("INVALID_MESSAGE", "This method does not use a binary transfer.").toPayload(),
        ),
      );
      return;
    }

    const transfer = parseTransferMeta((frame.header as Record<string, unknown>).transfer);
    if (request.method === "room.saveReplay") {
      if (!transfer) {
        this.send(
          createRepErrorResponse(
            request.id,
            new RepError("INVALID_TRANSFER", "A replay upload needs transfer metadata.").toPayload(),
          ),
        );
        return;
      }
      try {
        verifyTransfer(transfer, frame.payload);
      } catch (error) {
        this.send(
          createRepErrorResponse(
            request.id,
            error instanceof RepError
              ? error.toPayload()
              : new RepError("INVALID_TRANSFER", "The replay upload is invalid.").toPayload(),
          ),
        );
        return;
      }
      if (
        typeof request.params !== "object" ||
        request.params === null ||
        Array.isArray(request.params)
      ) {
        this.send(
          createRepErrorResponse(
            request.id,
            new RepError("INVALID_PARAMS", "Replay metadata must be an object.").toPayload(),
          ),
        );
        return;
      }
      request.params = { ...request.params, bytes: frame.payload };
    } else if (frame.payload.byteLength !== 0 || transfer) {
      this.send(
        createRepErrorResponse(
          request.id,
          new RepError("INVALID_TRANSFER", "A recording download takes no upload payload.").toPayload(),
        ),
      );
      return;
    }

    await this.handleRequest(request);
  }

  private handleAuth(token: string): void {
    if (this.authenticated) {
      this.logger.warn("protocol_error", { connectionId: this.id, code: "INVALID_MESSAGE" });
      this.close(1008, "The connection is already authenticated.");
      return;
    }

    if (!verifyRepToken(token, this.expectedTokenHash)) {
      this.logger.warn("connection_rejected", { connectionId: this.id, reason: "UNAUTHORIZED" });
      this.send(createRepAuthResult(false, new RepError("UNAUTHORIZED", "Invalid authentication token.").toPayload()));
      this.close(1008, "Unauthorized.");
      return;
    }

    this.authenticated = true;
    clearTimeout(this.authTimer);
    this.send(createRepAuthResult(true));
    this.logger.info("client_authenticated", { connectionId: this.id });
  }

  private async handleRequest(request: RepRequest): Promise<void> {
    this.logger.info("request_received", {
      connectionId: this.id,
      requestId: request.id,
      method: request.method,
    });
    const response = await this.requestHandler.handle(request);
    if ("binary" in response) {
      const binary = response.binary;
      const { binary: _binary, ...header } = response as RepBinaryResponse;
      try {
        this.socket.send(
          encodeRepBinaryFrame(
            {
              ...header,
              transfer: { id: binary.id, size: binary.size, sha256: binary.sha256 },
            },
            binary.bytes,
          ),
        );
      } catch (error) {
        this.logger.warn("send_failed", {
          connectionId: this.id,
          error: error instanceof Error ? error.message : "Unknown send error",
        });
      }
      return;
    }
    this.send(response);
  }

  private send(message: RepResponse | RepAuthResult | RepEvent): void {
    if (this.closed) return;
    try {
      this.socket.send(serializeRepMessage(message));
    } catch (error) {
      this.logger.warn("send_failed", {
        connectionId: this.id,
        error: error instanceof Error ? error.message : "Unknown send error",
      });
    }
  }

  private isSaturated(): boolean {
    return this.socket.bufferedAmount >= this.maxBufferedEventBytes;
  }

  private recordDroppedEvent(delivery: RepEventDeliveryClass): void {
    this.droppedEventCount += 1;
    if (delivery === "high-frequency") this.droppedHighFrequencyCount += 1;
    else this.droppedNormalCount += 1;

    if (this.droppedEventCount === 1) {
      this.logger.warn("event_backpressure", {
        connectionId: this.id,
        bufferedAmount: this.socket.bufferedAmount,
        maxBufferedEventBytes: this.maxBufferedEventBytes,
        delivery,
      });
    }
  }

  private enqueueCriticalEvent(serialized: string): void {
    const bytes = Buffer.byteLength(serialized, "utf8");
    if (
      this.criticalQueue.length >= this.maxCriticalEventQueueEvents ||
      this.criticalQueueBytes + bytes > this.maxCriticalEventQueueBytes
    ) {
      this.criticalOverflowDisconnectCount += 1;
      this.backpressureDisconnectCount += 1;
      this.logger.warn("event_backpressure_disconnect", {
        connectionId: this.id,
        reason: "CRITICAL_QUEUE_OVERFLOW",
        bufferedAmount: this.socket.bufferedAmount,
        pendingEvents: this.criticalQueue.length,
        pendingBytes: this.criticalQueueBytes,
        maxCriticalEventQueueEvents: this.maxCriticalEventQueueEvents,
        maxCriticalEventQueueBytes: this.maxCriticalEventQueueBytes,
      });
      this.criticalQueue.length = 0;
      this.criticalQueueBytes = 0;
      this.close(REP_EVENT_OVERFLOW_CLOSE_CODE, "Event backpressure overflow.");
      return;
    }

    this.queuedCriticalCount += 1;
    this.criticalQueue.push({ serialized, bytes });
    this.criticalQueueBytes += bytes;
    this.queueMaxEvents = Math.max(this.queueMaxEvents, this.criticalQueue.length);
    this.queueMaxBytes = Math.max(this.queueMaxBytes, this.criticalQueueBytes);
    this.flushCriticalQueue();
  }

  private flushCriticalQueue(): void {
    if (this.flushingCriticalQueue || this.closed || !this.authenticated) return;
    this.flushingCriticalQueue = true;
    try {
      while (this.criticalQueue.length > 0 && !this.isSaturated()) {
        const next = this.criticalQueue.shift();
        if (!next) break;
        this.criticalQueueBytes -= next.bytes;
        this.sentCriticalCount += 1;
        this.sendEventMessage(next.serialized);
      }
    } finally {
      this.flushingCriticalQueue = false;
    }
  }

  private sendEventMessage(serialized: string): void {
    if (this.closed) return;
    try {
      this.socket.send(serialized, (error?: Error) => {
        if (error) {
          this.logger.warn("send_failed", {
            connectionId: this.id,
            error: error.message,
          });
          return;
        }
        this.flushCriticalQueue();
      });
      this.sentEventCount += 1;
    } catch (error) {
      this.logger.warn("send_failed", {
        connectionId: this.id,
        error: error instanceof Error ? error.message : "Unknown send error",
      });
    }
  }

  private cleanup(): void {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.authTimer);
    this.criticalQueue.length = 0;
    this.criticalQueueBytes = 0;
    this.onClosed(this);
  }
}

