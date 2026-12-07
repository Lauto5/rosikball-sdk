import type {
  HostActionResult,
  HostEvent,
  HostRoomAction,
  PlayerSnapshot,
  RoomInfoSnapshot,
} from "./contracts.js";

export type HostEventListener = (event: HostEvent) => void;

/**
 * A single room exposed by the official host. Implementations must only
 * surface normalized snapshots and events, never live host objects.
 */
export interface HostRoomPort {
  getInfo(): RoomInfoSnapshot;

  getPlayers(): PlayerSnapshot[];

  executeAction(action: HostRoomAction): Promise<HostActionResult>;

  /** Subscribes to normalized room events; returns an unsubscribe function. */
  onEvent(listener: HostEventListener): () => void;

  /** Closes this room only. It must never destroy the owning runtime. */
  close(): Promise<void>;
}
