import type { EngineState } from "../Engine.js";
import type { RepRoomCreateParams } from "../protocol/rep/messages.js";
import type { PlayerSnapshot, RoomInfo } from "../room/snapshots.js";

export interface EngineStatus {
  state: EngineState;
  roomCreated: boolean;
  connected: boolean;
}

export interface CloseRoomResult {
  closed: boolean;
}

/**
 * Port consumed by the REP use cases. It keeps protocol handling independent
 * from the concrete Engine and room implementations.
 */
export interface RepEngineOperations {
  getStatus(): EngineStatus;
  /** Returns null when there is no active room. */
  getRoomInfo(): RoomInfo | null;
  /** Returns null when there is no active room. */
  getPlayers(): PlayerSnapshot[] | null;
  createRoom(config: RepRoomCreateParams): Promise<void>;
  closeRoom(): Promise<void>;
}
