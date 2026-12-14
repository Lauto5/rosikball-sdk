import type { Player, PlayerBadge, Suspension, Vec3 } from "../domain/entities/Player.js";
import type {
  AnnouncementOptions,
  FreezeOptions,
  KickRateLimit,
  PlaySoundOptions,
  PlayerTeamInput,
  TeamSideInput,
  RoomField,
  SoundName,
  SoundTarget,
} from "../domain/entities/RoomControl.js";
import type {
  AddBotOptions,
  BallProperties,
  BallSnapshot,
  BotHints,
  DiscProperties,
  DiscSnapshot,
  GameTimerOptions,
  GameTimerSnapshot,
  GlobalLightProps,
  GlobalLightSnapshot,
  HudSnapshot,
  HudWidget,
  LightProps,
  LightSnapshot,
  NamedPoint,
  PlayerEffect,
  MapScriptStatus,
  RoomArea,
  RoomBarrier,
  RoomMarker,
  EnergyRules,
  MobileScoreboardInput,
  RoomGoal,
  RoomNotice,
  RoomObjectDefinition,
  RoomObjects,
  RoomZone,
  ScoreboardInput,
  ScoreboardPopupInput,
  TeamColors,
} from "../domain/entities/RoomField.js";
import { normalizeTeamSide } from "../domain/entities/RoomControl.js";
import type { PlayerLook } from "../domain/entities/Player.js";
import type { RoomEvents } from "../domain/entities/RoomEvents.js";
import type {
  PlatformRule,
  RoomInfo,
  RoomMap,
  RoomScores,
} from "../domain/entities/RoomInfo.js";
import {
  EngineRequestError,
  PlayerNotFoundError,
  RoomClosedError,
  RoomOperationError,
  UnsupportedOperationError,
} from "../domain/errors/SdkError.js";
import {
  parseBadgesOrNull,
  parseBallOrNull,
  parseBalls,
  parseBarriers,
  parseBooleanOrNull,
  parseBotHintsOrNull,
  parseAreas,
  parseGlobalLightOrNull,
  parseHud,
  parseLights,
  parseMarkers,
  parseMapScriptOrNull,
  parsePlayerEffects,
  parsePoints,
  parseTimers,
  parseDiscOrNull,
  parseEnergyRulesOrNull,
  parseGoals,
  parseKickoffTouchOrNull,
  parseObjects,
  parsePlayerLookOrNull,
  parseThreeMenOrNull,
  parseZones,
  parseKickRateLimitOrNull,
  parseMap,
  parseNumberOrNull,
  parsePlatformOrNull,
  parsePlayer,
  parsePlayerOrNull,
  parsePlayers,
  parseRoomInfo,
  parseScores,
  parseStringOrNull,
  parseSuspensions,
  parseVec3,
} from "../application/mappers/room.js";
import type { RepConnectionPort } from "../application/ports/RepConnectionPort.js";
import { TypedEventEmitter } from "./events/TypedEventEmitter.js";

export interface RoomDependencies {
  link: string;
  connection: RepConnectionPort;
  onClosed?: () => void;
  onEventError?: (error: unknown) => void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseQueuedResult(value: unknown): boolean {
  if (!isRecord(value) || typeof value.queued !== "boolean") {
    throw new EngineRequestError("The engine returned an invalid room operation result.");
  }
  return value.queued;
}

/**
 * Public handle for the single room owned by a RosikBall SDK instance.
 */
export class Room {
  public readonly link: string;

  private readonly connection: RepConnectionPort;
  private readonly emitter = new TypedEventEmitter<RoomEvents>();
  private readonly unsubscribers: Array<() => void> = [];
  private readonly onClosed: (() => void) | undefined;
  private readonly onEventError: ((error: unknown) => void) | undefined;
  private closed = false;

  public constructor(dependencies: RoomDependencies) {
    this.link = dependencies.link;
    this.connection = dependencies.connection;
    this.onClosed = dependencies.onClosed;
    this.onEventError = dependencies.onEventError;
    this.subscribeEvents();
  }

  public async getInfo(): Promise<RoomInfo> {
    return this.parse(await this.request("room.getInfo"), parseRoomInfo);
  }

  public async isGameRunning(): Promise<boolean> {
    return (await this.getInfo()).gameRunning;
  }

  public async getPlayers(): Promise<Player[]> {
    return this.parse(await this.request("room.getPlayers"), parsePlayers);
  }

  public async getPlayer(playerId: string): Promise<Player | null> {
    return this.parse(await this.request("room.getPlayer", { playerId }), parsePlayerOrNull);
  }

  public async getPlayerBadges(playerId: string): Promise<PlayerBadge[] | null> {
    return this.parse(
      await this.request("room.getPlayerBadges", { playerId }),
      parseBadgesOrNull,
    );
  }

  public async getSuspensions(): Promise<Suspension[]> {
    return this.parse(await this.request("room.getSuspensions"), parseSuspensions);
  }

  public async getAfkSeconds(): Promise<number | null> {
    return this.parse(await this.request("room.getAfkSeconds"), parseNumberOrNull);
  }

  public async getPlayerEnergy(playerId: string): Promise<number | null> {
    return this.parse(
      await this.request("room.getPlayerEnergy", { playerId }),
      parseNumberOrNull,
    );
  }

  public async getKickRateLimit(): Promise<KickRateLimit | null> {
    return this.parse(
      await this.request("room.getKickRateLimit"),
      parseKickRateLimitOrNull,
    );
  }

