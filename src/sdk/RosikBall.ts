import type { RoomConfig, RoomInfo } from "../domain/entities/RoomInfo.js";
import type { SdkLogLevel, SdkState } from "../domain/entities/SdkTypes.js";
import type { EngineProcessPort } from "../application/ports/EngineProcessPort.js";
import type { RepConnectionPort } from "../application/ports/RepConnectionPort.js";
import { CreateRoomUseCase, validateRoomConfig } from "../application/use-cases/CreateRoom.js";
import { parseRoomInfo } from "../application/mappers/room.js";
import { EngineProcessManager } from "../infrastructure/process/EngineProcessManager.js";
import { RepClientAdapter } from "../client/RepClientAdapter.js";
import {
  EngineConnectionError,
  EngineProcessError,
  RoomCreationError,
  RosikBallError,
  SdkStateError,
} from "../domain/errors/SdkError.js";
import { Room } from "./Room.js";

const ROOM_LINK_TIMEOUT_MS = 30_000;
const ROOM_LINK_POLL_MS = 250;

export interface RosikBallOptions {
  startupTimeout?: number;
  shutdownTimeout?: number;
  enginePath?: string;
  nodePath?: string;
  logLevel?: SdkLogLevel;
}

/** @internal Dependencies used by tests; not part of the documented API. */
export interface RosikBallDependencies {
  processManager?: EngineProcessPort;
  connection?: RepConnectionPort;
}

interface EngineStatusSnapshot {
  state: string;
  roomCreated: boolean;
  connected: boolean;
}

function parseEngineStatus(value: unknown): EngineStatusSnapshot {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new EngineConnectionError("The engine returned an invalid status snapshot.");
  }
  const record = value as Record<string, unknown>;
  if (typeof record.state !== "string" || typeof record.roomCreated !== "boolean" || typeof record.connected !== "boolean") {
    throw new EngineConnectionError("The engine returned an invalid status snapshot.");
  }
  return { state: record.state, roomCreated: record.roomCreated, connected: record.connected };
}

/**
 * Public entrypoint. Owns one engine process and one room at a time while
 * hiding REP, sockets, tokens, local ports and Node.js process management.
 */
export class RosikBall {
  private readonly processManager: EngineProcessPort;
  private readonly connection: RepConnectionPort;
  private readonly createRoomUseCase: CreateRoomUseCase;
  private readonly unsubscribeExit: () => void;
  private readonly unsubscribeDisconnect: () => void;

  private stateValue: SdkState = "IDLE";
  private room: Room | null = null;
  private createPromise: Promise<Room> | null = null;
  private closePromise: Promise<void> | null = null;
  private closing = false;
  private cleaningUp = false;
  private fatalHandled = false;

  public constructor(options: RosikBallOptions = {}, dependencies: RosikBallDependencies = {}) {
    this.processManager =
      dependencies.processManager ??
      new EngineProcessManager({
        ...(options.startupTimeout !== undefined ? { startupTimeout: options.startupTimeout } : {}),
        ...(options.shutdownTimeout !== undefined ? { shutdownTimeout: options.shutdownTimeout } : {}),
        ...(options.enginePath !== undefined ? { enginePath: options.enginePath } : {}),
        ...(options.nodePath !== undefined ? { nodePath: options.nodePath } : {}),
        ...(options.logLevel !== undefined ? { logLevel: options.logLevel } : {}),
      });
    this.connection = dependencies.connection ?? new RepClientAdapter();
    this.createRoomUseCase = new CreateRoomUseCase(this.connection);
    this.unsubscribeExit = this.processManager.onExit(() => this.handleFatal());
    this.unsubscribeDisconnect = this.connection.onDisconnect(() => this.handleFatal());
  }

  public get state(): SdkState {
    return this.stateValue;
  }

  public createRoom(config: RoomConfig): Promise<Room> {
    if (this.closing || this.closePromise) {
      return Promise.reject(new SdkStateError("The SDK is closing and cannot create a room."));
    }
    if (this.stateValue === "FAILED") {
      return Promise.reject(
        new SdkStateError("The SDK is in a failed state. Close it and create a new instance."),
      );
    }
    if (this.stateValue === "STOPPED") {
      return Promise.reject(new SdkStateError("The SDK has been closed."));
    }
    if (this.room) {
      return Promise.reject(new SdkStateError("This SDK instance already owns an active room."));
    }
    if (this.createPromise) return this.createPromise;

    let validated: RoomConfig;
    try {
      validated = validateRoomConfig(config);
    } catch (error) {
      return Promise.reject(error);
    }

    this.createPromise = this.doCreateRoom(validated).finally(() => {
      this.createPromise = null;
    });
    return this.createPromise;
  }

