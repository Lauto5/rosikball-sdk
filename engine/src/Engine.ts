import {
  RepServerError,
  RuntimeInitializationError,
  RuntimeShutdownError,
} from "./errors.js";
import {
  createRepRequestHandler,
  type EngineStatus,
  type RepEngineOperations,
} from "./application/index.js";
import {
  readPlayers,
  readRoomInfo,
  type PlayerSnapshot,
  type RoomInfo,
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
import {
  HeadlessEnvironment,
  type HeadlessEnvironmentConfig,
} from "./runtime/environment/HeadlessEnvironment.js";
import { loadRosikBallHost } from "./runtime/host/loadHost.js";
import type {
  RosikBallHost,
  RosikRoom,
  RosikRoomConfiguration,
} from "./runtime/host/host.types.js";
import {
  loadChromiumHost,
  type ChromiumHostOptions,
} from "./runtime/chromium/ChromiumHost.js";
import { SingleRoomManager, type RoomManager } from "./room/RoomManager.js";
import {
  RepWebSocketServer,
  type RepServerInfo,
  type RepWebSocketServerOptions,
} from "./transport/websocket/index.js";

export type EngineState =
  "STOPPED" | "STARTING" | "READY" | "RUNNING" | "STOPPING";

export type EngineRepServerOptions = Omit<
  RepWebSocketServerOptions,
  "requestHandler" | "events"
>;

export type EngineRuntime = "node" | "chromium";

export interface EngineConfig {
  /** Runtime selected for the official host. Defaults to "node". */
  runtime?: EngineRuntime;
  origin?: string;
  cacheDirectory?: string;
  search?: string;
  environment?: HeadlessEnvironmentConfig;
  chromium?: ChromiumHostOptions;
  readyTimeoutMs?: number;
  readyPollMs?: number;
}

/**
 * Owns the headless environment, the official host and a single room.
 */
export class RosikBallEngine {
  private readonly config: EngineConfig;
  private state: EngineState = "STOPPED";
  private environment: HeadlessEnvironment | null = null;
  private host: RosikBallHost | null = null;
  private rooms: RoomManager | null = null;
  private repServer: RepWebSocketServer | null = null;

  public constructor(config: EngineConfig = {}) {
    this.config = config;
  }

  public getState(): EngineState {
    return this.state;
  }

  public getStatus(): EngineStatus {
    const room = this.rooms?.getRoom() ?? null;
    let connected = false;
    if (room) {
      try {
        connected = Boolean(room.getRoomLink());
      } catch {
        connected = false;
      }
    }
    return {
      state: this.state,
      roomCreated: room !== null,
      connected,
    };
  }

  public getRoomInfo(): RoomInfo | null {
    const room = this.rooms?.getRoom() ?? null;
    return room ? readRoomInfo(room) : null;
  }

  public getPlayers(): PlayerSnapshot[] | null {
    const room = this.rooms?.getRoom() ?? null;
    return room ? readPlayers(room) : null;
  }

  public async initialize(): Promise<void> {
    if (this.state !== "STOPPED") {
      throw new RuntimeInitializationError(
        `Cannot initialize the engine from state ${this.state}.`,
      );
    }
    this.state = "STARTING";
    try {
      const runtime = this.config.runtime ?? "node";
      if (runtime !== "node" && runtime !== "chromium") {
        throw new RuntimeInitializationError(
          `Unsupported host runtime "${String(runtime)}".`,
        );
      }

      let host: RosikBallHost;
      if (runtime === "chromium") {
        host = await loadChromiumHost(this.config.chromium ?? {});
      } else {
        const environment = new HeadlessEnvironment({
          ...(this.config.environment ?? {}),
          ...(this.config.search !== undefined
            ? { search: this.config.search }
            : {}),
          ...(this.config.origin !== undefined
            ? { origin: this.config.origin }
            : {}),
        });
        environment.createWindow();
        host = await loadRosikBallHost(environment, {
          ...(this.config.origin ? { origin: this.config.origin } : {}),
          ...(this.config.cacheDirectory
            ? { cacheDirectory: this.config.cacheDirectory }
            : {}),
          ...(this.config.search !== undefined
            ? { search: this.config.search }
            : {}),
          ...(this.config.readyTimeoutMs !== undefined
            ? { readyTimeoutMs: this.config.readyTimeoutMs }
            : {}),
          ...(this.config.readyPollMs !== undefined
            ? { readyPollMs: this.config.readyPollMs }
            : {}),
        });
        this.environment = environment;
      }
      this.host = host;
      this.rooms = new SingleRoomManager(host);
      this.state = "READY";
    } catch (error) {
      await this.safeRollback();
      throw error instanceof RuntimeInitializationError
        ? error
        : new RuntimeInitializationError(
            "Failed to initialize the RosikBall engine.",
            { cause: error },
          );
    }
  }

  public async createRoom(
    configuration: RosikRoomConfiguration,
  ): Promise<RosikRoom> {
    if (this.state !== "READY" || !this.rooms) {
      throw new RuntimeInitializationError(
        `Cannot create a room from state ${this.state}.`,
      );
    }
    await this.rooms.create(configuration);
    const room = this.rooms.getRoom();
    if (!room)
      throw new RuntimeInitializationError(
        "Room manager did not retain the created room.",
      );
    this.state = "RUNNING";
    return room;
  }

  public async closeRoom(): Promise<void> {
    if (!this.rooms) return;
    await this.rooms.close();
    if (this.state === "RUNNING") this.state = "READY";
  }

  public getRoom(): RosikRoom | null {
    return this.rooms?.getRoom() ?? null;
  }

  public async sendAnnouncement(
    params: RepRoomAnnouncementParams,
  ): Promise<RepRoomActionResult> {
    const room = this.requireRoomForControl();
    if (params.targetId != null) this.requirePlayer(room, params.targetId);
    const method = this.requireRoomMethod(room, "sendAnnouncement");
    return this.toActionResult(
      method(params.message, params.targetId ?? null, params.options ?? {}),
    );
  }

  public async sendChat(
    params: RepRoomChatParams,
  ): Promise<RepRoomActionResult> {
    const room = this.requireRoomForControl();
    if (params.targetId != null) this.requirePlayer(room, params.targetId);
    const method = this.requireRoomMethod(room, "sendChat");
    return this.toActionResult(method(params.message, params.targetId ?? null));
  }

  public async setPlayerTeam(
    params: RepRoomSetPlayerTeamParams,
  ): Promise<RepRoomActionResult> {
    const room = this.requireRoomForControl();
    this.requirePlayer(room, params.playerId);
    const method = this.requireRoomMethod(room, "setPlayerTeam");
    return this.toActionResult(method(params.playerId, params.team));
  }

  public async setPlayerAdmin(
    params: RepRoomSetPlayerAdminParams,
  ): Promise<RepRoomActionResult> {
    const room = this.requireRoomForControl();
    this.requirePlayer(room, params.playerId);
    const method = this.requireRoomMethod(room, "setPlayerAdmin");
    return this.toActionResult(method(params.playerId, params.admin));
  }

  public async kickPlayer(
    params: RepRoomKickPlayerParams,
  ): Promise<RepRoomActionResult> {
    const room = this.requireRoomForControl();
    this.requirePlayer(room, params.playerId);
    const method = this.requireRoomMethod(room, "kickPlayer");
    return this.toActionResult(
      method(params.playerId, params.reason ?? "", params.ban ?? false),
    );
  }

  public async clearBan(
    params: RepRoomPlayerParams,
  ): Promise<RepRoomActionResult> {
    const room = this.requireRoomForControl();
    const method = this.requireRoomMethod(room, "clearBan");
    return this.toActionResult(method(params.playerId));
  }

  public async startGame(): Promise<RepRoomActionResult> {
    const room = this.requireRoomForControl();
    const method = this.requireRoomMethod(room, "startGame");
    return this.toActionResult(method());
  }

  public async stopGame(): Promise<RepRoomActionResult> {
    const room = this.requireRoomForControl();
    const method = this.requireRoomMethod(room, "stopGame");
    return this.toActionResult(method());
  }

  public async pauseGame(
    params: RepRoomPauseParams,
  ): Promise<RepRoomActionResult> {
    const room = this.requireRoomForControl();
    const method = this.requireRoomMethod(room, "pauseGame");
    return this.toActionResult(
      method(params.paused ?? true, params.by ?? null),
    );
  }

  public async setTimeLimit(
    params: RepRoomTimeLimitParams,
  ): Promise<RepRoomActionResult> {
    const room = this.requireRoomForControl();
    const method = this.requireRoomMethod(room, "setTimeLimit");
    return this.toActionResult(method(params.minutes));
  }

  public async setScoreLimit(
    params: RepRoomScoreLimitParams,
  ): Promise<RepRoomActionResult> {
    const room = this.requireRoomForControl();
    const method = this.requireRoomMethod(room, "setScoreLimit");
    return this.toActionResult(method(params.goals));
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

  public async close(): Promise<void> {
    if (this.state === "STOPPED" || this.state === "STOPPING") return;
    this.state = "STOPPING";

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
      await this.rooms?.close();
    });
    await attempt(async () => {
      await this.host?.destroy();
    });
    await attempt(async () => {
      await this.environment?.destroy();
    });

    this.rooms = null;
    this.host = null;
    this.environment = null;
    this.state = "STOPPED";

    if (failure) {
      throw new RuntimeShutdownError(
        "Failed to shut down the RosikBall engine cleanly.",
        { cause: failure },
      );
    }
  }

  private requireRoomForControl(): RosikRoom {
    const room = this.getRoom();
    if (!room) throw new RepError("ROOM_NOT_FOUND", "There is no active room.");
    return room;
  }

  private requirePlayer(room: RosikRoom, playerId: string): void {
    const player = readPlayers(room).find(
      (candidate) => candidate.id === playerId,
    );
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

  private requireRoomMethod<K extends keyof RosikRoom>(
    room: RosikRoom,
    name: K,
  ): NonNullable<RosikRoom[K]> {
    const method = room[name];
    if (typeof method !== "function") {
      throw new RepError(
        "UNSUPPORTED_OPERATION",
        `This RosikBall host does not support the "${String(name)}" room operation.`,
      );
    }
    return (method as (...args: unknown[]) => unknown).bind(
      room,
    ) as NonNullable<RosikRoom[K]>;
  }

  private async toActionResult(result: unknown): Promise<RepRoomActionResult> {
    return { queued: (await result) !== false };
  }

  private async safeRollback(): Promise<void> {
    try {
      await this.host?.destroy();
    } catch {
      // Rollback is best-effort; the original initialization error is preserved.
    }
    try {
      await this.environment?.destroy();
    } catch {
      // Rollback is best-effort; the original initialization error is preserved.
    }
    this.environment = null;
    this.host = null;
    this.rooms = null;
    this.state = "STOPPED";
  }
}