  public async getDiscCount(): Promise<number> {
    const value = await this.request("room.getDiscCount");
    if (typeof value !== "number" || !Number.isFinite(value)) {
      throw new EngineRequestError("The engine returned an invalid disc count.");
    }
    return value;
  }

  public async getDiscProperties(index: number): Promise<DiscSnapshot | null> {
    return this.parse(
      await this.request("room.getDiscProperties", { index }),
      parseDiscOrNull,
    );
  }

  public async getBalls(): Promise<BallSnapshot[]> {
    return this.parse(await this.request("room.getBalls"), parseBalls);
  }

  public async getBallProperties(ballId?: string | null): Promise<BallSnapshot | null> {
    return this.parse(
      await this.request("room.getBallProperties", {
        ...(ballId !== undefined ? { ballId } : {}),
      }),
      parseBallOrNull,
    );
  }

  public async getPlayerDiscProperties(playerId: string): Promise<DiscSnapshot | null> {
    return this.parse(
      await this.request("room.getPlayerDiscProperties", { playerId }),
      parseDiscOrNull,
    );
  }

  public async getTimers(): Promise<GameTimerSnapshot[]> {
    return this.parse(await this.request("room.getTimers"), parseTimers);
  }

  public async getHud(): Promise<HudSnapshot[]> {
    return this.parse(await this.request("room.getHud"), parseHud);
  }

  public async getAreas(): Promise<RoomArea[]> {
    return this.parse(await this.request("room.getAreas"), parseAreas);
  }

  public async getPoints(): Promise<NamedPoint[]> {
    return this.parse(await this.request("room.getPoints"), parsePoints);
  }

  public async isInArea(area: string | number, point: { x: number; z: number }): Promise<boolean> {
    const value = await this.request("room.isInArea", { area, point });
    if (typeof value !== "boolean") {
      throw new EngineRequestError("The engine returned an invalid area result.");
    }
    return value;
  }

  public async getBarriers(): Promise<RoomBarrier[]> {
    return this.parse(await this.request("room.getBarriers"), parseBarriers);
  }

  public async getMarkers(): Promise<RoomMarker[]> {
    return this.parse(await this.request("room.getMarkers"), parseMarkers);
  }

  public async getPlayerEffects(playerId: string): Promise<PlayerEffect[]> {
    return this.parse(
      await this.request("room.getPlayerEffects", { playerId }),
      parsePlayerEffects,
    );
  }

  public async getLights(): Promise<LightSnapshot[]> {
    return this.parse(await this.request("room.getLights"), parseLights);
  }

  public async getGlobalLight(): Promise<GlobalLightSnapshot | null> {
    return this.parse(
      await this.request("room.getGlobalLight"),
      parseGlobalLightOrNull,
    );
  }

  public async getBotHints(): Promise<BotHints | null> {
    return this.parse(
      await this.request("room.getBotHints"),
      parseBotHintsOrNull,
    );
  }

  public async getMapScript(): Promise<MapScriptStatus | null> {
    return this.parse(
      await this.request("room.getMapScript"),
      parseMapScriptOrNull,
    );
  }

  public async getGoals(): Promise<RoomGoal[]> {
    return this.parse(await this.request("room.getGoals"), parseGoals);
  }

  public async getZones(): Promise<RoomZone[]> {
    return this.parse(await this.request("room.getZones"), parseZones);
  }

  public async getObjects(): Promise<RoomObjects> {
    return this.parse(await this.request("room.getObjects"), parseObjects);
  }

  public async getPlayerLook(playerId: string): Promise<PlayerLook | null> {
    return this.parse(
      await this.request("room.getPlayerLook", { playerId }),
      parsePlayerLookOrNull,
    );
  }

  public async getTeamLook(team: "red" | "blue"): Promise<PlayerLook | null> {
    return this.parse(
      await this.request("room.getTeamLook", { team }),
      parsePlayerLookOrNull,
    );
  }

  public async getThreeMen(): Promise<boolean | null> {
    return this.parse(
      await this.request("room.getThreeMen"),
      parseThreeMenOrNull,
    );
  }

  public async getKickoffTouch(): Promise<number | null> {
    return this.parse(
      await this.request("room.getKickoffTouch"),
      parseKickoffTouchOrNull,
    );
  }

  public async getNoWaller(): Promise<boolean | null> {
    return this.parse(
      await this.request("room.getNoWaller"),
      parseThreeMenOrNull,
    );
  }

  public async getEnergyRules(): Promise<EnergyRules | false | null> {
    return this.parse(
      await this.request("room.getEnergyRules"),
      parseEnergyRulesOrNull,
    );
  }

  public async getScores(): Promise<RoomScores | null> {
    return this.parse(await this.request("room.getScores"), parseScores);
  }

  public async getBallPosition(): Promise<Vec3 | null>;
  public async getBallPosition(ballId: string | null): Promise<Vec3 | null>;
  public async getBallPosition(
    ballId?: string | null,
  ): Promise<Vec3 | null> {
    const value = await this.request(
      "room.getBallPosition",
      ballId === undefined ? undefined : { ballId },
    );
    return this.parse(value, parseVec3);
  }

  public async getTeamCaptain(team: "red" | "blue"): Promise<string | null> {
    return this.parse(
      await this.request("room.getTeamCaptain", { team }),
      parseStringOrNull,
    );
  }

  public async getMap(): Promise<RoomMap | null> {
    return this.parse(await this.request("room.getMap"), parseMap);
  }

