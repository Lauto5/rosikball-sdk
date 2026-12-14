import { RepClient, type RepClientOptions } from "@rosikball/engine/client";

import type { EngineBootstrapInfo } from "../application/ports/EngineBootstrapInfo.js";
import type { RepConnectionPort } from "../application/ports/RepConnectionPort.js";
import { EngineConnectionError, EngineRequestError } from "../domain/errors/SdkError.js";

export type RepClientLike = Pick<
  RepClient,
  "connect" | "request" | "requestBinary" | "requestWithBytes" | "on" | "disconnect"
>;

export interface RepClientAdapterOptions {
  requestTimeoutMs?: number;
  connectTimeoutMs?: number;
  clientFactory?: (options: RepClientOptions) => RepClientLike;
}

/**
 * Adapts the engine's REP client to the SDK port. Consumer code never sees REP
 * frames, socket errors or the authentication token.
 */
export class RepClientAdapter implements RepConnectionPort {
  private readonly requestTimeoutMs: number | undefined;
  private readonly connectTimeoutMs: number | undefined;
  private readonly clientFactory: (options: RepClientOptions) => RepClientLike;
  private readonly disconnectListeners = new Set<(error: Error) => void>();

  private client: RepClientLike | null = null;
  private disconnecting = false;

  public constructor(options: RepClientAdapterOptions = {}) {
    this.requestTimeoutMs = options.requestTimeoutMs;
    this.connectTimeoutMs = options.connectTimeoutMs;
    this.clientFactory =
      options.clientFactory ??
      ((clientOptions) => new RepClient(clientOptions));
  }

  public async connect(info: EngineBootstrapInfo): Promise<void> {
    if (this.client) throw new EngineConnectionError("The engine connection is already open.");
    this.disconnecting = false;
    const client = this.clientFactory({
      url: `ws://${info.host}:${info.port}`,
      token: info.token,
      ...(this.requestTimeoutMs !== undefined ? { requestTimeoutMs: this.requestTimeoutMs } : {}),
      ...(this.connectTimeoutMs !== undefined ? { connectTimeoutMs: this.connectTimeoutMs } : {}),
      onConnectionClosed: (error) => {
        if (this.disconnecting) return;
        for (const listener of [...this.disconnectListeners]) {
          try {
            listener(error);
          } catch {
            // Listener failures must not break connection cleanup.
          }
        }
      },
    });
    this.client = client;
    try {
      await client.connect();
    } catch (error) {
      this.client = null;
      throw new EngineConnectionError("Could not connect to the local engine.", { cause: error });
    }
  }

  public async request<T = unknown>(method: string, params?: unknown): Promise<T> {
    const client = this.client;
    if (!client) {
      throw new EngineConnectionError("The engine connection is not open.");
    }
    try {
      return await client.request<T>(method, params);
    } catch (error) {
      const repCode = readRepCode(error);
      throw new EngineRequestError(`The engine rejected the "${method}" request.`, {
        cause: error,
        repCode,
      });
    }
  }

  public async requestBinary(method: string, params?: unknown): Promise<Uint8Array> {
    const client = this.client;
    if (!client) {
      throw new EngineConnectionError("The engine connection is not open.");
    }
    try {
      return await client.requestBinary(method, params);
    } catch (error) {
      const repCode = readRepCode(error);
      throw new EngineRequestError(`The engine rejected the "${method}" request.`, {
        cause: error,
        repCode,
      });
    }
  }

  public async requestWithBytes<T = unknown>(
    method: string,
    params: unknown,
    bytes: Uint8Array,
  ): Promise<T> {
    const client = this.client;
    if (!client) {
      throw new EngineConnectionError("The engine connection is not open.");
    }
    try {
      return await client.requestWithBytes<T>(method, params, bytes);
    } catch (error) {
      const repCode = readRepCode(error);
      throw new EngineRequestError(`The engine rejected the "${method}" request.`, {
        cause: error,
        repCode,
      });
    }
  }

  public on(event: string, listener: (data: unknown) => void): () => void {
    if (!this.client) return () => undefined;
    return this.client.on(event, (data) => listener(data));
  }

  public onDisconnect(listener: (error: Error) => void): () => void {
    this.disconnectListeners.add(listener);
    return () => {
      this.disconnectListeners.delete(listener);
    };
  }

  public async disconnect(): Promise<void> {
    const client = this.client;
    if (!client) return;
    this.disconnecting = true;
    try {
      await client.disconnect();
    } finally {
      this.client = null;
      this.disconnecting = false;
    }
  }
}

function readRepCode(error: unknown): string | null {
  if (typeof error !== "object" || error === null) return null;
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" ? code : null;
}
