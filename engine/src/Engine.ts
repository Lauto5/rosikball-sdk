import {
  HostOperationError,
  RepServerError,
  RoomClosedError,
  RuntimeInitializationError,
  RuntimeShutdownError,
  UnsupportedHostOperationError,
} from "./errors.js";
import {
  createRepRequestHandler,
  type EngineStatus,
  type RepEngineOperations,
} from "./application/index.js";
import type {
  BallSnapshot,
  BotHints,
  FailureDetectionCapability,
  HostRoomAction,
  PlatformRule,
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
  EnergyRules,
  PlayerBadge,
  PlayerLook,
  PlayerSuspensionEntry,
  RoomGoal,
  RoomObjectDefinition,
  RoomZone,
  RoomKickRateLimit,
  RoomMap,
  RoomScores,
  RuntimeHealth,
  RuntimeType,
  RoomConfig,
  Vec3,
  Vec2,
} from "./application/ports/index.js";
import type { HostRoomPort } from "./application/ports/index.js";
import type { HostRuntimePort } from "./application/ports/index.js";
import {
  DEFAULT_RUNTIME,
  createHostRuntime,
  type RuntimeFactoryOptions,
} from "./composition/RuntimeFactory.js";
import { engineLog } from "./diagnostics/logger.js";
import type {
  PlayerSnapshot,
  RoomInfo,
} from "./room/snapshots.js";
import {
  RepError,
  type RepRoomActionResult,
  type RepRoomAnnouncementParams,
  type RepRoomChatParams,
  type RepRoomGetBallPositionParams,
  type RepRoomGetPlayerEnergyParams,
  type RepRoomGetPlayerParams,
  type RepRoomGetTeamCaptainParams,
  type RepRoomKickPlayerParams,
  type RepRoomMutePlayerParams,
  type RepRoomPauseParams,
  type RepRoomGetDiscPropertiesParams,
  type RepRoomGetTeamLookParams,
  type RepRoomObjectParams,
  type RepRoomScoreGoalParams,
  type RepRoomSetBallParams,
  type RepRoomSetBallPropertiesParams,
  type RepRoomBallParams,
  type RepRoomSetTimerParams,
  type RepRoomTimerParams,
  type RepRoomSetHudParams,
  type RepRoomSetBarrierParams,
  type RepRoomSetMarkerParams,
  type RepRoomIdParams,
  type RepRoomSetPlayerEffectParams,
  type RepRoomSetLightParams,
  type RepRoomSetGlobalLightParams,
  type RepRoomResetLightsParams,
  type RepRoomAddBotParams,
  type RepRoomSetBotTargetParams,
  type RepRoomSetBotHintsParams,
  type RepRoomIsInAreaParams,
  type RepRoomGetPlayerEffectsParams,
  type RepRoomSetMapScriptsParams,
  type RepRoomSaveReplayParams,
  type RepRoomSetDiscPropertiesParams,
  type RepRoomSetEnergyRulesParams,
  type RepRoomSetGoalColorParams,
  type RepRoomSetGoalMessagesParams,
  type RepRoomSetGoalTeamParams,
  type RepRoomSetKickoffTouchParams,
  type RepRoomSetMobileScoreboardParams,
  type RepRoomSetNoWallerParams,
  type RepRoomSetObjectParams,
  type RepRoomSetPlayerAvatarParams,
  type RepRoomSetPlayerCardParams,
  type RepRoomSetPlayerColorParams,
  type RepRoomSetPlayerDiscPropertiesParams,
  type RepRoomSetPlayerLookParams,
  type RepRoomSetPlayerSpawnParams,
  type RepRoomSetRoomNoticeParams,
  type RepRoomSetScoreboardParams,
  type RepRoomSetScoreboardPopupParams,
  type RepRoomSetTeamColorsParams,
  type RepRoomSetTeamLookParams,
  type RepRoomSetThreeMenParams,
  type RepRoomPlaySoundParams,
  type RepRoomPlayerParams,
  type RepRoomReorderPlayersParams,
  type RepRoomScoreLimitParams,
  type RepRoomSetAfkSecondsParams,
  type RepRoomSetCustomStadiumParams,
  type RepRoomSetDefaultStadiumParams,
  type RepRoomSetFieldParams,
  type RepRoomSetKickRateLimitParams,
  type RepRoomSetMapParams,
  type RepRoomSetDiscordParams,
  type RepRoomSetLeagueParams,
  type RepRoomSetMaxPlayersParams,
  type RepRoomSetPasswordParams,
  type RepRoomSetPlatformsParams,
  type RepRoomSetPlayerAdminParams,
  type RepRoomSetPlayerAfkParams,
  type RepRoomSetPlayerAfkPausedParams,
  type RepRoomSetPlayerBadgesParams,
  type RepRoomSetPlayerEnergyParams,
  type RepRoomSetPlayerTeamParams,
  type RepRoomSetPublicParams,
  type RepRoomSetRoomAdminsParams,
  type RepRoomSetRoomNameParams,
  type RepRoomSetTeamCaptainParams,
  type RepRoomSetTeamsLockParams,
  type RepRoomSuspendPlayerParams,
  type RepRoomTimeLimitParams,
} from "./protocol/rep/index.js";
import { SingleRoomManager, type RoomManager } from "./room/RoomManager.js";
import {
  RepWebSocketServer,
  type RepServerInfo,
  type RepWebSocketServerOptions,
} from "./transport/websocket/index.js";

export type EngineState =
  "STOPPED" | "STARTING" | "READY" | "RUNNING" | "STOPPING" | "FAILED";

export type EngineRepServerOptions = Omit<
  RepWebSocketServerOptions,
  "requestHandler" | "events"
>;

export type EngineRuntime = RuntimeType;

function failureDetectionFor(
  runtime: RuntimeType,
): FailureDetectionCapability {
  return runtime === "chromium" ? "guaranteed" : "unsupported";
}

export interface EngineDependencies {
  /** Overrides the composition root runtime factory (used by tests). */
  createRuntime?: (options: RuntimeFactoryOptions) => HostRuntimePort;
}