  public async getScoreboard(): Promise<unknown> {
    return this.request("room.getScoreboard");
  }

  public async getPlatforms(): Promise<PlatformRule | null> {
    return this.parse(await this.request("room.getPlatforms"), parsePlatformOrNull);
  }

  public async getLeague(): Promise<boolean | null> {
    return this.parse(await this.request("room.getLeague"), parseBooleanOrNull);
  }

  public async getReclaimKey(): Promise<string | null> {
    return this.parse(await this.request("room.getReclaimKey"), parseStringOrNull);
  }

  /**
   * Sends a system announcement. Returns true when the host queued it for the
   * next tick, false when the host declined it (for example while a map script
   * controls the room). Queued does not mean already displayed.
   */
  public sendAnnouncement(
    message: string,
    targetId?: string | null,
    options?: AnnouncementOptions,
  ): Promise<boolean> {
    return this.execute(
      "room.sendAnnouncement",
      {
        message,
        ...(targetId !== undefined ? { targetId } : {}),
        ...(options !== undefined ? { options } : {}),
      },
      targetId ?? undefined,
    );
  }

  /** Sends a host chat line to everyone or to one player. */
  public sendChat(message: string, targetId?: string | null): Promise<boolean> {
    return this.execute(
      "room.sendChat",
      { message, ...(targetId !== undefined ? { targetId } : {}) },
      targetId ?? undefined,
    );
  }

  public setPlayerTeam(playerId: string, team: PlayerTeamInput): Promise<boolean> {
    return this.execute("room.setPlayerTeam", { playerId, team }, playerId);
  }

  public setPlayerAdmin(playerId: string, admin: boolean): Promise<boolean> {
    return this.execute("room.setPlayerAdmin", { playerId, admin }, playerId);
  }

  public kickPlayer(playerId: string, reason?: string, ban = false): Promise<boolean> {
    return this.execute(
      "room.kickPlayer",
      { playerId, ...(reason !== undefined ? { reason } : {}), ban },
      playerId,
    );
  }

  public clearBan(playerId: string): Promise<boolean> {
    return this.execute("room.clearBan", { playerId });
  }

  public clearBans(): Promise<boolean> {
    return this.execute("room.clearBans", undefined);
  }

  public reorderPlayers(ids: string[], moveToTop?: boolean): Promise<boolean> {
    return this.execute("room.reorderPlayers", {
      ids,
      ...(moveToTop !== undefined ? { moveToTop } : {}),
    });
  }

  /** Mutes a player; `minutes` null is the host's default duration. */
  public mutePlayer(playerId: string, minutes?: number | null): Promise<boolean> {
    return this.execute(
      "room.mutePlayer",
      { playerId, minutes: minutes ?? null },
      playerId,
    );
  }

  public unmutePlayer(playerId: string): Promise<boolean> {
    return this.execute("room.unmutePlayer", { playerId }, playerId);
  }

  public setPlayerAfk(playerId: string, afk: boolean): Promise<boolean> {
    return this.execute("room.setPlayerAfk", { playerId, afk }, playerId);
  }

  /** Assigns a captain; `playerId` null clears the team's captain. */
  public setTeamCaptain(
    team: "red" | "blue",
    playerId: string | null,
  ): Promise<boolean> {
    return this.execute(
      "room.setTeamCaptain",
      { team, playerId },
      playerId ?? undefined,
    );
  }

  public setRoomAdmins(accountIds: string[]): Promise<boolean> {
    return this.execute("room.setRoomAdmins", { accountIds });
  }

  public setTeamsLock(locked: boolean): Promise<boolean> {
    return this.execute("room.setTeamsLock", { locked });
  }

  /** Suspends a player for game seconds; `seconds` null ends it now. */
  public suspendPlayer(playerId: string, seconds: number | null): Promise<boolean> {
    return this.execute(
      "room.suspendPlayer",
      { playerId, seconds },
      playerId,
    );
  }

  /** Replaces a player's card badges; null removes them. */
  public setPlayerBadges(
    playerId: string,
    badges: PlayerBadge[] | null,
  ): Promise<boolean> {
    return this.execute(
      "room.setPlayerBadges",
      { playerId, badges },
      playerId,
    );
  }

  /** Sets the room AFK threshold in seconds; 0 disables, null restores 30 s. */
  public setAfkSeconds(seconds: number | null): Promise<boolean> {
    return this.execute("room.setAfkSeconds", { seconds });
  }

  public setPlayerAfkPaused(playerId: string, paused: boolean): Promise<boolean> {
    return this.execute(
      "room.setPlayerAfkPaused",
      { playerId, paused },
      playerId,
    );
  }

  public setPlayerEnergy(playerId: string, points: number): Promise<boolean> {
    return this.execute(
      "room.setPlayerEnergy",
      { playerId, points },
      playerId,
    );
  }

  public setDiscProperties(
    index: number,
    props: DiscProperties | null,
  ): Promise<boolean> {
    return this.execute("room.setDiscProperties", { index, props });
  }

  public setPlayerDiscProperties(
    playerId: string,
    props: DiscProperties | null,
  ): Promise<boolean> {
    return this.execute(
      "room.setPlayerDiscProperties",
      { playerId, props },
      playerId,
    );
  }

  public setBall(ballId: string, props: BallProperties): Promise<boolean> {
    return this.execute("room.setBall", { ballId, props });
  }

