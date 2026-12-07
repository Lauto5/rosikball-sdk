import {
  ChromiumRuntimeError,
  RuntimeInitializationError,
} from "../../errors.js";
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
import { LegacyHostRoomPort } from "../adapters/LegacyHostRoomPort.js";
import {
  ChromiumHost,
  type ChromiumHostOptions,
} from "./ChromiumHost.js";

type ChromiumHostFactory = (
  options: ChromiumHostOptions,
) => Promise<ChromiumHost>;

/**
 * Chromium implementation of HostRuntimePort. The runtime owns the browser
 * process; rooms are independent resources that can be closed and recreated.
 */
export class ChromiumRuntime implements HostRuntimePort {
  public readonly type = "chromium" as const;
  public readonly failureDetection = "guaranteed" as const;
  private readonly options: ChromiumHostOptions;
  private readonly launch: ChromiumHostFactory;
  private readonly failureListeners = new Set<RuntimeFailureListener>();
  private host: ChromiumHost | null = null;
  private activeRoom: HostRoomPort | null = null;
  private status: RuntimeStatus = "STOPPED";
  private failure: Error | null = null;
  private stopPromise: Promise<void> | null = null;

  public constructor(
    options: ChromiumHostOptions = {},
    launch: ChromiumHostFactory = (launchOptions) =>
      ChromiumHost.launch(launchOptions),
  ) {
    this.options = options;
    this.launch = launch;
  }

  public async start(): Promise<void> {
    if (this.status === "READY") return;
    if (this.status === "FAILED") {
      throw new RuntimeInitializationError(
        this.failure?.message ?? "The Chromium runtime has failed.",
      );
    }
    this.status = "STARTING";
    try {
      this.host = await this.launch(this.options);
      this.host.onFailure((error) => this.notifyFailure(error));
      this.status = "READY";
    } catch (error) {
      this.status = "FAILED";
      this.failure =
        error instanceof Error
          ? error
          : new ChromiumRuntimeError("The Chromium runtime failed to start.");
      throw error;
    }
  }

  public async createRoom(config: RoomConfig): Promise<HostRoomPort> {
    if (this.status !== "READY" || !this.host) {
      throw new RuntimeInitializationError(
        `Cannot create a Chromium room from runtime state ${this.status}.`,
      );
    }
    const host = this.host;
    const room = await host.createRoom(config);
    let adapterRef: HostRoomPort | null = null;
    const adapter = new LegacyHostRoomPort(room, async () => {
      if (this.activeRoom === adapterRef) this.activeRoom = null;
      await host.closeRoom();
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
      ...(this.failure ? { message: this.failure.message } : {}),
    };
  }

  public stop(): Promise<void> {
    if (this.stopPromise) return this.stopPromise;
    this.stopPromise = this.performStop();
    return this.stopPromise;
  }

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
        engineLog("warn", "chromium.room.close.failed", {
          message: error instanceof Error ? error.message : String(error),
        });
      }
    }
    const host = this.host;
    this.host = null;
    try {
      await host?.destroy();
    } finally {
      this.status = this.failure ? "FAILED" : "STOPPED";
    }
  }

  private notifyFailure(error: Error): void {
    if (this.failure) return;
    this.failure = error;
    this.status = "FAILED";
    for (const listener of [...this.failureListeners]) {
      try {
        listener(error);
      } catch {
        // Failure subscribers must not mask the original runtime failure.
      }
    }
  }
}