export interface EngineConfig {
  /** Runtime selected for the official host. Defaults to "chromium". */
  runtime?: EngineRuntime;
  origin?: string;
  cacheDirectory?: string;
  search?: string;
  environment?: RuntimeFactoryOptions["environment"];
  chromium?: RuntimeFactoryOptions["chromium"];
  readyTimeoutMs?: number;
  readyPollMs?: number;
}

/**
 * Owns a single room over a runtime-agnostic host runtime.
 */
export class RosikBallEngine {
  private readonly config: EngineConfig;
  private readonly createRuntime: (options: RuntimeFactoryOptions) => HostRuntimePort;
  private readonly selectedRuntime: EngineRuntime;
  private state: EngineState = "STOPPED";
  private runtime: HostRuntimePort | null = null;
  private rooms: RoomManager | null = null;
  private repServer: RepWebSocketServer | null = null;
  private runtimeHealth: RuntimeHealth;
  private unsubscribeFailure: (() => void) | null = null;
  private closePromise: Promise<void> | null = null;

  public constructor(
    config: EngineConfig = {},
    dependencies: EngineDependencies = {},
  ) {
    this.config = config;
    this.createRuntime = dependencies.createRuntime ?? createHostRuntime;
    this.selectedRuntime = config.runtime ?? DEFAULT_RUNTIME;
    this.runtimeHealth = {
      runtime: this.selectedRuntime,
      status: "STOPPED",
      healthy: false,
      failureDetection: failureDetectionFor(this.selectedRuntime),
    };
  }

  public getState(): EngineState {
    return this.state;
  }

  public getStatus(): EngineStatus {
    const room = this.rooms?.getRoom() ?? null;
    let connected = false;
    if (room) {
      try {
        connected = Boolean(room.getInfo().roomLink);
      } catch {
        connected = false;
      }
    }
    return {
      state: this.state,
      roomCreated: room !== null,
      connected,
      runtime: this.selectedRuntime,
      runtimeHealth: { ...this.runtimeHealth },
    };
  }

  public async getRuntimeHealth(): Promise<RuntimeHealth> {
    if (this.runtime) {
      this.runtimeHealth = await this.runtime.getHealth();
    }
    return { ...this.runtimeHealth };
  }

  public getRoomInfo(): RoomInfo | null {
    const room = this.rooms?.getRoom() ?? null;
    return room ? room.getInfo() : null;
  }

  public getPlayers(): PlayerSnapshot[] | null {
    const room = this.rooms?.getRoom() ?? null;
    return room ? room.getPlayers() : null;
  }

  public async initialize(): Promise<void> {
    if (this.state !== "STOPPED") {
      throw new RuntimeInitializationError(
        `Cannot initialize the engine from state ${this.state}.`,
      );
    }
    this.closePromise = null;
    this.state = "STARTING";
    const started = Date.now();
    engineLog("info", "engine.initialize.started", {
      runtime: this.selectedRuntime,
    });
    try {
      const runtime = this.createRuntime({
        ...(this.config.runtime !== undefined
          ? { runtime: this.config.runtime }
          : { runtime: this.selectedRuntime }),
        ...(this.config.origin !== undefined
          ? { origin: this.config.origin }
          : {}),
        ...(this.config.cacheDirectory !== undefined
          ? { cacheDirectory: this.config.cacheDirectory }
          : {}),
        ...(this.config.search !== undefined
          ? { search: this.config.search }
          : {}),
        ...(this.config.environment !== undefined
          ? { environment: this.config.environment }
          : {}),
        ...(this.config.chromium !== undefined
          ? { chromium: this.config.chromium }
          : {}),
        ...(this.config.readyTimeoutMs !== undefined
          ? { readyTimeoutMs: this.config.readyTimeoutMs }
          : {}),
        ...(this.config.readyPollMs !== undefined
          ? { readyPollMs: this.config.readyPollMs }
          : {}),
      });
      this.runtime = runtime;
      this.unsubscribeFailure = runtime.onFailure((error) =>
        this.handleRuntimeFailure(error),
      );
      await runtime.start();
      this.runtimeHealth = await runtime.getHealth();
      this.rooms = new SingleRoomManager(runtime);
      this.state = "READY";
      engineLog("info", "engine.initialize.completed", {
        runtime: this.selectedRuntime,
        durationMs: Date.now() - started,
        health: this.runtimeHealth.status,
      });
    } catch (error) {
      await this.safeRollback();
      if (error instanceof RuntimeInitializationError) throw error;
      throw new RuntimeInitializationError(
        "Failed to initialize the RosikBall engine.",
        { cause: error },
      );
    }
  }

  public async createRoom(configuration: RoomConfig): Promise<HostRoomPort> {
    const manager = this.rooms;
    if (this.state !== "READY" || !manager) {
      throw new RuntimeInitializationError(
        `Cannot create a room from state ${this.state}.`,
      );
    }
    const started = Date.now();
    const room = await manager.create(configuration);

    // A fatal failure or a concurrent shutdown can land while the room is
    // being created. Never publish state that would resurrect a failed Engine.
    if (this.state !== "READY" || this.rooms !== manager) {
      await closeQuietly(room);
      throw new RuntimeInitializationError(
        `Cannot create a room from state ${this.state}.`,
      );
    }

    this.state = "RUNNING";
    engineLog("info", "engine.room.created", {
      runtime: this.selectedRuntime,
      durationMs: Date.now() - started,
    });
    return room;
  }

  public async closeRoom(): Promise<void> {
    if (!this.rooms) return;
    const started = Date.now();
    await this.rooms.close();
    if (this.state === "RUNNING") this.state = "READY";
    engineLog("info", "engine.room.closed", {
      runtime: this.selectedRuntime,
      durationMs: Date.now() - started,
    });
  }

  public getRoom(): HostRoomPort | null {
    return this.rooms?.getRoom() ?? null;
  }

  public async sendAnnouncement(
    params: RepRoomAnnouncementParams,
  ): Promise<RepRoomActionResult> {
    return this.execute(
      {
        type: "sendAnnouncement",
        message: params.message,
        targetId: params.targetId ?? null,
        options: params.options ?? {},
      },
      params.targetId,
    );
  }