  public setBallProperties(
    props: BallProperties | null,
    ballId?: string | null,
  ): Promise<boolean> {
    return this.execute("room.setBallProperties", {
      props,
      ...(ballId !== undefined ? { ballId } : {}),
    });
  }

  public removeBall(ballId: string): Promise<boolean> {
    return this.execute("room.removeBall", { ballId });
  }

  public clearBalls(): Promise<boolean> {
    return this.execute("room.clearBalls", undefined);
  }

  public setTimer(
    timerId: string,
    seconds: number,
    options?: GameTimerOptions,
  ): Promise<boolean> {
    return this.execute("room.setTimer", {
      timerId,
      seconds,
      ...(options !== undefined ? { options } : {}),
    });
  }

  public clearTimer(timerId: string): Promise<boolean> {
    return this.execute("room.clearTimer", { timerId });
  }

  public clearTimers(): Promise<boolean> {
    return this.execute("room.clearTimers", undefined);
  }

  public setHud(hudId: string, widget: HudWidget | null): Promise<boolean> {
    return this.execute("room.setHud", { hudId, widget });
  }

  public clearHud(): Promise<boolean> {
    return this.execute("room.clearHud", undefined);
  }

  public setBarrier(barrierId: string, barrier: RoomBarrier | null): Promise<boolean> {
    return this.execute("room.setBarrier", { barrierId, barrier });
  }

  public clearBarriers(): Promise<boolean> {
    return this.execute("room.clearBarriers", undefined);
  }

  public setMarker(markerId: string, marker: RoomMarker | null): Promise<boolean> {
    return this.execute("room.setMarker", { markerId, marker });
  }

  public clearMarkers(): Promise<boolean> {
    return this.execute("room.clearMarkers", undefined);
  }

  public setPlayerEffect(
    playerId: string,
    name: string,
    effect: PlayerEffect | null,
  ): Promise<boolean> {
    return this.execute(
      "room.setPlayerEffect",
      { playerId, name, effect },
      playerId,
    );
  }

  public setLight(
    ids: string | string[],
    props: LightProps,
    seconds?: number,
  ): Promise<boolean> {
    return this.execute("room.setLight", {
      ids,
      props,
      ...(seconds !== undefined ? { seconds } : {}),
    });
  }

  public setGlobalLight(props: GlobalLightProps, seconds?: number): Promise<boolean> {
    return this.execute("room.setGlobalLight", {
      props,
      ...(seconds !== undefined ? { seconds } : {}),
    });
  }

  public resetLights(seconds?: number): Promise<boolean> {
    return this.execute("room.resetLights", {
      ...(seconds !== undefined ? { seconds } : {}),
    });
  }

  public addBot(team: "red" | "blue", options?: AddBotOptions): Promise<boolean> {
    return this.execute("room.addBot", {
      team,
      ...(options !== undefined ? { options } : {}),
    });
  }

  public removeBot(playerId: string): Promise<boolean> {
    return this.execute("room.removeBot", { id: playerId });
  }

  public setBotTarget(
    playerId: string,
    point: { x: number; z: number } | null,
  ): Promise<boolean> {
    return this.execute("room.setBotTarget", { playerId, point }, playerId);
  }

  public setBotAim(
    playerId: string,
    point: { x: number; z: number } | null,
  ): Promise<boolean> {
    return this.execute("room.setBotAim", { playerId, point }, playerId);
  }

  public setBotHints(hints: BotHints | null): Promise<boolean> {
    return this.execute("room.setBotHints", { hints });
  }

  public setMapScripts(enabled: boolean): Promise<boolean> {
    return this.execute("room.setMapScripts", { enabled });
  }

  public startRecording(): Promise<boolean> {
    return this.execute("room.startRecording", undefined);
  }

  /** Stops recording and returns the replay bytes without JSON encoding them. */
  public async stopRecording(): Promise<Uint8Array> {
    return this.requestBinary("room.stopRecording");
  }

  /** Saves replay bytes through the official browser download workflow. */
  public async saveReplay(bytes: Uint8Array, name: string): Promise<boolean> {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength === 0) {
      throw new EngineRequestError("Replay bytes must be a non-empty Uint8Array.");
    }
    if (bytes.byteLength > 16 * 1024 * 1024) {
      throw new EngineRequestError("Replays cannot exceed the official 16 MB limit.");
    }
    if (typeof name !== "string" || name.length === 0 || name.length > 128) {
      throw new EngineRequestError("Replay name must be a non-empty string (max 128 characters).");
    }
    return this.execute("room.saveReplay", { name, bytes });
  }

  public setTeamColors(
    team: TeamSideInput,
    angle: number,
    textColor: number,
    colors: TeamColors,
  ): Promise<boolean> {
    return this.execute("room.setTeamColors", {
      team: normalizeTeamSide(team),
      angle,
      textColor,
      colors,
    });
  }

  public setObject(
    objectId: string,
    object: RoomObjectDefinition,
  ): Promise<boolean> {
    return this.execute("room.setObject", { objectId, object });
  }

  public removeObject(objectId: string): Promise<boolean> {
    return this.execute("room.removeObject", { objectId });
  }

  public clearObjects(): Promise<boolean> {
    return this.execute("room.clearObjects", undefined);
  }

  /** Replaces the scoreboard; null restores the score. */
  public setScoreboard(entries: ScoreboardInput | null): Promise<boolean> {
    return this.execute("room.setScoreboard", { entries });
  }

