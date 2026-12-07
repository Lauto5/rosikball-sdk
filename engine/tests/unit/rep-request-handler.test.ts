import { describe, expect, it, vi } from "vitest";

import { RepRequestHandler } from "../../src/application/index.js";
import type { RepEngineOperations } from "../../src/application/index.js";
import type { PlayerSnapshot, RoomInfo } from "../../src/room/snapshots.js";
import type { RepRequest } from "../../src/protocol/rep/index.js";

function request(method: string, params?: unknown): RepRequest {
  return {
    protocol: "REP",
    version: 1,
    type: "REQUEST",
    id: `id-${method}`,
    method,
    ...(params !== undefined ? { params } : {}),
  };
}

function operations(overrides: Partial<RepEngineOperations> = {}): RepEngineOperations {
  const room: RoomInfo = {
    roomCode: "ABCDE",
    roomLink: "https://example.test/?join=ABCDE",
    gameRunning: false,
    playerCount: 1,
  };
  const players: PlayerSnapshot[] = [
    { id: "p1", name: "Player", team: "red", admin: true, owner: false, bot: false, verified: false },
  ];
  return {
    getStatus: () => ({
      state: "RUNNING",
      roomCreated: true,
      connected: true,
      runtime: "chromium",
      runtimeHealth: { runtime: "chromium", status: "READY", healthy: true, failureDetection: "guaranteed" },
    }),
    getRoomInfo: () => room,
    getPlayers: () => players,
    createRoom: vi.fn(async () => undefined),
    closeRoom: vi.fn(async () => undefined),
    sendAnnouncement: vi.fn(async () => ({ queued: true })),
    sendChat: vi.fn(async () => ({ queued: true })),
    setPlayerTeam: vi.fn(async () => ({ queued: true })),
    setPlayerAdmin: vi.fn(async () => ({ queued: true })),
    kickPlayer: vi.fn(async () => ({ queued: true })),
    clearBan: vi.fn(async () => ({ queued: true })),
    startGame: vi.fn(async () => ({ queued: true })),
    stopGame: vi.fn(async () => ({ queued: true })),
    pauseGame: vi.fn(async () => ({ queued: true })),
    setTimeLimit: vi.fn(async () => ({ queued: true })),
    setScoreLimit: vi.fn(async () => ({ queued: true })),
    ...overrides,
  };
}