  public async sendChat(
    params: RepRoomChatParams,
  ): Promise<RepRoomActionResult> {
    return this.execute(
      {
        type: "sendChat",
        message: params.message,
        targetId: params.targetId ?? null,
      },
      params.targetId,
    );
  }

  public async setPlayerTeam(
    params: RepRoomSetPlayerTeamParams,
  ): Promise<RepRoomActionResult> {
    return this.execute(
      { type: "setPlayerTeam", playerId: params.playerId, team: params.team },
      params.playerId,
    );
  }

  public async setPlayerAdmin(
    params: RepRoomSetPlayerAdminParams,
  ): Promise<RepRoomActionResult> {
    return this.execute(
      {
        type: "setPlayerAdmin",
        playerId: params.playerId,
        admin: params.admin,
      },
      params.playerId,
    );
  }

  public async kickPlayer(
    params: RepRoomKickPlayerParams,
  ): Promise<RepRoomActionResult> {
    return this.execute(
      {
        type: "kickPlayer",
        playerId: params.playerId,
        reason: params.reason ?? "",
        ban: params.ban ?? false,
      },
      params.playerId,
    );
  }

  public async clearBan(
    params: RepRoomPlayerParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({ type: "clearBan", playerId: params.playerId });
  }

  public async clearBans(): Promise<RepRoomActionResult> {
    return this.execute({ type: "clearBans" });
  }

  public async reorderPlayers(
    params: RepRoomReorderPlayersParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({
      type: "reorderPlayers",
      ids: params.ids,
      ...(params.moveToTop !== undefined ? { moveToTop: params.moveToTop } : {}),
    });
  }

  public async mutePlayer(
    params: RepRoomMutePlayerParams,
  ): Promise<RepRoomActionResult> {
    return this.execute(
      { type: "mutePlayer", playerId: params.playerId, minutes: params.minutes },
      params.playerId,
    );
  }

  public async unmutePlayer(
    params: RepRoomPlayerParams,
  ): Promise<RepRoomActionResult> {
    return this.execute(
      { type: "unmutePlayer", playerId: params.playerId },
      params.playerId,
    );
  }

  public async setPlayerAfk(
    params: RepRoomSetPlayerAfkParams,
  ): Promise<RepRoomActionResult> {
    return this.execute(
      { type: "setPlayerAfk", playerId: params.playerId, afk: params.afk },
      params.playerId,
    );
  }

  public async setTeamCaptain(
    params: RepRoomSetTeamCaptainParams,
  ): Promise<RepRoomActionResult> {
    return this.execute(
      {
        type: "setTeamCaptain",
        team: params.team,
        playerId: params.playerId,
      },
      params.playerId,
    );
  }

  public async setRoomAdmins(
    params: RepRoomSetRoomAdminsParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({
      type: "setRoomAdmins",
      accountIds: params.accountIds,
    });
  }

  public async setTeamsLock(
    params: RepRoomSetTeamsLockParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({ type: "setTeamsLock", locked: params.locked });
  }

  public async suspendPlayer(
    params: RepRoomSuspendPlayerParams,
  ): Promise<RepRoomActionResult> {
    return this.execute(
      {
        type: "suspendPlayer",
        playerId: params.playerId,
        seconds: params.seconds,
      },
      params.playerId,
    );
  }

  public async setPlayerBadges(
    params: RepRoomSetPlayerBadgesParams,
  ): Promise<RepRoomActionResult> {
    return this.execute(
      {
        type: "setPlayerBadges",
        playerId: params.playerId,
        badges: params.badges,
      },
      params.playerId,
    );
  }

  public async setAfkSeconds(
    params: RepRoomSetAfkSecondsParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({ type: "setAfkSeconds", seconds: params.seconds });
  }

  public async setPlayerAfkPaused(
    params: RepRoomSetPlayerAfkPausedParams,
  ): Promise<RepRoomActionResult> {
    return this.execute(
      {
        type: "setPlayerAfkPaused",
        playerId: params.playerId,
        paused: params.paused,
      },
      params.playerId,
    );
  }

  public async setPlayerEnergy(
    params: RepRoomSetPlayerEnergyParams,
  ): Promise<RepRoomActionResult> {
    return this.execute(
      {
        type: "setPlayerEnergy",
        playerId: params.playerId,
        points: params.points,
      },
      params.playerId,
    );
  }

  public async setDiscProperties(
    params: RepRoomSetDiscPropertiesParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({
      type: "setDiscProperties",
      index: params.index,
      props: params.props,
    });
  }

  public async setPlayerDiscProperties(
    params: RepRoomSetPlayerDiscPropertiesParams,
  ): Promise<RepRoomActionResult> {
    return this.execute(
      {
        type: "setPlayerDiscProperties",
        playerId: params.playerId,
        props: params.props,
      },
      params.playerId,
    );
  }

  public async setBallProperties(
    params: RepRoomSetBallPropertiesParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({
      type: "setBallProperties",
      props: params.props,
      ...(params.ballId !== undefined ? { ballId: params.ballId } : {}),
    });
  }

  public async setBall(params: RepRoomSetBallParams): Promise<RepRoomActionResult> {
    return this.execute({
      type: "setBall",
      ballId: params.ballId,
      props: params.props,
    });
  }

  public async removeBall(params: RepRoomBallParams): Promise<RepRoomActionResult> {
    return this.execute({ type: "removeBall", ballId: params.ballId });
  }

  public async clearBalls(): Promise<RepRoomActionResult> {
    return this.execute({ type: "clearBalls" });
  }

  public async setTimer(params: RepRoomSetTimerParams): Promise<RepRoomActionResult> {
    return this.execute({
      type: "setTimer",
      timerId: params.timerId,
      seconds: params.seconds,
      ...(params.options !== undefined ? { options: params.options } : {}),
    });
  }

  public async clearTimer(params: RepRoomTimerParams): Promise<RepRoomActionResult> {
    return this.execute({ type: "clearTimer", timerId: params.timerId });
  }

  public async clearTimers(): Promise<RepRoomActionResult> {
    return this.execute({ type: "clearTimers" });
  }

  public async setHud(params: RepRoomSetHudParams): Promise<RepRoomActionResult> {
    return this.execute({
      type: "setHud",
      hudId: params.hudId,
      widget: params.widget,
    });
  }

