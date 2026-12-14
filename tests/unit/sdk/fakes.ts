import type { EngineBootstrapInfo } from "../../../src/application/ports/EngineBootstrapInfo.js";

import type { EngineExitInfo, EngineProcessPort } from "../../../src/application/ports/EngineProcessPort";
import type { RepConnectionPort } from "../../../src/application/ports/RepConnectionPort";

export const BOOTSTRAP: EngineBootstrapInfo = {
  host: "127.0.0.1",
  port: 12345,
  token: "test-token-0123456789",
  protocolVersion: 1,
};

export interface RecordedRequest {
  method: string;
  params: unknown;
}

type RequestHandler = (params: unknown) => unknown | Promise<unknown>;

export class FakeConnection implements RepConnectionPort {
  public readonly requests: RecordedRequest[] = [];
  public connectInfo: EngineBootstrapInfo | null = null;
  public connectCalls = 0;
  public disconnectCalls = 0;
  public connectError: Error | null = null;

  private readonly handlers = new Map<string, Set<(data: unknown) => void>>();
  private readonly disconnectHandlers = new Set<(error: Error) => void>();
  private readonly responses = new Map<string, RequestHandler>();

  public constructor() {
    this.responses.set("engine.getStatus", () => ({ state: "READY", roomCreated: false, connected: false }));
    this.responses.set("room.create", () => ({
      roomCode: "ABC123",
      roomLink: "http://localhost/?join=ABC123",
      gameRunning: false,
      playerCount: 0,
    }));
    this.responses.set("room.getInfo", () => ({
      roomCode: "ABC123",
      roomLink: "http://localhost/?join=ABC123",
      gameRunning: false,
      playerCount: 0,
    }));
    this.responses.set("room.getPlayers", () => []);
    this.responses.set("room.getPlayer", () => null);
    this.responses.set("room.getPlayerBadges", () => null);
    this.responses.set("room.getScores", () => null);
    this.responses.set("room.getBallPosition", () => null);
    this.responses.set("room.getTeamCaptain", () => null);
    this.responses.set("room.getMap", () => null);
    this.responses.set("room.getScoreboard", () => ({ rows: [] }));
    this.responses.set("room.getPlatforms", () => "all");
    this.responses.set("room.getLeague", () => false);
    this.responses.set("room.getReclaimKey", () => null);
    this.responses.set("room.getSuspensions", () => []);
    this.responses.set("room.getAfkSeconds", () => 30);
    this.responses.set("room.getPlayerEnergy", () => null);
    this.responses.set("room.getKickRateLimit", () => null);
    this.responses.set("room.getDiscCount", () => 3);
    this.responses.set("room.getDiscProperties", () => ({
      x: 0, y: 0, z: 0, xspeed: 0, yspeed: 0, zspeed: 0, radius: 0.5,
    }));
    this.responses.set("room.getBalls", () => []);
    this.responses.set("room.getBallProperties", () => ({
      id: "ball:0", x: 0, y: 0, z: 0, xspeed: 0, yspeed: 0, zspeed: 0,
      radius: 0.5, mass: 1, damping: 0, bounce: 0, playerBounce: 0,
      maxSpeed: 0, gravity: 0, pattern: "plain", texture: "smooth",
      color: null, color2: null, spawn: null, map: true, lastTouch: null,
    }));
    this.responses.set("room.getPlayerDiscProperties", () => null);
    this.responses.set("room.getGoals", () => []);
    this.responses.set("room.getZones", () => []);
    this.responses.set("room.getObjects", () => ({}));
    this.responses.set("room.getPlayerLook", () => null);
    this.responses.set("room.getTeamLook", () => null);
    this.responses.set("room.getThreeMen", () => null);
    this.responses.set("room.getKickoffTouch", () => 0);
    this.responses.set("room.getNoWaller", () => null);
    this.responses.set("room.getEnergyRules", () => null);
    this.responses.set("room.getTimers", () => []);
    this.responses.set("room.getHud", () => []);
    this.responses.set("room.getAreas", () => []);
    this.responses.set("room.getPoints", () => []);
    this.responses.set("room.isInArea", () => false);
    this.responses.set("room.getBarriers", () => []);
    this.responses.set("room.getMarkers", () => []);
    this.responses.set("room.getPlayerEffects", () => []);
    this.responses.set("room.getLights", () => []);
    this.responses.set("room.getGlobalLight", () => null);
    this.responses.set("room.getBotHints", () => null);
    this.responses.set("room.getMapScript", () => null);
    this.responses.set("room.stopRecording", () => new Uint8Array([1, 2, 3]));
    this.responses.set("room.close", () => ({ closed: true }));
    for (const method of [
      "room.sendAnnouncement",
      "room.sendChat",
      "room.playSound",
      "room.setPlayerTeam",
      "room.setPlayerAdmin",
      "room.kickPlayer",
      "room.clearBan",
      "room.startGame",
      "room.stopGame",
      "room.pauseGame",
      "room.setTimeLimit",
      "room.setScoreLimit",
      "room.setRoomName",
      "room.setPublic",
      "room.setPassword",
      "room.setMaxPlayers",
      "room.setDiscord",
      "room.setPlatforms",
      "room.setLeague",
      "room.clearBans",
      "room.reorderPlayers",
      "room.mutePlayer",
      "room.unmutePlayer",
      "room.setPlayerAfk",
      "room.setTeamCaptain",
      "room.setRoomAdmins",
      "room.setTeamsLock",
      "room.suspendPlayer",
      "room.setPlayerBadges",
      "room.setAfkSeconds",
      "room.setPlayerAfkPaused",
      "room.setPlayerEnergy",
      "room.setDiscProperties",
      "room.setPlayerDiscProperties",
      "room.setBall",
      "room.setBallProperties",
      "room.removeBall",
      "room.clearBalls",
      "room.setTimer",
      "room.clearTimer",
      "room.clearTimers",
      "room.setHud",
      "room.clearHud",
      "room.setBarrier",
      "room.clearBarriers",
      "room.setMarker",
      "room.clearMarkers",
      "room.setPlayerEffect",
      "room.setLight",
      "room.setGlobalLight",
      "room.resetLights",
      "room.addBot",
      "room.removeBot",
      "room.setBotTarget",
      "room.setBotAim",
      "room.setBotHints",
      "room.startRecording",
      "room.saveReplay",
      "room.setMapScripts",
      "room.setTeamColors",
      "room.setObject",
      "room.removeObject",
      "room.clearObjects",
      "room.setScoreboard",
      "room.setMobileScoreboard",
      "room.setScoreboardPopup",
      "room.setRoomNotice",
      "room.setGoalMessages",
      "room.setPlayerSpawn",
      "room.setPlayerAvatar",
      "room.setPlayerColor",
      "room.setPlayerLook",
      "room.setTeamLook",
      "room.setThreeMen",
      "room.setKickoffTouch",
      "room.setNoWaller",
      "room.setEnergyRules",
      "room.setGoalColor",
      "room.setGoalTeam",
      "room.setPlayerCard",
      "room.scoreGoal",
      "room.setField",
      "room.setMap",
      "room.setCustomStadium",
      "room.setDefaultStadium",
      "room.setKickRateLimit",
    ]) {
      this.responses.set(method, () => ({ queued: true }));
    }
  }

