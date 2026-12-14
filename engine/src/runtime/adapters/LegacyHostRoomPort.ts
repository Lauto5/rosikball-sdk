import {
  HostOperationError,
  RoomClosedError,
  UnsupportedHostOperationError,
} from "../../errors.js";
import type {
  BallSnapshot,
  BotHints,
  DiscSnapshot,
  GameTimerSnapshot,
  GlobalLightSnapshot,
  HudSnapshot,
  LightSnapshot,
  NamedPoint,
  PlayerEffect,
  MapScriptStatus,
  RecordingBytes,
  RoomArea,
  RoomBarrier,
  RoomMarker,
  Vec2,
  EnergyRules,
  HostActionResult,
  HostEvent,
  HostRoomAction,
  PlatformRule,
  PlayerBadge,
  PlayerLook,
  RoomGoal,
  RoomObjectDefinition,
  RoomZone,
  PlayerSnapshot,
  PlayerSuspensionEntry,
  RoomInfoSnapshot,
  RoomKickRateLimit,
  RoomMap,
  RoomScores,
  Vec3,
} from "../../application/ports/contracts.js";
import type {
  HostEventListener,
  HostRoomPort,
} from "../../application/ports/HostRoomPort.js";
import { RoomEventBridge } from "../../room/eventBridge.js";
import {
  readPlayers,
  readRoomInfo,
  toPlayerSnapshotOrNull,
} from "../../room/snapshots.js";
import type { RosikRoom } from "../host/host.types.js";

type LegacyRoomMethod = (...args: unknown[]) => unknown;

interface ActionInvocation {
  method: string;
  args: unknown[];
}