  public async clearHud(): Promise<RepRoomActionResult> {
    return this.execute({ type: "clearHud" });
  }

  public async setBarrier(params: RepRoomSetBarrierParams): Promise<RepRoomActionResult> {
    return this.execute({
      type: "setBarrier",
      barrierId: params.barrierId,
      barrier: params.barrier as RoomBarrier | null,
    });
  }

  public async clearBarriers(): Promise<RepRoomActionResult> {
    return this.execute({ type: "clearBarriers" });
  }

  public async setMarker(params: RepRoomSetMarkerParams): Promise<RepRoomActionResult> {
    return this.execute({
      type: "setMarker",
      markerId: params.markerId,
      marker: params.marker as RoomMarker | null,
    });
  }

  public async clearMarkers(): Promise<RepRoomActionResult> {
    return this.execute({ type: "clearMarkers" });
  }

  public async setPlayerEffect(
    params: RepRoomSetPlayerEffectParams,
  ): Promise<RepRoomActionResult> {
    return this.execute(
      {
        type: "setPlayerEffect",
        playerId: params.playerId,
        name: params.name,
        effect: params.effect as PlayerEffect | null,
      },
      params.playerId,
    );
  }

  public async setLight(params: RepRoomSetLightParams): Promise<RepRoomActionResult> {
    return this.execute({
      type: "setLight",
      ids: params.ids,
      props: params.props,
      ...(params.seconds !== undefined ? { seconds: params.seconds } : {}),
    });
  }

  public async setGlobalLight(
    params: RepRoomSetGlobalLightParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({
      type: "setGlobalLight",
      props: params.props,
      ...(params.seconds !== undefined ? { seconds: params.seconds } : {}),
    });
  }

  public async resetLights(params: RepRoomResetLightsParams): Promise<RepRoomActionResult> {
    return this.execute({
      type: "resetLights",
      ...(params.seconds !== undefined ? { seconds: params.seconds } : {}),
    });
  }

  public async addBot(params: RepRoomAddBotParams): Promise<RepRoomActionResult> {
    return this.execute({
      type: "addBot",
      team: params.team,
      ...(params.options !== undefined ? { options: params.options } : {}),
    });
  }

  public async removeBot(params: RepRoomIdParams): Promise<RepRoomActionResult> {
    return this.execute({ type: "removeBot", playerId: params.id });
  }

  public async setBotTarget(
    params: RepRoomSetBotTargetParams,
  ): Promise<RepRoomActionResult> {
    return this.execute(
      {
        type: "setBotTarget",
        playerId: params.playerId,
        point: params.point as Vec2 | null,
      },
      params.playerId,
    );
  }

  public async setBotAim(
    params: RepRoomSetBotTargetParams,
  ): Promise<RepRoomActionResult> {
    return this.execute(
      {
        type: "setBotAim",
        playerId: params.playerId,
        point: params.point as Vec2 | null,
      },
      params.playerId,
    );
  }

  public async setBotHints(
    params: RepRoomSetBotHintsParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({ type: "setBotHints", hints: params.hints });
  }

  public async startRecording(): Promise<RepRoomActionResult> {
    return this.execute({ type: "startRecording" });
  }

  public stopRecording(): Promise<RecordingBytes> {
    return this.read((room) => room.stopRecording());
  }

  public async saveReplay(params: RepRoomSaveReplayParams): Promise<RepRoomActionResult> {
    return this.execute({
      type: "saveReplay",
      bytes: params.bytes,
      name: params.name,
    });
  }

  public async setMapScripts(
    params: RepRoomSetMapScriptsParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({ type: "setMapScripts", enabled: params.enabled });
  }

  public async setTeamColors(
    params: RepRoomSetTeamColorsParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({
      type: "setTeamColors",
      team: params.team,
      angle: params.angle,
      textColor: params.textColor,
      colors: params.colors,
    });
  }

  public async setObject(
    params: RepRoomSetObjectParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({
      type: "setObject",
      objectId: params.objectId,
      object: params.object as RoomObjectDefinition,
    });
  }

  public async removeObject(
    params: RepRoomObjectParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({ type: "removeObject", objectId: params.objectId });
  }

  public async clearObjects(): Promise<RepRoomActionResult> {
    return this.execute({ type: "clearObjects" });
  }

  public async setScoreboard(
    params: RepRoomSetScoreboardParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({ type: "setScoreboard", entries: params.entries });
  }

  public async setMobileScoreboard(
    params: RepRoomSetMobileScoreboardParams,
  ): Promise<RepRoomActionResult> {
    return this.execute(
      {
        type: "setMobileScoreboard",
        board: params.board,
        ...(params.playerId !== undefined ? { playerId: params.playerId } : {}),
      },
      params.playerId ?? undefined,
    );
  }

  public async setScoreboardPopup(
    params: RepRoomSetScoreboardPopupParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({ type: "setScoreboardPopup", lines: params.lines });
  }

  public async setRoomNotice(
    params: RepRoomSetRoomNoticeParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({ type: "setRoomNotice", notice: params.notice });
  }

  public async setGoalMessages(
    params: RepRoomSetGoalMessagesParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({ type: "setGoalMessages", enabled: params.enabled });
  }

  public async setPlayerSpawn(
    params: RepRoomSetPlayerSpawnParams,
  ): Promise<RepRoomActionResult> {
    return this.execute(
      { type: "setPlayerSpawn", playerId: params.playerId, point: params.point },
      params.playerId,
    );
  }

  public async setPlayerAvatar(
    params: RepRoomSetPlayerAvatarParams,
  ): Promise<RepRoomActionResult> {
    return this.execute(
      { type: "setPlayerAvatar", playerId: params.playerId, avatar: params.avatar },
      params.playerId,
    );
  }

  public async setPlayerColor(
    params: RepRoomSetPlayerColorParams,
  ): Promise<RepRoomActionResult> {
    return this.execute(
      { type: "setPlayerColor", playerId: params.playerId, color: params.color },
      params.playerId,
    );
  }

  public async setPlayerLook(
    params: RepRoomSetPlayerLookParams,
  ): Promise<RepRoomActionResult> {
    return this.execute(
      {
        type: "setPlayerLook",
        playerId: params.playerId,
        look: params.look as PlayerLook | null,
      },
      params.playerId,
    );
  }