  public setResponse(method: string, handler: RequestHandler): void {
    this.responses.set(method, handler);
  }

  public async connect(info: EngineBootstrapInfo): Promise<void> {
    this.connectCalls += 1;
    if (this.connectError) throw this.connectError;
    this.connectInfo = info;
  }

  public async request<T = unknown>(method: string, params?: unknown): Promise<T> {
    this.requests.push({ method, params });
    const handler = this.responses.get(method);
    if (!handler) throw new Error(`Unexpected request: ${method}`);
    return (await handler(params)) as T;
  }

  public async requestBinary(method: string, params?: unknown): Promise<Uint8Array> {
    this.requests.push({ method, params });
    const handler = this.responses.get(method);
    if (!handler) throw new Error(`Unexpected request: ${method}`);
    const result = await handler(params);
    if (!(result instanceof Uint8Array)) {
      throw new Error(`Binary response expected for ${method}`);
    }
    return result;
  }

  public async requestWithBytes<T = unknown>(
    method: string,
    params: unknown,
    bytes: Uint8Array,
  ): Promise<T> {
    this.requests.push({ method, params: { ...(params as object), bytes } });
    const handler = this.responses.get(method);
    if (!handler) throw new Error(`Unexpected request: ${method}`);
    return (await handler(params)) as T;
  }

  public on(event: string, listener: (data: unknown) => void): () => void {
    let group = this.handlers.get(event);
    if (!group) {
      group = new Set();
      this.handlers.set(event, group);
    }
    group.add(listener);
    return () => group?.delete(listener);
  }

  public onDisconnect(listener: (error: Error) => void): () => void {
    this.disconnectHandlers.add(listener);
    return () => this.disconnectHandlers.delete(listener);
  }

  public async disconnect(): Promise<void> {
    this.disconnectCalls += 1;
  }

  public emit(event: string, data: unknown): void {
    for (const listener of this.handlers.get(event) ?? []) listener(data);
  }

  public emitDisconnect(error: Error): void {
    for (const listener of [...this.disconnectHandlers]) listener(error);
  }

  public methods(): string[] {
    return this.requests.map((request) => request.method);
  }
}

export class FakeProcessManager implements EngineProcessPort {
  public startCalls = 0;
  public stopCalls = 0;
  public startError: Error | null = null;
  public startGate: Promise<void> | null = null;

  private readonly exitListeners = new Set<(info: EngineExitInfo) => void>();

  public async start(): Promise<EngineBootstrapInfo> {
    this.startCalls += 1;
    if (this.startGate) await this.startGate;
    if (this.startError) throw this.startError;
    return BOOTSTRAP;
  }

  public async stop(): Promise<void> {
    this.stopCalls += 1;
  }

  public onExit(listener: (info: EngineExitInfo) => void): () => void {
    this.exitListeners.add(listener);
    return () => this.exitListeners.delete(listener);
  }

  public emitExit(info: EngineExitInfo = { code: 1, signal: null }): void {
    for (const listener of [...this.exitListeners]) listener(info);
  }
}

export const PLAYER = {
  id: "p1",
  name: "Alice",
  team: "red",
  admin: false,
  owner: true,
  bot: false,
  verified: true,
};
