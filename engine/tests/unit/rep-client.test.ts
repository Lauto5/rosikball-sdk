import { afterEach, describe, expect, it, vi } from "vitest";

import { RepClient, type RepClientOptions, type RepClientSocket } from "../../src/client/index.js";
import type { RepRequest } from "../../src/protocol/rep/index.js";

class FakeSocket implements RepClientSocket {
  public readyState = 0;
  public authOk = true;
  public readonly sent: RepRequest[] = [];
  private readonly handlers = new Map<string, Set<(...args: unknown[]) => void>>();

  public send(data: string): void {
    const message = JSON.parse(data) as { type?: string };
    if (message.type === "REQUEST") this.sent.push(message as RepRequest);
    if (message.type === "AUTH") {
      queueMicrotask(() => {
        this.receive(
          this.authOk
            ? { protocol: "REP", version: 1, type: "AUTH_RESULT", ok: true }
            : {
                protocol: "REP",
                version: 1,
                type: "AUTH_RESULT",
                ok: false,
                error: { code: "UNAUTHORIZED", message: "Invalid token." },
              },
        );
      });
    }
  }

  public close(code = 1000, reason = ""): void {
    this.readyState = 3;
    queueMicrotask(() => this.emit("close", code, reason));
  }

  public on(event: string, listener: (...args: unknown[]) => void): this {
    let group = this.handlers.get(event);
    if (!group) {
      group = new Set();
      this.handlers.set(event, group);
    }
    group.add(listener);
    return this;
  }

  public open(): void {
    this.readyState = 1;
    this.emit("open");
  }

  public receive(message: unknown): void {
    this.emit("message", JSON.stringify(message));
  }

  private emit(event: string, ...args: unknown[]): void {
    for (const listener of this.handlers.get(event) ?? []) listener(...args);
  }
}

const clients: RepClient[] = [];

function createClient(extra: Partial<RepClientOptions> = {}, authOk = true) {
  let socket: FakeSocket | null = null;
  const client = new RepClient({
    url: "ws://127.0.0.1:1",
    token: "token",
    requestTimeoutMs: 1_000,
    ...extra,
    socketFactory: () => {
      const next = new FakeSocket();
      next.authOk = authOk;
      socket = next;
      queueMicrotask(() => next.open());
      return next;
    },
  });
  clients.push(client);
  return {
    client,
    get socket(): FakeSocket {
      if (!socket) throw new Error("Socket not created");
      return socket;
    },
  };
}

afterEach(async () => {
  await Promise.all(clients.splice(0).map((client) => client.disconnect().catch(() => undefined)));
});

describe("RepClient", () => {
  it("correlates out-of-order responses by id", async () => {
    const context = createClient();
    await context.client.connect();

    const first = context.client.request<string>("first");
    const second = context.client.request<string>("second");
    expect(context.socket.sent).toHaveLength(2);

    const [firstRequest, secondRequest] = context.socket.sent;
    context.socket.receive({
      protocol: "REP",
      version: 1,
      type: "RESPONSE",
      id: secondRequest.id,
      ok: true,
      result: "B",
    });
    context.socket.receive({
      protocol: "REP",
      version: 1,
      type: "RESPONSE",
      id: firstRequest.id,
      ok: true,
      result: "A",
    });

    await expect(first).resolves.toBe("A");
    await expect(second).resolves.toBe("B");
  });

  it("rejects requests that time out", async () => {
    const { client } = createClient();
    await client.connect();
    await expect(client.request("slow", undefined, { timeoutMs: 10 })).rejects.toMatchObject({
      code: "REQUEST_TIMEOUT",
    });
  });

  it("rejects pending requests on disconnect", async () => {
    const { client } = createClient();
    await client.connect();
    const pending = client.request("pending", undefined, { timeoutMs: 10_000 });
    await client.disconnect();
    await expect(pending).rejects.toMatchObject({ code: "CONNECTION_CLOSED" });
    expect(client.connected).toBe(false);
  });

  it("dispatches events and reports sequence gaps", async () => {
    const gap = vi.fn();
    const context = createClient({ onSequenceGap: gap });
    await context.client.connect();
    const listener = vi.fn();
    context.client.on("room.playerJoin", listener);

    context.socket.receive({
      protocol: "REP",
      version: 1,
      type: "EVENT",
      sequence: 0,
      timestamp: 1,
      event: "room.playerJoin",
      data: { id: "p1" },
    });
    context.socket.receive({
      protocol: "REP",
      version: 1,
      type: "EVENT",
      sequence: 2,
      timestamp: 2,
      event: "room.playerJoin",
      data: { id: "p2" },
    });

    expect(listener).toHaveBeenCalledTimes(2);
    expect(gap).toHaveBeenCalledWith(1, 2);
    expect(context.client.lastEventSequence).toBe(2);
  });

  it("fails to connect with a bad token", async () => {
    const { client } = createClient({ token: "bad" }, false);
    await expect(client.connect()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});