  public async setTeamLook(
    params: RepRoomSetTeamLookParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({
      type: "setTeamLook",
      team: params.team,
      look: params.look as PlayerLook | null,
    });
  }

  public async setThreeMen(
    params: RepRoomSetThreeMenParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({ type: "setThreeMen", value: params.value });
  }

  public async setKickoffTouch(
    params: RepRoomSetKickoffTouchParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({ type: "setKickoffTouch", value: params.value });
  }

  public async setNoWaller(
    params: RepRoomSetNoWallerParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({ type: "setNoWaller", value: params.value });
  }

  public async setEnergyRules(
    params: RepRoomSetEnergyRulesParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({ type: "setEnergyRules", rules: params.rules as EnergyRules | false | null });
  }

  public async setGoalColor(
    params: RepRoomSetGoalColorParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({ type: "setGoalColor", goal: params.goal, color: params.color });
  }

  public async setGoalTeam(
    params: RepRoomSetGoalTeamParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({ type: "setGoalTeam", goal: params.goal, team: params.team });
  }

  public async setPlayerCard(
    params: RepRoomSetPlayerCardParams,
  ): Promise<RepRoomActionResult> {
    return this.execute(
      { type: "setPlayerCard", playerId: params.playerId, lines: params.lines },
      params.playerId,
    );
  }

  public async scoreGoal(
    params: RepRoomScoreGoalParams,
  ): Promise<RepRoomActionResult> {
    return this.execute(
      { type: "scoreGoal", team: params.team, scorerId: params.scorerId },
      params.scorerId ?? undefined,
    );
  }

  public async startGame(): Promise<RepRoomActionResult> {
    return this.execute({ type: "startGame" });
  }

  public async stopGame(): Promise<RepRoomActionResult> {
    return this.execute({ type: "stopGame" });
  }

  public async pauseGame(
    params: RepRoomPauseParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({
      type: "pauseGame",
      paused: params.paused ?? true,
      by: params.by ?? null,
      ...(params.freeze !== undefined ? { freeze: params.freeze } : {}),
    });
  }

  public async setTimeLimit(
    params: RepRoomTimeLimitParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({ type: "setTimeLimit", minutes: params.minutes });
  }

  public async setScoreLimit(
    params: RepRoomScoreLimitParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({ type: "setScoreLimit", goals: params.goals });
  }

  public async setField(
    params: RepRoomSetFieldParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({ type: "setField", field: params.field });
  }

  public async setMap(
    params: RepRoomSetMapParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({ type: "setMap", map: params.map });
  }

  public async setCustomStadium(
    params: RepRoomSetCustomStadiumParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({ type: "setCustomStadium", text: params.text });
  }

  public async setDefaultStadium(
    params: RepRoomSetDefaultStadiumParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({ type: "setDefaultStadium", name: params.name });
  }

  public async setKickRateLimit(
    params: RepRoomSetKickRateLimitParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({
      type: "setKickRateLimit",
      ...(params.min !== undefined ? { min: params.min } : {}),
      ...(params.rate !== undefined ? { rate: params.rate } : {}),
      ...(params.burst !== undefined ? { burst: params.burst } : {}),
    });
  }

  public getDiscCount(): Promise<number> {
    return this.read((room) => room.getDiscCount());
  }

  public getDiscProperties(
    params: RepRoomGetDiscPropertiesParams,
  ): Promise<DiscSnapshot | null> {
    return this.read((room) => room.getDiscProperties(params.index));
  }

  public getBallProperties(
    params: RepRoomGetBallPositionParams,
  ): Promise<BallSnapshot | null> {
    return this.read((room) => room.getBallProperties(params.ballId ?? null));
  }

  public getBalls(): Promise<BallSnapshot[]> {
    return this.read((room) => room.getBalls());
  }

  public getTimers(): Promise<GameTimerSnapshot[]> {
    return this.read((room) => room.getTimers());
  }

  public getHud(): Promise<HudSnapshot[]> {
    return this.read((room) => room.getHud());
  }

  public getAreas(): Promise<RoomArea[]> {
    return this.read((room) => room.getAreas());
  }

  public getPoints(): Promise<NamedPoint[]> {
    return this.read((room) => room.getPoints());
  }

  public isInArea(params: RepRoomIsInAreaParams): Promise<boolean> {
    return this.read((room) => room.isInArea(params.area, params.point));
  }

  public getBarriers(): Promise<RoomBarrier[]> {
    return this.read((room) => room.getBarriers());
  }

  public getMarkers(): Promise<RoomMarker[]> {
    return this.read((room) => room.getMarkers());
  }

  public getPlayerEffects(
    params: RepRoomGetPlayerEffectsParams,
  ): Promise<PlayerEffect[]> {
    return this.read((room) => room.getPlayerEffects(params.playerId));
  }

  public getLights(): Promise<LightSnapshot[]> {
    return this.read((room) => room.getLights());
  }

  public getGlobalLight(): Promise<GlobalLightSnapshot | null> {
    return this.read((room) => room.getGlobalLight());
  }

  public getBotHints(): Promise<BotHints | null> {
    return this.read((room) => room.getBotHints());
  }

  public getMapScript(): Promise<MapScriptStatus | null> {
    return this.read((room) => room.getMapScript());
  }

  public getPlayerDiscProperties(
    params: RepRoomGetPlayerParams,
  ): Promise<DiscSnapshot | null> {
    return this.read((room) => room.getPlayerDiscProperties(params.playerId));
  }

  public getGoals(): Promise<RoomGoal[]> {
    return this.read((room) => room.getGoals());
  }

  public getZones(): Promise<RoomZone[]> {
    return this.read((room) => room.getZones());
  }

  public getObjects(): Promise<Record<string, RoomObjectDefinition>> {
    return this.read((room) => room.getObjects());
  }

  public getPlayerLook(
    params: RepRoomGetPlayerParams,
  ): Promise<PlayerLook | null> {
    return this.read((room) => room.getPlayerLook(params.playerId));
  }

