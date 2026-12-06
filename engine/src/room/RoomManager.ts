import { RoomCreationError } from "../errors.js";
import type {
  RosikBallHost,
  RosikRoom,
  RosikRoomConfiguration,
} from "../runtime/host/host.types.js";
import { RoomEventBridge } from "./eventBridge.js";
import type { RoomRuntimeEvent } from "./events.js";

export type RoomEventListener = (event: RoomRuntimeEvent) => void;

export interface RoomManager {
  create(configuration: RosikRoomConfiguration): Promise<void>;
  getRoom(): RosikRoom | null;
  close(): Promise<void>;
  /** Subscribes to domain events; returns an unsubscribe function. */
  onEvent(listener: RoomEventListener): () => void;
}

/**
 * Coordinates exactly one official room per engine instance. It never replaces
 * the official room implementation; it only owns its lifecycle.
 */
export class SingleRoomManager implements RoomManager {
  private readonly host: RosikBallHost;
  private readonly listeners = new Set<RoomEventListener>();
  private room: RosikRoom | null = null;
  private bridge: RoomEventBridge | null = null;

  public constructor(host: RosikBallHost) {
    this.host = host;
  }

  public async create(configuration: RosikRoomConfiguration): Promise<void> {
    if (this.room) {
      throw new RoomCreationError("This engine instance already owns a room.");
    }
    const room = await this.host.createRoom(configuration);
    const bridge = new RoomEventBridge(room, (event) => this.emit(event));
    bridge.attach();
    this.room = room;
    this.bridge = bridge;
  }

  public getRoom(): RosikRoom | null {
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
    const bridge = this.bridge;
    this.room = null;
    this.bridge = null;
    bridge?.detach();
    if (!room) return;
    try {
      if (this.host.closeRoom) {
        await this.host.closeRoom();
      } else {
        // Best-effort use of the official teardown path: it closes the script
        // room, networking and headless driver together.
        const internals = room as unknown as {
          game?: { _teardown?: () => void };
        };
        internals.game?._teardown?.();
        if (typeof room._close === "function") room._close();
        else if (typeof room.stopGame === "function") room.stopGame();
      }
    } finally {
      await this.host.destroy();
    }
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