  public setMobileScoreboard(
    board: MobileScoreboardInput,
    playerId?: string | null,
  ): Promise<boolean> {
    return this.execute(
      "room.setMobileScoreboard",
      { board, ...(playerId !== undefined ? { playerId } : {}) },
      playerId ?? undefined,
    );
  }

  public setScoreboardPopup(lines: ScoreboardPopupInput | null): Promise<boolean> {
    return this.execute("room.setScoreboardPopup", { lines });
  }

  public setRoomNotice(notice: RoomNotice | string | null): Promise<boolean> {
    return this.execute("room.setRoomNotice", { notice });
  }

  public setGoalMessages(enabled: boolean): Promise<boolean> {
    return this.execute("room.setGoalMessages", { enabled });
  }

  public setPlayerSpawn(
    playerId: string,
    point: { x: number; z: number } | null,
  ): Promise<boolean> {
    return this.execute(
      "room.setPlayerSpawn",
      { playerId, point },
      playerId,
    );
  }

  public setPlayerAvatar(playerId: string, avatar: string | null): Promise<boolean> {
    return this.execute(
      "room.setPlayerAvatar",
      { playerId, avatar },
      playerId,
    );
  }

  public setPlayerColor(playerId: string, color: string | null): Promise<boolean> {
    return this.execute(
      "room.setPlayerColor",
      { playerId, color },
      playerId,
    );
  }

  public setPlayerLook(playerId: string, look: PlayerLook | null): Promise<boolean> {
    return this.execute("room.setPlayerLook", { playerId, look }, playerId);
  }

  public setTeamLook(team: "red" | "blue", look: PlayerLook | null): Promise<boolean> {
    return this.execute("room.setTeamLook", { team, look });
  }

  public setThreeMen(value: boolean | null): Promise<boolean> {
    return this.execute("room.setThreeMen", { value });
  }

  public setKickoffTouch(value: number | boolean | null): Promise<boolean> {
    return this.execute("room.setKickoffTouch", { value });
  }

  public setNoWaller(value: boolean | null): Promise<boolean> {
    return this.execute("room.setNoWaller", { value });
  }

  public setEnergyRules(rules: EnergyRules | false | null): Promise<boolean> {
    return this.execute("room.setEnergyRules", { rules });
  }

  public setGoalColor(goal: number, color: string | null): Promise<boolean> {
    return this.execute("room.setGoalColor", { goal, color });
  }

  public setGoalTeam(goal: number, team: "red" | "blue" | null): Promise<boolean> {
    return this.execute("room.setGoalTeam", { goal, team });
  }

  public setPlayerCard(
    playerId: string,
    lines: Array<string | { text: string; color?: string | null; bold?: boolean }> | null,
  ): Promise<boolean> {
    return this.execute("room.setPlayerCard", { playerId, lines }, playerId);
  }

  public scoreGoal(team: "red" | "blue", scorerId?: string | null): Promise<boolean> {
    return this.execute(
      "room.scoreGoal",
      { team, scorerId: scorerId ?? null },
      scorerId ?? undefined,
    );
  }

  /** Starts or restarts the match, matching the official host semantics. */
  public startGame(): Promise<boolean> {
    return this.execute("room.startGame", undefined);
  }

  public stopGame(): Promise<boolean> {
    return this.execute("room.stopGame", undefined);
  }

  /**
   * Pauses or resumes the match. A `freeze` turns the pause into a timed
   * freeze with an optional countdown, banner, subtitle and colour.
   */
  public pauseGame(
    paused = true,
    by?: string | null,
    freeze?: FreezeOptions,
  ): Promise<boolean> {
    return this.execute("room.pauseGame", {
      paused,
      by: by ?? null,
      ...(freeze !== undefined ? { freeze } : {}),
    });
  }

  public setTimeLimit(minutes: number): Promise<boolean> {
    return this.execute("room.setTimeLimit", { minutes });
  }

  public setScoreLimit(goals: number): Promise<boolean> {
    return this.execute("room.setScoreLimit", { goals });
  }

  public setField(field: RoomField): Promise<boolean> {
    return this.execute("room.setField", { field });
  }

  /** Uses a custom map: a .rbmap object or its JSON text. */
  public setMap(map: unknown): Promise<boolean> {
    return this.execute("room.setMap", { map });
  }

  /** Loads a HaxBall .hbs stadium from its text. */
  public setCustomStadium(text: string): Promise<boolean> {
    return this.execute("room.setCustomStadium", { text });
  }

  /** Switches to a built-in stadium by name, e.g. `Big`. */
  public setDefaultStadium(name: string): Promise<boolean> {
    return this.execute("room.setDefaultStadium", { name });
  }

  /** Sets the kick rate limit in 1/60 s frames; omitted values use defaults. */
  public setKickRateLimit(
    min?: number,
    rate?: number,
    burst?: number,
  ): Promise<boolean> {
    return this.execute("room.setKickRateLimit", {
      ...(min !== undefined ? { min } : {}),
      ...(rate !== undefined ? { rate } : {}),
      ...(burst !== undefined ? { burst } : {}),
    });
  }

  public playSound(
    sound: SoundName,
    target: SoundTarget = null,
    options?: PlaySoundOptions,
  ): Promise<boolean> {
    return this.execute("room.playSound", {
      name: sound,
      ...(target !== null ? { target } : {}),
      ...(options?.volume !== undefined ? { volume: options.volume } : {}),
      ...(options?.pitch !== undefined ? { pitch: options.pitch } : {}),
      ...(options?.at !== undefined ? { at: options.at } : {}),
    });
  }

