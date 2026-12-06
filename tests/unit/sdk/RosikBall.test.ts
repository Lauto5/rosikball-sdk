import { afterEach, describe, expect, it, vi } from "vitest";

import {
  EngineConnectionError,
  EngineRequestError,
  EngineStartupError,
  InvalidRoomConfigError,
  PlayerNotFoundError,
  RoomClosedError,
  RoomCreationError,
  RoomOperationError,
  SdkStateError,
  UnsupportedOperationError,
} from "../../../src/domain/errors/SdkError";
import { RosikBall } from "../../../src/sdk/RosikBall";
import { FakeConnection, FakeProcessManager, PLAYER } from "./fakes";

const instances: RosikBall[] = [];

function createSdk() {
  const processManager = new FakeProcessManager();
  const connection = new FakeConnection();
  const sdk = new RosikBall({}, { processManager, connection });
  instances.push(sdk);
  return { sdk, processManager, connection };
}

afterEach(async () => {
  await Promise.all(instances.splice(0).map((sdk) => sdk.close().catch(() => undefined)));
});

describe("RosikBall", () => {
  it("starts the engine, connects REP and creates a room", async () => {
    const { sdk, processManager, connection } = createSdk();

    const room = await sdk.createRoom({ name: "  My room  ", maxPlayers: 16 });

    expect(processManager.startCalls).toBe(1);
    expect(connection.connectCalls).toBe(1);
    expect(connection.connectInfo?.port).toBe(12345);
    expect(connection.methods()).toEqual(["engine.getStatus", "room.create"]);
    expect(connection.requests[1]?.params).toEqual({ roomName: "My room", maxPlayers: 16 });
    expect(room.link).toBe("http://localhost/?join=ABC123");
    expect(sdk.state).toBe("RUNNING");
  });

  it("shares the in-flight creation between concurrent calls", async () => {
    const { sdk, processManager, connection } = createSdk();
    let release: () => void = () => undefined;
    processManager.startGate = new Promise<void>((resolve) => {
      release = resolve;
    });

    const first = sdk.createRoom({ name: "Shared" });
    const second = sdk.createRoom({ name: "Shared" });
    expect(first).toBe(second);
    release();
    const room = await first;

    expect(processManager.startCalls).toBe(1);
    expect(connection.methods().filter((method) => method === "room.create")).toHaveLength(1);
    await expect(sdk.createRoom({ name: "Second" })).rejects.toBeInstanceOf(SdkStateError);
    expect(room).toBe(await second);
  });

  it("validates the room configuration before starting the engine", async () => {
    const { sdk, processManager } = createSdk();
    await expect(sdk.createRoom({ name: "" })).rejects.toBeInstanceOf(InvalidRoomConfigError);
    expect(processManager.startCalls).toBe(0);
    expect(sdk.state).toBe("IDLE");
  });

  it("cleans up and fails when the REP connection cannot be established", async () => {
    const { sdk, processManager, connection } = createSdk();
    connection.connectError = new EngineConnectionError("boom");

    await expect(sdk.createRoom({ name: "Room" })).rejects.toBeInstanceOf(EngineConnectionError);
    expect(sdk.state).toBe("FAILED");
    expect(processManager.stopCalls).toBe(1);
    expect(connection.disconnectCalls).toBe(1);
  });

  it("cleans up and fails when the engine cannot start", async () => {
    const { sdk, processManager, connection } = createSdk();
    processManager.startError = new EngineStartupError("no engine");

    await expect(sdk.createRoom({ name: "Room" })).rejects.toMatchObject({ code: "ENGINE_STARTUP" });
    expect(connection.connectCalls).toBe(0);
    expect(sdk.state).toBe("FAILED");
  });

  it("closes idempotently and releases resources once", async () => {
    const { sdk, processManager, connection } = createSdk();
    await sdk.createRoom({ name: "Room" });

    const first = sdk.close();
    const second = sdk.close();
    expect(first).toBe(second);
    await first;

    expect(sdk.state).toBe("STOPPED");
    expect(connection.disconnectCalls).toBe(1);
    expect(processManager.stopCalls).toBe(1);
    await sdk.close();
    expect(connection.disconnectCalls).toBe(1);
    await expect(sdk.createRoom({ name: "Again" })).rejects.toBeInstanceOf(SdkStateError);
  });

  it("marks the SDK failed and closes the room when the engine exits", async () => {
    const { sdk, processManager } = createSdk();
    const room = await sdk.createRoom({ name: "Room" });

    processManager.emitExit({ code: 1, signal: null });
    await vi.waitFor(() => expect(sdk.state).toBe("FAILED"));

    await expect(room.getInfo()).rejects.toBeInstanceOf(RoomClosedError);
    await sdk.close();
    expect(sdk.state).toBe("STOPPED");
  });

  it("maps REP events to typed room events", async () => {
    const { sdk, connection } = createSdk();
    const room = await sdk.createRoom({ name: "Room" });
    const joins: string[] = [];
    const leaves: Array<string | undefined> = [];
    const starts: Array<string | null> = [];

    room.on("playerJoin", (player) => joins.push(player.name));
    room.on("playerLeave", (event) => leaves.push(event.reason));
    room.on("gameStart", (event) => starts.push(event.player?.name ?? null));

    connection.emit("room.playerJoin", PLAYER);
    connection.emit("room.playerLeave", { player: PLAYER, reason: "quit" });
    connection.emit("room.gameStart", { player: PLAYER });

    expect(joins).toEqual(["Alice"]);
    expect(leaves).toEqual(["quit"]);
    expect(starts).toEqual(["Alice"]);
  });

  it("isolates listener failures and supports unsubscribe", async () => {
    const { sdk, connection } = createSdk();
    const room = await sdk.createRoom({ name: "Room" });
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const received: string[] = [];

    room.on("playerJoin", () => {
      throw new Error("listener failure");
    });
    const unsubscribe = room.on("playerJoin", (player) => received.push(player.name));
    connection.emit("room.playerJoin", PLAYER);
    unsubscribe();
    connection.emit("room.playerJoin", PLAYER);

    expect(received).toEqual(["Alice"]);
    expect(errorSpy).toHaveBeenCalledTimes(2);
    errorSpy.mockRestore();
  });

  it("translates REP room.create failures into public errors", async () => {
    const { sdk, connection } = createSdk();
    connection.setResponse("room.create", () => {
      throw new EngineRequestError("exists", { repCode: "ROOM_ALREADY_EXISTS" });
    });
    await expect(sdk.createRoom({ name: "Room" })).rejects.toBeInstanceOf(RoomCreationError);

    const second = createSdk();
    second.connection.setResponse("room.create", () => {
      throw new EngineRequestError("invalid", { repCode: "INVALID_PARAMS" });
    });
    await expect(second.sdk.createRoom({ name: "Room" })).rejects.toBeInstanceOf(InvalidRoomConfigError);
  });

  it("queries room info and players with validated snapshots", async () => {
    const { sdk, connection } = createSdk();
    const room = await sdk.createRoom({ name: "Room" });
    connection.setResponse("room.getPlayers", () => [PLAYER]);

    await expect(room.getInfo()).resolves.toMatchObject({ roomCode: "ABC123", playerCount: 0 });
    await expect(room.getPlayers()).resolves.toEqual([PLAYER]);
  });

  it("sends room control operations with validated params", async () => {
    const { sdk, connection } = createSdk();
    const room = await sdk.createRoom({ name: "Room" });

    await expect(room.sendAnnouncement("Welcome", "p1", { color: "#ffd166", bold: true })).resolves.toBe(
      true,
    );
    await expect(room.sendChat("Hello")).resolves.toBe(true);
    await expect(room.setPlayerTeam("p1", "blue")).resolves.toBe(true);
    await expect(room.setPlayerAdmin("p1", true)).resolves.toBe(true);
    await expect(room.kickPlayer("p1", "spam", true)).resolves.toBe(true);
    await expect(room.clearBan("p1")).resolves.toBe(true);
    await expect(room.startGame()).resolves.toBe(true);
    await expect(room.stopGame()).resolves.toBe(true);
    await expect(room.pauseGame(false, "Host")).resolves.toBe(true);
    await expect(room.setTimeLimit(5)).resolves.toBe(true);
    await expect(room.setScoreLimit(3)).resolves.toBe(true);

    expect(connection.requests.slice(-11).map((request) => [request.method, request.params])).toEqual([
      ["room.sendAnnouncement", { message: "Welcome", targetId: "p1", options: { color: "#ffd166", bold: true } }],
      ["room.sendChat", { message: "Hello" }],
      ["room.setPlayerTeam", { playerId: "p1", team: "blue" }],
      ["room.setPlayerAdmin", { playerId: "p1", admin: true }],
      ["room.kickPlayer", { playerId: "p1", reason: "spam", ban: true }],
      ["room.clearBan", { playerId: "p1" }],
      ["room.startGame", undefined],
      ["room.stopGame", undefined],
      ["room.pauseGame", { paused: false, by: "Host" }],
      ["room.setTimeLimit", { minutes: 5 }],
      ["room.setScoreLimit", { goals: 3 }],
    ]);

    connection.setResponse("room.pauseGame", () => ({ queued: false }));
    await expect(room.pauseGame(true)).resolves.toBe(false);
  });

  it("translates room control errors into public errors", async () => {
    const { sdk, connection } = createSdk();
    const room = await sdk.createRoom({ name: "Room" });

    connection.setResponse("room.setPlayerTeam", () => {
      throw new EngineRequestError("missing", { repCode: "PLAYER_NOT_FOUND" });
    });
    const missing = room.setPlayerTeam("ghost", "red");
    await expect(missing).rejects.toBeInstanceOf(PlayerNotFoundError);
    await expect(missing).rejects.toMatchObject({ code: "PLAYER_NOT_FOUND", playerId: "ghost" });

    connection.setResponse("room.startGame", () => {
      throw new EngineRequestError("rejected", { repCode: "ROOM_ACTION_REJECTED" });
    });
    await expect(room.startGame()).rejects.toBeInstanceOf(RoomOperationError);

    connection.setResponse("room.stopGame", () => {
      throw new EngineRequestError("unsupported", { repCode: "UNSUPPORTED_OPERATION" });
    });
    await expect(room.stopGame()).rejects.toBeInstanceOf(UnsupportedOperationError);
  });

  it("maps additional host events to typed room events", async () => {
    const { sdk, connection } = createSdk();
    const room = await sdk.createRoom({ name: "Room" });
    const teamChanges: Array<string> = [];
    const adminChanges: Array<boolean> = [];
    const pauses: Array<string | null> = [];
    const unpauses: Array<string | null> = [];

    room.on("playerTeamChange", (event) => teamChanges.push(event.byPlayer?.name ?? "host"));
    room.on("playerAdminChange", (event) => adminChanges.push(event.player.admin));
    room.on("gamePause", (event) => pauses.push(event.player?.name ?? null));
    room.on("gameUnpause", (event) => unpauses.push(event.player?.name ?? null));

    connection.emit("room.playerTeamChange", { player: PLAYER, byPlayer: null });
    connection.emit("room.playerAdminChange", { player: { ...PLAYER, admin: true }, byPlayer: PLAYER });
    connection.emit("room.gamePause", { player: PLAYER });
    connection.emit("room.gameUnpause", { player: null });

    expect(teamChanges).toEqual(["host"]);
    expect(adminChanges).toEqual([true]);
    expect(pauses).toEqual(["Alice"]);
    expect(unpauses).toEqual([null]);
  });

  it("closes the room and reuses the engine for the next room", async () => {
    const { sdk, processManager, connection } = createSdk();
    const room = await sdk.createRoom({ name: "Room" });
    await room.close();

    expect(sdk.state).toBe("READY");
    expect(connection.methods()).toContain("room.close");
    await expect(room.getPlayers()).rejects.toBeInstanceOf(RoomClosedError);

    const second = await sdk.createRoom({ name: "Second room" });
    expect(second).not.toBe(room);
    expect(sdk.state).toBe("RUNNING");
    expect(processManager.startCalls).toBe(1);
    expect(connection.connectCalls).toBe(1);
    expect(connection.methods().filter((method) => method === "room.create")).toHaveLength(2);
  });

  it("waits for the host to publish the room link", async () => {
    const { sdk, connection } = createSdk();
    let infoCalls = 0;
    connection.setResponse("room.create", () => ({
      roomCode: "ABC123",
      roomLink: null,
      gameRunning: false,
      playerCount: 0,
    }));
    connection.setResponse("room.getInfo", () => {
      infoCalls += 1;
      return {
        roomCode: "ABC123",
        roomLink: infoCalls >= 2 ? "http://localhost/?join=ABC123" : null,
        gameRunning: false,
        playerCount: 0,
      };
    });

    const room = await sdk.createRoom({ name: "Room" });
    expect(room.link).toBe("http://localhost/?join=ABC123");
    expect(infoCalls).toBe(2);
  }, 5_000);
});
