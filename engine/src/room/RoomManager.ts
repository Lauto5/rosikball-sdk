import { RoomCreationError } from "../errors.js";
import type { RosikBallHost, RosikRoom, RosikRoomConfiguration } from "../runtime/host/host.types.js";

export interface RoomManager {
  create(configuration: RosikRoomConfiguration): Promise<void>;
  getRoom(): RosikRoom | null;
  close(): Promise<void>;
}

/**
 * Coordinates exactly one official room per engine instance. It never replaces
 * the official room implementation; it only owns its lifecycle.
 */
export class SingleRoomManager implements RoomManager {
  private readonly host: RosikBallHost;
  private room: RosikRoom | null = null;

  public constructor(host: RosikBallHost) {
    this.host = host;
  }

  public async create(configuration: RosikRoomConfiguration): Promise<void> {
    if (this.room) {
      throw new RoomCreationError("This engine instance already owns a room.");
    }
    this.room = await this.host.createRoom(configuration);
  }

  public getRoom(): RosikRoom | null {
    return this.room;
  }

  public async close(): Promise<void> {
    const room = this.room;
    this.room = null;
    if (!room) return;
    try {
      // Best-effort use of the official teardown path: it closes the script
      // room, networking and headless driver together.
      const internals = room as unknown as { game?: { _teardown?: () => void } };
      internals.game?._teardown?.();
      if (typeof room._close === "function") room._close();
      else if (typeof room.stopGame === "function") room.stopGame();
    } finally {
      await this.host.destroy();
    }
  }
}