  public getTeamLook(
    params: RepRoomGetTeamLookParams,
  ): Promise<PlayerLook | null> {
    return this.read((room) => room.getTeamLook(params.team));
  }

  public getThreeMen(): Promise<boolean | null> {
    return this.read((room) => room.getThreeMen());
  }

  public getKickoffTouch(): Promise<number | null> {
    return this.read((room) => room.getKickoffTouch());
  }

  public getNoWaller(): Promise<boolean | null> {
    return this.read((room) => room.getNoWaller());
  }

  public getEnergyRules(): Promise<EnergyRules | false | null> {
    return this.read((room) => room.getEnergyRules());
  }

  public async getPlayer(
    params: RepRoomGetPlayerParams,
  ): Promise<PlayerSnapshot | null> {
    return this.read((room) => room.getPlayer(params.playerId));
  }

  public getScores(): Promise<RoomScores | null> {
    return this.read((room) => room.getScores());
  }

  public getBallPosition(
    params: RepRoomGetBallPositionParams,
  ): Promise<Vec3 | null> {
    return this.read((room) => room.getBallPosition(params.ballId ?? undefined));
  }

  public getTeamCaptain(
    params: RepRoomGetTeamCaptainParams,
  ): Promise<string | null> {
    return this.read((room) => room.getTeamCaptain(params.team));
  }

  public getMap(): Promise<RoomMap | null> {
    return this.read((room) => room.getMap());
  }

  public getScoreboard(): Promise<unknown> {
    return this.read((room) => room.getScoreboard());
  }

  public getPlatforms(): Promise<PlatformRule | null> {
    return this.read((room) => room.getPlatforms());
  }

  public getLeague(): Promise<boolean | null> {
    return this.read((room) => room.getLeague());
  }

  public getReclaimKey(): Promise<string | null> {
    return this.read((room) => room.getReclaimKey());
  }

  public getPlayerBadges(
    params: RepRoomGetPlayerParams,
  ): Promise<PlayerBadge[] | null> {
    return this.read((room) => room.getPlayerBadges(params.playerId));
  }

  public getSuspensions(): Promise<PlayerSuspensionEntry[] | null> {
    return this.read((room) => room.getSuspensions());
  }

  public getAfkSeconds(): Promise<number | null> {
    return this.read((room) => room.getAfkSeconds());
  }

  public getPlayerEnergy(
    params: RepRoomGetPlayerEnergyParams,
  ): Promise<number | null> {
    return this.read((room) => room.getPlayerEnergy(params.playerId));
  }

  public getKickRateLimit(): Promise<RoomKickRateLimit | null> {
    return this.read((room) => room.getKickRateLimit());
  }

  public async playSound(
    params: RepRoomPlaySoundParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({
      type: "playSound",
      name: params.name,
      target: params.target ?? null,
      ...(params.volume !== undefined ? { volume: params.volume } : {}),
      ...(params.pitch !== undefined ? { pitch: params.pitch } : {}),
      ...(params.at !== undefined ? { at: params.at } : {}),
    });
  }

  public async setRoomName(
    params: RepRoomSetRoomNameParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({ type: "setRoomName", name: params.name });
  }

  public async setPublic(
    params: RepRoomSetPublicParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({ type: "setPublic", enabled: params.enabled });
  }

  public async setPassword(
    params: RepRoomSetPasswordParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({ type: "setPassword", password: params.password });
  }

  public async setMaxPlayers(
    params: RepRoomSetMaxPlayersParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({
      type: "setMaxPlayers",
      maxPlayers: params.maxPlayers,
    });
  }

  public async setDiscord(
    params: RepRoomSetDiscordParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({ type: "setDiscord", link: params.link });
  }

  public async setPlatforms(
    params: RepRoomSetPlatformsParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({ type: "setPlatforms", platforms: params.platforms });
  }

  public async setLeague(
    params: RepRoomSetLeagueParams,
  ): Promise<RepRoomActionResult> {
    return this.execute({ type: "setLeague", enabled: params.enabled });
  }

