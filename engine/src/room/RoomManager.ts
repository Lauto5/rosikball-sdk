import { RoomCreationError } from "../errors.js";
import { engineLog } from "../diagnostics/logger.js";
import type { HostEvent, RoomConfig } from "../application/ports/contracts.js";
import type { HostRoomPort } from "../application/ports/HostRoomPort.js";
import type { HostRuntimePort } from "../application/ports/HostRuntimePort.js";
import type { RoomRuntimeEvent } from "./events.js";

export type RoomEventListener = (event: RoomRuntimeEvent) => void;

export interface RoomManager {
  create(configuration: RoomConfig): Promise<HostRoomPort>;
  getRoom(): HostRoomPort | null;
  close(): Promise<void>;
  /** Drops the active room without touching the runtime (used after failure). */
  invalidate(): void;
  /** Permanently rejects new rooms and closes any active room. */
  shutdown(): Promise<void>;
  /** Subscribes to domain events; returns an unsubscribe function. */
  onEvent(listener: RoomEventListener): () => void;
}

/**
 * Coordinates exactly one official room per engine instance. It depends only
 * on the runtime port and never owns the runtime lifecycle.
 */
export class SingleRoomManager implements RoomManager {
  private readonly runtime: HostRuntimePort;
  private readonly listeners = new Set<RoomEventListener>();
  private room: HostRoomPort | null = null;
  private unsubscribeEvents: (() => void) | null = null;
  private invalidated = false;
  private creating = false;

  public constructor(runtime: HostRuntimePort) {
    this.runtime = runtime;
  }

  public async create(configuration: RoomConfig): Promise<HostRoomPort> {
    if (this.invalidated) {
      throw new RoomCreationError(
        "The room manager was invalidated and cannot create new rooms.",
      );
    }
    if (this.room) {
      throw new RoomCreationError("This engine instance already owns a room.");
    }
    if (this.creating) {
      throw new RoomCreationError("This engine instance is already creating a room.");
    }

    this.creating = true;
    const room = await this.runtime
      .createRoom(configuration)
      .finally(() => {
        this.creating = false;
      });

    if (this.invalidated) {
      await closeQuietly(room);
      throw new RoomCreationError(
        "The room manager was invalidated while the room was being created.",
      );
    }

    let unsubscribe: () => void;
    try {
      unsubscribe = room.onEvent((event: HostEvent) => this.emit(event));
    } catch (error) {
      await closeQuietly(room);
      throw new RoomCreationError(
        "The room was created but its event listeners could not be attached.",
        { cause: error },
      );
    }

    if (this.invalidated) {
      unsubscribe();
      await closeQuietly(room);
      throw new RoomCreationError(
        "The room manager was invalidated while the room was being created.",
      );
    }

    this.room = room;
    this.unsubscribeEvents = unsubscribe;
    return room;
  }

  public getRoom(): HostRoomPort | null {
    return this.room;
  }

  public onEvent(listener: RoomEventListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public async close(): Promise<void> {
    const room = this.room;
    this.room = null;
    this.unsubscribeEvents?.();
    this.unsubscribeEvents = null;
    if (!room) return;
    await room.close();
  }

  public invalidate(): void {
    this.invalidated = true;
    this.room = null;
    this.unsubscribeEvents?.();
    this.unsubscribeEvents = null;
  }

  public async shutdown(): Promise<void> {
    this.invalidated = true;
    await this.close();
  }

  private emit(event: RoomRuntimeEvent): void {
    for (const listener of [...this.listeners]) {
      try {
        listener(event);
      } catch {
        // A faulty subscriber must not break room callbacks or other listeners.
      }
    }
  }
}

async function closeQuietly(room: HostRoomPort): Promise<void> {
  try {
    await room.close();
  } catch (error) {
    engineLog("warn", "room.creation.cleanup.failed", {
      message: error instanceof Error ? error.message : String(error),
    });
  }
}
