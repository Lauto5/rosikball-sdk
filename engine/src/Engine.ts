import { RepServerError, RuntimeInitializationError, RuntimeShutdownError } from "./errors.js";
import {
  createRepRequestHandler,
  type EngineStatus,
  type RepEngineOperations,
} from "./application/index.js";
import { readPlayers, readRoomInfo, type PlayerSnapshot, type RoomInfo } from "./room/snapshots.js";
import { HeadlessEnvironment, type HeadlessEnvironmentConfig } from "./runtime/environment/HeadlessEnvironment.js";
import { loadRosikBallHost } from "./runtime/host/loadHost.js";
import type { RosikBallHost, RosikRoom, RosikRoomConfiguration } from "./runtime/host/host.types.js";
import { SingleRoomManager, type RoomManager } from "./room/RoomManager.js";
import {
  RepWebSocketServer,
  type RepServerInfo,
  type RepWebSocketServerOptions,
} from "./transport/websocket/index.js";

export type EngineState = "STOPPED" | "STARTING" | "READY" | "RUNNING" | "STOPPING";

export type EngineRepServerOptions = Omit<RepWebSocketServerOptions, "requestHandler" | "events">;

export interface EngineConfig {
  origin?: string;
  cacheDirectory?: string;
  search?: string;
  environment?: HeadlessEnvironmentConfig;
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
      throw new RuntimeInitializationError(`Cannot initialize the engine from state ${this.state}.`);
    }
    this.state = "STARTING";
    try {
      const environment = new HeadlessEnvironment({
        ...(this.config.environment ?? {}),
        ...(this.config.search !== undefined ? { search: this.config.search } : {}),
        ...(this.config.origin !== undefined ? { origin: this.config.origin } : {}),
      });
      environment.createWindow();
      const host = await loadRosikBallHost(environment, {
        ...(this.config.origin ? { origin: this.config.origin } : {}),
        ...(this.config.cacheDirectory ? { cacheDirectory: this.config.cacheDirectory } : {}),
        ...(this.config.search !== undefined ? { search: this.config.search } : {}),
        ...(this.config.readyTimeoutMs !== undefined ? { readyTimeoutMs: this.config.readyTimeoutMs } : {}),
        ...(this.config.readyPollMs !== undefined ? { readyPollMs: this.config.readyPollMs } : {}),
      });
      this.environment = environment;
      this.host = host;
      this.rooms = new SingleRoomManager(host);
      this.state = "READY";
    } catch (error) {
      await this.safeRollback();
      throw error instanceof RuntimeInitializationError
        ? error
        : new RuntimeInitializationError("Failed to initialize the RosikBall engine.", { cause: error });
    }
  }

  public async createRoom(configuration: RosikRoomConfiguration): Promise<RosikRoom> {
    if (this.state !== "READY" || !this.rooms) {
      throw new RuntimeInitializationError(`Cannot create a room from state ${this.state}.`);
    }
    await this.rooms.create(configuration);
    const room = this.rooms.getRoom();
    if (!room) throw new RuntimeInitializationError("Room manager did not retain the created room.");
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

  public async startRepServer(options: EngineRepServerOptions = {}): Promise<RepServerInfo> {
    if (this.state !== "READY" && this.state !== "RUNNING") {
      throw new RepServerError(`Cannot start the REP server from state ${this.state}.`);
    }
    if (!this.rooms) throw new RepServerError("The engine has no room manager.");
    if (this.repServer) throw new RepServerError("The REP server is already running.");

    const operations: RepEngineOperations = {
      getStatus: () => this.getStatus(),
      getRoomInfo: () => this.getRoomInfo(),
      getPlayers: () => this.getPlayers(),
      createRoom: async (config) => {
        await this.createRoom({
          roomName: config.roomName,
          ...(config.maxPlayers !== undefined ? { maxPlayers: config.maxPlayers } : {}),
          ...(config.password !== undefined ? { password: config.password } : {}),
          ...(config.public !== undefined ? { public: config.public } : {}),
        });
      },
      closeRoom: () => this.closeRoom(),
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
        : new RepServerError("Failed to start the REP WebSocket server.", { cause: error });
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
      throw new RuntimeShutdownError("Failed to shut down the RosikBall engine cleanly.", { cause: failure });
    }
  }

  private async safeRollback(): Promise<void> {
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
