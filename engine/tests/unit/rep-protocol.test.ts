import { describe, expect, it } from "vitest";

import {
  REP_PROTOCOL,
  REP_VERSION,
  createRepErrorResponse,
  createRepResponse,
  parseRepClientIncoming,
  parseRepJson,
  parseRepServerIncoming,
  serializeRepMessage,
} from "../../src/protocol/rep/index.js";

describe("REP protocol", () => {
  it("accepts a valid request and preserves the correlation id", () => {
    const parsed = parseRepServerIncoming({
      protocol: "REP",
      version: 1,
      type: "REQUEST",
      id: "req-1",
      method: "engine.ping",
    });

    expect(parsed.ok).toBe(true);
    if (parsed.ok && parsed.message.type === "REQUEST") {
      expect(parsed.message.id).toBe("req-1");
      expect(parsed.message.method).toBe("engine.ping");
    }
  });

  it("rejects unsupported versions with a stable code", () => {
    const parsed = parseRepServerIncoming({
      protocol: "REP",
      version: 99,
      type: "REQUEST",
      id: "req-1",
      method: "engine.ping",
    });

    expect(parsed.ok).toBe(false);
    if (!parsed.ok) {
      expect(parsed.error.code).toBe("UNSUPPORTED_VERSION");
      expect(parsed.id).toBe("req-1");
    }
  });

  it("rejects malformed requests", () => {
    expect(parseRepServerIncoming(null).ok).toBe(false);
    expect(parseRepServerIncoming({ protocol: "OTHER", version: 1, type: "REQUEST" }).ok).toBe(false);
    expect(parseRepServerIncoming({ protocol: "REP", version: 1, type: "RESPONSE", id: "x" }).ok).toBe(false);
    expect(
      parseRepServerIncoming({ protocol: "REP", version: 1, type: "REQUEST", id: "", method: "engine.ping" }).ok,
    ).toBe(false);
    expect(
      parseRepServerIncoming({ protocol: "REP", version: 1, type: "REQUEST", id: "x", method: "bad method" }).ok,
    ).toBe(false);
  });

  it("validates AUTH messages and token shape", () => {
    const ok = parseRepServerIncoming({ protocol: "REP", version: 1, type: "AUTH", token: "secret" });
    expect(ok.ok).toBe(true);
    const bad = parseRepServerIncoming({ protocol: "REP", version: 1, type: "AUTH", token: 12 });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error.code).toBe("UNAUTHORIZED");
  });

  it("parses server responses and events", () => {
    const response = parseRepClientIncoming(
      createRepResponse("abc", { state: "READY" }),
    );
    expect(response.ok).toBe(true);

    const failure = parseRepClientIncoming(
      createRepErrorResponse("abc", { code: "ROOM_NOT_FOUND", message: "No room." }),
    );
    expect(failure.ok).toBe(true);

    const event = parseRepClientIncoming({
      protocol: REP_PROTOCOL,
      version: REP_VERSION,
      type: "EVENT",
      sequence: 0,
      timestamp: Date.now(),
      event: "room.playerJoin",
      data: { id: "p1" },
    });
    expect(event.ok).toBe(true);
  });

  it("rejects invalid JSON without throwing", () => {
    const parsed = parseRepJson("{not-json");
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.error.code).toBe("INVALID_MESSAGE");
  });

  it("serializes messages as valid JSON", () => {
    const text = serializeRepMessage(createRepResponse("id", { pong: true }));
    expect(JSON.parse(text)).toMatchObject({ protocol: "REP", version: 1, type: "RESPONSE", id: "id", ok: true });
  });
});