  public setRoomName(name: string): Promise<boolean> {
    return this.execute("room.setRoomName", { name });
  }

  public setPublic(isPublic: boolean): Promise<boolean> {
    return this.execute("room.setPublic", { enabled: isPublic });
  }

  public setPassword(password: string | null): Promise<boolean> {
    return this.execute("room.setPassword", { password: password ?? "" });
  }

  public setMaxPlayers(maxPlayers: number): Promise<boolean> {
    return this.execute("room.setMaxPlayers", { maxPlayers });
  }

  public setDiscord(discord: string | null): Promise<boolean> {
    return this.execute("room.setDiscord", { link: discord ?? "" });
  }

  public setPlatforms(platforms: PlatformRule): Promise<boolean> {
    return this.execute("room.setPlatforms", { platforms });
  }

  public setLeague(league: boolean): Promise<boolean> {
    return this.execute("room.setLeague", { enabled: league });
  }

  public async close(): Promise<void> {
    if (this.closed) return;
    try {
      await this.request("room.close");
    } finally {
      this.markClosed();
    }
  }

  public on<K extends keyof RoomEvents>(event: K, listener: (payload: RoomEvents[K]) => void): () => void {
    return this.emitter.on(event, listener);
  }

  public off<K extends keyof RoomEvents>(event: K, listener: (payload: RoomEvents[K]) => void): void {
    this.emitter.off(event, listener);
  }

  /** @internal Called by the SDK during shutdown or after a fatal error. */
  public markClosed(): void {
    if (this.closed) return;
    this.closed = true;
    for (const unsubscribe of this.unsubscribers.splice(0)) {
      try {
        unsubscribe();
      } catch {
        // Event bridge cleanup must be best-effort.
      }
    }
    this.emitter.removeAllListeners();
    this.onClosed?.();
  }

  private async execute(method: string, params: unknown, playerId?: string): Promise<boolean> {
    try {
      const bytes =
        method === "room.saveReplay" &&
        typeof params === "object" &&
        params !== null &&
        "bytes" in params
          ? (params as { bytes: Uint8Array }).bytes
          : undefined;
      const result = bytes
        ? await this.requestWithBytes(method, { name: (params as { name: string }).name }, bytes)
        : await this.request(method, params);
      return parseQueuedResult(result);
    } catch (error) {
      if (error instanceof EngineRequestError) {
        if (error.repCode === "PLAYER_NOT_FOUND") {
          throw new PlayerNotFoundError(playerId ?? "unknown", { cause: error });
        }
        if (error.repCode === "ROOM_ACTION_REJECTED") {
          throw new RoomOperationError(`The official host rejected the "${method}" operation.`, {
            cause: error,
          });
        }
        if (error.repCode === "UNSUPPORTED_OPERATION") {
          throw new UnsupportedOperationError(
            `This RosikBall host does not support the "${method}" operation.`,
            { cause: error },
          );
        }
      }
      throw error;
    }
  }

  private async requestBinary(method: string, params?: unknown): Promise<Uint8Array> {
    if (this.closed) throw new RoomClosedError();
    try {
      return await this.connection.requestBinary(method, params);
    } catch (error) {
      if (error instanceof EngineRequestError && error.repCode === "ROOM_NOT_FOUND") {
        this.markClosed();
        throw new RoomClosedError("The room no longer exists.", { cause: error });
      }
      throw error;
    }
  }

  private async requestWithBytes(
    method: string,
    params: unknown,
    bytes: Uint8Array,
  ): Promise<unknown> {
    if (this.closed) throw new RoomClosedError();
    try {
      return await this.connection.requestWithBytes(method, params, bytes);
    } catch (error) {
      if (error instanceof EngineRequestError && error.repCode === "ROOM_NOT_FOUND") {
        this.markClosed();
        throw new RoomClosedError("The room no longer exists.", { cause: error });
      }
      throw error;
    }
  }

  private async request(method: string, params?: unknown): Promise<unknown> {
    if (this.closed) throw new RoomClosedError();
    try {
      return await this.connection.request(method, params);
    } catch (error) {
      if (error instanceof EngineRequestError && error.repCode === "ROOM_NOT_FOUND") {
        this.markClosed();
        throw new RoomClosedError("The room no longer exists.", { cause: error });
      }
      throw error;
    }
  }

  private parse<T>(value: unknown, parser: (input: unknown) => T): T {
    try {
      return parser(value);
    } catch (error) {
      this.onEventError?.(error);
      throw error;
    }
  }