  public async startRepServer(
    options: EngineRepServerOptions = {},
  ): Promise<RepServerInfo> {
    if (this.state !== "READY" && this.state !== "RUNNING") {
      throw new RepServerError(
        `Cannot start the REP server from state ${this.state}.`,
      );
    }
    if (!this.rooms)
      throw new RepServerError("The engine has no room manager.");
    if (this.repServer)
      throw new RepServerError("The REP server is already running.");

    const operations: RepEngineOperations = {
      getStatus: () => this.getStatus(),
      getRoomInfo: () => this.getRoomInfo(),
      getPlayers: () => this.getPlayers(),
      getPlayer: (params) => this.getPlayer(params),
      getScores: () => this.getScores(),
      getBallPosition: (params) => this.getBallPosition(params),
      getTeamCaptain: (params) => this.getTeamCaptain(params),
      getMap: () => this.getMap(),
      getScoreboard: () => this.getScoreboard(),
      getPlatforms: () => this.getPlatforms(),
      getLeague: () => this.getLeague(),
      getReclaimKey: () => this.getReclaimKey(),
      getPlayerBadges: (params) => this.getPlayerBadges(params),
      getSuspensions: () => this.getSuspensions(),
      getAfkSeconds: () => this.getAfkSeconds(),
      getPlayerEnergy: (params) => this.getPlayerEnergy(params),
      getKickRateLimit: () => this.getKickRateLimit(),
      getDiscCount: () => this.getDiscCount(),
      getDiscProperties: (params) => this.getDiscProperties(params),
      getBalls: () => this.getBalls(),
      getBallProperties: (params) => this.getBallProperties(params),
      getPlayerDiscProperties: (params) => this.getPlayerDiscProperties(params),
      getGoals: () => this.getGoals(),
      getZones: () => this.getZones(),
      getObjects: () => this.getObjects(),
      getPlayerLook: (params) => this.getPlayerLook(params),
      getTeamLook: (params) => this.getTeamLook(params),
      getThreeMen: () => this.getThreeMen(),
      getKickoffTouch: () => this.getKickoffTouch(),
      getNoWaller: () => this.getNoWaller(),
      getEnergyRules: () => this.getEnergyRules(),
      getTimers: () => this.getTimers(),
      getHud: () => this.getHud(),
      getAreas: () => this.getAreas(),
      getPoints: () => this.getPoints(),
      isInArea: (params) => this.isInArea(params),
      getBarriers: () => this.getBarriers(),
      getMarkers: () => this.getMarkers(),
      getPlayerEffects: (params) => this.getPlayerEffects(params),
      getLights: () => this.getLights(),
      getGlobalLight: () => this.getGlobalLight(),
      getBotHints: () => this.getBotHints(),
      getMapScript: () => this.getMapScript(),
      createRoom: async (config) => {
        await this.createRoom({
          roomName: config.roomName,
          ...(config.maxPlayers !== undefined
            ? { maxPlayers: config.maxPlayers }
            : {}),
          ...(config.password !== undefined
            ? { password: config.password }
            : {}),
          ...(config.public !== undefined ? { public: config.public } : {}),
          ...(config.field !== undefined ? { field: config.field } : {}),
          ...(config.map !== undefined ? { map: config.map } : {}),
          ...(config.timeLimit !== undefined
            ? { timeLimit: config.timeLimit }
            : {}),
          ...(config.scoreLimit !== undefined
            ? { scoreLimit: config.scoreLimit }
            : {}),
          ...(config.teamsLock !== undefined
            ? { teamsLock: config.teamsLock }
            : {}),
          ...(config.discord !== undefined ? { discord: config.discord } : {}),
          ...(config.platforms !== undefined
            ? { platforms: config.platforms }
            : {}),
          ...(config.league !== undefined ? { league: config.league } : {}),
          ...(config.admins !== undefined ? { admins: config.admins } : {}),
          ...(config.playerName !== undefined
            ? { playerName: config.playerName }
            : {}),
          ...(config.noPlayer !== undefined
            ? { noPlayer: config.noPlayer }
            : {}),
        });
      },
      closeRoom: () => this.closeRoom(),
      sendAnnouncement: (params) => this.sendAnnouncement(params),
      sendChat: (params) => this.sendChat(params),
      playSound: (params) => this.playSound(params),
      setPlayerTeam: (params) => this.setPlayerTeam(params),
      setPlayerAdmin: (params) => this.setPlayerAdmin(params),
      kickPlayer: (params) => this.kickPlayer(params),
      clearBan: (params) => this.clearBan(params),
      clearBans: () => this.clearBans(),
      reorderPlayers: (params) => this.reorderPlayers(params),
      mutePlayer: (params) => this.mutePlayer(params),
      unmutePlayer: (params) => this.unmutePlayer(params),
      setPlayerAfk: (params) => this.setPlayerAfk(params),
      setTeamCaptain: (params) => this.setTeamCaptain(params),
      setRoomAdmins: (params) => this.setRoomAdmins(params),
      setTeamsLock: (params) => this.setTeamsLock(params),
      suspendPlayer: (params) => this.suspendPlayer(params),
      setPlayerBadges: (params) => this.setPlayerBadges(params),
      setAfkSeconds: (params) => this.setAfkSeconds(params),
      setPlayerAfkPaused: (params) => this.setPlayerAfkPaused(params),
      setPlayerEnergy: (params) => this.setPlayerEnergy(params),
      setDiscProperties: (params) => this.setDiscProperties(params),
      setPlayerDiscProperties: (params) => this.setPlayerDiscProperties(params),
      setBall: (params) => this.setBall(params),
      setBallProperties: (params) => this.setBallProperties(params),
      removeBall: (params) => this.removeBall(params),
      clearBalls: () => this.clearBalls(),
      setTimer: (params) => this.setTimer(params),
      clearTimer: (params) => this.clearTimer(params),
      clearTimers: () => this.clearTimers(),
      setHud: (params) => this.setHud(params),
      clearHud: () => this.clearHud(),
      setBarrier: (params) => this.setBarrier(params),
      clearBarriers: () => this.clearBarriers(),
      setMarker: (params) => this.setMarker(params),
      clearMarkers: () => this.clearMarkers(),
      setPlayerEffect: (params) => this.setPlayerEffect(params),
      setLight: (params) => this.setLight(params),
      setGlobalLight: (params) => this.setGlobalLight(params),
      resetLights: (params) => this.resetLights(params),
      addBot: (params) => this.addBot(params),
      removeBot: (params) => this.removeBot(params),
      setBotTarget: (params) => this.setBotTarget(params),
      setBotAim: (params) => this.setBotAim(params),
      setBotHints: (params) => this.setBotHints(params),
      startRecording: () => this.startRecording(),
      stopRecording: () => this.stopRecording(),
      saveReplay: (params) => this.saveReplay(params),
      setMapScripts: (params) => this.setMapScripts(params),
      setTeamColors: (params) => this.setTeamColors(params),
      setObject: (params) => this.setObject(params),
      removeObject: (params) => this.removeObject(params),
      clearObjects: () => this.clearObjects(),
      setScoreboard: (params) => this.setScoreboard(params),
      setMobileScoreboard: (params) => this.setMobileScoreboard(params),
      setScoreboardPopup: (params) => this.setScoreboardPopup(params),
      setRoomNotice: (params) => this.setRoomNotice(params),
      setGoalMessages: (params) => this.setGoalMessages(params),
      setPlayerSpawn: (params) => this.setPlayerSpawn(params),
      setPlayerAvatar: (params) => this.setPlayerAvatar(params),
      setPlayerColor: (params) => this.setPlayerColor(params),
      setPlayerLook: (params) => this.setPlayerLook(params),
      setTeamLook: (params) => this.setTeamLook(params),
      setThreeMen: (params) => this.setThreeMen(params),
      setKickoffTouch: (params) => this.setKickoffTouch(params),
      setNoWaller: (params) => this.setNoWaller(params),
      setEnergyRules: (params) => this.setEnergyRules(params),
      setGoalColor: (params) => this.setGoalColor(params),
      setGoalTeam: (params) => this.setGoalTeam(params),
      setPlayerCard: (params) => this.setPlayerCard(params),
      scoreGoal: (params) => this.scoreGoal(params),
      startGame: () => this.startGame(),
      stopGame: () => this.stopGame(),
      pauseGame: (params) => this.pauseGame(params),
      setTimeLimit: (params) => this.setTimeLimit(params),
      setScoreLimit: (params) => this.setScoreLimit(params),
      setField: (params) => this.setField(params),
      setMap: (params) => this.setMap(params),
      setCustomStadium: (params) => this.setCustomStadium(params),
      setDefaultStadium: (params) => this.setDefaultStadium(params),
      setKickRateLimit: (params) => this.setKickRateLimit(params),
      setRoomName: (params) => this.setRoomName(params),
      setPublic: (params) => this.setPublic(params),
      setPassword: (params) => this.setPassword(params),
      setMaxPlayers: (params) => this.setMaxPlayers(params),
      setDiscord: (params) => this.setDiscord(params),
      setPlatforms: (params) => this.setPlatforms(params),
      setLeague: (params) => this.setLeague(params),
    };
    const rooms = this.rooms;
    const server = new RepWebSocketServer({
      ...options,
      requestHandler: createRepRequestHandler(operations),
      events: {
        subscribe: (listener) => rooms.onEvent(listener),
      },
    });

    try {
      const info = await server.start();
      this.repServer = server;
      return info;
    } catch (error) {
      await server.stop().catch(() => undefined);
      throw error instanceof RepServerError
        ? error
        : new RepServerError("Failed to start the REP WebSocket server.", {
            cause: error,
          });
    }
  }

