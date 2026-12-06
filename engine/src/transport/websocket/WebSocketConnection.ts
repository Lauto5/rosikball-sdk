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
  type RepAuthResult,
  type RepErrorCode,
  type RepEvent,
  type RepRequest,
  type RepResponse,
} from "../../protocol/rep/index.js";
import type { RepRequestHandler } from "../../application/index.js";
import type { RepLogger } from "./logger.js";
import { verifyRepToken } from "./token.js";

export interface WebSocketConnectionOptions {
  id: number;
  socket: WebSocket;
  /** SHA-256 of the engine token. The raw token is never retained. */
  expectedTokenHash: Buffer;
  requestHandler: RepRequestHandler;
  logger: RepLogger;
  maxMessageBytes: number;
  authTimeoutMs: number;
  onClosed: (connection: WebSocketConnection) => void;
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
  private readonly onClosed: (connection: WebSocketConnection) => void;
  private readonly authTimer: NodeJS.Timeout;
  private authenticated = false;
  private closed = false;
  private nextSequence = 0;
  private keepAlive = true;

  public constructor(options: WebSocketConnectionOptions) {
    this.id = options.id;
    this.socket = options.socket;
    this.expectedTokenHash = options.expectedTokenHash;
    this.requestHandler = options.requestHandler;
    this.logger = options.logger;
    this.maxMessageBytes = options.maxMessageBytes;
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

  public sendEvent(event: string, data: unknown): void {
    if (!this.authenticated || this.closed) return;
    const message: RepEvent = {
      protocol: REP_PROTOCOL,
      version: REP_VERSION,
      type: "EVENT",
      sequence: this.nextSequence,
      timestamp: Date.now(),
      event,
      data,
    };
    this.nextSequence += 1;
    this.send(message);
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
      this.logger.warn("protocol_error", { connectionId: this.id, code: "INVALID_MESSAGE" });
      this.close(1003, "Binary messages are not supported.");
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

  private cleanup(): void {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.authTimer);
    this.onClosed(this);
  }
}

