import { createHash, randomUUID } from "node:crypto";
import WebSocket from "ws";

import {
  REP_PROTOCOL,
  REP_VERSION,
  RepError,
  parseRepClientIncoming,
  serializeRepMessage,
  decodeRepBinaryFrame,
  encodeRepBinaryFrame,
  parseTransferMeta,
  verifyTransfer,
  MAX_REPLAY_BYTES,
  type RepTransferMeta,
  type RepEvent,
  type RepErrorCode,
  type RepErrorPayload,
  type RepRequest,
} from "../protocol/rep/index.js";

const SOCKET_OPEN = 1;
const DEFAULT_REQUEST_TIMEOUT_MS = 15_000;
const DEFAULT_CONNECT_TIMEOUT_MS = 15_000;
const DEFAULT_CLOSE_TIMEOUT_MS = 2_000;
const DEFAULT_BINARY_TIMEOUT_MS = 60_000;

export interface RepClientSocket {
  readyState: number;
  send(data: string | Uint8Array): void;
  close(code?: number, reason?: string): void;
  terminate?(): void;
  on(event: string, listener: (...args: unknown[]) => void): unknown;
}

export type RepClientSocketFactory = (url: string) => RepClientSocket;

export interface RepClientOptions {
  url: string;
  token: string;
  requestTimeoutMs?: number;
  connectTimeoutMs?: number;
  socketFactory?: RepClientSocketFactory;
  onSequenceGap?: (expected: number, received: number) => void;
  onProtocolError?: (error: RepError) => void;
  onConnectionClosed?: (error: RepError) => void;
}

export interface RepEventMeta {
  sequence: number;
  timestamp: number;
  event: string;
}

export type RepEventListener<T = unknown> = (data: T, meta: RepEventMeta) => void;

export interface RepRequestOptions {
  timeoutMs?: number;
  signal?: AbortSignal;
}

function defaultSocketFactory(url: string): RepClientSocket {
  return new WebSocket(url) as unknown as RepClientSocket;
}

function readText(data: unknown): string {
  if (typeof data === "string") return data;
  if (data instanceof ArrayBuffer) return new TextDecoder().decode(data);
  if (data instanceof Uint8Array) return new TextDecoder().decode(data);
  if (Array.isArray(data)) {
    return data.map((part) => (part instanceof Uint8Array ? new TextDecoder().decode(part) : String(part))).join("");
  }
  return "";
}

interface PendingRequest {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timer: NodeJS.Timeout;
  cleanup?: () => void;
}

interface PendingAuth {
  resolve: () => void;
  reject: (error: Error) => void;
  timer: NodeJS.Timeout;
}

/**
 * Isomorphic-friendly REP client. It only depends on the REP wire contract and
 * a small WebSocket surface, so the public SDK can reuse it later with a
 * browser or Bun WebSocket by injecting `socketFactory`.
 */
export class RepClient {
  private readonly options: RepClientOptions;
  private readonly factory: RepClientSocketFactory;
  private readonly requestTimeoutMs: number;
  private readonly connectTimeoutMs: number;
  private readonly pending = new Map<string, PendingRequest>();
  private readonly listeners = new Map<string, Set<RepEventListener>>();
  private readonly anyListeners = new Set<RepEventListener>();

  private socket: RepClientSocket | null = null;
  private pendingAuth: PendingAuth | null = null;
  private connectedFlag = false;
  private lastSequence: number | null = null;

  public constructor(options: RepClientOptions) {
    this.options = options;
    this.factory = options.socketFactory ?? defaultSocketFactory;
    this.requestTimeoutMs = options.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
    this.connectTimeoutMs = options.connectTimeoutMs ?? DEFAULT_CONNECT_TIMEOUT_MS;
  }

  public get connected(): boolean {
    return this.connectedFlag;
  }

  public get lastEventSequence(): number | null {
    return this.lastSequence;
  }

  public async connect(): Promise<void> {
    if (this.socket) throw new RepError("PROTOCOL_ERROR", "The REP client is already connected or connecting.");
    this.lastSequence = null;
    const socket = this.factory(this.options.url);
    this.socket = socket;

    try {
      await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.failAuth(new RepError("REQUEST_TIMEOUT", "Timed out while connecting to the REP server."));
      }, this.connectTimeoutMs);
      timer.unref?.();
      this.pendingAuth = {
        resolve: () => {
          clearTimeout(timer);
          this.pendingAuth = null;
          resolve();
        },
        reject: (error) => {
          clearTimeout(timer);
          this.pendingAuth = null;
          reject(error);
        },
        timer,
      };