  private subscribeEvents(): void {
    this.unsubscribers.push(
      this.connection.on("room.link", (data) => {
        this.emitSafely("roomLink", () => {
          if (!isRecord(data)) throw new Error("Invalid roomLink payload.");
          return { link: readString(data.link, "link"), code: readString(data.code, "code") };
        });
      }),
      this.connection.on("room.playerJoin", (data) => {
        this.emitSafely("playerJoin", () => parsePlayer(data));
      }),
      this.connection.on("room.playerLeave", (data) => {
        this.emitSafely("playerLeave", () => {
          if (!isRecord(data)) throw new Error("Invalid playerLeave payload.");
          const player = parsePlayer(data.player);
          const reason = typeof data.reason === "string" ? data.reason : undefined;
          return { player, ...(reason !== undefined ? { reason } : {}) };
        });
      }),
      this.connection.on("room.playerKicked", (data) => {
        this.emitSafely("playerKicked", () => {
          if (!isRecord(data)) throw new Error("Invalid playerKicked payload.");
          const reason = typeof data.reason === "string" ? data.reason : undefined;
          return {
            player: parsePlayer(data.player),
            ...(reason !== undefined ? { reason } : {}),
            ban: data.ban === true,
            byPlayer: data.byPlayer === null ? null : parsePlayer(data.byPlayer),
          };
        });
      }),
      this.connection.on("room.playerChat", (data) => {
        this.emitSafely("playerChat", () => {
          if (!isRecord(data)) throw new Error("Invalid playerChat payload.");
          const scope =
            data.scope === "team" || data.scope === "private" ? data.scope : "all";
          return {
            player: parsePlayer(data.player),
            text: readString(data.text, "text"),
            scope,
            to: data.to === null ? null : parsePlayer(data.to),
          };
        });
      }),
      this.connection.on("room.playerTeamChange", (data) => {
        this.emitSafely("playerTeamChange", () => this.readPlayerChange(data));
      }),
      this.connection.on("room.playerAdminChange", (data) => {
        this.emitSafely("playerAdminChange", () => this.readPlayerChange(data));
      }),
      this.connection.on("room.playerAfkChange", (data) => {
        this.emitSafely("playerAfkChange", () => {
          if (!isRecord(data)) throw new Error("Invalid playerAfkChange payload.");
          const by =
            data.by === "self" || data.by === "idle" || data.by === "back"
              ? data.by
              : "script";
          return { player: parsePlayer(data.player), afk: data.afk === true, by };
        });
      }),
      this.connection.on("room.teamsLockChange", (data) => {
        this.emitSafely("teamsLockChange", () => {
          if (!isRecord(data)) throw new Error("Invalid teamsLockChange payload.");
          return {
            locked: data.locked === true,
            byPlayer: data.byPlayer === null ? null : parsePlayer(data.byPlayer),
          };
        });
      }),
      this.connection.on("room.leagueChange", (data) => {
        this.emitSafely("leagueChange", () => {
          if (!isRecord(data)) throw new Error("Invalid leagueChange payload.");
          return {
            on: data.on === true,
            byPlayer: data.byPlayer === null ? null : parsePlayer(data.byPlayer),
          };
        });
      }),
      this.connection.on("room.leagueMatchStart", (data) => {
        this.emitSafely("leagueMatchStart", () => {
          if (!isRecord(data)) throw new Error("Invalid leagueMatchStart payload.");
          return { code: readString(data.code, "code") };
        });
      }),
      this.connection.on("room.matchPublished", (data) => {
        this.emitSafely("matchPublished", () => {
          if (!isRecord(data)) throw new Error("Invalid matchPublished payload.");
          return { code: readString(data.code, "code"), report: data.report };
        });
      }),
      this.connection.on("room.gameStart", (data) => {
        this.emitSafely("gameStart", () => ({ player: this.readOptionalPlayer(data) }));
      }),
      this.connection.on("room.gameStop", (data) => {
        this.emitSafely("gameStop", () => ({ player: this.readOptionalPlayer(data) }));
      }),
      this.connection.on("room.gamePause", (data) => {
        this.emitSafely("gamePause", () => ({ player: this.readOptionalPlayer(data) }));
      }),
      this.connection.on("room.gameUnpause", (data) => {
        this.emitSafely("gameUnpause", () => ({ player: this.readOptionalPlayer(data) }));
      }),
      this.connection.on("room.stadiumChange", (data) => {
        this.emitSafely("stadiumChange", () => {
          if (!isRecord(data)) throw new Error("Invalid stadiumChange payload.");
          return {
            name: readString(data.name, "name"),
            byPlayer: data.byPlayer === null ? null : parsePlayer(data.byPlayer),
          };
        });
      }),
      this.connection.on("room.kickRateLimitSet", (data) => {
        this.emitSafely("kickRateLimitSet", () => {
          if (!isRecord(data)) throw new Error("Invalid kickRateLimitSet payload.");
          return {
            min: readNumber(data.min, "min"),
            rate: readNumber(data.rate, "rate"),
            burst: readNumber(data.burst, "burst"),
            byPlayer: data.byPlayer === null ? null : parsePlayer(data.byPlayer),
          };
        });
      }),
      this.connection.on("room.teamGoal", (data) => {
        this.emitSafely("teamGoal", () => {
          if (!isRecord(data)) throw new Error("Invalid teamGoal payload.");
          return {
            team: data.team === "blue" ? "blue" : "red",
            scorer: data.scorer === null ? null : parsePlayer(data.scorer),
            assist: data.assist === null ? null : parsePlayer(data.assist),
            ownGoal: data.ownGoal === true,
            where: isRecord(data.where)
              ? (data.where as unknown as RoomEvents["teamGoal"]["where"])
              : { goal: null, x: 0, y: 0, z: 0 },
          };
        });
      }),
      this.connection.on("room.playerBallKick", (data) => {
        this.emitSafely("playerBallKick", () => this.readPlayerBall(data, "playerBallKick"));
      }),
      this.connection.on("room.playerBallTouch", (data) => {
        this.emitSafely("playerBallTouch", () => this.readPlayerBall(data, "playerBallTouch"));
      }),
      this.connection.on("room.teamVictory", (data) => {
        this.emitSafely("teamVictory", () => {
          if (!isRecord(data)) throw new Error("Invalid teamVictory payload.");
          const winner =
            data.winner === "red" || data.winner === "blue" || data.winner === "draw"
              ? data.winner
              : null;
          return { winner, red: readNumber(data.red, "red"), blue: readNumber(data.blue, "blue") };
        });
      }),
      this.connection.on("room.positionsReset", () => {
        this.emitSafely("positionsReset", () => ({}));
      }),
      this.connection.on("room.gameTick", (data) => {
        this.emitSafely("gameTick", () => {
          if (!isRecord(data)) throw new Error("Invalid gameTick payload.");
          return { tick: readNumber(data.tick, "tick") };
        });
      }),
      this.connection.on("room.playerEnergyPad", (data) => {
        this.emitSafely("playerEnergyPad", () => {
          if (!isRecord(data)) throw new Error("Invalid playerEnergyPad payload.");
          return {
            player: parsePlayer(data.player),
            pad: data.pad,
            amount: readNumber(data.amount, "amount"),
          };
        });
      }),
      this.connection.on("room.timer", (data) => {
        this.emitSafely("timer", () => {
          if (!isRecord(data)) throw new Error("Invalid timer payload.");
          return { id: data.id };
        });
      }),
      this.connection.on("room.ballArea", (data) => {
        this.emitSafely("ballArea", () => {
          if (!isRecord(data)) throw new Error("Invalid ballArea payload.");
          return {
            ball: data.ball,
            area: data.area,
            inside: data.inside === true,
            at: readAreaCrossing(data.at),
          };
        });
      }),
      this.connection.on("room.playerArea", (data) => {
        this.emitSafely("playerArea", () => {
          if (!isRecord(data)) throw new Error("Invalid playerArea payload.");
          return {
            player: parsePlayer(data.player),
            area: data.area,
            inside: data.inside === true,
            at: readAreaCrossing(data.at),
          };
        });
      }),
      this.connection.on("room.playerButton", (data) => {
        this.emitSafely("playerButton", () => {
          if (!isRecord(data)) throw new Error("Invalid playerButton payload.");
          return {
            player: parsePlayer(data.player),
            button: readString(data.button, "button"),
            down: data.down === true,
            held: readNumber(data.held, "held"),
          };
        });
      }),
      this.connection.on("room.playerInput", (data) => {
        this.emitSafely("playerInput", () => {
          if (!isRecord(data)) throw new Error("Invalid playerInput payload.");
          return { player: parsePlayer(data.player), prevInput: data.prevInput };
        });
      }),
      this.connection.on("room.playerActivity", (data) => {
        this.emitSafely("playerActivity", () => {
          if (!isRecord(data)) throw new Error("Invalid playerActivity payload.");
          return { player: parsePlayer(data.player) };
        });
      }),
      this.connection.on("room.playerContact", (data) => {
        this.emitSafely("playerContact", () => {
          if (!isRecord(data)) throw new Error("Invalid playerContact payload.");
          return {
            a: parsePlayer(data.a),
            b: parsePlayer(data.b),
            speed: readNumber(data.speed, "speed"),
          };
        });
      }),
      this.connection.on("room.playerSuspensionEnd", (data) => {
        this.emitSafely("playerSuspensionEnd", () => {
          if (!isRecord(data)) throw new Error("Invalid playerSuspensionEnd payload.");
          return { player: parsePlayer(data.player), back: data.back === true };
        });
      }),
      this.connection.on("room.playerWallJump", (data) => {
        this.emitSafely("playerWallJump", () => {
          if (!isRecord(data)) throw new Error("Invalid playerWallJump payload.");
          return { player: parsePlayer(data.player) };
        });
      }),
    );
  }

