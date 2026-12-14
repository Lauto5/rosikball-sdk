import { once } from "node:events";
import WebSocket from "ws";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createRepRequestHandler } from "../../src/application/index.js";
import type { RepEngineOperations } from "../../src/application/index.js";
import { RepClient } from "../../src/client/index.js";
import type { PlayerSnapshot, RoomInfo } from "../../src/room/snapshots.js";
import { generateRepToken } from "../../src/transport/websocket/token.js";
import { RepWebSocketServer } from "../../src/transport/websocket/WebSocketServer.js";
import { silentRepLogger } from "../../src/transport/websocket/logger.js";
import type { RoomRuntimeEvent } from "../../src/room/events.js";

class FakeEventSource {
  private readonly listeners = new Set<(event: RoomRuntimeEvent) => void>();

  public subscribe(listener: (event: RoomRuntimeEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  public emit(event: RoomRuntimeEvent): void {
    for (const listener of this.listeners) listener(event);
  }
}

const player: PlayerSnapshot = {
  id: "p1",
  name: "Player",
  team: "red",
  avatar: null,
  admin: false,
  bot: false,
  color: null,
  look: null,
  card: null,
  badges: null,
  suspended: null,
  verified: false,
  account: null,
  auth: null,
  conn: null,
  input: 0,
  country: null,
  platform: null,
  afk: false,
  watchingAd: false,
  captain: null,
  roomAdmin: false,
  position: null,
  owner: false,
};

function createOperations(
  roomRef: { room: RoomInfo | null; players: PlayerSnapshot[] | null },
  overrides: Partial<RepEngineOperations> = {},
): {
  operations: RepEngineOperations;
  closeRoom: ReturnType<typeof vi.fn>;
} {
  const closeRoom = vi.fn(async () => {
    roomRef.room = null;
    roomRef.players = null;
  });
  return {
    closeRoom,
    operations: {
      getStatus: () => ({
        state: roomRef.room ? "RUNNING" : "READY",
        roomCreated: roomRef.room !== null,
        connected: roomRef.room !== null,
        runtime: "chromium" as const,
        runtimeHealth: {
          runtime: "chromium" as const,
          status: "READY" as const,
          healthy: true,
          failureDetection: "guaranteed" as const,
        },
      }),
      getRoomInfo: () => roomRef.room,
      getPlayers: () => roomRef.players,
      getPlayer: async () => null,
      getScores: async () => null,
      getBallPosition: async () => null,
      getTeamCaptain: async () => null,
      getMap: async () => null,
      getScoreboard: async () => null,
      getPlatforms: async () => null,
      getLeague: async () => null,
      getReclaimKey: async () => null,
      getPlayerBadges: async () => null,
      getSuspensions: async () => null,
      getAfkSeconds: async () => null,
      getPlayerEnergy: async () => null,
      getKickRateLimit: async () => null,
      createRoom: async (config) => {
        roomRef.room = {
          roomCode: "ABCDE",
          roomLink: "https://example.test/?join=ABCDE",
          gameRunning: false,
          playerCount: config.maxPlayers ?? 0,
        };
        roomRef.players = [];
      },
      closeRoom,
      sendAnnouncement: async () => ({ queued: true }),
      sendChat: async () => ({ queued: true }),
      setPlayerTeam: async () => ({ queued: true }),
      setPlayerAdmin: async () => ({ queued: true }),
      kickPlayer: async () => ({ queued: true }),
      clearBan: async () => ({ queued: true }),
      startGame: async () => ({ queued: true }),
      stopGame: async () => ({ queued: true }),
      pauseGame: async () => ({ queued: true }),
      setTimeLimit: async () => ({ queued: true }),
      setScoreLimit: async () => ({ queued: true }),
      playSound: async () => ({ queued: true }),
      setRoomName: async () => ({ queued: true }),
      setPublic: async () => ({ queued: true }),
      setPassword: async () => ({ queued: true }),
      setMaxPlayers: async () => ({ queued: true }),
      setDiscord: async () => ({ queued: true }),
      setPlatforms: async () => ({ queued: true }),
      setLeague: async () => ({ queued: true }),
      clearBans: async () => ({ queued: true }),
      reorderPlayers: async () => ({ queued: true }),
      mutePlayer: async () => ({ queued: true }),
      unmutePlayer: async () => ({ queued: true }),
      setPlayerAfk: async () => ({ queued: true }),
      setTeamCaptain: async () => ({ queued: true }),
      setRoomAdmins: async () => ({ queued: true }),
      setTeamsLock: async () => ({ queued: true }),
      suspendPlayer: async () => ({ queued: true }),
      setPlayerBadges: async () => ({ queued: true }),
      setAfkSeconds: async () => ({ queued: true }),
      setPlayerAfkPaused: async () => ({ queued: true }),
      setPlayerEnergy: async () => ({ queued: true }),
      setField: async () => ({ queued: true }),
      setMap: async () => ({ queued: true }),
      setCustomStadium: async () => ({ queued: true }),
      setDefaultStadium: async () => ({ queued: true }),
      setKickRateLimit: async () => ({ queued: true }),
      getMapScript: async () => ({
        allowed: true,
        map: "rules.js",
        run: "map" as const,
        name: "Rules",
        off: false,
        error: null,
      }),
      startRecording: async () => ({ queued: true }),
      stopRecording: async () => ({ bytes: new Uint8Array([1, 2, 3, 4]) }),
      saveReplay: async () => ({ queued: true }),
      setMapScripts: async () => ({ queued: true }),
      getDiscCount: async () => 0,
      getDiscProperties: async () => null,
      getBalls: async () => [],
      getBallProperties: async () => null,
      getPlayerDiscProperties: async () => null,
      getGoals: async () => [],
      getZones: async () => [],
      getObjects: async () => ({}),
      getPlayerLook: async () => null,
      getTeamLook: async () => null,
      getThreeMen: async () => null,
      getKickoffTouch: async () => 0,
      getNoWaller: async () => null,
      getEnergyRules: async () => null,
      getTimers: async () => [],
      getHud: async () => [],
      getAreas: async () => [],
      getPoints: async () => [],
      isInArea: async () => false,
      getBarriers: async () => [],
      getMarkers: async () => [],
      getPlayerEffects: async () => [],
      getLights: async () => [],
      getGlobalLight: async () => null,
      getBotHints: async () => null,
      setDiscProperties: async () => ({ queued: true }),
      setPlayerDiscProperties: async () => ({ queued: true }),
      setBall: async () => ({ queued: true }),
      setBallProperties: async () => ({ queued: true }),
      removeBall: async () => ({ queued: true }),
      clearBalls: async () => ({ queued: true }),
      setTimer: async () => ({ queued: true }),
      clearTimer: async () => ({ queued: true }),
      clearTimers: async () => ({ queued: true }),
      setHud: async () => ({ queued: true }),
      clearHud: async () => ({ queued: true }),
      setBarrier: async () => ({ queued: true }),
      clearBarriers: async () => ({ queued: true }),
      setMarker: async () => ({ queued: true }),
      clearMarkers: async () => ({ queued: true }),
      setPlayerEffect: async () => ({ queued: true }),
      setLight: async () => ({ queued: true }),
      setGlobalLight: async () => ({ queued: true }),
      resetLights: async () => ({ queued: true }),
      addBot: async () => ({ queued: true }),
      removeBot: async () => ({ queued: true }),
      setBotTarget: async () => ({ queued: true }),
      setBotAim: async () => ({ queued: true }),
      setBotHints: async () => ({ queued: true }),
      setTeamColors: async () => ({ queued: true }),
      setObject: async () => ({ queued: true }),
      removeObject: async () => ({ queued: true }),
      clearObjects: async () => ({ queued: true }),
      setScoreboard: async () => ({ queued: true }),
      setMobileScoreboard: async () => ({ queued: true }),
      setScoreboardPopup: async () => ({ queued: true }),
      setRoomNotice: async () => ({ queued: true }),
      setGoalMessages: async () => ({ queued: true }),
      setPlayerSpawn: async () => ({ queued: true }),
      setPlayerAvatar: async () => ({ queued: true }),
      setPlayerColor: async () => ({ queued: true }),
      setPlayerLook: async () => ({ queued: true }),
      setTeamLook: async () => ({ queued: true }),
      setThreeMen: async () => ({ queued: true }),
      setKickoffTouch: async () => ({ queued: true }),
      setNoWaller: async () => ({ queued: true }),
      setEnergyRules: async () => ({ queued: true }),
      setGoalColor: async () => ({ queued: true }),
      setGoalTeam: async () => ({ queued: true }),
      setPlayerCard: async () => ({ queued: true }),
      scoreGoal: async () => ({ queued: true }),
      ...overrides,
    },
  };
}

const servers: RepWebSocketServer[] = [];
const clients: RepClient[] = [];

afterEach(async () => {
  await Promise.all(clients.splice(0).map((client) => client.disconnect().catch(() => undefined)));
  await Promise.all(servers.splice(0).map((server) => server.stop().catch(() => undefined)));
});

async function startServer(token: string, overrides: Partial<RepEngineOperations> = {}) {
  const roomRef: { room: RoomInfo | null; players: PlayerSnapshot[] | null } = { room: null, players: null };
  const { operations, closeRoom } = createOperations(roomRef, overrides);
  const eventSource = new FakeEventSource();
  const server = new RepWebSocketServer({
    requestHandler: createRepRequestHandler(operations),
    events: eventSource,
    port: 0,
    token,
    logger: silentRepLogger,
    heartbeatIntervalMs: 10_000,
    authTimeoutMs: 1_000,
  });
  servers.push(server);
  const info = await server.start();
  return { server, info, eventSource, roomRef, closeRoom };
}

describe("REP WebSocket server", () => {
  it("binds to loopback and requires authentication", async () => {
    const { info } = await startServer("test-token");
    expect(info.host).toBe("127.0.0.1");
    expect(info.url).toBe(`ws://127.0.0.1:${info.port}`);

    const bad = new RepClient({ url: info.url, token: "wrong-token" });
    clients.push(bad);
    await expect(bad.connect()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("serves the five initial methods and rejects unknown methods", async () => {
    const { info, roomRef, closeRoom } = await startServer("test-token");
    const client = new RepClient({ url: info.url, token: info.token });
    clients.push(client);
    await client.connect();

    await expect(client.request("engine.ping")).resolves.toMatchObject({ pong: true });
    await expect(client.request("engine.getStatus")).resolves.toMatchObject({
      state: "READY",
      roomCreated: false,
    });

    roomRef.room = {
      roomCode: "ABCDE",
      roomLink: "https://example.test/?join=ABCDE",
      gameRunning: false,
      playerCount: 1,
    };
    roomRef.players = [player];

    await expect(client.request("room.getInfo")).resolves.toMatchObject({ roomCode: "ABCDE" });
    await expect(client.request("room.getPlayers")).resolves.toEqual([player]);
    await expect(client.request("room.close")).resolves.toEqual({ closed: true });
    expect(closeRoom).toHaveBeenCalledTimes(1);

    await expect(client.request("room.create", { roomName: "Test" })).resolves.toMatchObject({
      roomCode: "ABCDE",
    });
    await expect(client.request("room.create", { roomName: "Again" })).rejects.toMatchObject({
      code: "ROOM_ALREADY_EXISTS",
    });

    await expect(client.request("engine.nope")).rejects.toMatchObject({ code: "METHOD_NOT_FOUND" });
  });

  it("broadcasts real room events with per-connection sequence numbers", async () => {
    const { server, info, eventSource } = await startServer("test-token");
    const client = new RepClient({ url: info.url, token: info.token });
    clients.push(client);
    await client.connect();

    const received: Array<{ event: string; sequence: number; data: unknown }> = [];
    client.onAnyEvent((data, meta) => {
      received.push({ event: meta.event, sequence: meta.sequence, data });
    });

    eventSource.emit({ event: "room.playerJoin", data: player });
    eventSource.emit({
      event: "room.playerLeave",
      data: { player, reason: "left" },
    });

    await vi.waitFor(() => expect(received).toHaveLength(2));
    expect(received[0]).toMatchObject({ event: "room.playerJoin", sequence: 0 });
    expect(received[1]).toMatchObject({ event: "room.playerLeave", sequence: 1 });
    expect(client.lastEventSequence).toBe(1);
    expect(server.getDiagnostics()).toMatchObject({
      connections: 1,
      eventsSent: 2,
      eventsDropped: 0,
      criticalEventsPending: 0,
    });
    expect(server.getDiagnostics().perConnection[0]).toMatchObject({
      connectionId: 1,
      sequence: 2,
      eventsSent: 2,
    });
  });

  it("uses a cryptographically random token", () => {
    const first = generateRepToken();
    const second = generateRepToken();
    expect(first).not.toBe(second);
    expect(first).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it("closes connections that send invalid JSON", async () => {
    const { info } = await startServer("test-token");
    const socket = new WebSocket(info.url);
    await once(socket, "open");
    socket.send("{not-json");
    const [code] = (await once(socket, "close")) as [number, string];
    expect(code).toBe(1007);
  });

  it("transfers replay bytes in both directions without JSON encoding", async () => {
    const saveReplay = vi.fn(async (_params: unknown) => ({ queued: true }));
    const { info } = await startServer("test-token", {
      stopRecording: async () => ({ bytes: new Uint8Array([0, 255, 1, 128, 2]) }),
      saveReplay,
    });
    const client = new RepClient({ url: info.url, token: info.token });
    clients.push(client);
    await client.connect();

    await expect(client.requestBinary("room.stopRecording")).resolves.toEqual(
      new Uint8Array([0, 255, 1, 128, 2]),
    );

    const replay = new Uint8Array(1024);
    replay.fill(7);
    await expect(
      client.requestWithBytes("room.saveReplay", { name: "match.rep" }, replay),
    ).resolves.toEqual({ queued: true });
    expect(saveReplay).toHaveBeenCalledTimes(1);
    const saved = saveReplay.mock.calls[0]?.[0] as { name: string; bytes: Uint8Array };
    expect(saved.name).toBe("match.rep");
    expect(Array.from(saved.bytes)).toEqual(Array.from(replay));
  });

  it("rejects binary frames for methods without a binary contract", async () => {
    const { info } = await startServer("test-token");
    const client = new RepClient({ url: info.url, token: info.token });
    clients.push(client);
    await client.connect();

    await expect(client.requestBinary("room.getInfo")).rejects.toMatchObject({
      code: "INVALID_MESSAGE",
    });
    await expect(
      client.requestWithBytes("room.saveReplay", { name: "x" }, new Uint8Array()),
    ).rejects.toMatchObject({ code: "INVALID_TRANSFER" });
  });
});