  public close(): Promise<void> {
    if (this.closePromise) return this.closePromise;
    if (this.stateValue === "STOPPED") return Promise.resolve();
    this.closePromise = this.doClose().finally(() => {
      this.closePromise = null;
    });
    return this.closePromise;
  }

  private async doCreateRoom(config: RoomConfig): Promise<Room> {
    const reuseEngine = this.stateValue === "READY";
    this.setState("STARTING");
    try {
      if (!reuseEngine) {
        const bootstrap = await this.processManager.start();
        this.throwIfClosing();

        await this.connection.connect(bootstrap);
        this.throwIfClosing();
        this.setState("READY");

        const status = parseEngineStatus(await this.connection.request("engine.getStatus"));
        if (status.state !== "READY") {
          throw new EngineConnectionError(`The engine is not ready (state ${status.state}).`);
        }
      }

      let roomInfo = await this.createRoomUseCase.execute(config);
      roomInfo = await this.waitForRoomLink(roomInfo);
      const room = new Room({
        link: roomInfo.roomLink ?? "",
        connection: this.connection,
        onClosed: () => {
          if (this.room !== room) return;
          this.room = null;
          if (this.stateValue === "RUNNING") this.setState("READY");
        },
        onEventError: () => undefined,
      });
      this.room = room;
      this.throwIfClosing();
      this.setState("RUNNING");
      return room;
    } catch (error) {
      const wasClosing = this.closing;
      await this.cleanup();
      this.room?.markClosed();
      this.room = null;
      if (wasClosing) {
        this.setState("STOPPED");
      } else {
        this.fatalHandled = true;
        this.setState("FAILED");
      }
      throw this.translateError(error);
    }
  }

  private async waitForRoomLink(info: RoomInfo): Promise<RoomInfo> {
    let current = info;
    const deadline = Date.now() + ROOM_LINK_TIMEOUT_MS;
    while (!current.roomLink && Date.now() < deadline) {
      this.throwIfClosing();
      await new Promise((resolve) => setTimeout(resolve, ROOM_LINK_POLL_MS));
      this.throwIfClosing();
      current = parseRoomInfo(await this.connection.request("room.getInfo"));
    }
    if (!current.roomLink) {
      throw new RoomCreationError(
        `The room was created but the host did not publish a link within ${ROOM_LINK_TIMEOUT_MS} ms.`,
      );
    }
    return current;
  }

  private async doClose(): Promise<void> {
    this.closing = true;
    let failure: unknown;
    try {
      if (this.createPromise) {
        try {
          await this.createPromise;
        } catch {
          // Creation already cleaned up or is handled below.
        }
      }
      this.setState("STOPPING");
      this.unsubscribeExit();
      this.unsubscribeDisconnect();
      failure = await this.cleanup();
      this.room?.markClosed();
      this.room = null;
    } finally {
      this.setState("STOPPED");
      this.closing = false;
      this.fatalHandled = false;
    }
    if (failure) throw this.translateError(failure);
  }

  private async cleanup(): Promise<unknown> {
    this.cleaningUp = true;
    let failure: unknown;
    try {
      try {
        await this.connection.disconnect();
      } catch (error) {
        failure = error;
      }
      try {
        await this.processManager.stop();
      } catch (error) {
        if (!failure) failure = error;
      }
    } finally {
      this.cleaningUp = false;
    }
    return failure;
  }

  private handleFatal(): void {
    if (this.closing || this.cleaningUp || this.fatalHandled || this.stateValue === "FAILED") return;
    this.fatalHandled = true;
    this.setState("FAILED");
    this.room?.markClosed();
    this.room = null;
    void (async () => {
      try {
        await this.cleanup();
      } catch {
        // Fatal cleanup is best-effort; the process manager already enforces termination.
      }
    })();
  }

  private throwIfClosing(): void {
    if (this.closing) throw new SdkStateError("The SDK was closed while the room was being created.");
  }

  private setState(state: SdkState): void {
    this.stateValue = state;
  }

  private translateError(error: unknown): RosikBallError {
    if (error instanceof RosikBallError) return error;
    return new EngineProcessError("The SDK could not complete the operation.", { cause: error });
  }
}