  private readOptionalPlayer(data: unknown): Player | null {
    if (!isRecord(data)) throw new Error("Invalid game state payload.");
    return data.player === null ? null : parsePlayer(data.player);
  }

  private readPlayerChange(data: unknown): { player: Player; byPlayer: Player | null } {
    if (!isRecord(data)) throw new Error("Invalid player change payload.");
    return {
      player: parsePlayer(data.player),
      byPlayer: data.byPlayer === null ? null : parsePlayer(data.byPlayer),
    };
  }

  private readPlayerBall(data: unknown, name: string): { player: Player; ball: unknown } {
    if (!isRecord(data)) throw new Error(`Invalid ${name} payload.`);
    return { player: parsePlayer(data.player), ball: data.ball };
  }

  private emitSafely<K extends keyof RoomEvents>(event: K, build: () => RoomEvents[K]): void {
    if (this.closed) return;
    try {
      this.emitter.emit(event, build());
    } catch (error) {
      this.onEventError?.(error);
    }
  }
}

function readString(value: unknown, field: string): string {
  if (typeof value !== "string") throw new Error(`Invalid ${field} in event payload.`);
  return value;
}

function readNumber(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`Invalid ${field} in event payload.`);
  }
  return value;
}

function readAreaCrossing(value: unknown): {
  x: number;
  y: number;
  z: number;
  edge: string;
  lastTouch?: Player | null;
} {
  if (!isRecord(value)) throw new Error("Invalid area crossing payload.");
  return {
    x: readNumber(value.x, "x"),
    y: readNumber(value.y, "y"),
    z: readNumber(value.z, "z"),
    edge: readString(value.edge, "edge"),
    ...(value.lastTouch !== undefined
      ? { lastTouch: value.lastTouch === null ? null : parsePlayer(value.lastTouch) }
      : {}),
  };
}