        socket.on("open", () => {
          try {
            socket.send(
              serializeRepMessage({
                protocol: REP_PROTOCOL,
                version: REP_VERSION,
                type: "AUTH",
                token: this.options.token,
              }),
            );
          } catch (error) {
            this.failAuth(
              new RepError("CONNECTION_CLOSED", "Failed to send the authentication handshake.", { cause: error }),
            );
          }
        });
        socket.on("message", (data, isBinary) => this.handleMessage(data, isBinary === true));
        socket.on("close", (code, reason) => this.handleClose(code, reason));
        socket.on("error", (error) => this.handleSocketError(error));
      });
    } catch (error) {
      try {
        socket.close();
      } catch {
        // The socket may already be closed.
      }
      this.socket = null;
      this.connectedFlag = false;
      this.handleClosed(
        error instanceof RepError ? error : new RepError("CONNECTION_CLOSED", "Failed to connect.", { cause: error }),
      );
      throw error;
    }

    this.connectedFlag = true;
  }

  public request<T = unknown>(
    method: string,
    params?: unknown,
    options: RepRequestOptions = {},
  ): Promise<T> {
    if (!this.connectedFlag || !this.socket) {
      return Promise.reject(new RepError("NOT_CONNECTED", "The REP client is not connected."));
    }

    const id = randomUUID();
    const timeoutMs = options.timeoutMs ?? this.requestTimeoutMs;
    const request: RepRequest = {
      protocol: REP_PROTOCOL,
      version: REP_VERSION,
      type: "REQUEST",
      id,
      method,
      ...(params !== undefined ? { params } : {}),
    };

    if (options.signal?.aborted) {
      return Promise.reject(new RepError("TRANSFER_ABORTED", `REP request "${method}" was aborted.`));
    }

    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new RepError("REQUEST_TIMEOUT", `REP request "${method}" timed out after ${timeoutMs} ms.`));
      }, timeoutMs);
      timer.unref?.();
      const onAbort = options.signal
        ? () => {
            clearTimeout(timer);
            this.pending.delete(id);
            reject(new RepError("TRANSFER_ABORTED", `REP request "${method}" was aborted.`));
          }
        : undefined;
      options.signal?.addEventListener("abort", onAbort!, { once: true });

      this.pending.set(id, {
        resolve: (value) => resolve(value as T),
        reject,
        timer,
        ...(onAbort
          ? { cleanup: () => options.signal?.removeEventListener("abort", onAbort) }
          : {}),
      });

      try {
        this.socket?.send(serializeRepMessage(request));
      } catch (error) {
        clearTimeout(timer);
        this.pending.delete(id);
        options.signal?.removeEventListener("abort", onAbort!);
        reject(new RepError("CONNECTION_CLOSED", "Failed to send the REP request.", { cause: error }));
      }
    });
  }

  /** Sends a binary REP request and resolves the raw response bytes. */
  public requestBinary(
    method: string,
    params?: unknown,
    options: RepRequestOptions = {},
  ): Promise<Uint8Array> {
    return this.sendBinaryRequest(method, params, undefined, options) as Promise<Uint8Array>;
  }

  /** Sends a binary upload and resolves the normal JSON action result. */
  public requestWithBytes<T = unknown>(
    method: string,
    params: unknown,
    bytes: Uint8Array,
    options: RepRequestOptions = {},
  ): Promise<T> {
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_REPLAY_BYTES) {
      return Promise.reject(
        new RepError("INVALID_TRANSFER", "Binary uploads must contain 1 byte to 16 MB."),
      );
    }
    return this.sendBinaryRequest(method, params, bytes, options) as Promise<T>;
  }

  private sendBinaryRequest(
    method: string,
    params: unknown,
    bytes: Uint8Array | undefined,
    options: RepRequestOptions,
  ): Promise<unknown> {
    if (!this.connectedFlag || !this.socket) {
      return Promise.reject(new RepError("NOT_CONNECTED", "The REP client is not connected."));
    }
    if (options.signal?.aborted) {
      return Promise.reject(new RepError("TRANSFER_ABORTED", `REP request "${method}" was aborted.`));
    }

    const id = randomUUID();
    const timeoutMs = options.timeoutMs ?? Math.max(this.requestTimeoutMs, DEFAULT_BINARY_TIMEOUT_MS);
    const transfer: RepTransferMeta | undefined = bytes
      ? {
          id,
          size: bytes.byteLength,
          sha256: createHash("sha256").update(bytes).digest("hex"),
        }
      : undefined;
    const request: RepRequest & { transfer?: RepTransferMeta } = {
      protocol: REP_PROTOCOL,
      version: REP_VERSION,
      type: "REQUEST",
      id,
      method,
      ...(params !== undefined ? { params } : {}),
      ...(transfer ? { transfer } : {}),
    };

    return new Promise<unknown>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new RepError("REQUEST_TIMEOUT", `REP request "${method}" timed out after ${timeoutMs} ms.`));
      }, timeoutMs);
      timer.unref?.();
      const onAbort = options.signal
        ? () => {
            clearTimeout(timer);
            this.pending.delete(id);
            reject(new RepError("TRANSFER_ABORTED", `REP request "${method}" was aborted.`));
          }
        : undefined;
      options.signal?.addEventListener("abort", onAbort!, { once: true });

      this.pending.set(id, {
        resolve,
        reject,
        timer,
        ...(onAbort
          ? { cleanup: () => options.signal?.removeEventListener("abort", onAbort) }
          : {}),
      });

      try {
        this.socket?.send(encodeRepBinaryFrame(request, bytes ?? new Uint8Array()));
      } catch (error) {
        clearTimeout(timer);
        this.pending.delete(id);
        options.signal?.removeEventListener("abort", onAbort!);
        reject(new RepError("CONNECTION_CLOSED", "Failed to send the REP request.", { cause: error }));
      }
    });
  }

  public on<T = unknown>(event: string, listener: RepEventListener<T>): () => void {
    let group = this.listeners.get(event);
    if (!group) {
      group = new Set();
      this.listeners.set(event, group);
    }
    group.add(listener as RepEventListener);
    return () => {
      group?.delete(listener as RepEventListener);
    };
  }

  public onAnyEvent<T = unknown>(listener: RepEventListener<T>): () => void {
    this.anyListeners.add(listener as RepEventListener);
    return () => {
      this.anyListeners.delete(listener as RepEventListener);
    };
  }

  public async disconnect(): Promise<void> {
    const socket = this.socket;
    if (!socket) return;
    this.connectedFlag = false;

    if (socket.readyState !== SOCKET_OPEN) {
      try {
        if (socket.terminate) socket.terminate();
        else socket.close();
      } catch {
        // The socket may already be closed.
      }
    } else {
      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => {
          socket.terminate?.();
          resolve();
        }, DEFAULT_CLOSE_TIMEOUT_MS);
        timer.unref?.();
        const listener = (): void => {
          clearTimeout(timer);
          resolve();
        };
        socket.on("close", listener);
        try {
          socket.close(1000, "Client disconnect.");
        } catch {
          clearTimeout(timer);
          resolve();
        }
      });
    }

    this.handleClosed(new RepError("CONNECTION_CLOSED", "The REP client disconnected."));
  }

  private handleMessage(data: unknown, isBinary = false): void {
    if (
      typeof data === "object" &&
      data !== null &&
      "data" in data &&
      (data as { data?: unknown }).data !== undefined
    ) {
      const eventData = (data as { data: unknown }).data;
      const looksBinary =
        isBinary ||
        eventData instanceof ArrayBuffer ||
        (typeof eventData === "object" && eventData !== null && !(eventData instanceof Uint8Array));
      this.handleMessage(eventData, looksBinary);
      return;
    }
    if (isBinary || data instanceof ArrayBuffer) {
      this.handleBinaryResponse(data);
      return;
    }
    let value: unknown;
    try {
      value = JSON.parse(readText(data)) as unknown;
    } catch (error) {
      this.options.onProtocolError?.(new RepError("INVALID_MESSAGE", "The server sent invalid JSON.", { cause: error }));
      return;
    }

    const parsed = parseRepClientIncoming(value);
    if (!parsed.ok) {
      this.options.onProtocolError?.(parsed.error);
      return;
    }

    const message = parsed.message;
    if (message.type === "AUTH_RESULT") {
      if (message.ok) this.pendingAuth?.resolve();
      else this.failAuth(this.toError(message.error));
      return;
    }

    if (message.type === "RESPONSE") {
      const pending = this.pending.get(message.id);
      if (!pending) return;
      this.pending.delete(message.id);
      clearTimeout(pending.timer);
      pending.cleanup?.();
      if (message.ok) pending.resolve(message.result);
      else pending.reject(this.toError(message.error));
      return;
    }

    this.handleEvent(message);
  }

  private handleBinaryResponse(data: unknown): void {
    let frame;
    try {
      const bytes =
        data instanceof ArrayBuffer
          ? Buffer.from(new Uint8Array(data))
          : Buffer.from(data as Uint8Array);
      frame = decodeRepBinaryFrame(bytes);
    } catch (error) {
      this.options.onProtocolError?.(
        error instanceof RepError
          ? error
          : new RepError("INVALID_MESSAGE", "The server sent an invalid binary frame.", { cause: error }),
      );
      return;
    }

    const parsed = parseRepClientIncoming(frame.header);
    if (!parsed.ok || parsed.message.type !== "RESPONSE") {
      this.options.onProtocolError?.(
        parsed.ok
          ? new RepError("INVALID_MESSAGE", "Binary frames must carry a RESPONSE.")
          : parsed.error,
      );
      return;
    }
    const response = parsed.message;
    const pending = this.pending.get(response.id);
    if (!pending) return;
    this.pending.delete(response.id);
    clearTimeout(pending.timer);
    pending.cleanup?.();
    if (!response.ok) {
      pending.reject(this.toError(response.error));
      return;
    }
    const transfer = parseTransferMeta(
      (frame.header as Record<string, unknown>).transfer,
    );
    try {
      if (!transfer) {
        throw new RepError("INVALID_TRANSFER", "The binary response has no transfer metadata.");
      }
      verifyTransfer(transfer, frame.payload);
    } catch (error) {
      pending.reject(
        error instanceof RepError
          ? error
          : new RepError("INVALID_TRANSFER", "The binary response failed validation."),
      );
      return;
    }
    pending.resolve(new Uint8Array(frame.payload));
  }

  private handleEvent(event: RepEvent): void {
    if (this.lastSequence !== null && event.sequence !== this.lastSequence + 1) {
      this.options.onSequenceGap?.(this.lastSequence + 1, event.sequence);
    }
    this.lastSequence = event.sequence;

    const meta: RepEventMeta = {
      sequence: event.sequence,
      timestamp: event.timestamp,
      event: event.event,
    };
    for (const listener of this.listeners.get(event.event) ?? []) {
      listener(event.data, meta);
    }
    for (const listener of this.anyListeners) {
      listener(event.data, meta);
    }
  }

  private handleClose(code: unknown, reason: unknown): void {
    const suffix = typeof reason === "string" && reason.length > 0 ? ` ${reason}` : "";
    this.handleClosed(
      new RepError("CONNECTION_CLOSED", `The REP connection closed (code ${String(code)})${suffix}.`),
    );
  }

  private handleSocketError(error: unknown): void {
    const message = error instanceof Error ? error.message : "Unknown WebSocket error.";
    this.handleClosed(new RepError("CONNECTION_CLOSED", message, { cause: error }));
  }

  private handleClosed(error: RepError): void {
    if (!this.socket && !this.connectedFlag && !this.pendingAuth) return;
    this.socket = null;
    const wasConnected = this.connectedFlag;
    this.connectedFlag = false;
    this.failAuth(error);
    for (const [id, pending] of this.pending) {
      clearTimeout(pending.timer);
      pending.cleanup?.();
      pending.reject(error);
      this.pending.delete(id);
    }
    if (wasConnected) this.options.onConnectionClosed?.(error);
  }

  private failAuth(error: RepError): void {
    const auth = this.pendingAuth;
    if (!auth) return;
    this.pendingAuth = null;
    clearTimeout(auth.timer);
    auth.reject(error);
  }

  private toError(payload: RepErrorPayload | undefined): RepError {
    if (!payload) return new RepError("INTERNAL_ERROR", "The REP server returned an unknown error.");
    return new RepError(payload.code as RepErrorCode, payload.message, { details: payload.details });
  }
}
