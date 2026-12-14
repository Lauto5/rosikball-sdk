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
    {
      id: "p1",
      name: "Player",
      team: "red",
      avatar: null,
      admin: true,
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
    },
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
    getPlayer: vi.fn(async () => null),
    getScores: vi.fn(async () => null),
    getBallPosition: vi.fn(async () => null),
    getTeamCaptain: vi.fn(async () => null),
    getMap: vi.fn(async () => null),
    getScoreboard: vi.fn(async () => null),
    getPlatforms: vi.fn(async () => null),
    getLeague: vi.fn(async () => null),
    getReclaimKey: vi.fn(async () => null),
    getPlayerBadges: vi.fn(async () => null),
    getSuspensions: vi.fn(async () => null),
    getAfkSeconds: vi.fn(async () => null),
    getPlayerEnergy: vi.fn(async () => null),
    getKickRateLimit: vi.fn(async () => null),
    createRoom: vi.fn(async () => undefined),
    closeRoom: vi.fn(async () => undefined),
    sendAnnouncement: vi.fn(async () => ({ queued: true })),
    sendChat: vi.fn(async () => ({ queued: true })),
    playSound: vi.fn(async () => ({ queued: true })),
    setPlayerTeam: vi.fn(async () => ({ queued: true })),
    setPlayerAdmin: vi.fn(async () => ({ queued: true })),
    kickPlayer: vi.fn(async () => ({ queued: true })),
    clearBan: vi.fn(async () => ({ queued: true })),
    startGame: vi.fn(async () => ({ queued: true })),
    stopGame: vi.fn(async () => ({ queued: true })),
    pauseGame: vi.fn(async () => ({ queued: true })),
    setTimeLimit: vi.fn(async () => ({ queued: true })),
    setScoreLimit: vi.fn(async () => ({ queued: true })),
    setRoomName: vi.fn(async () => ({ queued: true })),
    setPublic: vi.fn(async () => ({ queued: true })),
    setPassword: vi.fn(async () => ({ queued: true })),
    setMaxPlayers: vi.fn(async () => ({ queued: true })),
    setDiscord: vi.fn(async () => ({ queued: true })),
    setPlatforms: vi.fn(async () => ({ queued: true })),
    setLeague: vi.fn(async () => ({ queued: true })),
    clearBans: vi.fn(async () => ({ queued: true })),
    reorderPlayers: vi.fn(async () => ({ queued: true })),
    mutePlayer: vi.fn(async () => ({ queued: true })),
    unmutePlayer: vi.fn(async () => ({ queued: true })),
    setPlayerAfk: vi.fn(async () => ({ queued: true })),
    setTeamCaptain: vi.fn(async () => ({ queued: true })),
    setRoomAdmins: vi.fn(async () => ({ queued: true })),
    setTeamsLock: vi.fn(async () => ({ queued: true })),
    suspendPlayer: vi.fn(async () => ({ queued: true })),
    setPlayerBadges: vi.fn(async () => ({ queued: true })),
    setAfkSeconds: vi.fn(async () => ({ queued: true })),
    setPlayerAfkPaused: vi.fn(async () => ({ queued: true })),
    setPlayerEnergy: vi.fn(async () => ({ queued: true })),
    getDiscCount: vi.fn(async () => 0),
    getDiscProperties: vi.fn(async () => null),
    getBallProperties: vi.fn(async () => null),
    getPlayerDiscProperties: vi.fn(async () => null),
    getGoals: vi.fn(async () => []),
    getZones: vi.fn(async () => []),
    getObjects: vi.fn(async () => ({})),
    getPlayerLook: vi.fn(async () => null),
    getTeamLook: vi.fn(async () => null),
    getThreeMen: vi.fn(async () => null),
    getKickoffTouch: vi.fn(async () => 0),
    getNoWaller: vi.fn(async () => null),
    getEnergyRules: vi.fn(async () => null),
    getBalls: vi.fn(async () => []),
    getTimers: vi.fn(async () => []),
    getHud: vi.fn(async () => []),
    getAreas: vi.fn(async () => []),
    getPoints: vi.fn(async () => []),
    isInArea: vi.fn(async () => false),
    getBarriers: vi.fn(async () => []),
    getMarkers: vi.fn(async () => []),
    getPlayerEffects: vi.fn(async () => []),
    getLights: vi.fn(async () => []),
    getGlobalLight: vi.fn(async () => null),
    getBotHints: vi.fn(async () => null),
    getMapScript: vi.fn(async () => null),
    stopRecording: vi.fn(async () => ({ bytes: new Uint8Array([1, 2, 3]) })),
    setDiscProperties: vi.fn(async () => ({ queued: true })),
    setPlayerDiscProperties: vi.fn(async () => ({ queued: true })),
    setBall: vi.fn(async () => ({ queued: true })),
    setBallProperties: vi.fn(async () => ({ queued: true })),
    removeBall: vi.fn(async () => ({ queued: true })),
    clearBalls: vi.fn(async () => ({ queued: true })),
    setTimer: vi.fn(async () => ({ queued: true })),
    clearTimer: vi.fn(async () => ({ queued: true })),
    clearTimers: vi.fn(async () => ({ queued: true })),
    setHud: vi.fn(async () => ({ queued: true })),
    clearHud: vi.fn(async () => ({ queued: true })),
    setBarrier: vi.fn(async () => ({ queued: true })),
    clearBarriers: vi.fn(async () => ({ queued: true })),
    setMarker: vi.fn(async () => ({ queued: true })),
    clearMarkers: vi.fn(async () => ({ queued: true })),
    setPlayerEffect: vi.fn(async () => ({ queued: true })),
    setLight: vi.fn(async () => ({ queued: true })),
    setGlobalLight: vi.fn(async () => ({ queued: true })),
    resetLights: vi.fn(async () => ({ queued: true })),
    addBot: vi.fn(async () => ({ queued: true })),
    removeBot: vi.fn(async () => ({ queued: true })),
    setBotTarget: vi.fn(async () => ({ queued: true })),
    setBotAim: vi.fn(async () => ({ queued: true })),
    setBotHints: vi.fn(async () => ({ queued: true })),
    startRecording: vi.fn(async () => ({ queued: true })),
    saveReplay: vi.fn(async () => ({ queued: true })),
    setMapScripts: vi.fn(async () => ({ queued: true })),
    setTeamColors: vi.fn(async () => ({ queued: true })),
    setObject: vi.fn(async () => ({ queued: true })),
    removeObject: vi.fn(async () => ({ queued: true })),
    clearObjects: vi.fn(async () => ({ queued: true })),
    setScoreboard: vi.fn(async () => ({ queued: true })),
    setMobileScoreboard: vi.fn(async () => ({ queued: true })),
    setScoreboardPopup: vi.fn(async () => ({ queued: true })),
    setRoomNotice: vi.fn(async () => ({ queued: true })),
    setGoalMessages: vi.fn(async () => ({ queued: true })),
    setPlayerSpawn: vi.fn(async () => ({ queued: true })),
    setPlayerAvatar: vi.fn(async () => ({ queued: true })),
    setPlayerColor: vi.fn(async () => ({ queued: true })),
    setPlayerLook: vi.fn(async () => ({ queued: true })),
    setTeamLook: vi.fn(async () => ({ queued: true })),
    setThreeMen: vi.fn(async () => ({ queued: true })),
    setKickoffTouch: vi.fn(async () => ({ queued: true })),
    setNoWaller: vi.fn(async () => ({ queued: true })),
    setEnergyRules: vi.fn(async () => ({ queued: true })),
    setGoalColor: vi.fn(async () => ({ queued: true })),
    setGoalTeam: vi.fn(async () => ({ queued: true })),
    setPlayerCard: vi.fn(async () => ({ queued: true })),
    scoreGoal: vi.fn(async () => ({ queued: true })),
    setField: vi.fn(async () => ({ queued: true })),
    setMap: vi.fn(async () => ({ queued: true })),
    setCustomStadium: vi.fn(async () => ({ queued: true })),
    setDefaultStadium: vi.fn(async () => ({ queued: true })),
    setKickRateLimit: vi.fn(async () => ({ queued: true })),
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

  it("accepts the full official room.create configuration", async () => {
    const roomRef: { room: RoomInfo | null } = { room: null };
    const createRoom = vi.fn(async () => {
      roomRef.room = {
        roomCode: "ABCDE",
        roomLink: null,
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
      request("room.create", {
        roomName: "  Arena  ",
        maxPlayers: 24,
        password: "pw",
        public: true,
        field: "futsal",
        map: { name: "Custom" },
        timeLimit: 5,
        scoreLimit: 3,
        teamsLock: true,
        discord: "https://discord.com/invite/abc123",
        platforms: "web",
        league: true,
        admins: ["a1"],
        playerName: "Host",
        noPlayer: true,
      }),
    );
    expect(response.ok).toBe(true);
    expect(createRoom).toHaveBeenCalledWith({
      roomName: "Arena",
      maxPlayers: 24,
      password: "pw",
      public: true,
      field: "futsal",
      map: { name: "Custom" },
      timeLimit: 5,
      scoreLimit: 3,
      teamsLock: true,
      discord: "https://discord.com/invite/abc123",
      platforms: "web",
      league: true,
      admins: ["a1"],
      playerName: "Host",
      noPlayer: true,
    });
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
      handler.handle(request("room.setPlayerTeam", { playerId: "p1", team: 0 })),
    ).resolves.toMatchObject({ ok: true, result: { queued: true } });
    expect(setPlayerTeam).toHaveBeenLastCalledWith({ playerId: "p1", team: "spec" });
    await expect(
      handler.handle(request("room.setPlayerTeam", { playerId: "p1", team: 1 })),
    ).resolves.toMatchObject({ ok: true, result: { queued: true } });
    expect(setPlayerTeam).toHaveBeenLastCalledWith({ playerId: "p1", team: "red" });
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

  it("serves official room read operations", async () => {
    const getPlayer = vi.fn(async () => null);
    const getScores = vi.fn(async () => null);
    const getBallPosition = vi.fn(async () => null);
    const getTeamCaptain = vi.fn(async () => null);
    const getMap = vi.fn(async () => null);
    const getScoreboard = vi.fn(async () => ({ rows: [] }));
    const getPlatforms = vi.fn(async () => "all" as const);
    const getLeague = vi.fn(async () => false);
    const getReclaimKey = vi.fn(async () => null);
    const getPlayerBadges = vi.fn(async () => null);
    const handler = new RepRequestHandler(
      operations({
        getPlayer,
        getScores,
        getBallPosition,
        getTeamCaptain,
        getMap,
        getScoreboard,
        getPlatforms,
        getLeague,
        getReclaimKey,
        getPlayerBadges,
      }),
    );

    await expect(
      handler.handle(request("room.getPlayer", { playerId: "p1" })),
    ).resolves.toMatchObject({ ok: true, result: null });
    expect(getPlayer).toHaveBeenCalledWith({ playerId: "p1" });
    await expect(handler.handle(request("room.getPlayerBadges", { playerId: "p1" }))).resolves.toMatchObject({
      ok: true,
      result: null,
    });
    expect(getPlayerBadges).toHaveBeenCalledWith({ playerId: "p1" });
    await expect(handler.handle(request("room.getScores"))).resolves.toMatchObject({
      ok: true,
      result: null,
    });
    await expect(handler.handle(request("room.getBallPosition"))).resolves.toMatchObject({
      ok: true,
      result: null,
    });
    await expect(
      handler.handle(request("room.getTeamCaptain", { team: "red" })),
    ).resolves.toMatchObject({ ok: true, result: null });
    expect(getTeamCaptain).toHaveBeenCalledWith({ team: "red" });
    await expect(handler.handle(request("room.getMap"))).resolves.toMatchObject({ ok: true, result: null });
    await expect(handler.handle(request("room.getScoreboard"))).resolves.toMatchObject({
      ok: true,
      result: { rows: [] },
    });
    await expect(handler.handle(request("room.getPlatforms"))).resolves.toMatchObject({
      ok: true,
      result: "all",
    });
    await expect(handler.handle(request("room.getLeague"))).resolves.toMatchObject({
      ok: true,
      result: false,
    });
    await expect(handler.handle(request("room.getReclaimKey"))).resolves.toMatchObject({
      ok: true,
      result: null,
    });
  });

  it("forwards the optional ball id to room.getBallPosition", async () => {
    const getBallPosition = vi.fn(async (params: { ballId?: string | null }) =>
      params.ballId == null ? { x: 1, y: 0, z: 2 } : null,
    );
    const handler = new RepRequestHandler(operations({ getBallPosition }));

    await expect(handler.handle(request("room.getBallPosition"))).resolves.toMatchObject({
      ok: true,
      result: { x: 1, y: 0, z: 2 },
    });
    await expect(
      handler.handle(request("room.getBallPosition", { ballId: "ball:1" })),
    ).resolves.toMatchObject({ ok: true, result: null });
    await expect(
      handler.handle(request("room.getBallPosition", { ballId: null })),
    ).resolves.toMatchObject({ ok: true, result: { x: 1, y: 0, z: 2 } });

    expect(getBallPosition.mock.calls).toEqual([
      [{}],
      [{ ballId: "ball:1" }],
      [{ ballId: null }],
    ]);
  });

  it("rejects malformed room.getBallPosition params", async () => {
    const getBallPosition = vi.fn(async () => null);
    const handler = new RepRequestHandler(operations({ getBallPosition }));

    for (const params of [{ ballId: "" }, { ballId: 3 }, { ballId: "x".repeat(129) }, { extra: true }]) {
      const response = await handler.handle(request("room.getBallPosition", params));
      expect(response).toMatchObject({ ok: false, error: { code: "INVALID_PARAMS" } });
    }
    expect(getBallPosition).not.toHaveBeenCalled();
  });

  it("applies official room settings and sounds", async () => {
    const playSound = vi.fn(async () => ({ queued: true }));
    const setRoomName = vi.fn(async () => ({ queued: true }));
    const setPublic = vi.fn(async () => ({ queued: true }));
    const setPassword = vi.fn(async () => ({ queued: true }));
    const setMaxPlayers = vi.fn(async () => ({ queued: true }));
    const setDiscord = vi.fn(async () => ({ queued: true }));
    const setPlatforms = vi.fn(async () => ({ queued: true }));
    const setLeague = vi.fn(async () => ({ queued: true }));
    const handler = new RepRequestHandler(
      operations({
        playSound,
        setRoomName,
        setPublic,
        setPassword,
        setMaxPlayers,
        setDiscord,
        setPlatforms,
        setLeague,
      }),
    );

    await expect(
      handler.handle(
        request("room.playSound", {
          name: "whistle",
          target: "red",
          volume: 0.5,
          pitch: 1.25,
          at: { x: 1, z: 2 },
        }),
      ),
    ).resolves.toMatchObject({ ok: true, result: { queued: true } });
    expect(playSound).toHaveBeenCalledWith({
      name: "whistle",
      target: "red",
      volume: 0.5,
      pitch: 1.25,
      at: { x: 1, z: 2 },
    });

    await handler.handle(request("room.setRoomName", { name: "Arena" }));
    expect(setRoomName).toHaveBeenCalledWith({ name: "Arena" });
    await handler.handle(request("room.setPublic", { enabled: false }));
    expect(setPublic).toHaveBeenCalledWith({ enabled: false });
    await handler.handle(request("room.setPassword", { password: "" }));
    expect(setPassword).toHaveBeenCalledWith({ password: "" });
    await handler.handle(request("room.setMaxPlayers", { maxPlayers: 8 }));
    expect(setMaxPlayers).toHaveBeenCalledWith({ maxPlayers: 8 });
    await handler.handle(request("room.setDiscord", { link: "discord.gg/abc123" }));
    expect(setDiscord).toHaveBeenCalledWith({ link: "discord.gg/abc123" });
    await handler.handle(request("room.setPlatforms", { platforms: "web" }));
    expect(setPlatforms).toHaveBeenCalledWith({ platforms: "web" });
    await handler.handle(request("room.setLeague", { enabled: true }));
    expect(setLeague).toHaveBeenCalledWith({ enabled: true });
  });

  it("serves A.4 player management reads and actions", async () => {
    const getSuspensions = vi.fn(async () => [{ id: "p1", team: "red" as const, seconds: 45 }]);
    const getAfkSeconds = vi.fn(async () => 30);
    const getPlayerEnergy = vi.fn(async () => 12);
    const clearBans = vi.fn(async () => ({ queued: true }));
    const reorderPlayers = vi.fn(async () => ({ queued: true }));
    const mutePlayer = vi.fn(async () => ({ queued: true }));
    const unmutePlayer = vi.fn(async () => ({ queued: true }));
    const setPlayerAfk = vi.fn(async () => ({ queued: true }));
    const setTeamCaptain = vi.fn(async () => ({ queued: true }));
    const setRoomAdmins = vi.fn(async () => ({ queued: true }));
    const setTeamsLock = vi.fn(async () => ({ queued: true }));
    const suspendPlayer = vi.fn(async () => ({ queued: true }));
    const setPlayerBadges = vi.fn(async () => ({ queued: true }));
    const setAfkSeconds = vi.fn(async () => ({ queued: true }));
    const setPlayerAfkPaused = vi.fn(async () => ({ queued: true }));
    const setPlayerEnergy = vi.fn(async () => ({ queued: true }));
    const handler = new RepRequestHandler(
      operations({
        getSuspensions,
        getAfkSeconds,
        getPlayerEnergy,
        clearBans,
        reorderPlayers,
        mutePlayer,
        unmutePlayer,
        setPlayerAfk,
        setTeamCaptain,
        setRoomAdmins,
        setTeamsLock,
        suspendPlayer,
        setPlayerBadges,
        setAfkSeconds,
        setPlayerAfkPaused,
        setPlayerEnergy,
      }),
    );

    await expect(handler.handle(request("room.getSuspensions"))).resolves.toMatchObject({
      ok: true,
      result: [{ id: "p1", team: "red", seconds: 45 }],
    });
    await expect(handler.handle(request("room.getAfkSeconds"))).resolves.toMatchObject({
      ok: true,
      result: 30,
    });
    await expect(
      handler.handle(request("room.getPlayerEnergy", { playerId: "p1" })),
    ).resolves.toMatchObject({ ok: true, result: 12 });
    expect(getPlayerEnergy).toHaveBeenCalledWith({ playerId: "p1" });

    await handler.handle(request("room.clearBans"));
    expect(clearBans).toHaveBeenCalledWith();
    await handler.handle(request("room.reorderPlayers", { ids: ["p1", "p2"], moveToTop: true }));
    expect(reorderPlayers).toHaveBeenCalledWith({ ids: ["p1", "p2"], moveToTop: true });
    await handler.handle(request("room.mutePlayer", { playerId: "p1", minutes: 5 }));
    expect(mutePlayer).toHaveBeenCalledWith({ playerId: "p1", minutes: 5 });
    await handler.handle(request("room.unmutePlayer", { playerId: "p1" }));
    expect(unmutePlayer).toHaveBeenCalledWith({ playerId: "p1" });
    await handler.handle(request("room.setPlayerAfk", { playerId: "p1", afk: true }));
    expect(setPlayerAfk).toHaveBeenCalledWith({ playerId: "p1", afk: true });
    await handler.handle(request("room.setTeamCaptain", { team: "red", playerId: "p1" }));
    expect(setTeamCaptain).toHaveBeenCalledWith({ team: "red", playerId: "p1" });
    await handler.handle(request("room.setRoomAdmins", { accountIds: ["a1"] }));
    expect(setRoomAdmins).toHaveBeenCalledWith({ accountIds: ["a1"] });
    await handler.handle(request("room.setTeamsLock", { locked: true }));
    expect(setTeamsLock).toHaveBeenCalledWith({ locked: true });
    await handler.handle(request("room.suspendPlayer", { playerId: "p1", seconds: 60 }));
    expect(suspendPlayer).toHaveBeenCalledWith({ playerId: "p1", seconds: 60 });
    await handler.handle(
      request("room.setPlayerBadges", {
        playerId: "p1",
        badges: [{ text: "MVP", bold: true, size: 12 }],
      }),
    );
    expect(setPlayerBadges).toHaveBeenCalledWith({
      playerId: "p1",
      badges: [{ text: "MVP", bold: true, size: 12 }],
    });
    await handler.handle(request("room.setAfkSeconds", { seconds: 0 }));
    expect(setAfkSeconds).toHaveBeenCalledWith({ seconds: 0 });
    await handler.handle(request("room.setPlayerAfkPaused", { playerId: "p1", paused: true }));
    expect(setPlayerAfkPaused).toHaveBeenCalledWith({ playerId: "p1", paused: true });
    await handler.handle(request("room.setPlayerEnergy", { playerId: "p1", points: 50 }));
    expect(setPlayerEnergy).toHaveBeenCalledWith({ playerId: "p1", points: 50 });
  });

  it("serves A.5 game control, fields and kick rate limits", async () => {
    const attack = () => ({ queued: true });
    const getKickRateLimit = vi.fn(async () => ({ min: 2, rate: 0, burst: 0 }));
    const pauseGame = vi.fn(async () => attack());
    const setField = vi.fn(async () => attack());
    const setMap = vi.fn(async () => attack());
    const setCustomStadium = vi.fn(async () => attack());
    const setDefaultStadium = vi.fn(async () => attack());
    const setKickRateLimit = vi.fn(async () => attack());
    const setTeamColors = vi.fn(async () => attack());
    const handler = new RepRequestHandler(
      operations({
        getKickRateLimit,
        pauseGame,
        setField,
        setMap,
        setCustomStadium,
        setDefaultStadium,
        setKickRateLimit,
        setTeamColors,
      }),
    );

    await handler.handle(
      request("room.pauseGame", {
        paused: true,
        freeze: {
          seconds: 2,
          countdown: false,
          banner: "OFFSIDE",
          sub: "Free kick Blue",
          color: "#ffd23f",
        },
      }),
    );
    expect(pauseGame).toHaveBeenCalledWith({
      paused: true,
      freeze: {
        seconds: 2,
        countdown: false,
        banner: "OFFSIDE",
        sub: "Free kick Blue",
        color: "#ffd23f",
      },
    });
    await handler.handle(
      request("room.setTeamColors", { team: 1, angle: 0, textColor: 0xffffff, colors: [0xff0000] }),
    );
    expect(setTeamColors).toHaveBeenCalledWith({
      team: "red", angle: 0, textColor: 0xffffff, colors: [0xff0000],
    });
    await handler.handle(request("room.setField", { field: "big" }));
    expect(setField).toHaveBeenCalledWith({ field: "big" });
    await handler.handle(request("room.setMap", { map: { format: "rbmap" } }));
    expect(setMap).toHaveBeenCalledWith({ map: { format: "rbmap" } });
    await handler.handle(request("room.setMap", { map: '{"format":"rbmap"}' }));
    expect(setMap).toHaveBeenLastCalledWith({ map: '{"format":"rbmap"}' });
    await handler.handle(request("room.setCustomStadium", { text: "<HaxBall_Stadium/>" }));
    expect(setCustomStadium).toHaveBeenCalledWith({ text: "<HaxBall_Stadium/>" });
    await handler.handle(request("room.setDefaultStadium", { name: "Big" }));
    expect(setDefaultStadium).toHaveBeenCalledWith({ name: "Big" });
    await handler.handle(request("room.setKickRateLimit", { min: 2, rate: 0, burst: 0 }));
    expect(setKickRateLimit).toHaveBeenCalledWith({ min: 2, rate: 0, burst: 0 });
    await handler.handle(request("room.setKickRateLimit"));
    expect(setKickRateLimit).toHaveBeenLastCalledWith({});

    await expect(handler.handle(request("room.getKickRateLimit"))).resolves.toMatchObject({
      ok: true,
      result: { min: 2, rate: 0, burst: 0 },
    });
  });

  it("rejects invalid room control parameters", async () => {
    const handler = new RepRequestHandler(operations());
    const cases: Array<[string, unknown]> = [
      ["room.sendAnnouncement", { message: "" }],
      ["room.sendAnnouncement", { message: "Hi", options: { type: "fatal" } }],
      ["room.sendChat", { message: "Hi", targetId: "" }],
      ["room.sendAnnouncement", { message: "Hi", options: { line: "no" } }],
      ["room.sendAnnouncement", { message: "Hi", options: { color: "" } }],
      ["room.sendAnnouncement", { message: "Hi\u0000", options: {} }],
      ["room.playSound", { name: "bell" }],
      ["room.playSound", { name: "horn", volume: 2.1 }],
      ["room.playSound", { name: "horn", pitch: 0.4 }],
      ["room.playSound", { name: "horn", at: { x: 1 } }],
      ["room.setPlayerTeam", { playerId: "p1", team: "green" }],
      ["room.setPlayerAdmin", { playerId: "p1", admin: "yes" }],
      ["room.kickPlayer", { playerId: "p1", reason: "x".repeat(101) }],
      ["room.pauseGame", { paused: "yes" }],
      ["room.setTimeLimit", { minutes: 100 }],
      ["room.setScoreLimit", { goals: 1.5 }],
      ["room.startGame", { extra: true }],
      ["room.reorderPlayers", { ids: [] }],
      ["room.mutePlayer", { playerId: "p1", minutes: -1 }],
      ["room.setPlayerAfk", { playerId: "p1", afk: "yes" }],
      ["room.setTeamCaptain", { team: "green" }],
      ["room.setRoomAdmins", { accountIds: ["a1", ""] }],
      ["room.setTeamsLock", { locked: 1 }],
      ["room.suspendPlayer", { playerId: "p1", seconds: -5 }],
      ["room.setAfkSeconds", { seconds: 4000 }],
      ["room.setPlayerAfkPaused", { playerId: "p1", paused: 1 }],
      ["room.setPlayerEnergy", { playerId: "p1", points: -1 }],
      ["room.setPlayerBadges", { playerId: "p1", badges: [{}, {}, {}, {}, {}] }],
      ["room.setPlayerBadges", { playerId: "p1", badges: [{ text: "x".repeat(15) }] }],
      ["room.setPlayerBadges", { playerId: "p1", badges: [{ text: "x", size: 10 }] }],
      ["room.setPlayerBadges", { playerId: "p1", badges: [{ icon: { paths: ["<svg>"] } }] }],
      ["room.setPlayerBadges", { playerId: "p1", badges: [{ color: "#zzz" }] }],
      ["room.setPlayerBadges", { playerId: "p1", badges: [{ time: { seconds: 3601 } }] }],
      ["room.setPlayerBadges", { playerId: "p1", badges: [{ title: "x".repeat(129) }] }],
      ["room.getPlayerEnergy", {}],
      ["room.pauseGame", { freeze: { color: "red" } }],
      ["room.pauseGame", { freeze: { seconds: 4000 } }],
      ["room.setField", { field: "moon" }],
      ["room.setMap", { map: "" }],
      ["room.setCustomStadium", { text: "" }],
      ["room.setDefaultStadium", { name: "" }],
      ["room.setKickRateLimit", { min: -1 }],
      ["room.setKickRateLimit", { rate: 1.5 }],
      ["room.setRoomName", { name: "   " }],
      ["room.setPassword", { password: "a\u0000b" }],
      ["room.setMaxPlayers", { maxPlayers: 1 }],
      ["room.setMaxPlayers", { maxPlayers: 25 }],
      ["room.setDiscord", { link: "not-a-discord-link" }],
      ["room.setPlatforms", { platforms: "console" }],
      ["room.setLeague", { enabled: "yes" }],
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
  it("validates and dispatches field operations", async () => {
    const setDiscProperties = vi.fn(async () => ({ queued: true }));
    const setPlayerLook = vi.fn(async () => ({ queued: true }));
    const setScoreboard = vi.fn(async () => ({ queued: true }));
    const setEnergyRules = vi.fn(async () => ({ queued: true }));
    const scoreGoal = vi.fn(async () => ({ queued: true }));
    const handler = new RepRequestHandler(
      operations({
        setDiscProperties,
        setPlayerLook,
        setScoreboard,
        setEnergyRules,
        scoreGoal,
      }),
    );

    await handler.handle(
      request("room.setDiscProperties", {
        index: 1,
        props: { xspeed: 4, cGroup: 258, color: "#ff0000", hidden: false },
      }),
    );
    expect(setDiscProperties).toHaveBeenCalledWith({
      index: 1,
      props: { xspeed: 4, cGroup: 258, color: "#ff0000", hidden: false },
    });

    await handler.handle(
      request("room.setPlayerLook", { playerId: "p1", look: { pattern: "star", color: "#ff0000" } }),
    );
    expect(setPlayerLook).toHaveBeenCalledWith({
      playerId: "p1",
      look: { pattern: "star", color: "#ff0000" },
    });

    await handler.handle(
      request("room.setScoreboard", {
        entries: ["Lives", { text: "Ana", pips: { count: 2, max: 3, color: "#00ff00" } }],
      }),
    );
    expect(setScoreboard).toHaveBeenCalledWith({
      entries: ["Lives", { text: "Ana", pips: { count: 2, max: 3, color: "#00ff00" } }],
    });

    await handler.handle(
      request("room.setEnergyRules", {
        rules: {
          label: "Boost",
          max: 100,
          start: 50,
          drain: 10,
          regen: 2,
          color: "#00ff00",
          effects: { speed: 1.5, size: 2 },
        },
      }),
    );
    expect(setEnergyRules).toHaveBeenCalledWith({
      rules: {
        label: "Boost",
        max: 100,
        start: 50,
        drain: 10,
        regen: 2,
        color: "#00ff00",
        effects: { speed: 1.5, size: 2 },
      },
    });

    await handler.handle(request("room.scoreGoal", { team: "red", scorerId: "p1" }));
    expect(scoreGoal).toHaveBeenCalledWith({ team: "red", scorerId: "p1" });

    for (const [method, params] of [
      ["room.getDiscProperties", { index: -1 }],
      ["room.setDiscProperties", { index: 0, props: { nope: 1 } }],
      ["room.setPlayerLook", { playerId: "p1", look: { pattern: "unknown" } }],
      ["room.setObject", { objectId: "x", object: { shape: "cube", at: [0, 0] } }],
      ["room.setScoreboard", { entries: [{ faded: true }] }],
      ["room.setScoreboardPopup", { lines: new Array(17).fill("x") }],
      ["room.setThreeMen", { value: "yes" }],
      ["room.setKickoffTouch", { value: -1 }],
      ["room.setEnergyRules", { rules: { label: "", max: 0, start: 0, drain: 0, regen: 0, color: "red", effects: {} } }],
      ["room.setGoalColor", { goal: 0, color: "red" }],
      ["room.scoreGoal", { team: "green" }],
    ] as const) {
      const response = await handler.handle(request(method, params));
      expect(response.ok).toBe(false);
      expect(response.error).toMatchObject({ code: "INVALID_PARAMS" });
    }
  });

  it("serves D.1-D.8 multi-ball, timer, HUD, geometry, effects, lights and bots", async () => {
    const setBall = vi.fn(async () => ({ queued: true }));
    const setTimer = vi.fn(async () => ({ queued: true }));
    const setHud = vi.fn(async () => ({ queued: true }));
    const setBarrier = vi.fn(async () => ({ queued: true }));
    const setMarker = vi.fn(async () => ({ queued: true }));
    const setLight = vi.fn(async () => ({ queued: true }));
    const addBot = vi.fn(async () => ({ queued: true }));
    const setBotHints = vi.fn(async () => ({ queued: true }));
    const getBalls = vi.fn(async () => []);
    const getTimers = vi.fn(async () => []);
    const getHud = vi.fn(async () => []);
    const getAreas = vi.fn(async () => []);
    const getPoints = vi.fn(async () => []);
    const isInArea = vi.fn(async () => true);
    const getLights = vi.fn(async () => []);
    const getGlobalLight = vi.fn(async () => null);
    const getBotHints = vi.fn(async () => ({ offside: 1 }));
    const handler = new RepRequestHandler(
      operations({
        setBall, setTimer, setHud, setBarrier, setMarker, setLight, addBot,
        setBotHints, getBalls, getTimers, getHud, getAreas, getPoints,
        isInArea, getLights, getGlobalLight, getBotHints,
      }),
    );

    await handler.handle(request("room.setBall", {
      ballId: "ball:0",
      props: { x: 1, z: 2, pattern: "football", texture: "leather", color: "#ffffff" },
    }));
    expect(setBall).toHaveBeenCalledWith({
      ballId: "ball:0",
      props: { x: 1, z: 2, pattern: "football", texture: "leather", color: "#ffffff" },
    });

    await handler.handle(request("room.setTimer", {
      timerId: "main", seconds: 30, options: { repeat: true, paused: false },
    }));
    expect(setTimer).toHaveBeenCalledWith({
      timerId: "main", seconds: 30, options: { repeat: true, paused: false },
    });

    await handler.handle(request("room.setHud", {
      hudId: "score",
      widget: {
        type: "bar", at: "top-left", value: 2, count: 5, size: "m",
        color: "#ff0000", steps: [{ at: 1, text: "Low", color: "#00ff00" }],
      },
    }));
    expect(setHud).toHaveBeenCalledWith({
      hudId: "score",
      widget: {
        type: "bar", at: "top-left", value: 2, count: 5, size: "m",
        color: "#ff0000", steps: [{ at: 1, text: "Low", color: "#00ff00" }],
      },
    });

    await handler.handle(request("room.setBarrier", {
      barrierId: "wall",
      barrier: {
        team: "red", line: { a: { x: 0, z: 0 }, b: { x: 1, z: 1 } },
        keep: "out", until: "kick", style: "wall", height: 2, color: "#ffffff",
      },
    }));
    expect(setBarrier).toHaveBeenCalledWith({
      barrierId: "wall",
      barrier: {
        team: "red", line: { a: { x: 0, z: 0 }, b: { x: 1, z: 1 } },
        keep: "out", until: "kick", style: "wall", height: 2, color: "#ffffff",
      },
    });

    await handler.handle(request("room.setMarker", {
      markerId: "dot", marker: { circle: { x: 0, z: 0, r: 2 }, style: "ground" },
    }));
    expect(setMarker).toHaveBeenCalledWith({
      markerId: "dot", marker: { circle: { x: 0, z: 0, r: 2 }, style: "ground" },
    });

    await handler.handle(request("room.setLight", {
      ids: ["l1", "l2"], props: { on: false, intensity: 2, color: "#ff0000" }, seconds: 5,
    }));
    expect(setLight).toHaveBeenCalledWith({
      ids: ["l1", "l2"], props: { on: false, intensity: 2, color: "#ff0000" }, seconds: 5,
    });

    await handler.handle(request("room.addBot", {
      team: "blue", options: { position: "ST", level: 5, brain: "press" },
    }));
    expect(addBot).toHaveBeenCalledWith({
      team: "blue", options: { position: "ST", level: 5, brain: "press" },
    });

    await handler.handle(request("room.setBotHints", { hints: { offside: 2, outOfPlay: true } }));
    expect(setBotHints).toHaveBeenCalledWith({ hints: { offside: 2, outOfPlay: true } });

    await expect(handler.handle(request("room.getBalls"))).resolves.toMatchObject({ ok: true });
    await expect(handler.handle(request("room.getTimers"))).resolves.toMatchObject({ ok: true });
    await expect(handler.handle(request("room.getHud"))).resolves.toMatchObject({ ok: true });
    await expect(handler.handle(request("room.getAreas"))).resolves.toMatchObject({ ok: true });
    await expect(handler.handle(request("room.getPoints"))).resolves.toMatchObject({ ok: true });
    await expect(handler.handle(request("room.getLights"))).resolves.toMatchObject({ ok: true });
    await expect(handler.handle(request("room.getGlobalLight"))).resolves.toMatchObject({ ok: true });
    await expect(handler.handle(request("room.getBotHints"))).resolves.toMatchObject({ ok: true });
    await expect(handler.handle(request("room.isInArea", { area: "goal", point: { x: 1, z: 1 } })))
      .resolves.toMatchObject({ ok: true, result: true });
    expect(isInArea).toHaveBeenCalledWith({ area: "goal", point: { x: 1, z: 1 } });

    for (const [method, params] of [
      ["room.setBall", { ballId: "", props: { x: 1 } }],
      ["room.setBall", { ballId: "ball", props: { pattern: "hex" } }],
      ["room.setBall", { ballId: "ball", props: { texture: "silk" } }],
      ["room.setTimer", { timerId: "main", seconds: -1 }],
      ["room.setHud", { hudId: "hud", widget: { type: "bar", count: 99 } }],
      ["room.setHud", { hudId: "hud", widget: { type: "text", icon: { paths: ["<script>"] } } }],
      ["room.setBarrier", { barrierId: "b", barrier: { color: "#ffffff" } }],
      ["room.setMarker", { markerId: "m", marker: { line: { a: {}, b: {} } } }],
      ["room.setLight", { ids: [], props: {} }],
      ["room.setGlobalLight", { props: { color: "red" } }],
      ["room.addBot", { team: "red", options: { level: 6 } }],
      ["room.setBotHints", { hints: { offside: 99 } }],
      ["room.isInArea", { area: -1, point: { x: 0, z: 0 } }],
    ] as const) {
      const response = await handler.handle(request(method, params));
      expect(response.ok).toBe(false);
      expect(response.error).toMatchObject({ code: "INVALID_PARAMS" });
    }
  });

  it("serves E replay and scripted-map operations", async () => {
    const startRecording = vi.fn(async () => ({ queued: true }));
    const saveReplay = vi.fn(async () => ({ queued: true }));
    const setMapScripts = vi.fn(async () => ({ queued: true }));
    const stopRecording = vi.fn(async () => ({ bytes: new Uint8Array([1, 2, 3, 4]) }));
    const getMapScript = vi.fn(async () => ({
      allowed: true,
      map: "rules.js",
      run: "map" as const,
      name: "Rules",
      off: false,
      error: null,
    }));
    const handler = new RepRequestHandler(
      operations({ startRecording, saveReplay, setMapScripts, stopRecording, getMapScript }),
    );

    await expect(handler.handle(request("room.startRecording"))).resolves.toMatchObject({
      ok: true,
      result: { queued: true },
    });
    expect(startRecording).toHaveBeenCalledTimes(1);

    const recording = await handler.handle(request("room.stopRecording"));
    expect(recording).toMatchObject({
      ok: true,
      result: { size: 4, sha256: expect.stringMatching(/^[a-f0-9]{64}$/) },
    });
    expect("binary" in recording && recording.binary.bytes).toEqual(
      new Uint8Array([1, 2, 3, 4]),
    );

    await handler.handle(request("room.saveReplay", {
      name: "match.rbr",
      bytes: new Uint8Array([9, 8, 7]),
    }));
    expect(saveReplay).toHaveBeenCalledWith({
      name: "match.rbr",
      bytes: new Uint8Array([9, 8, 7]),
    });

    await handler.handle(request("room.setMapScripts", { enabled: false }));
    expect(setMapScripts).toHaveBeenCalledWith({ enabled: false });

    await expect(handler.handle(request("room.getMapScript"))).resolves.toMatchObject({
      ok: true,
      result: { allowed: true, run: "map", name: "Rules" },
    });

    for (const [method, params] of [
      ["room.startRecording", { extra: true }],
      ["room.stopRecording", { extra: true }],
      ["room.saveReplay", { name: "", bytes: new Uint8Array([1]) }],
      ["room.saveReplay", { name: "x/y", bytes: new Uint8Array([1]) }],
      ["room.saveReplay", { name: "match", bytes: [] }],
      ["room.setMapScripts", { enabled: "yes" }],
      ["room.getMapScript", { extra: true }],
    ] as const) {
      const response = await handler.handle(request(method, params));
      expect(response.ok).toBe(false);
      expect(response.error).toMatchObject({ code: "INVALID_PARAMS" });
    }
  });

});
