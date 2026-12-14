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
import { CollisionFlags, InputFlags } from "../../../src/domain/entities/RoomField";
import type { Vec3 } from "../../../src/domain/entities/Player";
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

  it("passes the full official room configuration to the engine", async () => {
    const { sdk, connection } = createSdk();
    await sdk.createRoom({
      roomName: "  Arena  ",
      maxPlayers: 12,
      password: "pw",
      public: false,
      field: "futsal",
      map: { name: "Custom" },
      timeLimit: 5,
      scoreLimit: 3,
      teamsLock: true,
      discord: "discord.gg/abc123",
      platforms: "web",
      league: true,
      admins: ["a1"],
      playerName: "Host",
      noPlayer: true,
    });

    expect(connection.requests.find((request) => request.method === "room.create")?.params).toEqual({
      roomName: "Arena",
      maxPlayers: 12,
      password: "pw",
      public: false,
      field: "futsal",
      map: { name: "Custom" },
      timeLimit: 5,
      scoreLimit: 3,
      teamsLock: true,
      discord: "discord.gg/abc123",
      platforms: "web",
      league: true,
      admins: ["a1"],
      playerName: "Host",
      noPlayer: true,
    });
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
    await expect(
      sdk.createRoom({ name: "Room", discord: "not-a-link" }),
    ).rejects.toBeInstanceOf(InvalidRoomConfigError);
    await expect(
      sdk.createRoom({ name: "Room", field: "moon" }),
    ).rejects.toBeInstanceOf(InvalidRoomConfigError);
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
    await expect(room.isGameRunning()).resolves.toBe(false);
    connection.setResponse("room.getInfo", () => ({
      roomCode: "ABC123",
      roomLink: null,
      gameRunning: true,
      playerCount: 1,
    }));
    await expect(room.isGameRunning()).resolves.toBe(true);
    connection.setResponse("room.getInfo", () => ({
      roomCode: "ABC123",
      roomLink: null,
      gameRunning: false,
      playerCount: 0,
    }));
    const players = await room.getPlayers();
    expect(players).toHaveLength(1);
    expect(players[0]).toMatchObject(PLAYER);
  });

  it("sends room control operations with validated params", async () => {
    const { sdk, connection } = createSdk();
    const room = await sdk.createRoom({ name: "Room" });

    await expect(room.sendAnnouncement("Welcome", "p1", { color: "#ffd166", bold: true })).resolves.toBe(
      true,
    );
    await expect(room.sendChat("Hello")).resolves.toBe(true);
    await expect(
      room.sendAnnouncement("Server restart", null, { type: "warning", line: false }),
    ).resolves.toBe(true);
    await expect(room.sendChat("Hi Ana", "p1")).resolves.toBe(true);
    await expect(room.playSound("whistle")).resolves.toBe(true);
    await expect(
      room.playSound("horn", "p1", { volume: 1.5, pitch: 0.75 }),
    ).resolves.toBe(true);
    await expect(room.setPlayerTeam("p1", "blue")).resolves.toBe(true);
    await expect(room.setPlayerAdmin("p1", true)).resolves.toBe(true);
    await expect(room.kickPlayer("p1", "spam", true)).resolves.toBe(true);
    await expect(room.clearBan("p1")).resolves.toBe(true);
    await expect(room.startGame()).resolves.toBe(true);
    await expect(room.stopGame()).resolves.toBe(true);
    await expect(room.pauseGame(false, "Host")).resolves.toBe(true);
    await expect(room.setTimeLimit(5)).resolves.toBe(true);
    await expect(room.setScoreLimit(3)).resolves.toBe(true);

    expect(connection.requests.slice(-15).map((request) => [request.method, request.params])).toEqual([
      ["room.sendAnnouncement", { message: "Welcome", targetId: "p1", options: { color: "#ffd166", bold: true } }],
      ["room.sendChat", { message: "Hello" }],
      ["room.sendAnnouncement", { message: "Server restart", targetId: null, options: { type: "warning", line: false } }],
      ["room.sendChat", { message: "Hi Ana", targetId: "p1" }],
      ["room.playSound", { name: "whistle" }],
      ["room.playSound", { name: "horn", target: "p1", volume: 1.5, pitch: 0.75 }],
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

  it("accepts legacy numeric teams, flags and physical property aliases", async () => {
    const { sdk, connection } = createSdk();
    const room = await sdk.createRoom({ name: "Room" });

    await expect(room.setPlayerTeam("p1", 0)).resolves.toBe(true);
    await expect(room.setPlayerTeam("p1", 1)).resolves.toBe(true);
    await expect(room.setPlayerTeam("p1", 2)).resolves.toBe(true);
    await expect(room.setTeamColors(1, 45, 0xffffff, [0xff0000, 0x00ff00])).resolves.toBe(true);
    await expect(room.setTeamColors(2, 90, 0x000000, [0x0000ff])).resolves.toBe(true);
    await expect(room.setDiscProperties(0, {
      radius: 0.3,
      bounce: 0.4,
      bCoeff: 0.5,
      mass: 2,
      invMass: 0.5,
      damping: 0.1,
      gravity: 10,
      xgravity: 0,
      zgravity: 0,
      cGroup: 258,
      cMask: 63,
      color: 0xff0000,
      hidden: false,
    })).resolves.toBe(true);

    expect(connection.requests.filter((request) =>
      ["room.setPlayerTeam", "room.setTeamColors", "room.setDiscProperties"].includes(request.method),
    ).map((request) => [request.method, request.params])).toEqual([
      ["room.setPlayerTeam", { playerId: "p1", team: 0 }],
      ["room.setPlayerTeam", { playerId: "p1", team: 1 }],
      ["room.setPlayerTeam", { playerId: "p1", team: 2 }],
      ["room.setTeamColors", { team: "red", angle: 45, textColor: 0xffffff, colors: [0xff0000, 0x00ff00] }],
      ["room.setTeamColors", { team: "blue", angle: 90, textColor: 0, colors: [0x0000ff] }],
      ["room.setDiscProperties", {
        index: 0,
        props: {
          radius: 0.3, bounce: 0.4, bCoeff: 0.5, mass: 2, invMass: 0.5,
          damping: 0.1, gravity: 10, xgravity: 0, zgravity: 0,
          cGroup: 258, cMask: 63, color: 0xff0000, hidden: false,
        },
      }],
    ]);
    expect(CollisionFlags).toMatchObject({
      ball: 1, red: 2, blue: 4, redKO: 8, blueKO: 16, wall: 32,
      all: 63, kick: 64, score: 128, c0: 256, c1: 512, c2: 1024, c3: 2048,
    });
    expect(InputFlags).toEqual({
      up: 1, down: 2, left: 4, right: 8, kick: 16, jump: 32, use: 64,
    });
  });

  it("resolves getBallPosition by ball id and verifies the returned vector", async () => {
    const { sdk, connection } = createSdk();
    const room = await sdk.createRoom({ name: "Room" });

    connection.setResponse("room.getBallPosition", (params) => {
      const ballId = (params as { ballId?: string | null } | undefined)?.ballId;
      if (ballId === undefined) return { x: 1, y: 0, z: 2, extraHostProperty: "ignored" };
      if (ballId === "ball:1") return { x: 3, y: 0.5, z: 4 };
      if (ballId === "bad") return { id: 3 };
      return null;
    });

    const position: Vec3 | null = await room.getBallPosition();
    const selected: Vec3 | null = await room.getBallPosition("ball:1");
    expect(position).toEqual({ x: 1, y: 0, z: 2 });
    expect(selected).toEqual({ x: 3, y: 0.5, z: 4 });
    await expect(room.getBallPosition("missing")).resolves.toBeNull();
    await expect(room.getBallPosition("bad")).rejects.toBeInstanceOf(EngineRequestError);

    expect(connection.requests.slice(-4).map((request) => [request.method, request.params])).toEqual([
      ["room.getBallPosition", undefined],
      ["room.getBallPosition", { ballId: "ball:1" }],
      ["room.getBallPosition", { ballId: "missing" }],
      ["room.getBallPosition", { ballId: "bad" }],
    ]);
  });

  it("reads official room state and applies room settings", async () => {
    const { sdk, connection } = createSdk();
    const room = await sdk.createRoom({ name: "Room" });

    connection.setResponse("room.getPlayer", () => PLAYER);
    connection.setResponse("room.getPlayerBadges", () => [{ text: "MVP" }]);
    connection.setResponse("room.getScores", () => ({
      red: 1,
      blue: 2,
      time: 30,
      timeLimit: 180,
      scoreLimit: 3,
      overtime: false,
      phase: "playing",
      kickoffTeam: "red",
    }));
    connection.setResponse("room.getBallPosition", () => ({ x: 1, y: 0, z: 2 }));
    connection.setResponse("room.getTeamCaptain", () => "p1");
    connection.setResponse("room.getMap", () => ({ field: "futsal", name: "Arena", author: "Me" }));
    connection.setResponse("room.getPlatforms", () => "web");
    connection.setResponse("room.getLeague", () => true);
    connection.setResponse("room.getReclaimKey", () => "key");

    const player = await room.getPlayer("p1");
    expect(player).toMatchObject(PLAYER);
    await expect(room.getPlayerBadges("p1")).resolves.toEqual([{ text: "MVP" }]);
    await expect(room.getScores()).resolves.toMatchObject({ red: 1, blue: 2, kickoffTeam: "red" });
    await expect(room.getBallPosition()).resolves.toEqual({ x: 1, y: 0, z: 2 });
    await expect(room.getTeamCaptain("red")).resolves.toBe("p1");
    await expect(room.getMap()).resolves.toEqual({ field: "futsal", name: "Arena", author: "Me" });
    await expect(room.getScoreboard()).resolves.toEqual({ rows: [] });
    await expect(room.getPlatforms()).resolves.toBe("web");
    await expect(room.getLeague()).resolves.toBe(true);
    await expect(room.getReclaimKey()).resolves.toBe("key");

    await expect(room.playSound("horn", "blue", { volume: 0.5, pitch: 1.5, at: { x: 1, z: 2 } })).resolves.toBe(true);
    await expect(room.setRoomName("Arena")).resolves.toBe(true);
    await expect(room.setPublic(false)).resolves.toBe(true);
    await expect(room.setPassword("secret")).resolves.toBe(true);
    await expect(room.setMaxPlayers(8)).resolves.toBe(true);
    await expect(room.setDiscord("discord.gg/abc123")).resolves.toBe(true);
    await expect(room.setDiscord(null)).resolves.toBe(true);
    await expect(room.setPlatforms("web")).resolves.toBe(true);
    await expect(room.setLeague(true)).resolves.toBe(true);

    expect(connection.requests.slice(-9).map((request) => [request.method, request.params])).toEqual([
      ["room.playSound", { name: "horn", target: "blue", volume: 0.5, pitch: 1.5, at: { x: 1, z: 2 } }],
      ["room.setRoomName", { name: "Arena" }],
      ["room.setPublic", { enabled: false }],
      ["room.setPassword", { password: "secret" }],
      ["room.setMaxPlayers", { maxPlayers: 8 }],
      ["room.setDiscord", { link: "discord.gg/abc123" }],
      ["room.setDiscord", { link: "" }],
      ["room.setPlatforms", { platforms: "web" }],
      ["room.setLeague", { enabled: true }],
    ]);
  });

  it("manages players, suspensions, AFK and badges", async () => {
    const { sdk, connection } = createSdk();
    const room = await sdk.createRoom({ name: "Room" });

    connection.setResponse("room.getSuspensions", () => [
      { id: "p1", team: "red", seconds: 45 },
    ]);
    connection.setResponse("room.getPlayerEnergy", () => 42);
    connection.setResponse("room.getAfkSeconds", () => 60);

    await expect(room.clearBans()).resolves.toBe(true);
    await expect(room.reorderPlayers(["p1", "p2"], true)).resolves.toBe(true);
    await expect(room.mutePlayer("p1")).resolves.toBe(true);
    await expect(room.mutePlayer("p1", 5)).resolves.toBe(true);
    await expect(room.unmutePlayer("p1")).resolves.toBe(true);
    await expect(room.setPlayerAfk("p1", true)).resolves.toBe(true);
    await expect(room.setTeamCaptain("red", "p1")).resolves.toBe(true);
    await expect(room.setTeamCaptain("blue", null)).resolves.toBe(true);
    await expect(room.setRoomAdmins(["a1", "a2"])).resolves.toBe(true);
    await expect(room.setTeamsLock(true)).resolves.toBe(true);
    await expect(room.suspendPlayer("p1", 60)).resolves.toBe(true);
    await expect(room.suspendPlayer("p1", null)).resolves.toBe(true);
    await expect(room.setPlayerBadges("p1", [{ text: "MVP", bold: true }])).resolves.toBe(true);
    await expect(room.setPlayerBadges("p1", null)).resolves.toBe(true);
    await expect(room.setAfkSeconds(60)).resolves.toBe(true);
    await expect(room.setAfkSeconds(0)).resolves.toBe(true);
    await expect(room.setAfkSeconds(null)).resolves.toBe(true);
    await expect(room.setPlayerAfkPaused("p1", true)).resolves.toBe(true);
    await expect(room.setPlayerEnergy("p1", 50)).resolves.toBe(true);

    await expect(room.getSuspensions()).resolves.toEqual([
      { id: "p1", team: "red", seconds: 45 },
    ]);
    await expect(room.getAfkSeconds()).resolves.toBe(60);
    await expect(room.getPlayerEnergy("p1")).resolves.toBe(42);

    expect(connection.requests.slice(-22, -3).map((request) => [request.method, request.params])).toEqual([
      ["room.clearBans", undefined],
      ["room.reorderPlayers", { ids: ["p1", "p2"], moveToTop: true }],
      ["room.mutePlayer", { playerId: "p1", minutes: null }],
      ["room.mutePlayer", { playerId: "p1", minutes: 5 }],
      ["room.unmutePlayer", { playerId: "p1" }],
      ["room.setPlayerAfk", { playerId: "p1", afk: true }],
      ["room.setTeamCaptain", { team: "red", playerId: "p1" }],
      ["room.setTeamCaptain", { team: "blue", playerId: null }],
      ["room.setRoomAdmins", { accountIds: ["a1", "a2"] }],
      ["room.setTeamsLock", { locked: true }],
      ["room.suspendPlayer", { playerId: "p1", seconds: 60 }],
      ["room.suspendPlayer", { playerId: "p1", seconds: null }],
      ["room.setPlayerBadges", { playerId: "p1", badges: [{ text: "MVP", bold: true }] }],
      ["room.setPlayerBadges", { playerId: "p1", badges: null }],
      ["room.setAfkSeconds", { seconds: 60 }],
      ["room.setAfkSeconds", { seconds: 0 }],
      ["room.setAfkSeconds", { seconds: null }],
      ["room.setPlayerAfkPaused", { playerId: "p1", paused: true }],
      ["room.setPlayerEnergy", { playerId: "p1", points: 50 }],
    ]);
  });

  it("controls pauses, fields, maps, stadiums and kick rate limits", async () => {
    const { sdk, connection } = createSdk();
    const room = await sdk.createRoom({ name: "Room" });

    connection.setResponse("room.getKickRateLimit", () => ({ min: 2, rate: 0, burst: 0 }));

    await expect(room.pauseGame(true)).resolves.toBe(true);
    await expect(
      room.pauseGame(true, null, {
        seconds: 2,
        countdown: false,
        banner: "OFFSIDE",
        sub: "Free kick Blue",
        color: "#ffd23f",
      }),
    ).resolves.toBe(true);
    await expect(room.setField("big")).resolves.toBe(true);
    await expect(room.setMap({ format: "rbmap" })).resolves.toBe(true);
    await expect(room.setCustomStadium("<HaxBall_Stadium/>")).resolves.toBe(true);
    await expect(room.setDefaultStadium("Big")).resolves.toBe(true);
    await expect(room.setKickRateLimit(2, 0, 0)).resolves.toBe(true);
    await expect(room.setKickRateLimit()).resolves.toBe(true);

    await expect(room.getKickRateLimit()).resolves.toEqual({ min: 2, rate: 0, burst: 0 });

    expect(connection.requests.slice(-9, -1).map((request) => [request.method, request.params])).toEqual([
      ["room.pauseGame", { paused: true, by: null }],
      [
        "room.pauseGame",
        {
          paused: true,
          by: null,
          freeze: {
            seconds: 2,
            countdown: false,
            banner: "OFFSIDE",
            sub: "Free kick Blue",
            color: "#ffd23f",
          },
        },
      ],
      ["room.setField", { field: "big" }],
      ["room.setMap", { map: { format: "rbmap" } }],
      ["room.setCustomStadium", { text: "<HaxBall_Stadium/>" }],
      ["room.setDefaultStadium", { name: "Big" }],
      ["room.setKickRateLimit", { min: 2, rate: 0, burst: 0 }],
      ["room.setKickRateLimit", {}],
    ]);
  });

  it("reads and mutates the field through the typed API", async () => {
    const { sdk, connection } = createSdk();
    const room = await sdk.createRoom({ name: "Room" });

    const disc = { x: 1, y: 0, z: 2, xspeed: 3, yspeed: 0, zspeed: 4, radius: 0.5 };
    const ball = {
      id: "map:1", x: 1, y: 0, z: 2, xspeed: 3, yspeed: 0, zspeed: 4,
      radius: 0.5, mass: 1, damping: 0.1, bounce: 0.5, playerBounce: 0.6,
      maxSpeed: 12, gravity: 9, pattern: "football", texture: "leather",
      color: "#ffffff", color2: null, spawn: { x: 0, y: 0, z: 0 },
      map: true, lastTouch: null,
    };
    connection.setResponse("room.getDiscProperties", () => disc);
    connection.setResponse("room.getBallProperties", () => ball);
    connection.setResponse("room.getPlayerLook", () => ({ pattern: "ring", color: "#ff0000" }));
    connection.setResponse("room.getTeamLook", () => null);
    connection.setResponse("room.getGoals", () => [
      {
        index: 0, team: "red", mapTeam: "red",
        a: { x: 1, z: 2 }, b: { x: 1, z: 3 }, middle: { x: 0, z: 0 },
        normal: { x: 1, z: 0 }, width: 1, height: 2, depth: 3,
      },
    ]);
    connection.setResponse("room.getZones", () => [
      { index: 0, effect: "energy-pad", team: null },
    ]);
    connection.setResponse("room.getObjects", () => ({
      wall: { shape: "box", at: [1, 2], stops: "all" },
    }));
    connection.setResponse("room.getKickoffTouch", () => 3);
    connection.setResponse("room.getThreeMen", () => true);
    connection.setResponse("room.getNoWaller", () => false);
    connection.setResponse("room.getEnergyRules", () => ({
      label: "Boost", max: 100, start: 50, drain: 10, regen: 2, color: "#00ff00",
      effects: { speed: 1.5 },
    }));

    await expect(room.getDiscCount()).resolves.toBe(3);
    await expect(room.getDiscProperties(1)).resolves.toEqual(disc);
    await expect(room.getBallProperties("map:1")).resolves.toEqual(ball);
    await expect(room.getPlayerDiscProperties("p1")).resolves.toBeNull();
    await expect(room.getGoals()).resolves.toHaveLength(1);
    await expect(room.getZones()).resolves.toHaveLength(1);
    await expect(room.getObjects()).resolves.toHaveProperty("wall");
    await expect(room.getPlayerLook("p1")).resolves.toEqual({ pattern: "ring", color: "#ff0000" });
    await expect(room.getTeamLook("blue")).resolves.toBeNull();
    await expect(room.getThreeMen()).resolves.toBe(true);
    await expect(room.getKickoffTouch()).resolves.toBe(3);
    await expect(room.getNoWaller()).resolves.toBe(false);
    await expect(room.getEnergyRules()).resolves.toMatchObject({ label: "Boost" });

    await expect(room.setDiscProperties(1, { xspeed: 4 })).resolves.toBe(true);
    await expect(room.setPlayerDiscProperties("p1", { radius: 0.8 })).resolves.toBe(true);
    await expect(room.setPlayerDiscProperties("p1", null)).resolves.toBe(true);
    await expect(room.setBallProperties({ cMask: 32 }, "map:1")).resolves.toBe(true);
    await expect(room.setTeamColors("red", 60, 0xffffff, [0xc8102e, 0x111111])).resolves.toBe(true);
    await expect(room.setObject("wall", { shape: "box", at: [1, 2], stops: "all" })).resolves.toBe(true);
    await expect(room.removeObject("wall")).resolves.toBe(true);
    await expect(room.clearObjects()).resolves.toBe(true);
    await expect(room.setScoreboard([{ text: "Lives", pips: { count: 2, max: 3 } }])).resolves.toBe(true);
    await expect(room.setScoreboard(null)).resolves.toBe(true);
    await expect(room.setMobileScoreboard("score", "p1")).resolves.toBe(true);
    await expect(room.setScoreboardPopup(["Line"])).resolves.toBe(true);
    await expect(room.setRoomNotice({ text: "Wait", seconds: 30 })).resolves.toBe(true);
    await expect(room.setGoalMessages(false)).resolves.toBe(true);
    await expect(room.setPlayerSpawn("p1", { x: 1, z: 2 })).resolves.toBe(true);
    await expect(room.setPlayerAvatar("p1", "AB")).resolves.toBe(true);
    await expect(room.setPlayerColor("p1", "#ff0000")).resolves.toBe(true);
    await expect(room.setPlayerLook("p1", { pattern: "star" })).resolves.toBe(true);
    await expect(room.setTeamLook("blue", null)).resolves.toBe(true);
    await expect(room.setThreeMen(true)).resolves.toBe(true);
    await expect(room.setKickoffTouch(true)).resolves.toBe(true);
    await expect(room.setNoWaller(null)).resolves.toBe(true);
    await expect(room.setEnergyRules(false)).resolves.toBe(true);
    await expect(room.setGoalColor(0, "#ff0000")).resolves.toBe(true);
    await expect(room.setGoalTeam(0, "blue")).resolves.toBe(true);
    await expect(room.setPlayerCard("p1", [{ text: "MVP", bold: true }])).resolves.toBe(true);
    await expect(room.scoreGoal("red", "p1")).resolves.toBe(true);

    expect(CollisionFlags).toMatchObject({ ball: 1, wall: 32, kick: 64, c0: 256, c3: 2048 });
    expect(InputFlags).toMatchObject({ up: 1, kick: 16, use: 64 });

    expect(connection.requests.slice(-27).map((request) => [request.method, request.params])).toEqual([
      ["room.setDiscProperties", { index: 1, props: { xspeed: 4 } }],
      ["room.setPlayerDiscProperties", { playerId: "p1", props: { radius: 0.8 } }],
      ["room.setPlayerDiscProperties", { playerId: "p1", props: null }],
      ["room.setBallProperties", { props: { cMask: 32 }, ballId: "map:1" }],
      ["room.setTeamColors", { team: "red", angle: 60, textColor: 0xffffff, colors: [0xc8102e, 0x111111] }],
      ["room.setObject", { objectId: "wall", object: { shape: "box", at: [1, 2], stops: "all" } }],
      ["room.removeObject", { objectId: "wall" }],
      ["room.clearObjects", undefined],
      ["room.setScoreboard", { entries: [{ text: "Lives", pips: { count: 2, max: 3 } }] }],
      ["room.setScoreboard", { entries: null }],
      ["room.setMobileScoreboard", { board: "score", playerId: "p1" }],
      ["room.setScoreboardPopup", { lines: ["Line"] }],
      ["room.setRoomNotice", { notice: { text: "Wait", seconds: 30 } }],
      ["room.setGoalMessages", { enabled: false }],
      ["room.setPlayerSpawn", { playerId: "p1", point: { x: 1, z: 2 } }],
      ["room.setPlayerAvatar", { playerId: "p1", avatar: "AB" }],
      ["room.setPlayerColor", { playerId: "p1", color: "#ff0000" }],
      ["room.setPlayerLook", { playerId: "p1", look: { pattern: "star" } }],
      ["room.setTeamLook", { team: "blue", look: null }],
      ["room.setThreeMen", { value: true }],
      ["room.setKickoffTouch", { value: true }],
      ["room.setNoWaller", { value: null }],
      ["room.setEnergyRules", { rules: false }],
      ["room.setGoalColor", { goal: 0, color: "#ff0000" }],
      ["room.setGoalTeam", { goal: 0, team: "blue" }],
      ["room.setPlayerCard", { playerId: "p1", lines: [{ text: "MVP", bold: true }] }],
      ["room.scoreGoal", { team: "red", scorerId: "p1" }],
    ]);
  });

  it("reads and mutates the advanced room surface", async () => {
    const { sdk, connection } = createSdk();
    const room = await sdk.createRoom({ name: "Room" });

    const ball = {
      id: "ball:0", x: 0, y: 0.5, z: 1, xspeed: 0, yspeed: 0, zspeed: 0,
      radius: 0.12, mass: 1, damping: 0, bounce: 0.5, playerBounce: 0.5,
      maxSpeed: 20, gravity: 10, pattern: "dots", texture: "rubber",
      color: "#ffffff", color2: null, spawn: { x: 0, y: 0, z: 1 },
      map: true, lastTouch: null,
    };
    connection.setResponse("room.getBalls", () => [ball]);
    connection.setResponse("room.getTimers", () => [{ id: "main", seconds: 90 }]);
    connection.setResponse("room.getHud", () => [{ id: "board", type: "text", text: "Hi", up: 2 }]);
    connection.setResponse("room.getAreas", () => [
      { index: 0, name: "goal", shape: "box", x: 0, y: 0, z: 0, w: 1, d: 2, h: 3, yaw: 0 },
    ]);
    connection.setResponse("room.getPoints", () => [{ name: "spawn", x: 1, z: 2 }]);
    connection.setResponse("room.isInArea", () => true);
    connection.setResponse("room.getBarriers", () => [
      { line: { a: { x: 0, z: 0 }, b: { x: 1, z: 1 } }, color: "#ff0000" },
    ]);
    connection.setResponse("room.getMarkers", () => [
      { circle: { x: 0, z: 0, r: 2 }, style: "ground" },
    ]);
    connection.setResponse("room.getPlayerEffects", () => [
      { name: "boost", speed: 1.5, seconds: 5 },
    ]);
    connection.setResponse("room.getLights", () => [
      { id: "l1", name: "Lamp", from: "map", x: 0, y: 3, z: 0, kind: "point",
        on: true, color: "#ffffff", intensity: 1, range: 10, angle: 0, glow: 0, shadows: false },
    ]);
    connection.setResponse("room.getGlobalLight", () => ({
      on: true, turn: 0, elevation: 45, intensity: 1,
      color: "#ffffff", ambient: "#888888", shadows: true,
    }));
    connection.setResponse("room.getBotHints", () => ({ offside: 2, outOfPlay: false }));

    await expect(room.getBalls()).resolves.toEqual([ball]);
    await expect(room.getTimers()).resolves.toEqual([{ id: "main", seconds: 90 }]);
    await expect(room.getHud()).resolves.toMatchObject([{ id: "board", text: "Hi", up: 2 }]);
    await expect(room.getAreas()).resolves.toHaveLength(1);
    await expect(room.getPoints()).resolves.toEqual([{ name: "spawn", x: 1, z: 2 }]);
    await expect(room.isInArea("goal", { x: 1, z: 1 })).resolves.toBe(true);
    await expect(room.getBarriers()).resolves.toHaveLength(1);
    await expect(room.getMarkers()).resolves.toHaveLength(1);
    await expect(room.getPlayerEffects("p1")).resolves.toEqual([
      { name: "boost", speed: 1.5, seconds: 5 },
    ]);
    await expect(room.getLights()).resolves.toHaveLength(1);
    await expect(room.getGlobalLight()).resolves.toMatchObject({ elevation: 45 });
    await expect(room.getBotHints()).resolves.toEqual({ offside: 2, outOfPlay: false });

    await expect(room.setBall("ball:0", { x: 1, z: 2, pattern: "ring" })).resolves.toBe(true);
    await expect(room.setBallProperties({ texture: "felt" }, "ball:0")).resolves.toBe(true);
    await expect(room.removeBall("ball:0")).resolves.toBe(true);
    await expect(room.clearBalls()).resolves.toBe(true);
    await expect(room.setTimer("main", 30, { repeat: true })).resolves.toBe(true);
    await expect(room.clearTimer("main")).resolves.toBe(true);
    await expect(room.clearTimers()).resolves.toBe(true);
    await expect(room.setHud("board", { type: "text", text: "Hi" })).resolves.toBe(true);
    await expect(room.clearHud()).resolves.toBe(true);
    await expect(room.setBarrier("wall", { line: { a: { x: 0, z: 0 }, b: { x: 1, z: 1 } } })).resolves.toBe(true);
    await expect(room.clearBarriers()).resolves.toBe(true);
    await expect(room.setMarker("dot", { circle: { x: 0, z: 0, r: 1 } })).resolves.toBe(true);
    await expect(room.clearMarkers()).resolves.toBe(true);
    await expect(room.setPlayerEffect("p1", "boost", { name: "boost", speed: 1.5 })).resolves.toBe(true);
    await expect(room.setLight("l1", { intensity: 2 }, 5)).resolves.toBe(true);
    await expect(room.setGlobalLight({ elevation: 30 })).resolves.toBe(true);
    await expect(room.resetLights(2)).resolves.toBe(true);
    await expect(room.addBot("red", { position: "GK", level: 3 })).resolves.toBe(true);
    await expect(room.removeBot("bot1")).resolves.toBe(true);
    await expect(room.setBotTarget("bot1", { x: 1, z: 2 })).resolves.toBe(true);
    await expect(room.setBotAim("bot1", null)).resolves.toBe(true);
    await expect(room.setBotHints({ offside: 1 })).resolves.toBe(true);

    const actions = new Set([
      "room.setBall", "room.setBallProperties", "room.removeBall", "room.clearBalls",
      "room.setTimer", "room.clearTimer", "room.clearTimers", "room.setHud",
      "room.clearHud", "room.setBarrier", "room.clearBarriers", "room.setMarker",
      "room.clearMarkers", "room.setPlayerEffect", "room.setLight", "room.setGlobalLight",
      "room.resetLights", "room.addBot", "room.removeBot", "room.setBotTarget",
      "room.setBotAim", "room.setBotHints",
    ]);
    expect(connection.requests.filter((request) => actions.has(request.method)).map((request) => [request.method, request.params])).toEqual([
      ["room.setBall", { ballId: "ball:0", props: { x: 1, z: 2, pattern: "ring" } }],
      ["room.setBallProperties", { props: { texture: "felt" }, ballId: "ball:0" }],
      ["room.removeBall", { ballId: "ball:0" }],
      ["room.clearBalls", undefined],
      ["room.setTimer", { timerId: "main", seconds: 30, options: { repeat: true } }],
      ["room.clearTimer", { timerId: "main" }],
      ["room.clearTimers", undefined],
      ["room.setHud", { hudId: "board", widget: { type: "text", text: "Hi" } }],
      ["room.clearHud", undefined],
      ["room.setBarrier", { barrierId: "wall", barrier: { line: { a: { x: 0, z: 0 }, b: { x: 1, z: 1 } } } }],
      ["room.clearBarriers", undefined],
      ["room.setMarker", { markerId: "dot", marker: { circle: { x: 0, z: 0, r: 1 } } }],
      ["room.clearMarkers", undefined],
      ["room.setPlayerEffect", { playerId: "p1", name: "boost", effect: { name: "boost", speed: 1.5 } }],
      ["room.setLight", { ids: "l1", props: { intensity: 2 }, seconds: 5 }],
      ["room.setGlobalLight", { props: { elevation: 30 } }],
      ["room.resetLights", { seconds: 2 }],
      ["room.addBot", { team: "red", options: { position: "GK", level: 3 } }],
      ["room.removeBot", { id: "bot1" }],
      ["room.setBotTarget", { playerId: "bot1", point: { x: 1, z: 2 } }],
      ["room.setBotAim", { playerId: "bot1", point: null }],
      ["room.setBotHints", { hints: { offside: 1 } }],
    ]);
  });

  it("supports replays and scripted maps with binary transfers", async () => {
    const { sdk, connection } = createSdk();
    const room = await sdk.createRoom({ name: "Room" });

    connection.setResponse("room.getMapScript", () => ({
      allowed: true,
      map: "rules.js",
      run: "custom",
      name: "Rules",
      off: false,
      error: null,
    }));
    await expect(room.getMapScript()).resolves.toEqual({
      allowed: true,
      map: "rules.js",
      run: "custom",
      name: "Rules",
      off: false,
      error: null,
    });

    await expect(room.startRecording()).resolves.toBe(true);
    connection.setResponse("room.stopRecording", () => new Uint8Array([9, 8, 7]));
    await expect(room.stopRecording()).resolves.toEqual(new Uint8Array([9, 8, 7]));

    const replay = new Uint8Array([4, 5, 6]);
    await expect(room.saveReplay(replay, "match.rep")).resolves.toBe(true);
    await expect(room.setMapScripts(false)).resolves.toBe(true);

    expect(connection.requests.filter((request) =>
      ["room.startRecording", "room.stopRecording", "room.saveReplay", "room.setMapScripts"].includes(request.method),
    ).map((request) => [request.method, request.params])).toEqual([
      ["room.startRecording", undefined],
      ["room.stopRecording", undefined],
      ["room.saveReplay", { name: "match.rep", bytes: replay }],
      ["room.setMapScripts", { enabled: false }],
    ]);

    await expect(room.saveReplay(new Uint8Array(), "match.rep")).rejects.toBeInstanceOf(
      EngineRequestError,
    );
    await expect(room.saveReplay(new Uint8Array([1]), "")).rejects.toBeInstanceOf(
      EngineRequestError,
    );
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

  it("maps the complete event surface to typed room events", async () => {
    const { sdk, connection } = createSdk();
    const room = await sdk.createRoom({ name: "Room" });
    const seen: string[] = [];
    room.on("roomLink", (event) => seen.push(`${event.code}:${event.link}`));
    room.on("playerKicked", (event) => seen.push(`${event.player.name}:${event.ban}:${event.byPlayer?.name}`));
    room.on("playerChat", (event) => seen.push(`${event.scope}:${event.text}:${event.to?.name}`));
    room.on("playerAfkChange", (event) => seen.push(`${event.by}:${event.afk}`));
    room.on("teamsLockChange", (event) => seen.push(`lock:${event.locked}`));
    room.on("leagueChange", (event) => seen.push(`league:${event.on}`));
    room.on("leagueMatchStart", (event) => seen.push(`match:${event.code}`));
    room.on("matchPublished", (event) => seen.push(`published:${event.code}`));
    room.on("stadiumChange", (event) => seen.push(`stadium:${event.name}`));
    room.on("kickRateLimitSet", (event) => seen.push(`kick:${event.min}/${event.rate}/${event.burst}`));
    room.on("teamGoal", (event) => seen.push(`goal:${event.team}:${event.scorer?.name}:${event.where.goal}`));
    room.on("playerBallKick", (event) => seen.push(`kickBall:${event.player.name}`));
    room.on("playerBallTouch", (event) => seen.push(`touchBall:${event.player.name}`));
    room.on("teamVictory", (event) => seen.push(`victory:${event.winner}:${event.red}-${event.blue}`));
    room.on("positionsReset", () => seen.push("reset"));
    room.on("gameTick", (event) => seen.push(`tick:${event.tick}`));
    room.on("playerEnergyPad", (event) => seen.push(`pad:${event.amount}`));
    room.on("timer", (event) => seen.push(`timer:${String(event.id)}`));
    room.on("ballArea", (event) => seen.push(`ballArea:${event.inside}:${event.at.edge}`));
    room.on("playerArea", (event) => seen.push(`playerArea:${event.player.name}:${event.at.edge}`));
    room.on("playerButton", (event) => seen.push(`button:${event.button}:${event.down}`));
    room.on("playerInput", (event) => seen.push(`input:${event.player.name}`));
    room.on("playerActivity", (event) => seen.push(`activity:${event.player.name}`));
    room.on("playerContact", (event) => seen.push(`contact:${event.speed}`));
    room.on("playerSuspensionEnd", (event) => seen.push(`suspended:${event.back}`));
    room.on("playerWallJump", (event) => seen.push(`wall:${event.player.name}`));

    connection.emit("room.link", { link: "https://x/?join=ABCDE", code: "ABCDE" });
    connection.emit("room.playerKicked", { player: PLAYER, reason: "spam", ban: true, byPlayer: PLAYER });
    connection.emit("room.playerChat", { player: PLAYER, text: "hi", scope: "private", to: PLAYER });
    connection.emit("room.playerAfkChange", { player: PLAYER, afk: true, by: "idle" });
    connection.emit("room.teamsLockChange", { locked: true, byPlayer: null });
    connection.emit("room.leagueChange", { on: true, byPlayer: null });
    connection.emit("room.leagueMatchStart", { code: "M1" });
    connection.emit("room.matchPublished", { code: "M1", report: { state: "final" } });
    connection.emit("room.stadiumChange", { name: "Big", byPlayer: PLAYER });
    connection.emit("room.kickRateLimitSet", { min: 2, rate: 1, burst: 0, byPlayer: PLAYER });
    connection.emit("room.teamGoal", {
      team: "red",
      scorer: PLAYER,
      assist: null,
      ownGoal: false,
      where: { goal: 0, x: 1, y: 2, z: 3 },
    });
    connection.emit("room.playerBallKick", { player: PLAYER, ball: { id: "b1" } });
    connection.emit("room.playerBallTouch", { player: PLAYER, ball: { id: "b1" } });
    connection.emit("room.teamVictory", { winner: "red", red: 2, blue: 1 });
    connection.emit("room.positionsReset", {});
    connection.emit("room.gameTick", { tick: 42 });
    connection.emit("room.playerEnergyPad", { player: PLAYER, pad: 1, amount: 5 });
    connection.emit("room.timer", { id: "t1" });
    connection.emit("room.ballArea", {
      ball: { id: "b1" },
      area: { id: "a1" },
      inside: true,
      at: { x: 0, y: 0, z: 0, edge: "x+" },
    });
    connection.emit("room.playerArea", {
      player: PLAYER,
      area: { id: "a1" },
      inside: false,
      at: { x: 0, y: 0, z: 0, edge: "side" },
    });
    connection.emit("room.playerButton", { player: PLAYER, button: "kick", down: true, held: 0 });
    connection.emit("room.playerInput", { player: PLAYER, prevInput: { up: true } });
    connection.emit("room.playerActivity", { player: PLAYER });
    connection.emit("room.playerContact", { a: PLAYER, b: PLAYER, speed: 3 });
    connection.emit("room.playerSuspensionEnd", { player: PLAYER, back: true });
    connection.emit("room.playerWallJump", { player: PLAYER });

    expect(seen).toEqual([
      "ABCDE:https://x/?join=ABCDE",
      "Alice:true:Alice",
      "private:hi:Alice",
      "idle:true",
      "lock:true",
      "league:true",
      "match:M1",
      "published:M1",
      "stadium:Big",
      "kick:2/1/0",
      "goal:red:Alice:0",
      "kickBall:Alice",
      "touchBall:Alice",
      "victory:red:2-1",
      "reset",
      "tick:42",
      "pad:5",
      "timer:t1",
      "ballArea:true:x+",
      "playerArea:Alice:side",
      "button:kick:true",
      "input:Alice",
      "activity:Alice",
      "contact:3",
      "suspended:true",
      "wall:Alice",
    ]);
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
