import type { PlayerSnapshot } from "./snapshots.js";

export type RoomEventName =
  | "room.playerJoin"
  | "room.playerLeave"
  | "room.playerTeamChange"
  | "room.playerAdminChange"
  | "room.gameStart"
  | "room.gameStop"
  | "room.gamePause"
  | "room.gameUnpause";

export interface RoomEventData {
  "room.playerJoin": PlayerSnapshot;
  "room.playerLeave": { player: PlayerSnapshot; reason?: string };
  "room.playerTeamChange": { player: PlayerSnapshot; byPlayer: PlayerSnapshot | null };
  "room.playerAdminChange": { player: PlayerSnapshot; byPlayer: PlayerSnapshot | null };
  "room.gameStart": { player: PlayerSnapshot | null };
  "room.gameStop": { player: PlayerSnapshot | null };
  "room.gamePause": { player: PlayerSnapshot | null };
  "room.gameUnpause": { player: PlayerSnapshot | null };
}

export type RoomRuntimeEvent = {
  [K in RoomEventName]: { event: K; data: RoomEventData[K] };
}[RoomEventName];
