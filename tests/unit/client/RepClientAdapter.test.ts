import type { EngineBootstrapInfo } from "../../../src/application/ports/EngineBootstrapInfo.js";
import type { RepClientOptions, RepEventListener } from "@rosikball/engine/client";
import { describe, expect, it, vi } from "vitest";

import {
  RepClientAdapter,
  type RepClientLike,
} from "../../../src/client/RepClientAdapter";
import { EngineConnectionError, EngineRequestError } from "../../../src/domain/errors/SdkError";

const BOOTSTRAP: EngineBootstrapInfo = {
  host: "127.0.0.1",
  port: 9999,
  token: "token-0123456789abcdef",
  protocolVersion: 1,
};

class FakeClient implements RepClientLike {
  public readonly options: RepClientOptions;
  public connectError: Error | null = null;
  public disconnectError: Error | null = null;
  public requestResult: unknown = { ok: true };
  public requestError: unknown = null;
  public connectCalls = 0;
  public disconnectCalls = 0;
  public readonly handlers = new Map<string, (data: unknown) => void>();
  public readonly disconnectHandlers: Array<(error: Error) => void> = [];

  public constructor(options: RepClientOptions) {
    this.options = options;
  }

  public async connect(): Promise<void> {
    this.connectCalls += 1;
    if (this.connectError) throw this.connectError;
  }

  public async request<T = unknown>(): Promise<T> {
    if (this.requestError) throw this.requestError;
    return this.requestResult as T;
  }

  public async requestBinary(): Promise<Uint8Array> {
    if (this.requestError) throw this.requestError;
    return new Uint8Array([1, 2, 3]);
  }

  public async requestWithBytes<T = unknown>(): Promise<T> {
    if (this.requestError) throw this.requestError;
    return this.requestResult as T;
  }

  public on<T = unknown>(event: string, listener: RepEventListener<T>): () => void {
    this.handlers.set(event, (data) => listener(data as T, { sequence: 0, timestamp: 0, event }));
    return () => this.handlers.delete(event);
  }

  public async disconnect(): Promise<void> {
    this.disconnectCalls += 1;
    this.options.onConnectionClosed?.(new Error("closed during disconnect") as never);
    if (this.disconnectError) throw this.disconnectError;
  }

  public emit(event: string, data: unknown): void {
    this.handlers.get(event)?.(data);
  }
}

function setup() {
  let client: FakeClient | null = null;
  const adapter = new RepClientAdapter({
    clientFactory: (options) => {
      client = new FakeClient(options);
      return client;
    },
  });
  return {
    adapter,
    get client(): FakeClient {
      if (!client) throw new Error("Client not created");
      return client;
    },
  };
}

describe("RepClientAdapter", () => {
  it("connects with the loopback URL and authentication token", async () => {
    const context = setup();
    await context.adapter.connect(BOOTSTRAP);

    expect(context.client.options.url).toBe("ws://127.0.0.1:9999");
    expect(context.client.options.token).toBe(BOOTSTRAP.token);
    expect(context.client.connectCalls).toBe(1);
  });

  it("translates connection failures", async () => {
    const adapter = new RepClientAdapter({
      clientFactory: (options) => {
        const client = new FakeClient(options);
        client.connectError = new Error("refused");
        return client;
      },
    });
    await expect(adapter.connect(BOOTSTRAP)).rejects.toBeInstanceOf(EngineConnectionError);
  });

  it("translates request failures preserving the REP code", async () => {
    const context = setup();
    await context.adapter.connect(BOOTSTRAP);
    context.client.requestError = { code: "ROOM_ALREADY_EXISTS", message: "exists" };

    await expect(context.adapter.request("room.create", {})).rejects.toMatchObject({
      code: "ENGINE_REQUEST",
      repCode: "ROOM_ALREADY_EXISTS",
    } satisfies Partial<EngineRequestError>);
  });

  it("forwards REP events to SDK listeners", async () => {
    const context = setup();
    await context.adapter.connect(BOOTSTRAP);
    const listener = vi.fn();
    context.adapter.on("room.playerJoin", listener);

    context.client.emit("room.playerJoin", { id: "p1" });
    expect(listener).toHaveBeenCalledWith({ id: "p1" });
  });

  it("reports unexpected connection loss but not an intentional disconnect", async () => {
    const context = setup();
    await context.adapter.connect(BOOTSTRAP);
    const listener = vi.fn();
    context.adapter.onDisconnect(listener);

    context.client.options.onConnectionClosed?.(new Error("network") as never);
    expect(listener).toHaveBeenCalledTimes(1);

    await context.adapter.disconnect();
    expect(context.client.disconnectCalls).toBe(1);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
