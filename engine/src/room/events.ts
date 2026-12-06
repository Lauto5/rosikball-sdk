import type { PlayerSnapshot } from "./snapshots.js";

export type RoomEventName =
  | "room.playerJoin"
  | "room.playerLeave"
  | "room.gameStart"
  | "room.gameStop";

export interface RoomEventData {
  "room.playerJoin": PlayerSnapshot;
  "room.playerLeave": { player: PlayerSnapshot; reason?: string };
  "room.gameStart": { player: PlayerSnapshot | null };
  "room.gameStop": { player: PlayerSnapshot | null };
}

export type RoomRuntimeEvent = {
  [K in RoomEventName]: { event: K; data: RoomEventData[K] };
}[RoomEventName];