function actionInvocation(action: HostRoomAction): ActionInvocation {
  switch (action.type) {
    case "sendAnnouncement":
      return {
        method: "sendAnnouncement",
        args: [action.message, action.targetId ?? null, action.options ?? {}],
      };
    case "sendChat":
      return {
        method: "sendChat",
        args: [action.message, action.targetId ?? null],
      };
    case "playSound": {
      const options: Record<string, unknown> = {};
      if (action.volume !== undefined) options.volume = action.volume;
      if (action.pitch !== undefined) options.pitch = action.pitch;
      if (action.at !== undefined) options.at = action.at;
      return {
        method: "playSound",
        args: [action.name, action.target ?? null, options],
      };
    }
    case "setPlayerTeam":
      return {
        method: "setPlayerTeam",
        args: [action.playerId, action.team],
      };
    case "setPlayerAdmin":
      return {
        method: "setPlayerAdmin",
        args: [action.playerId, action.admin ?? true],
      };
    case "kickPlayer":
      return {
        method: "kickPlayer",
        args: [action.playerId, action.reason ?? "", action.ban ?? false],
      };
    case "clearBan":
      return { method: "clearBan", args: [action.playerId] };
    case "clearBans":
      return { method: "clearBans", args: [] };
    case "reorderPlayers":
      return {
        method: "reorderPlayers",
        args: [action.ids, action.moveToTop ?? false],
      };
    case "mutePlayer":
      return {
        method: "mutePlayer",
        args: [action.playerId, action.minutes],
      };
    case "unmutePlayer":
      return { method: "unmutePlayer", args: [action.playerId] };
    case "setPlayerAfk":
      return {
        method: "setPlayerAfk",
        args: [action.playerId, action.afk],
      };
    case "setTeamCaptain":
      return {
        method: "setTeamCaptain",
        args: [action.team, action.playerId],
      };
    case "setRoomAdmins":
      return { method: "setRoomAdmins", args: [action.accountIds] };
    case "setTeamsLock":
      return { method: "setTeamsLock", args: [action.locked] };
    case "suspendPlayer":
      return {
        method: "suspendPlayer",
        args: [action.playerId, action.seconds],
      };
    case "setPlayerBadges":
      return {
        method: "setPlayerBadges",
        args: [action.playerId, action.badges],
      };
    case "setAfkSeconds":
      return { method: "setAfkSeconds", args: [action.seconds] };
    case "setPlayerAfkPaused":
      return {
        method: "setPlayerAfkPaused",
        args: [action.playerId, action.paused],
      };
    case "setPlayerEnergy":
      return {
        method: "setPlayerEnergy",
        args: [action.playerId, action.points],
      };
    case "setDiscProperties":
      return {
        method: "setDiscProperties",
        args: [action.index, action.props],
      };
    case "setPlayerDiscProperties":
      return {
        method: "setPlayerDiscProperties",
        args: [action.playerId, action.props],
      };
    case "setBallProperties":
      return {
        method: "setBallProperties",
        args:
          action.ballId === undefined || action.ballId === null
            ? [action.props]
            : [action.props, action.ballId],
      };
    case "setBall":
      return {
        method: "setBall",
        args: [action.ballId, action.props],
      };
    case "removeBall":
      return { method: "removeBall", args: [action.ballId] };
    case "clearBalls":
      return { method: "clearBalls", args: [] };
    case "setTimer":
      return {
        method: "setTimer",
        args: [
          action.timerId,
          action.seconds,
          action.options ?? {},
        ],
      };
    case "clearTimer":
      return { method: "clearTimer", args: [action.timerId] };
    case "clearTimers":
      return { method: "clearTimers", args: [] };
    case "setHud":
      return { method: "setHud", args: [action.hudId, action.widget] };
    case "clearHud":
      return { method: "clearHud", args: [] };
    case "setBarrier":
      return {
        method: "setBarrier",
        args: [action.barrierId, action.barrier],
      };
    case "clearBarriers":
      return { method: "clearBarriers", args: [] };
    case "setMarker":
      return {
        method: "setMarker",
        args: [action.markerId, action.marker],
      };
    case "clearMarkers":
      return { method: "clearMarkers", args: [] };
    case "setPlayerEffect":
      return {
        method: "setPlayerEffect",
        args: [action.playerId, action.name, action.effect],
      };
    case "setLight":
      return {
        method: "setLight",
        args: [action.ids, action.props, action.seconds ?? 0],
      };
    case "setGlobalLight":
      return {
        method: "setGlobalLight",
        args: [action.props, action.seconds ?? 0],
      };
    case "resetLights":
      return { method: "resetLights", args: [action.seconds ?? 0] };
    case "addBot":
      return {
        method: "addBot",
        args: [action.team, action.options ?? {}],
      };
    case "removeBot":
      return { method: "removeBot", args: [action.playerId] };
    case "setBotTarget":
      return {
        method: "setBotTarget",
        args: [action.playerId, action.point],
      };
    case "setBotAim":
      return {
        method: "setBotAim",
        args: [action.playerId, action.point],
      };
    case "setBotHints":
      return { method: "setBotHints", args: [action.hints] };
    case "startRecording":
      return { method: "startRecording", args: [] };
    case "stopRecording":
      return { method: "stopRecording", args: [] };
    case "saveReplay":
      return { method: "saveReplay", args: [action.bytes, action.name] };
    case "setMapScripts":
      return { method: "setMapScripts", args: [action.enabled] };
    case "setTeamColors":
      return {
        method: "setTeamColors",
        args: [action.team, action.angle, action.textColor, action.colors],
      };
    case "setObject":
      return {
        method: "setObject",
        args: [action.objectId, action.object],
      };
    case "removeObject":
      return { method: "removeObject", args: [action.objectId] };
    case "clearObjects":
      return { method: "clearObjects", args: [] };
    case "setScoreboard":
      return { method: "setScoreboard", args: [action.entries] };
    case "setMobileScoreboard":
      return {
        method: "setMobileScoreboard",
        args:
          action.playerId === undefined || action.playerId === null
            ? [action.board]
            : [action.board, action.playerId],
      };
    case "setScoreboardPopup":
      return { method: "setScoreboardPopup", args: [action.lines] };
    case "setRoomNotice":
      return { method: "setRoomNotice", args: [action.notice] };
    case "setGoalMessages":
      return { method: "setGoalMessages", args: [action.enabled] };
    case "setPlayerSpawn":
      return {
        method: "setPlayerSpawn",
        args: [action.playerId, action.point],
      };
    case "setPlayerAvatar":
      return {
        method: "setPlayerAvatar",
        args: [action.playerId, action.avatar],
      };
    case "setPlayerColor":
      return {
        method: "setPlayerColor",
        args: [action.playerId, action.color],
      };
    case "setPlayerLook":
      return { method: "setPlayerLook", args: [action.playerId, action.look] };
    case "setTeamLook":
      return { method: "setTeamLook", args: [action.team, action.look] };
    case "setThreeMen":
      return { method: "setThreeMen", args: [action.value] };
    case "setKickoffTouch":
      return { method: "setKickoffTouch", args: [action.value] };
    case "setNoWaller":
      return { method: "setNoWaller", args: [action.value] };
    case "setEnergyRules":
      return { method: "setEnergyRules", args: [action.rules] };
    case "setGoalColor":
      return { method: "setGoalColor", args: [action.goal, action.color] };
    case "setGoalTeam":
      return { method: "setGoalTeam", args: [action.goal, action.team] };
    case "setPlayerCard":
      return {
        method: "setPlayerCard",
        args: [action.playerId, action.lines],
      };
    case "scoreGoal":
      return {
        method: "scoreGoal",
        args:
          action.scorerId === null
            ? [action.team, null]
            : [action.team, action.scorerId],
      };
    case "startGame":
      return { method: "startGame", args: [] };
    case "stopGame":
      return { method: "stopGame", args: [] };
    case "pauseGame":
      return {
        method: "pauseGame",
        args:
          action.freeze === undefined
            ? [action.paused ?? true, action.by ?? null]
            : [action.paused ?? true, action.by ?? null, action.freeze],
      };
    case "setTimeLimit":
      return { method: "setTimeLimit", args: [action.minutes] };
    case "setScoreLimit":
      return { method: "setScoreLimit", args: [action.goals] };
    case "setField":
      return { method: "setField", args: [action.field] };
    case "setMap":
      return { method: "setMap", args: [action.map] };
    case "setCustomStadium":
      return { method: "setCustomStadium", args: [action.text] };
    case "setDefaultStadium":
      return { method: "setDefaultStadium", args: [action.name] };
    case "setKickRateLimit":
      return {
        method: "setKickRateLimit",
        args: [action.min, action.rate, action.burst],
      };
    case "setRoomName":
      return { method: "setRoomName", args: [action.name] };
    case "setPublic":
      return { method: "setPublic", args: [action.enabled] };
    case "setPassword":
      return { method: "setPassword", args: [action.password] };
    case "setMaxPlayers":
      return { method: "setMaxPlayers", args: [action.maxPlayers] };
    case "setDiscord":
      return { method: "setDiscord", args: [action.link] };
    case "setPlatforms":
      return { method: "setPlatforms", args: [action.platforms] };
    case "setLeague":
      return { method: "setLeague", args: [action.enabled] };
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function clonePlain(value: unknown): unknown {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(clonePlain);
  const result: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (typeof entry !== "function") result[key] = clonePlain(entry);
  }
  return result;
}

function readVec3(value: unknown): Vec3 | null {
  if (!isRecord(value)) return null;
  if (
    typeof value.x !== "number" ||
    typeof value.y !== "number" ||
    typeof value.z !== "number" ||
    !Number.isFinite(value.x) ||
    !Number.isFinite(value.y) ||
    !Number.isFinite(value.z)
  ) {
    return null;
  }
  return { x: value.x, y: value.y, z: value.z };
}

function readScores(value: unknown): RoomScores | null {
  if (!isRecord(value)) return null;
  const { red, blue, time, timeLimit, scoreLimit, overtime, phase, kickoffTeam } = value;
  if (
    typeof red !== "number" ||
    typeof blue !== "number" ||
    typeof time !== "number" ||
    typeof timeLimit !== "number" ||
    typeof scoreLimit !== "number" ||
    typeof overtime !== "boolean" ||
    typeof phase !== "string"
  ) {
    return null;
  }
  return {
    red,
    blue,
    time,
    timeLimit,
    scoreLimit,
    overtime,
    phase,
    kickoffTeam: kickoffTeam === "red" || kickoffTeam === "blue" ? kickoffTeam : null,
  };
}

function readMap(value: unknown): RoomMap | null {
  if (!isRecord(value)) return null;
  if (typeof value.field !== "string") return null;
  return {
    field: value.field,
    name: typeof value.name === "string" ? value.name : "",
    author: typeof value.author === "string" ? value.author : "",
  };
}

function readPlatforms(value: unknown): PlatformRule | null {
  return value === "all" || value === "web" || value === "app" ? value : null;
}

/**
 * Adapts the legacy callback-based official room to HostRoomPort. It reuses
 * RoomEventBridge for event normalization and never exposes the live room.
 */
export class LegacyHostRoomPort implements HostRoomPort {
  private readonly room: RosikRoom;
  private readonly surface: Record<string, unknown>;
  private readonly closeRoom: () => Promise<void>;
  private readonly bridge: RoomEventBridge;
  private readonly listeners = new Set<HostEventListener>();
  private closed = false;
  private closePromise: Promise<void> | null = null;

  public constructor(room: RosikRoom, closeRoom: () => Promise<void>) {
    this.room = room;
    this.surface = room as unknown as Record<string, unknown>;
    this.closeRoom = closeRoom;
    this.bridge = new RoomEventBridge(room, (event) => this.emit(event));
    this.bridge.attach();
  }

  public getInfo(): RoomInfoSnapshot {
    return readRoomInfo(this.room);
  }

  public getPlayers(): PlayerSnapshot[] {
    return readPlayers(this.room);
  }

  public async getPlayer(playerId: string): Promise<PlayerSnapshot | null> {
    const player = await this.callRead("getPlayer", [playerId]);
    return toPlayerSnapshotOrNull(player);
  }

  public async getScores(): Promise<RoomScores | null> {
    return readScores(await this.callRead("getScores", []));
  }

  public async getBallPosition(
    ballId?: string | null,
  ): Promise<Vec3 | null> {
    const value = await this.callRead(
      "getBallPosition",
      ballId == null ? [] : [ballId],
    );
    return readVec3(value);
  }

  public async getTeamCaptain(team: "red" | "blue"): Promise<string | null> {
    const value = await this.callRead("getTeamCaptain", [team]);
    if (typeof value === "string") return value;
    if (isRecord(value) && (typeof value.id === "string" || typeof value.id === "number")) {
      return String(value.id);
    }
    return null;
  }

  public async getMap(): Promise<RoomMap | null> {
    return readMap(await this.callRead("getMap", []));
  }

  public async getScoreboard(): Promise<unknown> {
    return clonePlain(await this.callRead("getScoreboard", []));
  }

  public async getPlatforms(): Promise<PlatformRule | null> {
    return readPlatforms(await this.callRead("getPlatforms", []));
  }

  public async getLeague(): Promise<boolean | null> {
    const value = await this.callRead("getLeague", []);
    return typeof value === "boolean" ? value : null;
  }

  public async getReclaimKey(): Promise<string | null> {
    // `reclaimKey` is a property on the official room, not a method.
    const value = this.surface.reclaimKey;
    return typeof value === "string" && value.length > 0 ? value : null;
  }

  public async getPlayerBadges(playerId: string): Promise<PlayerBadge[] | null> {
    const value = await this.callRead("getPlayerBadges", [playerId]);
    if (!Array.isArray(value)) return null;
    return clonePlain(value) as PlayerBadge[];
  }

  public async getSuspensions(): Promise<PlayerSuspensionEntry[] | null> {
    const value = await this.callRead("getSuspensions", []);
    if (!Array.isArray(value)) return null;
    const result: PlayerSuspensionEntry[] = [];
    for (const entry of value) {
      if (!isRecord(entry)) continue;
      if (typeof entry.id !== "string" && typeof entry.id !== "number") continue;
      if (entry.team !== "red" && entry.team !== "blue") continue;
      if (typeof entry.seconds !== "number" || !Number.isFinite(entry.seconds)) continue;
      result.push({
        id: String(entry.id),
        team: entry.team,
        seconds: entry.seconds,
      });
    }
    return result;
  }

  public async getAfkSeconds(): Promise<number | null> {
    const value = await this.callRead("getAfkSeconds", []);
    return typeof value === "number" && Number.isFinite(value) ? value : null;
  }

  public async getPlayerEnergy(playerId: string): Promise<number | null> {
    const value = await this.callRead("getPlayerEnergy", [playerId]);
    return typeof value === "number" && Number.isFinite(value) ? value : null;
  }

  public async getKickRateLimit(): Promise<RoomKickRateLimit | null> {
    const value = await this.callRead("getKickRateLimit", []);
    if (!isRecord(value)) return null;
    const { min, rate, burst } = value;
    if (
      typeof min !== "number" ||
      typeof rate !== "number" ||
      typeof burst !== "number" ||
      !Number.isFinite(min) ||
      !Number.isFinite(rate) ||
      !Number.isFinite(burst)
    ) {
      return null;
    }
    return { min, rate, burst };
  }

  public async getDiscCount(): Promise<number> {
    const value = await this.callRead("getDiscCount", []);
    return typeof value === "number" && Number.isFinite(value) ? value : 0;
  }

  public async getDiscProperties(index: number): Promise<DiscSnapshot | null> {
    const value = await this.callRead("getDiscProperties", [index]);
    return isRecord(value) ? (clonePlain(value) as DiscSnapshot) : null;
  }

  public async getBalls(): Promise<BallSnapshot[]> {
    const value = await this.callRead("getBalls", []);
    return Array.isArray(value) ? (clonePlain(value) as BallSnapshot[]) : [];
  }

  public async getBallProperties(ballId?: string | null): Promise<BallSnapshot | null> {
    const value = await this.callRead(
      "getBallProperties",
      ballId == null ? [] : [ballId],
    );
    return isRecord(value) ? (clonePlain(value) as BallSnapshot) : null;
  }

  public async getPlayerDiscProperties(playerId: string): Promise<DiscSnapshot | null> {
    const value = await this.callRead("getPlayerDiscProperties", [playerId]);
    return isRecord(value) ? (clonePlain(value) as DiscSnapshot) : null;
  }

  public async getGoals(): Promise<RoomGoal[]> {
    const value = await this.callRead("getGoals", []);
    return Array.isArray(value) ? (clonePlain(value) as RoomGoal[]) : [];
  }

  public async getZones(): Promise<RoomZone[]> {
    const value = await this.callRead("getZones", []);
    return Array.isArray(value) ? (clonePlain(value) as RoomZone[]) : [];
  }

  public async getObjects(): Promise<Record<string, RoomObjectDefinition>> {
    const value = await this.callRead("getObjects", []);
    return isRecord(value)
      ? (clonePlain(value) as Record<string, RoomObjectDefinition>)
      : {};
  }

  public async getPlayerLook(playerId: string): Promise<PlayerLook | null> {
    const value = await this.callRead("getPlayerLook", [playerId]);
    return isRecord(value) ? (clonePlain(value) as PlayerLook) : null;
  }

  public async getTeamLook(team: "red" | "blue"): Promise<PlayerLook | null> {
    const value = await this.callRead("getTeamLook", [team]);
    return isRecord(value) ? (clonePlain(value) as PlayerLook) : null;
  }

  public async getThreeMen(): Promise<boolean | null> {
    const value = await this.callRead("getThreeMen", []);
    return typeof value === "boolean" ? value : null;
  }

  public async getKickoffTouch(): Promise<number | null> {
    const value = await this.callRead("getKickoffTouch", []);
    return typeof value === "number" && Number.isFinite(value) ? value : null;
  }

  public async getNoWaller(): Promise<boolean | null> {
    const value = await this.callRead("getNoWaller", []);
    return typeof value === "boolean" ? value : null;
  }

  public async getEnergyRules(): Promise<EnergyRules | false | null> {
    const value = await this.callRead("getEnergyRules", []);
    if (value === false || value === null) return value;
    return isRecord(value) ? (clonePlain(value) as EnergyRules) : null;
  }

  public async getTimers(): Promise<GameTimerSnapshot[]> {
    const value = await this.callRead("getTimers", []);
    return Array.isArray(value) ? (clonePlain(value) as GameTimerSnapshot[]) : [];
  }

  public async getHud(): Promise<HudSnapshot[]> {
    const value = await this.callRead("getHud", []);
    return Array.isArray(value) ? (clonePlain(value) as HudSnapshot[]) : [];
  }

  public async getAreas(): Promise<RoomArea[]> {
    const value = await this.callRead("getAreas", []);
    return Array.isArray(value) ? (clonePlain(value) as RoomArea[]) : [];
  }

  public async getPoints(): Promise<NamedPoint[]> {
    const value = await this.callRead("getPoints", []);
    return Array.isArray(value) ? (clonePlain(value) as NamedPoint[]) : [];
  }

  public async isInArea(area: string | number, point: Vec2): Promise<boolean> {
    const value = await this.callRead("isInArea", [area, point]);
    return value === true;
  }

  public async getBarriers(): Promise<RoomBarrier[]> {
    const value = await this.callRead("getBarriers", []);
    return Array.isArray(value) ? (clonePlain(value) as RoomBarrier[]) : [];
  }

  public async getMarkers(): Promise<RoomMarker[]> {
    const value = await this.callRead("getMarkers", []);
    return Array.isArray(value) ? (clonePlain(value) as RoomMarker[]) : [];
  }

  public async getPlayerEffects(playerId: string): Promise<PlayerEffect[]> {
    const value = await this.callRead("getPlayerEffects", [playerId]);
    return Array.isArray(value) ? (clonePlain(value) as PlayerEffect[]) : [];
  }

  public async getLights(): Promise<LightSnapshot[]> {
    const value = await this.callRead("getLights", []);
    return Array.isArray(value) ? (clonePlain(value) as LightSnapshot[]) : [];
  }

  public async getGlobalLight(): Promise<GlobalLightSnapshot | null> {
    const value = await this.callRead("getGlobalLight", []);
    return isRecord(value) ? (clonePlain(value) as GlobalLightSnapshot) : null;
  }

  public async getBotHints(): Promise<BotHints | null> {
    const value = await this.callRead("getBotHints", []);
    return isRecord(value) ? (clonePlain(value) as BotHints) : null;
  }

  public async getMapScript(): Promise<MapScriptStatus | null> {
    const value = await this.callRead("getMapScript", []);
    return isRecord(value) ? (clonePlain(value) as MapScriptStatus) : null;
  }

  public async stopRecording(): Promise<RecordingBytes> {
    const value = await this.callRead("stopRecording", []);
    if (value instanceof Uint8Array) return { bytes: value };
    if (value instanceof ArrayBuffer) return { bytes: new Uint8Array(value) };
    if (isRecord(value) && value.bytes instanceof Uint8Array) {
      return {
        bytes: value.bytes,
        ...(typeof value.name === "string" ? { name: value.name } : {}),
      };
    }
    throw new UnsupportedHostOperationError("stopRecording");
  }

  public async executeAction(
    action: HostRoomAction,
  ): Promise<HostActionResult> {
    if (this.closed) {
      throw new RoomClosedError(action.type);
    }
    const { method, args } = actionInvocation(action);
    const candidate = this.surface[method];
    if (typeof candidate !== "function") {
      throw new UnsupportedHostOperationError(method);
    }
    let result: unknown;
    try {
      result = await (candidate as LegacyRoomMethod).apply(this.room, args);
    } catch (error) {
      throw new HostOperationError(action.type, error);
    }
    return { queued: result !== false };
  }

  public onEvent(listener: HostEventListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public close(): Promise<void> {
    if (this.closePromise) return this.closePromise;
    this.closePromise = this.performClose();
    return this.closePromise;
  }

  private async callRead(method: string, args: unknown[]): Promise<unknown> {
    if (this.closed) throw new RoomClosedError(`read:${method}`);
    const candidate = this.surface[method];
    if (typeof candidate !== "function") {
      throw new UnsupportedHostOperationError(method);
    }
    try {
      return await (candidate as LegacyRoomMethod).apply(this.room, args);
    } catch (error) {
      throw new HostOperationError(`read:${method}`, error);
    }
  }

  private async performClose(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    this.bridge.detach();
    this.listeners.clear();
    await this.closeRoom();
  }

  private emit(event: HostEvent): void {
    for (const listener of [...this.listeners]) {
      try {
        listener(event);
      } catch {
        // A faulty subscriber must not break room callbacks or other listeners.
      }
    }
  }
}
