import { RuntimeInitializationError, RuntimeShutdownError } from "./errors.js";
import { HeadlessEnvironment, type HeadlessEnvironmentConfig } from "./runtime/environment/HeadlessEnvironment.js";
import { loadRosikBallHost } from "./runtime/host/loadHost.js";
import type { RosikBallHost, RosikRoom, RosikRoomConfiguration } from "./runtime/host/host.types.js";
import { SingleRoomManager, type RoomManager } from "./room/RoomManager.js";

export type EngineState = "STOPPED" | "STARTING" | "READY" | "RUNNING" | "STOPPING";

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

  public constructor(config: EngineConfig = {}) {
    this.config = config;
  }

  public getState(): EngineState {
    return this.state;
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

  public getRoom(): RosikRoom | null {
    return this.rooms?.getRoom() ?? null;
  }

  public async close(): Promise<void> {
    if (this.state === "STOPPED" || this.state === "STOPPING") return;
    this.state = "STOPPING";
    try {
      await this.rooms?.close();
      await this.host?.destroy();
      await this.environment?.destroy();
    } catch (error) {
      throw new RuntimeShutdownError("Failed to shut down the RosikBall engine cleanly.", { cause: error });
    } finally {
      this.rooms = null;
      this.host = null;
      this.environment = null;
      this.state = "STOPPED";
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