describe("RepRequestHandler", () => {
  it("answers engine.ping", async () => {
    const response = await new RepRequestHandler(operations()).handle(request("engine.ping"));
    expect(response.ok).toBe(true);
    expect(response.result).toMatchObject({ pong: true });
  });

  it("returns engine status", async () => {
    const response = await new RepRequestHandler(operations()).handle(request("engine.getStatus"));
    expect(response.result).toEqual({
      state: "RUNNING",
      roomCreated: true,
      connected: true,
      runtime: "chromium",
      runtimeHealth: { runtime: "chromium", status: "READY", healthy: true, failureDetection: "guaranteed" },
    });
  });

  it("returns room info and player snapshots", async () => {
    const handler = new RepRequestHandler(operations());
    await expect(handler.handle(request("room.getInfo"))).resolves.toMatchObject({ ok: true });
    await expect(handler.handle(request("room.getPlayers"))).resolves.toMatchObject({
      ok: true,
      result: [expect.objectContaining({ id: "p1", name: "Player" })],
    });
  });

  it("creates a validated room and returns its real info", async () => {
    const roomRef: { room: RoomInfo | null } = { room: null };
    const createRoom = vi.fn(async () => {
      roomRef.room = {
        roomCode: "ABCDE",
        roomLink: "https://example.test/?join=ABCDE",
        gameRunning: false,
        playerCount: 0,
      };
    });
    const handler = new RepRequestHandler(
      operations({
        createRoom,
        getRoomInfo: () => roomRef.room,
        getPlayers: () => (roomRef.room ? [] : null),
      }),
    );
    const response = await handler.handle(
      request("room.create", { roomName: "Test room", maxPlayers: 16, public: false }),
    );
    expect(response.ok).toBe(true);
    expect(createRoom).toHaveBeenCalledWith({ roomName: "Test room", maxPlayers: 16, public: false });

    const duplicate = await handler.handle(request("room.create", { roomName: "Again" }));
    expect(duplicate.ok).toBe(false);
    expect(duplicate.error).toMatchObject({ code: "ROOM_ALREADY_EXISTS" });
  });

  it("rejects invalid room.create params", async () => {
    const handler = new RepRequestHandler(operations({ getRoomInfo: () => null, getPlayers: () => null }));
    const response = await handler.handle(request("room.create", { roomName: "", maxPlayers: 1 }));
    expect(response.ok).toBe(false);
    expect(response.error).toMatchObject({ code: "INVALID_PARAMS" });
  });

  it("returns ROOM_NOT_FOUND when there is no room", async () => {
    const handler = new RepRequestHandler(operations({ getRoomInfo: () => null, getPlayers: () => null }));
    const response = await handler.handle(request("room.getInfo"));
    expect(response.ok).toBe(false);
    expect(response.error).toMatchObject({ code: "ROOM_NOT_FOUND" });
  });

  it("closes the room idempotently", async () => {
    const closeRoom = vi.fn(async () => undefined);
    const handler = new RepRequestHandler(operations({ closeRoom }));
    expect((await handler.handle(request("room.close"))).result).toEqual({ closed: true });
    expect(closeRoom).toHaveBeenCalledTimes(1);

    const empty = new RepRequestHandler(operations({ getRoomInfo: () => null, closeRoom }));
    expect((await empty.handle(request("room.close"))).result).toEqual({ closed: false });
    expect(closeRoom).toHaveBeenCalledTimes(1);
  });

  it("dispatches validated room control operations", async () => {
    const sendAnnouncement = vi.fn(async () => ({ queued: true }));
    const setPlayerTeam = vi.fn(async () => ({ queued: true }));
    const setPlayerAdmin = vi.fn(async () => ({ queued: true }));
    const kickPlayer = vi.fn(async () => ({ queued: true }));
    const clearBan = vi.fn(async () => ({ queued: true }));
    const startGame = vi.fn(async () => ({ queued: true }));
    const stopGame = vi.fn(async () => ({ queued: true }));
    const pauseGame = vi.fn(async () => ({ queued: false }));
    const setTimeLimit = vi.fn(async () => ({ queued: true }));
    const setScoreLimit = vi.fn(async () => ({ queued: true }));
    const handler = new RepRequestHandler(
      operations({
        sendAnnouncement,
        setPlayerTeam,
        setPlayerAdmin,
        kickPlayer,
        clearBan,
        startGame,
        stopGame,
        pauseGame,
        setTimeLimit,
        setScoreLimit,
      }),
    );

    await expect(
      handler.handle(
        request("room.sendAnnouncement", {
          message: "Welcome",
          targetId: "p1",
          options: { color: "#ffd166", bold: true, type: "info", line: false },
        }),
      ),
    ).resolves.toMatchObject({ ok: true, result: { queued: true } });
    expect(sendAnnouncement).toHaveBeenCalledWith({
      message: "Welcome",
      targetId: "p1",
      options: { color: "#ffd166", bold: true, type: "info", line: false },
    });

    await expect(
      handler.handle(request("room.setPlayerTeam", { playerId: "p1", team: "blue" })),
    ).resolves.toMatchObject({ ok: true, result: { queued: true } });
    await expect(
      handler.handle(request("room.setPlayerAdmin", { playerId: "p1", admin: false })),
    ).resolves.toMatchObject({ ok: true });
    await expect(
      handler.handle(request("room.kickPlayer", { playerId: "p1", reason: "spam", ban: true })),
    ).resolves.toMatchObject({ ok: true });
    await expect(handler.handle(request("room.clearBan", { playerId: "p1" }))).resolves.toMatchObject({
      ok: true,
    });
    await expect(handler.handle(request("room.startGame"))).resolves.toMatchObject({ ok: true });
    await expect(handler.handle(request("room.stopGame", {}))).resolves.toMatchObject({ ok: true });
    await expect(
      handler.handle(request("room.pauseGame", { paused: false, by: "Host" })),
    ).resolves.toEqual(expect.objectContaining({ ok: true, result: { queued: false } }));
    await expect(handler.handle(request("room.setTimeLimit", { minutes: 5 }))).resolves.toMatchObject({
      ok: true,
    });
    await expect(handler.handle(request("room.setScoreLimit", { goals: 3 }))).resolves.toMatchObject({
      ok: true,
    });
  });

  it("rejects invalid room control parameters", async () => {
    const handler = new RepRequestHandler(operations());
    const cases: Array<[string, unknown]> = [
      ["room.sendAnnouncement", { message: "" }],
      ["room.sendAnnouncement", { message: "Hi", options: { type: "fatal" } }],
      ["room.sendChat", { message: "Hi", targetId: "" }],
      ["room.setPlayerTeam", { playerId: "p1", team: "green" }],
      ["room.setPlayerAdmin", { playerId: "p1", admin: "yes" }],
      ["room.kickPlayer", { playerId: "p1", reason: "x".repeat(101) }],
      ["room.pauseGame", { paused: "yes" }],
      ["room.setTimeLimit", { minutes: 100 }],
      ["room.setScoreLimit", { goals: 1.5 }],
      ["room.startGame", { extra: true }],
    ];

    for (const [method, params] of cases) {
      const response = await handler.handle(request(method, params));
      expect(response.ok).toBe(false);
      expect(response.error).toMatchObject({ code: "INVALID_PARAMS" });
    }
  });

  it("rejects unknown methods", async () => {
    const response = await new RepRequestHandler(operations()).handle(request("engine.unknown"));
    expect(response.ok).toBe(false);
    expect(response.error).toMatchObject({ code: "METHOD_NOT_FOUND" });
  });

  it("does not leak internal error details", async () => {
    const handler = new RepRequestHandler(
      operations({
        getStatus: () => {
          throw new Error("sensitive stack trace");
        },
      }),
    );
    const response = await handler.handle(request("engine.getStatus"));
    expect(response.ok).toBe(false);
    expect(response.error).toEqual({
      code: "INTERNAL_ERROR",
      message: "The engine failed to process the request.",
    });
  });
});
