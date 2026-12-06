import type { RosikPlayer, RosikRoom } from "../runtime/host/host.types.js";

export interface PlayerSnapshot {
  id: string;
  name: string;
  team: string;
  admin: boolean;
  owner: boolean;
  bot: boolean;
  verified: boolean;
}

export interface RoomInfo {
  roomCode: string;
  roomLink: string | null;
  gameRunning: boolean;
  playerCount: number;
}

function readBoolean(player: RosikPlayer, key: string): boolean {
  return player[key] === true;
}

/**
 * Converts the live host player object into a plain, serializable snapshot.
 * Never expose host objects or getters to protocol consumers.
 */
export function toPlayerSnapshot(player: RosikPlayer): PlayerSnapshot {
  return {
    id: String(player.id),
    name: typeof player.name === "string" ? player.name : "",
    team: typeof player.team === "string" ? player.team : "spec",
    admin: readBoolean(player, "admin"),
    owner: readBoolean(player, "owner"),
    bot: readBoolean(player, "bot"),
    verified: readBoolean(player, "verified"),
  };
}

export function toPlayerSnapshotOrNull(player: unknown): PlayerSnapshot | null {
  if (typeof player !== "object" || player === null) return null;
  return toPlayerSnapshot(player as RosikPlayer);
}

export function readPlayers(room: RosikRoom): PlayerSnapshot[] {
  const players = room.getPlayerList();
  if (!Array.isArray(players)) return [];
  return players
    .filter((player): player is RosikPlayer => typeof player === "object" && player !== null)
    .map(toPlayerSnapshot);
}

export function readRoomInfo(room: RosikRoom): RoomInfo {
  const link = room.getRoomLink();
  const players = room.getPlayerList();
  return {
    roomCode: room.getRoomCode(),
    roomLink: typeof link === "string" ? link : null,
    gameRunning: room.isGameRunning(),
    playerCount: Array.isArray(players) ? players.length : 0,
  };
}