  public async stopRepServer(): Promise<void> {
    const server = this.repServer;
    this.repServer = null;
    await server?.stop();
  }

  public close(): Promise<void> {
    if (this.closePromise) return this.closePromise;
    if (this.state === "STOPPED") return Promise.resolve();
    this.closePromise = this.performClose();
    return this.closePromise;
  }

  private async performClose(): Promise<void> {
    this.state = "STOPPING";
    const started = Date.now();
    engineLog("info", "engine.shutdown.started", {
      runtime: this.selectedRuntime,
    });

    let failure: unknown;
    const attempt = async (operation: () => Promise<void>): Promise<void> => {
      try {
        await operation();
      } catch (error) {
        failure ??= error;
      }
    };

    await attempt(() => this.stopRepServer());
    await attempt(async () => {
      await this.rooms?.shutdown();
    });
    this.unsubscribeFailure?.();
    this.unsubscribeFailure = null;
    await attempt(async () => {
      await this.runtime?.stop();
    });

    this.rooms = null;
    this.runtime = null;
    this.runtimeHealth = {
      runtime: this.selectedRuntime,
      status: "STOPPED",
      healthy: false,
      failureDetection: failureDetectionFor(this.selectedRuntime),
    };
    this.state = "STOPPED";
    engineLog("info", "engine.shutdown.completed", {
      runtime: this.selectedRuntime,
      durationMs: Date.now() - started,
    });

    if (failure) {
      throw new RuntimeShutdownError(
        "Failed to shut down the RosikBall engine cleanly.",
        { cause: failure },
      );
    }
  }

  private async execute(
    action: HostRoomAction,
    playerId?: string | null,
  ): Promise<RepRoomActionResult> {
    if (this.state === "FAILED") {
      throw new RepError(
        "ENGINE_NOT_READY",
        "The engine runtime has failed and cannot accept room operations.",
      );
    }
    const room = this.requireRoomForControl();
    if (playerId != null) this.requirePlayer(room, playerId);
    try {
      const result = await room.executeAction(action);
      return { queued: result.queued };
    } catch (error) {
      throw this.mapRoomError(error);
    }
  }

  private async read<T>(operation: (room: HostRoomPort) => Promise<T>): Promise<T> {
    if (this.state === "FAILED") {
      throw new RepError(
        "ENGINE_NOT_READY",
        "The engine runtime has failed and cannot accept room operations.",
      );
    }
    const room = this.requireRoomForControl();
    try {
      return await operation(room);
    } catch (error) {
      throw this.mapRoomError(error);
    }
  }

  private mapRoomError(error: unknown): unknown {
    if (error instanceof UnsupportedHostOperationError) {
      return new RepError("UNSUPPORTED_OPERATION", error.message);
    }
    if (error instanceof RoomClosedError) {
      return new RepError("ROOM_NOT_FOUND", "The room is no longer active.");
    }
    if (error instanceof HostOperationError) {
      return new RepError("ROOM_ACTION_REJECTED", error.message);
    }
    return error;
  }

  private requireRoomForControl(): HostRoomPort {
    const room = this.getRoom();
    if (!room) throw new RepError("ROOM_NOT_FOUND", "There is no active room.");
    return room;
  }

  private requirePlayer(room: HostRoomPort, playerId: string): void {
    const player = room
      .getPlayers()
      .find((candidate) => candidate.id === playerId);
    if (!player) {
      throw new RepError(
        "PLAYER_NOT_FOUND",
        `Player "${playerId}" is not in this room.`,
        {
          details: { playerId },
        },
      );
    }
  }

  private handleRuntimeFailure(error: Error): void {
    engineLog("error", "engine.runtime.failed", {
      runtime: this.selectedRuntime,
      message: error.message,
    });
    this.runtimeHealth = {
      runtime: this.selectedRuntime,
      status: "FAILED",
      healthy: false,
      failureDetection:
        this.runtime?.failureDetection ?? failureDetectionFor(this.selectedRuntime),
      message: error.message,
    };
    this.rooms?.invalidate();
    this.state = "FAILED";
  }

  private async safeRollback(): Promise<void> {
    this.unsubscribeFailure?.();
    this.unsubscribeFailure = null;
    try {
      await this.runtime?.stop();
    } catch {
      // Rollback is best-effort; the original initialization error is preserved.
    }
    this.runtime = null;
    this.rooms = null;
    this.runtimeHealth = {
      runtime: this.selectedRuntime,
      status: "STOPPED",
      healthy: false,
      failureDetection: failureDetectionFor(this.selectedRuntime),
    };
    this.state = "STOPPED";
  }
}

async function closeQuietly(room: HostRoomPort): Promise<void> {
  try {
    await room.close();
  } catch (error) {
    engineLog("warn", "engine.room.cleanup.failed", {
      message: error instanceof Error ? error.message : String(error),
    });
  }
}
