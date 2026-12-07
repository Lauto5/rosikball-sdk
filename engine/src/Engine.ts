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
  FailureDetectionCapability,
  HostRoomAction,
  RuntimeHealth,
  RuntimeType,
  RoomConfig,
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
  type RepRoomKickPlayerParams,
  type RepRoomPauseParams,
  type RepRoomPlayerParams,
  type RepRoomScoreLimitParams,
  type RepRoomSetPlayerAdminParams,
  type RepRoomSetPlayerTeamParams,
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
        });
      },
      closeRoom: () => this.closeRoom(),
      sendAnnouncement: (params) => this.sendAnnouncement(params),
      sendChat: (params) => this.sendChat(params),
      setPlayerTeam: (params) => this.setPlayerTeam(params),
      setPlayerAdmin: (params) => this.setPlayerAdmin(params),
      kickPlayer: (params) => this.kickPlayer(params),
      clearBan: (params) => this.clearBan(params),
      startGame: () => this.startGame(),
      stopGame: () => this.stopGame(),
      pauseGame: (params) => this.pauseGame(params),
      setTimeLimit: (params) => this.setTimeLimit(params),
      setScoreLimit: (params) => this.setScoreLimit(params),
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
      if (error instanceof UnsupportedHostOperationError) {
        throw new RepError("UNSUPPORTED_OPERATION", error.message);
      }
      if (error instanceof RoomClosedError) {
        throw new RepError("ROOM_NOT_FOUND", "The room is no longer active.");
      }
      if (error instanceof HostOperationError) {
        throw new RepError("ROOM_ACTION_REJECTED", error.message);
      }
      throw error;
    }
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
