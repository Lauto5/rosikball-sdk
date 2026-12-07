import { RuntimeInitializationError } from "../../errors.js";
import { engineLog } from "../../diagnostics/logger.js";
import type {
  RoomConfig,
  RuntimeHealth,
  RuntimeStatus,
} from "../../application/ports/contracts.js";
import type { HostRoomPort } from "../../application/ports/HostRoomPort.js";
import type {
  HostRuntimePort,
  RuntimeFailureListener,
} from "../../application/ports/HostRuntimePort.js";
import { HeadlessEnvironment } from "../environment/HeadlessEnvironment.js";
import type { HeadlessEnvironmentConfig } from "../environment/HeadlessEnvironment.js";
import type { HostLoaderOptions, RosikBallHost, RosikRoom } from "../host/host.types.js";
import { loadRosikBallHost } from "../host/loadHost.js";
import { LegacyHostRoomPort } from "../adapters/LegacyHostRoomPort.js";

export interface NodeRuntimeOptions {
  origin?: string;
  cacheDirectory?: string;
  search?: string;
  environment?: HeadlessEnvironmentConfig;
  readyTimeoutMs?: number;
  readyPollMs?: number;
}

/**
 * Native Node.js implementation of HostRuntimePort. It keeps the existing
 * HeadlessEnvironment and host loader isolated behind the runtime contract.
 */
export class NodeRuntime implements HostRuntimePort {
  public readonly type = "node" as const;
  /**
   * The native host runs in-process, so host death or loss of responsiveness
   * cannot be observed reliably. Consumers must read this capability and must
   * not assume onFailure() will fire.
   */
  public readonly failureDetection = "unsupported" as const;
  private readonly options: NodeRuntimeOptions;
  private readonly failureListeners = new Set<RuntimeFailureListener>();
  private environment: HeadlessEnvironment | null = null;
  private host: RosikBallHost | null = null;
  private activeRoom: HostRoomPort | null = null;
  private status: RuntimeStatus = "STOPPED";
  private stopPromise: Promise<void> | null = null;

  public constructor(options: NodeRuntimeOptions = {}) {
    this.options = options;
  }

  public async start(): Promise<void> {
    if (this.status === "READY") return;
    this.status = "STARTING";
    try {
      const environment = new HeadlessEnvironment({
        ...(this.options.environment ?? {}),
        ...(this.options.search !== undefined
          ? { search: this.options.search }
          : {}),
        ...(this.options.origin !== undefined
          ? { origin: this.options.origin }
          : {}),
      });
      environment.createWindow();
      const hostOptions: HostLoaderOptions = {
        ...(this.options.origin ? { origin: this.options.origin } : {}),
        ...(this.options.cacheDirectory
          ? { cacheDirectory: this.options.cacheDirectory }
          : {}),
        ...(this.options.search !== undefined
          ? { search: this.options.search }
          : {}),
        ...(this.options.readyTimeoutMs !== undefined
          ? { readyTimeoutMs: this.options.readyTimeoutMs }
          : {}),
        ...(this.options.readyPollMs !== undefined
          ? { readyPollMs: this.options.readyPollMs }
          : {}),
      };
      const host = await loadRosikBallHost(environment, hostOptions);
      this.environment = environment;
      this.host = host;
      this.status = "READY";
    } catch (error) {
      engineLog("error", "node.runtime.start.failed", {
        message: error instanceof Error ? error.message : String(error),
      });
      await this.environment?.destroy().catch((destroyError: unknown) => {
        engineLog("warn", "node.environment.destroy.failed", {
          message:
            destroyError instanceof Error
              ? destroyError.message
              : String(destroyError),
        });
      });
      this.environment = null;
      this.host = null;
      this.status = "STOPPED";
      throw error;
    }
  }

  public async createRoom(config: RoomConfig): Promise<HostRoomPort> {
    if (this.status !== "READY" || !this.host) {
      throw new RuntimeInitializationError(
        `Cannot create a native Node.js room from runtime state ${this.status}.`,
      );
    }
    const room = await this.host.createRoom(config);
    let adapterRef: HostRoomPort | null = null;
    const adapter = new LegacyHostRoomPort(room, async () => {
      if (this.activeRoom === adapterRef) this.activeRoom = null;
      await closeLegacyRoom(room);
    });
    adapterRef = adapter;
    this.activeRoom = adapter;
    return adapter;
  }

  public async getHealth(): Promise<RuntimeHealth> {
    return {
      runtime: this.type,
      status: this.status,
      healthy: this.status === "READY",
      failureDetection: this.failureDetection,
    };
  }

  public stop(): Promise<void> {
    if (this.stopPromise) return this.stopPromise;
    this.stopPromise = this.performStop();
    return this.stopPromise;
  }

  /**
   * Best-effort only: this runtime cannot detect host termination or loss of
   * responsiveness, so listeners are never notified. The advertised
   * failureDetection capability is "unsupported".
   */
  public onFailure(listener: RuntimeFailureListener): () => void {
    this.failureListeners.add(listener);
    return () => {
      this.failureListeners.delete(listener);
    };
  }

  private async performStop(): Promise<void> {
    const room = this.activeRoom;
    this.activeRoom = null;
    if (room) {
      try {
        await room.close();
      } catch (error) {
        engineLog("warn", "node.room.close.failed", {
          message: error instanceof Error ? error.message : String(error),
        });
      }
    }
    const host = this.host;
    const environment = this.environment;
    this.host = null;
    this.environment = null;
    try {
      await host?.destroy();
    } finally {
      await environment?.destroy().catch((error: unknown) => {
        engineLog("warn", "node.environment.destroy.failed", {
          message: error instanceof Error ? error.message : String(error),
        });
      });
      this.status = "STOPPED";
    }
  }
}

/**
 * Fragile teardown: the native host only exposes private cleanup hooks
 * (`game._teardown`, `room._close`). If those internals change, closing falls
 * back to `stopGame()` and may leave room-specific state behind. This is a
 * known limitation of the experimental Node runtime, not a public contract.
 */
async function closeLegacyRoom(room: RosikRoom): Promise<void> {
  const internals = room as unknown as {
    game?: { _teardown?: () => void };
  };
  try {
    internals.game?._teardown?.();
    if (typeof room._close === "function") room._close();
    else if (typeof room.stopGame === "function") await room.stopGame();
  } catch (error) {
    engineLog("warn", "node.legacy_room.close.failed", {
      message: error instanceof Error ? error.message : String(error),
    });
  }
}
